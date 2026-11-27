/**
 * Desenho de uma tabela guardado na conta da pessoa (regras de negócio §54): as colunas à vista, as larguras,
 * as ações de cada linha e os nomes próprios das colunas. Vale em qualquer computador; o navegador guarda uma
 * cópia para abrir a tabela na hora. Filtros, busca, ordem e linhas por página ficam só no navegador.
 *
 * Cada parte é opcional: ausente = a tela ainda não gravou aquela parte (um mapa vazio é "nada escolhido").
 */

export interface TableLayout {
  /** Coluna → à vista. */
  columns?: Record<string, boolean>
  /** Coluna → largura em px. */
  widths?: Record<string, number>
  /** Ação da linha ("Colunas e ações") → ligada. */
  rowActions?: Record<string, boolean>
  /** Coluna → nome dado pela própria pessoa. */
  labels?: Record<string, string>
}

export type TableLayoutPart = keyof TableLayout

export const TABLE_LAYOUT_PARTS: readonly TableLayoutPart[] = ['columns', 'widths', 'rowActions', 'labels']

/** Os mesmos limites do servidor (`backend/src/domain/preferences.js`). */
export const TABLE_LAYOUT_LIMITS = { entries: 80, minWidth: 40, maxWidth: 2000, label: 60 } as const

const TABLE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/
const ENTRY_ID = /^[A-Za-z0-9_.-]{1,64}$/

/** Só as tabelas com id que o servidor aceita guardam o desenho na conta. */
export function isSyncableTableId(tableId: string): boolean {
  return TABLE_ID.test(tableId)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** Entradas válidas de um mapa, no máximo o limite (o que não cabe ou vem estragado é deixado de fora). */
function cleanMap<T>(value: unknown, pick: (raw: unknown) => T | undefined): Record<string, T> | undefined {
  if (!isRecord(value)) return undefined
  const out: Record<string, T> = {}
  let count = 0
  for (const [id, raw] of Object.entries(value)) {
    if (count >= TABLE_LAYOUT_LIMITS.entries) break
    if (!ENTRY_ID.test(id) || id === '__proto__') continue
    const picked = pick(raw)
    if (picked === undefined) continue
    out[id] = picked
    count += 1
  }
  return out
}

const pickBoolean = (raw: unknown) => (typeof raw === 'boolean' ? raw : undefined)
const pickWidth = (raw: unknown) =>
  typeof raw === 'number' && Number.isFinite(raw) ? Math.min(TABLE_LAYOUT_LIMITS.maxWidth, Math.max(TABLE_LAYOUT_LIMITS.minWidth, Math.round(raw))) : undefined
const pickLabel = (raw: unknown) => {
  if (typeof raw !== 'string') return undefined
  const text = raw.trim().slice(0, TABLE_LAYOUT_LIMITS.label).trim()
  return text || undefined
}

/**
 * Desenho no formato que o servidor aceita: ids válidos, larguras inteiras dentro dos limites, nomes recortados,
 * até 80 entradas por mapa. Partes ausentes continuam ausentes.
 */
export function sanitizeTableLayout(layout: unknown): TableLayout {
  if (!isRecord(layout)) return {}
  const out: TableLayout = {}
  const columns = cleanMap(layout.columns, pickBoolean)
  if (columns) out.columns = columns
  const widths = cleanMap(layout.widths, pickWidth)
  if (widths) out.widths = widths
  const rowActions = cleanMap(layout.rowActions, pickBoolean)
  if (rowActions) out.rowActions = rowActions
  const labels = cleanMap(layout.labels, pickLabel)
  if (labels) out.labels = labels
  return out
}

/**
 * Se a parte guardada no navegador é uma escolha da pessoa (e vale subir para a conta na primeira vez): mapas com
 * algo diferente do padrão da tabela. `defaults` = o que a tabela mostra sem escolha (ausente = ligado/à vista).
 */
export function hasOwnChoice(part: TableLayoutPart, value: unknown, defaults: Record<string, boolean> = {}): boolean {
  if (!isRecord(value)) return false
  const entries = Object.entries(value)
  const base = (id: string) => (Object.prototype.hasOwnProperty.call(defaults, id) ? defaults[id] : true)
  if (part === 'columns' || part === 'rowActions') return entries.some(([id, on]) => on !== base(id))
  return entries.length > 0
}
