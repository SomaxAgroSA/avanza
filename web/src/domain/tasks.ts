import type { CompanyRef } from './companies'
import type { Page, SortState } from './pagination'
import type { Attachment } from './attachments'
import type { PlanItemRef } from './plan'
import type { SprintRef } from './sprints'
import type { UserSummary } from './projects'
import { isRequiredIn, valueIssue, type FieldValue, type OptionColor, type TaskTypeField, type TaskTypeIcon } from './task-config'
import type { AreaRef, StatusCategory } from './workflow'
import type { Urgency } from './urgency'
import { INTERNAL_PROJECT, type DemandInfo } from './demands'

export interface TaskStatusRef {
  id: string
  key: string
  name: string
  color: OptionColor
  category: StatusCategory
}

export interface TaskPriorityRef {
  id: string
  key: string
  name: string
  color: OptionColor
}

export interface TagRef {
  id: string
  name: string
  color: OptionColor
}

export interface Tag extends TagRef {
  taskCount: number
}

export interface ChecklistItem {
  /** Itens novos ainda sem id (o servidor gera). */
  id?: string
  text: string
  done: boolean
}

export interface TaskComment {
  id: string
  taskId: string
  author: UserSummary | null
  /** Texto com Markdown simples e menções `@[Nome](id)`; vazio se excluído. */
  content: string
  mentions: UserSummary[]
  attachments: Attachment[]
  deleted: boolean
  createdAt: Date | null
  editedAt: Date | null
  capabilities: { edit: boolean; delete: boolean }
}

export interface TaskSummary {
  id: string
  code: string
  number: number
  title: string
  project: { id: string; key: string; name: string } | null
  type: { id: string; key: string; name: string; icon: TaskTypeIcon; color: OptionColor } | null
  status: TaskStatusRef | null
  priority: TaskPriorityRef | null
  /** Sprint planejada (backlog). */
  sprint: SprintRef | null
  creator: UserSummary | null
  assignee: UserSummary | null
  reporter: UserSummary | null
  parentTaskId: string | null
  /** Início planejado (timeline); somente dia (meia-noite UTC). */
  startDate: Date | null
  /** Somente dia (meia-noite UTC). */
  dueDate: Date | null
  estimatedHours: number | null
  actualHours: number | null
  startedAt: Date | null
  completedAt: Date | null
  createdAt: Date | null
  updatedAt: Date | null
  tags: TagRef[]
  checklistProgress: { done: number; total: number }
  commentCount: number
  attachmentCount: number
  /** Subtarefas (done = encerradas). */
  subtaskProgress: { done: number; total: number }
  /** Algum bloqueio (bloqueado por / depende de) ainda aberto. */
  blocked: boolean
  /** Elemento da Gestão de projetos que a tarefa executa (ver plan-tasks.ts); null/ausente = sem vínculo. */
  planItem?: PlanItemRef | null
  /** Entra no informe do projeto (aba Informe); padrão: sim. */
  inReport: boolean
  /** O Responsável TI do projeto vê a tarefa (regras §36), além das atribuídas a ele. */
  itVisible: boolean
  /** Fixada no topo da Lista de tarefas (§50), igual para todas as pessoas; null/ausente = não fixada. */
  pinned?: TaskPin | null
  /** Fixada no topo da Lista só para quem olha (§55): pessoal e privada; null/ausente = não fixada para mim. */
  pinnedMine?: { at: Date } | null
  /** Urgência (semáforo); null = sem urgência. */
  urgency: Urgency | null
  /** Área responsável; null = sem área. */
  area: AreaRef | null
  /** Empresa (§46): a do projeto ou, na demanda interna, a dela; null/ausente = sem empresa. */
  company?: CompanyRef | null
  /**
   * Demanda interna (§45): tarefa sem projeto (`project` = null), pedida a uma pessoa (o responsável).
   * null/ausente = tarefa de projeto.
   */
  demand?: DemandInfo | null
}

/** Quem fixou a tarefa no topo da Lista e quando (§50). */
export interface TaskPin {
  /** null = a pessoa que fixou foi excluída. */
  by: UserSummary | null
  at: Date
}

/** No máximo 10 tarefas fixadas ao mesmo tempo, para todos (§50; o servidor confere: TASK_PIN_LIMIT). */
export const MAX_PINNED_TASKS = 10

/** No máximo 10 tarefas fixadas para mim, por pessoa (§55; o servidor confere: TASK_PIN_PERSONAL_LIMIT). */
export const MAX_PERSONAL_PINNED_TASKS = 10

/** Quantas fixadas há (para todos, no total; para mim, só as de quem olha) e os limites (§50/§55). */
export interface TaskPinCounts {
  all: number
  maxAll: number
  mine: number
  maxMine: number
}

/** Página da Lista de tarefas: com as fixadas no topo, também as contagens delas (`pins`). */
export type TaskPage = Page<TaskSummary> & { pins?: TaskPinCounts }

/** O que o 📌 da linha oferece a quem olha (§50/§55). */
export interface PinChoices {
  /** "Fixar para mim": o perfil mostra (qualquer pessoa que vê a Lista). */
  mine: boolean
  /** "Fixar para todos": o perfil mostra e a pessoa edita tarefas. */
  all: boolean
  /**
   * Como o botão age: `menu` (as duas opções), `mine` ou `all` (um clique, sem menu), `info` (só mostra a fixação
   * para todos, sem ação: o perfil mostra "para todos" mas a pessoa não edita) ou `none` (sem botão).
   */
  mode: 'menu' | 'mine' | 'all' | 'info' | 'none'
}

/**
 * O que o 📌 oferece (§55): o perfil ("O que aparece", §48) diz quais opções aparecem — "Fixar para mim"
 * (`tasks.row_actions.pin_mine`) e "Fixar para todos" (`tasks.row_actions.pin`) — e "para todos" ainda exige editar
 * tarefas. Com as duas, um menu; com uma, um clique; com nenhuma, sem botão (as fixadas para todos seguem no topo).
 */
export function pinChoices(options: { showsMine: boolean; showsAll: boolean; canEdit: boolean }): PinChoices {
  const mine = options.showsMine
  const all = options.showsAll && options.canEdit
  if (mine && all) return { mine, all, mode: 'menu' }
  if (mine) return { mine, all, mode: 'mine' }
  if (all) return { mine, all, mode: 'all' }
  return { mine, all, mode: options.showsAll ? 'info' : 'none' }
}

/** Como a tarefa está fixada para quem olha: a fixação dela manda na cor do 📌 (azul) sobre a para todos (verde). */
export type PinState = 'both' | 'mine' | 'all' | 'none'

export function pinStateOf(task: Pick<TaskSummary, 'pinned' | 'pinnedMine'>): PinState {
  if (task.pinnedMine && task.pinned) return 'both'
  if (task.pinnedMine) return 'mine'
  if (task.pinned) return 'all'
  return 'none'
}

/** Cabe mais uma fixada? Sem as contagens (página sem `pins`), deixa tentar (o servidor confere). */
export function pinRoom(counts: TaskPinCounts | undefined): { mine: boolean; all: boolean } {
  return { mine: !counts || counts.mine < counts.maxMine, all: !counts || counts.all < counts.maxAll }
}

export interface TaskCapabilities {
  edit: boolean
  delete: boolean
  assign: boolean
  /** Pode comentar (qualquer pessoa com acesso ao projeto, fora de projeto arquivado). */
  comment: boolean
  /** Relacionar com outras tarefas (tasks.link). */
  link: boolean
  /** Fazer fork (tasks.fork). */
  fork: boolean
}

export interface TaskRef {
  id: string
  code: string
  title: string
}

export interface TaskDetail extends TaskSummary {
  description: string
  /** Valores por nome técnico do campo. */
  customValues: Record<string, FieldValue>
  checklist: ChecklistItem[]
  /** Tarefa pai (subtarefa) e origem do fork. */
  parent: TaskRef | null
  forkedFrom: TaskRef | null
  /** Campos do tipo (base do formulário dinâmico). */
  fields: TaskTypeField[]
  capabilities: TaskCapabilities
}

export interface TaskInput {
  projectId?: string
  /** "Com cópia" (ajuste 24/11): e-mails que recebem o aviso da tarefa nova, uma vez; só na criação. */
  ccEmails?: string[]
  taskTypeId?: string
  title?: string
  description?: string
  statusId?: string
  priorityId?: string
  /** null limpa. */
  assigneeId?: string | null
  reporterId?: string | null
  /** AAAA-MM-DD; null limpa. Não pode passar do prazo. */
  startDate?: string | null
  /** AAAA-MM-DD; null limpa. */
  dueDate?: string | null
  estimatedHours?: number | null
  actualHours?: number | null
  customValues?: Record<string, FieldValue>
  tagIds?: string[]
  checklist?: ChecklistItem[]
  /** null tira da sprint. */
  sprintId?: string | null
  /** Subtarefa: tarefa pai (null solta). */
  parentTaskId?: string | null
  /** Elemento ou subelemento da Gestão do mesmo projeto (null desvincula). */
  planItemId?: string | null
  /**
   * Etapa da Gestão (grupo do quadro do mesmo projeto): o servidor cria nela uma linha com o título, as
   * datas e o responsável da tarefa e liga a tarefa a ela. Na edição, só para a tarefa ainda sem elemento.
   */
  planGroupId?: string
  /** Área responsável ativa (null limpa). */
  areaId?: string | null
  /** Urgência (§31, semáforo); null = sem urgência. */
  urgency?: Urgency | null
  /** Empresa ativa (§46): só na demanda interna (a tarefa de projeto herda a do projeto). */
  companyId?: string | null
  /**
   * Responsável que recebe e distribui (§45): qualquer pessoa ativa, mesmo de fora do projeto. Liga o fluxo
   * da demanda na tarefa (status, executor, prazo e estimativa passam a mudar só pelo fluxo); null desliga.
   */
  demandOwnerId?: string | null
}

// ---------------------------------------------------------------- menções (@)

export interface MentionPerson {
  id: string
  name: string
  /** Ainda não vê a tarefa: mencionada, passa a vê-la e comentar (ajuste 23/11). */
  outside?: boolean
}

/** Formato salvo: `@[Nome](id)`. */
const MENTION_PATTERN = /@\[([^\]\n]{1,120})\]\(([A-Za-z0-9_]{1,64})\)/g

/** Salvo -> exibido no editor ("@Nome") + pessoas mencionadas. */
export function mentionsToDisplay(content: string): { text: string; people: MentionPerson[] } {
  const people: MentionPerson[] = []
  const text = content.replace(MENTION_PATTERN, (_, name: string, id: string) => {
    if (!people.some((p) => p.id === id)) people.push({ id, name })
    return `@${name}`
  })
  return { text, people }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Exibido -> salvo: cada "@Nome" de uma pessoa escolhida na lista vira `@[Nome](id)`.
 * Nomes mais longos primeiro (evita "@Ana" casar dentro de "@Ana Paula").
 * Se o texto "@Nome" foi apagado, a pessoa simplesmente não é mencionada.
 */
export function mentionsToStorage(text: string, people: MentionPerson[]): string {
  let result = text
  const sorted = [...people].sort((a, b) => b.name.length - a.name.length)
  sorted.forEach((person, index) => {
    const pattern = new RegExp(`@${escapeRegExp(person.name)}(?![\\p{L}\\p{N}_])`, 'gu')
    result = result.replace(pattern, `\u0000${index}\u0000`)
  })
  sorted.forEach((person, index) => {
    result = result.split(`\u0000${index}\u0000`).join(`@[${person.name}](${person.id})`)
  })
  return result
}

/**
 * Consulta de menção em andamento: texto digitado depois de "@" até o cursor
 * (sem quebra de linha; "@" no início ou depois de espaço/pontuação). null = não está mencionando.
 */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret)
  const at = before.lastIndexOf('@')
  if (at < 0) return null
  const prev = at === 0 ? ' ' : before.charAt(at - 1)
  if (!/[\s([{"'.,;:!?]/.test(prev)) return null
  const query = before.slice(at + 1)
  if (query.length > 40 || /[\n@]/.test(query) || /^\s/.test(query)) return null
  return { start: at, query }
}

export const TASK_SORTS = ['code', 'title', 'created_at', 'updated_at', 'due_date', 'priority', 'status', 'completed_at'] as const

/** Tarefa encerrada (concluída ou cancelada). */
/**
 * Filtros da barra das listas de tarefas (página Tarefas e aba Tarefas do projeto; ajuste 18/11): Status,
 * Prioridade, Urgência e Responsável (o da coluna Responsável: `responsible_id`, ver `responsibleOf`). Área,
 * Situação, Tipo, Projeto, Etiquetas, Visível para TI e No informe deixaram de ser filtros (as colunas continuam).
 */
export const TASK_LIST_FILTERS = ['status', 'priority', 'urgency', 'responsible', 'company'] as const

/**
 * Responsável da tarefa nas listas (ajuste 20/11): quem recebe e distribui (§45) ou, sem ele, a pessoa
 * atribuída. Na tarefa comum é a mesma pessoa da coluna "Atribuída a".
 */
export function responsibleOf(task: Pick<TaskSummary, 'assignee' | 'demand'>): UserSummary | null {
  return task.demand?.owner ?? task.assignee
}

/** Com quem recebe e distribui, mas ainda sem ninguém atribuído ("Sem atribuir"). */
export function awaitingAssignment(task: Pick<TaskSummary, 'assignee' | 'demand'>): boolean {
  return !!task.demand?.owner && !task.assignee
}

/**
 * Lista de tarefas do menu (§44): "Minhas tarefas" (atribuídas a quem olha), "Finalizadas" (§56: as concluídas
 * por quem olha) ou "Ver todas" (as dos projetos que a pessoa vê), nessa ordem. Abre em "Ver todas" para quem vê
 * todos os projetos (`projects.view_all`) e em "Minhas" para os demais; depois, a última escolha da pessoa. A barra
 * tem Status, Prioridade e Urgência — o Responsável sai, o escopo decide.
 */
export const TASK_SCOPES = ['mine', 'finished', 'all'] as const
export type TaskScope = (typeof TASK_SCOPES)[number]

export const isTaskScope = (value: unknown): value is TaskScope => (TASK_SCOPES as readonly unknown[]).includes(value)

/**
 * Escopo com que a Lista abre: a última escolha guardada, se o perfil a mostra (`visible`, §48); senão "Ver todas"
 * para quem vê tudo e "Minhas tarefas" para os demais; se o perfil esconde esse também, o primeiro visível.
 */
export function initialTaskScope(stored: unknown, seesAll: boolean, visible: readonly TaskScope[] = TASK_SCOPES): TaskScope {
  if (isTaskScope(stored) && visible.includes(stored)) return stored
  const preferred: TaskScope = seesAll ? 'all' : 'mine'
  return visible.includes(preferred) ? preferred : (visible[0] ?? preferred)
}
export const TASK_SCOPE_FILTERS = ['status', 'priority', 'urgency', 'company', 'responsible', 'assignee', 'project', 'due_date'] as const

/**
 * Filtros da barra em "Finalizadas" (§56): o período da finalização (`completed_at`, no lugar do Status) e os demais
 * da Lista; sem Status (todas concluídas) e sem Prazo (a coluna vira "Finalizada").
 */
export const FINISHED_SCOPE_FILTERS = ['completed_at', 'priority', 'urgency', 'company', 'responsible', 'assignee', 'project'] as const

/** O filtro "Finalizada" (§56): sem escolha, qualquer data; os períodos contam no calendário de quem olha. */
export const COMPLETED_PERIODS = ['this_month', 'last_month', 'last_90_days', 'this_year'] as const
export type CompletedPeriod = (typeof COMPLETED_PERIODS)[number]

/**
 * Intervalo de um período do filtro "Finalizada" (§56) em instantes ISO — `from` inclusive, `to` exclusive —, pelo
 * calendário local de quem olha (meia-noite local): este mês, o mês passado, os últimos 90 dias (de 89 dias atrás até
 * amanhã, contando hoje) e este ano. Sem período (qualquer data) ou com um valor desconhecido: null.
 */
export function completedRange(period: string | undefined, now: Date = new Date()): { from: string; to: string } | null {
  const year = now.getFullYear()
  const month = now.getMonth()
  const day = now.getDate()
  const at = (y: number, m: number, d: number) => new Date(y, m, d).toISOString()
  if (period === 'this_month') return { from: at(year, month, 1), to: at(year, month + 1, 1) }
  if (period === 'last_month') return { from: at(year, month - 1, 1), to: at(year, month, 1) }
  if (period === 'last_90_days') return { from: at(year, month, day - 89), to: at(year, month, day + 1) }
  if (period === 'this_year') return { from: at(year, 0, 1), to: at(year + 1, 0, 1) }
  return null
}

/**
 * Grupos do filtro Prazo (ajuste 24/11/2026), em relação a hoje: vencidas, hoje, os próximos 7 dias, mais
 * adiante e sem prazo — os mesmos do servidor (backend/src/domain/task.js#DUE_GROUPS).
 */
export const DUE_GROUPS = ['overdue', 'today', 'next7', 'later', 'none'] as const

/** O dia de quem olha (AAAA-MM-DD), para o servidor saber o que é "hoje" no filtro Prazo. */
export function localDay(date: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** Com projeto · Sem projeto (§45): tarefas de projeto, demandas internas ou as duas. */
export type TaskKind = 'all' | 'project' | 'demand'

/** Categorias de status das tarefas abertas (o filtro `category` da API). */
export const OPEN_TASK_CATEGORIES = 'backlog,todo,in_progress'

/**
 * Ordem inicial de cada escopo: Minhas pelo prazo (sem prazo no fim, o servidor garante); Finalizadas pela última
 * finalizada (§56); Todas pelas movidas mais recentes.
 */
export const TASK_SCOPE_SORT: Record<TaskScope, SortState> = {
  mine: { id: 'due_date', direction: 'asc' },
  finished: { id: 'completed_at', direction: 'desc' },
  all: { id: 'updated_at', direction: 'desc' },
}

/**
 * Só os filtros da barra do escopo (um filtro antigo guardado, inclusive Responsável, não filtra escondido): em
 * Finalizadas, o período da finalização no lugar do Status e sem o Prazo (§56); nos outros, os de sempre.
 */
export function scopeBarFilters(filters: Record<string, string>, scope: TaskScope = 'mine'): Record<string, string> {
  const kept: Record<string, string> = {}
  const ids: readonly string[] = scope === 'finished' ? FINISHED_SCOPE_FILTERS : TASK_SCOPE_FILTERS
  ids.forEach((id) => {
    if (filters[id]) kept[id] = filters[id]
  })
  return kept
}

/**
 * O que a Lista de tarefas pede à API: os filtros da barra + o escopo (Minhas = `mine=true`: as atribuídas
 * a quem olha e as demandas que ela pediu ou recebeu, §45), Com/Sem projeto (`kind`) e, sem Status
 * escolhido, só as abertas — escolher um Status (aberto ou encerrado) mostra esse status. Finalizadas (§56):
 * `finished_mine=true` (o servidor decide quais são, já só as concluídas) e o período escolhido vira
 * `completed_from`/`completed_to` pelo calendário de quem olha (`now`).
 */
export function scopedTaskFilters(filters: Record<string, string>, scope: TaskScope, kind: TaskKind = 'all', now: Date = new Date()): Record<string, string> {
  const out = scopeBarFilters(filters, scope)
  if (scope === 'mine') out.mine = 'true'
  // Projeto "Demanda interna" (ajuste 25/11, no lugar do antigo "Sem projeto"): as tarefas sem projeto
  if (out.project === INTERNAL_PROJECT) {
    delete out.project
    out.kind = 'demand'
  }
  if (kind !== 'all') out.kind = kind
  if (scope === 'finished') {
    const range = completedRange(out.completed_at, now)
    delete out.completed_at
    out.finished_mine = 'true'
    if (range) {
      out.completed_from = range.from
      out.completed_to = range.to
    }
    return out
  }
  if (!out.status) out.category = OPEN_TASK_CATEGORIES
  return out
}

/**
 * Os números de "Minhas tarefas (n)", "Finalizadas (n)" e "Ver todas (n)", sem os filtros da barra: as abertas de
 * cada escopo e, em Finalizadas, todas as que a pessoa finalizou (§56).
 */
export function scopeCountFilters(scope: TaskScope, kind: TaskKind = 'all'): Record<string, string> {
  if (scope === 'finished') return { finished_mine: 'true', ...(kind !== 'all' ? { kind } : {}) }
  return {
    ...(scope === 'mine' ? { mine: 'true' } : {}),
    ...(kind !== 'all' ? { kind } : {}),
    category: OPEN_TASK_CATEGORIES,
  }
}

/** Só os filtros da barra: um filtro antigo guardado no navegador (ex.: Área) não pode filtrar escondido. */
export function taskListFilters(filters: Record<string, string>): Record<string, string> {
  const kept: Record<string, string> = {}
  TASK_LIST_FILTERS.forEach((id) => {
    if (filters[id]) kept[id] = filters[id]
  })
  return kept
}

export function isClosed(task: Pick<TaskSummary, 'status'>): boolean {
  return task.status?.category === 'done' || task.status?.category === 'cancelled'
}

/** Prazo vencido: tarefa aberta com prazo anterior a hoje. */
export function isOverdue(task: Pick<TaskSummary, 'status' | 'dueDate'>, today: Date = new Date()): boolean {
  if (!task.dueDate || isClosed(task)) return false
  const startOfToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return task.dueDate.getTime() < startOfToday
}

/** Horas digitadas ("1,5") -> número; vazio -> null; inválido -> NaN. */
export function parseHours(text: string): number | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const n = Number(trimmed.replace(',', '.'))
  return Number.isFinite(n) ? n : Number.NaN
}

/**
 * Valida no cliente os campos personalizados visíveis (o servidor revalida tudo).
 * Retorna erros por nome técnico do campo.
 */
/** Problemas dos campos personalizados; `statusId` = status em que a tarefa vai ficar (soma os exigidos nele). */
export function customValueIssues(
  fields: TaskTypeField[],
  values: Record<string, FieldValue | undefined>,
  statusId?: string | null,
  heldFiles?: Record<string, number>,
): Record<string, string> {
  const issues: Record<string, string> = {}
  fields
    .filter((link) => link.visible)
    .forEach((link) => {
      if (link.field.type === 'image' || link.field.type === 'file') {
        // na criação (`heldFiles`: arquivos escolhidos por campo, enviados logo depois de criar), o
        // campo exigido precisa de ao menos um arquivo; na edição o valor são anexos e o servidor confere
        if (heldFiles && isRequiredIn(link, statusId) && !((heldFiles[link.field.name] ?? 0) > 0)) issues[link.field.name] = 'required'
        return
      }
      const issue = valueIssue(link.field, values[link.field.name], isRequiredIn(link, statusId))
      if (issue) issues[link.field.name] = issue
    })
  return issues
}

/** Início planejado depois do prazo (espelha backend domain/timeline.js); datas AAAA-MM-DD. */
export function datesIssue(startDate: string | null | undefined, dueDate: string | null | undefined): 'after_due_date' | null {
  if (!startDate || !dueDate) return null
  return startDate.slice(0, 10) > dueDate.slice(0, 10) ? 'after_due_date' : null
}
