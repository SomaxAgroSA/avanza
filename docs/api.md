# API REST `/api/v1`

Especificação OpenAPI 3.1 servida em **`GET /api/v1/openapi.json`** (fonte: `backend/src/http/openapi.js`).

## Convenções

- **Autenticação:** cookie `kb_session` (HttpOnly), obtido em `POST /auth/login`. Não há token no corpo das respostas.
- **CSRF:** `POST`, `PUT`, `PATCH` e `DELETE` exigem o header `X-Requested-With: kamban` (senão `403 CSRF_CHECK_FAILED`).
- **Correlation ID:** envie `X-Correlation-Id` (8–64 caracteres `[A-Za-z0-9-]`) ou o servidor gera um. Volta no header e em `meta.correlationId`.
- **JSON em snake_case**, datas ISO 8601 (UTC). Corpo JSON limitado a 1 MB.
- **Cache:** respostas com `Cache-Control: no-store`.
- **Cores:** todo campo `color` (e a `cover` do projeto) aceita a paleta do lugar ou uma cor livre `#rrggbb`, devolvida em minúsculas (`domain/color.js`); outro formato → `invalid_option`.

### Envelope
```json
{ "data": {}, "meta": { "correlationId": "..." }, "error": null }
```
```json
{ "data": null, "meta": { "correlationId": "..." }, "error": { "code": "USER_NOT_FOUND", "message": "User not found", "details": {} } }
```
**Tarefas — início planejado:** `start_date` (AAAA-MM-DD; `null` limpa) ao lado de `due_date`; início depois do prazo → `VALIDATION_ERROR` `start_date = after_due_date` (considera a data já salva quando só uma é enviada).

**Idioma:** o app envia `Accept-Language` (pt-BR, en ou es — o idioma da tela). Cadastros traduzidos (hoje: tipos de tarefa) saem nele; sem tradução ou idioma não suportado, sai o original (pt-BR). Os tipos também trazem `translations` com todas as versões (`pt-BR`, `en`, `es`; `""` = sem tradução) para edição; criar/editar aceita `translations: { en: { name, description }, es: {…} }` (substitui as anteriores; idioma fora de en/es → `VALIDATION_ERROR` `translations = invalid_locale`).

`VALIDATION_ERROR` traz `details.fields` = `{ campo: código }` (nas tarefas, campos personalizados vêm como `custom_values.<nome>`, e `details.status` = `{ id, name }` indica o status considerado — criar/editar/mover exige os campos obrigatórios do status em que a tarefa vai ficar) (códigos: `required`, `invalid_email`, `too_short`, `too_long`, `weak_password`, `invalid_format`, `invalid_option`, `invalid_type`, `too_many`, `invalid_date`, `incorrect`, `same_as_current`).

### Paginação, ordenação, filtros e busca
`?page=1&perPage=20` (máx. 100) · `?sort=name,-created_at` (só campos permitidos) · filtros por parâmetro (`status`, `role_id`) · `?search=`.
```json
"meta": { "page": 1, "perPage": 20, "total": 35, "totalPages": 2, "correlationId": "..." }
```

### Códigos de erro
| HTTP | Códigos |
|---|---|
| 400 | `VALIDATION_ERROR`, `BAD_REQUEST`, `USE_CHANGE_PASSWORD` |
| 401 | `UNAUTHENTICATED`, `SESSION_EXPIRED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED`, `CSRF_CHECK_FAILED`, `PRIVILEGE_ESCALATION`, `CANNOT_EDIT_OWN_ROLE`, `CANNOT_DISABLE_SELF`, `ROLE_IMMUTABLE`, `FIELD_OPTIONS_LOCKED` |
| 404 | `ROUTE_NOT_FOUND`, `USER_NOT_FOUND`, `ROLE_NOT_FOUND`, `SESSION_NOT_FOUND`, `PROJECT_NOT_FOUND`, `MEMBER_NOT_FOUND`, `FIELD_NOT_FOUND`, `TASK_TYPE_NOT_FOUND`, `STATUS_NOT_FOUND`, `PRIORITY_NOT_FOUND`, `AREA_NOT_FOUND`, `TASK_NOT_FOUND`, `COMMENT_NOT_FOUND`, `TAG_NOT_FOUND`, `ATTACHMENT_NOT_FOUND`, `PROJECT_FILE_NOT_FOUND`, `NOTIFICATION_NOT_FOUND`, `SPRINT_NOT_FOUND`, `RELATION_NOT_FOUND`, `MILESTONE_NOT_FOUND`, `CHARTER_ITEM_NOT_FOUND`, `GROUP_NOT_FOUND`, `DOC_SPACE_NOT_FOUND`, `DOC_PAGE_NOT_FOUND`, `DOC_VERSION_NOT_FOUND`, `DOC_FILE_NOT_FOUND`, `DOC_MODULE_NOT_FOUND` |
| 409 | `TRANSITION_NOT_ALLOWED`, `RELATION_EXISTS`, `RELATION_CYCLE`, `NOT_IN_BACKLOG`, `EMAIL_ALREADY_IN_USE`, `ROLE_CODE_IN_USE`, `ROLE_IN_USE`, `PROJECT_KEY_IN_USE`, `PROJECT_ARCHIVED`, `PROJECT_NOT_ARCHIVED`, `MEMBER_ALREADY_EXISTS`, `CANNOT_REMOVE_OWNER`, `OWNER_ROLE_LOCKED`, `FIELD_NAME_IN_USE`, `FIELD_IN_USE`, `TASK_TYPE_KEY_IN_USE`, `TASK_TYPE_IN_USE`, `STATUS_KEY_IN_USE`, `STATUS_IN_USE`, `STATUS_IS_DEFAULT`, `PRIORITY_KEY_IN_USE`, `PRIORITY_IN_USE`, `PRIORITY_IS_DEFAULT`, `AREA_KEY_IN_USE`, `AREA_IN_USE`, `TAG_NAME_IN_USE`, `DOC_SPACE_KEY_IN_USE`, `DOC_PAGE_CYCLE`, `DOC_PAGE_TOO_DEEP`, `DOC_PAGE_IS_HOME`, `DOC_MODULE_NAME_IN_USE` |
| 429 | `RATE_LIMITED`, `ACCOUNT_LOCKED` (bloqueio progressivo de login; `details.retry_after_seconds`) |
| 500 | `INTERNAL_ERROR` (sem detalhes internos; use o correlation id nos logs) |

## Endpoints — Fase 1

| Método | Rota | Permissão | Descrição |
|---|---|---|---|
| GET | `/health` | pública | status, versão, checagem do banco (503 se degradado) |
| GET | `/openapi.json` | pública | especificação |
| POST | `/auth/login` | pública | `{ email, password, remember }` → define cookie; retorna `{ user, session }` |
| POST | `/auth/logout` | autenticado | revoga a sessão atual e limpa o cookie |
| GET | `/auth/me` | autenticado | `{ user, role, permissions, session, platform }` — `platform.panorama_enabled` (§26.2): o Panorama está ligado para a plataforma (o web esconde menu, paleta e página inicial quando `false`) |
| GET | `/auth/sessions` | autenticado | sessões ativas do próprio usuário |
| DELETE | `/auth/sessions/{id}` | autenticado | revoga sessão própria (de outro usuário → 404) |
| POST | `/auth/sessions/revoke-others` | autenticado | encerra todas as outras sessões do usuário (mantém a atual) |
| POST | `/auth/password` | autenticado | `{ current_password, new_password }` — troca a própria senha e encerra as outras sessões |
| GET | `/permissions` | `permissions.manage` | catálogo |
| GET | `/roles` | `permissions.manage` ou `users.view/create/edit` | perfis com `permissions` e `user_count` |
| POST | `/roles` | `permissions.manage` | cria perfil personalizado (aceita `hidden_screens` e `screen_starts`; sem eles, tudo visível) |
| GET | `/roles/{id}` | idem listagem | detalhe (todo perfil traz `hidden_screens` e `screen_starts`; quem tem o perfil os lê em `GET /auth/me` → `role`) |
| PATCH | `/roles/{id}` | `permissions.manage` | nome, descrição e o **"O que aparece"** (§48): `hidden_screens` = partes escondidas, chaves `<grupo>.<item>` do catálogo (`domain/screens.js`, ex.: `projects.lists.finished`, `tasks.views.timeline`, `projects.blocks.team`, `settings.menu.icons`); `[]` = tudo visível; chave desconhecida = `invalid_option`, grupo todo escondido = `required`. `screen_starts` = "Abre em" `{ grupo: item }` para `projects.lists`, `projects.ongoing_views`, `tasks.screens`, `tasks.boxes` e `tasks.views` (item escondido ou de outro grupo = `invalid_option`); esconder o item de entrada tira a entrada. Omitir não muda; SUPER_ADMIN imutável. Só a tela: as rotas continuam validando as permissões. Os antigos `ongoing_view`, `tasks_*` e `projects_lists` saíram (convertidos pela migration 0038) |
| PUT | `/roles/{id}/permissions` | `permissions.manage` | substitui as permissões (`{ permissions: [...] }`) |
| DELETE | `/roles/{id}` | `permissions.manage` | só perfis personalizados sem usuários |
| GET | `/users` | `users.view` | lista paginada; `search`, `status`, `role_id`, `sort` (`name`, `email`, `status`, `created_at`, `last_login_at`) |
| POST | `/users` | `users.create` | `{ name, email, password, role_id, locale? }` |
| GET | `/users/{id}` | `users.view` (ou o próprio) | detalhe |
| PATCH | `/users/{id}` | `users.edit` (ou o próprio: `name`, `locale`, `theme`) | atualização parcial |
| PATCH | `/users/{id}/status` | `users.disable` | `{ status: "active" \| "disabled" }` — desativar revoga as sessões |
| POST | `/users/{id}/password` | `users.edit` | `{ password }` — redefine a senha de **outro** usuário (própria conta → `USE_CHANGE_PASSWORD`) e encerra as sessões dele |
| GET | `/users/{id}/history` | `users.view` ou `audit.view` | histórico de auditoria do usuário, paginado |
| GET | `/users/{id}/avatar` | autenticado | a foto (`avatar_url` do usuário, com `?v=` que muda a cada troca; cache de 1 dia; nosniff + CSP sandbox); sem foto → 404 |
| POST | `/users/{id}/avatar` | `users.edit` (ou o próprio) | multipart `file`: PNG, JPG ou WebP até 2 MB, tipo pelo conteúdo; substitui a anterior → usuário. Histórico `user.avatar_updated` |
| DELETE | `/users/{id}/avatar` | `users.edit` (ou o próprio) | remove a foto (volta às iniciais) → usuário. Histórico `user.avatar_removed` |
| GET | `/audit-logs` | `audit.view` | auditoria paginada (mais recentes primeiro); filtros `entity_type`, `entity_id`, `user_id`, `action`, `from`, `to` (ISO 8601) |

## Endpoints — Fase 2 (Projetos)

| Método | Rota | Regra de acesso | Descrição |
|---|---|---|---|
| GET | `/projects` | `projects.view` | `view=all\|mine\|ongoing\|finished\|archived` (`ongoing` = planejamento, em curso ou pausado; `finished` = concluído ou cancelado; ambos só abertos), `search`, `status`, `priority`, `urgency` (`high`, `medium`, `low`, `none` = sem urgência) — os três aceitam vários valores separados por vírgula (`priority=high,critical`; §37) —, `facets=true` (devolve `meta.facets: { status, priority, urgency }` com a quantidade de projetos por valor, contando a visão, a busca e os demais filtros, menos o do próprio grupo; valor sem projeto não aparece), `area_id` (área ou `none` = sem área), `parent_id` (subprojetos de um pai, ou `none` = só projetos sem pai — §34), `owner_id`, `sort` (`name`, `key`, `created_at`, `due_date`), paginado. Sem `projects.view_all`, só projetos em que é membro (inclusive como Responsável TI, `my_role: "it"`) |
| POST | `/projects` | `projects.create` | `{ name, key, description?, icon?, cover?, status?, priority?, urgency?, area_id?, parent_id?, start_date?, due_date? }` — criador vira dono e gestor. `parent_id`: projeto pai (§34: um só nível; pai que a pessoa edita — senão `invalid_option`; erros `self`, `parent_is_child`, `has_children`, `parent_`view=all|mine|ongoing|finished|archived` (`ongoing` = planejamento, em curso ou pausado; `finished` = concluído ou cancelado; ambos só abertos)); todo projeto sai com `parent` (`{ id, key, name, icon, cover }` ou `null`) e `child_count`. `urgency`: semáforo `high`/`medium`/`low` (§31; `null` ou ausente = sem urgência); o projeto sai com `urgency` (padrão `null`). `area_id`: área responsável **ativa** de `/areas` (§32; senão `invalid_option`); o projeto sai com `area` (`{ id, key, name, color }` ou `null`) |
| GET | `/project-task-counts` | `projects.view` (+ `tasks.view`, senão lista vazia) | **Painel Direção e gerência (§41):** `{ projects[{ project_id, done, open }] }` — de cada projeto não arquivado que quem consulta vê por inteiro, as tarefas executadas (`done`) e as que faltam (`open`: as demais, sem as canceladas); projeto sem tarefas não aparece |
| GET | `/dependencies` | `projects.view` (+ `tasks.view`, senão vazio) | **Dependências por área (§42):** `{ generated_at, today, people[UserSummary], areas[{ key, name, deliveries }], totals{ deliveries, blocked, pending, none_due, overdue, projects }, projects[{ project{ id, key, name, due_date }, counts, deliveries[], blocked[], pending[] }] }` — só projetos não arquivados vistos por inteiro (sem o acesso limitado do Responsável TI). Entrega = tarefa aberta atribuída a alguém de uma área (Configurações → Dependências por área) ou ao Responsável TI do projeto (área TI): `{ id, code, title, project, due_date, area{ key, name }, assignee_id, since, waiting_days, days_left, risk (none_due \| overdue \| ok — só o prazo da tarefa), blocks, blocks_projects }`; `blocked` = tarefa aberta que "depende de"/é "bloqueada por" uma entrega aberta (pode ser de outro projeto): `{ …, waiting_on[{ …, area, relation_id }] }`; `pending` = só "relacionada" (nunca bloqueio): `{ …, related_to{ …, area }, relation_id, can_confirm }` (`can_confirm` = pode relacionar tarefas no projeto; o web não usa desde que o botão "Confirmar bloqueio" saiu, em 25/11/2026). Filtros: `project_ids` (vírgula, até 200), `tz_offset` (minutos). As **demandas internas** abertas que quem consulta enxerga (§45; todas com `projects.view_all`) entram como entregas num bloco com `project.kind = 'demands'` ("Demandas internas") |
| GET | `/ti-dependencies` | idem | **Compatibilidade:** a mesma resposta de `/dependencies`, só com as entregas da área TI (`areas` = [TI]). Os riscos `after_project_due`/`due_soon` não existem mais |
| GET | `/team-activity` | `projects.view` (+ `tasks.view`, senão lista vazia) | **Equipo ahora (§41):** `{ window_days: 7, generated_at, people[{ user, projects[{ project, state: working|active|idle, in_progress, recent, actions, open, stale, last_activity, acted_tasks[], tasks[] }] }] }` — por pessoa, os projetos em andamento (planejamento, em curso ou pausado; só os que quem consulta vê por inteiro) em que ela **agiu** nos últimos 7 dias ou tem tarefas abertas atribuídas. A atividade é medida pelas **ações da própria pessoa** (histórico da tarefa, quem fez = ela): `recent` = em quantas tarefas agiu; `actions` = quantas ações; `last_activity` = a última ação dela no projeto (mesmo antes da janela; `null` se nunca agiu); `state`: working = tarefa atribuída em andamento + agiu, active = agiu, idle = só tarefas abertas; `stale` = em andamento, mas sem ação dela na janela. `acted_tasks` (até 20, da ação mais recente para a mais antiga) = `{ id, code, title, status, updated_at, in_progress, actions, action{ type: status_changed\|step\|commented\|attached\|created\|edited, at, from?, to?, step?, excerpt?, count? } }` (`step` = assigned\|reassigned\|started\|passed\|concluded\|validated\|returned; `excerpt` = as primeiras 80 letras do comentário). `tasks` = as tarefas por trás dos números (até 20: em andamento e as em que agiu; sem nenhuma, as abertas; `moved` = agiu nela). As **demandas internas** que quem consulta enxerga (§45) entram num bloco com `project.kind = 'demands'` |
| GET | `/project-covers` | `projects.view` | **cor única** (regras §24): `{ used, suggested }` — cores dos outros projetos abertos (`exclude=<id>` tira o próprio projeto e seus subprojetos) e a próxima cor livre. No `POST`/`PATCH /projects`: sem `cover`, o projeto principal ganha a próxima livre; cor de outro projeto → `VALIDATION_ERROR` `cover: color_in_use`; o subprojeto usa sempre a cor e o ícone do pai (e acompanha quando o pai muda); ao deixar de ser subprojeto, ganha uma cor própria se a do pai ficaria repetida |
| — | `platform_url` | — | **enlace da plataforma** no `POST`/`PATCH /projects` (vazio limpa; `http(s)://…` até 500, senão `invalid_url`); o projeto sai com `platform_url` (padrão `""`). Lista (`GET /projects`): `sort` aceita também `status` (ordem do fluxo), `priority` e `urgency` (gravidade), `area` e `owner` (nome) e `members` (quantidade) |
| GET | `/projects/{id}` | ver o projeto (também o Responsável TI, §33) | inclui `owner`, `member_count`, `parent`, `child_count`, `my_role` (`owner`, `manager`, `member`, `viewer`, `it`) e `capabilities` (o que o usuário pode fazer; `sections` = seções que ele vê: `charter`, `history`, `members`, `report` — §35) |
| GET | `/projects/{id}/brief` | ver o projeto ou Responsável TI | **resumo do Responsável TI** (§33): `{ objective, tasks (atribuídas a quem pede ou marcadas para TI), items (funcionalidades/resultados da ficha sob a responsabilidade dele: id, kind, title, description, unit, target, due_date) }` |
| PATCH | `/projects/{id}` | gestor + `projects.edit` | parcial; `key` é imutável; datas, `urgency`, `area_id`, `parent_id`, `lead_id` e `dev_lead_id` aceitam `null` (limpa/solta); projeto arquivado → `PROJECT_ARCHIVED`. Histórico em `project.updated`. **Responsável** (`lead_id`): o dono ou um membro gestor/membro (senão `VALIDATION_ERROR` `lead_id: not_a_member`); não muda permissão; o projeto novo nasce com quem cria; quem sai do projeto devolve a responsabilidade ao dono. **Responsável pelo desenvolvimento** (`dev_lead_id`, na tela "Desarrollo"): mesmas regras (`dev_lead_id: not_a_member`), nasce vazio e quem sai do projeto deixa o campo vazio. O projeto sai com `lead` e `dev_lead`, e a lista ordena por `lead` e `dev_lead` |
| POST | `/projects/{id}/archive` · `/unarchive` | gestor + `projects.edit` | arquivado = somente leitura |
| DELETE | `/projects/{id}` | dono ou `projects.view_all`, + `projects.delete` | só projeto arquivado (`PROJECT_NOT_ARCHIVED`). Com espaços de documentação, `?docs=` é obrigatório: `move` (+ `docs_project_id`, projeto que a pessoa gerencia), `general` (ficam sem projeto, para toda a empresa) ou `delete` (saem junto); sem ele → 409 `PROJECT_HAS_DOCS` com `details.spaces` |
| PUT | `/projects/{id}/owner` | dono ou `projects.view_all`, + `projects.edit` | `{ user_id }` — novo dono vira gestor; o anterior continua gestor |
| GET | `/projects/{id}/history` | ver o projeto + seção Histórico (`projects.history`; o dono sempre) | auditoria do projeto; sem a seção, `FORBIDDEN` (§35) |
| GET | `/projects/{id}/members` | ver o projeto (não o Responsável TI) | dono primeiro; continua sem a seção Membros (alimenta a escolha de pessoas) |
| POST | `/projects/{id}/members` | gestor + `projects.edit` + seção Membros | `{ user_id, role }` (`manager`, `member`, `viewer`, `it` — Responsável TI, §33) |
| GET | `/projects/{id}/member-candidates` | gestor + `projects.edit` + seção Membros | usuários ativos que ainda não são membros (`search`) — dispensa `users.view` |
| PATCH | `/projects/{id}/members/{userId}` | gestor + `projects.edit` + seção Membros | `{ role }`; papel do dono é fixo (`OWNER_ROLE_LOCKED`) |
| DELETE | `/projects/{id}/members/{userId}` | gestor, ou o próprio membro (sair) | dono não sai (`CANNOT_REMOVE_OWNER`) |

| GET | `/projects/{id}/files` | ver o projeto | **arquivos do projeto** (fora das tarefas), mais recentes primeiro; cada um com `uploaded_by`, `url` e `capabilities.delete` |
| POST | `/projects/{id}/files` | `tasks.edit` + colaborador (dono, gestor, membro ou `projects.view_all`) | multipart `files` (até 10 por envio, 20 MB cada; mesmos tipos dos anexos, decididos pelo **conteúdo**); projeto arquivado → `PROJECT_ARCHIVED` |
| GET | `/project-files/{id}/file` | ver o projeto | download/visualização protegida (`?download=1` força download); sem acesso → 404 `PROJECT_FILE_NOT_FOUND` |
| DELETE | `/project-files/{id}` | quem enviou ou o gestor (com `tasks.edit`) | exclui; o arquivo sai do Storage pela lixeira |

Projeto sem acesso responde **404 `PROJECT_NOT_FOUND`** (não revela existência). O projeto traz `capabilities.upload_files` (pode enviar arquivos). Histórico: `project.file_added` / `project.file_deleted` (também eventos de webhook).

## Endpoints — Fase 3 (Tipos de tarefa e campos personalizados)

Leitura: `settings.manage` ou `tasks.view` (o formulário de tarefas precisa da configuração). Escrita: `settings.manage` (exceto adicionar opção pela tarefa, abaixo).

| Método | Rota | Descrição |
|---|---|---|
| GET | `/custom-fields` | biblioteca completa, com `options` e `used_by` (tipos que usam o campo) |
| POST | `/custom-fields` | `{ name, label, type, description?, config?, default_value?, searchable?, filterable?, sortable?, options? }` — `name` e `type` são imutáveis depois. Em seleção, `config.allow_create_options: true` deixa adicionar opções pelo formulário da tarefa (desligado não é gravado; em outro tipo → `VALIDATION_ERROR` `fields.config = allow_create_options`) |
| GET | `/custom-fields/{id}` | detalhe |
| PATCH | `/custom-fields/{id}` | parcial; `options` é sincronizado pelo `id` (sem `id` = nova; ausente = removida). Em seleção, o padrão vem de `options[].is_default` |
| DELETE | `/custom-fields/{id}` | só se nenhum tipo usa (`FIELD_IN_USE` com `details.types`) |
| POST | `/custom-fields/{id}/options` | **Adicionar opção pela tarefa** — `{ label }` (até 60, aparado). Permissão: `settings.manage`, `tasks.create` ou `tasks.edit`. Só em seleção com `config.allow_create_options` (senão **403 `FIELD_OPTIONS_LOCKED`**, inclusive para o Admin). Rótulo igual a uma opção do campo, sem diferenciar maiúsculas e acentos, devolve essa opção (**200**; inativa é reativada); senão cria no fim da lista com a cor seguinte da paleta (**201**). Resposta: a opção (`{ id, label, color, order, is_active }`). Máximo de 200 opções (`fields.options = too_many`). Histórico: `custom_field.option_added` |
| GET | `/task-types` | em ordem; inativos só com `include_inactive=1` e `settings.manage` |
| POST | `/task-types` | `{ key, name, description?, icon?, color?, is_active? }` |
| PUT | `/task-types/order` | `{ ids: [...] }` — lista **completa** (`invalid_order` se faltar ou repetir) |
| GET | `/task-types/{id}` | tipo com `fields: [{ field, order, required, visible, show_on_card }]` |
| PATCH | `/task-types/{id}` | parcial; `key` é imutável |
| DELETE | `/task-types/{id}` | só sem tarefas (`TASK_TYPE_IN_USE`); em uso, desative |
| PUT | `/task-types/{id}/fields` | `{ fields: [{ field_id, required, visible, show_on_card, required_status_ids }] }` — substitui tudo; a ordem é a posição na lista. Campo oculto vira opcional e sai do card. `required_status_ids` (até 50): status em que o campo passa a ser exigido; ignorado quando `required` (vale em todos) ou oculto; status inexistente → `VALIDATION_ERROR` `fields.fields = invalid_status` |
| GET | `/task-types/{id}/history` | auditoria do tipo, paginada |

Valores de campos são validados no servidor pelo tipo (`domain/custom-field.js#validateValue`): tamanho, mín./máx., inteiro, datas ISO, URL http(s), e-mail, telefone e opções ativas.

## Endpoints — Fase 4 (Status, prioridades, tarefas, comentários e tags)

Leitura de status/prioridades/áreas/tags: `settings.manage` ou `tasks.view`. Alteração: `settings.manage`. Regras de acesso a tarefas e comentários em [permissions.md](permissions.md#tarefas-comentários-e-configurações-fase-4).

| Método | Rota | Descrição |
|---|---|---|
| GET · POST | `/statuses` · `/priorities` | lista em ordem (inativos com `include_inactive=1` e `settings.manage`) · cria `{ key, name, color?, description?, is_active?, is_default?, category* }` (*só status: `backlog`, `todo`, `in_progress`, `done`, `cancelled`) |
| PUT | `/statuses/order` · `/priorities/order` | `{ ids }` com a lista completa |
| GET · PATCH · DELETE | `/statuses/{id}` · `/priorities/{id}` | chave imutável; `is_default: true` desmarca o anterior; o padrão não pode ser desativado nem excluído (`*_IS_DEFAULT`); em uso não se exclui (`*_IN_USE`) |
| — | prioridades por idioma | como os tipos de tarefa: `name` sai no idioma do `Accept-Language` (pt-BR, en, es; sem tradução = original) e `translations` traz todas as versões (`{ "pt-BR": { name }, en: { name }, es: { name } }`, `""` = sem tradução). `POST`/`PATCH /priorities` aceitam `translations: { en: { name }, es: { name } }` (substitui as traduções; idioma fora de en/es = `invalid_locale`; mais de 60 = `too_long`); `name` continua sendo o original (pt-BR). O nome da prioridade na tarefa (`priority.name`) e nos relatórios também sai no idioma pedido. Padrões traduzidos pela chave na migration 0033 |
| GET · POST · PUT `/order` · GET · PATCH · DELETE | `/areas` · `/areas/{id}` | **áreas responsáveis** (§32) — mesmas regras de status/prioridades, mas **sem padrão** (`is_default` não se aplica e sai sempre `false`): tarefa e projeto podem ficar sem área; em uso por tarefas ou projetos não se exclui (`AREA_IN_USE`, `details: { tasks, projects }`) — desative. Erros `AREA_NOT_FOUND`, `AREA_KEY_IN_USE`. Carga inicial com 11 áreas |
| GET | `/tasks` | paginado; `project_id`, `task_type_id`, `status_id`, `priority_id` (um ou vários ids separados por vírgula — §44), `assignee_id` (um ou vários ids separados por vírgula; `me` = quem consulta; `none` = sem ninguém — 24/11/2026), `responsible_id` (igual: o Responsável da Lista de tarefas — quem recebe e distribui, §45, ou, sem ele, a pessoa atribuída), `due` (Prazo em grupos, vários separados por vírgula: `overdue`, `today`, `next7`, `later`, `none`; `due_today=AAAA-MM-DD` é o "hoje" de quem consulta, senão o dia do servidor em UTC — 24/11/2026), `tag_id`, `plan_item_id` (tarefas ligadas a um elemento da Gestão), `category` (ex.: `backlog,todo,in_progress`), `in_report` (`true`/`false`), `it_visible` (`true`/`false` — §36), `urgency` (`high`, `medium`, `low`, `none`; vários separados por vírgula — §44), `area_id` (área ou `none` = sem área), `search` (título, código e campos personalizados pesquisáveis), `sort` (`code`, `title`, `created_at`, `updated_at`, `due_date`, `priority`, `status`, `completed_at` — sem data por último; 02/12/2026), `mine_first` (`true`: as atribuídas a quem consulta primeiro, cada grupo na ordem de `sort`; nada sai da lista), `kind` (`project` ou `demand` = Com projeto · Sem projeto, §45), `mine` (`true`: atribuídas a quem consulta e as demandas que ela pediu ou recebeu, §45), `finished_mine` (`true`: "Finalizadas" da Lista, §56 — só as **concluídas** (categoria `done`; canceladas não) que quem consulta executou (atribuída), passou a outra pessoa (`demand_past_assignees`) ou, no fluxo do responsável, pediu ou recebeu; já implica a categoria, com `category`/`status_id` vale a interseção; outro valor que não `true`/`false` = `invalid_option`), `completed_from` / `completed_to` (período da finalização em instantes ISO: de, inclusive, até, exclusive; `invalid_date`; `completed_to` antes de `completed_from` = `to_before_from`; a Lista manda a meia-noite local de quem olha — §56). Toda tarefa sai com `demand` (`null` sem o fluxo do responsável); a demanda interna sai com `project: null` |
| POST | `/tasks` | `{ project_id, task_type_id, title, description?, status_id?, priority_id?, assignee_id?, reporter_id?, due_date?, estimated_hours?, actual_hours?, custom_values?, tag_ids?, checklist?, plan_item_id?, plan_group_id?, urgency?, area_id? }` — `plan_item_id` liga a tarefa a um elemento da Gestão do mesmo projeto (`invalid_option` se for de outro projeto; `null` desliga no PATCH; a tarefa traz `plan_item: { id, name }`) — `plan_group_id` (etapa da Gestão: grupo ou subgrupo do mesmo projeto, §28/ADR-052) cria na mesma transação uma linha nessa etapa com o título, o início planejado (ou hoje), o prazo (ou o início) e o responsável da tarefa, e já liga a tarefa a ela; exige `plan.view` (não `plan.edit`; sem ela, `FORBIDDEN`); com `plan_item_id` junto, `exclusive`; de outro projeto, `invalid_option` — número sequencial por projeto (`CRM-12`); padrões de status, prioridade e valores dos campos. Campos de imagem/arquivo **não são exigidos na criação** (o anexo só existe depois): crie a tarefa e envie com `POST /tasks/{id}/attachments` + `field` — é o que o formulário faz logo depois de criar. **`cc_emails`** ("Com cópia", 24/11/2026; só na criação, também em `POST /demands`): até 5 e-mails (`invalid_type`, `invalid_email`, `too_many`) que recebem **um** e-mail com `[código] título` no assunto, a descrição e o botão da tarefa; ficam no histórico (`task.created` → `copy_to`); com o envio de e-mails desligado nada sai nem é registrado |
| GET | `/tasks/{id}` | detalhe com `fields` do tipo, `custom_values` (por nome técnico), `checklist`, `tags` e `capabilities`; com o fluxo do responsável (§45), `demand.actions` |
| PATCH | `/tasks/{id}` | parcial; `null` limpa responsável/relator/prazo/horas/urgência/área; trocar o tipo descarta valores de campos que o novo tipo não tem; `project_id` é imutável; `plan_group_id` (como no POST, com os dados já editados) só para a tarefa ainda sem elemento da Gestão — senão `already_linked`; `demand_owner_id` (§45) liga, troca ou (`null`) desliga o fluxo do responsável — com ele ligado, status, responsável, prazo e estimativa só pelo fluxo (`demand_flow`) |
| DELETE | `/tasks/{id}` | `tasks.delete` + gestor, `projects.view_all` ou autor |
| PUT | `/tasks/{id}/it-visible` | `{ it_visible: boolean }` — marca a tarefa para o Responsável TI do projeto (§36): ele vê as atribuídas a ele e as marcadas; quem edita a tarefa (o próprio Responsável TI não: `FORBIDDEN`); **não** exige os obrigatórios do status; grava no histórico (`task.updated` com `it_visible`). Toda tarefa sai com `it_visible` (padrão `false`) |
| PUT | `/tasks/{id}/report` | `{ in_report: boolean }` — liga/desliga a tarefa no informe do projeto (aba Informe, §29); quem edita a tarefa e tem a seção Informe (`projects.report`, §35; senão `FORBIDDEN`); **não** exige os obrigatórios do status; grava no histórico (`task.updated` com `in_report`). Toda tarefa sai com `in_report` (padrão `true`) |
| PUT | `/tasks/{id}/urgency` | `{ urgency: "high" \| "medium" \| "low" \| null }` — urgência da tarefa (semáforo §31: alta = vermelho, média = amarelo, baixa = verde; `null` limpa); quem edita a tarefa; **não** exige os obrigatórios do status; grava no histórico. Toda tarefa sai com `urgency` (padrão `null`), também nos cards do quadro e do backlog. Também aceito em `POST/PATCH /tasks` (o PATCH segue a regra dos obrigatórios) |
| POST · DELETE | `/tasks/{id}/pin` | fixa / desafixa a tarefa no topo da Lista de tarefas, **para todas as pessoas** (§50, ADR-064); quem edita a tarefa; no máximo 10 fixadas (`TASK_PIN_LIMIT`, 409); repetir não muda nada; **não** exige os obrigatórios do status nem renova o `updated`; histórico `task.pinned` / `task.unpinned`. Devolve a tarefa. Toda tarefa sai com `pinned: { by, at } \| null`; `GET /tasks?pinned_first=true` põe as fixadas primeiro (a mais recente no topo; só as que passam nos filtros) — desde o §55, primeiro as fixadas para quem consulta, e a resposta traz `meta.pins` |
| POST · DELETE | `/tasks/{id}/pin/me` | fixa / desafixa a tarefa no topo da Lista **só de quem pede** ("para mim", §55, ADR-068): quem **vê** a tarefa; pessoal e privado (cada pessoa recebe só a própria fixação); no máximo 10 por pessoa (`TASK_PIN_PERSONAL_LIMIT`, 409); repetir não muda nada; **sem histórico** e sem tempo real; não exige os obrigatórios do status nem renova o `updated`. Devolve a tarefa. Toda tarefa sai com `pinned_mine: { at } \| null`. Com `GET /tasks?pinned_first=true`, a ordem é: fixadas para mim (a mais recente no topo) → fixadas para todos → resto, e `meta.pins = { all, max_all, mine, max_mine }` |
| PUT | `/tasks/{id}/area` | `{ area_id: "<id>" \| null }` — área responsável (§32; área **ativa** de `/areas`, senão `invalid_option`; `null` limpa; a que a tarefa já tem continua valendo mesmo inativa); quem edita a tarefa; **não** exige os obrigatórios do status; grava no histórico (`task.updated` com o nome da área). Toda tarefa sai com `area` (`{ id, key, name, color }` ou `null`), também nos cards do quadro e do backlog. `POST/PATCH /tasks` também aceitam `area_id` |
| POST | `/tasks/{id}/copy` | `{ cc_emails: ["suporte@empresa.com", …] }` — "Com cópia" numa tarefa que já existe (tarefa de projeto ou demanda interna; ajuste 24/11/2026): manda o aviso da tarefa aos endereços (1 a 5), uma vez — o mesmo e-mail da abertura (`[código] título` no assunto, a descrição no corpo); quem edita a tarefa; **não** exige os obrigatórios do status; grava no histórico (`copy_to`). Responde `{ copy_to: [...] }` com os endereços que entraram na fila (vazio com o envio de e-mails desligado). Erros em `fields.cc_emails`: `required`, `invalid_type`, `invalid_email`, `too_many` |
| GET | `/tasks/{id}/history` | histórico legível (nomes em vez de IDs; campos personalizados como `cf:<rótulo>`; comentários e menções) |
| GET · POST | `/tasks/{id}/comments` | lista (excluídos sem texto) · `{ content }` com menções `@[Nome](idDoUsuario)` — qualquer pessoa com acesso ao projeto, inclusive leitor |
| GET | `/tasks/{id}/mention-candidates` | pessoas ativas com acesso ao projeto (lista do @) |
| PATCH · DELETE | `/comments/{id}` | autor edita; autor ou gestor exclui (lógica) |
| GET · POST | `/tasks/{id}/attachments` | lista · envia (multipart: `files` e opcional `field` = campo de imagem/arquivo). Tipo decidido pelo **conteúdo**; até 20 MB; `tasks.edit` + colaborador |
| POST | `/tasks/{id}/attachments` com `comment_id` | anexo do comentário: só o autor do comentário (vale a regra de comentar — inclusive leitor); excluir o comentário apaga os arquivos dele |
| GET | `/notifications` | caixa do usuário, mais recentes primeiro (`unread=1`, paginado) |
| GET | `/notifications/unread-count` | contador para o sino |
| POST | `/notifications/{id}/read` · `/notifications/read-all` | marcar como lida (só as próprias; de outra pessoa → 404) |
| POST | `/notifications/due-reminders` | roda agora os lembretes de prazo (`settings.manage`; também roda todo dia às 08:00) |
| GET | `/attachments/{id}/file` | download/visualização protegida (`?download=1` força download) |
| DELETE | `/attachments/{id}` | quem enviou ou gestor; sai dos campos de imagem/arquivo |
| GET | `/icons` | biblioteca de ícones (qualquer autenticado): `[{ name, created_at, created_by, usage: { projects, task_types, doc_spaces } }]` — nomes do Lucide aceitos em `icon` de projetos, tipos de tarefa e espaços, além dos padrões de cada lugar |
| POST | `/settings/icons` | `settings.manage`: importa da galeria `{ names: [] }` (até 60; minúsculas, números e hífens; repetidos ignorados) → a biblioteca. Histórico `icon_library.imported` |
| DELETE | `/settings/icons/{name}` | `settings.manage`: remove — só se ninguém usa (**409 `ICON_IN_USE`** com `details: { projects, task_types, doc_spaces }`); `ICON_NOT_FOUND`. Histórico `icon_library.removed` |
| GET · POST | `/tags` | lista com `task_count` · cria `{ name, color? }` (nome único sem diferenciar maiúsculas/acentos) |
| PATCH · DELETE | `/tags/{id}` | renomear/cor · excluir (sai das tarefas) |

Horas (`estimated_hours`, `actual_hours`) precisam ser maiores que zero; `null` limpa (no banco, número vazio é 0 — convenção herdada do PocketBase; 0 significa "não informado").

## Endpoints — Fase 5 (Kanban)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/projects/{id}/board` | `kanban.view` + acesso ao projeto. Colunas = status ativos na ordem do fluxo, com `wip_limit`, `allowed_next`, `total`, `truncated` e `tasks` (resumo + `card_fields`: campos marcados "no card" no tipo). Colunas abertas trazem até 500 cards; as de encerramento (`done`/`cancelled`), as 30 mais recentes. `capabilities: { move, create }` |
| GET | `/board` | quadro de **todos os projetos** abertos que a pessoa vê (`kanban.view` + `tasks.view`; membro, dono ou `projects.view_all`; arquivados ficam de fora). Mesma forma do quadro do projeto, com `project: null` e `projects` (os incluídos, pela chave); colunas com o total somando os projetos e os mesmos limites (abertas até 500 cards, intercalados pela posição; encerradas, as 30 mais recentes de todos). Cada card traz `project { id, key, name }` e `capabilities: { move }` (permissão no projeto do card); `capabilities` do quadro: `move`/`create` = em algum projeto. `?project_ids=a,b` restringe (até 200; id que a pessoa não vê é ignorado; formato inválido → 400). Mover usa `POST /tasks/{id}/move` (WIP, transições e campos exigidos valem por projeto) |
| POST | `/tasks/{id}/move` | `{ status_id, prev_id?, next_id? }` — posição entre os vizinhos (renumera a coluna quando não há espaço). Mesma regra de `tasks.edit` + colaborador; mudar de coluna respeita `allowed_next` do status de origem (`TRANSITION_NOT_ALLOWED`, 409). Histórico registra a troca de status |

Status ganham `wip_limit` (0 = sem limite, até 999) e `allowed_next` (IDs de destino; vazio = qualquer) em `POST/PATCH /statuses`. O limite WIP é um alerta (não bloqueia); a transição é validada em toda troca de status — no quadro e em `PATCH /tasks/{id}`.

## Endpoints — Fase 6 (Backlog e sprints)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/projects/{id}/backlog` | o que ainda não começou (status das categorias `backlog` e `todo`), na ordem de prioridade (`position`), até 1000 itens (`truncated`); `statuses` planejáveis, `sprints` abertas e `capabilities: { rank, create, manage_sprints }` |
| POST | `/tasks/{id}/rank` | `{ prev_id?, next_id?, sprint_id? }` — prioriza entre vizinhos; `sprint_id` troca a sprint (`null` tira). Regra de `tasks.edit` + colaborador; tarefa em andamento/encerrada → `NOT_IN_BACKLOG` (409) |
| GET · POST | `/projects/{id}/sprints` | lista (encerradas só com `include_closed=1`) · cria `{ name, goal?, start_date?, end_date? }` (gestor do projeto) |
| PUT | `/projects/{id}/sprints/order` | `{ ids }` com todas as sprints abertas (gestor) |
| PATCH · DELETE | `/sprints/{id}` | edita (`state`: `planned`, `active`, `closed`; encerrar devolve ao backlog sem sprint o que não terminou e informa `returned_count`) · exclui (tarefas ficam sem sprint) |

Tarefas ganham `sprint: { id, name, state } | null` no resumo, `sprint_id` no POST/PATCH (`null` limpa) e o filtro `sprint_id` (id ou `none`) em `GET /tasks`. "Transformar em tarefa ativa" = `POST /tasks/{id}/move` para outro status.

## Endpoints — Fase 7 (Relacionamentos, subtarefas e fork)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/tasks/{id}/docs` | páginas de documentação vinculadas à tarefa (só as dos espaços que a pessoa lê): `id, title, status, is_home, space { id, key, name, icon, color }, updated_at, linked_at, capabilities.unlink` |
| GET | `/tasks/{id}/relations` | `parent`, `children` (+ `subtask_progress`), `forked_from`, `forks` e `relations` (cada uma com `type` do ponto de vista desta tarefa); só tarefas visíveis ao usuário; `capabilities: { link, fork, create_subtask, edit }` |
| POST | `/tasks/{id}/relations` | `{ type, target_id }` com `type` em `relates`, `blocks`, `blocked_by`, `duplicates`, `duplicated_by`, `depends_on`, `dependency_of` — `tasks.link` + colaborador; repetida → `RELATION_EXISTS`; ciclo de bloqueio/dependência → `RELATION_CYCLE` |
| DELETE | `/relations/{id}` | desfaz (`tasks.link` em qualquer um dos lados) |
| POST | `/tasks/{id}/fork` | `{ title?, project_id?, copy?: { description, tags, custom_values, checklist, attachments, relations } }` — `tasks.fork`; devolve a nova tarefa (201) com `forked_from` |

Subtarefas: `parent_task_id` em `POST/PATCH /tasks` (`null` solta; erros `other_project`, `cycle`, `too_deep`). O detalhe da tarefa traz `parent` e `forked_from` (`{ id, code, title }`); os resumos trazem `subtask_progress` e `blocked`; `capabilities` ganha `link` e `fork`.

## Endpoints — Fase 8 (Relatórios)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/reports` | `reports.view`; parâmetros `from`, `to` (ISO; padrão últimos 30 dias; até 366 dias), `tz_offset` (minutos de `getTimezoneOffset`; define "hoje" e os dias da série), `group_by` (`status`, `priority`, `type`, `assignee`, `project`) e filtros `project_id`, `assignee_id` (id, `me`, `none`), `task_type_id`, `priority_id`, `status_id`. Resposta: `period`, `generated_at`, `filters`, `definitions` (`bug_types`, `critical_priority`), `indicators` (agora e no período; tempos como `{ hours, count }`), `series` (`bucket` dia/semana), `breakdown` (`dimension`, `rows` com `label`) e `overdue_tasks` (até 50). Entram também as **demandas internas** que a pessoa enxerga (§45; todas com `projects.view_all`; fora quando há `project_id`): no agrupamento por projeto, o rótulo da caixa delas traz `kind: 'demands'` |
| GET | `/projects/{id}/timeline` | acesso ao projeto + `tasks.view`; numa chamada: `project` (datas), `capabilities` (`edit` = mover barras, `manage_milestones` = gestor), `tasks` (resumos com `start_date`/`due_date`, até 2000 — `truncated`), `dependencies` (`{ id, type, from, to, conflict }` — de quem vem antes para quem vem depois; conflito = começa antes do prazo da anterior), `sprints` e `milestones` |
| GET/POST | `/projects/{id}/milestones` | listar (quem vê o projeto) / criar (gestor ou dono): `{ name*, due_date*, description, state: pending\|done }`; auditoria no projeto (`milestone.*`) |
| PATCH/DELETE | `/milestones/{id}` | editar/excluir (gestor ou dono); marco de projeto invisível → 404 `MILESTONE_NOT_FOUND` |
| GET/PUT | `/projects/{id}/charter` | **ficha do projeto** (§30): ver (quem vê o projeto e tem a seção Ficha, `projects.charter` — sem ela `FORBIDDEN`, §35; o Responsável TI com a seção só lê e só vê as tarefas visíveis a ele) / gravar o objetivo geral (gestor ou dono) `{ objective* }` (até 2000). Resposta: `objective`, `updated_at`/`updated_by`, `capabilities.edit`, `completeness` (`sections`, `done`, `total`, `percent`), `summary` (funcionalidades entregues, tarefas, resultados no caminho/atrasados/sem medir) e `items` com estado calculado (`effective_state`, `progress`, `situation`, `percent`, `stale`; funcionalidade `planned`/`in_progress`/`late`/`delivered`/`cancelled` — `late` = alguma tarefa vinculada aberta com o prazo vencido, ou escolhida à mão); as tarefas das funcionalidades (`tasks`, resumos) só com `tasks.view` |
| POST | `/projects/{id}/charter/items` | cria item (gestor ou dono): `{ kind*: objective\|feature\|scope_in\|scope_out\|result, title*, description, state, owner_id, link_ids (objetivo), task_ids (funcionalidade), unit, baseline, target* (resultado), start_date, due_date, frequency: none\|weekly\|monthly\|quarterly }` — cada tipo aceita só os seus campos; até 200 itens por projeto; erros `not_member`, `not_in_project`, `invalid_link`, `after_due_date`, `too_many` |
| PUT | `/projects/{id}/charter/order` | nova ordem de um tipo: `{ kind*, ids* }` (todos os itens do tipo; senão `invalid_order`) |
| PATCH/DELETE | `/charter-items/{id}` | editar/excluir (gestor ou dono); o tipo não muda; `owner_id`, `start_date` e `due_date` aceitam `null`; item de projeto invisível → 404 `CHARTER_ITEM_NOT_FOUND` |
| GET/POST | `/charter-items/{id}/measurements` | série de medições de um resultado (mais recente primeiro, até 500) / registrar `{ value*, note, measured_at }` (gestor, dono ou o responsável pelo resultado; data não futura → `in_future`); a de data mais recente vira o valor atual. Item que não é resultado → 404 `CHARTER_ITEM_NOT_FOUND`. Histórico no projeto: `charter.updated`, `charter_item.created/updated/deleted/reordered/measured` |
| GET | `/executive` | `executive.view`: **painel executivo** — Gestão de projetos + Kanban de **todos** os projetos (mesmo sem ser membro), só leitura. `project_ids` (vírgula; vazio = todos), `statuses` (status do projeto, vírgula: `planning`, `active`, `paused`, `completed`, `cancelled`; vazio = todos; junto com `project_ids` vale a interseção), `from`/`to` (dia no fuso de `tz_offset` ou ISO; sem `from` = desde o início), `tz_offset`. Devolve `projects` (opções do filtro, com `status`, `member` — a pessoa é dona ou membro — e ``view=all|mine|ongoing|finished|archived` (`ongoing` = planejamento, em curso ou pausado; `finished` = concluído ou cancelado; ambos só abertos)), `summary` (projetos ativos, saúde, progresso médio, entregas, atrasos, problemas, bugs críticos), `portfolio` (por projeto ativo, críticos primeiro: saúde do quadro com os fatores, progresso `{ value, source: plan\|tasks }`, Gestão, tarefas, próximo marco, problemas), `plan` (status, cronograma, esforço, 5 problemas mais antigos, marcos dos próximos 30 dias), `kanban` (funil, criadas × concluídas, lead/cycle time, atrasadas, bloqueadas, bugs críticos, 5 atrasadas), `timeline` (`bucket` week até 120 dias, senão month) e `achievements` (o que foi concluído por projeto, arquivados inclusive). Erros: `to_before_from`, `invalid_type`, `invalid_date`, `invalid_option` (status) Também alimenta o **Acompanhamento de projetos** (`/tracking`): cada linha de `portfolio` traz `project.area` (`{ id, name, color }` ou null) e `project.urgency`, e `tasks` traz `in_progress` e `blocked`; cada ponto de `timeline.points` traz `tasks_in_progress` e `tasks_overdue` — tarefas dos projetos ativos em andamento e vencidas no fim do balde, reconstruídas pelas datas (o prazo considerado é o atual da tarefa). **Panorama executivo (§26.1), tudo aditivo:** filtros `area_ids` (vírgula; `none` = sem área) e `owner_ids` (responsável do projeto; sem ele, o dono), que recortam também arquivados e entregas, e `delivery_statuses` (status a mais cujos projetos entram **só** nas entregas do período, ex.: `completed`; ficam fora do portfólio, da Gestão e do Kanban), ecoados em `filters`; cada item de `projects` traz `area` e `owner`; cada `portfolio[].project` traz `objective` (objetivo geral da Ficha, ou null) e `updated_at`; `plan.overdue_milestones` (marcos pendentes com data antes de hoje, do mais antigo, até 20) e `plan.overdue_milestones_total`; `achievements[].project.status`. Erros novos: `area_ids`/`owner_ids: invalid_type\|too_many`, `delivery_statuses: invalid_option`. **Panorama desligado (§26.2):** 403 `PANORAMA_DISABLED` para todos (sem `executive.view` continua `FORBIDDEN`). |
| GET | `/reports/tasks` | `reports.view`; **detalhamento de um indicador**: `metric` obrigatório (`open`, `backlog`, `todo`, `in_progress`, `blocked`, `overdue`, `critical_bugs`, `created`, `completed`, `cancelled`, `lead_time`, `cycle_time`, `bug_resolution`) + os mesmos período, fuso e filtros de `/reports` + `page`/`perPage` (até 100). Lista paginada das tarefas por trás do número (mesma regra da contagem: `meta.total` = valor do indicador), na ordem de leitura do indicador; nos de tempo, cada item traz `metric_hours` |

Escopo: projetos visíveis ao usuário; arquivados só quando escolhidos em `project_id`. Erros: `to_before_from` (em `to`), `too_long` (em `from`), `invalid_option` (`group_by`).

## Endpoints — Gerenciamento de Projetos (GP-1: quadro do projeto)
Módulo à parte das tarefas (nenhuma rota de tarefa aceita ou devolve campos do quadro).

| Método | Rota | Descrição |
|---|---|---|
| GET | `/projects/{id}/plan` | acesso ao projeto + `plan.view`: `capabilities` (`edit`, `manage`), `statuses` (etiquetas do projeto; padrões criados na 1ª leitura: Planejado, Em progresso, Confirmar, Parado, Feito), `resources`, `groups` (ordem do quadro, `number` 1.0/2.1, `summary` com `items`, `status_counts`, `start_date`, `end_date`, `estimated_hours`, `duration_days`, `progress` — sobre os elementos de 1º nível), `items` (elementos e subelementos: `group_id`, `parent_id`, `name`, `status_id`, `start_date`, `end_date`, `due_date`, `owner`, `resource_ids`, `estimated_hours`, `actual_hours`, `duration_days` efetiva, `duration_manual`, `progress {value, source: done\|subitems\|manual\|none}`, `progress_manual`, `subitems`, `position`), `truncated` (acima de 3000) |
| GET/POST | `/projects/{id}/groups` | listar · criar (gestor/dono + `plan.manage`): `{ name*, color, parent_id }` — até 2 níveis (`parent_id: too_deep`) |
| PATCH/DELETE | `/groups/{id}` | renomear/cor · excluir com subgrupos e elementos (`{ deleted, items }`); grupo invisível → 404 `GROUP_NOT_FOUND` |
| PUT | `/groups/{id}/move` | `{ parent_id, prev_id \| next_id }` (sem vizinho = fim) |
| POST | `/groups/{id}/duplicate` | cópia logo depois do original ("(cópia)"), com subgrupos, elementos e subelementos |
| POST | `/projects/{id}/plan/items` | `plan.edit` + colaborador: `{ group_id* \| parent_id*, name*, status_id, start_date, end_date, due_date, owner_id, resource_ids, estimated_hours, actual_hours, duration_days, progress }` — subelemento segue o grupo do pai (1 nível: `too_deep`) |
| GET/PATCH/DELETE | `/plan/items/{id}` | ler · editar (só o que vier; `null` limpa; `group_id` move com os subelementos; em subelemento → `follows_parent`; `parent_id` → `immutable`; fim antes do início → `end_before_start`) · excluir com subelementos (`{ deleted }`); 404 `PLAN_ITEM_NOT_FOUND` |
| POST | `/projects/{id}/plan/statuses` | gestor/dono + `plan.manage`: `{ name*, color, category }` (`todo`, `in_progress`, `review`, `blocked`, `done`, `canceled`) |
| PATCH/DELETE | `/plan/statuses/{id}` | editar · excluir (elementos ficam em branco: `{ deleted, items }`); 404 `PLAN_STATUS_NOT_FOUND` |
| POST | `/projects/{id}/plan/resources` | `plan.edit` + colaborador: `{ name*, color }`; nome repetido (sem acento/maiúsculas) → 409 `PLAN_RESOURCE_NAME_IN_USE` |
| PATCH/DELETE | `/plan/resources/{id}` | editar (`plan.edit`) · excluir (gestor + `plan.manage`; sai dos elementos: `{ deleted, items }`); 404 `PLAN_RESOURCE_NOT_FOUND` |

Validação: horas ≥ 0 com até 2 casas (≤ 100000); `duration_days` inteiro 0–3650; `progress` inteiro 0–100 (`null` = automático); até 20 recursos; responsável precisa ser do projeto (`not_member`). Auditoria: `plan_item.created/updated/deleted` no elemento; `project_group.*`, `plan_status.*` e `plan_resource.*` no projeto.

### GP-2 — interação
`GET /projects/{id}/plan` também traz `links` (`{ id, from_id, to_id, type: blocks | relates }`; `blocks` = from bloqueia to), `settings` (`{ dependency_rule: warn | block }`) e, em cada elemento, `blocked` (depende de elemento ainda aberto).

| Método | Rota | Descrição |
|---|---|---|
| PUT | `/plan/items/{id}/move` | arrastar/mover (`plan.edit`): `{ group_id?, prev_id \| next_id }` — reordena entre os irmãos (sem vizinho = fim); no elemento, `group_id` troca de grupo com os subelementos (histórico só quando muda de grupo); subelemento com outro grupo → `follows_parent`; vizinho que não é irmão → `invalid_option` |
| POST | `/plan/items/{id}/duplicate` | cópia "(cópia)" logo depois do original, com os subelementos, sem as dependências (201) |
| POST | `/projects/{id}/plan/items/bulk` | seleção em massa, até 200, tudo ou nada: `{ ids*, action*: update \| move \| duplicate \| delete }`; `update`: `status_id` (null = em branco), `add_resource_ids`, `remove_resource_ids`; `move`: `group_id` (subelemento → `ids: follows_parent`). Resposta `{ updated \| moved \| duplicated \| deleted }`; id de outro projeto → `ids: invalid_option` |
| POST | `/plan/items/{id}/links` | dependência (`plan.edit`): `{ type*: depends_on \| blocks \| relates, item_id* }` → `item_id`: `self`, `duplicate`, `cycle`, `invalid_option` (201) |
| DELETE | `/plan/links/{id}` | desfaz; 404 `PLAN_LINK_NOT_FOUND` |
| PATCH | `/projects/{id}/plan/settings` | regra do quadro (gestor + `plan.manage`): `{ dependency_rule*: warn \| block }` |
| POST | `/projects/{id}/plan/import` | importação (`plan.edit`), até 500 linhas, tudo ou nada: `{ rows*: [{ group*, name*, parent, status, start_date, end_date, resources[], estimated_hours, actual_hours, duration_days, progress }] }`. Grupo/status/recursos pelo nome; faltando, são criados (grupo e status só com `plan.manage`). Problemas: 400 `VALIDATION_ERROR` com `details.rows` `{ índice: { campo: código } }` (`group`/`status`/`parent`: `invalid_option` = não encontrado). Resposta 201 `{ created: { groups, statuses, resources, items, subitems } }` |

### GP-3 — painel do elemento
Cada elemento do quadro traz `updates` (atualizações não excluídas — contador da linha) e `files` (arquivos das atualizações). Cada atualização traz `files: [PlanFile]` (com `update_id`); excluir a atualização apaga os arquivos dela.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/plan/items/{id}/updates` | quem vê o quadro: `{ updates: [principal { …, replies[] }], capabilities: { post } }` — principais da mais nova para a mais antiga; respostas em ordem |
| POST | `/plan/items/{id}/updates` | publica (quem vê o quadro, projeto aberto — inclusive leitor): JSON `{ content* (≤ 10.000; Markdown; menções `@[Nome](id)`), parent_id }` ou **multipart** com os mesmos campos + `files` (imagens coladas/anexadas: até 10, 20 MB cada, 50 MB no total; tipo pelo conteúdo; tudo ou nada; com arquivo, `content` pode ficar vazio; total → `files: upload_too_large`) (resposta: só na principal → `parent_id: invalid_option`); menção de quem não participa → `content: invalid_mention`. Notifica `plan_mention` (menção) e `plan_reply` (autor da principal) |
| PATCH | `/plan/updates/{id}` | edita (só o autor): `{ content* }`; menção nova notifica |
| DELETE | `/plan/updates/{id}` | exclui (autor ou gestor): exclusão lógica; 404 `PLAN_UPDATE_NOT_FOUND` |
| GET | `/plan/items/{id}/mention-candidates` | participantes ativos do projeto |
| POST | `/plan/updates/{id}/files` | o autor anexa mais à atualização (multipart `files`, mesmos limites) |
| GET | `/plan/files/{id}/file` | download protegido (confere acesso; `nosniff`; CSP `sandbox`; imagem aparece, o resto baixa); 404 `PLAN_FILE_NOT_FOUND` |
| DELETE | `/plan/files/{id}` | quem enviou ou o gestor |
| GET | `/plan/items/{id}/history` | histórico do elemento (quem vê o quadro) |

Notificações (`GET /notifications`) passam a trazer `task` **ou** `plan_item` (`{ id, project_id, name, project_name }`); tipos novos `plan_mention` e `plan_reply`. Auditoria: `plan_item.update_added/update_edited/update_deleted` e `plan_item.file_added/file_deleted` no elemento.

### GP-5 — colunas personalizadas
`GET /projects/{id}/plan` traz `columns: [{ id, name, type, settings, position }]`, em cada elemento `custom: { coluna: valor }` e, nos totais, `custom_sums: { coluna: soma }` das numéricas. O valor da célula vai no `PATCH /plan/items/{id}` (ou no `POST` de criação): `{ custom: { coluna: valor | null } }` — só em elemento (`custom: subitems_not_supported`), só colunas do quadro (`custom: invalid_option`), validado pelo tipo (`invalid_type`, `invalid_date`, `invalid_option`, `invalid_url`, `too_long`, `too_large`; pessoa de fora → `not_member`).

| Método | Rota | Descrição |
|---|---|---|
| POST | `/projects/{id}/plan/columns` | adiciona (gestor): `{ name* (≤ 60), type* (text \| number \| date \| checkbox \| dropdown \| people \| link), settings }` — `settings` da lista `{ options: [{ id?, name, color }] }` (até 30, sem nome repetido → `settings: duplicate_option`), do número `{ unit }` (≤ 8); acima de 30 colunas → `columns: too_many` |
| PATCH | `/plan/columns/{id}` | renomeia/edita as opções (gestor); opção removida limpa os valores que a usavam; 404 `PLAN_COLUMN_NOT_FOUND` |
| POST | `/plan/columns/{id}/type` | altera o tipo (gestor): `{ type*, settings, dry_run }` — com `dry_run` devolve `{ converted, lost }` sem gravar; sem, converte e devolve a coluna |
| POST | `/plan/columns/{id}/duplicate` | duplica com os valores (gestor) |
| DELETE | `/plan/columns/{id}` | exclui a coluna e os valores (gestor) → `{ deleted, values }` |

Auditoria no projeto: `plan_column.created/updated/type_changed/duplicated/deleted`; no elemento, `plan_item.updated` com `cf:<nome da coluna>` (opção e pessoa pelo nome).

### GP-4 — visões e gestão
`GET /projects/{id}/plan` passa a trazer `summary` (totais do quadro inteiro: Bateria e Esforço do Cronograma), `settings.baseline_at` e, em cada elemento, `baseline_start`/`baseline_end`.

| Método | Rota | Descrição |
|---|---|---|
| PUT | `/projects/{id}/plan/baseline` | o gestor salva a linha de base (cronograma atual dos elementos): `{ saved_at, items }` |
| DELETE | `/projects/{id}/plan/baseline` | o gestor limpa a linha de base |
| GET | `/projects/{id}/plan/journal` | diário (quem vê o quadro): `{ entries: [{ id, entry_date, content, author, capabilities: { edit, delete } }], capabilities: { create } }`, do dia mais recente |
| POST | `/projects/{id}/plan/journal` | registra (`plan.edit` + colaborador): `{ entry_date* (AAAA-MM-DD), content* (≤ 5.000) }` |
| PATCH/DELETE | `/plan/journal/{id}` | o autor ou o gestor; 404 `PLAN_JOURNAL_NOT_FOUND` |
| GET | `/projects/{id}/plan/issues` | problemas: `{ issues: [{ id, number, opened_on, description, state, owner, resolved_on, created_by, capabilities }], capabilities: { create } }` |
| POST | `/projects/{id}/plan/issues` | abre (`plan.edit` + colaborador): `{ opened_on*, description* (≤ 2.000), state (in_progress \| pending \| resolved; padrão pending), owner_id (participante → senão `owner_id: not_member`) }` |
| PATCH | `/plan/issues/{id}` | atualiza (quem edita o quadro); `resolved` guarda `resolved_on` |
| DELETE | `/plan/issues/{id}` | quem abriu ou o gestor; 404 `PLAN_ISSUE_NOT_FOUND` |
| GET | `/projects/{id}/plan/report?tz_offset=` | relatório (quem vê o quadro; `tz_offset` em minutos, −840..840): `{ today, summary, schedule, effort, resources, groups, health: { level, factors: [{ key, level, value, … }] } }` — ver regras §14 — `scope=family` soma os subprojetos abertos que a pessoa vê (resumo do projeto principal; sem ele, só o projeto) e devolve `scope { mode, projects[{ id, key, name, items }] }`; `details` traz o que está por trás de cada fator: `overdue`, `stuck`, `behind`, `over_effort` (elementos com `project`, `status`, `end_date`, `progress`) e `issues` (problemas em aberto com `project`) |

Auditoria no projeto: `plan_journal.created/updated/deleted`, `plan_issue.created/updated/deleted`, `plan_settings.baseline_saved/baseline_cleared`.

Regra `block`: trocar o status (edição, massa) para uma etiqueta que **inicia** (Em andamento/Em revisão, vindo de A fazer/Bloqueado/em branco) ou **conclui** um elemento que depende de outro ainda aberto → 409 `PLAN_DEPENDENCY_PENDING` com `details.items` (nomes). Auditoria: `plan_item.duplicated/linked/unlinked` no elemento; `plan_item.imported` e `plan_settings.updated` no projeto.

## Endpoints — Expansão Onda 2 (Documentação)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/docs/modules` | módulos da documentação (§43), na ordem da lista (`docs.view`): `id, name, color, position, space_count` (espaços que a pessoa vê no módulo), `created_at, updated_at` |
| POST | `/docs/modules` | `docs.manage`: `{ name* (até 60), color }` (paleta fixa: `gray, red, orange, amber, green, teal, blue, indigo, violet, pink`; padrão `blue`) → entra no fim da lista. `DOC_MODULE_NAME_IN_USE` (mesmo nome sem diferença de maiúsculas, acentos e espaços) |
| PATCH/DELETE | `/docs/modules/{id}` | `docs.manage`: `{ name, color, position }` (`position` = novo índice na lista, 0 = primeiro; os outros se ajustam) / excluir → `{ deleted, spaces }`: os espaços do módulo ficam sem módulo (nenhum espaço ou página é apagado). `DOC_MODULE_NOT_FOUND`, `DOC_MODULE_NAME_IN_USE` |
| GET | `/docs/spaces` | espaços que a pessoa lê (`docs.view` + visibilidade), com `page_count`, `module: { id, name, color } \| null` e `capabilities` |
| POST | `/docs/spaces` | `docs.manage` (espaço de projeto: gestor/dono): `{ key*, name*, description, icon, color, project_id, module_id, visibility*: company\|project }`; nasce com a página inicial publicada (v1). `DOC_SPACE_KEY_IN_USE`; `visibility: project_required` sem projeto; `DOC_MODULE_NOT_FOUND` |
| GET | `/docs/spaces/{key}` | espaço pela **chave** + árvore `pages` (`id, parent_id, title, status, position, has_draft, is_home, updated_at`; rascunhos só para quem edita) + `capabilities` |
| PATCH/DELETE | `/docs/spaces/{id}` | configurar (`name, description, icon, color, visibility`, `module_id` — outro módulo, ou `""`/`null` para Sem módulo; `DOC_MODULE_NOT_FOUND` — e `project_id` — outro projeto que a pessoa gerencia, ou `""`/`null` para tirar o vínculo, aí `visibility` precisa ser `company`) / excluir com páginas, versões e arquivos (quem gerencia). Na árvore (`GET /docs/spaces/{key}`), cada página traz `tasks [{ id, code, title }]` (as vinculadas que a pessoa vê) |
| POST | `/docs/spaces/{id}/pages` | `docs.edit`: `{ title*, parent_id }` → página em rascunho; `DOC_PAGE_TOO_DEEP` (8 níveis) |
| GET/DELETE | `/docs/pages/{id}` | página (conteúdo **publicado**, `version`, `ancestors`, `children`, `draft` pendente para quem edita, `capabilities`) / excluir com subpáginas (`{ deleted }`; `DOC_PAGE_IS_HOME`) |
| GET/PUT/DELETE | `/docs/pages/{id}/draft` | rascunho para edição (ou o publicado) / salvar `{ title*, content }` (higienizado; `{ saved_at }`) / descartar |
| POST | `/docs/pages/{id}/publish` | publica o rascunho ou `{ title, content }` enviados → próxima versão |
| PUT | `/docs/pages/{id}/move` | `{ parent_id, prev_id \| next_id }` (sem vizinho = fim); `DOC_PAGE_CYCLE`, `DOC_PAGE_TOO_DEEP`, `DOC_PAGE_IS_HOME` |
| GET | `/docs/pages/{id}/versions` · `/versions/{n}` | versões publicadas (mais recente primeiro) / conteúdo de uma versão (`DOC_VERSION_NOT_FOUND`) |
| POST | `/docs/pages/{id}/versions/{n}/restore` | publica o conteúdo da versão `n` como a próxima |
| GET/POST | `/docs/pages/{id}/tasks` | tarefas vinculadas à página (só as visíveis; formato da lista de tarefas) / vincular `{ task_ids: [...] }` (até 50; quem edita o espaço e vê as tarefas; par repetido é ignorado; histórico `task.doc_linked` na tarefa) |
| DELETE | `/docs/pages/{id}/tasks/{taskId}` | desvincular (quem edita o espaço; histórico `task.doc_unlinked`) → `{ deleted }` |
| GET | `/docs/pages/{id}/notices/candidates` | quem pode ser avisado sobre a página (§47; quem edita o espaço; página publicada): pessoas ativas que a leem, fora quem pergunta; `suggested` = responsável de Desenvolvimento do projeto (vem primeiro) |
| GET/POST | `/docs/pages/{id}/notices` | avisos (o mais recente de cada pessoa: `user`, `actor`, `note`, `created_at`, `opened_at`) / avisar `{ user_ids: [...], note? }` (até 20 pessoas que leem a página, senão `user_ids: no_access`; `note` até 500; notificação `doc_shared` no sino e por e-mail; histórico `doc_page.notified`; rascunho → `409 DOC_PAGE_NOT_PUBLISHED`) → `{ notified, notices }` |
| POST | `/docs/pages/{id}/files` | multipart `files` (até 10, 20 MB cada, tipo conferido pelo conteúdo) → `{ id, name, kind: image\|document, mime, size, url }` |
| GET | `/docs/files/{id}` | arquivo para quem vê a página: imagens em linha, demais como anexo; `nosniff` + CSP sandbox |
| GET | `/docs/search?q=` | título e conteúdo publicado dos espaços visíveis, sem acento/maiúsculas (2–100 caracteres; até 30) com `snippet` |
| GET | `/docs/recent` | 10 últimas publicações dos espaços visíveis |
| GET | `/docs/export?space=<chave>` · `?module=<id>` | **exportar em PDF** (§43, ADR-059; o navegador imprime): só as páginas **publicadas** de um espaço ou de todos os espaços do módulo que a pessoa lê (pelo nome; no módulo, espaço sem página publicada fica de fora), na ordem de leitura → `{ module: { id, name, color } \| null, spaces: [{ id, key, name, description, icon, color, module, project, home_page_id, pages: [{ id, parent_id, depth, title, version, published_at, published_by, words, content }] }] }` (`parent_id` = primeira página publicada acima; `words` = palavras do texto publicado, para a estimativa de folhas). Exatamente um de `space`/`module` (`fields.space = required`; os dois: `fields.module = invalid_option`); `DOC_SPACE_NOT_FOUND`, `DOC_MODULE_NOT_FOUND`; sem `docs.view`: `FORBIDDEN`. Só leitura |

Conteúdo: JSON do editor (TipTap/ProseMirror). Blocos aceitos: `paragraph`, `heading` (1–4), `blockquote`, `bulletList`, `orderedList`, `listItem`, `taskList`/`taskItem` (`checked`), `codeBlock` (`language`), `horizontalRule`, `hardBreak`, `image` (`src` de `/api/v1/docs/files/{id}`, `alt`, `title`, `width` 25/50/75/100), `table`/`tableRow`/`tableHeader`/`tableCell` (`colspan`, `rowspan`, `colwidth`), `callout` (`tone` info/success/warning/danger), `tableOfContents`. Marcações: `bold`, `italic`, `underline`, `strike`, `code`, `highlight`, `link` (`href` http(s)/mailto/`/docs/…`/arquivo). O resto é removido; erros de conteúdo em `content`: `invalid_content`, `too_deep`, `too_large`, `too_long`.

## Endpoints — Configurador geral
| Método | Rota | Descrição |
|---|---|---|
| GET | `/platform` | **público**: `{ name, logo_light_url, logo_dark_url, favicon_url }` (endereços com `?v=` que muda a cada troca) |
| GET | `/platform/branding/{slot}` | **público**: `logo_light`, `logo_dark` ou `favicon`; `nosniff` + CSP sandbox; 404 sem imagem |
| GET | `/settings/platform` | `platform.manage`: `{ values, defaults, limits, retention_options, branding: { slot: { name, mime, size } \| null }, updated_at }` |
| PATCH | `/settings/platform` | `platform.manage`, parcial: `audit_retention_months` (1, 3, 6, 12, 24, 0 = sempre), `lockout_threshold` (3–20), `lockout_base_minutes` (1–60), `lockout_max_minutes` (≥ inicial; `below_base`), `password_min_length` (8–64), `password_require_mixed_case`, `password_require_symbol`, `platform_name` (até 40), `panorama_enabled` (§26.2; padrão `true`; `false` tira o Panorama de todos e o `GET /executive` responde 403 `PANORAMA_DISABLED`; auditado). Erros por campo: `too_small`, `too_large`, `invalid_type`, `invalid_option`, `required`, `too_long`, `unknown_field`. `dry_run: true` → `{ dry_run, audit_to_delete }` sem gravar |
| POST/DELETE | `/settings/platform/branding/{slot}` | `platform.manage`: multipart `file` (PNG, JPG, WebP, SVG sem conteúdo ativo; ICO só no `favicon`; até 1 MB) → configurações; erros em `file`: `required`, `empty_file`, `file_too_large`, `unsupported_type`, `type_mismatch`, `unsafe_svg`; `slot`: `invalid_slot` / remover |
| POST | `/settings/platform/purge-audit` | `platform.manage`: aplica a retenção agora → `{ removed }` (ou `{ removed: 0, skipped: true }` com "manter sempre") |
| GET/PATCH | `/settings/table-column-labels` | Nomes das colunas das tabelas para todos (§44). GET: qualquer pessoa logada → `{ labels: { tabela: { coluna: nome } } }` (só os nomes; um texto para os três idiomas). PATCH (`platform.manage`) `{ table_id, labels: { coluna: nome } }` troca os nomes **de uma tabela** e devolve o mapa inteiro: nome sem espaços nas pontas, até 40; vazio = o nome do sistema; `labels: {}` tira a tabela. Ids seguros (letra + letras, números, `_`, `-`, até 64); até 80 colunas por tabela, 100 tabelas. Erros: `fields.table_id` (`required`, `invalid_format`, `too_many`), `fields.labels` (`invalid_type`, `invalid_format`, `too_long`, `too_many`). Histórico `platform_settings.update` com os nomes da tabela antes/depois. O `PATCH /settings/platform` recusa `table_column_labels` (`unknown_field`) |
| GET/PUT | `/settings/dependency-areas` | `settings.manage`: Dependências por área (§42) → `{ areas[{ key, name, user_ids, users[UserSummary] }], configured, candidates[UserSummary] }` (sem configuração salva, `configured: false` e a área TI vem de `it_people`; candidatos: usuários ativos, até 500). PUT troca a lista inteira `{ areas: [{ key?, name, user_ids }] }`: a área `ti` é obrigatória (renomeável); área nova sem `key` ganha uma pelo nome; até 20 áreas, nome até 40, até 50 pessoas por área, uma pessoa numa área só. Erros em `fields.areas`: `invalid_type`, `too_many`, `ti_required`, `name_required`, `name_too_long`, `duplicate_name`, `too_many_people`, `duplicate_person`, `invalid_option` (usuário inexistente). A TI é espelhada em `it_people`; histórico `platform_settings.update` com "Área: nomes". O `PATCH /settings/platform` recusa `it_people` e `dependency_areas` (`unknown_field`) |
| GET/PUT | `/settings/it-people` | `settings.manage` — **compatibilidade**: as pessoas da área TI → `{ user_ids, users[UserSummary], candidates[UserSummary] }`; PUT `{ user_ids }` troca só a TI (até 50; ids inexistentes → `user_ids: invalid_option`; quem entra sai da área onde estava); no histórico como `platform_settings.update` com os nomes. Prefira `/settings/dependency-areas` |
| GET/PUT | `/auth/preferences/{key}` | preferências da **própria pessoa** (sem auditoria): `{ key, value }`, `value` null = padrão; PUT `{ value }` (null volta ao padrão). Chaves `project_filter.<tela>` (`kanban`, `planning`, `plan`, `timeline`, `tasks`, `reports`, `executive`) com `{ statuses: [planning\|active\|paused\|completed\|cancelled], members_only }` (vazio = todos); e `table_layout.<tabela>` (id da tabela: `[a-z0-9][a-z0-9_-]{0,63}`, ex.: `task-list`) com o desenho da tabela (§54), campos opcionais `{ columns: { <coluna>: boolean }, widths: { <coluna>: inteiro 40–2000 }, row_actions: { <ação>: boolean }, labels: { <coluna>: texto 1–60, sem espaços nas pontas } }` (ids `[A-Za-z0-9_.-]{1,64}`, até 80 por mapa; campo ausente = parte ainda não gravada; o PUT substitui o desenho inteiro). Erros `key: invalid_option`, `value: required`, `value.statuses: invalid_option\|invalid_type`, `value.members_only: invalid_type`, `value.<campo>: unknown_field`; no desenho, `value.<mapa>: invalid_type\|too_many\|invalid_format`, `value.widths.<coluna>: invalid_type\|too_small\|too_large`, `value.labels.<coluna>: invalid_type\|too_short\|too_long`, `value.columns\|row_actions.<id>: invalid_type` |
| GET | `/auth/password-policy` | quem está logado: `{ min_length, max_length, require_letters_numbers, require_mixed_case, require_symbol }` |

Senhas (`POST /users`, `POST /users/{id}/password`, `POST /auth/password`) seguem a política: além de `too_short`, `too_long` e `weak_password`, podem voltar `needs_mixed_case` e `needs_symbol`. O bloqueio de login (`ACCOUNT_LOCKED`) segue as tentativas e os tempos configurados. Auditoria: `platform_settings.update` (antes/depois), `platform_settings.branding_update/branding_remove` e `audit_log.purge` (rotina diária às 03:45 ou "Limpar agora").

## Endpoints — Empresas (§46)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/companies` | qualquer pessoa autenticada: empresas **ativas**, por nome → `[{ id, name, short_code, active, created_at, updated_at }]`. `include_inactive=true` com `platform.manage`: também as inativas e `project_count`, `demand_count` (demandas internas) e `usage_count`; sem a permissão, o parâmetro é ignorado |
| POST | `/companies` | `platform.manage`: `{ name*, short_code?, active? }` — nome até 120, único sem diferença de maiúsculas (`409 COMPANY_NAME_IN_USE`); sigla até 10 (`A-Z 0-9 . & -`), gravada em maiúsculas; erros em `fields`: `required`, `too_long`, `invalid_format`, `invalid_type` |
| PATCH | `/companies/{id}` | `platform.manage`, parcial: `name`, `short_code` (`''` limpa), `active`. **Sem exclusão**: `active: false` tira a empresa das opções (os registros que já a usam continuam com ela). `404 COMPANY_NOT_FOUND` |

- **Projeto:** `company_id` em `POST/PATCH /projects` (empresa ativa). Obrigatória ao criar quando existe alguma empresa ativa (`fields.company_id = required`); inativa ou inexistente → `invalid_option`; `null` limpa só quando não há empresa ativa. `GET /projects[/{id}]` traz `company: { id, name, short_code } | null`.
- **Tarefas e demandas:** todo resumo/detalhe de tarefa traz `company` — a do projeto ou, na demanda interna, a dela. `POST /demands` aceita `company_id` (mesma regra do projeto); `PATCH /tasks/{id}` da demanda interna troca `company_id`; na tarefa de projeto o campo é ignorado (herda do projeto). `GET /tasks` e `GET /demands` filtram por `company_id` (id ou `none`; no `GET /demands`, vários separados por vírgula — §51).
- Histórico: `company.created` e `company.updated` (nome, sigla, ativa); a empresa entra no histórico do projeto e da demanda como `company`.

## Tokens de API
Além do cookie de sessão (navegador), a API aceita **token de API pessoal**: `Authorization: Bearer kb_pat_…` (criado em Minha conta → Tokens de API). Com o token, o cookie é ignorado e o header de CSRF não é exigido. Token inválido, vencido, revogado ou de pessoa desativada → 401 `API_TOKEN_INVALID`. Operações de navegador (criar/revogar tokens, trocar senha, sair, sessões) → 403 `TOKEN_NOT_ALLOWED`.

```bash
curl -H "Authorization: Bearer kb_pat_..." https://kamban.empresa.com/api/v1/tasks?perPage=50
```

| Método | Rota | Descrição |
|---|---|---|
| GET/POST | `/auth/tokens` | os meus tokens (sem o valor) / criar (`api_tokens.create`): `{ name*, expires_in_days*: 30\|90\|365\|0 }` → resposta com `token` (só aqui); `API_TOKEN_LIMIT` (20 ativos) |
| DELETE | `/auth/tokens/{id}` | revogar um meu; de outra pessoa → 404 `API_TOKEN_NOT_FOUND` |
| POST | `/auth/tokens/{id}/reveal` | **ver de novo** um token meu e não revogado (vencido pode) (só no navegador: com token → `TOKEN_NOT_ALLOWED`) → resposta com `token`; de outra pessoa → 404; revogado ou criado antes de guardar o valor → 409 `API_TOKEN_NOT_REVEALABLE`. Histórico `api_token.revealed`. A lista traz `revealable` |
| GET/DELETE | `/settings/api-tokens[/{id}]` | `integrations.manage`: todos os tokens (com `user`) / revogar qualquer um |

Auditoria: `api_token.created` (nome, prefixo, prazo — nunca o valor) e `api_token.revoked`.

## Endpoints — Demandas internas (§45)

Tarefas sem projeto, pedidas a uma pessoa (o **responsável**), que as distribui à equipe dela (as outras pessoas da mesma área em Dependências por área). A demanda **é uma tarefa** (mesmo `id`, detalhe em `GET /tasks/{id}`, comentários, anexos e histórico pelas rotas de tarefa), numerada `DEM-n`, com `project: null` e `demand: { status, owner, due_at, opened_at }` (no detalhe, também `actions`: `{ assign, start, pass, conclude, validate, return }` de quem consulta). O mesmo fluxo vale para a **tarefa de projeto com `demand_owner_id`** (ela mantém o `project`). Regras em [regras-de-negocio.md §45](regras-de-negocio.md#45-demandas-internas-e-o-responsável-que-recebe-e-distribui); decisão no ADR-057.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/demands` | abre (`tasks.create`): `{ task_type_id, title, demand_owner_id, area_id, description?, priority_id?, custom_values? }` — `custom_values` = campos do tipo por nome técnico, com as regras de `POST /tasks` (padrões dos visíveis que não vieram; obrigatórios sempre e do status em que nasce; erros `fields["custom_values.<nome>"]` = `required`, `unknown_field`, `invalid_option`… e `details.status`); `demand_owner_id` = qualquer pessoa ativa com `tasks.view` (`invalid_option` se não); `area_id` = departamento que pede (área ativa). Nasce **Sem atribuir**, sem executor e sem prazo (campos de fluxo enviados aqui são ignorados); avisa o responsável (`demand_received`). 201 com o detalhe |
| GET | `/demands` | caixa (`tasks.view`): `box` = `received` (sou o responsável), `assigned` (executo), `requested` (pedi) ou `all` (**Todas**: todas as demandas — só com `projects.view_all`; sem ela, `403 FORBIDDEN`) — obrigatório; `status` = passos separados por vírgula (`unassigned`, `assigned`, `in_progress`, `to_validate`, `done`); `owner_id` (responsável) e `assignee_id` (quem executa) filtram as pessoas; `company_id` filtra pela empresa (§46; `none` = sem empresa); `project_id` filtra pelo projeto (`internal` = as demandas internas); `priority_id`, `urgency` (`high`, `medium`, `low`, `none`) e `search` (título ou código) são os outros filtros da Caixa de entrada. **Várias opções (§51):** `owner_id`, `assignee_id`, `company_id`, `project_id` e `priority_id` aceitam um valor ou vários separados por vírgula (cada id validado; `internal` combina com projetos, ex. `project_id=internal,<id>`) — "ou" dentro do filtro, "e" entre filtros; um valor só continua valendo. Mais recentes primeiro, até 100 por página. Inclui as tarefas de projeto com responsável. **`meta.counts`** = `{ unassigned, assigned, in_progress, to_validate, done }`: quantas há em cada passo **com os mesmos filtros**, sem a paginação (os números da Caixa de entrada com filtro; ADR-065) |
| GET | `/demands/overview` | `{ counts: { received, assigned, requested } }` com o total por passo, `pending` (o selo da aba Caixa de entrada e do menu Tarefas: `received.unassigned` + `assigned.assigned` + `assigned.in_progress` + `requested.to_validate`) e `team: [{ user, open_count, estimated_hours }]` — a carga das outras pessoas da área de quem consulta e de quem executa o que ela recebeu (atribuídas + em andamento). Com `projects.view_all`, também `counts.all` (todas as demandas) e `all_team` (Carga das equipes: todas as pessoas com demandas atribuídas ou em andamento, no mesmo formato de `team`); sem ela, as duas chaves não vêm |
| GET | `/demands/owners` | responsáveis possíveis (`tasks.create`): pessoas ativas, `search` por nome/e-mail, até 500 |
| GET | `/demands/{id}/team` | quem pode receber (diálogos Atribuir e Passar a…): o responsável e quem tem `projects.view_all` veem a equipe do responsável, ele incluído; quem executa, a mesma lista sem ele; fora de área, as pessoas ativas. Outros: `FORBIDDEN` |
| POST | `/demands/{id}/assign` | o responsável ou quem tem `projects.view_all`, em qualquer demanda (Sem atribuir, Atribuída ou Em andamento; o histórico guarda quem fez): `{ assignee_id, due_at, estimated_hours? }` — `due_at` = data e hora ISO (obrigatório); estimativa ausente mantém, `null` limpa; fora da equipe `not_in_team`. Trocar a pessoa volta para Atribuída; histórico `task.demand_assigned`/`task.demand_reassigned`; avisa quem recebe (`assigned`) |
| POST | `/demands/{id}/start` | quem executa: Atribuída → Em andamento (`task.demand_started`) |
| POST | `/demands/{id}/pass` | quem executa: `{ assignee_id, comment }` (comentário obrigatório; `same_assignee`, `not_in_team`) → Atribuída com a outra pessoa; quem passou continua vendo; avisa quem recebe e o responsável (`demand_passed`); `task.demand_passed` com a nota |
| POST | `/demands/{id}/conclude` | quem executa: `{ comment }` (o que foi entregue, obrigatório) → Para validar; avisa quem pediu e o responsável (`demand_concluded`) |
| POST | `/demands/{id}/validate` | quem pediu: Para validar → Concluída (`demand_validated` para quem executa e o responsável) |
| POST | `/demands/{id}/return` | quem pediu: `{ comment }` (obrigatório) → Em andamento (`demand_returned`) |

- Ação fora do papel → `FORBIDDEN`; fora do passo → **409 `DEMAND_STATE_CONFLICT`**; demanda que a pessoa não vê → `TASK_NOT_FOUND`.
- **Na API de tarefas:** `GET /tasks` aceita `kind` (`project` = tarefas de projeto, inclusive com responsável; `demand` = demandas internas) e `mine=true` ("Minhas tarefas": atribuídas a quem consulta e as demandas — internas ou de projeto — que ela pediu ou recebeu). `POST/PATCH /tasks` aceitam `demand_owner_id` (liga o fluxo na tarefa de projeto; `null` desliga; precisa poder atribuir no projeto). Com o fluxo ligado, `status_id`, `assignee_id`, `due_date` e `estimated_hours` só mudam pelo fluxo (`fields.<campo> = demand_flow`), e `POST /tasks/{id}/move` também recusa. Na demanda interna, o `PATCH` só muda título, descrição, tipo, prioridade, departamento, urgência e `custom_values` (como na tarefa: obrigatórios do status atual; trocar o tipo pede os do novo).
- **A caixa de sistema** (projeto `kind = 'demands'`) não aparece em `GET /projects` (nem nos botões de filtro), no Kanban de todos (`GET /board`), em `/executive`, `/project-task-counts` e `/project-covers`; em `/reports`, `/dependencies` e `/team-activity` as demandas internas entram como um bloco com `kind: 'demands'` (ver acima); `GET/PATCH/DELETE /projects/{id}` e as rotas do projeto respondem `PROJECT_NOT_FOUND` para ela.

## MCP (conectar o Claude)
Servidor **MCP** (Model Context Protocol) em **`POST /api/mcp`** (fora de `/api/v1`), para o Claude gerenciar o Avanza em nome de uma pessoa — projetos, tarefas, Kanban, Timeline, Gestão de projetos, configurações, usuários e integrações. Transporte "Streamable HTTP" **sem estado** (protocolo `2025-11-25`, `2025-06-18` ou `2025-03-26`; JSON-RPC 2.0, lote aceito): cada `POST` leva uma mensagem e recebe a resposta em JSON; só notificações → **202** sem corpo. Sem sessão (`Mcp-Session-Id`) nem fluxo do servidor: `GET`/`DELETE` → **405** (`Allow: POST`). Código em `backend/src/mcp/` (protocolo, validação dos argumentos, catálogo) e `backend/src/http/mcp.js` (transporte).

- **Acesso:** só com **token de API** (`Authorization: Bearer kb_pat_…`) — o cookie do navegador não vale. Sem token/inválido/vencido/revogado → **401** com `WWW-Authenticate: Bearer`. As ferramentas agem como a pessoa do token, com as permissões do perfil e a regra de acesso a cada projeto; o histórico registra a pessoa, o `User-Agent` do cliente e o correlation id (header `X-Correlation-Id` em toda resposta).
- **Transporte:** header `Origin` de outro endereço → **403**; `MCP-Protocol-Version` desconhecida → **400**; JSON inválido → **400** com o erro `-32700`; corpo até 1 MB. O limite por IP de `/api/` vale aqui.
- **Métodos:** `initialize` (só a capacidade `tools`; `instructions` explicam o produto ao modelo), `ping`, `tools/list`, `tools/call`. Outros → `-32601`.
- **Resultado de ferramenta:** `content: [{ type: "text", text: "<JSON>" }]`. Erro de validação, permissão ou regra volta como resultado com `isError: true` e o texto `{ "error": { code, message, details } }` (os mesmos códigos da API — ex.: `VALIDATION_ERROR` com `details.fields`, inclusive `unknown_field` para argumento que a ferramenta não tem); ferramenta desconhecida → erro do protocolo `-32602`.

| Grupo | Ferramentas (argumentos em snake_case, como a API) |
|---|---|
| Conta e notificações | `whoami`, `list_notifications` (`unread_only`), `mark_notification_read`, `mark_all_notifications_read` |
| Projetos | `list_projects` (`urgency`, `area_id`, `parent_id`), `get_project`, `create_project`/`update_project` (`urgency`, `area_id` e `parent_id`; `null` limpa/solta), `archive_project`, `unarchive_project`, `delete_project`, `transfer_project_ownership`, `get_project_history`, `list_project_members`, `find_member_candidates`, `add_project_member`, `update_project_member` (papel `it` = Responsável TI), `remove_project_member`, `list_project_files`, `delete_project_file` |
| Tarefas | `list_tasks` (filtros da `GET /tasks`; `categories` em lista; `urgency`, `area_id`, `in_report`, `it_visible` e `kind` — Com/Sem projeto, §45; resumos enxutos com `urgency`, `area`, `in_report`, `it_visible`, `pinned`, `pinned_mine` e, na demanda, `demand`), `get_task`, `create_task`, `update_task` (`urgency`, `area_id` e `demand_owner_id` — §45 — em ambos; `null` limpa; `plan_group_id` põe a tarefa numa etapa da Gestão como linha nova — no `update_task`, só sem elemento), `move_task`, `set_task_in_report` (informe do projeto), `set_task_it_visible` (Visível para TI, §36), `set_task_pinned` (fixar no topo da Lista, §50; `for`: `everyone` — padrão — ou `me`, só para quem usa o token, §55), `delete_task`, `fork_task`, `list_task_comments`, `add_task_comment`, `update_task_comment`, `delete_task_comment`, `list_task_attachments`, `delete_task_attachment`, `get_task_history`, `get_task_relations`, `link_tasks`, `unlink_tasks` |
| Kanban e planejamento | `get_board` (`limit_per_column`, padrão 50), `get_board_all_projects` (`project_ids` opcional), `get_backlog` (`limit`, padrão 100), `rank_backlog_task`, `list_sprints`, `create_sprint`, `update_sprint`, `reorder_sprints`, `delete_sprint` |
| Timeline | `get_timeline` (tarefas enxutas, dependências com conflito, marcos e sprints), `list_milestones`, `create_milestone`, `update_milestone`, `delete_milestone` |
| Ficha do projeto | `get_project_brief` (resumo do Responsável TI: objetivo, tarefas dele e itens dele — §33), `get_project_charter` (objetivo geral, itens com estado calculado, completude e resumo; tarefas das funcionalidades enxutas), `update_project_charter` (objetivo geral), `create_charter_item`, `update_charter_item`, `reorder_charter_items`, `delete_charter_item`, `list_charter_measurements`, `add_charter_measurement` |
| Relatórios | `get_report`, `list_report_tasks` (as tarefas por trás de um indicador, `metric`), `get_executive_dashboard` (painel executivo; `executive.view`) |
| Gestão de projetos | `get_plan` (quadro enxuto: grupos numerados com totais, status, recursos, colunas, dependências e elementos com subelementos; `group_id`, `include_subitems`), `get_plan_item`, `get_plan_item_history`, `get_plan_report` (saúde do projeto), `create_plan_group`/`update_plan_group`/`move_plan_group`/`duplicate_plan_group`/`delete_plan_group`, `create_plan_item`/`update_plan_item`/`move_plan_item`/`duplicate_plan_item`/`delete_plan_item`, `set_plan_item_value` (coluna personalizada), `bulk_update_plan_items`/`bulk_move_plan_items`/`bulk_duplicate_plan_items`/`bulk_delete_plan_items` (até 200), `import_plan_items` (até 500 linhas, por nome), `link_plan_items`/`delete_plan_link`, `update_plan_settings` (regra de dependência), `create_plan_status`/`update_plan_status`/`delete_plan_status`, `create_plan_resource`/`update_plan_resource`/`delete_plan_resource`, `list_plan_updates`/`list_plan_mention_candidates`/`add_plan_update`/`edit_plan_update`/`delete_plan_update`/`delete_plan_file`, `list_plan_journal`/`add_plan_journal_entry`/`update_plan_journal_entry`/`delete_plan_journal_entry`, `list_plan_issues`/`create_plan_issue`/`update_plan_issue`/`delete_plan_issue`, `save_plan_baseline`/`clear_plan_baseline`, `create_plan_column`/`update_plan_column`/`change_plan_column_type` (`dry_run`)/`duplicate_plan_column`/`delete_plan_column` |
| Documentação | `search_docs`, `list_recent_doc_pages`, `list_doc_modules`, `list_doc_spaces` (com o `module` de cada espaço), `get_doc_space` (pela chave), `create_doc_space` e `update_doc_space` (aceitam `module_id`; `null` = Sem módulo), `delete_doc_space`, `get_doc_page`, `create_doc_page`, `get_doc_draft`, `save_doc_draft`, `publish_doc_page`, `discard_doc_draft`, `move_doc_page`, `delete_doc_page`, `list_doc_versions`, `get_doc_version`, `restore_doc_version` — o conteúdo vai e volta em **Markdown** (`content_markdown`, convertido de/para o JSON do editor por `domain/doc-markdown.js`: títulos, listas aninhadas e de tarefas, tabelas, código, citações, destaques `> [!NOTE]`, `[TOC]`, imagens já enviadas) |
| Configuração | `get_task_settings` (status, prioridades, áreas, tipos e tags ativos), `get_task_type`, `list_statuses`/`create_status`/`update_status`/`delete_status`/`reorder_statuses`, `list_priorities`/`create_priority`/`update_priority`/`delete_priority`/`reorder_priorities`, `list_areas`/`create_area`/`update_area`/`delete_area`/`reorder_areas` (áreas responsáveis, sem padrão), `list_companies` (empresas do grupo, §46; `include_inactive` com `platform.manage`), `list_task_types`/`create_task_type`/`update_task_type`/`delete_task_type`/`reorder_task_types`/`set_task_type_fields`/`get_task_type_history`, `list_custom_fields`/`get_custom_field`/`create_custom_field`/`update_custom_field`/`delete_custom_field`/`add_custom_field_option`/`get_custom_field_history`, `create_tag`/`update_tag`/`delete_tag` (`settings.manage` para alterar) |
| Usuários e perfis | `list_users`, `get_user`, `create_user` (de preferência com `send_invite`), `update_user`, `set_user_status`, `resend_user_invite`, `reset_user_password`, `get_user_history`, `list_permissions`, `list_roles`, `get_role`, `create_role`, `update_role`, `set_role_permissions`, `delete_role`, `get_role_history` (regras anti-escalonamento valem) |
| Plataforma e integrações | `list_audit_logs`, `get_platform_settings`/`update_platform_settings` (`dry_run`)/`purge_audit_logs`, `get_email_settings`/`update_email_settings` (sem a senha do SMTP)/`send_test_email`/`get_email_outbox`, `list_webhooks`/`list_webhook_events`/`create_webhook`/`update_webhook`/`delete_webhook`/`rotate_webhook_secret`/`test_webhook`/`list_webhook_deliveries`/`redeliver_webhook`, `list_api_tokens` |

Fora do MCP, de propósito: envio de arquivos (anexos, arquivos do projeto e da Gestão, foto, logos, ícones — o MCP só fala JSON; as listas trazem a `url` para baixar com o mesmo token), a própria senha, sessões e tokens (só no navegador, inclusive revogar o token de outra pessoa), a senha do SMTP e o "enviar a fila agora" do e-mail (a rotina envia a cada minuto). Cada ferramenta tem o mesmo controle de acesso da rota equivalente: o que a pessoa do token não pode fazer na tela volta como `FORBIDDEN`.

Conectar o **Claude Code** (o comando aparece em Minha conta → Tokens de API ao criar o token):
```bash
claude mcp add --transport http avanza https://avanza.empresa.com/api/mcp --header "Authorization: Bearer kb_pat_..."
```
**Claude Desktop** (`claude_desktop_config.json`), pela ponte `mcp-remote` (precisa do Node):
```json
{ "mcpServers": { "avanza": { "command": "npx", "args": ["-y", "mcp-remote", "https://avanza.empresa.com/api/mcp", "--header", "Authorization:${AVANZA_AUTH}"], "env": { "AVANZA_AUTH": "Bearer kb_pat_..." } } } }
```
Conectores do claude.ai (web/celular) exigem OAuth — fica para a evolução do SSO.

## Tempo real
Conexão SSE servida pela própria API em `/api/realtime` (fora de `/api/v1`; mesmo protocolo do PocketBase, que o web já usava): o `GET` abre o fluxo e o primeiro evento, `PB_CONNECT`, traz o `clientId`; o `POST /api/realtime` `{ clientId, subscriptions }` define os tópicos e exige o **cookie de sessão** e o header `X-Requested-With: kamban` (401 sem sessão, 403 sem o header ou se o `clientId` for de outra pessoa, 404 se o `clientId` não existe nesta instância).

- Tópicos: `project:{id}` (só projetos que a pessoa vê) e `user:{id}` (só o dela); qualquer outro é descartado sem erro. Um sinal de vida (`kamban_keepalive`, que não é tópico) chega a cada 3 min.
- Evento: nome = tópico; dados `{ collection, action: create|update|delete, id, project_id, task_id, item_id }` — só identificadores. Coleções: tarefas, comentários, anexos, relações, sprints, marcos, ficha do projeto (ficha, itens e medições), projeto e membros, todo o quadro da Gestão e notificações.

## Endpoints — Webhooks
| Método | Rota | Descrição |
|---|---|---|
| GET/POST | `/settings/webhooks` | `integrations.manage`: lista (sem o segredo) / cria `{ name*, url*, events*, active }` → resposta com `secret` (só aqui). Erros em `url`: `invalid_url`, `insecure_url`, `blocked_host`, `too_long`; em `events`: `required`, `invalid_option` |
| GET | `/settings/webhooks/events` | catálogo `{ events, groups }` (assinar `grupo.*` = todos do grupo) |
| PATCH/DELETE | `/settings/webhooks/{id}` | edita (parcial; religar zera as falhas) / exclui com as entregas; `WEBHOOK_NOT_FOUND` |
| POST | `/settings/webhooks/{id}/rotate-secret` | novo segredo → `{ secret }` |
| POST | `/settings/webhooks/{id}/test` | envia `webhook.ping` na hora → a entrega (`status`, `response_status`, `error`, `duration_ms`) |
| GET | `/settings/webhooks/{id}/deliveries` | 50 entregas mais recentes |
| POST | `/settings/webhook-deliveries/{id}/redeliver` | reenvia agora, do zero; `WEBHOOK_DELIVERY_NOT_FOUND` |

Corpo de cada `POST`: `{ id, event, occurred_at, actor: { id }, entity: { type, id }, data, previous }`. Cabeçalhos: `X-Kamban-Event`, `X-Kamban-Delivery`, `X-Kamban-Timestamp` (segundos) e `X-Kamban-Signature: sha256=<hex>` = HMAC-SHA256 do texto `"{timestamp}.{corpo}"` com o segredo. Para conferir: recalcule com o corpo **cru** recebido, compare em tempo constante e recuse timestamps com mais de 5 minutos. Auditoria: `webhook.created/updated/deleted/secret_rotated` e `webhook.disabled` (automático). Rotina `kamban_webhooks` a cada minuto.

## Endpoints — E-mail (integrações)
| Método | Rota | Descrição |
|---|---|---|
| GET/PATCH | `/settings/email` | `integrations.manage`: `{ values: { enabled, host, port, username, tls, sender_name, sender_address, app_url }, has_password }`. PATCH parcial; ligado exige `host`, `sender_address`, `app_url` (`required`); `password` vazia mantém, `null` remove; erros `invalid_format`, `invalid_email`, `invalid_url`, `too_small`/`too_large` (porta), `unknown_field` |
| POST | `/settings/email/test` | envia na hora (para quem pediu ou `{ to }`) → `{ sent, to }`; `EMAIL_NOT_CONFIGURED` (409), `EMAIL_SEND_FAILED` (502, `details.reason`) |
| GET | `/settings/email/outbox` | `{ counts: { pending, sent, failed }, recent: [...] }` (20 mais recentes; sem o corpo) |
| POST | `/settings/email/outbox/flush` | envia a fila agora → `{ sent, failed, retrying }` (`busy` se a rotina já está enviando; `skipped` com o envio desligado) |
| POST | `/auth/password-reset/request` | **público**: `{ email }` → `{ requested: true }` sempre |
| GET | `/auth/password-reset/check?token=` | **público**: `{ valid, state: valid\|used\|expired\|invalid, purpose: reset\|invite, name, policy }` |
| POST | `/auth/password-reset/confirm` | **público**: `{ token, password }` → `{ changed, purpose }`; `RESET_TOKEN_INVALID` (400); `password` pela política |
| POST | `/users/{id}/invite` | `users.create`: reenvia o convite; `USER_ALREADY_ACTIVE` (409), `EMAIL_NOT_CONFIGURED` |

`POST /users` aceita `send_invite: true` (sem `password`; exige o envio ligado). `PATCH /users/{id}` aceita `email_notifications` (a própria pessoa), e o usuário tem `email_notifications` na resposta. **Página inicial (§38):** `PATCH /users/{id}` aceita `home_page` — `""` (automática), `/tracking`, `/projects`, `/projects/ongoing`, `/projects/finished`, `/projects/archived`, `/kanban` ou `/docs` (senão `invalid_option`); exige `users.edit`, também para a própria; auditada em `user.updated`. Com o Panorama desligado (§26.2), mudar para `/tracking` = `panorama_disabled` (quem já o tinha guarda o valor). O usuário (inclusive em `GET /auth/me`) sai com `home_page` (padrão `""`). `GET /platform` ganhou `password_reset` (envio de e-mail ligado). Auditoria: `email_settings.update` (sem a senha; `password_changed`), `email_settings.test_sent`, `auth.password_reset_requested`, `auth.password_reset`, `auth.invite_accepted`, `user.invited`. Rotina `kamban_email_outbox` a cada minuto.

## Exemplo
```bash
curl -c jar -X POST http://127.0.0.1:8090/api/v1/auth/login \
  -H 'Content-Type: application/json' -H 'X-Requested-With: kamban' \
  -d '{"email":"admin@kamban.local","password":"***"}'
curl -b jar 'http://127.0.0.1:8090/api/v1/users?perPage=10&sort=-created_at'
```

## Próximos endpoints (diretriz §26)
todos os módulos do MVP já têm API; novas rotas seguem as mesmas convenções.
