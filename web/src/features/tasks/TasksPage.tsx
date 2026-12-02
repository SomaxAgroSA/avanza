import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { readJson, writeJson } from '@/core/storage/safe-storage'
import { initialTaskScope, isTaskScope, scopeCountFilters, type TaskScope } from '@/domain/tasks'
import { AppSegmentedControl } from '@/presentation/components'
import { useDocumentTitle } from '@/presentation/common/use-document-title'
import { useCan, useSession } from '@/features/auth/session'
import { useTasksList } from './queries'
import { TasksHeader } from './TasksHeader'
import { TasksTable } from './TasksTable'
import { useTaskViews } from './use-task-views'

/** Só o total: a contagem pede uma linha (o número vem em `meta.total`). */
const countQuery = (scope: TaskScope) => ({ page: 1, perPage: 1, sort: null, search: '', filters: scopeCountFilters(scope, 'all') })

/** Última escolha de escopo da pessoa (neste navegador). */
const scopeKey = (userId: string) => `avanza.taskList.scope.${userId}`

/** Nome de cada alcance da Lista. */
const SCOPE_LABEL: Record<TaskScope, string> = { mine: 'taskList.mine', finished: 'taskList.finished', all: 'taskList.all' }

/**
 * Escopo da Lista (ajuste 20/11): a última escolha da pessoa ou, sem ela, "Ver todas" para quem vê todos os
 * projetos (`projects.view_all`) e "Minhas tarefas" para os demais — sempre um dos que o perfil mostra (`visible`,
 * §48/§56). `?scope=all` (Ctrl K → Buscar tarefa) vale só para aquela entrada.
 */
function useTaskListScope(fromUrl: TaskScope | null, visible: readonly TaskScope[]): [TaskScope, (scope: TaskScope) => void] {
  const userId = useSession().current?.user.id
  const seesAll = useCan('projects.view_all')
  const stored = useMemo(() => (userId ? readJson<unknown>(scopeKey(userId), null) : null), [userId])
  const [chosen, setChosen] = useState<TaskScope | null>(fromUrl)
  // Ctrl K com a Lista já aberta: o endereço novo também vale (ajuste durante a renderização, sem efeito)
  const [seenUrl, setSeenUrl] = useState(fromUrl)
  if (fromUrl !== seenUrl) {
    setSeenUrl(fromUrl)
    if (fromUrl) setChosen(fromUrl)
  }
  const choose = useCallback(
    (next: TaskScope) => {
      setChosen(next)
      if (userId) writeJson(scopeKey(userId), next)
    },
    [userId],
  )
  // a escolha desta entrada (botão ou endereço) se o perfil a mostra; senão a guardada; senão o padrão visível
  return [initialTaskScope(chosen && visible.includes(chosen) ? chosen : stored, seesAll, visible), choose]
}

/**
 * Lista de tarefas do menu (§44; `tasks.list`): "Minhas tarefas" (com as demandas internas que a pessoa pediu
 * ou recebeu, §45), "Finalizadas" (§56: as que ela concluiu, passou ou pediu/recebeu no fluxo) ou "Ver todas" —
 * cada escopo com o seu número —, na mesma linha das visões; embaixo, a busca e os filtros. A Lista mostra sempre
 * as tarefas com e sem projeto (ajuste 25/11: saiu o "Todas · Com projeto · Sem projeto"; para ver só as demandas
 * internas, o filtro Projeto). Sem textos de ajuda: só as abertas, a menos que o Status diga outra coisa (o Status
 * parado mostra "Abertas"); em Finalizadas, só as concluídas, a última primeiro.
 */
export function TasksPage() {
  const { t } = useTranslation()
  // vindo da command palette: /tasks?search=… já busca; ?scope=all busca em todas
  const [params, setParams] = useSearchParams()
  const search = params.get('search')
  const urlScope = params.get('scope')
  // "O que aparece" do perfil (§48): os alcances que ele mostra (com um só, sem botões); sem a Lista, a Caixa de entrada
  const { views, inbox } = useTaskViews()
  const visible = views.tasksScopes
  const [scope, setScope] = useTaskListScope(isTaskScope(urlScope) ? urlScope : null, visible)
  const only = views.tasksList === '' || views.tasksList === 'hidden' ? null : views.tasksList
  const totals: Record<TaskScope, number | undefined> = {
    mine: useTasksList(countQuery('mine'), undefined, visible.includes('mine')).data?.total,
    finished: useTasksList(countQuery('finished'), undefined, visible.includes('finished')).data?.total,
    all: useTasksList(countQuery('all'), undefined, visible.includes('all')).data?.total,
  }
  useEffect(() => {
    if (!urlScope) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('scope')
        return next
      },
      { replace: true },
    )
  }, [urlScope, setParams])
  useDocumentTitle(t('tasks.title'))
  if (views.tasksList === 'hidden') {
    // "＋ Tarefa" pela paleta (/tasks?new=1) continua abrindo o formulário, agora na Caixa de entrada
    const extra = params.has('new') ? `${inbox.includes('?') ? '&' : '?'}new=1` : ''
    return <Navigate to={inbox + extra} replace />
  }

  const label = (text: string, total: number | undefined) => (
    <>
      {text}
      {/* numa linha apertada (< 960px) os números somem */}
      {total !== undefined && <span className="rounded-full bg-surface-2 px-1.5 text-xs font-semibold tabular-nums text-muted @max-[960px]:hidden">{total}</span>}
    </>
  )

  return (
    <>
      <TasksHeader>
        {only ? (
          // um alcance só (§48): sem botões, o nome com o número
          <h2 className="inline-flex shrink-0 items-baseline gap-1.5 px-1 text-sm font-bold text-fg" data-testid="task-scope-title">
            {label(t(SCOPE_LABEL[only]), totals[only])}
          </h2>
        ) : (
          <AppSegmentedControl<TaskScope>
            className="shrink-0"
            label={t('taskList.scopeLabel')}
            value={scope}
            onValueChange={setScope}
            options={visible.map((value) => ({ value, label: label(t(SCOPE_LABEL[value]), totals[value]) }))}
          />
        )}
      </TasksHeader>
      <TasksTable
        tableId="task-list"
        scope={scope}
        kind="all"
        search={search}
        onSearchApplied={() =>
          setParams(
            (prev) => {
              const next = new URLSearchParams(prev)
              next.delete('search')
              return next
            },
            { replace: true },
          )
        }
      />
    </>
  )
}
