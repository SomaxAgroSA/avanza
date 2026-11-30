import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { QueryClient } from '@tanstack/react-query'
import type { PreferenceRepository } from '@/domain/repositories'
import type { TableLayout } from '@/domain/table-layout'
import { SESSION_QUERY_KEY } from '@/features/auth/session'
import { useDataTableState } from '@/presentation/components/data-table/use-data-table-state'
import { createTestQueryClient, fakeRepositories, makeCurrentUser, Providers } from '@/test/utils'
import { useOwnColumnLabels } from './use-column-labels'
import { TABLE_LAYOUT_SAVE_DELAY_MS } from './use-table-layout-sync'

/**
 * Desenho das tabelas na conta da pessoa (§54): o estado da tabela (colunas, larguras, ações) e os nomes próprios
 * das colunas, com o servidor falso. A sessão já está no cache, como no app (a tabela só abre com alguém logado).
 */

const DEFAULTS = { columnVisibility: { tags: false }, rowActions: { delete: false } }

function setup(preferences: Partial<PreferenceRepository> = {}, options: { user?: string } = {}) {
  const getTableLayout = vi.fn<PreferenceRepository['getTableLayout']>(preferences.getTableLayout ?? (() => Promise.resolve(null)))
  const saveTableLayout = vi.fn<PreferenceRepository['saveTableLayout']>(preferences.saveTableLayout ?? ((_id, layout) => Promise.resolve(layout)))
  const repositories = fakeRepositories({ preferences: { getTableLayout, saveTableLayout } })
  const queryClient = createTestQueryClient()
  const current = makeCurrentUser([])
  queryClient.setQueryData(SESSION_QUERY_KEY, { ...current, user: { ...current.user, id: options.user ?? 'u1' } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Providers repositories={repositories} queryClient={queryClient}>
      {children}
    </Providers>
  )
  const render = (id = 'task-list', labelsId = id) =>
    renderHook(() => ({ table: useDataTableState(id, DEFAULTS), labels: useOwnColumnLabels(labelsId) }), { wrapper })
  return { getTableLayout, saveTableLayout, queryClient, render }
}

const stored = (key: string) => JSON.parse(window.localStorage.getItem(key) ?? 'null') as Record<string, unknown> | null
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => window.localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('desenho da tabela na conta (§54)', () => {
  it('ao abrir, pede o desenho da tabela; o do servidor manda sobre o do navegador e fica na cópia do navegador, com o dono', async () => {
    window.localStorage.setItem('kamban.table.task-list', JSON.stringify({ owner: 'u1', columnVisibility: { tags: true }, columnWidths: { title: 300 }, filters: { status: 's1' } }))
    window.localStorage.setItem('kamban.table.task-list.labels', JSON.stringify({ owner: 'u1', labels: { status: 'Fase' } }))
    const server: TableLayout = { columns: { area: false }, widths: { title: 420 }, rowActions: { view: false }, labels: { status: 'Situação' } }
    const { getTableLayout, saveTableLayout, render } = setup({ getTableLayout: () => Promise.resolve(server) })
    const { result } = render()
    // na hora, o do navegador
    expect(result.current.table.state.columnSizing).toEqual({ title: 300 })
    await waitFor(() => expect(result.current.table.state.columnSizing).toEqual({ title: 420 }))
    // coluna oculta por padrão continua oculta; a escolha do servidor vale por cima
    expect(result.current.table.state.columnVisibility).toEqual({ tags: false, area: false })
    expect(result.current.table.state.rowActions).toEqual({ delete: false, view: false })
    expect(result.current.labels.labels).toEqual({ status: 'Situação' })
    // um pedido só para as duas partes da mesma tabela
    expect(getTableLayout).toHaveBeenCalledTimes(1)
    expect(getTableLayout).toHaveBeenCalledWith('task-list')
    // filtros continuam só no navegador
    expect(result.current.table.state.filters).toEqual({ status: 's1' })
    expect(stored('kamban.table.task-list')).toMatchObject({ owner: 'u1', columnWidths: { title: 420 }, filters: { status: 's1' } })
    expect(stored('kamban.table.task-list.labels')).toEqual({ owner: 'u1', labels: { status: 'Situação' } })
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(saveTableLayout).not.toHaveBeenCalled()
  })

  it('servidor vazio e desenho da mesma pessoa no navegador: sobe tudo num pedido só (ninguém perde o que tinha)', async () => {
    window.localStorage.setItem('kamban.table.task-list', JSON.stringify({ owner: 'u1', columnVisibility: { tags: true }, columnWidths: { title: 300 }, rowActions: { delete: false }, sort: null }))
    window.localStorage.setItem('kamban.table.task-list.labels', JSON.stringify({ owner: 'u1', labels: { status: 'Fase' } }))
    const { saveTableLayout, render } = setup()
    const { result } = render()
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(1))
    // as ações iguais ao padrão não são uma escolha: não sobem
    expect(saveTableLayout).toHaveBeenCalledWith('task-list', { columns: { tags: true }, widths: { title: 300 }, labels: { status: 'Fase' } }, undefined)
    expect(result.current.table.state.columnSizing).toEqual({ title: 300 })
  })

  it('dados de antes do §54 (sem dono) sobem só quando o servidor não tem nada; o servidor com algo manda', async () => {
    window.localStorage.setItem('kamban.table.users', JSON.stringify({ columnWidths: { name: 260 } }))
    window.localStorage.setItem('kamban.table.users.labels', JSON.stringify({ name: 'Pessoa' }))
    const first = setup()
    first.render('users')
    await waitFor(() => expect(first.saveTableLayout).toHaveBeenCalledWith('users', { widths: { name: 260 }, labels: { name: 'Pessoa' } }, undefined))

    window.localStorage.setItem('kamban.table.users', JSON.stringify({ columnWidths: { name: 260 } }))
    const second = setup({ getTableLayout: () => Promise.resolve({ labels: {} }) })
    const { result } = second.render('users')
    await waitFor(() => expect(result.current.labels.labels).toEqual({}))
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(second.saveTableLayout).not.toHaveBeenCalled()
  })

  it('desenho de outra pessoa no navegador (computador compartilhado): não aparece e não sobe', async () => {
    window.localStorage.setItem('kamban.table.task-list', JSON.stringify({ owner: 'u2', columnVisibility: { tags: true }, columnWidths: { title: 300 }, filters: { status: 's1' } }))
    window.localStorage.setItem('kamban.table.task-list.labels', JSON.stringify({ owner: 'u2', labels: { status: 'Fase' } }))
    const { getTableLayout, saveTableLayout, render } = setup()
    const { result } = render()
    expect(result.current.table.state.columnVisibility).toEqual({ tags: false })
    expect(result.current.table.state.columnSizing).toEqual({})
    expect(result.current.labels.labels).toEqual({})
    await waitFor(() => expect(getTableLayout).toHaveBeenCalled())
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(saveTableLayout).not.toHaveBeenCalled()
  })

  it('mudanças em sequência (arrastar a largura) mandam um pedido só, com o desenho inteiro', async () => {
    const { getTableLayout, saveTableLayout, render } = setup({ getTableLayout: () => Promise.resolve({ labels: { status: 'Situação' } }) })
    const { result } = render()
    await waitFor(() => expect(getTableLayout).toHaveBeenCalled())
    for (let width = 200; width <= 300; width += 10) act(() => result.current.table.setColumnSizing({ title: width }))
    act(() => result.current.table.setColumnVisibility({ tags: true }))
    expect(saveTableLayout).not.toHaveBeenCalled()
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(1))
    // o que o servidor tinha (os nomes) continua; as partes mudadas vão por cima
    expect(saveTableLayout).toHaveBeenCalledWith('task-list', { labels: { status: 'Situação' }, widths: { title: 300 }, columns: { tags: true } }, undefined)
    act(() => result.current.labels.save({ status: 'Fase' }))
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(2))
    expect(saveTableLayout).toHaveBeenLastCalledWith('task-list', { labels: { status: 'Fase' }, widths: { title: 300 }, columns: { tags: true } }, undefined)
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(saveTableLayout).toHaveBeenCalledTimes(2)
  })

  it('o que a pessoa mudou antes da resposta do servidor não é pisado (e sobe junto com o resto do servidor)', async () => {
    let answer: (layout: TableLayout | null) => void = () => {}
    const { saveTableLayout, render } = setup({ getTableLayout: () => new Promise((resolve) => (answer = resolve)) })
    const { result } = render()
    act(() => result.current.table.setColumnSizing({ title: 250 }))
    await act(async () => answer({ widths: { title: 420 }, columns: { area: false } }))
    expect(result.current.table.state.columnSizing).toEqual({ title: 250 })
    expect(result.current.table.state.columnVisibility).toEqual({ tags: false, area: false })
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledWith('task-list', { widths: { title: 250 }, columns: { area: false } }, undefined))
  })

  it('um envio espera o anterior terminar: o segundo leva o que o primeiro gravou', async () => {
    let finish: () => void = () => {}
    const save = vi.fn<PreferenceRepository['saveTableLayout']>()
    save.mockImplementationOnce((_id, layout) => new Promise((resolve) => (finish = () => resolve(layout))))
    save.mockImplementation((_id, layout) => Promise.resolve(layout))
    const { getTableLayout, saveTableLayout, render } = setup({ saveTableLayout: save })
    const { result } = render()
    await waitFor(() => expect(getTableLayout).toHaveBeenCalled())
    act(() => result.current.table.setColumnSizing({ title: 250 }))
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(1))
    act(() => result.current.labels.save({ status: 'Fase' }))
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(saveTableLayout).toHaveBeenCalledTimes(1)
    await act(async () => finish())
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(2))
    expect(saveTableLayout).toHaveBeenLastCalledWith('task-list', { widths: { title: 250 }, labels: { status: 'Fase' } }, undefined)
  })

  it('Lista de tarefas: o estado (task-list) e os nomes (tasks) ficam cada um no desenho do seu id', async () => {
    window.localStorage.setItem('kamban.table.task-list', JSON.stringify({ owner: 'u1', columnWidths: { title: 300 } }))
    window.localStorage.setItem('kamban.table.tasks.labels', JSON.stringify({ owner: 'u1', labels: { status: 'Fase' } }))
    const { saveTableLayout, render } = setup()
    render('task-list', 'tasks')
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(2))
    expect(saveTableLayout).toHaveBeenCalledWith('task-list', { widths: { title: 300 } }, undefined)
    expect(saveTableLayout).toHaveBeenCalledWith('tasks', { labels: { status: 'Fase' } }, undefined)
  })

  it('erro de rede não quebra a tabela: fica o do navegador e a próxima mudança tenta de novo, com tudo que faltou', async () => {
    const save = vi.fn<PreferenceRepository['saveTableLayout']>(() => Promise.reject(new Error('rede')))
    const { getTableLayout, saveTableLayout, render } = setup({ getTableLayout: () => Promise.reject(new Error('rede')), saveTableLayout: save })
    const { result } = render()
    await waitFor(() => expect(getTableLayout).toHaveBeenCalledTimes(1))
    act(() => result.current.table.setColumnSizing({ title: 250 }))
    // sem a resposta do servidor não dá para juntar: tenta lê-lo de novo e, sem rede, espera a próxima mudança
    await waitFor(() => expect(getTableLayout).toHaveBeenCalledTimes(2))
    expect(saveTableLayout).not.toHaveBeenCalled()
    expect(result.current.table.state.columnSizing).toEqual({ title: 250 })

    getTableLayout.mockResolvedValue(null)
    act(() => result.current.table.setColumnVisibility({ tags: true }))
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(1))
    expect(saveTableLayout).toHaveBeenCalledWith('task-list', { widths: { title: 250 }, columns: { tags: true } }, undefined)
    // a gravação falhou: a próxima mudança leva as duas partes de novo
    saveTableLayout.mockImplementation((_id, layout) => Promise.resolve(layout))
    act(() => result.current.labels.save({ status: 'Fase' }))
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledTimes(2))
    expect(saveTableLayout).toHaveBeenLastCalledWith('task-list', { widths: { title: 250 }, columns: { tags: true }, labels: { status: 'Fase' } }, undefined)
  })

  it('ao fechar ou ocultar a página, o que falta sobe na hora (keepalive)', async () => {
    const { getTableLayout, saveTableLayout, render } = setup()
    const { result } = render()
    await waitFor(() => expect(getTableLayout).toHaveBeenCalled())
    act(() => result.current.table.setColumnSizing({ title: 250 }))
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    await waitFor(() => expect(saveTableLayout).toHaveBeenCalledWith('task-list', { widths: { title: 250 } }, { keepalive: true }))
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(saveTableLayout).toHaveBeenCalledTimes(1)
  })

  it('outra pessoa entrou antes do envio: o desenho de quem saiu não vai para a conta dela', async () => {
    const { getTableLayout, saveTableLayout, queryClient, render } = setup()
    const { result } = render()
    await waitFor(() => expect(getTableLayout).toHaveBeenCalled())
    act(() => result.current.table.setColumnSizing({ title: 250 }))
    switchUser(queryClient, 'u2')
    await wait(TABLE_LAYOUT_SAVE_DELAY_MS + 100)
    expect(saveTableLayout).not.toHaveBeenCalled()
  })
})

function switchUser(queryClient: QueryClient, id: string) {
  const current = makeCurrentUser([])
  queryClient.setQueryData(SESSION_QUERY_KEY, { ...current, user: { ...current.user, id } })
}
