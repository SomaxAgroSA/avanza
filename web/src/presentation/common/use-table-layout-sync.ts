import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { CurrentUser } from '@/domain/entities'
import type { PreferenceRepository } from '@/domain/repositories'
import { isSyncableTableId, type TableLayout, type TableLayoutPart } from '@/domain/table-layout'
import { SESSION_QUERY_KEY, useSessionUserId } from '@/features/auth/session'
import { useRepositories } from './repositories-context'

/**
 * Desenho das tabelas na conta da pessoa (regras de negócio §54). O navegador continua guardando uma cópia (abre
 * a tabela na hora); o servidor manda quando tem algo, e as mudanças sobem com espera (arrastar a largura não
 * manda dezenas de pedidos) e, ao fechar ou ocultar a página, de uma vez. Erros de rede ficam em silêncio: vale o
 * do navegador e a próxima mudança tenta de novo.
 *
 * Um desenho por tabela (`table_layout.<tabela>`), com partes de quem as usa: as colunas, larguras e ações vêm do
 * `useDataTableState` (id do estado da tabela) e os nomes, do `AppDataTable` (id dos nomes). Cada um grava só as
 * suas partes por cima do que o servidor já tem.
 */

export const TABLE_LAYOUT_SAVE_DELAY_MS = 600
/** Outro computador pode ter mudado o desenho: relê ao abrir a tabela depois de um tempo. */
const STALE_MS = 30 * 60_000

export const tableLayoutQueryKey = (owner: string, tableId: string) => ['preferences', 'table_layout', owner, tableId] as const

interface Pending {
  owner: string
  tableId: string
  repo: PreferenceRepository
  parts: TableLayout
  timer?: ReturnType<typeof setTimeout>
}

interface LayoutStore {
  change: (repo: PreferenceRepository, owner: string, tableId: string, part: TableLayoutPart, value: unknown) => void
  /** Parte mudada aqui e ainda não confirmada pelo servidor (a resposta antiga do servidor não a pisa). */
  isPending: (owner: string, tableId: string, part: TableLayoutPart) => boolean
  flushAll: (keepalive: boolean) => Promise<void>
}

/** Uma fila por cache de servidor (o app tem um; cada teste, o seu). */
const stores = new WeakMap<QueryClient, LayoutStore>()

function createStore(queryClient: QueryClient): LayoutStore {
  const pending = new Map<string, Pending>()
  /** Partes já enviadas e ainda sem resposta (um envio na frente do outro não as desfaz). */
  const inFlight = new Map<string, TableLayout>()
  /** Envio em andamento por tabela: o seguinte espera, para juntar com o que o anterior gravou. */
  const running = new Map<string, Promise<void>>()
  const keyOf = (owner: string, tableId: string) => `${owner}\u0000${tableId}`
  const sessionUser = () => queryClient.getQueryData<CurrentUser | null>(SESSION_QUERY_KEY)?.user.id

  const onPageHide = () => void store.flushAll(true)
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') void store.flushAll(true)
  }
  let listening = false
  const listen = (on: boolean) => {
    if (on === listening || typeof window === 'undefined') return
    listening = on
    if (on) {
      window.addEventListener('pagehide', onPageHide)
      document.addEventListener('visibilitychange', onVisibility)
    } else {
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }

  function flush(key: string, keepalive: boolean): Promise<void> {
    // a página está fechando: não dá para esperar; junta com o que está a caminho (`inFlight`)
    if (keepalive) return send(key, true)
    const next = (running.get(key) ?? Promise.resolve()).then(() => send(key, false))
    running.set(key, next)
    void next.finally(() => {
      if (running.get(key) === next) running.delete(key)
    })
    return next
  }

  async function send(key: string, keepalive: boolean): Promise<void> {
    const entry = pending.get(key)
    if (!entry) return
    const { repo } = entry
    // outra pessoa entrou neste navegador antes do envio: o desenho de quem saiu não vai para a conta dela
    if (sessionUser() !== entry.owner) {
      clearTimeout(entry.timer)
      pending.delete(key)
      listen(pending.size > 0)
      return
    }
    const queryKey = tableLayoutQueryKey(entry.owner, entry.tableId)
    let server: TableLayout | null
    if (keepalive) {
      // a página está fechando: sem tempo de perguntar; sem a resposta do servidor, fica para a próxima vez
      const cached = queryClient.getQueryState<TableLayout | null>(queryKey)
      if (cached?.status !== 'success') return
      server = cached.data ?? null
    } else {
      try {
        server = await queryClient.fetchQuery({ queryKey, queryFn: () => repo.getTableLayout(entry.tableId), staleTime: Infinity, retry: false })
      } catch {
        return // sem rede: as partes continuam esperando a próxima mudança
      }
    }
    const current = pending.get(key)
    if (!current) return
    clearTimeout(current.timer)
    pending.delete(key)
    listen(pending.size > 0)
    const flying = inFlight.get(key)
    const sending: TableLayout = { ...flying, ...current.parts }
    inFlight.set(key, sending)
    const layout: TableLayout = { ...(server ?? {}), ...sending }
    try {
      const saved = await current.repo.saveTableLayout(current.tableId, layout, keepalive ? { keepalive: true } : undefined)
      queryClient.setQueryData(queryKey, saved ?? layout)
    } catch {
      // volta para a fila, sem pisar o que mudou enquanto isso; sobe na próxima mudança (ou ao fechar a página)
      const newer = pending.get(key)
      pending.set(key, { ...current, timer: newer?.timer, parts: { ...current.parts, ...newer?.parts } })
      listen(true)
    } finally {
      if (inFlight.get(key) === sending) inFlight.delete(key)
    }
  }

  const store: LayoutStore = {
    change(repo, owner, tableId, part, value) {
      const key = keyOf(owner, tableId)
      const entry: Pending = pending.get(key) ?? { owner, tableId, repo, parts: {} }
      entry.repo = repo
      entry.parts = { ...entry.parts, [part]: value }
      clearTimeout(entry.timer)
      entry.timer = setTimeout(() => void flush(key, false), TABLE_LAYOUT_SAVE_DELAY_MS)
      pending.set(key, entry)
      listen(true)
    },
    isPending(owner, tableId, part) {
      const key = keyOf(owner, tableId)
      return pending.get(key)?.parts[part] !== undefined || inFlight.get(key)?.[part] !== undefined
    },
    async flushAll(keepalive) {
      await Promise.all([...pending.keys()].map((key) => flush(key, keepalive)))
    },
  }
  return store
}

function storeFor(queryClient: QueryClient): LayoutStore {
  let store = stores.get(queryClient)
  if (!store) {
    store = createStore(queryClient)
    stores.set(queryClient, store)
  }
  return store
}

interface DirtyParts {
  key: string
  parts: Set<TableLayoutPart>
}

/** Partes mudadas para a pessoa e a tabela de agora (outra tabela no mesmo lugar começa do zero). */
function dirtyFor(dirty: DirtyParts, key: string): Set<TableLayoutPart> {
  if (dirty.key !== key) {
    dirty.key = key
    dirty.parts = new Set()
  }
  return dirty.parts
}

export interface TableLayoutLocal {
  /** Quem gravou o desenho no navegador (null = guardado antes do §54, sem dono). */
  owner: string | null
  /** Partes que são escolha da pessoa (sobem para a conta quando o servidor ainda não as tem). */
  choices: TableLayout
}

/**
 * O que fazer com a resposta do servidor: as partes que ele tem mandam (menos as que a pessoa mudou depois de abrir,
 * `skip`); as que ele não tem e o navegador tem, desta pessoa, sobem. Dados antigos, sem dono, sobem só quando o
 * servidor não tem nada.
 */
function reconcile(
  parts: readonly TableLayoutPart[],
  server: TableLayout | null,
  local: TableLayoutLocal,
  me: string,
  skip: (part: TableLayoutPart) => boolean,
): { fromServer: TableLayout; upload: TableLayout; touched: boolean } {
  const mine = local.owner === me || (local.owner === null && server === null)
  const fromServer: TableLayout = {}
  const upload: TableLayout = {}
  parts.forEach((part) => {
    if (skip(part)) return
    if (server?.[part] !== undefined) Object.assign(fromServer, { [part]: server[part] })
    else if (mine && local.choices[part] !== undefined) Object.assign(upload, { [part]: local.choices[part] })
  })
  return { fromServer, upload, touched: Object.keys(fromServer).length + Object.keys(upload).length > 0 }
}

export interface TableLayoutSyncOptions {
  tableId: string
  /** Partes do desenho que quem chama cuida. */
  parts: readonly TableLayoutPart[]
  /** O que está no navegador agora. */
  readLocal: () => TableLayoutLocal
  /** Aplica o que veio do servidor (só as partes que ele tem e a pessoa não mudou desde que abriu). */
  apply: (layout: TableLayout) => void
}

/**
 * Liga as partes do desenho de uma tabela à conta da pessoa: ao abrir, pede o desenho ao servidor; o que ele tem
 * manda (menos o que a pessoa já mudou antes da resposta); o que ele não tem e o navegador tem, desta pessoa, sobe
 * (os dados antigos, sem dono, só quando o servidor não tem nada). `changed` = a pessoa mudou uma parte.
 */
export function useTableLayoutSync({ tableId, parts, readLocal, apply }: TableLayoutSyncOptions): {
  me: string | undefined
  changed: (part: TableLayoutPart, value: unknown) => void
} {
  const me = useSessionUserId()
  const { preferences } = useRepositories()
  const queryClient = useQueryClient()
  const store = storeFor(queryClient)
  const enabled = !!me && isSyncableTableId(tableId)

  // o que a pessoa mudou nesta tabela desde que a abriu (a resposta do servidor não pisa)
  const dirty = useRef<DirtyParts>({ key: '', parts: new Set() })
  const latest = useRef({ parts, readLocal, apply })
  useEffect(() => {
    latest.current = { parts, readLocal, apply }
  })

  // pede ao abrir (pelo cache, sem observar a consulta: a resposta não redesenha a tela à toa — um menu aberto na
  // linha continua aberto; só o que muda o desenho redesenha)
  useEffect(() => {
    if (!enabled || !me) return
    let active = true
    queryClient
      .fetchQuery({ queryKey: tableLayoutQueryKey(me, tableId), queryFn: () => preferences.getTableLayout(tableId), staleTime: STALE_MS, retry: false })
      .then((server) => {
        if (!active) return
        const { parts: own, readLocal: read, apply: put } = latest.current
        const changedHere = dirtyFor(dirty.current, `${me}|${tableId}`)
        const { fromServer, upload, touched } = reconcile(own, server ?? null, read(), me, (part) => changedHere.has(part) || store.isPending(me, tableId, part))
        Object.entries(upload).forEach(([part, value]) => store.change(preferences, me, tableId, part as TableLayoutPart, value))
        // grava a cópia do navegador já com o dono
        if (touched) put(fromServer)
      })
      .catch(() => undefined) // sem rede: fica o do navegador
    return () => {
      active = false
    }
  }, [enabled, me, tableId, queryClient, store, preferences])

  const changed = useCallback(
    (part: TableLayoutPart, value: unknown) => {
      if (!me || !isSyncableTableId(tableId)) return
      dirtyFor(dirty.current, `${me}|${tableId}`).add(part)
      store.change(preferences, me, tableId, part, value)
    },
    [me, tableId, store, preferences],
  )

  return { me, changed }
}
