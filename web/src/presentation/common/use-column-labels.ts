import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readJson, writeJson } from '@/core/storage/safe-storage'
import type { ColumnLabels, TableColumnLabels } from '@/domain/column-labels'
import { hasOwnChoice, type TableLayoutPart } from '@/domain/table-layout'
import { useSessionUserId } from '@/features/auth/session'
import { notify } from '@/presentation/components/notify'
import { useRepositories } from './repositories-context'
import { useErrorMessage } from './use-error-message'
import { useTableLayoutSync } from './use-table-layout-sync'

export const COLUMN_LABELS_QUERY_KEY = ['platform', 'column-labels'] as const

const EMPTY: ColumnLabels = {}

/** Só textos (o que vier estragado do navegador é ignorado). */
function onlyTexts(value: unknown): ColumnLabels {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== ''))
}

const ownKey = (tableId: string) => `kamban.table.${tableId}.labels`

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

interface OwnLabels {
  tableId: string
  /** Quem gravou os nomes no navegador (null = guardados antes do §54, sem dono). */
  owner: string | null
  labels: ColumnLabels
}

/**
 * Lê o navegador: `{ owner, labels }` (desde o §54) ou o mapa de antes, sem dono. Os nomes de outra pessoa (computador
 * compartilhado) não valem.
 */
function readOwn(tableId: string, me: string | undefined): OwnLabels {
  const raw = readJson<unknown>(ownKey(tableId), {})
  const wrapped = isRecord(raw) && isRecord(raw.labels)
  const owner = wrapped && typeof raw.owner === 'string' ? raw.owner : null
  const labels = onlyTexts(wrapped ? raw.labels : raw)
  return { tableId, owner, labels: me && owner !== null && owner !== me ? {} : labels }
}

const writeOwn = (tableId: string, labels: ColumnLabels, owner: string | undefined) => writeJson(ownKey(tableId), { owner, labels })

const LABEL_PARTS: readonly TableLayoutPart[] = ['labels']

/**
 * Nomes que a própria pessoa deu às colunas da tabela (§44): na conta dela, como as colunas à vista (§54), e uma
 * cópia no navegador (`kamban.table.<tabela>.labels`) para abrir a tabela na hora.
 */
export function useOwnColumnLabels(tableId: string): { labels: ColumnLabels; save: (labels: ColumnLabels) => void } {
  const me = useSessionUserId()
  const [state, setState] = useState(() => readOwn(tableId, me))
  // outra tabela no mesmo lugar: lê os nomes dela
  const current = state.tableId === tableId ? state : readOwn(tableId, me)
  if (state.tableId !== tableId) setState(current)

  const latest = useRef({ current, me })
  useEffect(() => {
    latest.current = { current, me }
  })
  const { changed } = useTableLayoutSync({
    tableId,
    parts: LABEL_PARTS,
    readLocal: () => {
      const { owner, labels } = latest.current.current
      return { owner, choices: hasOwnChoice('labels', labels) ? { labels } : {} }
    },
    apply: (layout) => {
      const { current: now, me: owner } = latest.current
      const labels = layout.labels ?? now.labels
      writeOwn(now.tableId, labels, owner)
      // sem diferença, a tabela não redesenha
      if (JSON.stringify(labels) !== JSON.stringify(now.labels)) setState({ tableId: now.tableId, owner: now.owner, labels })
    },
  })

  const save = useCallback(
    (labels: ColumnLabels) => {
      setState({ tableId, owner: me ?? null, labels })
      writeOwn(tableId, labels, me)
      changed('labels', labels)
    },
    [tableId, me, changed],
  )
  return { labels: current.labels, save }
}

/**
 * Nomes das colunas da tabela que valem para todos (Configurações da plataforma; gravar exige
 * `platform.manage`). A tela mostra o novo nome na hora e volta atrás se o servidor recusar.
 */
export function useCompanyColumnLabels(tableId: string): { labels: ColumnLabels; save: (labels: ColumnLabels) => Promise<void> } {
  const { platform } = useRepositories()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const query = useQuery({ queryKey: COLUMN_LABELS_QUERY_KEY, queryFn: () => platform.getTableColumnLabels(), staleTime: 5 * 60_000, retry: false })
  const mutation = useMutation({
    mutationFn: (labels: ColumnLabels) => platform.updateTableColumnLabels(tableId, labels),
    onMutate: async (labels) => {
      await queryClient.cancelQueries({ queryKey: COLUMN_LABELS_QUERY_KEY })
      const previous = queryClient.getQueryData<TableColumnLabels>(COLUMN_LABELS_QUERY_KEY)
      queryClient.setQueryData<TableColumnLabels>(COLUMN_LABELS_QUERY_KEY, (all) => ({ ...all, [tableId]: labels }))
      return { previous }
    },
    onError: (error, _labels, context) => {
      if (context?.previous) queryClient.setQueryData(COLUMN_LABELS_QUERY_KEY, context.previous)
      else void queryClient.invalidateQueries({ queryKey: COLUMN_LABELS_QUERY_KEY })
      notify.error(errorMessage(error))
    },
    onSuccess: (all) => queryClient.setQueryData(COLUMN_LABELS_QUERY_KEY, all),
  })
  const { mutateAsync } = mutation
  const save = useCallback(
    async (labels: ColumnLabels) => {
      await mutateAsync(labels).catch(() => undefined)
    },
    [mutateAsync],
  )
  const all = query.data
  const labels = all && Object.prototype.hasOwnProperty.call(all, tableId) ? (all[tableId] ?? EMPTY) : EMPTY
  return { labels, save }
}
