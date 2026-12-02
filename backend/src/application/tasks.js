/**
 * Casos de uso de tarefas: criar, consultar, editar, excluir e listar.
 *
 * - Acesso: ver domain/task.js (permissão global + acesso ao projeto; anti-IDOR).
 * - Campos personalizados: definidos pelo tipo da tarefa; entram e saem por nome técnico
 *   (`custom_values: { versao: "2.1" }`) e são gravados por ID do campo.
 * - Histórico: cada mudança grava `audit_logs` com valores legíveis (nomes, rótulos de opção).
 * - Sprint (Fase 6): opcional, do mesmo projeto e não encerrada (ver domain/sprint.js).
 * - Subtarefa (Fase 7): `parent_task_id` do mesmo projeto, sem ciclo (ver domain/relation.js);
 *   excluir o pai solta as subtarefas. Resumos trazem progresso das subtarefas e "bloqueada".
 * - Informe do projeto (§29), urgência (§31) e área responsável (§32): ligar/desligar a tarefa no
 *   informe e trocar a urgência ou a área têm casos de uso próprios, que não exigem os campos
 *   obrigatórios do status (um clique na lista).
 * - Demanda interna (§45, application/demands.js): sai sem projeto (`project: null`) e com `demand` (passo,
 *   responsável, prazo com hora, ações); a edição comum só muda título, descrição, tipo, prioridade,
 *   departamento, urgência e os campos do tipo — status, executor, prazo e estimativa são do fluxo da demanda.
 * - Tarefa de projeto com responsável (§45, `demand_owner_id`): o mesmo fluxo, ligada ao projeto. Criar ou
 *   editar com o responsável liga o fluxo (status, executor, prazo e estimativa passam a ser dele); `null`
 *   desliga e a tarefa volta a ser como sempre. Quem participa do fluxo sem ser do projeto vê só essa tarefa.
 * - Responsável TI (§33/§36): vê e atualiza só as tarefas atribuídas a ele ou marcadas "Visível para TI"
 *   (domain/task.js#scopedAccess); nelas, referências a módulos e tarefas que ele não vê (elemento da
 *   Gestão, tarefa pai ou de origem) saem vazias. Marcar "Visível para TI" é de quem edita a tarefa, não
 *   do Responsável TI; ligar/desligar no informe exige a seção Informe (§35).
 * - Fixar no topo da Lista (§50, ADR-064): `task_pins`, igual para todas as pessoas; quem edita a tarefa fixa e
 *   desafixa (no máximo 10); as listas trazem `pinned: { by, at } | null` e `pinned_first=true` põe as fixadas
 *   primeiro (só as que passam nos filtros).
 * - Fixar para mim (§55, ADR-068): `task_personal_pins`, preferência pessoal e privada de quem vê a tarefa (no
 *   máximo 10 por pessoa); sem histórico e sem tempo real. As tarefas trazem `pinned_mine: { at } | null` (só a
 *   fixação de quem consulta) e `pinned_first=true` põe primeiro as fixadas para mim, depois as fixadas para todos.
 */

const { appError } = require('../core/errors')
const { assertValid, rules } = require('../core/validation')
const { parsePagination, parseSort, buildPageMeta } = require('../core/pagination')
const rbac = require('../domain/rbac')
const projectDomain = require('../domain/project')
const contentLocale = require('../domain/content-locale')
const timelineDomain = require('../domain/timeline')
const taskDomain = require('../domain/task')
const workflow = require('../domain/workflow')
const sprintDomain = require('../domain/sprint')
const relationDomain = require('../domain/relation')
const planDomain = require('../domain/plan')
const demandDomain = require('../domain/demand')
const companyDomain = require('../domain/company')
const { buildAuditEntry, truncate } = require('./audit')
const { iso, toUserSummary } = require('./presenters')
const { createCustomFieldService } = require('./custom-fields')
const { createNotifier } = require('./notifications')
const emailDomain = require('../domain/email')
const { createPlanSupport } = require('./plan-support')
const { createTaskAccess } = require('./task-access')
const { companyRef } = require('./companies')

const MAX_HOURS = 100000
const MAX_TAGS = 20
const SEARCHABLE_TYPES = ['text', 'textarea', 'url', 'email', 'phone']

/** Quanto da descrição vai para o histórico (o texto inteiro fica na tarefa). */
const DESCRIPTION_EXCERPT = 1000

/**
 * Trechos da descrição para o histórico: do começo ou, quando a mudança está depois dos primeiros 1000
 * caracteres, a partir de pouco antes dela (com "…" na frente).
 */
function descriptionExcerpts(before, after) {
  let i = 0
  while (i < before.length && i < after.length && before[i] === after[i]) i++
  const start = i < DESCRIPTION_EXCERPT ? 0 : i - 200
  const cut = (text) => (start > 0 ? '…' : '') + truncate(text.slice(start), DESCRIPTION_EXCERPT)
  return [cut(before), cut(after)]
}

/**
 * Correção 23/11: a comparação do histórico usa só os primeiros 1000 caracteres da descrição, então uma
 * mudança depois deles era descartada sem aviso. Aqui a descrição inteira decide se houve mudança, e o
 * histórico guarda o trecho em que ela aconteceu.
 */
function withDescription(change, beforeText, afterText) {
  const a = beforeText || ''
  const b = afterText || ''
  if (a === b) return change
  const [oldText, newText] = descriptionExcerpts(a, b)
  const out = change || { oldValue: {}, newValue: {} }
  out.oldValue.description = oldText
  out.newValue.description = newText
  return out
}

const idRule = rules.custom((value) => (typeof value === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(value) ? null : 'invalid_type'))
const hoursRule = rules.custom((value) => {
  if (typeof value !== 'number' || !isFinite(value)) return 'invalid_type'
  // zero = não informado (o campo numérico do banco não tem nulo); para limpar, envie null
  if (value <= 0) return 'too_small'
  return value > MAX_HOURS ? 'too_large' : null
})

const BASE_RULES = {
  title: [rules.required(), rules.maxLength(200)],
  description: [rules.maxLength(50000)],
  task_type_id: [idRule],
  status_id: [idRule],
  priority_id: [idRule],
  assignee_id: [idRule],
  reporter_id: [idRule],
  start_date: [rules.isoDate()],
  due_date: [rules.isoDate()],
  estimated_hours: [hoursRule],
  actual_hours: [hoursRule],
  sprint_id: [idRule],
  parent_task_id: [idRule],
  plan_item_id: [idRule],
  // etapa da Gestão (§28, ADR-052): cria a linha na etapa e liga a tarefa a ela (não é guardada na tarefa)
  plan_group_id: [idRule],
  urgency: [rules.oneOf(taskDomain.URGENCY_LEVELS)],
  // área responsável (§32): só área ativa; null limpa
  area_id: [idRule],
  // Responsável que recebe e distribui (§45): liga o fluxo da demanda na tarefa de projeto; null desliga
  demand_owner_id: [idRule],
  // empresa (§46): só na demanda interna (a tarefa de projeto herda a do projeto); só ativa
  company_id: [idRule],
}

/** Campos que aceitam `null` para limpar. */
const NULLABLE = ['assignee_id', 'reporter_id', 'start_date', 'due_date', 'estimated_hours', 'actual_hours', 'sprint_id', 'parent_task_id', 'plan_item_id', 'urgency', 'area_id', 'demand_owner_id', 'company_id']

/** Com o fluxo do responsável ligado (§45), estes mudam só pelo fluxo (application/demands.js). */
const FLOW_FIELDS = ['status_id', 'assignee_id', 'due_date', 'estimated_hours']

const SORTABLE = {
  code: 'code',
  title: 'title',
  created_at: 'created',
  updated_at: 'updated',
  due_date: 'due_date',
  priority: 'priority',
  status: 'status',
  // Finalizadas (§56): a última finalizada primeiro; sem data, por último
  completed_at: 'completed_at',
}

/** "a,b,a" → ['a', 'b']; vazio → undefined (sem filtro). */
const toList = (value) => (value ? Array.from(new Set(value.split(','))) : undefined)

/** Pessoas num filtro: ids separados por vírgula, com `me` (quem consulta) e `none` (sem ninguém). */
const peopleRule = rules.custom((value) => (typeof value === 'string' && value.split(',').every((v) => /^[A-Za-z0-9_]{1,64}$/.test(v)) ? null : 'invalid_type'))

const LIST_SCHEMA = {
  project_id: [idRule],
  task_type_id: [idRule],
  status_id: [idRule],
  // vários separados por vírgula (botões da Lista de tarefas, §44)
  priority_id: [rules.custom((value) => (typeof value === 'string' && value.split(',').every((v) => /^[A-Za-z0-9_]{1,64}$/.test(v)) ? null : 'invalid_type'))],
  // pessoas (ajuste 24/11): uma ou várias separadas por vírgula; `me` = quem consulta; `none` = sem ninguém
  assignee_id: [peopleRule],
  // Responsável da Lista de tarefas: quem recebe e distribui (§45) ou, sem ele, a pessoa atribuída
  responsible_id: [peopleRule],
  // Prazo em grupos (ajuste 24/11): vencidas, hoje, próximos 7 dias, mais adiante, sem prazo; vários = "ou"
  due: [rules.custom((value) => (typeof value === 'string' && value.split(',').every((v) => taskDomain.DUE_GROUPS.indexOf(v) >= 0) ? null : 'invalid_option'))],
  // o "hoje" de quem consulta (AAAA-MM-DD); sem ele, o dia do servidor (UTC)
  due_today: [rules.custom((value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(new Date(`${value}T00:00:00Z`).getTime()) ? null : 'invalid_date'))],
  search: [rules.maxLength(100)],
  tag_id: [idRule],
  // `none` = sem sprint
  plan_item_id: [idRule],
  sprint_id: [rules.custom((value) => (value === 'none' || (typeof value === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(value)) ? null : 'invalid_type'))],
  in_report: [rules.custom((value) => (value === 'true' || value === 'false' ? null : 'invalid_option'))],
  mine_first: [rules.custom((value) => (value === 'true' || value === 'false' ? null : 'invalid_option'))],
  // fixadas primeiro (§50): a Lista de tarefas pede; sem ele, a ordem de sempre
  pinned_first: [rules.custom((value) => (value === 'true' || value === 'false' ? null : 'invalid_option'))],
  it_visible: [rules.custom((value) => (value === 'true' || value === 'false' ? null : 'invalid_option'))],
  // `none` = sem urgência; vários separados por vírgula (§44)
  urgency: [
    rules.custom((value) =>
      typeof value === 'string' && value.split(',').every((v) => taskDomain.URGENCY_LEVELS.concat(['none']).indexOf(v) >= 0) ? null : 'invalid_option',
    ),
  ],
  // `none` = sem área
  area_id: [rules.custom((value) => (value === 'none' || (typeof value === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(value)) ? null : 'invalid_type'))],
  category: [
    rules.custom((value) =>
      typeof value === 'string' && value.split(',').every((c) => workflow.STATUS_CATEGORIES.indexOf(c.trim()) >= 0) ? null : 'invalid_option',
    ),
  ],
  // empresa (§46; a da demanda interna ou a do projeto); `none` = sem empresa
  company_id: [rules.custom((value) => (value === 'none' || (typeof value === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(value)) ? null : 'invalid_type'))],
  // Com projeto · Sem projeto (§45)
  kind: [rules.oneOf(['project', 'demand'])],
  // "Minhas tarefas" (§44/§45): atribuídas a mim e as demandas que pedi ou recebi
  mine: [rules.custom((value) => (value === 'true' || value === 'false' ? null : 'invalid_option'))],
  // "Finalizadas" (§56): as concluídas (categoria done, nunca as canceladas) que fiz, passei a outra pessoa ou, no
  // fluxo do responsável, pedi ou recebi; sozinho já quer dizer "concluídas"
  finished_mine: [rules.custom((value) => (value === 'true' || value === 'false' ? null : 'invalid_option'))],
  // período da finalização (§56), instantes ISO: de (inclusive) até (exclusive); o navegador calcula pelo calendário local
  completed_from: [rules.isoDate()],
  completed_to: [rules.isoDate()],
}

/** Na demanda interna (§45), a edição comum só mexe nestes; o resto é do fluxo da demanda (ou não se aplica). */
const DEMAND_EDITABLE = ['title', 'description', 'task_type_id', 'priority_id', 'area_id', 'urgency', 'company_id', 'custom_values']
const DEMAND_FLOW = [
  'status_id', 'assignee_id', 'reporter_id', 'start_date', 'due_date', 'estimated_hours', 'actual_hours', 'sprint_id', 'parent_task_id',
  'plan_item_id', 'plan_group_id', 'tag_ids', 'checklist',
]

function invalid(fields) {
  return appError('VALIDATION_ERROR', undefined, { fields })
}

/** `custom_values` do corpo: objeto por nome técnico (ausente = null); outro formato → `invalid_type`. */
function customValuesInput(raw) {
  if (raw === undefined) return null
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw invalid({ custom_values: 'invalid_type' })
  return raw
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function dayOf(date) {
  return date ? new Date(date).toISOString().slice(0, 10) : null
}

function byId(list) {
  const map = {}
  list.forEach((item) => {
    map[item.id] = item
  })
  return map
}

function createTaskService(deps) {
  const tasks = deps.taskRepository
  const values = deps.taskValueRepository
  const fieldService = createCustomFieldService(deps)
  const notifier = createNotifier(deps)
  const planSupport = createPlanSupport(deps)
  const taskAccess = createTaskAccess(deps)

  // ---------------------------------------------------------------- apoio

  async function projectAccess(principal, projectId) {
    const project = projectId ? await deps.projectRepository.findById(projectId) : null
    if (!project) return { project: null, access: null }
    const membership = await deps.projectMemberRepository.find(project.id, principal.userId)
    return { project, access: projectDomain.resolveAccess(principal, project, membership) }
  }

  /** Carrega a tarefa garantindo que o usuário pode vê-la (TASK_NOT_FOUND caso contrário). */
  async function loadTask(ctx, id) {
    rbac.assertAuthenticated(ctx.principal)
    const task = id ? await tasks.findById(id) : null
    if (!task) throw appError('TASK_NOT_FOUND')
    const project = await deps.projectRepository.findById(task.projectId)
    if (!project) throw appError('TASK_NOT_FOUND')
    // Responsável TI: a tarefa visível a ele abre como colaborador daquela tarefa (§33); demanda interna:
    // quem pediu, o responsável, quem executa e a equipe do responsável (§45)
    const access = await taskAccess.forTask(ctx.principal, task, project)
    taskDomain.assertTaskAccess(access, project, 'view', task)
    return { task, project, access }
  }

  /** Campos configurados no tipo, com a definição completa (mesmo formato do formulário). */
  async function typeLinks(typeId) {
    const links = await deps.taskTypeFieldRepository.listByType(typeId)
    const definitions = byId(await fieldService.presentMany(await deps.customFieldRepository.findManyByIds(links.map((l) => l.fieldId))))
    return links
      .filter((link) => definitions[link.fieldId])
      .map((link) => ({
        field: definitions[link.fieldId],
        order: link.order,
        required: !!link.required,
        visible: link.visible !== false,
        show_on_card: !!link.showOnCard,
        required_status_ids: link.requiredStatusIds || [],
      }))
  }

  async function lookups() {
    return {
      types: byId(await deps.taskTypeRepository.list({ includeInactive: true })),
      statuses: byId(await deps.statusRepository.list({ includeInactive: true })),
      priorities: byId(await deps.priorityRepository.list({ includeInactive: true })),
      areas: byId(await deps.areaRepository.list({ includeInactive: true })),
      companies: byId(await deps.companyRepository.list({ includeInactive: true })),
    }
  }

  function activeOrInvalid(item, field) {
    if (!item || item.isActive === false) throw invalid({ [field]: 'invalid_option' })
    return item
  }

  /** Responsável: usuário ativo que colabora no projeto. Relator: qualquer participante do projeto. */
  async function assertParticipant(project, userId, field, allowViewer) {
    const user = await deps.userRepository.findById(userId)
    const membership = user ? await deps.projectMemberRepository.find(project.id, userId) : null
    const ok =
      user &&
      user.status === 'active' &&
      (allowViewer ? project.ownerId === userId || !!membership : taskDomain.canBeAssignee(project, membership, userId))
    if (!ok) throw invalid({ [field]: 'not_member' })
  }

  /** Sprint do mesmo projeto e não encerrado. */
  async function assertSprint(project, sprintId) {
    const sprint = await deps.sprintRepository.findById(sprintId)
    if (!sprint || sprint.projectId !== project.id || !sprintDomain.isOpen(sprint)) throw invalid({ sprint_id: 'invalid_option' })
    return sprint
  }

  /** Elemento da Gestão de projetos (ADR-050): elemento ou subelemento do mesmo projeto. */
  async function assertPlanItem(project, planItemId) {
    const item = await deps.planItemRepository.findById(planItemId)
    if (!item || item.projectId !== project.id) throw invalid({ plan_item_id: 'invalid_option' })
    return item
  }

  /**
   * Etapa da Gestão (§28, ADR-052): grupo ou subgrupo do quadro do mesmo projeto. Basta ver a Gestão
   * (`plan.view` + ver o projeto): a linha é criada pelo sistema em nome de quem cria a tarefa, sem
   * exigir `plan.edit`. O Responsável TI não vê a Gestão (ADR-051): recusado.
   */
  async function assertPlanGroup(ctx, project, access, groupId) {
    if (access.scoped || !access.canView || !rbac.can(ctx.principal, 'plan.view')) throw appError('FORBIDDEN')
    const group = await deps.projectGroupRepository.findById(groupId)
    if (!group || group.projectId !== project.id) throw invalid({ plan_group_id: 'invalid_option' })
    return group
  }

  /** Etapa e elemento juntos não: um cria a linha, o outro aponta para uma que já existe. */
  function assertOneLink(data, cleared) {
    if (data.plan_group_id && (data.plan_item_id !== undefined || cleared.indexOf('plan_item_id') >= 0)) throw invalid({ plan_group_id: 'exclusive' })
  }

  /** Linha da etapa a partir da tarefa (regra em domain/plan.js#itemFromTask); responsável só se ainda participa. */
  async function stageRow(project, group, source) {
    const row = planDomain.itemFromTask(source, deps.clock.now().toISOString().slice(0, 10))
    if (row.ownerId) {
      const user = await deps.userRepository.findById(row.ownerId)
      const member = user ? await deps.projectMemberRepository.find(project.id, user.id) : null
      if (!user || user.status !== 'active' || (project.ownerId !== user.id && !member)) row.ownerId = null
    }
    return { group, row }
  }

  /** Grava a linha no fim da etapa, com o histórico do elemento como se fosse criada no quadro. */
  async function createStageRow(repos, ctx, project, stage) {
    const item = await repos.planItemRepository.create(
      Object.assign(
        {
          projectId: project.id,
          groupId: stage.group.id,
          parentId: null,
          statusId: null,
          resourceIds: [],
          metrics: {},
          progress: 0,
          progressSet: false,
          position: ((await repos.planItemRepository.maxPosition(stage.group.id, null)) || 0) + planDomain.POSITION_STEP,
          custom: {},
          createdBy: ctx.principal.userId,
        },
        stage.row,
      ),
    )
    const after = await planSupport.snapshot(item, [])
    const filled = {}
    Object.keys(after).forEach((key) => {
      if (after[key] !== null) filled[key] = after[key]
    })
    await repos.auditRepository.record(buildAuditEntry(ctx, { entityType: 'plan_item', entityId: item.id, action: 'plan_item.created', oldValue: null, newValue: filled }))
    return item
  }

  /** Pai da subtarefa: existe, mesmo projeto, sem ciclo e profundidade limitada. */
  async function assertParent(project, taskId, parentId) {
    const parent = await tasks.findById(parentId)
    if (!parent) throw invalid({ parent_task_id: 'invalid_option' })
    // a regra do domínio é síncrona: carrega antes a cadeia de pais que ela percorre (mesmo limite de profundidade)
    const parents = {}
    let current = parent.id
    for (let depth = 1; current && current !== taskId && depth < relationDomain.MAX_SUBTASK_DEPTH; depth += 1) {
      const found = await tasks.findById(current)
      parents[current] = found ? found.parentTaskId || null : null
      current = parents[current]
    }
    const issue = relationDomain.parentIssue({
      taskId,
      projectId: project.id,
      parent,
      parentOf: (id) => parents[id] || null,
    })
    if (issue) throw invalid({ parent_task_id: issue })
    return parent
  }

  function customErrors(errors) {
    const fields = {}
    Object.keys(errors).forEach((name) => {
      fields[`custom_values.${name}`] = errors[name]
    })
    return fields
  }

  /** Erro dos campos personalizados, com o status considerado (a tela diz "para ir para X, preencha…"). */
  function invalidCustom(errors, status) {
    return appError('VALIDATION_ERROR', undefined, { fields: customErrors(errors), status: status ? { id: status.id, name: status.name } : null })
  }

  /** Valida o corpo; campos com `null` explícito (limpar) ficam em `cleared`. */
  async function parseInput(raw, partial) {
    const source = raw || {}
    const schema = {}
    Object.keys(BASE_RULES).forEach((key) => {
      if (!partial || source[key] !== undefined) schema[key] = BASE_RULES[key]
    })
    if (partial && source.title === undefined) delete schema.title
    const data = assertValid(source, schema)
    if (data.estimated_hours !== undefined) data.estimated_hours = round2(data.estimated_hours)
    if (data.actual_hours !== undefined) data.actual_hours = round2(data.actual_hours)
    const cleared = NULLABLE.filter((key) => source[key] === null)
    const customValues = customValuesInput(source.custom_values)
    let tagIds
    if (source.tag_ids !== undefined) {
      tagIds = assertValid({ tag_ids: source.tag_ids }, { tag_ids: [rules.stringArray(MAX_TAGS)] }).tag_ids
      tagIds = tagIds.filter((id, i) => tagIds.indexOf(id) === i)
      if (tagIds.length > 0 && (await deps.tagRepository.findManyByIds(tagIds)).length !== tagIds.length) throw invalid({ tag_ids: 'invalid_option' })
    }
    let checklist
    if (source.checklist !== undefined) {
      const result = taskDomain.normalizeChecklist(source.checklist === null ? [] : source.checklist, () => deps.tokens.generate().slice(0, 12))
      if (result.error) throw invalid({ checklist: result.error })
      checklist = result.value
    }
    return { data, cleared, customValues, tagIds, checklist }
  }

  /**
   * Campos personalizados do tipo (tarefa de projeto e demanda interna, §45): valida os enviados por nome
   * técnico (`raw`; null = nenhum) para o status em que a tarefa fica — obrigatórios sempre + exigidos nele;
   * ocultos nunca — e confere as referências. `options.creating`: aplica os padrões dos visíveis que não
   * vieram (e arquivo/imagem vão depois de criar); `options.saved`/`options.taskId`: valores gravados e a
   * tarefa (edição). Erros em `custom_values.<nome>`, com o status. Devolve { values } (por ID do campo).
   */
  async function checkCustomValues(ctx, links, raw, status, options) {
    const opts = options || {}
    const saved = opts.saved || {}
    const input = Object.assign({}, raw || {})
    if (opts.creating) {
      links.forEach((link) => {
        const def = link.field.default_value
        if (link.visible && input[link.field.name] === undefined && def !== null && def !== undefined) input[link.field.name] = def
      })
    }
    const kept = {}
    links.forEach((link) => {
      if (saved[link.field.id] !== undefined) kept[link.field.id] = saved[link.field.id]
    })
    const checked = taskDomain.validateCustomValues(links, input, kept, status ? status.id : null, { creating: !!opts.creating })
    if (Object.keys(checked.errors).length > 0) throw invalidCustom(checked.errors, status)
    await assertReferences(ctx, links, checked.values, saved, opts.taskId || null)
    return { values: checked.values }
  }

  // ---------------------------------------------------------------- apresentação

  /** `viewerId` (opcional): quem consulta — traz as fixadas para ela (§55), nunca as das outras pessoas. */
  async function refsFor(list, extraUserIds, viewerId) {
    const projectIds = []
    const userIds = (extraUserIds || []).slice()
    list.forEach((t) => {
      if (projectIds.indexOf(t.projectId) < 0) projectIds.push(t.projectId)
      ;[t.creatorId, t.assigneeId, t.reporterId, t.demandOwnerId].forEach((id) => {
        if (id && userIds.indexOf(id) < 0) userIds.push(id)
      })
    })
    const taskIds = list.map((t) => t.id).filter((id, i, all) => id && all.indexOf(id) === i)
    // fixadas no topo da Lista (§50): quem fixou entra nas pessoas da consulta
    const pins = taskIds.length ? await deps.taskPinRepository.listByTasks(taskIds) : {}
    Object.keys(pins).forEach((taskId) => {
      const by = pins[taskId].pinnedBy
      if (by && userIds.indexOf(by) < 0) userIds.push(by)
    })
    // fixadas para mim (§55): só as de quem consulta
    const myPins = viewerId && taskIds.length ? await deps.taskPersonalPinRepository.listByUser(viewerId, taskIds) : {}
    const sprintIds = list.map((t) => t.sprintId).filter((id, i, all) => id && all.indexOf(id) === i)
    const planItemIds = list.map((t) => t.planItemId).filter((id, i, all) => id && all.indexOf(id) === i)
    const taskTags = taskIds.length ? await deps.taskTagRepository.listByTasks(taskIds) : {}
    const tagIds = []
    list.forEach((t) => {
      ;(t.tagIds || taskTags[t.id] || []).forEach((id) => {
        if (tagIds.indexOf(id) < 0) tagIds.push(id)
      })
    })
    const base = await lookups()
    const closedIds = Object.keys(base.statuses).filter((id) => workflow.isClosedCategory(base.statuses[id].category))
    const relatedIds = []
    list.forEach((t) => {
      ;[t.parentTaskId, t.forkedFromTaskId].forEach((id) => {
        if (id && relatedIds.indexOf(id) < 0) relatedIds.push(id)
      })
    })
    // bloqueada = algum bloqueador (bloqueia / depende de) ainda aberto
    const blockers = taskIds.length ? await deps.relationRepository.blockersOf(taskIds) : []
    const blockerTasks = byId(blockers.length ? await tasks.findManyByIds(blockers.map((b) => b.blockerId).filter((id, i, all) => all.indexOf(id) === i)) : [])
    const blocked = {}
    blockers.forEach((b) => {
      const blocker = blockerTasks[b.blockerId]
      if (blocker && closedIds.indexOf(blocker.statusId) < 0) blocked[b.taskId] = true
    })
    return Object.assign(base, {
      related: byId(relatedIds.length ? await tasks.findManyByIds(relatedIds) : []),
      subtasks: taskIds.length ? await tasks.subtaskStats(taskIds, closedIds) : {},
      blocked,
      pins,
      myPins,
      projects: byId(projectIds.length ? await deps.projectRepository.findManyByIds(projectIds) : []),
      users: byId(userIds.length ? await deps.userRepository.findManyByIds(userIds) : []),
      taskTags,
      tags: byId(tagIds.length ? await deps.tagRepository.findManyByIds(tagIds) : []),
      commentCounts: taskIds.length ? await deps.commentRepository.countByTasks(taskIds) : {},
      attachmentCounts: taskIds.length ? await deps.attachmentRepository.countByTasks(taskIds) : {},
      sprints: byId(sprintIds.length ? await deps.sprintRepository.findManyByIds(sprintIds) : []),
      planItems: byId(planItemIds.length ? await deps.planItemRepository.listByIds(planItemIds) : []),
    })
  }

  /** Tags da tarefa (em ordem alfabética); `task.tagIds` sobrepõe o que está salvo (usado no histórico). */
  function tagsOf(task, refs) {
    return (task.tagIds || refs.taskTags[task.id] || [])
      .map((id) => refs.tags[id])
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  /** `refs.scoped`: { projectId: true } dos projetos em que a pessoa é Responsável TI (referências ocultas). */
  function presentSummary(task, refs) {
    const scoped = !!(refs.scoped && refs.scoped[task.projectId])
    const project = refs.projects[task.projectId]
    const type = refs.types[task.typeId]
    const status = refs.statuses[task.statusId]
    const priority = refs.priorities[task.priorityId]
    const area = task.areaId ? refs.areas[task.areaId] : null
    const sprint = task.sprintId ? refs.sprints[task.sprintId] : null
    const user = (id) => (id && refs.users[id] ? toUserSummary(refs.users[id]) : null)
    const isDemand = demandDomain.isDemand(task)
    const companyId = companyDomain.effectiveCompanyId(task, project)
    return {
      id: task.id,
      code: task.code,
      number: task.number,
      title: task.title,
      // demanda interna (§45): sem projeto — a caixa de sistema não é projeto de ninguém
      project: project && !demandDomain.isSystemProject(project) ? { id: project.id, key: project.key, name: project.name } : null,
      // fluxo do responsável (demanda interna ou tarefa de projeto com responsável)
      demand: isDemand
        ? { status: task.demandStatus, owner: user(task.demandOwnerId), due_at: iso(task.dueDate), opened_at: iso(task.createdAt) }
        : null,
      // nome do tipo no idioma da requisição (o histórico guarda o original)
      type: type ? { id: type.id, key: type.key, name: contentLocale.localize(type, deps.locale, ['name']).name, icon: type.icon || 'check-square', color: type.color || 'blue' } : null,
      status: status ? { id: status.id, key: status.key, name: status.name, color: status.color, category: status.category } : null,
      // nome da prioridade no idioma da requisição (o histórico guarda o original)
      priority: priority ? { id: priority.id, key: priority.key, name: contentLocale.localize(priority, deps.locale, ['name']).name, color: priority.color } : null,
      sprint: sprint ? { id: sprint.id, name: sprint.name, state: sprint.state } : null,
      // a Gestão de projetos fica fechada para o Responsável TI
      plan_item: !scoped && task.planItemId && refs.planItems[task.planItemId] ? { id: task.planItemId, name: refs.planItems[task.planItemId].name } : null,
      creator: user(task.creatorId),
      assignee: user(task.assigneeId),
      reporter: user(task.reporterId),
      parent_task_id: task.parentTaskId || null,
      start_date: iso(task.startDate),
      due_date: iso(task.dueDate),
      estimated_hours: task.estimatedHours === undefined ? null : task.estimatedHours,
      actual_hours: task.actualHours === undefined ? null : task.actualHours,
      started_at: iso(task.startedAt),
      completed_at: iso(task.completedAt),
      created_at: iso(task.createdAt),
      updated_at: iso(task.updatedAt),
      tags: tagsOf(task, refs).map((tag) => ({ id: tag.id, name: tag.name, color: tag.color || 'gray' })),
      checklist_progress: { done: (task.checklist || []).filter((i) => i.done).length, total: (task.checklist || []).length },
      comment_count: refs.commentCounts[task.id] || 0,
      attachment_count: refs.attachmentCounts[task.id] || 0,
      subtask_progress: refs.subtasks[task.id] || { done: 0, total: 0 },
      blocked: !!refs.blocked[task.id],
      in_report: !task.reportExcluded,
      it_visible: !!task.itVisible,
      urgency: task.urgency || null,
      area: area ? { id: area.id, key: area.key, name: area.name, color: area.color || 'gray' } : null,
      // empresa (§46): a da demanda interna ou, na tarefa de projeto, a do projeto
      company: companyId ? companyRef(refs.companies[companyId]) : null,
      // fixada no topo da Lista de tarefas (§50): quem fixou e quando; igual para todas as pessoas
      pinned: pinOf(task, refs),
      // fixada para mim (§55): só a fixação de quem consulta (privada; null nas consultas sem pessoa)
      pinned_mine: refs.myPins && refs.myPins[task.id] ? { at: iso(refs.myPins[task.id].createdAt) } : null,
    }
  }

  function pinOf(task, refs) {
    const pin = refs.pins && refs.pins[task.id]
    if (!pin) return null
    return { by: pin.pinnedBy && refs.users[pin.pinnedBy] ? toUserSummary(refs.users[pin.pinnedBy]) : null, at: iso(pin.createdAt) }
  }

  const taskRef = (t) => (t ? { id: t.id, code: t.code, title: t.title } : null)
  const taskLabel = (t) => (t ? `${t.code} · ${t.title}` : null)

  /** Tarefa relacionada que a pessoa enxerga (para o Responsável TI, só as visíveis a ele no mesmo projeto). */
  function relatedRef(access, task, related) {
    if (!related) return null
    if (access.scoped && (related.projectId !== task.projectId || !taskDomain.visibleToIt(related, access.principal.userId))) return null
    return taskRef(related)
  }

  async function presentDetail(ctx, task, project, access) {
    const refs = Object.assign(await refsFor([task], undefined, ctx && ctx.principal ? ctx.principal.userId : undefined), access.scoped ? { scoped: { [task.projectId]: true } } : {})
    const links = await typeLinks(task.typeId)
    const saved = (await values.listByTasks([task.id]))[task.id] || {}
    const customValues = {}
    links.forEach((link) => {
      if (saved[link.field.id] !== undefined) customValues[link.field.name] = saved[link.field.id]
    })
    if (demandDomain.isDemand(task) && demandDomain.isSystemProject(project)) {
      // demanda interna (§45): os campos do tipo, como na tarefa; com o que a pessoa pode fazer no fluxo
      const summary = presentSummary(task, refs)
      return Object.assign(summary, {
        description: task.description || '',
        custom_values: customValues,
        checklist: task.checklist || [],
        parent: null,
        forked_from: null,
        fields: links,
        capabilities: taskDomain.taskCapabilities(access, project, task),
        demand: Object.assign({}, summary.demand, { actions: demandDomain.demandActions(ctx.principal.userId, task, { viewAll: demandDomain.assignsAny(ctx.principal) }) }),
      })
    }
    const summary = presentSummary(task, refs)
    return Object.assign(summary, {
      description: task.description || '',
      custom_values: customValues,
      checklist: task.checklist || [],
      parent: relatedRef(access, task, refs.related[task.parentTaskId]),
      forked_from: relatedRef(access, task, refs.related[task.forkedFromTaskId]),
      fields: links,
      capabilities: taskDomain.taskCapabilities(access, project, task),
      // tarefa de projeto com responsável (§45): os botões do fluxo para quem consulta
      ...(summary.demand ? { demand: Object.assign({}, summary.demand, { actions: demandDomain.demandActions(ctx.principal.userId, task, { viewAll: demandDomain.assignsAny(ctx.principal) }) }) } : {}),
    })
  }

  /** Responsável que recebe e distribui (§45): pessoa ativa cujo perfil vê tarefas (não precisa ser do projeto). */
  async function flowOwner(userId) {
    const user = await deps.userRepository.findById(userId)
    const role = user ? await deps.roleRepository.findById(user.roleId) : null
    const ok =
      !!user &&
      user.status === 'active' &&
      !!role &&
      rbac.can(rbac.createPrincipal({ userId: user.id, roleId: role.id, roleCode: role.code, permissions: await deps.roleRepository.getPermissionCodes(role.id) }), 'tasks.view')
    if (!ok) throw invalid({ demand_owner_id: 'invalid_option' })
    return user
  }

  // ---------------------------------------------------------------- histórico legível

  async function displayCustom(field, value, users) {
    if (value === null || value === undefined) return null
    const optionLabel = (id) => {
      const option = (field.options || []).find((o) => o.id === id)
      return option ? option.label : id
    }
    if (field.type === 'select') return optionLabel(value)
    if (field.type === 'multiselect') return value.map(optionLabel).join(', ')
    if (field.type === 'user') return users[value] ? users[value].name : value
    if (field.type === 'users') return value.map((id) => (users[id] ? users[id].name : id)).join(', ')
    if (field.type === 'image' || field.type === 'file') {
      const ids = Array.isArray(value) ? value : [value]
      const names = {}
      ;(await deps.attachmentRepository.findManyByIds(ids)).forEach((a) => {
        names[a.id] = a.name
      })
      return ids.map((id) => names[id] || id).join(', ')
    }
    if (field.type === 'project') {
      const project = await deps.projectRepository.findById(value)
      return project ? `${project.key} · ${project.name}` : value
    }
    return value
  }

  async function snapshot(task, taskValues, links, refs) {
    const name = (map, id) => (id && map[id] ? map[id].name : null)
    const value = {
      title: task.title,
      description: truncate(task.description || '', 1000),
      task_type: name(refs.types, task.typeId),
      task_status: name(refs.statuses, task.statusId),
      task_priority: name(refs.priorities, task.priorityId),
      area: name(refs.areas, task.areaId),
      sprint: name(refs.sprints, task.sprintId),
      plan_item: name(refs.planItems, task.planItemId),
      parent: task.parentTaskId ? taskLabel(refs.related[task.parentTaskId]) || task.parentTaskId : null,
      assignee: name(refs.users, task.assigneeId),
      reporter: name(refs.users, task.reporterId),
      demand_owner: name(refs.users, task.demandOwnerId),
      start_date: dayOf(task.startDate),
      due_date: dayOf(task.dueDate),
      estimated_hours: task.estimatedHours === undefined ? null : task.estimatedHours,
      actual_hours: task.actualHours === undefined ? null : task.actualHours,
      tags: tagsOf(task, refs).map((tag) => tag.name).join(', ') || null,
      checklist: task.checklist && task.checklist.length ? taskDomain.checklistSummary(task.checklist) : null,
      urgency: task.urgency || null,
    }
    return Object.assign(value, await customDisplay(links, taskValues, refs.users))
  }

  /** Campos personalizados legíveis no histórico (`cf:<rótulo>`; vazio = null). Sem `users`, busca as pessoas dos valores. */
  async function customDisplay(links, taskValues, users) {
    const ids = users ? [] : userIdsInValues(links, taskValues)
    const people = users || byId(ids.length > 0 ? await deps.userRepository.findManyByIds(ids) : [])
    const value = {}
    for (const link of links) {
      value[`cf:${link.field.label}`] = await displayCustom(link.field, taskValues[link.field.id], people)
    }
    return value
  }

  function changes(before, after) {
    const oldValue = {}
    const newValue = {}
    const keys = Object.keys(before).concat(Object.keys(after).filter((k) => !(k in before)))
    keys.forEach((key) => {
      const a = before[key] === undefined ? null : before[key]
      const b = after[key] === undefined ? null : after[key]
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        oldValue[key] = a
        newValue[key] = b
      }
    })
    return Object.keys(newValue).length > 0 ? { oldValue, newValue } : null
  }

  function userIdsInValues(links, taskValues) {
    const ids = []
    links.forEach((link) => {
      const v = taskValues[link.field.id]
      if (link.field.type === 'user' && v) ids.push(v)
      if (link.field.type === 'users' && Array.isArray(v)) v.forEach((id) => ids.push(id))
    })
    return ids
  }

  /** Usuários/projetos referenciados por campos personalizados precisam existir (e o projeto ser visível). */
  /** `taskId`: anexos de campos de imagem/arquivo precisam ser da própria tarefa (null na criação). */
  async function assertReferences(ctx, links, newValues, previous, taskId) {
    const errors = {}
    for (const link of links) {
      const field = link.field
      const v = newValues[field.id]
      if (v === undefined || JSON.stringify(v) === JSON.stringify(previous[field.id])) continue
      if (field.type === 'image' || field.type === 'file') {
        const ids = Array.isArray(v) ? v : [v]
        const found = taskId ? (await deps.attachmentRepository.findManyByIds(ids)).filter((a) => a.taskId === taskId) : []
        const ok = found.length === ids.length && (field.type === 'file' || found.every((a) => a.kind === 'image'))
        if (!ok) errors[field.name] = 'invalid_option'
      }
      if (field.type === 'user' || field.type === 'users') {
        const ids = Array.isArray(v) ? v : [v]
        const found = (await deps.userRepository.findManyByIds(ids)).filter((u) => u.status === 'active')
        if (found.length !== ids.length) errors[field.name] = 'invalid_option'
      }
      if (field.type === 'project') {
        const ref = await projectAccess(ctx.principal, v)
        if (!ref.project || !ref.access.canView) errors[field.name] = 'invalid_option'
      }
    }
    if (Object.keys(errors).length > 0) throw invalid(customErrors(errors))
  }

  async function audit(repos, ctx, task, action, oldValue, newValue) {
    await repos.auditRepository.record(buildAuditEntry(ctx, { entityType: 'task', entityId: task.id, action, oldValue, newValue }))
  }

  // ---------------------------------------------------------------- casos de uso

  async function listTasks(ctx, query) {
    rbac.assertCan(ctx.principal, 'tasks.view')
    const q = query || {}
    const pick = (key) => (q[key] === undefined || q[key] === '' ? undefined : q[key])
    const filters = assertValid(
      {
        project_id: pick('project_id'),
        task_type_id: pick('task_type_id'),
        status_id: pick('status_id'),
        priority_id: pick('priority_id'),
        assignee_id: pick('assignee_id'),
        responsible_id: pick('responsible_id'),
        search: pick('search'),
        category: pick('category'),
        tag_id: pick('tag_id'),
        sprint_id: pick('sprint_id'),
        plan_item_id: pick('plan_item_id'),
        in_report: pick('in_report'),
        mine_first: pick('mine_first'),
        pinned_first: pick('pinned_first'),
        it_visible: pick('it_visible'),
        urgency: pick('urgency'),
        area_id: pick('area_id'),
        company_id: pick('company_id'),
        kind: pick('kind'),
        mine: pick('mine'),
        finished_mine: pick('finished_mine'),
        completed_from: pick('completed_from'),
        completed_to: pick('completed_to'),
        due: pick('due'),
        due_today: pick('due_today'),
      },
      LIST_SCHEMA,
    )
    if (filters.completed_from && filters.completed_to && filters.completed_to < filters.completed_from) throw invalid({ completed_to: 'to_before_from' })
    const pagination = parsePagination(q)
    if (!rbac.can(ctx.principal, 'projects.view')) return { items: [], meta: buildPageMeta(pagination, 0) }

    let statusIds = filters.status_id ? [filters.status_id] : null
    if (filters.category) {
      const categories = filters.category.split(',').map((c) => c.trim())
      const inCategory = (await deps.statusRepository.list({ includeInactive: true }))
        .filter((s) => categories.indexOf(s.category) >= 0)
        .map((s) => s.id)
      statusIds = statusIds ? statusIds.filter((id) => inCategory.indexOf(id) >= 0) : inCategory
    }

    let search = null
    if (filters.search) {
      const fieldIds = (await deps.customFieldRepository.list({}))
        .filter((f) => f.searchable && SEARCHABLE_TYPES.indexOf(f.type) >= 0)
        .map((f) => f.id)
      search = { text: filters.search, fieldIds }
    }

    const viewAll = rbac.can(ctx.principal, 'projects.view_all')
    // `me` vira quem consulta; uma pessoa só segue como texto (o repositório aceita os dois)
    const people = (value) => {
      const list = toList(value)
      if (!list) return undefined
      const ids = Array.from(new Set(list.map((id) => (id === 'me' ? ctx.principal.userId : id))))
      return ids.length === 1 ? ids[0] : ids
    }
    const result = await tasks.list({
      // demandas internas (§45): também as dos responsáveis da mesma área de quem consulta
      scope: { userId: ctx.principal.userId, viewAll, areaMates: viewAll ? [] : demandDomain.areaMatesOf(await taskAccess.areas(), ctx.principal.userId) },
      kind: filters.kind,
      mineId: filters.mine === 'true' ? ctx.principal.userId : undefined,
      // Finalizadas (§56): o repositório já limita às concluídas; o período vale para qualquer lista
      finishedById: filters.finished_mine === 'true' ? ctx.principal.userId : undefined,
      completedFrom: filters.completed_from,
      completedTo: filters.completed_to,
      projectId: filters.project_id,
      typeId: filters.task_type_id,
      statusIds,
      priorityId: toList(filters.priority_id),
      assigneeId: people(filters.assignee_id),
      responsibleId: people(filters.responsible_id),
      due: filters.due ? { groups: toList(filters.due), today: filters.due_today || deps.clock.now().toISOString().slice(0, 10) } : undefined,
      tagId: filters.tag_id,
      sprintId: filters.sprint_id,
      planItemId: filters.plan_item_id,
      inReport: filters.in_report === undefined ? undefined : filters.in_report === 'true',
      itVisible: filters.it_visible === undefined ? undefined : filters.it_visible === 'true',
      urgency: toList(filters.urgency),
      areaId: filters.area_id,
      companyId: filters.company_id,
      search,
      sort: parseSort(q.sort, SORTABLE, 'code'),
      // "Minhas tarefas primeiro": as atribuídas a quem consulta vêm antes, cada grupo na ordem pedida
      firstAssigneeId: filters.mine_first === 'true' ? ctx.principal.userId : undefined,
      // as fixadas no topo, antes de qualquer outra ordem: as fixadas para mim (§55) e depois as para todos (§50);
      // só as que passam nos filtros
      pinnedFirst: filters.pinned_first === 'true',
      pinnedFor: ctx.principal.userId,
      pagination,
    })
    const refs = Object.assign(await refsFor(result.items, undefined, ctx.principal.userId), { scoped: await itProjects(ctx, result.items) })
    const meta = buildPageMeta(pagination, result.total)
    // com as fixadas no topo (§50/§55): quantas há (para todos, no total; para mim, só as de quem consulta) e os
    // limites — a Lista desliga "Fixar" quando não cabe mais nenhuma
    if (filters.pinned_first === 'true') meta.pins = await pinCounts(ctx)
    return { items: result.items.map((t) => presentSummary(t, refs)), meta }
  }

  /** Quantas fixadas há para todos e para quem consulta, com os limites (§50/§55). */
  async function pinCounts(ctx) {
    return {
      all: await deps.taskPinRepository.count(),
      max_all: taskDomain.MAX_PINNED,
      mine: await deps.taskPersonalPinRepository.count(ctx.principal.userId),
      max_mine: taskDomain.MAX_PERSONAL_PINNED,
    }
  }

  /** { projectId: true } dos projetos (das tarefas) em que a pessoa é Responsável TI limitado (§33). */
  async function itProjects(ctx, list) {
    const scoped = {}
    if (rbac.can(ctx.principal, 'projects.view_all') || list.length === 0) return scoped
    const ids = list.map((t) => t.projectId).filter((id, i, all) => all.indexOf(id) === i)
    const roles = await deps.projectMemberRepository.rolesForUser(ctx.principal.userId, ids)
    const projects = byId(await deps.projectRepository.findManyByIds(ids.filter((id) => roles[id] === 'it')))
    Object.keys(projects).forEach((id) => {
      if (projectDomain.resolveAccess(ctx.principal, projects[id], { role: 'it' }).limited) scoped[id] = true
    })
    return scoped
  }

  async function getTask(ctx, id) {
    const loaded = await loadTask(ctx, id)
    return presentDetail(ctx, loaded.task, loaded.project, loaded.access)
  }

  /** `options.forkedFrom`: tarefa de origem (fork); `options.extras(repos, task, links)`: passos extras na transação. */
  async function createTask(ctx, input, options) {
    const opts = options || {}
    const forkedFrom = opts.forkedFrom || null
    rbac.assertAuthenticated(ctx.principal)
    const raw = input || {}
    const parsed = await parseInput(raw, false)
    const data = parsed.data
    const projectId = typeof raw.project_id === 'string' ? raw.project_id : ''
    if (!projectId) throw invalid({ project_id: 'required' })
    if (!data.task_type_id) throw invalid({ task_type_id: 'required' })
    // "Com cópia" (ajuste 24/11): endereços que recebem o aviso da tarefa nova, uma vez
    const copyTo = emailDomain.parseCopyEmails(raw.cc_emails)
    if (copyTo.error) throw invalid({ cc_emails: copyTo.error })

    const { project, access } = await projectAccess(ctx.principal, projectId)
    if (!project) throw appError('PROJECT_NOT_FOUND')
    projectDomain.assertAccess(access, project, 'view')
    taskDomain.assertTaskAccess(access, project, 'create')

    const refs = await lookups()
    const type = activeOrInvalid(refs.types[data.task_type_id], 'task_type_id')
    const status = data.status_id
      ? activeOrInvalid(refs.statuses[data.status_id], 'status_id')
      : Object.keys(refs.statuses).map((k) => refs.statuses[k]).find((s) => s.isDefault && s.isActive !== false)
    const priority = data.priority_id
      ? activeOrInvalid(refs.priorities[data.priority_id], 'priority_id')
      : Object.keys(refs.priorities).map((k) => refs.priorities[k]).find((p) => p.isDefault && p.isActive !== false)
    if (!status) throw invalid({ status_id: 'required' })
    if (!priority) throw invalid({ priority_id: 'required' })
    const area = data.area_id ? activeOrInvalid(refs.areas[data.area_id], 'area_id') : null

    // Responsável que recebe e distribui (§45): nasce Sem atribuir; executor, status, prazo e estimativa são do fluxo
    const owner = data.demand_owner_id ? await flowOwner(data.demand_owner_id) : null
    if (owner) {
      // escolher quem recebe e distribui é como atribuir: precisa de tasks.assign no projeto
      taskDomain.assertTaskAccess(access, project, 'assign')
      const flow = {}
      FLOW_FIELDS.forEach((key) => {
        if (data[key] !== undefined) flow[key] = 'demand_flow'
      })
      if (Object.keys(flow).length > 0) throw invalid(flow)
    }

    if (data.assignee_id) {
      taskDomain.assertTaskAccess(access, project, 'assign')
      await assertParticipant(project, data.assignee_id, 'assignee_id', false)
    }
    if (data.reporter_id) await assertParticipant(project, data.reporter_id, 'reporter_id', true)
    if (data.sprint_id) await assertSprint(project, data.sprint_id)
    if (data.parent_task_id) await assertParent(project, null, data.parent_task_id)
    assertOneLink(data, parsed.cleared)
    if (data.plan_item_id) await assertPlanItem(project, data.plan_item_id)
    const stage = data.plan_group_id
      ? await stageRow(project, await assertPlanGroup(ctx, project, access, data.plan_group_id), {
          title: data.title,
          startDate: data.start_date || null,
          dueDate: data.due_date || null,
          assigneeId: data.assignee_id || null,
        })
      : null

    // campos do tipo (com os padrões dos visíveis que não vieram no corpo)
    const links = await typeLinks(type.id)
    const checked = await checkCustomValues(ctx, links, parsed.customValues, status, { creating: true })
    const createDatesIssue = timelineDomain.datesIssue(data.start_date || null, data.due_date || null)
    if (createDatesIssue) throw invalid({ start_date: createDatesIssue })

    const now = deps.clock.now()
    const dates = taskDomain.statusDates({}, null, status.category, now)
    const created = await deps.unitOfWork.run(async (repos) => {
      const number = await repos.taskRepository.nextNumber(project.id)
      // etapa escolhida: a linha nasce antes, na mesma transação, e a tarefa já sai ligada a ela
      const row = stage ? await createStageRow(repos, ctx, project, stage) : null
      const task = await repos.taskRepository.create({
        projectId: project.id,
        number,
        code: taskDomain.taskCode(project.key, number),
        title: data.title,
        description: data.description || '',
        typeId: type.id,
        statusId: status.id,
        priorityId: priority.id,
        creatorId: ctx.principal.userId,
        assigneeId: data.assignee_id || null,
        reporterId: data.reporter_id || ctx.principal.userId,
        parentTaskId: data.parent_task_id || null,
        forkedFromTaskId: forkedFrom ? forkedFrom.id : null,
        sprintId: data.sprint_id || null,
        planItemId: row ? row.id : data.plan_item_id || null,
        urgency: data.urgency || null,
        areaId: area ? area.id : null,
        demandStatus: owner ? 'unassigned' : '',
        demandOwnerId: owner ? owner.id : null,
        demandPastAssignees: [],
        startDate: data.start_date || null,
        dueDate: data.due_date || null,
        estimatedHours: data.estimated_hours === undefined ? null : data.estimated_hours,
        actualHours: data.actual_hours === undefined ? null : data.actual_hours,
        startedAt: dates.startedAt,
        completedAt: dates.completedAt,
        checklist: parsed.checklist || [],
        // nova tarefa entra no fim da coluna do seu status
        position: ((await repos.taskRepository.maxPosition(project.id, status.id)) || 0) + workflow.POSITION_STEP,
      })
      await repos.taskValueRepository.replace(task.id, checked.values, typesOf(links))
      if (parsed.tagIds && parsed.tagIds.length > 0) await repos.taskTagRepository.replace(task.id, parsed.tagIds)
      const withTags = Object.assign({}, task, { tagIds: parsed.tagIds || [] })
      const auditRefs = await refsFor([withTags], userIdsInValues(links, checked.values))
      const after = await snapshot(withTags, checked.values, links, auditRefs)
      // a cópia sai na mesma transação; o histórico guarda para quem foi (só o que entrou na fila)
      const copied = await notifier.copy(repos, { task, project, actorId: ctx.principal.userId, emails: copyTo.emails, responsibleName: owner ? owner.name : '' })
      await audit(
        repos,
        ctx,
        task,
        'task.created',
        null,
        Object.assign({ code: task.code }, forkedFrom ? { forked_from: taskLabel(forkedFrom) } : {}, compact(after), copied.length ? { copy_to: copied.join(', ') } : {}),
      )
      await notifier.notify(repos, { task, project, actorId: ctx.principal.userId, entries: [{ userId: task.assigneeId, type: 'assigned' }] })
      if (owner) await notifier.notify(repos, { task, project, actorId: ctx.principal.userId, entries: [{ userId: owner.id, type: 'demand_received' }] })
      // fork: cópia de anexos/relações e histórico da origem, na mesma transação
      if (opts.extras) await opts.extras(repos, task, links)
      return task
    })
    return presentDetail(ctx, created, project, access)
  }

  /** `options.position`: posição na coluna (moveTask e priorização do backlog); sem ela, troca de status vai para o fim. */
  async function updateTask(ctx, id, input, options) {
    const loaded = await loadTask(ctx, id)
    if (demandDomain.isDemand(loaded.task) && demandDomain.isSystemProject(loaded.project)) return updateDemand(ctx, loaded, input || {})
    const { task, project, access } = loaded
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    const raw = input || {}
    if (raw.project_id !== undefined && raw.project_id !== task.projectId) throw invalid({ project_id: 'immutable' })
    const parsed = await parseInput(raw, true)
    const data = parsed.data
    const cleared = parsed.cleared
    const refs = await lookups()

    const patch = {}
    // Responsável que recebe e distribui (§45): ligar, trocar ou desligar o fluxo — de quem pode atribuir no
    // projeto (quem só participa do fluxo não troca o responsável)
    const ownerChange = cleared.indexOf('demand_owner_id') >= 0 ? null : data.demand_owner_id
    let newOwner = null
    if (ownerChange !== undefined && ownerChange !== (task.demandOwnerId || null)) {
      taskDomain.assertTaskAccess(access, project, 'assign', task)
      if (ownerChange) {
        newOwner = await flowOwner(ownerChange)
        patch.demandOwnerId = newOwner.id
        if (!demandDomain.isDemand(task)) {
          const current = refs.statuses[task.statusId]
          patch.demandStatus = demandDomain.statusFromTask(task, current ? current.category : null)
        }
      } else {
        patch.demandOwnerId = null
        patch.demandStatus = ''
        patch.demandPastAssignees = []
      }
    }
    // com o fluxo ligado (antes e depois desta edição), status, executor, prazo e estimativa só pelo fluxo
    if (demandDomain.isDemand(task) && patch.demandStatus !== '') {
      const flow = {}
      if (data.status_id !== undefined && data.status_id !== task.statusId) flow.status_id = 'demand_flow'
      const nextAssignee = cleared.indexOf('assignee_id') >= 0 ? null : data.assignee_id
      if (nextAssignee !== undefined && nextAssignee !== (task.assigneeId || null)) flow.assignee_id = 'demand_flow'
      const nextDue = cleared.indexOf('due_date') >= 0 ? null : data.due_date
      if (nextDue !== undefined && (nextDue ? nextDue.getTime() : null) !== (task.dueDate ? new Date(task.dueDate).getTime() : null)) flow.due_date = 'demand_flow'
      const nextHours = cleared.indexOf('estimated_hours') >= 0 ? null : data.estimated_hours
      if (nextHours !== undefined && nextHours !== (task.estimatedHours || null)) flow.estimated_hours = 'demand_flow'
      if (Object.keys(flow).length > 0) throw invalid(flow)
    }
    if (data.title !== undefined) patch.title = data.title
    if (data.description !== undefined) patch.description = data.description
    if (data.task_type_id !== undefined && data.task_type_id !== task.typeId) patch.typeId = activeOrInvalid(refs.types[data.task_type_id], 'task_type_id').id
    if (data.status_id !== undefined && data.status_id !== task.statusId) patch.statusId = activeOrInvalid(refs.statuses[data.status_id], 'status_id').id
    if (data.priority_id !== undefined && data.priority_id !== task.priorityId) patch.priorityId = activeOrInvalid(refs.priorities[data.priority_id], 'priority_id').id
    const areaChange = cleared.indexOf('area_id') >= 0 ? null : data.area_id
    if (areaChange !== undefined && areaChange !== (task.areaId || null)) patch.areaId = areaChange ? activeOrInvalid(refs.areas[areaChange], 'area_id').id : null

    const assigneeChange = cleared.indexOf('assignee_id') >= 0 ? null : data.assignee_id
    if (assigneeChange !== undefined && assigneeChange !== (task.assigneeId || null)) {
      taskDomain.assertTaskAccess(access, project, 'assign', task)
      if (assigneeChange) await assertParticipant(project, assigneeChange, 'assignee_id', false)
      patch.assigneeId = assigneeChange
    }
    const reporterChange = cleared.indexOf('reporter_id') >= 0 ? null : data.reporter_id
    if (reporterChange !== undefined && reporterChange !== (task.reporterId || null)) {
      if (reporterChange) await assertParticipant(project, reporterChange, 'reporter_id', true)
      patch.reporterId = reporterChange
    }
    const sprintChange = cleared.indexOf('sprint_id') >= 0 ? null : data.sprint_id
    if (sprintChange !== undefined && sprintChange !== (task.sprintId || null)) {
      if (sprintChange) await assertSprint(project, sprintChange)
      patch.sprintId = sprintChange
    }
    const parentChange = cleared.indexOf('parent_task_id') >= 0 ? null : data.parent_task_id
    if (parentChange !== undefined && parentChange !== (task.parentTaskId || null)) {
      if (parentChange) await assertParent(project, task.id, parentChange)
      patch.parentTaskId = parentChange
    }
    const planItemChange = cleared.indexOf('plan_item_id') >= 0 ? null : data.plan_item_id
    if (planItemChange !== undefined && planItemChange !== (task.planItemId || null)) {
      if (planItemChange) await assertPlanItem(project, planItemChange)
      patch.planItemId = planItemChange
    }
    // etapa da Gestão: só para a tarefa que ainda não está na Gestão (trocar é pelo painel do elemento)
    assertOneLink(data, cleared)
    let stageGroup = null
    if (data.plan_group_id) {
      if (task.planItemId) throw invalid({ plan_group_id: 'already_linked' })
      stageGroup = await assertPlanGroup(ctx, project, access, data.plan_group_id)
    }
    const urgencyChange = cleared.indexOf('urgency') >= 0 ? null : data.urgency
    if (urgencyChange !== undefined && urgencyChange !== (task.urgency || null)) patch.urgency = urgencyChange
    if (cleared.indexOf('start_date') >= 0) patch.startDate = null
    else if (data.start_date !== undefined) patch.startDate = data.start_date
    if (cleared.indexOf('due_date') >= 0) patch.dueDate = null
    else if (data.due_date !== undefined) patch.dueDate = data.due_date
    const updateDatesIssue = timelineDomain.datesIssue(
      patch.startDate !== undefined ? patch.startDate : task.startDate || null,
      patch.dueDate !== undefined ? patch.dueDate : task.dueDate || null,
    )
    if (updateDatesIssue) throw invalid({ start_date: updateDatesIssue })
    ;['estimated_hours', 'actual_hours'].forEach((key) => {
      const target = key === 'estimated_hours' ? 'estimatedHours' : 'actualHours'
      if (cleared.indexOf(key) >= 0) patch[target] = null
      else if (data[key] !== undefined) patch[target] = data[key]
    })

    if (parsed.checklist !== undefined && JSON.stringify(parsed.checklist) !== JSON.stringify(task.checklist || [])) patch.checklist = parsed.checklist

    if (patch.statusId) {
      const from = refs.statuses[task.statusId]
      const to = refs.statuses[patch.statusId]
      // Usuário → Permissão → Projeto → Tarefa → Transição permitida (diretriz §32)
      if (!workflow.transitionAllowed(from, to)) throw appError('TRANSITION_NOT_ALLOWED', undefined, { from: from ? from.key : null, to: to.key })
      const dates = taskDomain.statusDates(task, from ? from.category : null, to.category, deps.clock.now())
      patch.startedAt = dates.startedAt
      patch.completedAt = dates.completedAt
      patch.position =
        options && options.position !== undefined ? options.position : ((await tasks.maxPosition(task.projectId, to.id)) || 0) + workflow.POSITION_STEP
    } else if (options && options.position !== undefined) {
      // Backlog: priorizar e trocar de sprint na mesma operação
      patch.position = options.position
    }

    // campos personalizados: os do tipo final; valores de campos fora dele são descartados
    const typeId = patch.typeId || task.typeId
    const links = await typeLinks(typeId)
    const previousLinks = patch.typeId ? await typeLinks(task.typeId) : links
    const saved = (await values.listByTasks([task.id]))[task.id] || {}
    // obrigatórios do status em que a tarefa vai ficar (diretriz §9)
    const finalStatus = refs.statuses[patch.statusId || task.statusId] || null
    const checked = await checkCustomValues(ctx, links, parsed.customValues, finalStatus, { saved, taskId: task.id })
    const valuesChanged = JSON.stringify(checked.values) !== JSON.stringify(saved)

    const currentTags = (await deps.taskTagRepository.listByTasks([task.id]))[task.id] || []
    const nextTags = parsed.tagIds === undefined ? currentTags : parsed.tagIds
    const tagsChanged = currentTags.slice().sort().join(',') !== nextTags.slice().sort().join(',')

    const before = Object.assign({}, task, { tagIds: currentTags })
    const next = Object.assign({}, task, patch, { tagIds: nextTags })
    const userIds = userIdsInValues(previousLinks, saved).concat(userIdsInValues(links, checked.values))
    const auditRefs = await refsFor([before, next], userIds)
    // a linha da etapa nasce com os dados que a tarefa vai ter (título, datas e responsável já editados)
    const stage = stageGroup ? await stageRow(project, stageGroup, next) : null
    const afterSnapshot = await snapshot(next, checked.values, links, auditRefs)
    if (stage) afterSnapshot.plan_item = stage.row.name
    const change = withDescription(changes(await snapshot(before, saved, previousLinks, auditRefs), afterSnapshot), task.description, next.description)
    if (!change) return presentDetail(ctx, task, project, access)

    const updated = await deps.unitOfWork.run(async (repos) => {
      if (stage) patch.planItemId = (await createStageRow(repos, ctx, project, stage)).id
      // atualizar a tarefa mesmo sem mudança de coluna própria renova o "updated" (ordenação por atividade)
      const result = await repos.taskRepository.update(task.id, patch)
      if (tagsChanged) await repos.taskTagRepository.replace(task.id, nextTags)
      if (valuesChanged) await repos.taskValueRepository.replace(task.id, checked.values, typesOf(links))
      await audit(repos, ctx, task, 'task.updated', change.oldValue, change.newValue)
      if (patch.assigneeId) await notifier.notify(repos, { task: result, project, actorId: ctx.principal.userId, entries: [{ userId: patch.assigneeId, type: 'assigned' }] })
      if (newOwner) await notifier.notify(repos, { task: result, project, actorId: ctx.principal.userId, entries: [{ userId: newOwner.id, type: 'demand_received' }] })
      if (patch.statusId) {
        await notifier.notify(repos, {
          task: result,
          project,
          actorId: ctx.principal.userId,
          entries: [
            { userId: result.assigneeId, type: 'status_changed' },
            { userId: result.creatorId, type: 'status_changed' },
          ],
          data: { status: refs.statuses[patch.statusId] ? refs.statuses[patch.statusId].name : '' },
        })
      }
      return result
    })
    return presentDetail(ctx, updated, project, access)
  }

  /**
   * Edição comum da demanda interna (§45): título, descrição, tipo, prioridade, departamento (obrigatório),
   * urgência e os campos do tipo (como na tarefa: obrigatórios do status atual) — quem pediu, o responsável,
   * quem executa e `projects.view_all`. Status, executor, prazo e estimativa mudam pelo fluxo
   * (application/demands.js); o resto não se aplica (`demand_flow`).
   */
  async function updateDemand(ctx, loaded, raw) {
    const { task, project, access } = loaded
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    const blocked = {}
    DEMAND_FLOW.forEach((key) => {
      if (raw[key] !== undefined) blocked[key] = 'demand_flow'
    })
    if (raw.project_id !== undefined && raw.project_id !== task.projectId) blocked.project_id = 'demand_flow'
    if (Object.keys(blocked).length > 0) throw invalid(blocked)
    const editable = {}
    DEMAND_EDITABLE.forEach((key) => {
      if (raw[key] !== undefined) editable[key] = raw[key]
    })
    const parsed = await parseInput(editable, true)
    const data = parsed.data
    if (parsed.cleared.indexOf('area_id') >= 0) throw invalid({ area_id: 'required' })
    const refs = await lookups()
    const patch = {}
    if (data.title !== undefined) patch.title = data.title
    if (data.description !== undefined) patch.description = data.description
    if (data.task_type_id !== undefined && data.task_type_id !== task.typeId) patch.typeId = activeOrInvalid(refs.types[data.task_type_id], 'task_type_id').id
    if (data.priority_id !== undefined && data.priority_id !== task.priorityId) patch.priorityId = activeOrInvalid(refs.priorities[data.priority_id], 'priority_id').id
    if (data.area_id !== undefined && data.area_id !== task.areaId) patch.areaId = activeOrInvalid(refs.areas[data.area_id], 'area_id').id
    if (parsed.cleared.indexOf('company_id') >= 0) {
      // com empresa ativa, a demanda não volta a ficar sem empresa
      if (task.companyId && companyDomain.companyRequired(Object.values(refs.companies))) throw invalid({ company_id: 'required' })
      if (task.companyId) patch.companyId = null
    } else if (data.company_id !== undefined && data.company_id !== task.companyId) {
      const company = refs.companies[data.company_id]
      if (!company || company.active === false) throw invalid({ company_id: 'invalid_option' })
      patch.companyId = company.id
    }
    const urgency = parsed.cleared.indexOf('urgency') >= 0 ? null : data.urgency
    if (urgency !== undefined && urgency !== (task.urgency || null)) patch.urgency = urgency
    // campos do tipo final (os de fora dele são descartados), exigidos no status atual — o passo é do fluxo
    const links = await typeLinks(patch.typeId || task.typeId)
    const previousLinks = patch.typeId ? await typeLinks(task.typeId) : links
    const saved = (await values.listByTasks([task.id]))[task.id] || {}
    const checked = await checkCustomValues(ctx, links, parsed.customValues, refs.statuses[task.statusId] || null, { saved, taskId: task.id })
    const valuesChanged = JSON.stringify(checked.values) !== JSON.stringify(saved)
    const name = (map, key) => (key && map[key] ? map[key].name : null)
    const view = async (t, taskValues, fieldLinks) =>
      Object.assign(
        {
          title: t.title,
          description: truncate(t.description || '', 1000),
          task_type: name(refs.types, t.typeId),
          task_priority: name(refs.priorities, t.priorityId),
          area: name(refs.areas, t.areaId),
          company: name(refs.companies, t.companyId),
          urgency: t.urgency || null,
        },
        await customDisplay(fieldLinks, taskValues),
      )
    const change = withDescription(
      changes(await view(task, saved, previousLinks), await view(Object.assign({}, task, patch), checked.values, links)),
      task.description,
      patch.description === undefined ? task.description : patch.description,
    )
    if (!change) return presentDetail(ctx, task, project, access)
    const updated = await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskRepository.update(task.id, patch)
      if (valuesChanged) await repos.taskValueRepository.replace(task.id, checked.values, typesOf(links))
      await audit(repos, ctx, task, 'task.updated', change.oldValue, change.newValue)
      return result
    })
    return presentDetail(ctx, updated, project, access)
  }

  /**
   * Liga/desliga a tarefa no informe do projeto (§29). Não passa pela edição completa: não exige os
   * obrigatórios do status nem mexe em outros campos; grava no histórico.
   */
  async function setTaskReport(ctx, id, input) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    // o que sai no informe é da seção Informe (§35); o Responsável TI não tem a seção; demanda não tem informe (§45)
    if (access.scoped || access.demand || !projectDomain.canSeeSection(access, 'report')) throw appError('FORBIDDEN')
    const value = (input || {}).in_report
    if (typeof value !== 'boolean') throw invalid({ in_report: 'invalid_type' })
    if (value === !task.reportExcluded) return presentDetail(ctx, task, project, access)
    const updated = await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskRepository.update(task.id, { reportExcluded: !value })
      await audit(repos, ctx, task, 'task.updated', { in_report: !value }, { in_report: value })
      return result
    })
    return presentDetail(ctx, updated, project, access)
  }

  /**
   * Marca a tarefa como visível para o Responsável TI do projeto (§36), direto da lista: quem edita a
   * tarefa (não o próprio Responsável TI); não exige os obrigatórios do status; grava no histórico.
   */
  async function setTaskItVisible(ctx, id, input) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    // demanda interna (§45) não tem Responsável TI de projeto
    if (access.scoped || access.demand) throw appError('FORBIDDEN')
    const value = (input || {}).it_visible
    if (typeof value !== 'boolean') throw invalid({ it_visible: 'invalid_type' })
    if (value === !!task.itVisible) return presentDetail(ctx, task, project, access)
    const updated = await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskRepository.update(task.id, { itVisible: value })
      await audit(repos, ctx, task, 'task.updated', { it_visible: !value }, { it_visible: value })
      return result
    })
    return presentDetail(ctx, updated, project, access)
  }

  /** Urgência (semáforo alta/média/baixa ou nenhuma, §31): muda direto da lista, sem exigir os campos do status. */
  async function setTaskUrgency(ctx, id, input) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    const raw = (input || {}).urgency
    if (raw !== null && taskDomain.URGENCY_LEVELS.indexOf(raw) < 0) throw invalid({ urgency: 'invalid_option' })
    const before = task.urgency || null
    if (raw === before) return presentDetail(ctx, task, project, access)
    const updated = await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskRepository.update(task.id, { urgency: raw })
      await audit(repos, ctx, task, 'task.updated', { urgency: before }, { urgency: raw })
      return result
    })
    return presentDetail(ctx, updated, project, access)
  }

  /**
   * Área responsável (§32): muda direto da lista (como a urgência), sem exigir os campos do status;
   * `null` limpa. Só área ativa; a que a tarefa já tem continua valendo mesmo inativa.
   */
  async function setTaskArea(ctx, id, input) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    const raw = (input || {}).area_id
    if (raw !== null && typeof raw !== 'string') throw invalid({ area_id: 'invalid_type' })
    const before = task.areaId || null
    if ((raw || null) === before) return presentDetail(ctx, task, project, access)
    const areas = byId(await deps.areaRepository.list({ includeInactive: true }))
    const next = raw ? activeOrInvalid(areas[raw], 'area_id').id : null
    const label = (areaId) => (areaId && areas[areaId] ? areas[areaId].name : null)
    const updated = await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskRepository.update(task.id, { areaId: next })
      await audit(repos, ctx, task, 'task.updated', { area: label(before) }, { area: label(next) })
      return result
    })
    return presentDetail(ctx, updated, project, access)
  }

  /**
   * "Com cópia" numa tarefa que já existe (ajuste 24/11/2026): manda o aviso da tarefa aos endereços, uma vez —
   * o mesmo e-mail da abertura (código e título no assunto, a descrição no corpo). De quem edita a tarefa; como
   * as outras ações diretas, não passa pela edição completa (não exige os obrigatórios do status) e grava no
   * histórico para quem foi. Devolve `{ copy_to }`: os endereços que entraram na fila — vazio com o envio de
   * e-mails desligado.
   */
  async function sendTaskCopy(ctx, id, input) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    const raw = (input || {}).cc_emails
    const copyTo = emailDomain.parseCopyEmails(raw)
    if (copyTo.error) throw invalid({ cc_emails: copyTo.error })
    if (copyTo.emails.length === 0) throw invalid({ cc_emails: 'required' })
    const nameOf = async (userId) => {
      const user = userId ? await deps.userRepository.findById(userId) : null
      return user ? user.name : ''
    }
    const [responsibleName, requesterName] = await Promise.all([nameOf(task.demandOwnerId), nameOf(task.reporterId || task.creatorId)])
    const copied = await deps.unitOfWork.run(async (repos) => {
      const sent = await notifier.copy(repos, { task, project, actorId: ctx.principal.userId, emails: copyTo.emails, responsibleName, requesterName, later: true })
      if (sent.length > 0) await audit(repos, ctx, task, 'task.updated', { copy_to: null }, { copy_to: sent.join(', ') })
      return sent
    })
    return { copy_to: copied }
  }

  async function deleteTask(ctx, id) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'delete', task)
    await deps.unitOfWork.run(async (repos) => {
      for (const child of await repos.taskRepository.listChildren(task.id)) {
        await repos.taskRepository.update(child.id, { parentTaskId: null })
        await audit(repos, ctx, child, 'task.updated', { parent: taskLabel(task) }, { parent: null })
      }
      for (const rel of await repos.relationRepository.listByTask(task.id)) {
        const otherId = rel.sourceId === task.id ? rel.targetId : rel.sourceId
        await audit(repos, ctx, { id: otherId }, 'task.unlinked', { [`rel:${relationDomain.viewType(rel, otherId)}`]: taskLabel(task) }, null)
      }
      await repos.relationRepository.deleteByTask(task.id)
      await repos.taskRepository.delete(task.id)
      await audit(repos, ctx, task, 'task.deleted', { code: task.code, title: task.title }, null)
    })
    return { deleted: true }
  }

  /**
   * Fixa a tarefa no topo da Lista de tarefas, para todas as pessoas (§50, ADR-064): quem pode editar a tarefa
   * (mesma regra da edição); no máximo `MAX_PINNED` (TASK_PIN_LIMIT); já fixada não muda nada. Histórico
   * `task.pinned`; não exige os campos obrigatórios do status nem renova o "atualizada" da tarefa.
   */
  async function pinTask(ctx, id) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskPinRepository.pin(task.id, ctx.principal.userId, taskDomain.MAX_PINNED)
      if (result.status === 'full') throw appError('TASK_PIN_LIMIT', undefined, { max: taskDomain.MAX_PINNED })
      if (result.status === 'pinned') await audit(repos, ctx, task, 'task.pinned', null, { pinned: true })
    })
    return presentDetail(ctx, task, project, access)
  }

  /** Desafixa (§50): a mesma regra de quem fixa; não fixada não muda nada. Histórico `task.unpinned`. */
  async function unpinTask(ctx, id) {
    const { task, project, access } = await loadTask(ctx, id)
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    await deps.unitOfWork.run(async (repos) => {
      const removed = await repos.taskPinRepository.unpin(task.id)
      if (removed) await audit(repos, ctx, task, 'task.unpinned', { pinned: true }, null)
    })
    return presentDetail(ctx, task, project, access)
  }

  /**
   * Fixa a tarefa no topo da Lista de quem pede, só para ela (§55, ADR-068): quem vê a tarefa; no máximo
   * `MAX_PERSONAL_PINNED` por pessoa (TASK_PIN_PERSONAL_LIMIT); já fixada não muda nada. Preferência pessoal e
   * privada: sem histórico da tarefa e sem tempo real; não renova o "atualizada" da tarefa.
   */
  async function pinTaskForMe(ctx, id) {
    const { task, project, access } = await loadTask(ctx, id)
    await deps.unitOfWork.run(async (repos) => {
      const result = await repos.taskPersonalPinRepository.pin(task.id, ctx.principal.userId, taskDomain.MAX_PERSONAL_PINNED)
      if (result.status === 'full') throw appError('TASK_PIN_PERSONAL_LIMIT', undefined, { max: taskDomain.MAX_PERSONAL_PINNED })
    })
    return presentDetail(ctx, task, project, access)
  }

  /** Desafixa para quem pede (§55): a mesma regra de quem fixa; não fixada não muda nada; sem histórico. */
  async function unpinTaskForMe(ctx, id) {
    const { task, project, access } = await loadTask(ctx, id)
    await deps.unitOfWork.run(async (repos) => repos.taskPersonalPinRepository.unpin(task.id, ctx.principal.userId))
    return presentDetail(ctx, task, project, access)
  }

  /**
   * Kanban: move a tarefa para `status_id` entre `prev_id` (card acima) e `next_id` (card abaixo).
   * Mudar de coluna segue as regras de edição (transição, datas, histórico, notificações);
   * reordenar dentro da mesma coluna só muda a posição (sem histórico).
   */
  async function moveTask(ctx, id, input) {
    const { task, project, access } = await loadTask(ctx, id)
    // demanda interna (§45): o passo muda pelo fluxo da demanda, não pelo quadro
    if (demandDomain.isDemand(task)) throw invalid({ status_id: 'demand_flow' })
    taskDomain.assertTaskAccess(access, project, 'edit', task)
    const raw = input || {}
    const statusId = typeof raw.status_id === 'string' && raw.status_id ? raw.status_id : task.statusId

    const neighbor = async (key) => {
      const neighborId = raw[key]
      if (typeof neighborId !== 'string' || !neighborId || neighborId === task.id) return null
      const found = await tasks.findById(neighborId)
      return found && found.projectId === task.projectId && found.statusId === statusId ? found : null
    }
    const place = async () => {
      const prev = await neighbor('prev_id')
      const next = await neighbor('next_id')
      return workflow.positionBetween(prev ? prev.position : null, next ? next.position : null, await tasks.maxPosition(task.projectId, statusId))
    }
    let position = await place()
    if (position === null) {
      // sem espaço entre os vizinhos: renumera a coluna e calcula de novo
      await deps.unitOfWork.run(async (repos) => repos.taskRepository.renumber(task.projectId, statusId))
      position = await place()
    }

    if (statusId !== task.statusId) return updateTask(ctx, id, { status_id: statusId }, { position })
    const moved = await deps.unitOfWork.run(async (repos) => repos.taskRepository.update(task.id, { position }))
    return presentDetail(ctx, moved, project, access)
  }

  /**
   * Resumos de tarefas (quadro Kanban, backlog, ficha…). `ctx` (opcional) esconde as referências fechadas
   * ao Responsável TI nos projetos em que a pessoa é limitada (resumo do projeto, §33).
   */
  async function summarize(list, ctx) {
    const refs = await refsFor(list, undefined, ctx && ctx.principal ? ctx.principal.userId : undefined)
    if (ctx) refs.scoped = await itProjects(ctx, list)
    return list.map((t) => presentSummary(t, refs))
  }

  // typeLinks, checkCustomValues e customDisplay: os campos do tipo na demanda interna (application/demands.js, §45)
  return {
    listTasks,
    getTask,
    createTask,
    updateTask,
    setTaskReport,
    setTaskItVisible,
    setTaskUrgency,
    setTaskArea,
    pinTask,
    unpinTask,
    pinTaskForMe,
    unpinTaskForMe,
    sendTaskCopy,
    deleteTask,
    moveTask,
    summarize,
    typeLinks,
    checkCustomValues,
    customDisplay,
  }
}

/** Tipo de cada campo (a infraestrutura usa para indexar o valor na coluna certa). */
function typesOf(links) {
  const map = {}
  links.forEach((link) => {
    map[link.field.id] = link.field.type
  })
  return map
}

/** Remove chaves vazias (o registro de criação mostra só o que foi preenchido). */
function compact(value) {
  const out = {}
  Object.keys(value).forEach((key) => {
    const v = value[key]
    if (v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)) out[key] = v
  })
  return out
}

module.exports = { createTaskService, customValuesInput, typesOf }
