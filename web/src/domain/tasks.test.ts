import { describe, expect, it } from 'vitest'
import {
  localDay, OPEN_TASK_CATEGORIES, TASK_SCOPE_SORT, isOverdue, mentionQueryAt, mentionsToDisplay, mentionsToStorage, parseHours, pinChoices, pinRoom, pinStateOf, scopeCountFilters, scopedTaskFilters, taskListFilters,
  COMPLETED_PERIODS, TASK_SCOPES, completedRange, initialTaskScope, scopeBarFilters } from './tasks'

describe('domain/tasks — menções', () => {
  const carla = { id: 'u7', name: 'Carla Mendes' }
  const ana = { id: 'u1', name: 'Ana' }
  const anaPaula = { id: 'u2', name: 'Ana Paula' }

  it('converte entre o texto exibido e o salvo', () => {
    const stored = mentionsToStorage('Oi @Carla Mendes, tudo bem?', [carla])
    expect(stored).toBe('Oi @[Carla Mendes](u7), tudo bem?')
    expect(mentionsToDisplay(stored)).toEqual({ text: 'Oi @Carla Mendes, tudo bem?', people: [carla] })
  })

  it('nome maior tem prioridade e nome apagado deixa de ser menção', () => {
    expect(mentionsToStorage('@Ana Paula e @Ana', [ana, anaPaula])).toBe('@[Ana Paula](u2) e @[Ana](u1)')
    expect(mentionsToStorage('@Anastácia', [ana])).toBe('@Anastácia')
    expect(mentionsToStorage('sem menção', [carla])).toBe('sem menção')
  })

  it('detecta a consulta após @ até o cursor', () => {
    expect(mentionQueryAt('Oi @car', 7)).toEqual({ start: 3, query: 'car' })
    expect(mentionQueryAt('@', 1)).toEqual({ start: 0, query: '' })
    expect(mentionQueryAt('email a@b', 9)).toBeNull()
    expect(mentionQueryAt('Oi @ ', 5)).toBeNull()
    expect(mentionQueryAt('Oi @Carla\nok', 12)).toBeNull()
  })
})

describe('domain/tasks — utilitários', () => {
  it('horas digitadas', () => {
    expect(parseHours('')).toBeNull()
    expect(parseHours('1,5')).toBe(1.5)
    expect(parseHours('abc')).toBeNaN()
  })

  it('prazo vencido só para tarefa aberta', () => {
    const today = new Date(2026, 8, 28)
    const due = new Date(Date.UTC(2026, 8, 27))
    const open = { dueDate: due, status: { id: 's', key: 'S', name: 'S', color: 'gray' as const, category: 'todo' as const } }
    expect(isOverdue(open, today)).toBe(true)
    expect(isOverdue({ ...open, status: { ...open.status, category: 'done' as const } }, today)).toBe(false)
  })
})

describe('domain/tasks — filtros da lista (ajuste 18/11)', () => {
  it('ficam só Status, Prioridade, Urgência e Responsável; os que saíram da barra são descartados', () => {
    expect(
      taskListFilters({ status: 's1', priority: 'p1', urgency: 'high', responsible: 'me', assignee: 'u9', area: 'a1', category: 'done,cancelled', type: 't1', project: 'p9', tags: 'g1', in_report: 'true', it_visible: 'false', other: '' }),
    ).toEqual({ status: 's1', priority: 'p1', urgency: 'high', responsible: 'me' })
    expect(taskListFilters({ status: '' })).toEqual({})
  })
})

describe('domain/tasks — Lista de tarefas do menu (§44)', () => {
  it('Minhas = atribuídas a quem olha e as demandas que pediu ou recebeu (§45); Todas = sem responsável fixo; a Área não é filtro da Lista', () => {
    expect(scopedTaskFilters({ priority: 'p1,p2', area: 'a1' }, 'mine')).toEqual({ priority: 'p1,p2', mine: 'true', category: OPEN_TASK_CATEGORIES })
    expect(scopedTaskFilters({ priority: 'p1,p2', area: 'a1' }, 'all')).toEqual({ priority: 'p1,p2', category: OPEN_TASK_CATEGORIES })
  })

  it('filtros da Lista (ajuste 24/11): Responsável e Atribuída a (várias pessoas), Projeto e Prazo em grupos', () => {
    const filters = { responsible: 'u2,none', assignee: 'u9', project: 'p1', due_date: 'overdue,today', type: 't1' }
    expect(scopedTaskFilters(filters, 'all')).toEqual({ responsible: 'u2,none', assignee: 'u9', project: 'p1', due_date: 'overdue,today', category: OPEN_TASK_CATEGORIES })
    expect(localDay(new Date(2026, 10, 4, 23, 30))).toBe('2026-11-04')
  })

  it('Com projeto · Sem projeto (§45): kind só quando escolhido', () => {
    expect(scopedTaskFilters({}, 'all', 'demand')).toEqual({ kind: 'demand', category: OPEN_TASK_CATEGORIES })
    expect(scopedTaskFilters({}, 'mine', 'project')).toEqual({ mine: 'true', kind: 'project', category: OPEN_TASK_CATEGORIES })
    expect(scopedTaskFilters({}, 'all', 'all')).toEqual({ category: OPEN_TASK_CATEGORIES })
    // Projeto "Demanda interna" (25/11): as sem projeto
    expect(scopedTaskFilters({ project: 'internal' }, 'all')).toEqual({ kind: 'demand', category: OPEN_TASK_CATEGORIES })
    expect(scopeCountFilters('mine', 'demand')).toEqual({ mine: 'true', kind: 'demand', category: OPEN_TASK_CATEGORIES })
  })

  it('só as abertas, a menos que o Status diga outra coisa (aí vale o status escolhido, aberto ou encerrado)', () => {
    expect(OPEN_TASK_CATEGORIES).toBe('backlog,todo,in_progress')
    expect(scopedTaskFilters({ status: 's-done', urgency: 'high,none' }, 'all')).toEqual({ status: 's-done', urgency: 'high,none' })
    expect(scopedTaskFilters({ status: '' }, 'all')).toEqual({ category: OPEN_TASK_CATEGORIES })
  })

  it('contagens: abertas em cada escopo, sem os filtros da barra', () => {
    expect(scopeCountFilters('mine')).toEqual({ mine: 'true', category: OPEN_TASK_CATEGORIES })
    expect(scopeCountFilters('all')).toEqual({ category: OPEN_TASK_CATEGORIES })
  })

  it('ordem inicial: Minhas pelo prazo (sem prazo no fim); Todas pelas movidas mais recentes', () => {
    expect(TASK_SCOPE_SORT.mine).toEqual({ id: 'due_date', direction: 'asc' })
    expect(TASK_SCOPE_SORT.all).toEqual({ id: 'updated_at', direction: 'desc' })
  })
})

describe('domain/tasks — Finalizadas da Lista (§56)', () => {
  it('três alcances, na ordem da tela: Minhas tarefas, Finalizadas e Ver todas', () => {
    expect(TASK_SCOPES).toEqual(['mine', 'finished', 'all'])
  })

  it('o servidor decide quais são as finalizadas por quem olha (finished_mine); sem "só abertas" e sem Status nem Prazo', () => {
    expect(scopedTaskFilters({}, 'finished')).toEqual({ finished_mine: 'true' })
    // um Status ou um Prazo guardados de outra vista não filtram escondidos; os demais filtros da barra continuam
    const filters = { status: 's-done', due_date: 'overdue', priority: 'p1', urgency: 'high', company: 'c1', responsible: 'u2', assignee: 'u9', project: 'p1', area: 'a1' }
    expect(scopedTaskFilters(filters, 'finished')).toEqual({ finished_mine: 'true', priority: 'p1', urgency: 'high', company: 'c1', responsible: 'u2', assignee: 'u9', project: 'p1' })
    expect(scopedTaskFilters({ project: 'internal' }, 'finished')).toEqual({ finished_mine: 'true', kind: 'demand' })
    // e o período da finalização não vale nas outras vistas
    expect(scopedTaskFilters({ completed_at: 'this_month' }, 'mine')).toEqual({ mine: 'true', category: OPEN_TASK_CATEGORIES })
  })

  it('o filtro Finalizada: o período vira completed_from (inclusive) e completed_to (exclusive) no calendário de quem olha', () => {
    const now = new Date(2026, 11, 2, 15, 30)
    const iso = (year: number, month: number, day: number) => new Date(year, month, day).toISOString()
    expect(COMPLETED_PERIODS).toEqual(['this_month', 'last_month', 'last_90_days', 'this_year'])
    expect(completedRange('this_month', now)).toEqual({ from: iso(2026, 11, 1), to: iso(2027, 0, 1) })
    expect(completedRange('last_month', now)).toEqual({ from: iso(2026, 10, 1), to: iso(2026, 11, 1) })
    // os últimos 90 dias contam hoje: de 89 dias atrás, à meia-noite, até amanhã à meia-noite
    expect(completedRange('last_90_days', now)).toEqual({ from: iso(2026, 8, 4), to: iso(2026, 11, 3) })
    expect(completedRange('this_year', now)).toEqual({ from: iso(2026, 0, 1), to: iso(2027, 0, 1) })
    // janeiro: o mês passado é dezembro do ano anterior
    expect(completedRange('last_month', new Date(2027, 0, 10))).toEqual({ from: iso(2026, 11, 1), to: iso(2027, 0, 1) })
    // qualquer data (sem filtro) ou um valor desconhecido: sem intervalo
    expect(completedRange(undefined, now)).toBeNull()
    expect(completedRange('ontem', now)).toBeNull()
    expect(scopedTaskFilters({ completed_at: 'last_month', priority: 'p1' }, 'finished', 'all', now)).toEqual({
      finished_mine: 'true',
      priority: 'p1',
      completed_from: iso(2026, 10, 1),
      completed_to: iso(2026, 11, 1),
    })
    expect(scopedTaskFilters({ completed_at: 'ontem' }, 'finished', 'all', now)).toEqual({ finished_mine: 'true' })
  })

  it('filtros da barra por vista: Finalizadas troca Status e Prazo pelo período da finalização', () => {
    const saved = { status: 's1', due_date: 'today', completed_at: 'this_year', priority: 'p1', area: 'a1' }
    expect(scopeBarFilters(saved, 'mine')).toEqual({ status: 's1', due_date: 'today', priority: 'p1' })
    expect(scopeBarFilters(saved, 'all')).toEqual({ status: 's1', due_date: 'today', priority: 'p1' })
    expect(scopeBarFilters(saved, 'finished')).toEqual({ completed_at: 'this_year', priority: 'p1' })
  })

  it('contagem: todas as finalizadas por quem olha, sem os filtros da barra; ordem: a última finalizada primeiro', () => {
    expect(scopeCountFilters('finished')).toEqual({ finished_mine: 'true' })
    expect(TASK_SCOPE_SORT.finished).toEqual({ id: 'completed_at', direction: 'desc' })
  })

  it('escopo com que a Lista abre: o guardado, se o perfil o mostra; senão Ver todas (quem vê tudo) ou Minhas; senão o primeiro visível', () => {
    expect(initialTaskScope('finished', false)).toBe('finished')
    expect(initialTaskScope('finished', true, ['mine', 'all'])).toBe('all')
    expect(initialTaskScope('finished', false, ['mine', 'all'])).toBe('mine')
    expect(initialTaskScope(null, true)).toBe('all')
    expect(initialTaskScope('outro', false)).toBe('mine')
    expect(initialTaskScope('all', true, ['mine', 'finished'])).toBe('mine')
    expect(initialTaskScope(null, true, ['finished'])).toBe('finished')
  })
})

describe('domain/tasks — fixar para mim e para todos (§50/§55)', () => {
  it('o 📌 oferece o que o perfil mostra; "para todos" só para quem edita', () => {
    expect(pinChoices({ showsMine: true, showsAll: true, canEdit: true })).toEqual({ mine: true, all: true, mode: 'menu' })
    expect(pinChoices({ showsMine: true, showsAll: false, canEdit: true })).toEqual({ mine: true, all: false, mode: 'mine' })
    expect(pinChoices({ showsMine: false, showsAll: true, canEdit: true })).toEqual({ mine: false, all: true, mode: 'all' })
    // quem não edita: só "para mim" (um clique) ou, sem ela no perfil, só a informação da fixação para todos
    expect(pinChoices({ showsMine: true, showsAll: true, canEdit: false })).toEqual({ mine: true, all: false, mode: 'mine' })
    expect(pinChoices({ showsMine: false, showsAll: true, canEdit: false })).toEqual({ mine: false, all: false, mode: 'info' })
    expect(pinChoices({ showsMine: false, showsAll: false, canEdit: true })).toEqual({ mine: false, all: false, mode: 'none' })
  })

  it('a fixação para mim manda na cor (azul); sem contagens, deixa tentar', () => {
    const at = new Date()
    expect(pinStateOf({ pinned: { by: null, at }, pinnedMine: { at } })).toBe('both')
    expect(pinStateOf({ pinned: null, pinnedMine: { at } })).toBe('mine')
    expect(pinStateOf({ pinned: { by: null, at } })).toBe('all')
    expect(pinStateOf({})).toBe('none')
    expect(pinRoom(undefined)).toEqual({ mine: true, all: true })
    expect(pinRoom({ all: 10, maxAll: 10, mine: 9, maxMine: 10 })).toEqual({ mine: true, all: false })
    expect(pinRoom({ all: 3, maxAll: 10, mine: 10, maxMine: 10 })).toEqual({ mine: false, all: true })
  })
})
