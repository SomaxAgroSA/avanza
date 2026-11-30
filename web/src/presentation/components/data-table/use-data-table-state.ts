import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { readJson, writeJson } from '@/core/storage/safe-storage'
import type { ListQuery, SortState } from '@/domain/pagination'
import { hasOwnChoice, type TableLayout, type TableLayoutPart } from '@/domain/table-layout'
import { useSessionUserId } from '@/features/auth/session'
import { useTableLayoutSync } from '@/presentation/common/use-table-layout-sync'

/**
 * Estado de uma DataTable (paginação, ordenação, busca, filtros, colunas).
 * Filtros, busca, ordenação, tamanho de página e layout de colunas são persistidos por tabela;
 * a página atual não (volta para 1 ao reabrir). O desenho — colunas à vista, larguras e ações da linha — também
 * vai para a conta da pessoa e vale em qualquer computador (§54); o resto fica só no navegador.
 */
export interface DataTableState {
  page: number
  perPage: number
  sort: SortState | null
  search: string
  filters: Record<string, string>
  columnVisibility: Record<string, boolean>
  columnSizing: Record<string, number>
  /** Ações de cada linha à vista ("Colunas e ações"): `view`, `edit`, `delete`, `more`; ausente = ligada. */
  rowActions: Record<string, boolean>
}

/**
 * O que fica no navegador. As larguras vão em `columnWidths` (ajuste 24/11/2026): as guardadas antes, em
 * `columnSizing`, vinham de arrastos que a tabela não respeitava — não valem mais, para ninguém abrir a tela com
 * colunas espremidas por um arrasto antigo. `owner` = de quem é o desenho (§54): num computador compartilhado, o de
 * uma pessoa não aparece para outra nem sobe para a conta dela. Sem `owner` = guardado antes do §54.
 */
type Persisted = Omit<DataTableState, 'page' | 'columnSizing'> & { columnWidths: Record<string, number>; owner?: string }

function persist(id: string, state: DataTableState, owner: string | undefined): void {
  const { page: _page, columnSizing, ...rest } = state
  const persisted: Persisted = { ...rest, columnWidths: columnSizing, owner }
  writeJson(storageKey(id), persisted)
}

/** Partes do desenho que este estado cuida (os nomes das colunas ficam com o `AppDataTable`). */
const LAYOUT_PARTS: readonly TableLayoutPart[] = ['columns', 'widths', 'rowActions']

export interface DataTableStateDefaults {
  perPage?: number
  sort?: SortState | null
  /** Filtros iniciais (ex.: só tarefas abertas); valem até o usuário mudar e voltam com "Limpar filtros". */
  filters?: Record<string, string>
  /** Colunas ocultas por padrão (`{ coluna: false }`). */
  columnVisibility?: Record<string, boolean>
  /** Ações da linha desligadas por padrão (`{ delete: false }`), nas tabelas com `configurableActions`. */
  rowActions?: Record<string, boolean>
}

export interface DataTableStateApi {
  state: DataTableState
  query: ListQuery
  /** Busca preenchida ou filtros diferentes do padrão da tabela. */
  hasActiveFilters: boolean
  /** Quantos filtros estão ativos ("Limpar (3)"): cada valor escolhido conta (os de um filtro em botões, um a um), a busca conta um. */
  activeFilterCount: number
  setPage: (page: number) => void
  setPerPage: (perPage: number) => void
  setSort: (sort: SortState | null) => void
  setSearch: (search: string) => void
  setFilter: (id: string, value: string | undefined) => void
  /** Limpa a busca e volta os filtros ao padrão da tabela (ex.: "Abertas"), não a nenhum. */
  resetFilters: () => void
  setColumnVisibility: (visibility: Record<string, boolean>) => void
  setColumnSizing: (sizing: Record<string, number>) => void
  setRowActions: (actions: Record<string, boolean>) => void
}

const storageKey = (id: string) => `kamban.table.${id}`

function sameFilters(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key])
}

/** Valores escolhidos que diferem do padrão da tabela; tirar um filtro padrão conta um. */
function countActive(filters: Record<string, string>, defaults: Record<string, string>, search: string): number {
  let count = search.trim() ? 1 : 0
  new Set([...Object.keys(filters), ...Object.keys(defaults)]).forEach((key) => {
    if (filters[key] === defaults[key]) return
    count += filters[key] ? filters[key].split(',').filter(Boolean).length : 1
  })
  return count
}

const ownerOf = (saved: Partial<Persisted>) => (typeof saved.owner === 'string' ? saved.owner : null)

/** Lê o navegador; o desenho guardado por outra pessoa não vale (a tabela abre com o padrão). */
function initialState(id: string, defaults: DataTableStateDefaults, me: string | undefined): DataTableState {
  const base: Persisted = {
    perPage: defaults.perPage ?? 20,
    sort: defaults.sort ?? null,
    search: '',
    filters: defaults.filters ?? {},
    columnVisibility: defaults.columnVisibility ?? {},
    columnWidths: {},
    rowActions: defaults.rowActions ?? {},
  }
  const saved = readJson<Partial<Persisted>>(storageKey(id), {})
  const owner = ownerOf(saved)
  const layout: Partial<Persisted> = !me || owner === null || owner === me ? saved : {}
  return {
    page: 1,
    perPage: typeof saved.perPage === 'number' ? saved.perPage : base.perPage,
    sort: saved.sort === undefined ? base.sort : saved.sort,
    search: typeof saved.search === 'string' ? saved.search : base.search,
    filters: saved.filters && typeof saved.filters === 'object' ? saved.filters : base.filters,
    // coluna nova oculta por padrão continua oculta para quem já tinha colunas salvas
    columnVisibility: { ...base.columnVisibility, ...layout.columnVisibility },
    columnSizing: layout.columnWidths && typeof layout.columnWidths === 'object' ? layout.columnWidths : base.columnWidths,
    rowActions: { ...base.rowActions, ...layout.rowActions },
  }
}

/** O desenho vindo da conta por cima do estado (coluna ou ação nova desligada por padrão continua desligada). */
function withLayout(state: DataTableState, layout: TableLayout, defaults: DataTableStateDefaults): DataTableState {
  const next = { ...state }
  if (layout.columns) next.columnVisibility = { ...defaults.columnVisibility, ...layout.columns }
  if (layout.widths) next.columnSizing = layout.widths
  if (layout.rowActions) next.rowActions = { ...defaults.rowActions, ...layout.rowActions }
  return next
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function sameLayout(a: DataTableState, b: DataTableState): boolean {
  return sameJson(a.columnVisibility, b.columnVisibility) && sameJson(a.columnSizing, b.columnSizing) && sameJson(a.rowActions, b.rowActions)
}

/** Partes do estado que são escolha da pessoa (sobem para a conta na primeira vez, §54). */
function layoutChoices(state: DataTableState, defaults: DataTableStateDefaults): TableLayout {
  const choices: TableLayout = {}
  if (hasOwnChoice('columns', state.columnVisibility, defaults.columnVisibility)) choices.columns = state.columnVisibility
  if (hasOwnChoice('widths', state.columnSizing)) choices.widths = state.columnSizing
  if (hasOwnChoice('rowActions', state.rowActions, defaults.rowActions)) choices.rowActions = state.rowActions
  return choices
}

export function useDataTableState(id: string, defaults: DataTableStateDefaults = {}): DataTableStateApi {
  const me = useSessionUserId()
  const [state, setState] = useState<DataTableState>(() => initialState(id, defaults, me))
  // filtros iniciais da tabela, estáveis enquanto o valor não muda (quem chama passa um objeto novo a cada render)
  const defaultsKey = JSON.stringify(defaults.filters ?? {})
  const defaultFilters = useMemo<Record<string, string>>(() => JSON.parse(defaultsKey) as Record<string, string>, [defaultsKey])

  // desenho na conta (§54): o que chega do servidor e o que a pessoa muda
  const latest = useRef({ state, defaults, me })
  useEffect(() => {
    latest.current = { state, defaults, me }
  })
  const { changed } = useTableLayoutSync({
    tableId: id,
    parts: LAYOUT_PARTS,
    readLocal: () => ({ owner: ownerOf(readJson<Partial<Persisted>>(storageKey(id), {})), choices: layoutChoices(latest.current.state, latest.current.defaults) }),
    apply: (layout) =>
      setState((prev) => {
        const next = withLayout(prev, layout, latest.current.defaults)
        // a cópia do navegador fica com o dono; sem diferença, a tabela não redesenha (nada fecha nem pisca)
        persist(id, next, latest.current.me)
        return sameLayout(prev, next) ? prev : next
      }),
  })

  const update = useCallback(
    (patch: Partial<DataTableState>) => {
      setState((prev) => {
        const next = { ...prev, ...patch }
        persist(id, next, me)
        return next
      })
    },
    [id, me],
  )

  const setFilter = useCallback(
    (filterId: string, value: string | undefined) => {
      setState((prev) => {
        const filters = { ...prev.filters }
        if (value) filters[filterId] = value
        else delete filters[filterId]
        const next = { ...prev, filters, page: 1 }
        persist(id, next, me)
        return next
      })
    },
    [id, me],
  )

  const query = useMemo<ListQuery>(
    () => ({ page: state.page, perPage: state.perPage, sort: state.sort, search: state.search, filters: state.filters }),
    [state.page, state.perPage, state.sort, state.search, state.filters],
  )

  return {
    state,
    query,
    hasActiveFilters: state.search.trim() !== '' || !sameFilters(state.filters, defaultFilters),
    activeFilterCount: countActive(state.filters, defaultFilters, state.search),
    setPage: useCallback((page) => update({ page }), [update]),
    setPerPage: useCallback((perPage) => update({ perPage, page: 1 }), [update]),
    setSort: useCallback((sort) => update({ sort, page: 1 }), [update]),
    setSearch: useCallback((search) => update({ search, page: 1 }), [update]),
    setFilter,
    resetFilters: useCallback(() => update({ search: '', filters: defaultFilters, page: 1 }), [update, defaultFilters]),
    // as mudanças do desenho também vão para a conta (com espera: arrastar a largura manda um pedido só)
    setColumnVisibility: useCallback(
      (columnVisibility) => {
        update({ columnVisibility })
        changed('columns', columnVisibility)
      },
      [update, changed],
    ),
    setColumnSizing: useCallback(
      (columnSizing) => {
        update({ columnSizing })
        changed('widths', columnSizing)
      },
      [update, changed],
    ),
    setRowActions: useCallback(
      (rowActions) => {
        update({ rowActions })
        changed('rowActions', rowActions)
      },
      [update, changed],
    ),
  }
}
