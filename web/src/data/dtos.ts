/** Formato público da API /api/v1 (snake_case, datas ISO 8601). */

export interface UserDto {
  id: string
  name: string
  email: string
  avatar_url: string | null
  status: string
  role_id: string
  locale: string
  theme: string
  email_notifications?: boolean
  home_page?: string
  created_at: string | null
  updated_at: string | null
  last_login_at: string | null
}

export interface RoleDto {
  id: string
  code: string
  name: string
  description: string
  is_system: boolean
  /** O que aparece (§48): chaves escondidas e "Abre em" { grupo: item }. */
  hidden_screens?: string[]
  screen_starts?: Record<string, string>
  permissions?: string[]
  user_count?: number
}

export interface PermissionDto {
  id: string
  code: string
  module: string
}

export interface SessionDto {
  id: string
  ip: string
  user_agent: string
  remember: boolean
  created_at: string | null
  last_seen_at: string | null
  expires_at: string | null
  current: boolean
}

export interface MeDto {
  user: UserDto
  role: RoleDto | null
  permissions: string[]
  session: SessionDto | null
  /** §26.2 — ausente (servidor anterior) = ligado. */
  platform?: { panorama_enabled?: boolean }
}

export interface AuditEntryDto {
  id: string
  entity_type: string
  entity_id: string
  action: string
  old_value: Record<string, unknown> | null
  new_value: Record<string, unknown> | null
  user: { id: string; name: string | null; email: string | null } | null
  ip: string
  correlation_id: string
  created_at: string | null
}

export interface UserSummaryDto {
  id: string
  name: string
  email: string
  avatar_url: string | null
}

export interface ProjectDto {
  id: string
  name: string
  key: string
  description: string
  platform_url?: string
  icon: string
  cover: string
  status: string
  priority: string
  /** 'high' | 'medium' | 'low' | null */
  urgency?: string | null
  /** Área responsável (lista de /areas); null = sem área. */
  area?: AreaRefDto | null
  /** Empresa (§46); null = sem empresa. */
  company?: CompanyRefDto | null
  /** Projeto pai (regras §34); null = sem pai. */
  parent?: { id: string; key: string; name: string; icon: string; cover: string } | null
  /** Quantidade de subprojetos. */
  child_count?: number
  owner: UserSummaryDto | null
  lead?: UserSummaryDto | null
  dev_lead?: UserSummaryDto | null
  start_date: string | null
  due_date: string | null
  archived_at: string | null
  created_at: string | null
  updated_at: string | null
  member_count: number
  my_role: string | null
  capabilities: { edit: boolean; manage_members: boolean; archive: boolean; delete: boolean; transfer: boolean; upload_files?: boolean; sections?: string[] }
}

export interface ProjectMemberDto {
  user: UserSummaryDto & { status: string }
  role: string
  is_owner: boolean
  joined_at: string | null
}

export interface FieldOptionDto {
  id: string
  label: string
  color: string
  order: number
  is_active: boolean
}

export interface CustomFieldDto {
  id: string
  name: string
  label: string
  type: string
  description: string
  config: Record<string, number | boolean>
  default_value: string | number | boolean | string[] | null
  searchable: boolean
  filterable: boolean
  sortable: boolean
  options: FieldOptionDto[]
  used_by: Array<{ id: string; key: string; name: string }>
  created_at: string | null
  updated_at: string | null
}

export interface TaskTypeDto {
  id: string
  key: string
  name: string
  description: string
  translations?: Partial<Record<string, { name?: string; description?: string }>>
  icon: string
  color: string
  order: number
  is_active: boolean
  field_count: number
  created_at: string | null
  updated_at: string | null
}

export interface TaskDto {
  id: string
  code: string
  number: number
  title: string
  project: { id: string; key: string; name: string } | null
  type: { id: string; key: string; name: string; icon: string; color: string } | null
  status: { id: string; key: string; name: string; color: string; category: string } | null
  priority: { id: string; key: string; name: string; color: string } | null
  sprint?: { id: string; name: string; state: string } | null
  creator: UserSummaryDto | null
  assignee: UserSummaryDto | null
  reporter: UserSummaryDto | null
  parent_task_id: string | null
  start_date?: string | null
  due_date: string | null
  estimated_hours: number | null
  actual_hours: number | null
  started_at: string | null
  completed_at: string | null
  created_at: string | null
  updated_at: string | null
  tags?: Array<{ id: string; name: string; color: string }>
  checklist_progress?: { done: number; total: number }
  comment_count?: number
  attachment_count?: number
  subtask_progress?: { done: number; total: number }
  blocked?: boolean
  plan_item?: { id: string; name: string } | null
  /** Entra no informe do projeto (padrão: sim). */
  in_report?: boolean
  /** Visível para o Responsável TI do projeto (regras §36). */
  it_visible?: boolean
  /** Fixada no topo da Lista de tarefas (§50): quem fixou e quando; null = não fixada. */
  pinned?: { by: UserSummaryDto | null; at: string } | null
  /** Fixada no topo da Lista só para quem consulta (§55); null = não. */
  pinned_mine?: { at: string } | null
  /** 'high' | 'medium' | 'low' | null */
  urgency?: string | null
  /** Área responsável (lista de /areas); null = sem área. */
  area?: AreaRefDto | null
  /** Empresa (§46): a do projeto ou, na demanda interna, a dela. */
  company?: CompanyRefDto | null
  /** Demanda interna (§45); null/ausente = tarefa de projeto. */
  demand?: DemandDto | null
}

/** Parte da demanda interna na tarefa (§45). */
export interface DemandDto {
  status: string
  owner: UserSummaryDto | null
  due_at: string | null
  opened_at: string | null
  /** Só no detalhe: o que quem consulta pode fazer. */
  actions?: Record<string, boolean>
}

export interface DemandOverviewDto {
  /** `all` só para quem tem `projects.view_all`. */
  counts: Record<string, Record<string, number>>
  /** Selo da Caixa de entrada (o que espera por quem consulta). */
  pending?: number
  team: Array<{ user: UserSummaryDto; open_count: number; estimated_hours: number }>
  /** Carga das equipes (caixa Todas); só para quem tem `projects.view_all`. */
  all_team?: Array<{ user: UserSummaryDto; open_count: number; estimated_hours: number }>
}

/** Área resumida que vem na tarefa e no projeto. */
export interface AreaRefDto {
  id: string
  key: string
  name: string
  color: string
}

export interface PlanStatusDto {
  id: string
  name: string
  color: string
  category: string
  position?: number
}

export interface PlanResourceDto {
  id: string
  name: string
  color?: string
}

export interface PlanGroupSummaryDto {
  items: number
  status_counts?: Array<{ status_id: string | null; count: number }>
  start_date: string | null
  end_date: string | null
  estimated_hours: number | null
  duration_days: number | null
  progress: number
  custom_sums?: Record<string, number | null>
}

export interface PlanGroupDto {
  id: string
  parent_id: string | null
  name: string
  color: string
  position: number
  number: string | null
  summary?: PlanGroupSummaryDto | null
}

export interface PlanItemDto {
  id: string
  group_id: string
  parent_id: string | null
  name: string
  status_id: string | null
  start_date: string | null
  end_date: string | null
  due_date: string | null
  owner: UserSummaryDto | null
  resource_ids?: string[]
  estimated_hours: number | null
  actual_hours: number | null
  duration_days: number | null
  duration_manual: number | null
  progress?: { value: number; source: string }
  progress_manual: number | null
  subitems?: number
  position?: number
  blocked?: boolean
  updates?: number
  files?: number
  baseline_start?: string | null
  baseline_end?: string | null
  custom?: Record<string, string | number | boolean>
  tasks?: { total: number; done: number }
}

export interface PlanColumnDto {
  id: string
  name: string
  type: string
  settings?: { options?: Array<{ id: string; name: string; color: string }>; unit?: string } | null
  position?: number
}

export interface PlanLinkDto {
  id: string
  from_id: string
  to_id: string
  type: string
}

export interface PlanDto {
  project: { id: string; key: string; name: string; archived?: boolean }
  capabilities: { edit?: boolean; manage?: boolean }
  statuses?: PlanStatusDto[]
  resources?: PlanResourceDto[]
  groups?: PlanGroupDto[]
  items?: PlanItemDto[]
  links?: PlanLinkDto[]
  columns?: PlanColumnDto[]
  settings?: { dependency_rule?: string; baseline_at?: string | null }
  summary?: PlanGroupSummaryDto | null
  truncated?: boolean
}

export interface AttachmentDto {
  id: string
  task_id: string
  comment_id?: string | null
  name: string
  mime: string
  kind: string
  size: number
  uploaded_by: UserSummaryDto | null
  created_at: string | null
  url: string
  capabilities: { delete: boolean }
}

export interface ProjectFileDto {
  id: string
  project_id: string
  name: string
  mime: string
  kind: string
  size: number
  uploaded_by: UserSummaryDto | null
  created_at: string | null
  url: string
  capabilities: { delete: boolean }
}

export interface NotificationDto {
  id: string
  type: string
  task: { id: string; code: string; title: string } | null
  plan_item?: { id: string; project_id: string | null; name: string; project_name: string } | null
  /** Aviso sobre uma página da Documentação (§47). */
  doc_page?: { id: string; space_key: string; space_name: string; title: string; project_name: string } | null
  actor: UserSummaryDto | null
  data: Record<string, unknown>
  read: boolean
  created_at: string | null
}

export interface BoardDto {
  /** null no quadro de todos os projetos (GET /board). */
  project: { id: string; key: string; name: string; archived: boolean } | null
  /** Só no quadro de todos os projetos: os projetos incluídos. */
  projects?: Array<{ id: string; key: string; name: string }>
  capabilities: { move: boolean; create: boolean }
  columns: Array<{
    status: { id: string; key: string; name: string; color: string; category: string; is_default: boolean }
    wip_limit: number
    allowed_next: string[]
    total: number
    truncated: boolean
    tasks: Array<TaskDto & { card_fields?: Array<{ field: CustomFieldDto; value: unknown }>; capabilities?: { move: boolean } }>
  }>
}

export interface DocSpaceDto {
  id: string
  key: string
  name: string
  description: string
  icon: string
  color: string
  visibility: string
  project: { id: string; key: string; name: string } | null
  module?: { id: string; name: string; color: string } | null
  home_page_id: string | null
  page_count: number | null
  created_at: string | null
  updated_at: string | null
  capabilities: { edit: boolean; manage: boolean }
}

export interface DocModuleDto {
  id: string
  name: string
  color: string
  position: number
  space_count: number
}

export interface DocTreePageDto {
  id: string
  parent_id: string | null
  title: string
  status: string
  position: number
  has_draft: boolean
  is_home: boolean
  updated_at: string | null
  tasks?: Array<{ id: string; code: string; title: string }>
}

/** Avisar sobre uma página (§47). */
export interface DocNoticeCandidateDto extends UserSummaryDto {
  suggested: boolean
}

export interface DocNoticeDto {
  id: string
  user: UserSummaryDto
  actor: UserSummaryDto | null
  note: string
  created_at: string | null
  opened_at: string | null
}

export interface TaskDocLinkDto {
  id: string
  title: string
  status: string
  is_home: boolean
  space: { id: string; key: string; name: string; icon: string; color: string }
  updated_at: string | null
  linked_at: string | null
  capabilities?: { unlink?: boolean }
}

/** GET /docs/export (§43): páginas publicadas de um espaço ou de um módulo, na ordem de leitura. */
export interface DocExportDto {
  module: { id: string; name: string; color: string } | null
  spaces: Array<{
    id: string
    key: string
    name: string
    description?: string
    icon?: string
    color?: string
    module: { id: string; name: string; color: string } | null
    project: { id: string; key: string; name: string } | null
    home_page_id: string | null
    pages: Array<{
      id: string
      parent_id: string | null
      depth: number
      title: string
      version: number
      published_at: string | null
      published_by: UserSummaryDto | null
      words: number
      content: unknown
    }>
  }>
}

export interface DocPageDto {
  id: string
  space: { id: string; key: string; name: string }
  parent_id: string | null
  title: string
  status: string
  content: Record<string, unknown> | null
  version: number
  published_at: string | null
  published_by: UserSummaryDto | null
  created_by: UserSummaryDto | null
  is_home: boolean
  ancestors: Array<{ id: string; title: string }>
  children: Array<{ id: string; title: string; status: string }>
  draft: { title: string; by: UserSummaryDto | null; at: string | null } | null
  capabilities: { edit: boolean; manage: boolean }
}

export interface MilestoneDto {
  id: string
  project_id: string
  name: string
  description: string
  due_date: string
  state: string
  created_at: string | null
  updated_at: string | null
}

export interface CharterItemDto {
  id: string
  project_id: string
  kind: string
  title: string
  description: string
  position: number
  owner: UserSummaryDto | null
  state?: string
  effective_state?: string
  link_ids?: string[]
  task_ids?: string[]
  tasks?: TaskDto[]
  progress?: { done: number; total: number }
  unit?: string
  baseline?: number
  target?: number
  current?: number | null
  start_date?: string | null
  due_date?: string | null
  frequency?: string
  measured_at?: string | null
  situation?: string
  percent?: number
  stale?: boolean
  created_at: string | null
  updated_at: string | null
}

export interface CharterDto {
  project_id: string
  objective: string
  updated_at: string | null
  updated_by: UserSummaryDto | null
  capabilities: { edit: boolean }
  completeness: { sections: Record<string, boolean>; done: number; total: number; percent: number }
  summary: {
    features_total: number
    features_delivered: number
    tasks_total: number
    tasks_done: number
    results_total: number
    results_on_track: number
    results_late: number
    results_stale: number
  }
  items: CharterItemDto[]
}

/** Resumo do projeto para o Responsável TI (GET /projects/{id}/brief). */
export interface ProjectBriefDto {
  objective?: string
  tasks?: TaskDto[]
  items?: Array<{ id: string; kind: string; title: string; description?: string; unit?: string; target?: number | null; due_date?: string | null }>
}

export interface CharterMeasurementDto {
  id: string
  item_id: string
  value: number
  note: string
  measured_at: string
  created_by: UserSummaryDto | null
  created_at: string | null
}

export interface TimelineDto {
  project: { id: string; key: string; name: string; start_date: string | null; due_date: string | null; archived: boolean }
  capabilities: { edit: boolean; manage_milestones: boolean }
  tasks: TaskDto[]
  dependencies: Array<{ id: string; type: string; from: string; to: string; conflict: boolean }>
  milestones: MilestoneDto[]
  sprints: SprintDto[]
  truncated: boolean
}

export interface SprintDto {
  id: string
  project_id: string
  name: string
  goal: string
  start_date: string | null
  end_date: string | null
  state: string
  order?: number
  created_at: string | null
  updated_at: string | null
  returned_count?: number
}

export interface BacklogDto {
  project: { id: string; key: string; name: string; archived: boolean }
  capabilities: { rank: boolean; create: boolean; manage_sprints: boolean }
  statuses: Array<{ id: string; key: string; name: string; color: string; category: string; is_default: boolean }>
  sprints: SprintDto[]
  items: TaskDto[]
  truncated: boolean
}

export interface DurationDto {
  hours: number | null
  count: number
}

/** Tarefa do detalhamento de indicador (GET /reports/tasks). */
export interface ReportTaskDto extends TaskDto {
  metric_hours?: number | null
}

export interface ReportDto {
  period: { from: string; to: string; tz_offset: number }
  generated_at: string
  definitions: { bug_types: Array<{ id: string; name: string }>; critical_priority: { id: string; name: string } | null }
  indicators: {
    total: number
    open: number
    backlog: number
    todo: number
    in_progress: number
    blocked: number
    overdue: number
    critical_bugs: number
    created: number
    completed: number
    cancelled: number
    lead_time: DurationDto
    cycle_time: DurationDto
    bug_resolution: DurationDto
  }
  series: { bucket: string; points: Array<{ date: string; created: number; completed: number }> }
  breakdown: {
    dimension: string
    rows: Array<{
      key: string
      label: Record<string, unknown> | null
      total: number
      open: number
      overdue: number
      blocked: number
      created: number
      completed: number
      lead_time: DurationDto
    }>
  }
  overdue_tasks: TaskDto[]
}

export interface LibraryIconDto {
  name: string
  created_at: string | null
  created_by: UserSummaryDto | null
  usage: { projects: number; task_types: number; doc_spaces: number }
}

export interface CompanyRefDto {
  id: string
  name: string
  short_code?: string
}

export interface CompanyDto extends CompanyRefDto {
  active: boolean
  project_count?: number
  demand_count?: number
  usage_count?: number
  created_at: string | null
  updated_at: string | null
}

export interface TagDto {
  id: string
  name: string
  color: string
  task_count?: number
}

export interface CommentDto {
  id: string
  task_id: string
  author: UserSummaryDto | null
  content: string
  mentions: UserSummaryDto[]
  attachments?: AttachmentDto[]
  deleted: boolean
  created_at: string | null
  edited_at: string | null
  capabilities: { edit: boolean; delete: boolean }
}

export interface TaskDetailDto extends TaskDto {
  description: string
  checklist?: Array<{ id: string; text: string; done: boolean }>
  custom_values: Record<string, unknown>
  fields: TaskTypeDetailDto['fields']
  capabilities: { edit: boolean; delete: boolean; assign: boolean; comment?: boolean; link?: boolean; fork?: boolean }
  parent?: { id: string; code: string; title: string } | null
  forked_from?: { id: string; code: string; title: string } | null
}

export interface TaskRelationDto {
  id: string
  type: string
  task: TaskDto
  created_by: UserSummaryDto | null
  created_at: string | null
  capabilities?: { delete?: boolean }
}

export interface TaskRelationsDto {
  parent: TaskDto | null
  children: TaskDto[]
  subtask_progress?: { done: number; total: number }
  forked_from: TaskDto | null
  forks: TaskDto[]
  relations: TaskRelationDto[]
  capabilities?: { link?: boolean; fork?: boolean; create_subtask?: boolean; edit?: boolean }
}

/** Status e prioridades (`category` só em status). */
export interface LookupDto {
  id: string
  key: string
  name: string
  description: string
  color: string
  order: number
  is_active: boolean
  is_default: boolean
  category?: string
  wip_limit?: number
  allowed_next?: string[]
  /** Só prioridades: pt-BR (original) + en/es. */
  translations?: Partial<Record<string, { name?: string }>>
  created_at: string | null
  updated_at: string | null
}

export interface TaskTypeDetailDto extends TaskTypeDto {
  fields: Array<{ field: CustomFieldDto; order: number; required: boolean; visible: boolean; show_on_card: boolean; required_status_ids?: string[] }>
}

export interface PageMetaDto {
  page: number
  perPage: number
  total: number
  totalPages: number
}

/** GET /tasks?pinned_first=true (§50/§55): a página com as contagens das fixadas. */
export interface TaskPageMetaDto extends PageMetaDto {
  pins?: { all: number; max_all: number; mine: number; max_mine: number }
}

export interface PlanUpdateDto {
  id: string
  item_id: string
  parent_id: string | null
  author: UserSummaryDto | null
  content: string
  mentions?: UserSummaryDto[]
  deleted?: boolean
  created_at: string | null
  edited_at: string | null
  capabilities?: { edit?: boolean; delete?: boolean; reply?: boolean }
  files?: PlanFileDto[]
  replies?: PlanUpdateDto[]
}

export interface PlanFileDto {
  id: string
  item_id: string
  update_id?: string | null
  name: string
  mime: string
  kind: string
  size: number
  uploaded_by: UserSummaryDto | null
  created_at: string | null
  url: string
  capabilities?: { delete?: boolean }
}

/* ------------------------------------------------------------------ quadro — GP-4 (gestão e relatório) */

export interface JournalEntryDto {
  id: string
  entry_date: string
  content: string
  author: UserSummaryDto | null
  created_at: string | null
  updated_at: string | null
  capabilities?: { edit?: boolean; delete?: boolean }
}

export interface PlanIssueDto {
  id: string
  number: number
  opened_on: string
  description: string
  state: string
  owner: UserSummaryDto | null
  resolved_on: string | null
  created_by: UserSummaryDto | null
  created_at: string | null
  updated_at: string | null
  capabilities?: { edit?: boolean; delete?: boolean }
}

export interface PlanReportDto {
  today: string
  summary: { total: number; done: number; open: number; overdue: number; stuck: number; canceled: number; progress: number }
  schedule: { on_time: number; overdue: number; unscheduled: number; done: number }
  effort: { estimated: number | null; actual: number | null; remaining: number | null; deviation: { hours: number; percent: number } | null }
  resources: Array<{ resource_id: string | null; name: string | null; color: string | null; items: number; open: number; estimated: number | null }>
  groups: Array<{ group_id: string; number: string | null; name: string; color: string; items: number; done: number; overdue: number; progress: number; estimated: number | null; actual: number | null }>
  health: { level: string; factors: Array<{ key: string; level: string; value: number | null; count?: number; of?: number; planned?: number | null; actual?: number | null; hours?: number | null }> }
  details?: {
    overdue?: PlanReportItemDto[]
    stuck?: PlanReportItemDto[]
    behind?: PlanReportItemDto[]
    over_effort?: PlanReportItemDto[]
    issues?: Array<{ id: string; number: number; description: string; state: string; opened_on: string | null; project: { id: string; key: string; name: string } }>
  }
  scope?: { mode: string; projects: Array<{ id: string; key: string; name: string; items: number }> }
}

export interface PlanReportItemDto {
  id: string
  name: string
  project: { id: string; key: string; name: string }
  status: { name: string; color: string; category: string } | null
  start_date: string | null
  end_date: string | null
  progress: number
}

// ---------------------------------------------------------------- Configurador geral

export interface PlatformInfoDto {
  name: string
  logo_light_url: string | null
  logo_dark_url: string | null
  favicon_url: string | null
  password_reset?: boolean
}

export interface PlatformValuesDto {
  audit_retention_months: number
  lockout_threshold: number
  lockout_base_minutes: number
  lockout_max_minutes: number
  password_min_length: number
  password_require_mixed_case: boolean
  password_require_symbol: boolean
  platform_name: string
  /** §26.2 — ausente (servidor anterior) = ligado. */
  panorama_enabled?: boolean
}

interface RangeDto {
  min: number
  max: number
}

export interface PlatformSettingsDto {
  values: PlatformValuesDto
  defaults: PlatformValuesDto
  limits: { lockout_threshold: RangeDto; lockout_base_minutes: RangeDto; lockout_max_minutes: RangeDto; password_min_length: RangeDto; platform_name: { max: number } }
  retention_options: number[]
  branding: Record<string, { name: string; mime: string; size: number } | null>
  updated_at: string | null
}

export interface PasswordPolicyDto {
  min_length: number
  max_length: number
  require_letters_numbers: boolean
  require_mixed_case: boolean
  require_symbol: boolean
}

// ---------------------------------------------------------------- e-mail (integrações)

export interface EmailSettingsDto {
  values: { enabled: boolean; host: string; port: number; username: string; tls: boolean; sender_name: string; sender_address: string; app_url: string }
  has_password: boolean
}

export interface OutboxSummaryDto {
  counts: { pending: number; sent: number; failed: number }
  recent: Array<{ id: string; to: string; kind: string; subject: string; status: string; attempts: number; last_error: string | null; created_at: string | null; sent_at: string | null }>
}

export interface ResetTokenCheckDto {
  valid: boolean
  state: string
  purpose?: string
  name?: string
  policy?: PasswordPolicyDto
}

export interface ApiTokenDto {
  id: string
  name: string
  prefix: string
  state: string
  created_at: string | null
  expires_at: string | null
  last_used_at: string | null
  last_used_ip: string | null
  revoked_at: string | null
  revealable?: boolean
  user?: UserSummaryDto
  token?: string
}

export interface WebhookDto {
  id: string
  name: string
  url: string
  events: string[]
  active: boolean
  last_status: number | null
  last_delivery_at: string | null
  consecutive_failures: number
  created_at: string | null
  secret?: string
}

export interface WebhookDeliveryDto {
  id: string
  webhook_id: string
  event: string
  status: string
  attempts: number
  response_status: number | null
  response_body: string | null
  error: string | null
  duration_ms: number | null
  next_attempt_at: string | null
  delivered_at: string | null
  created_at: string | null
}

// ---------------------------------------------------------------- Painel executivo (GET /executive)

export interface ExecutiveProjectRefDto {
  id: string
  key: string
  name: string
}

export interface ExecutivePersonDto {
  id: string
  name: string
  avatar_url: string | null
}

export interface ExecutiveDto {
  generated_at: string
  period: { from: string | null; to: string }
  filters?: { project_ids?: string[]; statuses?: string[]; area_ids?: string[]; owner_ids?: string[]; delivery_statuses?: string[] }
  projects: Array<
    ExecutiveProjectRefDto & {
      color: string | null
      icon: string | null
      status?: string | null
      archived: boolean
      member?: boolean
      area?: { id: string; name: string; color: string | null } | null
      owner?: ExecutivePersonDto | null
    }
  >
  summary: {
    active_projects: number
    health: Partial<Record<string, number>>
    progress: number | null
    deliveries: { tasks: number; plan_items: number; milestones: number }
    overdue: { tasks: number; plan_items: number }
    open_issues: number
    critical_bugs: number
  }
  portfolio: Array<{
    project: ExecutiveProjectRefDto & {
      color: string | null
      icon: string | null
      status: string
      priority: string
      urgency?: string | null
      area?: { id: string; name: string; color: string | null } | null
      start_date: string | null
      due_date: string | null
      owner: ExecutivePersonDto | null
      objective?: string | null
      updated_at?: string | null
    }
    health: { level: string; factors: Array<{ key: string; level: string; value: number | null; count?: number; of?: number; planned?: number | null; actual?: number | null; hours?: number | null }> }
    progress: { value: number | null; source: string | null } | null
    plan: { total: number; done: number; open: number; overdue: number; stuck: number } | null
    tasks: { total: number; open: number; in_progress?: number; blocked?: number; overdue: number; done: number }
    next_milestone: { id: string; name: string; due_date: string } | null
    open_issues: number
  }>
  plan: {
    items: { total: number; done: number; open: number; overdue: number; stuck: number; canceled: number }
    status_distribution: Array<{ category: string; count: number }>
    schedule: { on_time: number; overdue: number; unscheduled: number; done: number }
    effort: { estimated: number | null; actual: number | null; remaining: number | null }
    issues: Array<{ id: string; number: number; description: string; state: string; opened_on: string | null; project: ExecutiveProjectRefDto; owner?: ExecutivePersonDto | null }>
    open_issues_total: number
    upcoming_milestones: Array<{ id: string; name: string; due_date: string; project: ExecutiveProjectRefDto }>
    overdue_milestones?: Array<{ id: string; name: string; due_date: string; project: ExecutiveProjectRefDto }>
    overdue_milestones_total?: number
  } | null
  kanban: {
    funnel: Partial<Record<string, number>>
    created: number
    completed: number
    lead_time: DurationDto
    cycle_time: DurationDto
    overdue: number
    blocked: number
    critical_bugs: number
    overdue_tasks: Array<{
      id: string
      code: string | null
      title: string
      project: ExecutiveProjectRefDto
      due_date: string
      status: { id: string; name: string; color: string | null; category: string | null }
    }>
  }
  timeline: { bucket: string; points: Array<{ start: string; tasks_created: number; tasks_completed: number; plan_items_completed: number; tasks_in_progress?: number; tasks_overdue?: number }> }
  achievements: Array<{
    project: ExecutiveProjectRefDto & { archived: boolean; status?: string | null }
    tasks_done: number
    plan_items_done: number
    milestones_done: Array<{ id: string; name: string; due_date: string | null }>
    recent: Array<{ kind: string; id: string; code: string | null; title: string; completed_at: string | null }>
  }>
}

// ---------------------------------------------------------------- Preferências (GET/PUT /auth/preferences/{key})

export interface PreferenceDto<T> {
  key: string
  /** null = a pessoa nunca salvou (ou voltou ao padrão). */
  value: T | null
}

export interface ProjectFilterDto {
  statuses: string[]
  members_only: boolean
}

/** `table_layout.<tabela>` (§54): partes opcionais do desenho da tabela. */
export interface TableLayoutDto {
  columns?: Record<string, boolean>
  widths?: Record<string, number>
  row_actions?: Record<string, boolean>
  labels?: Record<string, string>
}

export interface ProjectTaskCountsDto {
  projects: Array<{ project_id: string; done: number; open: number }>
}

export interface TeamActedTaskDto {
  id: string
  code: string
  title: string
  status: { id: string; name: string; color: string; category: string }
  updated_at: string | null
  in_progress: boolean
  action: { type: string; at: string | null; from?: string | null; to?: string | null; step?: string; excerpt?: string; count?: number }
  actions: number
}

export interface TeamActivityDto {
  window_days: number
  generated_at: string | null
  people: Array<{
    user: UserSummaryDto
    projects: Array<{
      project: { id: string; key: string; name: string; icon: string; cover: string; kind?: string }
      state: string
      in_progress: number
      recent: number
      /** Ações da própria pessoa na janela (versões antigas da API não trazem). */
      actions?: number
      open: number
      stale: boolean
      last_activity: string | null
      acted_tasks?: TeamActedTaskDto[]
      tasks: Array<{ id: string; code: string; title: string; status: { id: string; name: string; color: string; category: string }; updated_at: string | null; in_progress: boolean; moved: boolean }>
    }>
  }>
}

/* ------------------------------------------------------------------ Dependências por área (§42) */

export interface DepProjectRefDto {
  id: string
  key: string
  name: string
  /** `demands` = a caixa das demandas internas (§45). */
  kind?: string
}

export interface DepAreaRefDto {
  key: string
  name: string
}

export interface DepTaskRefDto {
  id: string
  code: string
  title: string
  project: DepProjectRefDto
  due_date: string | null
}

export type DepDeliveryRefDto = DepTaskRefDto & { area: DepAreaRefDto }

export interface DepCountsDto {
  deliveries: number
  blocked: number
  pending: number
  none_due: number
  overdue: number
}

export interface DependenciesDto {
  generated_at: string | null
  today: string
  people: UserSummaryDto[]
  areas?: Array<DepAreaRefDto & { deliveries: number }>
  totals: DepCountsDto & { projects: number }
  projects: Array<{
    project: DepProjectRefDto & { due_date: string | null }
    counts: DepCountsDto
    deliveries: Array<DepDeliveryRefDto & { assignee_id: string; since: string | null; waiting_days: number | null; days_left: number | null; risk: string; blocks: number; blocks_projects: DepProjectRefDto[] }>
    blocked: Array<DepTaskRefDto & { waiting_on: Array<DepDeliveryRefDto & { relation_id: string }> }>
    pending: Array<DepTaskRefDto & { related_to: DepDeliveryRefDto; relation_id: string; can_confirm: boolean }>
  }>
}

export interface DependencyAreasDto {
  areas: Array<{ key: string; name: string; user_ids: string[]; users: UserSummaryDto[] }>
  configured?: boolean
  candidates?: UserSummaryDto[]
}
