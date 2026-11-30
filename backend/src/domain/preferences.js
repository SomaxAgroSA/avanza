/**
 * Preferências por pessoa (regras de negócio §27 e §54). Só chaves conhecidas, cada uma com o seu formato:
 *
 * - `project_filter.<tela>`: configurador do filtro de projetos daquela tela — `statuses` (status do
 *   projeto que aparecem; vazio = todos) e `members_only` (só os projetos de que a pessoa participa).
 *   Telas: kanban, planning (Planejamento), plan (Gestão de projetos), timeline, tasks, reports, executive.
 * - `table_layout.<tabela>`: o desenho de uma tabela (§54) — `columns` (coluna → à vista), `widths` (coluna →
 *   largura em px, inteiro de 40 a 2000), `row_actions` (ação da linha → ligada) e `labels` (coluna → nome próprio,
 *   1 a 60 caracteres, sem espaços nas pontas). Todos opcionais: um campo ausente é uma parte que a tela ainda
 *   não gravou; um mapa vazio é "nada escolhido". `<tabela>` é o id que a tela usa (ex.: `task-list`).
 *
 * `normalizePreference(key, value)` → `{ value }` (formato limpo) ou `{ fields }` (erros por campo, com os
 * códigos da API). `value` nulo = voltar ao padrão.
 */

const { PROJECT_STATUS } = require('./project')

const PROJECT_FILTER_SCREENS = Object.freeze(['kanban', 'planning', 'plan', 'timeline', 'tasks', 'reports', 'executive'])
const PROJECT_FILTER_PREFIX = 'project_filter.'

const TABLE_LAYOUT_PREFIX = 'table_layout.'
/** Id da tabela na chave. */
const TABLE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/
/** Id de coluna ou de ação da linha. */
const COLUMN_ID = /^[A-Za-z0-9_.-]{1,64}$/
const TABLE_LAYOUT_LIMITS = Object.freeze({ entries: 80, minWidth: 40, maxWidth: 2000, label: 60 })

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isProjectFilterKey(key) {
  return typeof key === 'string' && key.indexOf(PROJECT_FILTER_PREFIX) === 0 && PROJECT_FILTER_SCREENS.indexOf(key.slice(PROJECT_FILTER_PREFIX.length)) >= 0
}

function isTableLayoutKey(key) {
  return typeof key === 'string' && key.indexOf(TABLE_LAYOUT_PREFIX) === 0 && TABLE_ID.test(key.slice(TABLE_LAYOUT_PREFIX.length))
}

function isKnownKey(key) {
  return isProjectFilterKey(key) || isTableLayoutKey(key)
}

function normalizeProjectFilter(value) {
  if (!isObject(value)) return { fields: { value: 'invalid_type' } }
  const fields = {}
  Object.keys(value).forEach((key) => {
    if (key !== 'statuses' && key !== 'members_only') fields[`value.${key}`] = 'unknown_field'
  })
  const statuses = value.statuses === undefined ? [] : value.statuses
  if (!Array.isArray(statuses) || statuses.some((s) => typeof s !== 'string')) fields['value.statuses'] = 'invalid_type'
  else if (statuses.some((s) => PROJECT_STATUS.indexOf(s) < 0)) fields['value.statuses'] = 'invalid_option'
  const membersOnly = value.members_only === undefined ? false : value.members_only
  if (typeof membersOnly !== 'boolean') fields['value.members_only'] = 'invalid_type'
  if (Object.keys(fields).length > 0) return { fields }
  // na ordem do fluxo, sem repetir
  return { value: { statuses: PROJECT_STATUS.filter((s) => statuses.indexOf(s) >= 0), members_only: membersOnly } }
}

const asBoolean = (v) => (typeof v === 'boolean' ? { value: v } : { error: 'invalid_type' })

function asWidth(v) {
  if (typeof v !== 'number' || !Number.isInteger(v)) return { error: 'invalid_type' }
  if (v < TABLE_LAYOUT_LIMITS.minWidth) return { error: 'too_small' }
  if (v > TABLE_LAYOUT_LIMITS.maxWidth) return { error: 'too_large' }
  return { value: v }
}

function asLabel(v) {
  if (typeof v !== 'string') return { error: 'invalid_type' }
  const text = v.trim()
  if (text === '') return { error: 'too_short' }
  if (text.length > TABLE_LAYOUT_LIMITS.label) return { error: 'too_long' }
  return { value: text }
}

const TABLE_LAYOUT_FIELDS = Object.freeze({ columns: asBoolean, widths: asWidth, row_actions: asBoolean, labels: asLabel })

/**
 * Um mapa `id → valor` do desenho: ids válidos, no máximo `entries` entradas e cada valor conferido por `check`.
 * Os erros vão para `fields` (`value.<campo>` para o mapa, `value.<campo>.<id>` para um valor).
 */
function normalizeMap(field, raw, check, fields) {
  if (!isObject(raw)) {
    fields[`value.${field}`] = 'invalid_type'
    return null
  }
  const ids = Object.keys(raw)
  if (ids.length > TABLE_LAYOUT_LIMITS.entries) {
    fields[`value.${field}`] = 'too_many'
    return null
  }
  // `__proto__` passaria na expressão, mas mexeria no protótipo do objeto
  if (ids.some((id) => !COLUMN_ID.test(id) || id === '__proto__')) {
    fields[`value.${field}`] = 'invalid_format'
    return null
  }
  const clean = {}
  ids.forEach((id) => {
    const result = check(raw[id])
    if (result.error) fields[`value.${field}.${id}`] = result.error
    else clean[id] = result.value
  })
  return clean
}

/** Desenho da tabela (§54): só os campos conhecidos; os ausentes continuam ausentes. */
function normalizeTableLayout(value) {
  if (!isObject(value)) return { fields: { value: 'invalid_type' } }
  const fields = {}
  const clean = {}
  Object.keys(value).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(TABLE_LAYOUT_FIELDS, key)) {
      fields[`value.${key}`] = 'unknown_field'
      return
    }
    const map = normalizeMap(key, value[key], TABLE_LAYOUT_FIELDS[key], fields)
    if (map) clean[key] = map
  })
  if (Object.keys(fields).length > 0) return { fields }
  return { value: clean }
}

function normalizePreference(key, value) {
  if (!isKnownKey(key)) return { fields: { key: 'invalid_option' } }
  if (value === null) return { value: null }
  return isTableLayoutKey(key) ? normalizeTableLayout(value) : normalizeProjectFilter(value)
}

module.exports = {
  PROJECT_FILTER_SCREENS,
  PROJECT_FILTER_PREFIX,
  TABLE_LAYOUT_PREFIX,
  TABLE_LAYOUT_LIMITS,
  isKnownKey,
  normalizeTableLayout,
  normalizePreference,
}
