import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/core/utils/cn'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ExternalLink, FileCheck2, FileX2, Laptop, UserCheck } from 'lucide-react'
import { isAppError } from '@/core/errors/app-error'
import { formatDate, formatDateTime, formatRelative } from '@/core/utils/format'
import {
  COMPLETED_PERIODS,
  DUE_GROUPS,
  TASK_SCOPE_SORT,
  awaitingAssignment,
  isClosed,
  pinChoices,
  pinRoom,
  responsibleOf,
  scopeBarFilters,
  scopedTaskFilters,
  taskListFilters,
  type TaskKind,
  type TaskScope,
  type TaskSummary,
} from '@/domain/tasks'
import {
  AppBadge,
  AppButton,
  AppConfirmDialog,
  AppDataTable,
  AppIconButton,
  notify,
  useDataTableState,
  type DataTableColumn,
} from '@/presentation/components'
import { useErrorMessage } from '@/presentation/common/use-error-message'
import { useCan, useSession } from '@/features/auth/session'
import { useScreens } from '@/features/auth/use-screens'
import { managementLink } from '@/features/plan/paths'
import { useAreas, usePriorities, useStatuses } from '@/features/workflow/queries'
import { useCompanies } from '@/features/companies/queries'
import { useDemandOwners } from '@/features/demands/queries'
import { INTERNAL_PROJECT } from '@/domain/demands'
import { PROJECT_OPTIONS_QUERY, useProjects } from '@/features/projects/queries'
import { CompanyChip } from '@/features/companies/company-visuals'
import { useTaskMutations, useTasksList } from './queries'
import { TaskEditDialog } from './TaskEditDialog'
import { TaskPreviewDrawer } from './TaskPreviewDrawer'
import { UrgencyCell } from './TaskUrgency'
import { AreaCell } from './TaskArea'
import { useUrgencyFilterOptions } from './urgency-options'
import { useMineFirst } from './use-mine-first'
import { TaskPinButton } from './TaskPinButton'
import { pinMenuItems, type PinToggle } from './pin-choices'
import { DueDate, PersonCell, TaskCode, TaskIndicators, TaskPriorityBadge, TaskStatusBadge, TaskTypeMark } from './task-visuals'
import { TagList } from '@/features/tags/tag-visuals'
import { DemandChip, DemandDateTime, DemandStatusBadge } from '@/features/demands/demand-visuals'

const EMPTY: TaskSummary[] = []

export interface TasksTableProps {
  /** Chave do estado persistido da tabela. */
  tableId: string
  /** Lista só as tarefas deste projeto (a coluna de projeto some). */
  projectId?: string
  /** Busca aplicada de fora (ex.: /tasks?search=… da command palette). */
  search?: string | null
  onSearchApplied?: () => void
  /** Onde ficam "Colunas" (ex.: a linha das visões da aba Tarefas do projeto); sem ele, na barra de filtros. */
  actionsSlot?: HTMLElement | null
  /**
   * Aba Tarefas do projeto: o que a pessoa pode marcar em cada linha — o que sai no informe (só com a
   * seção Informe, §35) e o que o Responsável TI vê (§36; nunca o próprio Responsável TI).
   */
  marks?: { report: boolean; itVisible: boolean }
  /**
   * Lista de tarefas do menu (§44): Minhas (responsável = quem olha), Finalizadas (§56) ou Todas. Só as abertas,
   * a menos que o Status diga outra coisa (o Status parado mostra "Abertas"); Prioridade e Urgência em botões; sem
   * Responsável na barra e sem "Minhas tarefas primeiro" (o escopo substitui); colunas Tarefa (o título, sem o
   * código), Projeto, Status, Responsável, Atribuída a, Prioridade, Urgência e Prazo. Em Finalizadas, "Finalizada"
   * (a data da finalização) no lugar do Prazo e o período da finalização no lugar do Status.
   */
  scope?: TaskScope
  /** Com projeto · Sem projeto (§45; só na Lista de tarefas do menu). */
  kind?: TaskKind
}

/**
 * Largura das colunas de pessoa (Responsável e Atribuída a): a mesma nas duas, com mínimo — nome e
 * sobrenome cabem inteiros, e uma largura menor guardada no navegador não as estreita.
 */
const PERSON_COLUMN = { size: 200, minSize: 120 }
/** O nome da tarefa na coluna (ajuste 24/11): quebra em até duas linhas e depois corta com "…"; inteiro na dica. */
const TITLE_CLASS = 'line-clamp-2 break-words font-medium'
/** Ordem das colunas na Lista de tarefas do menu (§44); as que não estão aqui ficam no fim. "Finalizada" (§56) no lugar do Prazo. */
const SCOPE_COLUMN_ORDER = ['code', 'project', 'status', 'responsible', 'assignee', 'priority', 'urgency', 'due_date', 'completed_at']
/** Ações de cada linha ("Colunas e ações"): Excluir desligado por padrão (fica no "⋯" e na página da tarefa). */
const ROW_ACTION_DEFAULTS = { delete: false }
/** Ocultas por padrão na Lista de tarefas do menu (continuam em "Colunas"). */
const SCOPE_HIDDEN_COLUMNS = { area: false, type: false, plan_item: false, tags: false, category: false, updated_at: false }

/** Listagem padrão de tarefas (página Tarefas e aba do projeto). */
export function TasksTable({ tableId, projectId, search, onSearchApplied, actionsSlot, marks, scope, kind = 'all' }: TasksTableProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const navigate = useNavigate()
  const errorMessage = useErrorMessage()
  const canEdit = useCan('tasks.edit')
  const canDelete = useCan('tasks.delete')
  const canViewPlan = useCan('plan.view')

  const table = useDataTableState(tableId, {
    sort: scope ? TASK_SCOPE_SORT[scope] : { id: 'updated_at', direction: 'desc' },
    columnVisibility: scope ? SCOPE_HIDDEN_COLUMNS : { category: false, tags: false, plan_item: false, in_report: false, it_visible: false },
    rowActions: ROW_ACTION_DEFAULTS,
  })
  // só os filtros da barra (ajuste 18/11): Área, Situação, Tipo, Projeto… guardados de antes não filtram escondidos — e saem do navegador
  // (na Lista de tarefas do menu, também o Responsável: quem decide é o escopo, §44; em Finalizadas, §56, o Status e o
  // Prazo, e nas outras vistas o período da finalização)
  const filters = useMemo(() => (scope ? scopeBarFilters(table.query.filters, scope) : taskListFilters(table.query.filters)), [table.query.filters, scope])
  const { setFilter } = table
  useEffect(() => {
    Object.keys(table.state.filters)
      .filter((id) => !(id in filters))
      .forEach((id) => setFilter(id, undefined))
  }, [table.state.filters, filters, setFilter])
  // busca vinda de fora (command palette): aplica uma vez e avisa para limpar o endereço
  const { setSearch } = table
  useEffect(() => {
    if (search === null || search === undefined) return
    setSearch(search)
    onSearchApplied?.()
  }, [search, setSearch, onSearchApplied])
  // Lista de tarefas do menu (§44): cada escopo abre na sua ordem (Minhas pelo prazo; Finalizadas pela última
  // finalizada, §56; Todas pelas mais recentes)
  const { setSort } = table
  useEffect(() => {
    if (scope) setSort(TASK_SCOPE_SORT[scope])
  }, [scope, setSort])
  // minhas tarefas primeiro (padrão ligado; fora da Lista de tarefas do menu): o servidor ordena; as da pessoa ganham a marca "Tuya"
  const [mineFirstChoice, setMineFirst] = useMineFirst()
  const mineFirst = !scope && mineFirstChoice
  const me = useSession().current?.user.id
  // em Finalizadas (§56), o período escolhido conta no calendário de agora (o intervalo só muda com os filtros)
  const apiFilters = useMemo(() => (scope ? scopedTaskFilters(filters, scope, kind, new Date()) : filters), [filters, scope, kind])
  // demanda interna (§45): abre a página inteira (não o painel lateral), lembrando de onde veio
  const openPage = (task: TaskSummary) => void navigate(`/tasks/${task.id}`, { state: { from: { to: '/tasks', place: 'tasks' } } })
  // Lista de tarefas do menu: as fixadas no topo — primeiro as fixadas para mim (§55), depois as para todos (§50); só as
  // que passam nos filtros. Em Finalizadas (§56), a ordem é só a da finalização: as fixadas não sobem (o 📌 continua)
  const pinning = !!scope
  const pinnedFirst = pinning && scope !== 'finished'
  const finishedScope = scope === 'finished'
  const tasks = useTasksList(
    { ...table.query, filters: apiFilters },
    { ...(projectId ? { projectId } : {}), ...(mineFirst ? { mineFirst: true } : {}), ...(pinnedFirst ? { pinnedFirst: true } : {}) },
  )
  const statuses = useStatuses(true)
  const priorities = usePriorities(true)
  const { remove, setInReport, setItVisible, setPinned, setPinnedMine } = useTaskMutations()
  // o que o 📌 oferece (§55): o perfil (§48) mostra "Fixar para mim" e/ou "Fixar para todos" (este só para quem
  // edita); sem nenhum, sem botão — as fixadas para todos continuam no topo
  const screens = useScreens()
  const pins = pinChoices({ showsMine: screens.shows('tasks.row_actions.pin_mine'), showsAll: screens.shows('tasks.row_actions.pin'), canEdit })
  const pinCounts = tasks.data?.pins
  const room = pinRoom(pinCounts)
  const items = tasks.data?.items ?? EMPTY
  const togglePin: PinToggle = (task, pinScope, pinned) =>
    (pinScope === 'mine' ? setPinnedMine : setPinned).mutate(
      { id: task.id, pinned },
      {
        onSuccess: () => notify.success(t(pinScope === 'mine' ? (pinned ? 'tasks.pin.mine.pinned' : 'tasks.pin.mine.unpinned') : pinned ? 'tasks.pin.pinned' : 'tasks.pin.unpinned')),
        onError: (error) => notify.error(errorMessage(error)),
      },
    )
  const pinPending = (task: TaskSummary) =>
    (setPinned.isPending && setPinned.variables?.id === task.id) || (setPinnedMine.isPending && setPinnedMine.variables?.id === task.id)
  const markReport = !!projectId && !!marks?.report
  const markIt = !!projectId && !!marks?.itVisible
  const urgencyOptions = useUrgencyFilterOptions()
  // áreas ativas: opções do clique na célula (uma consulta só para a lista inteira)
  const areas = useAreas(false)
  // empresas ativas (§46): opções do filtro Empresa
  const companies = useCompanies()
  // Lista de tarefas do menu (ajuste 24/11): pessoas dos filtros Responsável e Atribuída a, projetos e grupos do prazo
  const people = useDemandOwners(!!scope)
  const projects = useProjects(PROJECT_OPTIONS_QUERY, !!scope)
  const peopleOptions = useMemo(() => (people.data ?? []).map((person) => ({ value: person.id, label: person.name })), [people.data])
  // "Demanda interna" no topo (ajuste 25/11): as tarefas sem projeto, no lugar do antigo "Sem projeto"
  const projectOptions = useMemo(
    () => [{ value: INTERNAL_PROJECT, label: t('demands.chip') }, ...(projects.data?.items ?? []).map((project) => ({ value: project.id, label: project.name }))],
    [projects.data, t],
  )
  const dueOptions = useMemo(() => DUE_GROUPS.map((group) => ({ value: group, label: t(`tasks.due.${group}`) })), [t])
  // Finalizadas (§56): o período da finalização (sem escolha, qualquer data)
  const completedOptions = useMemo(() => COMPLETED_PERIODS.map((period) => ({ value: period, label: t(`taskList.completedPeriods.${period}`) })), [t])

  const [viewing, setViewing] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<TaskSummary | null>(null)

  const columns = useMemo<DataTableColumn<TaskSummary>[]>(
    () => [
      {
        id: 'code',
        header: t('tasks.fields.task'),
        sortable: true,
        hideable: false,
        pinned: true,
        size: 360,
        // ajustável (ajuste 24/11): o nome quebra em até duas linhas e depois corta com "…"
        minSize: 120,
        // o funil desta coluna é a busca ("contém")
        searchFilter: true,
        cell: (task) =>
          scope ? (
            // Lista de tarefas do menu (§44): o ícone do tipo e o título, sem o código (ajuste 20/11: fica na
            // página da tarefa e na busca); embaixo, só o que pede atenção (checklist incompleto, bloqueio…)
            <div className="flex min-w-0 items-start gap-2">
              <TaskTypeMark task={task} className="mt-px" />
              <div className="min-w-0">
                <p title={task.title} className={cn(TITLE_CLASS, isClosed(task) ? 'text-muted line-through decoration-subtle' : 'text-fg')}>
                  {task.title}
                </p>
                <TaskIndicators task={task} lean />
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <span className="flex items-center gap-2">
                <TaskCode task={task} />
                {mineFirst && me && task.assignee?.id === me && (
                  <AppBadge tone="primary" className="px-1.5 py-0 text-[10px]" data-testid="task-mine">
                    {t('tasks.mine.badge')}
                  </AppBadge>
                )}
              </span>
              <p title={task.title} className={cn(TITLE_CLASS, isClosed(task) ? 'text-muted line-through decoration-subtle' : 'text-fg')}>
                {task.title}
              </p>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <TagList tags={task.tags} max={3} className="mt-0.5" />
                <TaskIndicators task={task} lean />
              </span>
            </div>
          ),
      },
      {
        id: 'status',
        header: t('tasks.fields.status'),
        sortable: true,
        size: 170,
        // demanda interna: o passo da demanda; tarefa de projeto (com ou sem quem distribui): o status do fluxo, como sempre
        cell: (task) => (task.demand && !task.project ? <DemandStatusBadge status={task.demand.status} /> : <TaskStatusBadge status={task.status} />),
        // em Finalizadas (§56) não há Status para escolher (todas concluídas): no lugar dele, o período da finalização
        ...(finishedScope
          ? {}
          : {
              filter: {
                label: t('tasks.fields.status'),
                options: (statuses.data ?? []).map((s) => ({ value: s.id, label: s.name })),
                // na Lista de tarefas do menu, sem Status escolhido só vêm as abertas: o filtro diz isso; e, na barra
                // dela (ajuste 24/11), Status, Empresa, Responsável e Atribuída a ficam juntos, nessa ordem
                ...(scope ? { allLabel: t('taskList.openStatuses'), barOrder: 1 } : {}),
              },
            }),
      },
      {
        id: 'priority',
        header: t('tasks.fields.priority'),
        sortable: true,
        size: 140,
        cell: (task) => <TaskPriorityBadge priority={task.priority} />,
        // na Lista de tarefas do menu, botões como nas listas de projetos (§37/§44): vários ao mesmo tempo
        filter: scope
          ? { label: t('tasks.fields.priority'), variant: 'buttons' as const, options: (priorities.data ?? []).filter((p) => p.isActive).map((p) => ({ value: p.id, label: p.name })) }
          : { label: t('tasks.fields.priority'), options: (priorities.data ?? []).map((p) => ({ value: p.id, label: p.name })) },
      },
      {
        // semáforo: quem edita troca com um clique, sem abrir a tarefa
        id: 'urgency',
        header: t('tasks.fields.urgency'),
        size: 170,
        cell: (task) => <UrgencyCell task={task} canEdit={canEdit} />,
        filter: { label: t('tasks.fields.urgency'), options: urgencyOptions, ...(scope ? { variant: 'buttons' as const } : {}) },
      },
      {
        // Responsável (ajuste 20/11): quem recebe e distribui (§45) ou, sem ele, a pessoa atribuída
        id: 'responsible',
        header: t('tasks.fields.assignee'),
        ...PERSON_COLUMN,
        cell: (task) => <PersonCell person={responsibleOf(task)} />,
        // na Lista de tarefas do menu (ajuste 24/11), várias pessoas ao mesmo tempo e "Sem responsável"; na aba do
        // projeto, "Responsável: Eu" — os dois seguem a regra da coluna (`responsible_id`)
        filter: scope
          ? { label: t('tasks.fields.assignee'), variant: 'menu' as const, barOrder: 3, options: [...peopleOptions, { value: 'none', label: t('tasks.noResponsible') }] }
          : { label: t('tasks.fields.assignee'), options: [{ value: 'me', label: t('tasks.responsibleMe') }] },
      },
      {
        // Atribuída a: quem executa; "Sem atribuir" enquanto quem recebe e distribui não passou a ninguém
        id: 'assignee',
        header: t('tasks.fields.assignedTo'),
        ...PERSON_COLUMN,
        cell: (task) =>
          task.assignee ? (
            <PersonCell person={task.assignee} />
          ) : awaitingAssignment(task) ? (
            <AppBadge tone="warning">{t('tasks.noAssignee')}</AppBadge>
          ) : (
            <span className="text-subtle">—</span>
          ),
        // quem executa (ajuste 24/11; só na Lista de tarefas do menu): várias pessoas e "Sem atribuir"
        ...(scope
          ? { filter: { label: t('tasks.fields.assignedTo'), variant: 'menu' as const, barOrder: 4, options: [...peopleOptions, { value: 'none', label: t('tasks.noAssignee') }] } }
          : {}),
      },
      {
        // área responsável: quem edita troca com um clique, sem abrir a tarefa
        id: 'area',
        header: t('tasks.fields.area'),
        size: 190,
        cell: (task) => <AreaCell task={task} areas={areas.data ?? []} canEdit={canEdit} />,
      },
      {
        // empresa (§46): a do projeto ou, na demanda interna, a dela
        id: 'company',
        header: t('companies.field'),
        size: 180,
        cell: (task) => <CompanyChip company={task.company} />,
        filter: {
          label: t('companies.field'),
          options: [{ value: 'none', label: t('companies.none') }, ...(companies.data ?? []).map((c) => ({ value: c.id, label: c.name }))],
          ...(scope ? { barOrder: 2 } : {}),
        },
      },
      {
        id: 'type',
        header: t('tasks.fields.type'),
        size: 160,
        cell: (task) => <span className="truncate text-muted">{task.type?.name ?? '—'}</span>,
      },
      ...(projectId
        ? []
        : [
            {
              id: 'project',
              header: t('tasks.fields.project'),
              size: 170,
              // demanda interna (sem projeto): o chip; tarefa de projeto, com ou sem quem distribui: o projeto
              cell: (task: TaskSummary) =>
                task.demand && !task.project ? (
                  <DemandChip />
                ) : (
                  <span title={task.project?.name} className="block truncate text-muted">
                    {task.project?.name ?? '—'}
                  </span>
                ),
              // só no funil da coluna (ajuste 24/11): um projeto
              ...(scope ? { filter: { label: t('tasks.fields.project'), options: projectOptions, placement: 'column' as const } } : {}),
            } satisfies DataTableColumn<TaskSummary>,
          ]),
      finishedScope
        ? ({
            // Finalizadas (§56): no lugar do Prazo, o dia da finalização (no calendário de quem olha, como o filtro)
            id: 'completed_at',
            header: t('taskList.completedAt'),
            sortable: true,
            size: 130,
            cell: (task) =>
              task.completedAt ? (
                <time className="whitespace-nowrap text-muted" dateTime={task.completedAt.toISOString()} title={formatDateTime(task.completedAt, locale)}>
                  {formatDate(task.completedAt, locale)}
                </time>
              ) : (
                <span className="text-subtle">—</span>
              ),
            // na barra, no lugar de "Status: Abertas": "Finalizada: qualquer data" (um período por vez)
            filter: { label: t('taskList.completedAt'), allLabel: t('taskList.completedAny'), allOptionLabel: t('taskList.completedAnyOption'), options: completedOptions, barOrder: 1 },
          } satisfies DataTableColumn<TaskSummary>)
        : ({
            id: 'due_date',
            header: t('tasks.fields.dueDate'),
            sortable: true,
            size: 130,
            // demanda interna: prazo com data e hora
            cell: (task) => (task.demand ? <DemandDateTime date={task.demand.dueAt} className="text-muted" /> : <DueDate task={task} showLabel={!!scope} />),
            // só no funil da coluna (ajuste 24/11): vencidas, hoje, próximos 7 dias, mais adiante, sem prazo
            ...(scope ? { filter: { label: t('tasks.fields.dueDate'), variant: 'menu' as const, placement: 'column' as const, options: dueOptions } } : {}),
          } satisfies DataTableColumn<TaskSummary>),
      // elemento da Gestão que a tarefa executa (quem vê a Gestão); oculta por padrão
      ...(canViewPlan
        ? [
            {
              id: 'plan_item',
              header: t('tasks.planLink.short'),
              size: 200,
              cell: (task: TaskSummary) =>
                task.planItem && task.project ? (
                  <Link to={managementLink(task.project.id, { item: task.planItem.id })} title={t('tasks.planLink.open', { name: task.planItem.name })} className="block truncate text-muted hover:text-primary-text">
                    {task.planItem.name}
                  </Link>
                ) : (
                  <span className="text-subtle">—</span>
                ),
            } satisfies DataTableColumn<TaskSummary>,
          ]
        : []),
      {
        id: 'tags',
        header: t('tasks.fields.tags'),
        size: 200,
        cell: (task) => (task.tags.length ? <TagList tags={task.tags} max={2} /> : <span className="text-subtle">—</span>),
      },
      {
        id: 'category',
        header: t('tasks.fields.situation'),
        size: 120,
        cell: (task) => <span className="text-muted">{isClosed(task) ? t('tasks.closed') : t('tasks.open')}</span>,
      },
      // na aba do projeto: o que entra no informe e o que o Responsável TI vê (ocultas por padrão; os botões da linha ligam/desligam)
      ...(projectId
        ? [
            {
              id: 'it_visible',
              header: t('tasks.fields.itVisible'),
              size: 140,
              cell: (task: TaskSummary) => <span className="text-muted">{task.itVisible ? t('audit.yes') : t('audit.no')}</span>,
            } satisfies DataTableColumn<TaskSummary>,
            {
              id: 'in_report',
              header: t('tasks.fields.inReport'),
              size: 130,
              cell: (task: TaskSummary) => <span className="text-muted">{task.inReport ? t('audit.yes') : t('audit.no')}</span>,
            } satisfies DataTableColumn<TaskSummary>,
          ]
        : []),
      {
        id: 'updated_at',
        header: t('tasks.fields.updatedAt'),
        sortable: true,
        size: 150,
        cell: (task) => (
          <time className="text-muted" dateTime={task.updatedAt?.toISOString()} title={formatDateTime(task.updatedAt, locale)}>
            {formatRelative(task.updatedAt, locale)}
          </time>
        ),
      },
    ],
    [t, locale, statuses.data, priorities.data, projectId, canViewPlan, canEdit, urgencyOptions, areas.data, companies.data, mineFirst, me, scope, finishedScope, peopleOptions, projectOptions, dueOptions, completedOptions],
  )
  const ordered = useMemo(() => {
    if (!scope) return columns
    const rank = (id: string) => (SCOPE_COLUMN_ORDER.includes(id) ? SCOPE_COLUMN_ORDER.indexOf(id) : SCOPE_COLUMN_ORDER.length)
    return [...columns].sort((a, b) => rank(a.id) - rank(b.id))
  }, [columns, scope])

  return (
    <>
      <AppDataTable
        tableId="tasks"
        caption={t('tasks.title')}
        columns={ordered}
        data={items}
        total={tasks.data?.total ?? 0}
        getRowId={(task) => task.id}
        table={table}
        loading={tasks.isPending}
        fetching={tasks.isFetching}
        error={tasks.isError ? { correlationId: isAppError(tasks.error) ? tasks.error.correlationId : undefined } : null}
        onRetry={() => void tasks.refetch()}
        searchPlaceholder={t('tasks.searchPlaceholder')}
        actionsSlot={actionsSlot}
        configurableActions
        toolbar={
          scope ? undefined : (
            <AppButton
              variant={mineFirst ? 'soft' : 'secondary'}
              leftIcon={<UserCheck />}
              aria-pressed={mineFirst}
              title={t('tasks.mine.hint')}
              onClick={() => setMineFirst(!mineFirst)}
            >
              {t('tasks.mine.toggle')}
            </AppButton>
          )
        }
        actions={{
          // só na aba Tarefas do projeto: o que sai no informe (aba Informe) e o que o Responsável TI vê
          leading:
            markReport || markIt
              ? (task) => (
                  <>
                    {markReport && (
                      <AppIconButton
                        size="sm"
                        label={task.inReport ? t('tasks.report.remove') : t('tasks.report.add')}
                        aria-pressed={task.inReport}
                        icon={task.inReport ? <FileCheck2 /> : <FileX2 />}
                        className={task.inReport ? 'text-primary-text hover:text-primary-text' : 'text-subtle'}
                        disabled={!canEdit || (setInReport.isPending && setInReport.variables?.id === task.id)}
                        onClick={() =>
                          setInReport.mutate(
                            { id: task.id, inReport: !task.inReport },
                            {
                              onSuccess: (saved) => notify.success(t(saved.inReport ? 'tasks.report.added' : 'tasks.report.removed', { code: saved.code })),
                              onError: (error) => notify.error(errorMessage(error)),
                            },
                          )
                        }
                      />
                    )}
                    {markIt && (
                      <AppIconButton
                        size="sm"
                        label={task.itVisible ? t('tasks.itVisible.remove') : t('tasks.itVisible.add')}
                        aria-pressed={task.itVisible}
                        icon={<Laptop />}
                        className={task.itVisible ? 'text-primary-text hover:text-primary-text' : 'text-subtle'}
                        disabled={!canEdit || (setItVisible.isPending && setItVisible.variables?.id === task.id)}
                        onClick={() =>
                          setItVisible.mutate(
                            { id: task.id, itVisible: !task.itVisible },
                            {
                              onSuccess: (saved) => notify.success(t(saved.itVisible ? 'tasks.itVisible.added' : 'tasks.itVisible.removed', { code: saved.code })),
                              onError: (error) => notify.error(errorMessage(error)),
                            },
                          )
                        }
                      />
                    )}
                  </>
                )
              : undefined,
          // Lista de tarefas do menu (§50/§55): o 📌 da linha, que "Colunas e ações" liga e desliga (ligado por padrão)
          custom:
            pinning && pins.mode !== 'none'
              ? [
                  {
                    key: 'pin',
                    label: t('tasks.pin.column'),
                    render: (task: TaskSummary) => (
                      <TaskPinButton task={task} choices={pins} room={room} counts={pinCounts} onToggle={togglePin} pending={pinPending(task)} />
                    ),
                  },
                ]
            : undefined,
          // demanda interna: a página inteira; tarefa de projeto (com ou sem quem distribui): o painel, como sempre
          onView: (task) => (task.demand && !task.project ? openPage(task) : setViewing(task.id)),
          onOpen: (task) => (task.demand && !task.project ? openPage(task) : void navigate(`/tasks/${task.id}`)),
          onEdit: (task) => setEditing(task.id),
          canEdit: () => canEdit,
          onDelete: setDeleting,
          canDelete: () => canDelete,
          more: (task) => [
            { key: 'open', label: t('tasks.openPage'), icon: <ExternalLink />, onSelect: () => void navigate(`/tasks/${task.id}`) },
            // as mesmas opções do 📌 também no "⋯" (§55): "Fixar para mim" e/ou "Fixar para todos"
            ...(pinning && (pins.mine || pins.all) ? [{ type: 'separator' as const, key: 'pin-before' }, ...pinMenuItems(task, pins, room, pinCounts, t, togglePin)] : []),
          ],
        }}
      />

      <TaskPreviewDrawer
        taskId={viewing}
        onOpenChange={(open) => !open && setViewing(null)}
        onEdit={(id) => {
          setViewing(null)
          setEditing(id)
        }}
      />
      <TaskEditDialog taskId={editing} onOpenChange={(open) => !open && setEditing(null)} />
      <AppConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('tasks.deleteTitle', { code: deleting?.code ?? '' })}
        description={t('tasks.deleteDescription')}
        confirmLabel={t('common.delete')}
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              notify.success(t('tasks.deleted', { code: deleting.code }))
              setDeleting(null)
            },
            onError: (error) => notify.error(errorMessage(error)),
          })
        }
      />
    </>
  )
}
