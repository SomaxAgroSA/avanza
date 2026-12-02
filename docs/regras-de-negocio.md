# Regras de negócio — fluxo de trabalho

Como as tarefas andam no Avanza: status, datas de início e conclusão, transições, limite WIP e Kanban.
Quem pode fazer cada ação está em [permissions.md](permissions.md); as decisões técnicas, em [decisions.md](decisions.md) (ADR-011 e ADR-015).

## 1. Status e categorias

Os status são **globais** (valem para todos os projetos) e configurados em **Configurações → Status**: nome, cor, ordem (a ordem das colunas do Kanban), padrão, ativo, limite WIP e transições permitidas.

Cada status pertence a uma **categoria**, que diz ao sistema o que aquela etapa significa:

| Categoria | Significado | Exemplos no fluxo padrão |
|---|---|---|
| Backlog | ideia ou pedido ainda não planejado | Backlog |
| A fazer | planejada, aguardando início | Triagem, Análise, Priorizado |
| Em andamento | em execução | Desenvolvimento, Homologação, Produção |
| Concluída | encerrada com entrega | Concluído |
| Cancelada | encerrada sem entrega | Cancelado |

O **tipo** da tarefa (Bug, Melhoria…) não influencia o andamento: ele define apenas os campos da tarefa.

## 2. Início e conclusão da tarefa

Não existe botão "iniciar" ou "concluir": a tarefa é iniciada ou concluída **ao mudar de status**, arrastando o card no Kanban ou escolhendo o status na tarefa. O sistema preenche as datas sozinho, pela categoria do status de destino:

| A tarefa entra num status da categoria… | Efeito |
|---|---|
| **Em andamento** | grava **Iniciada em** — só na primeira vez; não é apagada depois |
| **Concluída** ou **Cancelada** | grava **Concluída em**; se ainda não havia início, grava **Iniciada em** também |
| **Backlog**, **A fazer** ou **Em andamento**, vindo de uma encerrada (reabrir) | limpa **Concluída em** (Iniciada em permanece) |
| Criada direto num status | mesmas regras (criada em "Concluído" já nasce iniciada e concluída) |

As datas aparecem em **Propriedades** da tarefa e toda troca de status fica no **histórico** (quem, quando, de → para).

Para mudar o que conta como "iniciada" ou "concluída", altere a **categoria** do status em Configurações → Status. Exemplo: se "Produção" já significa entrega, coloque-o na categoria Concluída. Atenção à ordem: mover de um status encerrado para um aberto (ex.: de "Concluído" para "Produção", que no padrão é Em andamento) **reabre** a tarefa.

## 3. Transições permitidas

Cada status pode restringir para onde a tarefa vai a partir dele (campo **Pode ir para**):

- vazio = pode ir para **qualquer** status;
- preenchido = só para os status listados (permanecer no mesmo status sempre é possível).

A regra vale em **toda** troca de status — no Kanban, na página da tarefa, no painel lateral e pela API (erro `TRANSITION_NOT_ALLOWED`). No Kanban, durante o arraste, as colunas proibidas aparecem esmaecidas.

Na tarefa (formulário **Editar**, troca rápida na página da tarefa e no painel do Kanban), a lista de status mostra **só o status atual e os destinos permitidos** (ex.: "Redesenvolver" que só vai para "Homologação" lista apenas os dois). Se o status atual não tem nenhum destino configurado, **todos** aparecem. Na criação, todos aparecem.

## 4. Limite WIP

Cada status pode ter um **limite WIP** (máximo de tarefas na coluna; vazio ou 0 = sem limite). O limite é um **alerta**, não um bloqueio:

- a contagem aparece como `3/5` no cabeçalho da coluna: amarela no limite, vermelha acima dele;
- ao mover uma tarefa para uma coluna que passa do limite, aparece um aviso — o time decide se segue.

## 5. Kanban

- Colunas = status **ativos**, na ordem configurada. A ordem dos cards dentro da coluna é manual (arrastar) e vale para todos.
- Colunas das categorias Concluída/Cancelada mostram as 30 tarefas encerradas mais recentes; as demais mostram tudo.
- Mover um card é uma troca de status: segue as seções 2 a 4, notifica o responsável e o criador e grava o histórico. Reordenar dentro da mesma coluna não gera histórico.
- Criação rápida (+ na coluna): a tarefa nasce no status da coluna. Se o tipo tiver campo obrigatório sem valor padrão, a criação continua no formulário completo.
- Filtros, busca e raias (por responsável, prioridade ou tipo) só mudam a visualização.
- **Etapas:** o filtro de escolha múltipla mostra só as colunas escolhidas (ex.: só Concluído); sem escolha, todas. "Limpar filtros" traz todas de volta.
- **Recolher coluna:** o botão no cabeçalho deixa a coluna como uma faixa estreita com o nome na vertical e a quantidade de cards; ela continua recebendo cards soltos. Clicar na faixa (ou no botão) expande.
- **Compacto:** colunas mais estreitas (13 rem em vez de 16) e tudo menor — cabeçalhos mais baixos, texto, códigos, tags e ícones menores, a prioridade só com o ícone colorido (o nome aparece ao passar o mouse), título em até 2 linhas, sem os campos extras do tipo, até 2 tags e sem o + de criação rápida na coluna ("Nova tarefa" continua no topo).
- **Abrir a tarefa:** clicar no card abre o painel lateral; "Abrir tarefa" abre a tarefa completa (abas, checklist, comentários, anexos, relações, histórico e ações) numa janela sobre o quadro, sem sair do Kanban. Na janela, "Abrir em página inteira" leva à página da tarefa.
- **Altura fixa:** o quadro ocupa só a altura que sobra na tela, sem fazer a página rolar; sem raias, cada coluna rola por dentro (o cabeçalho fica parado); com raias, o quadro rola por dentro com o cabeçalho das colunas preso no topo.
- Colunas recolhidas e o modo compacto ficam salvos no navegador da pessoa e valem para todos os quadros (os status são os mesmos).
- Leitor do projeto e projeto arquivado: veem o quadro e comentam, mas não arrastam nem criam.

### Todos os projetos

- O seletor de projeto do Kanban tem, primeiro, **Todos os projetos** (`/kanban/all`): um quadro só com as tarefas de todos os projetos **abertos** que a pessoa vê (membro, dono ou quem vê todos os projetos); projetos arquivados ficam de fora. `/kanban` abre a última escolha (um projeto ou todos); sem escolha anterior, abre todos.
- As colunas são as mesmas (os status são globais); o total da coluna soma os projetos e valem os mesmos limites (abertas até 500 cards; encerradas, as 30 mais recentes de todos os projetos). Nas colunas abertas os cards se intercalam pela ordem manual de cada projeto (o topo de cada projeto primeiro).
- Cada card mostra a **chave do projeto** numa etiqueta, além do código.
- **Mover** segue as regras do projeto do card (seções 2, 3 e 10; leitor e quem não colabora no projeto não arrastam aquele card). A ordem manual é de cada projeto: soltar o card entre cards de outro projeto o posiciona em relação aos vizinhos **do mesmo projeto**. O **limite WIP** é por projeto, então neste quadro a coluna mostra só o total, sem limite nem alerta.
- **Filtros:** além dos de sempre, **Projeto** (escolha múltipla entre os projetos com cards no quadro); responsáveis vêm dos cards. Não há filtro de sprint (sprints são do projeto).
- **Criar:** sem criação rápida por coluna (ela precisa de um projeto); **Nova tarefa** abre o formulário completo, onde se escolhe o projeto. O botão só aparece se a pessoa pode criar em algum projeto do quadro.
- **Tempo real:** a tela assina os projetos do quadro (até 40 — os com cards primeiro; o servidor aceita 50 tópicos por conexão). Com mais projetos do que isso, a consulta periódica volta a ser a curta (15 s) para os demais não esperarem a rede de segurança.

## 6. Planejamento (backlog e sprints)

### O que aparece no Planejamento
A tela **Planejamento** de cada projeto (menu **Planejamento** ou "Abrir planejamento" na página do projeto; antes chamada "Backlog") lista **tudo que ainda não foi encerrado**:

| Categoria do status | Aparece no Planejamento? |
|---|---|
| Backlog (ideias, pedidos) | sim |
| A fazer (já analisadas/priorizadas — ex.: Triagem, Análise, Priorizado) | sim |
| Em andamento (ex.: Desenvolvimento, Redesenvolver, Homologação) | sim |
| Concluída, Cancelada | não (acompanhe no Kanban) |

O que decide é a **categoria** do status (Configurações → Status), não o nome: "Produção" marcado como Concluída fica fora; marcado como Em andamento, aparece. O filtro de status lista os mesmos status.

Cada linha mostra o status atual, a prioridade, o prazo, a estimativa e o responsável. Filtros (responsável, tipo, prioridade, tag, status) e busca só mudam a visualização.

### Priorização
- A ordem da lista é a **prioridade do time**: arraste pela alça (⋮⋮) para cima ou para baixo. A ordem vale para todos e é a mesma ordem das colunas no Kanban.
- Outras ordenações (prioridade, mais recentes, prazo, maior estimativa) servem para consulta; nelas o arraste fica desligado.
- Reordenar não gera histórico; trocar de sprint gera.

### Sprints
- Uma **sprint** agrupa as tarefas planejadas para um período: nome, objetivo e datas de início/fim (opcionais; o fim não pode ser antes do início).
- Situação: **Planejada → Ativa → Encerrada** (dá para voltar de Ativa para Planejada).
- **Quem organiza:** o gestor do projeto (ou quem tem `projects.view_all`) cria, edita, inicia, encerra, exclui e **ordena** as sprints (Subir/Descer). A ordem vale para todo o time.
- **Colocar tarefas na sprint:** arrastando a tarefa para o grupo da sprint, pelo menu da tarefa ("Planejar na sprint"), em lote (selecionando várias) ou no campo **Sprint** do formulário da tarefa. Qualquer pessoa que pode editar a tarefa pode planejá-la. A sprint precisa ser do mesmo projeto e não estar encerrada.
- A tarefa pode ter sprint em qualquer status; no Planejamento aparecem só as que ainda não foram encerradas. No Kanban há filtro por sprint.
- **Encerrar a sprint:** as tarefas dela que **não** foram concluídas nem canceladas voltam para o grupo **Sem sprint** (com registro no histórico de cada uma); as encerradas continuam registradas na sprint.
- **Excluir a sprint:** as tarefas continuam existindo, apenas ficam sem sprint (com histórico).
- Sprint aqui é **planejamento**: não há velocidade, burndown nem compromisso formal.

### Mover para outro status
- Pelo menu da tarefa (**Mover para**) ou em lote. Os destinos oferecidos são os status ativos, não encerrados, diferentes do atual e **permitidos pelo fluxo** (seção 3).
- Ir para um status "Em andamento" ganha **Iniciada em** (seção 2); a tarefa continua no Planejamento até ser concluída ou cancelada.
- Em lote, tarefas cujo fluxo não permite o destino escolhido são puladas e avisadas.

### Criação
- **Nova tarefa** no Planejamento nasce no status padrão (em geral, "Backlog"); o **+** de uma sprint cria a tarefa já planejada nela.
- Tipos com campo obrigatório sem valor padrão continuam no formulário completo (como no Kanban).

### Permissões no Planejamento
| Ação | Quem |
|---|---|
| Ver | quem vê as tarefas do projeto (inclusive leitor) |
| Priorizar, mover de status, planejar na sprint | quem edita tarefas no projeto (gestor, membro, dono) |
| Criar tarefa | quem cria tarefas no projeto |
| Criar/editar/ordenar/encerrar/excluir sprints | gestor do projeto, dono ou `projects.view_all` |
| Projeto arquivado | somente leitura |

## 7. Relacionamentos, subtarefas e fork

Tudo fica na aba **Relações** da tarefa (com a contagem no título da aba).

### Tipos de relação
Uma relação liga duas tarefas e aparece **nas duas**, cada uma do seu ponto de vista:

| Criada em A como… | Em A aparece | Em B aparece |
|---|---|---|
| A **bloqueia** B | Bloqueia B | Bloqueada por A |
| A **depende de** B | Depende de B | Dependência de A |
| A **relacionada a** B | Relacionada a B | Relacionada a A |
| A **é duplicado de** B | Duplicado de B | Duplicado em A |

- Não dá para relacionar a tarefa com ela mesma nem repetir a mesma relação (em "relacionada" e "duplicado" o sentido não importa).
- **Sem ciclos de espera:** bloqueios e dependências formam uma fila de "vem antes". Se A bloqueia B e B bloqueia C, C não pode bloquear A (nem A depender de C) — a tarefa acabaria esperando por ela mesma.
- **Bloqueada:** uma tarefa aparece com o selo **Bloqueada** (no cabeçalho, nas listas, no Kanban e no Planejamento) enquanto algo que a bloqueia — ou de que ela depende — **não estiver concluído ou cancelado**. É um aviso: não impede mover a tarefa.
- Relações entre projetos diferentes são permitidas, mas só são vistas por quem enxerga os dois projetos.
- Criar e desfazer ficam no histórico das **duas** tarefas.

### Subtarefas (pai e filho)
- Uma tarefa pode ter subtarefas: criadas na hora (título; mesmo projeto e tipo do pai) ou vinculando uma tarefa existente ("Vincular existente" / "tem como subtarefa…"). Também dá para tornar a tarefa aberta subtarefa de outra ("é subtarefa de…").
- Pai e subtarefa são sempre do **mesmo projeto**; não há ciclo (a tarefa não pode ser "avó" de si mesma) e há um limite de **5 níveis**.
- O pai mostra o progresso: **"X de Y subtarefas concluídas"** (concluídas = categoria Concluída ou Cancelada).
- A subtarefa mostra "Subtarefa de …" no cabeçalho.
- **Excluir o pai não exclui as subtarefas:** elas ficam soltas, com registro no histórico de cada uma. Concluir o pai com subtarefas abertas é permitido (o progresso mostra o que falta).

### Fork
- **Fork** cria uma nova tarefa a partir de outra, guardando a origem: a nova mostra "Fork de …" e a origem lista seus forks. O histórico registra nos dois lados.
- No momento do fork a pessoa escolhe o título, o projeto de destino (onde ela trabalha) e **o que copiar**:

| Item | Copiado por padrão? | Observação |
|---|---|---|
| Descrição | sim | |
| Tags | sim | |
| Campos do tipo | sim | campos de imagem/arquivo só junto com os anexos |
| Checklist | sim | os itens voltam a ficar **pendentes** |
| Anexos | não | os arquivos são copiados (a cópia é independente) |
| Relações com outras tarefas | não | a relação passa a existir também com o fork |

- Nunca são copiados: subtarefas, comentários, sprint, responsável e histórico. O fork nasce no status inicial (padrão) com a mesma prioridade e o mesmo tipo.
- Se a origem for excluída, o fork continua existindo (só perde a referência "Fork de").

### Permissões
| Ação | Quem |
|---|---|
| Ver relações | quem vê a tarefa |
| Relacionar / desfazer | `tasks.link` + trabalha no projeto (gestor, membro, dono) |
| Criar subtarefa | quem cria tarefas no projeto |
| Vincular/soltar subtarefa, definir pai | quem edita a tarefa |
| Fork | `tasks.fork` + trabalha no projeto de origem e pode criar no projeto de destino |
| Leitor / projeto arquivado | só consulta |

## 8. Relatórios e indicadores

Os números são calculados na hora a partir das tarefas reais (nada é digitado à mão) e a tela **sempre mostra o período considerado** e quando o cálculo foi feito.

### Quais tarefas entram
- As dos projetos que a pessoa **vê** (onde é membro/dono, ou todos com `projects.view_all`).
- As **demandas internas** (§45) que a pessoa enxerga (quem pediu, o responsável, a equipe dele, quem executa ou já executou; todas com `projects.view_all`). No detalhamento por projeto aparecem juntas sob **"Demandas internas"**; nas atrasadas e no detalhamento de um indicador, a coluna Projeto mostra "Demandas internas". Escolher um projeto no filtro as deixa de fora. A tarefa de projeto com responsável já conta no projeto dela (ajuste de 20/11/2026).
- Projetos **arquivados ficam de fora** — a não ser que o projeto arquivado seja escolhido no filtro de projeto.
- Filtros: projeto, responsável (inclusive "Minhas tarefas" e "Sem responsável"), tipo, prioridade e status. O estado dos filtros fica no endereço da página (dá para compartilhar o link).

### Período
- Atalhos: últimos 7, 30 (padrão) ou 90 dias, este mês, ou datas escolhidas (até 366 dias). Os dias são contados no **fuso de quem está vendo** (do início do primeiro dia ao fim do último).

### Situação atual ("agora" — não depende do período)
| Indicador | Definição |
|---|---|
| Abertas | status nas categorias Backlog, A fazer ou Em andamento (a dica separa backlog e a fazer) |
| Em andamento / No backlog | status nessa categoria |
| Bloqueadas | abertas com algo que as bloqueia (ou de que dependem) ainda aberto (seção 7) |
| Atrasadas | abertas com prazo **antes de hoje** (vencer hoje ainda não é atraso) |
| Bugs críticos | abertas do tipo com chave **BUG** na **prioridade mais alta** (a primeira da lista de prioridades); o nome da prioridade aparece na dica |

### No período
| Indicador | Definição |
|---|---|
| Criadas | data de criação dentro do período |
| Concluídas / Canceladas | data de encerramento dentro do período e categoria atual Concluída / Cancelada (reabrir tira a tarefa da conta) |
| Tempo até concluir (lead time) | média, das concluídas no período, do tempo entre a criação e a conclusão |
| Tempo em execução (cycle time) | média, das concluídas no período que passaram por "em andamento", do tempo entre o início e a conclusão |
| Resolução de bugs | tempo até concluir, só dos bugs concluídos no período |

- Cada média mostra **de quantas tarefas** foi calculada; sem nenhuma, aparece "—". Até 48 h o tempo aparece em horas; acima disso, em dias.

### Evolução e recortes
- **Criadas × concluídas** por dia (ou por semana em períodos acima de 62 dias).
- **Recorte** por status, prioridade, tipo, responsável ou projeto: total, abertas, atrasadas e bloqueadas (agora) e criadas, concluídas e tempo médio (no período). Ordenado pelas que têm mais abertas.
- **Atrasadas:** lista das abertas vencidas (da mais antiga, até 50), com acesso ao painel da tarefa.

### Dashboard
Mostra a situação atual e os últimos 30 dias (criadas, concluídas, tempo até concluir e a evolução), com o período à vista e o link "Ver relatórios".

### Detalhamento (clicar no indicador)
- Todo card de indicador — nos Relatórios e no Dashboard — é **clicável**: abre um painel com as tarefas que formam aquele número, com o **mesmo período, filtros e regras de acesso**. A quantidade listada é sempre a do card.
- Ao passar o mouse (ou focar pelo teclado), o card mostra **o que o indicador mede** e o convite "Ver tarefas".
- Ordem da lista: situação atual = há mais tempo abertas primeiro; atrasadas = prazo mais antigo primeiro; criadas = mais recentes primeiro; concluídas, canceladas e tempos = encerradas mais recentemente primeiro.
- Nos indicadores de tempo, cada tarefa mostra a **própria duração** (a média do card é a média dessas durações).
- Na lista, "Visualizar" abre o painel da tarefa.
- No gráfico de evolução, passar o mouse sobre um dia (ou semana) mostra as quantidades de criadas e concluídas.

### Permissões
Ver relatórios e indicadores exige `reports.view` (todos os perfis padrão têm). Os números respeitam o acesso aos projetos: ninguém vê contagens de projetos que não enxerga.

## 9. Acesso à conta

### Bloqueio por tentativas de login
- Depois de **5 senhas erradas** para o mesmo e-mail (dentro de 24 h), novas tentativas ficam **bloqueadas por 5 minutos**. Se os erros continuarem, a cada 5 novas falhas o tempo dobra (10, 20, 40 minutos), até o máximo de **60 minutos**.
- Enquanto está bloqueada, a tela de login avisa por quanto tempo esperar; a senha nem é conferida e essas tentativas não contam.
- Entrar com a senha correta (depois do bloqueio) **zera** a contagem.
- A regra vale igualmente para e-mails que não existem, para não revelar quais contas existem.
- O bloqueio de conta existente fica registrado na auditoria ("Login bloqueado por excesso de tentativas"). Além dele, há o limite de tentativas por endereço de rede (rate limit).

## 10. Campos obrigatórios por status

Cada tipo de tarefa define, campo a campo, **quando** ele precisa estar preenchido (Configurações → Tipos de tarefa → Campos do tipo):

| Configuração do campo | Quando é exigido |
|---|---|
| **Obrigatório** ligado | sempre — em qualquer status, inclusive ao criar |
| **Obrigatório nos status** (ex.: Análise, Desenvolvimento) | só quando a tarefa está (ou vai ficar) em um desses status |
| nenhum dos dois | nunca (opcional) |
| campo **oculto** | nunca (não aparece no formulário) |

- **A regra vale para o status em que a tarefa vai ficar.** Ao criar, editar ou mudar de status, a tarefa precisa ter preenchidos os campos exigidos nesse status. Exemplo: se "Parecer do analista" é exigido em Análise, a tarefa só entra em Análise com o parecer preenchido.
- **Campos de arquivo e imagem na criação:** o formulário de criação tem **Enviar arquivo/imagem** no próprio campo. Os arquivos escolhidos aparecem pelo nome (cada um sai pelo X) e são enviados **logo depois de criar a tarefa**, já ligados ao campo (fotos grandes são reduzidas antes). Campo exigido no status escolhido precisa de ao menos um arquivo escolhido (o formulário marca com * e não cria sem ele); campo de imagem só aceita imagens. Se algum envio falhar, a tarefa **continua criada** e um aviso lista os arquivos que faltaram (envie de novo no campo ou na aba Anexos). Pela API, o servidor não exige esses campos no `POST /tasks` (o anexo só existe depois da tarefa); a partir daí valem as regras acima: para salvar uma edição ou mudar para um status que exige o campo, anexe antes.
- **Depois de criada**, todo lugar que edita os campos da tarefa (editar e "Preencha para mover") oferece **Enviar arquivo/imagem** além de escolher entre os anexos que já existem.
- **Vale para toda mudança de status:** arrastar no Kanban, "Mover para" no Planejamento, troca rápida de status na tarefa, formulário completo e API.
- **Preencher e mover:** quando falta algum campo, a tela abre um pop-up só com os campos que faltam; ao salvar, grava os valores e aplica a mudança de status. Cancelar deixa a tarefa onde estava.
- **Enquanto a tarefa está num status que exige o campo, ele não pode ser apagado.** Voltando para um status que não exige, pode.
- **Não é cumulativo:** se o campo precisa continuar preenchido nos status seguintes, marque-os também (ex.: Análise, Desenvolvimento e Homologação).
- **Configuração nova vale na próxima alteração:** tarefas que já estavam num status quando a exigência foi criada passam a precisar do campo na próxima vez que forem salvas nesse status.
- Status excluído sai automaticamente da lista do campo.
- A **pré-visualização** do tipo tem "Validar como no status", que mostra (com *) o que é exigido em cada status; o formulário da tarefa marca os obrigatórios conforme o status escolhido.
- A criação rápida do Kanban leva ao formulário completo quando a coluna exige campos sem valor padrão (inclusive arquivo/imagem, escolhidos lá).
- O histórico do tipo registra onde cada campo é exigido (ex.: "Parecer do analista (Análise, Desenvolvimento)").

## 11. Tipos de tarefa traduzidos

- O **nome e a descrição** de cada tipo de tarefa podem ter tradução para **inglês** e **espanhol** (Configurações → Tipos de tarefa → Editar → Traduções).
- O texto principal do tipo é o **original em português** e continua editável como sempre. As traduções são opcionais: **em branco, a tela mostra o original**.
- Ao trocar o idioma, os tipos aparecem traduzidos **em todo o sistema** — configurações, formulários e filtros, listas de tarefas, Kanban, Planejamento, detalhe da tarefa e relatórios (inclusive o recorte por tipo e a definição de "bug").
- Os **8 tipos padrão** já vêm traduzidos (ex.: Documentação → Documentation / Documentación; Bug → Bug / Error). Se a empresa tinha alterado o nome ou a descrição de um tipo padrão, aquele texto não recebe a tradução pronta — fica para preencher.
- **Não são traduzidos:** títulos, descrições e comentários das tarefas (texto escrito pelas pessoas) e o **histórico**, que guarda o nome do tipo como era no momento (em português).
- Alterar as traduções de um tipo fica registrado no histórico do tipo.

### Prioridades com nome por idioma (pedido da coordenação, 22/11/2026)

- As **prioridades** seguem a mesma regra dos tipos: o **nome** é o original em português e pode ter versão em **espanhol** e **inglês** (Configuração → Prioridades → Editar: campos **Nome · Português (Brasil)** — obrigatório —, **Nome · Español** e **Nome · English**). Em branco, a tela mostra o original.
- Em **todo o sistema** a prioridade aparece no idioma da tela: configurações, filtros e botões da barra, listas de tarefas, Kanban, Planejamento, detalhe e painel da tarefa, demandas e relatórios (recorte por prioridade e a "prioridade mais alta" dos bugs críticos). O **histórico** guarda o nome original.
- As **4 prioridades padrão** ganharam as traduções pela chave (migration 0033), sem mudar o nome: CRITICA → Crítica / Critical; ALTA → Alta / High; MEDIA → Media / Medium; BAIXA → Baja / Low (es / en). Prioridade com outra chave começa sem tradução. Status e áreas continuam com um nome só.
- Alterar as traduções fica no histórico da prioridade (`priority.updated` com `translations`). API: `translations` em `GET/POST/PATCH /priorities` (como nos tipos); MCP `create_priority`/`update_priority` aceitam `translations`.

## 12. Timeline do projeto (expansão — Onda 1)

> Desde 2026-10-01 (pedido do usuário) a Timeline das tarefas fica só no menu **Timeline**; a página do projeto não tem mais essa aba — o cronograma do projeto é o **Cronograma** da Gestão de projetos (§14, item do menu). Links antigos (`?tab=timeline`) abrem o Cronograma.

### Datas da tarefa
- Além do **Prazo**, a tarefa tem **Início planejado**. O início não pode ser depois do prazo (no mesmo dia pode). Vale ao criar, editar e mover na timeline — inclusive quando só uma das datas muda (a outra, já salva, é considerada).
- Na timeline, a tarefa ocupa **do início ao prazo** (dias inteiros). Com só uma das datas, aparece como uma barra de um dia. Sem nenhuma, fica na lista **Sem datas**.

### O que a timeline mostra
- Todas as tarefas do projeto (até 2.000; acima disso, as primeiras pela numeração, com aviso), agrupadas por **sprint** (padrão), responsável, status, tipo ou sem grupos; grupos recolhíveis.
- A barra tem a cor do **status**, mostra o **progresso** (subtarefas; sem subtarefas, o checklist) e ganha contorno vermelho quando está **atrasada** (aberta com prazo antes de hoje).
- **Dependências** ("bloqueia" e "depende de") viram setas de quem vem antes para quem vem depois. **Conflito** = a tarefa começa antes do prazo da tarefa de que depende (começar no mesmo dia do prazo é permitido): a seta fica vermelha tracejada e a barra ganha um alerta. É só um aviso — nada é reprogramado sozinho.
- **Sprints** com datas aparecem como faixas no topo; **marcos**, como losangos com linha tracejada; **hoje**, como linha e destaque na régua. Escalas: dias, semanas (padrão), meses e trimestres; a escolha, o agrupamento e "Ocultar encerradas" ficam lembrados.
- Filtros e busca iguais aos do Kanban (responsável, tipo, prioridade, sprint, tag).

### Mudar datas na timeline
- **Arrastar a barra** move início e prazo juntos; **puxar a ponta esquerda** muda só o início; **a direita**, só o prazo (uma ponta não passa da outra).
- **Teclado:** com a barra focada, setas movem um dia; Shift + setas mudam o prazo; Alt + setas mudam o início; Enter abre a tarefa. A gravação acontece após uma breve pausa.
- **Tarefa sem datas:** arraste da lista "Sem datas" para o dia desejado — ela começa nesse dia e dura pela **estimativa** (8 horas por dia; mínimo 1 dia). Ou use **Datas** para escolher início e prazo.
- Quem move: quem pode **editar a tarefa** (leitor só consulta). Cada mudança vai para o histórico da tarefa.
- Clicar na barra abre o painel da tarefa.

### Marcos
- Entregas-chave do projeto: **nome, data, descrição e situação** (pendente ou atingido).
- Criar, editar e excluir: **gestor ou dono** do projeto (mesma regra das sprints; projeto arquivado não aceita). Todos que veem o projeto veem os marcos.
- Tudo fica no **histórico do projeto** ("Marco criado/alterado/excluído").

## 13. Documentação (expansão — Onda 2)

### Espaços
- Um **espaço** reúne as páginas de um assunto, área ou projeto: nome, **chave** (2 a 10 letras/números, começando por letra, única; não muda depois), descrição, ícone e cor.
- **Quem lê:** toda a empresa (qualquer pessoa com permissão de ler documentação) ou **só os membros de um projeto**. Um espaço só de membros precisa estar ligado a um projeto; o projeto é escolhido na criação e não muda.
- Criar e configurar espaço: quem tem a permissão de **gerenciar documentação**; num espaço de projeto, também é preciso ser **gestor ou dono** do projeto. Excluir o espaço apaga as páginas, as versões e os arquivos (com confirmação).
- Todo espaço nasce com a **página inicial** já publicada (título = nome do espaço; conteúdo = a descrição). A página inicial não pode ser movida nem excluída e fica sempre no topo da árvore.

### Páginas e árvore
- A árvore e as ações do espaço (configurar, "Nova página") ficam na **coluna do espaço**, à esquerda, separada da página. Como o menu principal, ela se **recolhe** numa faixa de ícones pelo botão **Recolher painel** (rodapé da coluna) e volta pelo mesmo lugar (**Expandir painel**); a escolha fica lembrada. No celular não há coluna: o botão **Páginas do espaço**, no topo da página, abre o mesmo conteúdo num painel lateral.
- As páginas formam uma **árvore** de até **8 níveis** (página → subpáginas). Não é permitido colocar uma página dentro de uma subpágina dela mesma.
- **Mover:** arrastando na árvore (parte de cima da linha = antes; de baixo = depois; meio = vira subpágina) ou pelo menu **Mover…**, que coloca a página no fim das subpáginas da nova página-mãe. Destinos proibidos nem acendem.
- **Excluir** uma página exclui também as subpáginas, as versões e os arquivos delas; a confirmação diz quantas subpáginas vão junto.
- Criar, editar, mover e excluir páginas: quem tem a permissão de **editar documentação** (num espaço de projeto, quem **colabora** no projeto — leitor do projeto só lê).

### Rascunho e publicação
- Página nova nasce como **rascunho**: só quem edita a vê (na árvore aparece em itálico, com marcador). Leitores só enxergam páginas publicadas — uma página invisível responde "não encontrada".
- Enquanto se edita, o **rascunho é salvo sozinho** pouco depois de parar de digitar ("Rascunho salvo às…"). O rascunho é **um só por página** e compartilhado entre quem edita; se outra pessoa mexeu por último, o editor avisa.
- **Publicar** grava o conteúdo como a **próxima versão** (1, 2, 3…) e é o que os leitores veem. Numa página já publicada, **descartar o rascunho** volta para a versão publicada.
- **Histórico de versões:** cada versão guarda título, conteúdo, autor e data. **Restaurar** uma versão publica o conteúdo dela como a próxima versão (nada do histórico se perde).
- O histórico de auditoria registra criação, publicação, movimentação, exclusão e restauração de páginas e as mudanças dos espaços; salvar rascunho não gera histórico.

### Conteúdo
- Editor visual com barra de ferramentas e atalho **"/"**: títulos (4 níveis), negrito, itálico, sublinhado, tachado, marca-texto, código, links, listas, lista de verificação, citação, bloco de código, **avisos** (informação, sucesso, atenção, perigo), **tabelas** (linhas/colunas, cabeçalho, mesclar), **imagens** (enviar, colar ou arrastar; largura 25/50/75/100%), **arquivos** (viram link para download), divisor e **sumário**. A leitura mostra também "Nesta página" com os títulos.
- **Sumário:** não tem texto próprio — lista sozinho os **títulos** da página (Título 1 a 4), na ordem e com recuo por nível, e se atualiza a cada edição; clicar num item rola até o título. Texto comum não entra. Sem nenhum título, na edição o bloco explica como criar um (seletor "Texto" da barra, "/" ou começar a linha com `##` e espaço) e oferece **Adicionar título** (cria um Título 2 logo abaixo); na leitura, um sumário sem títulos não aparece.
- **Segurança:** o servidor limpa tudo o que chega — só os blocos e formatações acima, **links** apenas http(s), e-mail ou páginas da documentação, **imagens** apenas de arquivos enviados à própria documentação. Nunca há HTML livre.
- **Arquivos:** até 10 por envio e 20 MB cada; o tipo é conferido pelo conteúdo (um arquivo que finge ser imagem é recusado). Quem vê a página vê os arquivos dela; imagens abrem no navegador, os demais baixam.

### Busca e recentes
- A busca procura no **título e no conteúdo publicado** dos espaços que a pessoa lê, **sem diferenciar acentos nem maiúsculas** (2 a 100 caracteres; até 30 resultados), mostrando um trecho com o termo destacado.
- "Atualizadas recentemente" lista as 10 últimas publicações dos espaços visíveis.

## 14. Quadro de gerenciamento do projeto (Gerenciamento de Projetos — fase GP-1)

> Diretriz própria: [diretriz_feature_gerenciamento_projetos.md](diretriz_feature_gerenciamento_projetos.md). O quadro fica na aba **Gestão** da página do projeto (`/projects/:id/management`), no estilo Monday, com as visões Quadro principal, Cronograma e Diário e problemas; a saúde do projeto aparece na **Visão geral** (desde 2026-11-02, ADR-050 — antes era um item do menu lateral com seletor de projeto, e tinha Kanban e Relatórios próprios). Os links antigos (`/project-management/:id`, `?tab=plan`) redirecionam. Os elementos podem ter tarefas ligadas (§28).

### Módulo à parte das tarefas
- O quadro organiza a **gestão do projeto** — fases e atividades como reuniões, alinhamentos, entregas e aprovações — com **status, recursos, cronograma, esforço, duração e progresso próprios**.
- **Ligado às tarefas só por referência (§28):** a aba **Tarefas** do projeto continua sendo a lista de tarefas e o quadro tem as suas próprias tabelas. A única ligação é a tarefa apontar para um elemento (ou subelemento): o elemento passa a tirar o progresso das tarefas ligadas, e a tarefa criada com uma **etapa da Gestão** nasce como uma linha nova nessa etapa. Fora isso, nada do quadro muda tarefas, Kanban, Planejamento ou relatórios, e vice-versa.

### Grupos
- O quadro se organiza em **grupos** (fases) com nome e cor, em até **2 níveis**: grupo (1.0, 2.0…) e subgrupo (2.1, 2.2…). A **numeração é automática**, pela ordem. O subgrupo aparece com o título do pai: "2.0 Planejamento | 2.1 Plano do Projeto".
- Uma fase que só tem subgrupos (sem elementos próprios) aparece como um cabeçalho, com o menu dela; os subgrupos vêm logo abaixo.
- Criar, renomear, mudar a cor, adicionar subgrupo, reordenar (**Mover para cima/baixo**), **duplicar** e excluir grupos: **gestor ou dono** do projeto.
- **Duplicar** cria a cópia logo depois do original ("(cópia)" no nome), com os subgrupos, elementos e subelementos, com os mesmos valores.
- **Excluir** um grupo apaga ele, os subgrupos e os elementos deles; a confirmação diz quantos subgrupos e elementos saem. O histórico fica registrado.
- **Recolher** um grupo mostra uma linha de resumo com os totais alinhados às colunas; recolher a fase recolhe os subgrupos. **Expandir tudo / Recolher tudo** na barra. O que ficou recolhido é lembrado (por pessoa, no navegador).

### Elementos e subelementos
- **Elemento** = uma linha do grupo (ex.: "Reunião de kickoff"). Criar pela linha **+ Adicionar elemento** (Enter cria e já deixa pronto para o próximo) ou pelo botão **Criar elemento** (entra no primeiro grupo com o nome em edição). Novos elementos entram no fim do grupo.
- **Subelemento** = item dentro do elemento, **um nível só**, na subtabela que abre pela seta ao lado do nome (com a quantidade) ou por **Adicionar subelemento** no menu do elemento. Subelemento fica sempre no grupo do elemento.
- **Mover para outro grupo…** (menu do elemento) leva o elemento para o fim do grupo escolhido, com os subelementos.
- **Excluir** o elemento apaga também os subelementos (a confirmação diz quantos).
- **Tudo se edita direto na célula**: nome (clicar, Enter/sair confirma, Esc cancela), status, cronograma, recursos e números. Sem permissão, as células só mostram.

### Colunas
| Coluna | Elemento | Subelemento |
|---|---|---|
| Nome | Elemento | Subelemento |
| Status | etiqueta (bloco colorido) | etiqueta |
| Cronograma | intervalo de datas (1º clique = início, 2º = fim; "N dias selecionados") | intervalo |
| Recursos | etiquetas de recurso (várias) | — |
| Responsável | — | pessoa do projeto |
| Data | — | uma data |
| Esforço estimado / Trabalho (h) | horas (até 2 casas; vírgula ou ponto) | horas |
| Realizado (h) | — | horas |
| Duração | dias | — |
| Progresso | barra 0–100% | barra 0–100% |

- Cada coluna tem um menu (**…** no cabeçalho): **ordenar** crescente/decrescente (vazios sempre no fim), **recolher**, **ocultar** e **mover** para a esquerda/direita. Dá para **arrastar o cabeçalho** para reordenar e **redimensionar** pela borda (ou setas no teclado). Tudo vale para todos os grupos e fica lembrado por pessoa; **Colunas** mostra de volta as ocultas e restaura o padrão.
- A coluna do nome fica fixa ao rolar para o lado (em telas médias e maiores); o quadro ocupa a largura toda.
- A busca procura no nome (sem acento/maiúsculas): mostra o elemento que casa com todos os subelementos, ou o elemento com os subelementos que casam (já aberto).

### Etiquetas de status
- Cada projeto tem as **suas** etiquetas de status do quadro (não são os status das tarefas). Um projeto novo começa com: Planejado, Em progresso, Confirmar, Parado e Feito (no idioma de quem abre o quadro pela primeira vez).
- Cada etiqueta tem nome, cor e **categoria** (A fazer, Em andamento, Em revisão, Bloqueado, Concluído, Cancelado). A categoria define os cálculos: **Concluído conta 100%** e **Cancelado não entra** no progresso.
- **Editar etiquetas** (no seletor de status ou em **… → Etiquetas de status**): **gestor ou dono**. Excluir uma etiqueta deixa **em branco** os elementos que a usavam (a confirmação diz quantos).

### Etiquetas de recurso
- Recursos são **papéis ou pessoas** envolvidas (ex.: Gerente de Projetos, Cliente, Consultor), próprios do projeto; o elemento pode ter até **20**.
- No seletor: **Criar ou localizar etiquetas** — digitar filtra; se não existir, **Criar "…"**. O nome não se repete no projeto (sem diferenciar acentos/maiúsculas).
- Criar e renomear/mudar a cor: quem edita o quadro. **Excluir**: gestor ou dono — a etiqueta sai de todos os elementos.

### Duração e cronograma
- Com cronograma, a **duração** é calculada: dias corridos do início ao fim, contando os dois (uma data só = 1 dia); a célula mostra "Calculada pelo cronograma".
- Sem cronograma, a duração pode ser **informada** (0 a 3.650 dias). O fim não pode ser antes do início.

### Progresso
- Etiqueta da categoria **Concluído = 100%**.
- Elemento **com subelementos** (não cancelados): **Σ(trabalho × progresso) / Σ(trabalho)** dos subelementos; se nenhum tiver trabalho, a **média**.
- Sem subelementos: o progresso **informado** (0 a 100, clicando na barra); sem ele, 0%. Progresso calculado (por subelementos ou concluído) não se digita — passar o mouse mostra de onde veio.

### Totais do grupo (rodapé)
Sobre os elementos do grupo (sem subelementos): **barra de distribuição dos status**, **período** (menor início → maior fim), **soma do esforço estimado**, **soma das durações** e **progresso** ponderado pelo esforço (sem esforço, a média; cancelados fora). Os mesmos totais aparecem no grupo recolhido.

### Permissões
| Ação | Quem |
|---|---|
| Ver o quadro | quem vê o projeto (inclusive leitor) + `plan.view` |
| Criar/editar/mover/excluir elementos e subelementos; criar e editar etiquetas de recurso | dono, gestor ou membro do projeto + `plan.edit` |
| Grupos (inclusive arrastar); etiquetas de status; excluir etiqueta de recurso; regra de dependências; criar grupos e status na importação | gestor ou dono + `plan.manage` |
| Publicar e responder atualizações | quem vê o quadro (inclusive leitor) |
| Editar atualização | o autor |
| Excluir atualização ou arquivo de outra pessoa | gestor ou dono + `plan.manage` (a sua: quem publicou/enviou) |
| Colar/anexar imagem ou arquivo | quem publica a atualização (inclusive leitor); depois, só o autor |
| Ver Cronograma, Kanban, Gestão e Relatórios | quem vê o quadro (inclusive leitor) |
| Mudar datas no Cronograma e status no Kanban; registrar no diário; abrir e atualizar problemas | dono, gestor ou membro do projeto + `plan.edit` |
| Editar/excluir registro do diário de outra pessoa; excluir problema aberto por outra pessoa; salvar ou limpar a linha de base | gestor ou dono + `plan.manage` (o seu registro/problema: quem criou) |
| Adicionar, renomear, duplicar, alterar o tipo e excluir colunas personalizadas | gestor ou dono + `plan.manage` |
| Preencher as colunas personalizadas | dono, gestor ou membro do projeto + `plan.edit` |
| Projeto arquivado | somente leitura |

### Histórico
- Elementos: criação, cada mudança (nome, grupo, status, datas, responsável, recursos, esforço, realizado, duração, progresso), dependências, atualizações (publicada, editada, excluída), arquivos (enviado, excluído) e exclusão, com os nomes legíveis (não ids). Aparece na aba Histórico do painel do elemento.
- Grupos e etiquetas: no histórico do projeto.

### Arrastar e soltar (GP-2)
- Pela alça (⋮⋮, ao passar o mouse): **elementos** reordenam no grupo e vão para **outro grupo** (com os subelementos; grupo vazio também recebe); **subelementos** reordenam só dentro do próprio elemento; **grupos** reordenam pelo título — a fase leva os subgrupos junto e os subgrupos reordenam dentro da fase. Aviso "Elemento movido." / "Grupo movido.".
- Durante o arraste o destino abre espaço; operação inválida (subelemento para outro elemento, subgrupo para outra fase) não acontece. Teclado: espaço/Enter pega e solta, setas movem, Esc cancela; também há **Mover para cima/baixo** e **Mover para outro grupo…** no menu do elemento.
- O arraste fica desligado com ordenação, busca, filtro ou agrupamento diferente de "Grupo" (a ordem da tela não é a do quadro). Reordenar não gera histórico; mudar de grupo gera.

### Busca, pessoa, filtros, ordenação e agrupamento (GP-2)
- **Filtro** (combinável; o botão mostra "Filtros (N)"): status (inclusive em branco), recursos (inclusive sem recurso), grupo (a fase inclui os subgrupos), período do cronograma (elementos cujo cronograma cruza o período), progresso (não iniciado 0% · em andamento 1–99% · concluído 100%), só atrasados (fim do cronograma já passou e não está concluído/cancelado) e dependências (com dependência pendente · com dependências). Campos diferentes somam (E); valores do mesmo campo alternam (OU). **Filtrar** no menu da coluna abre o filtro já na parte dela.
- **Pessoa**: mostra só os elementos com subelementos de quem é responsável — e só esses subelementos, com a subtabela aberta.
- Com busca/filtro, grupos sem resultado somem e os **totais do rodapé passam a ser os dos elementos visíveis** (mesma fórmula). "Nenhum elemento corresponde aos filtros selecionados." + limpar.
- **Ordenar** (barra ou menu da coluna) vale dentro de cada grupo; vazios sempre no fim.
- **Agrupar por** (independente dos filtros, lembrado por pessoa): grupo (padrão), status (na ordem das etiquetas; em branco no fim), recurso (o elemento aparece em cada recurso; sem recurso no fim) ou cronograma por mês (sem cronograma no fim). Nos agrupamentos não há ações de grupo, linha de adicionar nem arraste; os totais são os da seção.

### Seleção em massa (GP-2)
- A caixa de cada elemento (e "marcar todos" no cabeçalho do grupo) abre a barra **"N selecionados"**: mudar o **status**, **acrescentar ou tirar** um recurso de todos, **mover** para um grupo, **duplicar** e **excluir** (com confirmação e a contagem de subelementos). Até 200 por vez.
- **Tudo ou nada**: se um elemento não puder receber a ação (ex.: regra de dependência), nenhum muda. Cada elemento alterado ganha o próprio registro no histórico.

### Duplicar (GP-2)
- Elemento ou subelemento: a cópia ("(cópia)") entra **logo depois do original**, com os mesmos valores e, no elemento, os subelementos. As dependências não são copiadas.

### Dependências (GP-2)
- Coluna **Dependência**: um elemento **depende de** outro (o outro o **bloqueia**) ou é **relacionado** a ele. "A depende de B" e "B bloqueia A" são a mesma ligação vista dos dois lados. Não vale ligar a ele mesmo, repetir a ligação nem fechar um **ciclo** de bloqueio.
- **Dependência pendente** = depende de elemento ainda aberto (nem concluído nem cancelado): a célula fica destacada com ⚠.
- **Regra do quadro** (gestor ou dono; ... → Regra de dependências): **só sinalizar** (padrão — mostra o aviso, deixa mudar o status) ou **impedir iniciar ou concluir** — levar o elemento para uma etiqueta Em andamento/Em revisão (vindo de A fazer/Bloqueado/em branco) ou Concluído fica bloqueado com *"Este elemento possui uma dependência pendente."*; o status volta ao anterior. Mudar para Bloqueado ou Cancelado continua livre.
- Excluir um elemento desfaz as ligações dele. Criar e desfazer ligações: quem edita o quadro; ficam no histórico do elemento.

### Importar elementos (GP-2)
- **Criar elemento ▾ → Importar elementos**: planilha **CSV** (no Excel: Salvar como → CSV; ponto e vírgula ou vírgula), até 500 linhas. Há uma **planilha modelo** para baixar, no idioma de quem usa.
- Uma linha por elemento; com **Subelemento** preenchido, a linha é subelemento do **Elemento** da mesma linha (no mesmo grupo — da planilha ou já existente). Colunas reconhecidas pelo nome nos três idiomas (Grupo, Elemento, Subelemento, Status, Início, Fim, Recursos, Esforço estimado, Realizado, Duração, Progresso); dá para trocar o que cada coluna preenche ou ignorá-la.
- Datas no formato do idioma (dd/mm/aaaa; mm/dd/aaaa em inglês) ou AAAA-MM-DD; números com vírgula ou ponto ("2 h", "50%").
- Grupo, status e recursos pelo **nome** (sem diferenciar acentos/maiúsculas; o grupo também pelo título numerado "1.0 Iniciação"). O que não existe é **criado** — grupos e etiquetas de status só pelo gestor/dono; recursos por quem edita.
- **Tudo ou nada**: a tela aponta **linha e coluna** de cada problema e só importa quando não há nenhum. Um registro no histórico do projeto com as quantidades criadas.

### Painel do elemento (GP-3)
- O ícone de conversa ao lado do nome (elemento ou subelemento) abre o **painel lateral** sem sair do quadro, com as abas **Atualizações**, **Histórico** e **Detalhes**. O ícone mostra o **contador** de atualizações (as excluídas não contam). O endereço guarda o elemento aberto (`?item=…&panel=…`): dá para compartilhar o link, e as notificações abrem direto nele.
- **Atualizações**: texto com **negrito**, *itálico*, listas e links; **@menção** de quem participa do projeto (a pessoa é **notificada**). A conversa mostra as principais da mais nova para a mais antiga, cada uma com as **respostas** (um nível, em ordem de chegada); responder avisa o autor da principal. Quem vê o quadro publica e responde — inclusive o leitor, como nos comentários das tarefas. O **autor edita** a sua (menção nova também notifica); o **autor ou o gestor exclui** — a atualização fica como "removida" (autor e data) e as respostas continuam.
- **Imagens e arquivos na própria atualização** (não há aba Arquivos): na nova atualização ou na resposta, **cole** um print (Ctrl+V), **arraste** para o campo ou use **Anexar**. Antes de publicar aparecem em miniatura (imagens) ou pelo nome, e cada um sai pelo X. A imagem colada ganha um nome legível ("imagem-colada-20260930-140509.png"). Com imagem/arquivo, o **texto pode ficar vazio**.
  - Até 10 por vez, 20 MB cada e 50 MB no total; o tipo é conferido pelo conteúdo (como nos anexos das tarefas); fotos grandes são reduzidas antes do envio. O texto e os arquivos são gravados juntos: se um arquivo for recusado, nada é publicado.
  - Quem publica anexa (inclusive o leitor, na sua atualização); o autor também anexa depois, ao editar. Imagens abrem no visualizador; documentos baixam. O autor ou o gestor exclui o arquivo; excluir a atualização apaga os arquivos dela. Quem vê o quadro baixa.
  - Texto copiado continua colando como texto (o Excel manda junto uma imagem da seleção, que é ignorada).
  - Nos **comentários das tarefas** também dá para colar e arrastar imagens (lá o texto continua obrigatório).
- **Histórico**: tudo o que mudou no elemento — campos, dependências, atualizações e arquivos —, com quem e quando.
- **Detalhes**: resumo dos campos (status, cronograma, recursos ou responsável/data, esforço, duração, progresso, subelementos e dependências). A edição continua nas células do quadro.
- Projeto arquivado: o painel fica só para leitura.

### Visões do quadro (GP-4)
A Gestão de projetos tem as visões **Quadro principal · Cronograma · Kanban · Gestão · Relatórios** (a escolhida fica no endereço, `?view=`). Todas leem os mesmos elementos: mudar o status no Kanban ou as datas no Cronograma é mudar o elemento do quadro. O painel do elemento abre de qualquer visão.

**Cronograma**
- Gantt dos elementos (não dos subelementos) por grupo, na ordem do quadro; subgrupo com o título da fase ("2.0 Planejamento | 2.1 Plano do Projeto"); o cabeçalho do grupo mostra o período dele. Barra na cor do grupo, com o progresso; atrasado (fim antes de hoje e não encerrado) fica destacado; seta das dependências "bloqueia", tracejada quando o elemento começa antes do fim do que o bloqueia.
- Escala dias, semanas, meses ou trimestres (lembrada por pessoa), linha de hoje, botão **Hoje** e **Ajustar** (escolhe a escala mais detalhada em que o período inteiro cabe na tela).
- Arrastar a barra muda o cronograma; puxar a ponta muda início ou fim; pelo teclado, setas (Shift = fim, Alt = início). Elemento sem datas aparece em **Sem cronograma**: arrastar para o dia ou "Hoje" agenda (dura pelo esforço estimado, 8 h por dia, mínimo 1 dia). Leitor só vê.
- **Linha de base**: o gestor salva a foto do cronograma atual dos elementos (substituir pede confirmação) e pode limpar. Com linha de base, um traço fino sob cada barra mostra o planejado (dá para ocultar) e o nome da barra diz quantos dias o fim andou ("fim 4 dias depois da linha de base").
- **Exportar**: planilha CSV (um elemento por linha, na ordem dos grupos) com grupo, elemento, status, início, fim, duração, esforço, progresso e linha de base; separador e datas no formato do idioma.
- Ao lado: **Bateria** (distribuição das etiquetas de status de todo o quadro e o % na categoria "feito", ex.: "79,7% Feito") e **Esforço estimado (h)** (soma do quadro).

**Kanban**
- Uma coluna por etiqueta de status, na ordem do quadro, com a quantidade ("Feito / 47"), e **Em branco** por último; os cards são os elementos (grupo, nome, cronograma, recursos, progresso e atualizações). Busca pelo nome.
- Arrastar o card para outra coluna (ou "Mover para…" no menu do card, pelo teclado) muda o status do elemento, com a regra de dependências do quadro (com "impedir", o card não sai e o aviso diz de quem depende). Clicar no card abre o painel. Leitor só vê.

**Gestão**
- **Diário do projeto**: registros datados (data + texto, até 5.000 caracteres), do dia mais recente para o mais antigo, com quem registrou. Quem edita o quadro registra; o autor ou o gestor edita e exclui.
- **Gestão dos problemas**: problemas numerados por projeto (#1, #2…; o número não é reaproveitado nem depois de excluir), com data, descrição (até 2.000), responsável (quem participa do projeto) e situação **Em andamento**, **Pendente** (padrão) ou **Resolvido**. Resolver guarda o dia (voltar para aberto limpa). Quem edita o quadro abre e atualiza (a situação muda direto na lista); quem abriu ou o gestor exclui. Problemas em aberto pesam na saúde do projeto.

**Relatórios** (sobre os elementos; cancelados ficam fora das contas; "hoje" no fuso de quem vê)
- **Resumo**: elementos, feitos, pendentes, atrasados, parados (etiqueta da categoria parado/bloqueado ou dependência pendente) e progresso (ponderado pelo esforço, como no rodapé).
- **Cronograma dos pendentes**: no prazo, atrasados e sem datas.
- **Esforço**: estimado, realizado (o do elemento ou, sem ele, a soma dos subelementos), restante (estimado − realizado, mínimo 0) e desvio dos feitos (realizado − estimado, em horas e %).
- **Recursos**: elementos (pendentes) e esforço de cada recurso — elemento com dois recursos conta nos dois; "Sem recurso" por último. **Grupos**: feitos/total, progresso, esforço estimado e realizado e atrasados.
- **Saúde do projeto**: o **pior** dos fatores com dados (Saudável, Atenção, Crítico), sempre mostrando cada fator e o seu valor:

| Fator | Valor | Saudável | Atenção | Crítico |
|---|---|---|---|---|
| Prazos | % dos pendentes com data que estão atrasados | 0% | até 20% | acima de 20% |
| Progresso × planejado | pontos de progresso abaixo do esperado pelo tempo decorrido de cada elemento (ponderado pelo esforço) | até 10 | até 25 | acima de 25 |
| Parados e bloqueados | % dos pendentes parados ou com dependência pendente | 0% | até 10% | acima de 10% |
| Esforço | % do realizado acima do estimado nos feitos | até 10% | até 25% | acima de 25% |
| Problemas em aberto | problemas não resolvidos na Gestão | 0 | 1–2 | 3 ou mais |

Fator sem dados (ex.: nenhum elemento com cronograma) aparece como "Sem dados" e não pesa.

### Colunas personalizadas (GP-5)
- O **gestor** do projeto adiciona colunas ao quadro principal — pelo **"+"** no fim do cabeçalho ou por **"Adicionar coluna à direita"** no menu de qualquer coluna — com nome (até 60) e tipo: **Texto** (até 500), **Número** (com unidade opcional, ex.: "R$"; soma no rodapé do grupo), **Data**, **Caixa de seleção**, **Lista de opções** (até 30 opções com nome e cor, como etiquetas), **Pessoa** (quem participa do projeto) e **Link** (só http/https; abre em outra aba). Até **30 colunas** por quadro.
- As colunas valem para todos os **elementos** do quadro (os subelementos têm as colunas próprias, fixas). Ordem, largura, ocultar e recolher continuam sendo preferência de cada pessoa, como nas colunas fixas; dá para ordenar o quadro pelas colunas personalizadas (menos Pessoa).
- **Quem edita o quadro** preenche as células (na própria célula, como as demais); o valor é conferido pelo tipo (número, data válida, opção que existe, pessoa do projeto, link http/https). Leitor só vê.
- No menu da coluna, o gestor: **renomeia** e edita as **opções** da lista (tirar uma opção limpa os elementos que a usavam — a tela avisa quantos); **duplica** (cópia logo depois, com os mesmos valores); **altera o tipo** — antes de confirmar, mostra quantos valores **convertem** e quantos **se perdem** (texto ↔ número, data e link quando o conteúdo permite; qualquer um → texto; para lista, os textos viram opções; pessoa → nome; caixa → só para caixa); **exclui** (pede confirmação com quantos elementos têm valor).
- Duplicar o elemento ou o grupo leva os valores; o histórico do elemento mostra as mudanças com o nome da coluna ("Custo: 1.200"), e o do projeto, as mudanças nas colunas.

### Próximas fases
As fases GP-1 a GP-5 da diretriz estão concluídas.

## 15. Configurador geral da plataforma

Tela **Configurações → Geral**, só para quem tem a permissão **Configurar a plataforma** (`platform.manage`; por padrão só o Admin — o Super Admin tem tudo). Um único "Salvar alterações" grava o que mudou; cada alteração fica no histórico de auditoria com o antes e o depois.

**Limites seguros** (valem na tela e no servidor): ninguém desliga uma proteção por engano. Enquanto ninguém muda, valem os padrões de sempre.

| Bloco | O que se configura | Limites | Padrão |
|---|---|---|---|
| Identidade | nome da plataforma; logo para tema claro e para tema escuro; ícone da aba do navegador | nome até 40 caracteres; imagens PNG, JPG, WebP ou SVG (ícone também ICO), até 1 MB | "Avanza" e os logos padrão (claro, escuro e ícone do navegador) |
| Senhas | tamanho mínimo; exigir maiúsculas e minúsculas; exigir um símbolo | mínimo de 8 a 64; **letras e números são sempre exigidos** | 10 caracteres, letras e números |
| Bloqueio de login | tentativas erradas antes do bloqueio; tempo inicial; tempo máximo | 3 a 20 tentativas; 1 a 60 min; máximo de 1 a 1.440 min e nunca menor que o inicial | 5 tentativas, 5 min, até 60 min |
| Retenção do histórico | por quanto tempo o histórico de auditoria fica guardado | 1, 3, 6, 12 ou 24 meses, ou "Manter sempre" | 3 meses |
| Panorama | ligar ou desligar o Panorama para todos (§26.2) | ligado ou desligado | ligado |

- **Identidade:** nome, logo e ícone aparecem no menu, na tela de login, no título e no ícone da aba. São **públicos** (a tela de login precisa deles); o resto das configurações só quem tem a permissão vê. Sem logo do tema escuro, usa-se o do claro; sem nenhum, a marca padrão. O tipo da imagem é conferido pelo conteúdo; SVG com script, eventos, conteúdo externo ou entidades é recusado. Remover a imagem volta à marca padrão.
- **Senhas:** a política vale para senhas **criadas ou trocadas** a partir da mudança (as atuais continuam valendo). As telas de troca de senha, novo usuário e redefinição mostram as exigências vigentes ("Mínimo de 12 caracteres, com letras e números e um símbolo").
- **Bloqueio de login:** depois de N tentativas erradas a conta fica bloqueada pelo tempo inicial; a cada nova série de N o tempo dobra, até o máximo (regra de §9). Vale na próxima tentativa.
- **Retenção:** a limpeza roda **sozinha todo dia de madrugada** e apaga do histórico o que passou do prazo; a própria limpeza fica registrada (quantos registros saíram e a data de corte), sem dados sensíveis. **Encurtar o prazo pede confirmação** mostrando quantos registros ficam fora do novo prazo. "Limpar agora" aplica a mesma regra na hora (e fica registrado com quem pediu). "Manter sempre" desliga a limpeza.

## 16. E-mail: recuperar senha, convites e notificações

Configurado em **Configurações → Integrações → E-mail** por quem tem **Configurar integrações** (`integrations.manage`; por padrão só o Admin). Desligado (padrão), nada é enviado e as funções abaixo não aparecem.

- **Servidor:** endereço e porta do SMTP, TLS direto (porta 465) ou STARTTLS quando o servidor oferece, usuário e senha, nome e e-mail do remetente e o **endereço da plataforma** — usado nos links (nunca o endereço que veio na requisição). Ligar exige servidor, remetente e endereço. A senha nunca volta para a tela nem para o histórico; em branco mantém a salva, "Remover senha salva" apaga. **Enviar e-mail de teste** manda na hora para quem pediu e mostra o motivo quando o servidor recusa.
- **Fila:** tudo que a plataforma envia entra numa fila, na mesma operação que gerou o e-mail; uma rotina **a cada minuto** envia. Falha tenta de novo em 1, 5, 15 e 60 minutos; depois da 5ª, fica como falha. Depois de enviado (ou desistido), o corpo do e-mail é apagado — links de senha não ficam guardados. A tela mostra a fila (na fila, enviados, com falha, último erro) e "Enviar agora".
- **Esqueci minha senha:** o login **sempre** mostra o botão. **Sem o envio de e-mail ligado**, não há link a pedir: o botão abre, ali mesmo, o aviso **"Contate o administrador para trocar a senha"** (o Admin redefine em Usuários); a página do pedido aberta direto pelo endereço mostra o mesmo aviso, sem formulário. **Com o envio ligado**, leva ao pedido do link: a pessoa informa o e-mail e a resposta é **sempre a mesma** (não revela se há conta). Para conta ativa sai um link que **vale 60 minutos e uma única vez**; pedir de novo invalida o anterior; no máximo **3 pedidos por hora** por conta. A nova senha segue a política vigente (§15), **encerra todas as sessões** da pessoa e libera um eventual bloqueio de login.
- **Convite:** ao criar um usuário com o envio ligado, "Enviar convite por e-mail" já vem marcado e dispensa a senha — a pessoa recebe um link que **vale 7 dias** para criar a dela. "Reenviar convite" (na lista de usuários) existe enquanto a pessoa não entrou; reenviar invalida o link anterior.
- **Notificações por e-mail:** cada notificação (menção, atribuição, comentário, mudança de status, prazo, menção e resposta no quadro da Gestão) também vai por e-mail, no idioma da pessoa e com o link para o item. Cada pessoa liga ou desliga em **Minha conta** (padrão: ligadas).
- Tudo fica no histórico: alteração das configurações (sem a senha), e-mail de teste, pedido e uso do link, convite e aceite.

## 17. Tokens de API

Em **Minha conta → Tokens de API**, quem tem **Criar tokens de API próprios** (`api_tokens.create`; por padrão Admin e Gestor) cria tokens para scripts e integrações usarem a API sem o navegador.

- **Criar:** nome (até 80) e prazo — 30, 90 ou 365 dias, ou sem prazo. O valor (`kb_pat_…`) aparece na criação, com cópia, um exemplo de uso e o comando do Claude; depois a lista mostra só o início, a situação (ativo, vencido, revogado), o último uso e o prazo. No máximo 20 tokens ativos por pessoa.
- **Ver de novo:** na lista, o botão de visualizar mostra outra vez o token e o comando do Claude para copiar — só para o **dono**, só no navegador e **nunca revogado** (vencido ainda pode ser visto para copiar; nos revogados o botão fica desativado); cada exibição fica no histórico ("Viu um token de API de novo"). Tokens criados antes desta opção (o valor não era guardado) não podem ser mostrados: crie outro.
- **Usar:** `Authorization: Bearer kb_pat_…`. O token age como a pessoa, com as **permissões do perfil dela no momento de cada chamada** (mudou o perfil, mudou o que o token pode). Para de valer se vencer, for revogado ou a pessoa for **desativada**.
- **Limites:** com um token não dá para criar ou revogar tokens, trocar a senha, sair ou encerrar sessões — isso só no navegador.
- **Revogar:** a própria pessoa (em Minha conta) ou quem tem **Configurar integrações** (Configurações → Integrações → Tokens de API, que mostra os tokens de todos — ex.: de quem saiu da empresa). Revogar vale na hora e fica no histórico; criar também.

## 18. Webhooks

Em **Configurações → Integrações → Webhooks**, quem tem **Configurar integrações** cadastra endereços de outros sistemas que recebem um aviso quando algo acontece.

- **Cadastro:** nome, endereço que recebe e eventos. O endereço precisa ser **https** (em desenvolvimento/teste, ou liberado de propósito na instalação, aceita http e a própria máquina); endereços de **metadados da nuvem** e link-local são sempre recusados; usuário/senha no endereço não. Os eventos vêm de um **catálogo público** (projetos, tarefas, comentários, anexos, sprints, marcos, elementos do quadro, páginas de documentação, usuários) — por evento ou o grupo inteiro ("Tudo de Tarefas"). Ações fora do catálogo (ex.: login) nunca são enviadas.
- **Envio:** cada ação do catálogo gravada no histórico vira uma entrega para cada webhook ativo que a assina, na mesma operação; uma rotina **a cada minuto** envia um `POST` JSON com `id`, `event`, `occurred_at`, `actor`, `entity`, `data` (o novo) e `previous` (o anterior), e os cabeçalhos `X-Kamban-Event`, `X-Kamban-Delivery`, `X-Kamban-Timestamp` e `X-Kamban-Signature: sha256=<HMAC-SHA256 de "timestamp.corpo" com o segredo>`. Resposta 2xx em até 10 segundos é sucesso.
- **Falhas:** nova tentativa em 1, 5, 30, 120 e 720 minutos; na 6ª falha a entrega fica como falha. **20 tentativas seguidas com falha desligam o webhook** (fica no histórico); religar zera a contagem. Webhook desligado não recebe entregas novas.
- **Segredo:** gerado na criação e mostrado **uma única vez**; "Gerar novo segredo" troca na hora (o antigo deixa de valer). Nunca aparece na lista nem no histórico.
- **Acompanhar:** a lista mostra a situação, as falhas seguidas e a última entrega; "Enviar teste" manda um `webhook.ping` na hora e mostra o resultado; "Visualizar" abre as 50 entregas mais recentes, com a resposta e "Reenviar". Entregas encerradas saem depois de 30 dias.

## 19. Tempo real

Telas abertas se atualizam sozinhas quando alguém muda algo — sem recarregar a página.

- **O que atualiza:** Kanban, Planejamento (backlog e sprints), Timeline, o quadro da Gestão de projetos (todas as visões, painel do elemento, diário e problemas), a página do projeto e a página da tarefa (detalhes, comentários, anexos, relações e histórico); o sino de notificações de cada pessoa.
- **Quem recebe:** só quem pode ver o projeto (membro, dono ou quem vê todos os projetos), e cada pessoa só as próprias notificações. O aviso leva apenas o tipo do que mudou e os identificadores; a tela busca os dados de novo pela API, com as permissões de sempre — nada que a pessoa não poderia ver chega por esse caminho.
- **Quando:** logo depois que a mudança é gravada (de qualquer origem: tela, API com token, importação, rotinas). Vários avisos juntos (ex.: mover um grupo inteiro) viram uma única atualização; com muita gente mexendo ao mesmo tempo, cada tela se atualiza **no máximo uma vez a cada 2,5 s** (a primeira mudança depois de um tempo quieto aparece na hora). Se a própria pessoa estiver salvando algo naquele momento (ex.: soltando um cartão), a atualização espera o salvamento terminar — assim nada "volta" para o estado de antes.
- **Conexão:** uma por aba, aberta quando alguma tela precisa e fechada pouco depois de não precisar. Se cair, a tela continua funcionando e o cabeçalho mostra "Reconectando…" até voltar; ao voltar, as assinaturas são refeitas e a tela busca de novo o que está aberta (os avisos do intervalo se perderam).
- **Consulta periódica:** com o tempo real ligado, o Kanban e o sino só conferem a cada 5 minutos (rede de segurança); sem ele, voltam a conferir a cada 15 s (Kanban) e 30 s (sino). O Kanban de todos os projetos assina um tópico por projeto (até 40); com mais projetos, confere a cada 15 s mesmo com o tempo real ligado (§5).

## 20. Opções adicionadas pela tarefa (campos de seleção)

- Em Configurações → Campos, os campos de **seleção única** e **seleção múltipla** têm **"Permitir adicionar opções pela tarefa"** (desligado por padrão). Ligado, no formulário da tarefa (criar, editar e "Preencha para mover") a lista do campo ganha busca e, quando o texto não corresponde a nenhuma opção, o item **Adicionar “texto”**: a opção é criada no campo e já fica escolhida.
- **Quem pode:** quem tem `settings.manage` ou permissão de **criar** ou **editar tarefas** (`tasks.create`/`tasks.edit`). Leitor não adiciona.
- **Sem duplicar:** texto igual a uma opção do campo, sem diferenciar maiúsculas, acentos e espaços repetidos (ex.: "critica" = "Crítica"), usa a opção existente; se ela estava **inativa**, é reativada.
- A opção nova entra **no fim da lista**, ativa, com a **cor seguinte** à da última opção na paleta; o rótulo vai até 60 caracteres e o campo até 200 opções. O padrão do campo não muda. A opção vale para todos os tipos que usam o campo e pode ser renomeada, recolorida, reordenada ou desativada depois em Configurações → Campos.
- Campo com a configuração desligada recusa a criação (`FIELD_OPTIONS_LOCKED`), inclusive para o Admin — ele edita as opções em Configurações.
- O histórico do campo registra quem adicionou ou reativou a opção ("Adicionou opção ao campo").

## 21. Conectar o Claude (MCP)

O Claude (Claude Code e Claude Desktop) pode trabalhar no Avanza em nome de uma pessoa, em todos os módulos: projetos e membros; tarefas (criar, editar, mover, comentar, relacionar, copiar, excluir); Kanban de um projeto ou de todos; backlog e sprints; Timeline e marcos; o quadro da Gestão de projetos inteiro (grupos, elementos, colunas, dependências, atualizações, diário, problemas, linha de base, relatório); a Documentação (espaços, páginas, rascunhos, publicação e versões — o Claude lê e escreve as páginas em Markdown, convertido para o formato do editor com as mesmas regras de segurança); relatórios; notificações; e, para quem tem a permissão, configurações (status, prioridades, tipos, campos, tags), usuários e perfis, histórico de auditoria, configurador geral, e-mail e webhooks.

- **Como conectar:** a pessoa cria um **token de API** (§17) e configura o Claude com o endereço `…/api/mcp` e o token. Ao criar o token, a tela mostra o comando pronto do Claude Code. Quem não pode criar tokens não conecta o Claude.
- **Em nome de quem:** o Claude age **como a pessoa do token**, com as permissões do perfil dela e o papel em cada projeto — o mesmo que ela faria na tela: projeto em que não é membro não existe para ele; leitor só consulta e comenta; Responsável TI só o resumo do projeto e as tarefas visíveis a ele (§33); seção fora do perfil fica fechada (§35). Tudo o que muda fica no histórico em nome dela (o registro guarda o programa usado, ex.: Claude Code) e gera as notificações de sempre.
- **Mesmas regras:** obrigatoriedade por status (§10), transições permitidas, WIP, datas e validações valem do mesmo jeito; quando falta um campo, o Claude recebe a lista do que falta e pode completar.
- **Administração só com a permissão:** as ferramentas de configuração e administração seguem a mesma permissão da tela (`settings.manage`, `users.*`, `permissions.manage`, `audit.view`, `platform.manage`, `integrations.manage`); sem ela, o Claude recebe "sem permissão". Criar usuário prefere o convite por e-mail; definir ou redefinir senha só com a senha que a própria pessoa digitou na conversa.
- **O que não faz:** enviar arquivos (anexos, arquivos do projeto e da Gestão, foto, logos, ícones — só baixar pelo endereço que as listas trazem); nada que exija o navegador (a própria senha, sessões, criar, ver ou revogar tokens); a senha do SMTP. Excluir, arquivar, desativar usuário, redefinir senha e limpar o histórico pedem que o Claude confirme com a pessoa antes.
- **Cortar o acesso:** revogar o token (§17) desconecta o Claude na hora; desativar a pessoa também.

## 22. Arquivos do projeto

A página do projeto tem a aba **Arquivos**, para documentos e imagens que pertencem ao projeto e não a uma tarefa (contratos, atas, cronogramas, apresentações).

- **Ver e baixar:** todos que veem o projeto, inclusive o leitor.
- **Enviar:** quem colabora no projeto (dono, gestor ou membro — ou quem vê todos os projetos) **e** tem permissão de editar tarefas (`tasks.edit`) — a mesma regra dos anexos das tarefas. Leitor não envia.
- **Excluir:** quem enviou ou o gestor do projeto. A exclusão vale na hora e fica no histórico; o arquivo é apagado do armazenamento pouco depois.
- **Tipos e limites:** os mesmos dos anexos das tarefas: imagens PNG, JPG, GIF e WebP, PDF, Office, ZIP e texto (TXT, LOG, MD, CSV, JSON e SQL — scripts e dumps de banco, guardados e baixados como texto), até 20 MB por arquivo, conferidos pelo **conteúdo** (arquivo com extensão trocada ou HTML disfarçado é recusado). Fotos grandes são reduzidas antes do envio.
- **Projeto arquivado:** os arquivos continuam visíveis e baixáveis; não dá para enviar nem excluir.
- **Excluir o projeto** apaga também os arquivos dele.
- Envio e exclusão aparecem no **histórico do projeto**, viram eventos de webhook (`project.file_added`, `project.file_deleted`) e atualizam a aba de quem está com ela aberta (tempo real). O Claude (MCP) lista os arquivos com `list_project_files`.

## 23. Foto do usuário

No cadastro do usuário (Usuários → Novo usuário ou Editar), o campo **Foto** é opcional: sem foto, o avatar continua mostrando as iniciais com a cor da pessoa, como sempre.

- **Quem envia, troca ou remove:** a própria pessoa ou quem tem `users.edit` (a foto do Super Admin só outro Super Admin altera) — a mesma regra de editar o usuário.
- **Quem vê:** qualquer pessoa autenticada — a foto aparece nas listas, nas tarefas, nos comentários e no topo da tela.
- **Tipos e limite:** PNG, JPG ou WebP até 2 MB, conferidos pelo **conteúdo** (extensão trocada é recusada). Sem SVG nem GIF.
- **No cadastro novo**, a foto é enviada logo depois que o usuário é criado; se a foto falhar, o usuário fica criado e a tela avisa que só a foto não foi enviada.
- Trocar ou remover a foto (e excluir o usuário) apaga a anterior do armazenamento. O endereço da foto muda a cada troca, então ninguém vê a antiga do cache.
- Envio e remoção ficam no **histórico do usuário** ("Trocou a foto do usuário", "Removeu a foto do usuário").

## 24. Cores personalizadas

Todo lugar que tem cor oferece a paleta de sempre **e** a opção **Personalizada**: tags, status e prioridades do fluxo, tipos de tarefa, opções dos campos de seleção, capa do projeto, espaços da Documentação e, na Gestão de projetos, status, recursos, grupos e as opções das colunas de lista.

- A cor personalizada é escolhida no seletor de cor do navegador ou pelo código (`#1a7f37`, para colar a cor da marca); o código curto (`#abc`) também vale.
- O sistema usa o **tom** escolhido e ajusta o claro/escuro de cada uso (selos, bolinhas, fundos e capas), para o texto continuar legível no tema claro e no escuro — como faz com as cores da paleta. Cores quase neutras (cinzas) viram o cinza do sistema; cores muito saturadas são suavizadas.
- Nas listas compactas (status, recursos e opções da Gestão de projetos), a cor da paleta vale na hora; a personalizada é salva uma vez, ao fechar a escolha.
- A API aceita `#rrggbb` em todo campo de cor e devolve em minúsculas; outro formato é recusado.

## 25. Biblioteca de ícones

Projetos, tipos de tarefa e espaços da Documentação têm os seus ícones padrão. A **biblioteca da plataforma** acrescenta outros, escolhidos numa galeria grande (Lucide, mais de 1.700 ícones, no mesmo estilo dos do sistema).

- **Importar:** em **Configurações → Ícones**, quem tem `settings.manage` busca pelo nome (em inglês: "truck", "leaf"…), marca os ícones e importa de uma vez (até 60 por vez). Ícone já importado aparece marcado e não entra de novo.
- **Usar:** todos os seletores de ícone (projeto, tipo de tarefa, espaço) mostram os padrões do lugar e, depois, os da biblioteca — para todas as pessoas. Quem gerencia as configurações vê no seletor o atalho "Importar mais ícones da galeria" (abre em outra aba; o formulário não se perde).
- **Remover:** a tela mostra onde cada ícone é usado (projetos, tipos, espaços). Só sai da biblioteca o ícone que **ninguém usa**; senão a remoção é recusada e diz onde está em uso. Os padrões de cada lugar não saem.
- O servidor só aceita, em cada lugar, um ícone padrão dele ou um que está na biblioteca (o ícone que o item já tinha continua valendo).
- Importar e remover ficam no histórico ("Importou ícones", "Removeu um ícone").
- Os ícones importados são baixados só quando aparecem na tela — o carregamento inicial do sistema não aumenta.

## 26. Painel executivo

Tela **Painel executivo** (menu lateral) para a diretoria acompanhar, num lugar só, a **Gestão de projetos** e o **Kanban de atividades** de todos os projetos.

- **Quem vê:** quem tem a permissão **Ver painel executivo** (`executive.view`) — Admin por padrão; os outros perfis ganham pela matriz de perfis (ex.: um perfil Diretoria). Com ela, o painel mostra **todos os projetos**, mesmo os de que a pessoa não é membro, só para leitura; abrir um projeto, uma tarefa ou um elemento continua com a regra de acesso de sempre.
- **Filtros:** projetos (escolha múltipla; padrão **Todos os projetos**), **status do projeto** (Planejamento, Em andamento, Pausado, Concluído, Cancelado; escolha múltipla; padrão **Todos os status** — com status escolhidos, a lista de projetos mostra só os desses status) e período (padrão **Desde o início**; também este mês, últimos 90 dias, este ano e personalizado). O período vale para as entregas (o que foi concluído) e a série no tempo; a situação atual (abertas, atrasadas, saúde) é sempre a de hoje.
- **Arquivados:** ficam fora do portfólio, da Gestão e do Kanban; entram nas **entregas** e em **O que já foi feito**, marcados como arquivados.
- **Saúde do projeto:** a mesma do relatório da Gestão de projetos — o pior entre cronograma, progresso, parados e esforço. Os **problemas abertos não entram na saúde** (decisão da coordenação, 13/11/2026): aparecem só como contagem. Projeto sem elementos no quadro aparece como "Sem quadro de gestão"; o progresso dele vem das tarefas (concluídas ÷ não canceladas).
- **Entregas:** tarefa concluída no período, elemento de primeiro nível concluído no período (a data de conclusão é gravada quando ele entra numa etiqueta da categoria "feito" e apagada quando sai; elementos concluídos antes desta versão usam a última alteração como data) e marco "feito" com data no período.
- **Sem números por pessoa:** a visão é por projeto (decisão da diretoria).
- **Imprimir/PDF:** o botão gera uma versão limpa da tela para reuniões.
- O Claude (MCP) consulta o mesmo painel com `get_executive_dashboard`, com a mesma permissão.

### 26.1 Panorama executivo

Tela **Panorama** do menu (`/tracking`), para quem tem `executive.view`: a leitura da direção sobre os projetos supervisionados. Usa a mesma leitura do painel executivo (`GET /executive`), **já recortada pelos filtros no servidor** — por isso todos os blocos (síntese, indicadores, rosca, execução, tabela, marcos e entregas) mostram sempre os mesmos projetos.

- **Projetos supervisionados:** os não arquivados em **Planejamento, Em andamento ou Pausado**.
- **Filtros (valem para tudo):** Área (incluindo "Sem área"), Responsável (o responsável do projeto; sem ele, o dono) e Projeto — as opções são as dos projetos supervisionados, e a lista de projetos acompanha a área e o responsável escolhidos. Período: 30 dias, 90 dias (padrão), Este ano ou **Personalizado** (de/até; a outra ponta acompanha para o período nunca ficar invertido). Enquanto a leitura nova não chega, a tela mostra "Atualizando" — nunca números de outro filtro. Filtro sem projetos mostra "Nenhum projeto nestes filtros" com "Limpar filtros".
- **Corte de referência:** data e hora em que os números foram calculados.
- **Período:** vale só para o que foi entregue (tarefas concluídas e marcos feitos). As entregas incluem o trabalho concluído no período por projetos que **hoje já estão concluídos** (eles entram só nas entregas, não na carteira) e pelos arquivados. A situação (saúde, bloqueios, vencidas) é sempre a de hoje.
- **Pausado não é atrasado nem bloqueado:** projetos pausados ficam fora de "Bloqueios ativos", de "Tarefas vencidas" e de "projetos com a data-alvo vencida" (o trabalho está parado de propósito); aparecem como Pausado na quebra por status e na causa da tabela.
- **Avanço real e planejado (definição única):** os do fator **Avanço** da saúde do projeto (§26, `domain/plan-report.js`): elementos de primeiro nível não cancelados **com data**, ponderados pelo esforço estimado; o planejado é o esperado pelo tempo decorrido entre o início e o fim de cada elemento. Projeto com esse cálculo = **projeto com plano**. O mesmo número aparece no indicador, na barra real × planejado, na tabela e no resumo do projeto. O progresso pelas tarefas (de quem não tem plano) não entra no Panorama.

**Indicadores** (cada um com a regra em uma linha no próprio card):

1. **Projetos supervisionados:** quantos estão nos filtros, com a quebra por status (Planejamento, Em andamento, Pausado). Clique: a tabela mostra todos.
2. **Avanço real médio:** média simples do avanço real dos projetos **com plano**, com "n de N com plano"; ao lado, a média do planejado e o desvio em pontos (pp = real − planejado). Nenhum com plano: "Sem dados".
3. **Projetos em risco:** quantos têm a saúde **crítica**, e "+ n em atenção". Clique: a tabela mostra os em risco.
4. **Bloqueios ativos:** projetos (não pausados) com ao menos uma tarefa aberta bloqueada por outra ainda aberta, e o total dessas tarefas (cada tarefa conta uma vez). Clique: a tabela mostra esses projetos.
5. **Tarefas vencidas:** tarefas abertas com prazo antes de hoje (projetos não pausados) e quantos projetos têm a data-alvo vencida (nem concluídos, nem cancelados, nem pausados). Clique: a tabela mostra os projetos com tarefas ou data-alvo vencidas.

- **Síntese para a direção:** frase gerada pelos mesmos números, com até dois fatos na ordem de gravidade — projetos em risco, tarefas bloqueadas, tarefas vencidas, projetos com a data-alvo vencida, projetos em atenção ("1 projeto em risco e 4 tarefas bloqueadas."); sem nenhum, "Portfólio em ordem.". Linha de apoio: "n de N projetos em ordem · tarefas vencidas (se não estiverem no título) · tarefas entregues no período" e a **prioridade** = o fato mais grave. O enlace leva à tabela.
- **Saúde do portfólio:** rosca com Em ordem, Atenção, Em risco e Sem plano (sem quadro de gestão), cada uma com o número; **qualquer** parte (ou a legenda, pelo teclado) filtra a tabela; clicar de novo volta ao padrão; "Ver todos" mostra todos.
- **Execução vs. planejamento:** barras do real e do planejado (com a marca do planejado sobre o real) e o desvio; abaixo, as **tarefas concluídas por semana** (por mês acima de 120 dias) do período, com a marca ◆ nos baldes em que um marco foi concluído (pela data do marco) — sem marcos, sem marcas.
- **Projetos que requerem atenção:** projetos com saúde crítica ou em atenção, data-alvo vencida, tarefas bloqueadas ou tarefas vencidas (pausado sozinho não entra). Ordem: saúde crítica → data-alvo vencida (maior atraso) → mais tarefas bloqueadas → em atenção → tarefas vencidas. Colunas: projeto com a causa em uma linha, responsável, situação (etiqueta com ícone e texto), avanço real/planejado (barra com a marca do plano; "—" sem plano), bloqueios, data-alvo (vencida em vermelho, com os dias) e **Ver resumo**.
- **Resumo do projeto (painel lateral):** objetivo geral da Ficha (§30), estado e situação, avanço real × planejado, data-alvo, tarefas bloqueadas, vencidas e problemas abertos, próximo marco (o pendente já vencido primeiro), responsável, última atualização do projeto e "Abrir projeto" (com a regra de acesso de sempre).
- **Próximos marcos relevantes:** marcos da Gestão (`project_milestones`) pendentes já vencidos e os dos próximos 30 dias, em ordem de data, com o projeto e o **responsável do projeto** (o marco não tem responsável próprio). Etiqueta: "Vencido há n dias" (vermelho), "Hoje"/"Em n dias" até 7 dias (âmbar) ou "No prazo". Vencidos: até 20 na lista, com o aviso de quantos ficaram de fora.
- **Fora desta versão:** decisões pendentes da direção (o conceito ainda não existe no Avanza) e PDF próprio (o botão imprime a tela).

### 26.2 Panorama ligado ou desligado

Desde 22/11/2026 (aprovado pela coordenação em demonstração). Em **Configurações → Geral** (`platform.manage`, §15), o card **Panorama** tem um interruptor (**ligado por padrão**) e uma linha que diz o efeito: ligado, "Visível no menu para os perfis que têm permissão."; desligado, "Oculto para todos. Quem o tinha como página inicial entra em Tarefas." Vale ao **Salvar alterações**, como o resto da tela, e fica no histórico (`platform_settings.update`, `panorama_enabled` antes e depois).

- **Desligado vale para todos**, inclusive quem tem `executive.view` e o Super Admin: o Panorama sai do **menu lateral** e da **paleta de comandos** (Ctrl K), e o endereço `/tracking` (e o antigo `/executive`) leva a **Tarefas** — sem a Lista de tarefas (§44), à lista de projetos. Quem tem só `reports.view` (para quem o item do menu levava aos Relatórios) também deixa de ver o item; os Relatórios continuam em `/reports`.
- **Página inicial (§38):** o Panorama sai das opções e a API recusa escolhê-lo (`home_page: panorama_disabled`). Quem já o tinha — escolhido ou pela Automática — entra em Tarefas; o valor guardado **não é apagado**, então religar devolve o Panorama a essas pessoas. Escolher outra página continua valendo (e troca o valor guardado).
- **API e MCP:** enquanto estiver desligado, `GET /executive` (e o MCP `get_executive_dashboard`) responde **403 `PANORAMA_DISABLED`** para todos. A permissão é conferida antes: sem `executive.view` continua `FORBIDDEN`. Foi escolhido 403, e não 404, porque o recurso existe e volta ao religar; o código próprio deixa a tela distinguir "desligado" de "sem permissão".
- **Quem já está com a tela aberta:** o estado viaja na sessão (`GET /auth/me` → `platform.panorama_enabled`, lido por qualquer pessoa logada), relida ao voltar para a aba ou a cada 5 minutos; quem salvou vê o menu mudar na hora. Se o painel responder `PANORAMA_DISABLED` com o Panorama aberto, a tela relê a sessão e leva a Tarefas.
- Gravado em `platform_settings.values.panorama_enabled` (sem migration; ausente = ligado). O `PATCH /settings/platform` aceita só verdadeiro ou falso (`invalid_type`).

## 27. Configurador do filtro de projetos

Toda tela com filtro ou seletor de projeto (Kanban, Planejamento, Gestão de projetos, Timeline, Relatórios e Painel executivo) tem, ao lado dele, uma **engrenagem** que abre o configurador daquela tela.

- **Opções:** os **status do projeto** que aparecem (Planejamento, Em andamento, Pausado, Concluído, Cancelado; nenhum marcado = todos) e **só projetos de que participo** (dono ou membro — útil para quem vê todos os projetos, como administradores e diretoria).
- **Guardado por pessoa e por tela:** cada um tem a sua configuração, e cada tela a sua (o Kanban pode mostrar só os em andamento e a Timeline todos). Fica no servidor, então vale em qualquer computador. "Restaurar padrão" volta a mostrar todos.
- **Efeito:** o filtro/seletor de projetos da tela lista só os projetos que respeitam o configurador; o projeto aberto ou já escolhido continua na lista mesmo que não respeite. Nas telas que juntam vários projetos (Kanban em "Todos os projetos" e Painel executivo), "Todos os projetos" passa a ser todos os do configurador. Em Relatórios, que filtra um projeto por vez, o configurador limita só a lista de escolha. (A lista de Tarefas deixou de ter o filtro de projeto em 18/11/2026, §39; a configuração guardada para ela fica sem uso.)
- Não muda permissão nenhuma: só esconde da lista o que a pessoa escolheu não ver; não entra no histórico de auditoria.
- A mesma guarda de preferências (`user_preferences`) leva também o **desenho das tabelas** (`table_layout.<tabela>`, §54).

## 28. Tarefas ligadas aos elementos da Gestão de projetos

A Gestão de projetos é o **plano macro** do projeto (fases, entregas, cronograma); as tarefas são a **execução** do dia a dia. Uma tarefa pode ser ligada a um elemento (ou subelemento) da Gestão do mesmo projeto.

- **Onde ligar:** no painel do elemento (seção Tarefas: vincular uma tarefa existente, criar uma nova já ligada, desvincular) ou, pela API/MCP, com `plan_item_id`. No formulário da tarefa, a ligação é pela **etapa da Gestão** (abaixo), que cria a linha. Ligar exige poder editar a tarefa; elemento de outro projeto é recusado.
- **Progresso pelas tarefas:** elemento que não está "feito" e tem tarefas ligadas tem o progresso = tarefas concluídas ÷ tarefas ligadas (canceladas não contam). Isso vale antes do progresso dos subelementos e do informado à mão; o elemento "feito" continua 100%. O quadro mostra "pelas tarefas · 3/5". A saúde do projeto e o Painel executivo usam esse mesmo progresso.
- **Excluir o elemento** desliga as tarefas (elas continuam existindo, sem elemento). Ligar, trocar e desligar ficam no histórico da tarefa ("Elemento da Gestão").
- O Claude (MCP) liga com `plan_item_id` em `create_task`/`update_task` e filtra com `list_tasks`.

### Etapa da Gestão no formulário da tarefa (desde 2026-11-18, ADR-052)
- **Campo "Etapa da gestão"** (coluna da esquerda, logo abaixo de Etiquetas): lista as etapas do quadro do projeto com o número e o nome ("1.0 Base de clientes e critérios"; subetapas "2.1 …" recuadas) e **Sem etapa** (o padrão). Aparece só para quem vê a Gestão (`plan.view`) e quando o projeto tem pelo menos uma etapa. Substitui o antigo campo "Elemento da Gestão" do formulário.
- **Criar com etapa:** na mesma transação, o sistema cria uma **linha nova** (elemento) no fim da etapa e liga a tarefa a ela: nome = título da tarefa; início = início planejado (sem ele, hoje — ou o prazo, se já venceu); fim = prazo (sem ele, o próprio início); responsável = o da tarefa (se ainda participa do projeto); status do quadro vazio, como todo elemento novo. Os dois históricos registram (elemento criado; tarefa com "Elemento da Gestão").
- **Cópia só na criação:** editar a tarefa depois não muda a linha (cada lado segue com os seus dados); o progresso da linha já vem da tarefa (regra acima).
- **Permissão:** basta ver a Gestão e poder criar a tarefa no projeto — a linha é criada pelo sistema em nome da pessoa, sem exigir `plan.edit`. Sem `plan.view`, a API recusa (`FORBIDDEN`). O Responsável TI não vê a Gestão: o campo não aparece e a API recusa.
- **Editar a tarefa:** se ela já está na Gestão, o formulário mostra a etapa só para leitura, com o nome da linha ("1.0 Base de clientes › Unir a base de clientes"); trocar ou desligar continua no painel do elemento. Se ainda não está, o campo de etapa aparece e cria a linha ao salvar (com o título, as datas e o responsável já editados). Tarefa criada pelo painel do elemento (já ligada) mostra a etapa dele só para leitura.
- **API:** `plan_group_id` em `POST /tasks` e em `PATCH /tasks/{id}` (só para a tarefa sem elemento; senão `already_linked`); não vai junto com `plan_item_id` (`exclusive`); etapa de outro projeto = `invalid_option`. O MCP aceita o mesmo em `create_task`/`update_task`.

## 29. Informe do projeto

Página do projeto → aba **Informe**: monta o informe do projeto com os dados da plataforma e baixa em PDF.

- **Quais tarefas entram:** toda tarefa entra por padrão (também as que já existiam). Na aba **Tarefas** do projeto, o botão de informe de cada linha (antes do "Visualizar") tira ou devolve a tarefa; a coluna **No informe** (escondida por padrão) mostra quais estão fora. Pode mudar quem edita a tarefa e tem a seção **Informe** no perfil (`projects.report`, §35; a aba Informe também depende dela); não exige os campos obrigatórios do status e fica no histórico da tarefa ("No informe: Sim → Não").
- **O que o informe mostra:** capa (projeto, início, data de corte e equipe = responsáveis das tarefas do informe), resumo com indicadores (dias corridos e úteis, tarefas concluídas, marcos alcançados, fases encerradas) e cronograma, avanço por fase, marcos, linha do tempo dia a dia (Diário, marcos e tarefas pela data do fato — mesma regra do Histórico), tarefas por situação e próximos passos (marcos pendentes e tarefas abertas pelo prazo). Cada seção pode ser desligada; a numeração acompanha.
- **Fases:** elementos de primeiro nível de um grupo da Gestão de projetos (e dos subgrupos dele), com a etiqueta de status e o progresso do quadro; sem escolha, o primeiro grupo do quadro. Só aparece para quem tem `plan.view`.
- **Período e corte:** "De/Até" recortam tarefas (pela data de início, ou o prazo), marcos e Diário; tarefa sem data só entra sem período. A **data de corte** é o "hoje" do documento: dias, fases em andamento e a linha tracejada do cronograma vão até ela. Tarefas canceladas aparecem na lista, mas não contam no total de tarefas.
- **PDF:** a prévia é o próprio documento A4; "Baixar PDF" abre a impressão do navegador ("Salvar como PDF"), com rodapé e número de página. Título, subtítulo, resumo, observações e opções ficam guardados no navegador de cada pessoa, por projeto.
- **API e Claude (MCP):** `PUT /tasks/{id}/report` (`{ in_report }`) e o filtro `in_report=true|false` em `GET /tasks`; toda tarefa sai com `in_report`. O Claude usa `set_task_in_report` e o filtro `in_report` de `list_tasks`.

## 30. Ficha do projeto

Página do projeto → aba **Ficha** (logo depois da Visão geral): para que o projeto existe, o que vai entregar, até onde vai e como se mede o sucesso — com o avanço calculado pelo que já está na plataforma.

- **Seções:** **Objetivos** (objetivo geral + objetivos específicos), **Funcionalidades**, **Alcance** (inclui / não inclui) e **Resultados esperados**. A **completude** conta quatro seções: objetivos (objetivo geral ou ao menos um específico), funcionalidades, alcance incluído e resultados.
- **Quem faz o quê:** quem vê o projeto e tem a seção **Ficha** no perfil (`projects.charter`, §35; o dono sempre) vê a ficha (os dados das tarefas vinculadas só com `tasks.view`); o Responsável TI só para leitura e só com as tarefas visíveis a ele (§33). Montar e editar: gestor ou dono do projeto (`projects.edit`, projeto não arquivado), como os marcos. Registrar a **medição** de um resultado: quem edita ou o **responsável** pelo resultado. Responsável = dono ou membro do projeto. Projeto arquivado: a ficha fica só para leitura.
- **Funcionalidade:** vinculada a tarefas do projeto. Avanço = tarefas concluídas / tarefas vinculadas (canceladas não contam). Estado **automático**: nenhuma começou → *Planejada*; alguma em andamento ou concluída → *Em desenvolvimento*; alguma tarefa aberta (nem concluída nem cancelada) com o prazo vencido (antes de hoje) → *Atrasada*; todas concluídas → *Entregue* (entregue ganha de atrasada). Quem edita pode fixar o estado à mão (inclusive *Atrasada* e *Cancelada*); "Automático" volta ao cálculo. Tarefa excluída sai do vínculo.
- **Objetivo:** vinculado a funcionalidades e resultados. Estado **automático**: algum resultado ou funcionalidade atrasada → *Em risco*; tudo entregue/cumprido → *Atingido*; algo andando → *Em curso*; senão *Pendente*. Funcionalidades canceladas não contam. Também pode ser fixado à mão. Item excluído sai do vínculo.
- **Resultado esperado:** indicador com partida, meta, unidade, início, prazo, frequência de medição e responsável. Cada **medição** (valor, data — hoje ou antes —, comentário) entra na série; a de data mais recente vira o **valor atual**. **Situação:** *Cumprido* (chegou à meta), *No caminho* (no ritmo de uma reta entre a partida no início e a meta no prazo), *Atrasado* (abaixo da reta, ou passou do prazo) ou *Sem dados* (nenhuma medição). Meta abaixo da partida = quanto menos, melhor. **Sem medir:** com frequência semanal (7 dias), mensal (31) ou trimestral (92), passou do intervalo desde a última medição (ou da criação).
- **Limites:** até 200 itens por projeto, 200 tarefas por funcionalidade e 50 vínculos por objetivo; objetivo geral até 2000 caracteres.
- **Histórico:** no projeto — `charter.updated` (objetivo geral), `charter_item.created/updated/deleted/reordered` e `charter_item.measured`. Mudanças atualizam a aba de quem está com ela aberta (tempo real).
- **Claude (MCP):** `get_project_charter`, `update_project_charter`, `create_charter_item`, `update_charter_item`, `reorder_charter_items`, `delete_charter_item`, `list_charter_measurements` e `add_charter_measurement`, com as mesmas permissões.

## 31. Urgência (semáforo)

Tarefas e projetos têm uma **urgência** em semáforo: 🔴 **Alta**, 🟡 **Média**, 🟢 **Baixa** — ou nenhuma (sem urgência, o padrão, inclusive do que já existia).

- **Tarefas:** coluna **Urgência** na aba Tarefas (do projeto e da lista geral). Quem edita a tarefa troca com um clique na célula (menu com as três opções e "Sem urgência"), sem exigir os campos obrigatórios do status; fica no histórico da tarefa ("Urgência: — → Alta"). No Kanban, o semáforo aparece no canto de cada cartão com urgência e há o filtro "Urgência".
- **Projetos:** coluna e filtro "Urgência" na lista de Projetos (quem edita o projeto troca com um clique) e campo no formulário do projeto; histórico em `project.updated`.
- **Diferença da prioridade:** a prioridade segue o cadastro de prioridades (ordem de atendimento); a urgência é o sinal rápido de "quanto aperta" para quem olha a lista. As duas convivem.
- **Filtro:** "Urgência" na barra de filtros (Alta, Média, Baixa, Sem urgência).
- **API e Claude (MCP):** tarefas — `PUT /tasks/{id}/urgency` (`null` limpa; sem exigir os obrigatórios), também `urgency` em `POST/PATCH /tasks`, e o filtro `GET /tasks?urgency=high|medium|low|none`; projetos — `urgency` em `POST/PATCH /projects` (`null` limpa) e `GET /projects?urgency=…`. O Claude usa `urgency` em `create_task`/`update_task`/`list_tasks` e `create_project`/`update_project`/`list_projects`.

## 32. Área responsável

Lista configurável em **Configurações → Áreas** (`settings.manage`), com as mesmas regras de status e prioridades (chave imutável, ordem, cor, ativa/inativa), mas **sem padrão**: tarefa e projeto podem ficar sem área (o padrão, inclusive para o que já existia). Carga inicial: Inteligencia Estratégica, Dpto. TI, Desarrollo e Innovación, Marketing, Contabilidad, Administración, Fertilizantes, Logística, Supply, Comex e Créditos (dado editável).

- **Tarefas:** coluna **Área** logo depois de Responsável, na aba Tarefas → Lista do projeto e na lista geral de Tarefas; quem edita a tarefa troca com um clique (menu com as áreas ativas e "Sem área"), sem exigir os campos obrigatórios do status, e também no formulário. Histórico: `task.updated` com o nome da área.
- **Projetos:** coluna "Área" na lista de Projetos (quem edita o projeto troca com um clique) e campo no formulário do projeto; histórico em `project.updated`.
- **Kanban:** o selo da área no cartão.
- **Filtro:** só o Panorama filtra por área na tela; o filtro "Área/Departamento" saiu da lista de Projetos (§37), das listas de Tarefas, do Kanban e do Planejamento (§39). Na API continua: uma área ou "Sem área" (`area_id=…|none`).
- Só áreas **ativas** podem ser escolhidas; a área inativa continua aparecendo onde já estava. Área em uso por tarefas ou projetos não se exclui (`AREA_IN_USE`, com as contagens): desative.
- **API e Claude (MCP):** `GET/POST /areas`, `PUT /areas/order`, `GET/PATCH/DELETE /areas/{id}`; tarefas — `PUT /tasks/{id}/area` (`null` limpa; sem exigir os obrigatórios), também `area_id` em `POST/PATCH /tasks` e o filtro `GET /tasks?area_id=…|none`; projetos — `area_id` em `POST/PATCH /projects` (`null` limpa) e `GET /projects?area_id=…|none`. O Claude usa `area_id` em `create_task`/`update_task`/`list_tasks` e `create_project`/`update_project`/`list_projects`, vê as áreas em `get_task_settings` e administra com `list_areas`/`create_area`/`update_area`/`delete_area`/`reorder_areas`.

## 33. Responsável TI

Papel de membro do projeto (`it`, **Responsável TI**), escolhido em Membros ou no Controle de acesso, para quem só precisa saber **o que o projeto precisa dele** (regra trazida da versão PocketBase, §24 de lá; ADR-051).

- **Ao abrir o projeto** vê uma tela só: o nome do projeto, o objetivo geral da ficha, **as tarefas atribuídas a ele ou marcadas "Visível para TI"** (§36) e as funcionalidades/resultados da ficha sob a responsabilidade dele (`GET /projects/{id}/brief`). Se o perfil dele tiver a seção **Ficha** (`projects.charter`, §35), ganha também a aba Ficha, só para leitura. Qualquer outra aba ou endereço do projeto (inclusive os antigos com `?tab=`) volta para essa tela.
- **Não vê** as demais tarefas, Gestão, Tarefas (Lista, Kanban, Planejamento, Cronograma), Informe, Arquivos, Membros, Histórico, Configurações, marcos, sprints nem a documentação do projeto: a API responde como se não existissem (`PROJECT_NOT_FOUND`/`TASK_NOT_FOUND`; o histórico, `FORBIDDEN`). Na ficha, as funcionalidades listam só as tarefas visíveis a ele (o avanço continua contando todas).
- **Nas tarefas visíveis a ele** age como colaborador daquela tarefa: muda o status (também pelo Kanban de outra tela), edita os campos, comenta, anexa, vê o histórico e as relações (só com outras tarefas visíveis a ele). **Não** exclui, não reatribui, não cria tarefas no projeto, não relaciona, não faz fork, não muda a marca "Visível para TI" nem o informe (`FORBIDDEN`). Na tarefa, o elemento da Gestão e a tarefa pai/de origem que ele não vê saem vazios.
- **Menções:** ele só menciona quem já aparece na tarefa (dono do projeto, autor, responsável, relator e quem comentou) — a lista da equipe é fechada para ele. A equipe só o encontra para mencionar nas tarefas visíveis a ele; na Gestão, nunca.
- **Telas que juntam projetos** (não existiam na versão PocketBase; decisão por analogia com "fora de tudo, menos o que é dele"): na lista geral de **Tarefas** e nos **Relatórios** entram só as tarefas visíveis a ele (filtrar pelo projeto dele também vale, sempre com esse recorte); o **Kanban de todos os projetos** deixa o projeto de fora (Kanban é fechado a ele), mesmo pedindo pelo id; o **Painel executivo** segue só a permissão `executive.view` (quem a tem vê todos os projetos, como `projects.view_all`). O **tempo real** do projeto não é assinado por ele (a tela dele se atualiza ao abrir e pela rede de segurança). **Notificações e e-mails** chegam só das tarefas visíveis a ele, nunca de elementos da Gestão.
- **Dono do projeto, quem tem `projects.view_all` e quem não tem `projects.view` nunca ficam limitados**, mesmo com esse papel. No projeto em que é membro comum, tudo como sempre.
- O menu lateral segue o perfil global da pessoa; para escondê-lo, use um perfil próprio no Controle de acesso.
- **API e Claude (MCP):** papel `it` em `POST/PATCH /projects/{id}/members` e `my_role: "it"` em `GET /projects/{id}`; `GET /projects/{id}/brief`. O Claude usa `get_project_brief` e as mesmas regras valem em todas as ferramentas.

## 34. Projeto pai e subprojetos

Um projeto pode **fazer parte de um projeto maior** (o projeto pai), por exemplo um programa que reúne vários projetos. A ligação se escolhe no formulário do projeto (campo **Projeto pai**) ou com **Novo subprojeto**, no card Subprojetos da Visão geral do pai, que já cria o projeto ligado.

- **Um só nível:** o pai não pode ter pai e um projeto com subprojetos não pode virar filho. Também não vale ligar o projeto a ele mesmo nem a um pai arquivado (`parent_id`: `self`, `parent_is_child`, `has_children`, `parent_archived`). O banco também recusa o projeto como pai de si mesmo.
- **Quem liga:** só a um pai que a pessoa pode editar (gestor do pai com `projects.edit`); senão — inclusive pai que ela não vê —, `invalid_option`.
- **Onde aparece:** o subprojeto mostra o nome do pai acima do título, no cabeçalho da página do projeto (com link), e na lista de Projetos ("↳ pai"); o pai mostra o card **Subprojetos** na Visão geral, com estado e entrega de cada um, e a quantidade na lista. Na API, o filtro de projeto pai (só projetos principais, ou os filhos de um pai) — `GET /projects?parent_id=<id>|none`; na lista de Projetos ele saiu da barra (§37).
- **Independência:** cada projeto continua com seus membros, tarefas, ficha e permissões; ser membro do pai **não** dá acesso aos subprojetos (o card do pai lista só os filhos que a pessoa vê; a quantidade conta todos).
- **Arquivar ou excluir:** arquivar o pai não mexe nos filhos; excluir o pai solta os subprojetos (ficam sem pai — `ON DELETE SET NULL`).
- **Histórico:** criação e troca de pai ficam em `project.created`/`project.updated` com o nome do projeto pai ("Projeto pai").
- **API e Claude (MCP):** `parent_id` em `POST/PATCH /projects` (`null` solta) e no filtro de `GET /projects`; todo projeto sai com `parent` (`{ id, key, name, icon, cover }` ou `null`) e `child_count`. O Claude usa `parent_id` em `create_project`/`update_project`/`list_projects`.

## 35. Seções do projeto e Controle de acesso

O perfil decide **o que a pessoa vê dentro de cada projeto** em que entra, igual em todos os projetos (ADR-051).

- **Seções do perfil:** Ficha (`projects.charter`), Histórico (`projects.history`), Membros (`projects.members`) e Informe (`projects.report`). As demais abas seguem as permissões dos módulos: Gestão `plan.view`; Tarefas → Lista, Planejamento e Cronograma `tasks.view`, Kanban `kanban.view`; o Informe também precisa de `tasks.view`; Arquivos, quem vê o projeto; Configurações, quem administra o projeto. A **Visão geral** sempre aparece.
- **O dono do projeto vê tudo**, mesmo que o perfil dele não tenha a seção.
- **Fechado também por endereço e pela API** (não só escondido no menu): a aba sem a seção, aberta pelo endereço (ou por link antigo `?tab=`), volta para a Visão geral. O servidor responde `FORBIDDEN` na ficha (`/projects/{id}/charter`, itens e medições) sem `projects.charter`, no histórico (`/projects/{id}/history`) sem `projects.history`, no gerenciamento de membros (adicionar, trocar papel, remover outra pessoa e buscar candidatos) sem `projects.members` e em `PUT /tasks/{id}/report` (o que entra no informe) sem `projects.report`. **A lista de membros** (`GET /projects/{id}/members`) continua para quem vê o projeto, porque alimenta a escolha de pessoas (responsável, filtros, menções); o informe em si é montado na tela com as tarefas que a pessoa já vê.
- `GET /projects/{id}` traz `capabilities.sections` com as seções liberadas; a tela mostra só essas abas e `capabilities.manage_members` já considera a seção Membros.
- Na migração, todo perfil que já via projetos recebeu as quatro seções: nada muda até o administrador desligar alguma. Os perfis padrão Gestor, Membro e Leitor vêm com as quatro.
- **Controle de acesso** (Configurações, `permissions.manage`) reúne num só item do menu as abas **Por pessoa** (módulos, "o que vê dentro de cada projeto", o que pode fazer e em quais projetos entra — também com o papel Responsável TI), **Perfis** e **Permissões por perfil**. Os endereços antigos `/settings/roles` e `/settings/permissions` levam para essas abas. As regras de não escalar privilégio valem para as seções como para qualquer permissão.

## 36. Tarefas visíveis para TI

Na aba Tarefas → Lista do projeto, o botão **Visível para TI** (ícone de notebook, ao lado do informe) marca a tarefa para o **Responsável TI** do projeto (§33).

- O Responsável TI vê as tarefas **atribuídas a ele** e as **marcadas** — no resumo do projeto, na lista geral de Tarefas, nos Relatórios e ao abrir a tarefa. As demais continuam fechadas (`TASK_NOT_FOUND`); desmarcar fecha de novo.
- Quem edita a tarefa marca e desmarca (`PUT /tasks/{id}/it-visible`); o Responsável TI não muda a marca. Não exige os campos obrigatórios do status; fica no histórico da tarefa ("Visível para TI: Não → Sim").
- A coluna **Visível para TI** (escondida por padrão) mostra o que está compartilhado; na API, toda tarefa sai com `it_visible` e há o filtro `GET /tasks?it_visible=true|false`.
- **Claude (MCP):** `set_task_it_visible` e o filtro `it_visible` de `list_tasks`.

## 37. Filtros das listas de projetos

- As quatro listas (Todos os meus projetos, Em andamento, Concluídos, Arquivados) têm a barra numa linha só: **busca · Estado** (seletor) **· Prioridade e Urgência** (botões) e, à direita, **Limpar (n) · Colunas** (pedido da coordenação, 17/11/2026; ajuste de 18/11/2026).
- Sem a trilha de navegação no topo nessas quatro páginas (repetia o título); nas demais páginas ela continua.
- **Estado** oferece só os status da lista (Em andamento: planejamento, em curso, pausado; Concluídos: concluído, cancelado; Todos e Arquivados: todos).
- **Prioridade** (Crítica, Alta, Média, Baixa) e **Urgência** (Alta, Média, Baixa, Sem urgência) são botões que ligam e desligam, da maior para a menor e com o nome do grupo ao lado, na mesma linha (ajuste da coordenação, 17/11/2026); vários ao mesmo tempo valem como "ou" dentro do grupo e "e" entre grupos. Na API: `status`, `priority` e `urgency` aceitam vários valores separados por vírgula.
- **Sem quantidades** nos botões e nas opções de Estado (ajuste da coordenação, 18/11/2026): a lista não pede mais as contagens. A API continua oferecendo `GET /projects?facets=true` → `meta.facets` (quantos projetos há por valor, contando a lista, a busca e os outros filtros — não o próprio grupo).
- **Visual:** cada grupo de botões tem um traço à esquerda, o nome em letra pequena maiúscula ao lado e não quebra por dentro (em tela estreita a linha quebra entre os grupos). Os estados são distintos: parado neutro; mouse em cima, fundo cinza (sem verde, só em aparelho com mouse); ligado, verde cheio com ✓; ao clicar, encolhe um pouco (não com movimento reduzido); com o teclado, contorno verde. O Estado parado mostra o nome na cor normal do texto.
- **Limpar (n)** fica ao lado de Colunas e diz quantos valores estão marcados (ex.: duas prioridades e uma urgência = "Limpar (3)"; a busca conta um); sem filtro, o botão some mas guarda o lugar, para a barra não pular. Vale para todas as listagens padrão (tabelas); no Kanban, Planejamento, Cronograma e Relatórios o "Limpar filtros" também foi para a direita, sem número.
- **Departamento** e **Projeto pai** saíram da barra (as colunas continuam; a API ainda aceita `area_id` e `parent_id`). Um desses filtros guardado no navegador de antes é descartado ao abrir a lista: nada filtra escondido.

## 38. Página inicial por pessoa

- Em Configurações → Controle de acesso → Por pessoa, ao lado do Perfil, **Página inicial** define a tela que a pessoa abre ao entrar no Avanza (e em "Voltar ao início"); depois ela navega livremente.
- Opções: **Automática** (como antes: Panorama para quem tem `executive.view`; senão, Todos os meus projetos), Panorama, Todos os meus projetos, Em andamento, Concluídos, Arquivados, Tarefas (§44), Kanban e Documentação — só as que o perfil da pessoa abre.
- Se a pessoa perde o acesso à tela escolhida, entra na automática. Links de e-mail, avisos e o `?next=` do login continuam abrindo direto onde apontam.
- **Panorama desligado (§26.2):** ele sai das opções e não pode ser escolhido (`panorama_disabled`); quem o tinha (escolhido ou pela automática) entra em Tarefas, e o valor guardado fica para quando ele religar.
- Gravada em `users.home_page` (migration 0027; `''` = automática; lista fechada em `domain/user.js#HOME_PAGES`); muda por `PATCH /users/{id}` com `users.edit` (também para a própria) e fica no histórico (`user.updated`).

## 39. Filtros das tarefas, Kanban e Planejamento

Ajuste da coordenação de 18/11/2026: menos filtros, todos à vista.

- **Listas de tarefas** (página Tarefas e aba Tarefas → Lista do projeto): a barra tem só **Status, Prioridade, Urgência e Responsável**, mais "Minhas tarefas primeiro", **Limpar (n)** e Colunas. **"Mais filtros" saiu** (só existia aqui): Tipo, Projeto, Etiquetas, Situação (abertas/encerradas), Visível para TI e No informe deixaram de ser filtros; as colunas continuam (as escondidas por padrão seguem escondidas).
- Sem o filtro Situação, a lista deixa de abrir só com as tarefas abertas: mostra todas, e as encerradas aparecem riscadas. Para ver só um status, use o filtro **Status**.
- **Departamento/Área** saiu também do **Kanban** e do **Planejamento** (Backlog). A coluna e o selo da área continuam; só o **Panorama** filtra por área.
- **Filtro guardado de antes:** as listas de tarefas guardam os filtros no navegador (`kamban.table.tasks`, `kamban.table.project-tasks`). Um filtro que saiu da barra (Área, Situação, Tipo, Projeto, Etiquetas, Visível para TI, No informe) é descartado ao abrir a lista e apagado do navegador: nada filtra escondido.
- A API não mudou: `GET /tasks` continua aceitando `area_id`, `category`, `task_type_id`, `project_id`, `tag_id`, `in_report` e `it_visible` (o Claude/MCP e outras telas usam).
- **A página Tarefas do menu** mudou em 19/11/2026 (escopo Minhas/Todas, só as abertas, Prioridade e Urgência em botões, sem Responsável nem "Minhas tarefas primeiro"): ver §44. A aba Tarefas → Lista do projeto continua como descrito aqui.

## 40. Visão geral do projeto

- Coluna principal, nesta ordem: **Saúde do projeto** (para quem tem `plan.view` e o projeto tem quadro de gestão), **Descrição** e **Subprojetos**. Ao lado, numa coluna mais estreita, os **Detalhes**, para a saúde ganhar largura (os cards da saúde ficam em 4 colunas quando cabem; senão, 2).
- **Detalhes** mais compactos (nome à esquerda, valor à direita), na ordem: Plataforma (quando há), Status, Prioridade, Urgência, Área, Gestão, Desenvolvimento, Início, Entrega, Criado em e Atualizado em. **Sem a linha Dono** (ajuste de 18/11/2026): o dono continua em **Membros** (com a coroa) e se transfere em **Configurações → Transferir**; as permissões não mudam.

## 41. Vista de Em andamento por perfil (Direção e gerência)

- Em **Configurações → Controle de acesso → Perfis**, ao criar ou editar um perfil, **Vista de En marcha** (pt: "Visão de Em andamento") escolhe como a lista **Projetos → Em andamento** aparece para quem tem aquele perfil: **Gestão** (padrão, a lista de sempre) ou **Direção e gerência** (painel de consulta). Não há opção por pessoa: a pessoa segue o perfil (em **Por pessoa** a vista aparece só para leitura, sob o Perfil, e muda-se no perfil). Ao criar um "perfil próprio" a partir de um compartilhado, a vista é copiada.
- Gravada em `roles.ongoing_view` (migration 0028; `''` = Gestão; lista fechada em `domain/permissions.js#ONGOING_VIEWS`); muda por `PATCH /roles/{id}` (e na criação, `POST /roles`) com `permissions.manage` e fica no histórico (`role.updated` / `role.created`, campo `ongoing_view`). O **SUPER_ADMIN é imutável**: fica sempre em Gestão. A vista do perfil chega ao navegador em `GET /auth/me` → `role.ongoing_view`. **Desde 25/11 (§48): faz parte do "O que aparece" do perfil (`roles.hidden_screens`/`screen_starts`, migration 0038, que converteu o que estava gravado).**
- Só muda a lista **Em andamento** (`/projects/ongoing`); Todos, Terminados e Arquivados não mudam. Perfil em Gestão: a página fica exatamente como era.
- **Direção e gerência**, numa página só (rolagem), de cima para baixo:
  1. Título "En marcha" e descrição da lista. A equipe aparece no painel abaixo do cabeçalho.
  2. **5 indicadores clicáveis** (sem barra de progresso). A **base dos percentuais são os projetos em andamento** (planejamento + em curso + pausados, não arquivados, que a pessoa vê): **En marcha** mostra só a quantidade (é a base), com "planificación + en curso + pausados"; **En planificación**, **En ejecución** (em curso) e **Alta prioridad** (alta ou crítica, entre os em andamento) mostram "N · P %" com "de los N en marcha"; **Finalizados** (concluídos) mostra só a quantidade, com "concluidos · fuera del cálculo". **Ao entrar, nenhum indicador fica selecionado** e o painel mostra os em andamento (mesmo recorte de antes, sem destaque). Clicar num indicador o seleciona (verde) e filtra **o painel inteiro** (linha do tempo, gráficos, equipe e tabela); clicar de novo no selecionado limpa a escolha (volta ao recorte padrão, sem destaque). A faixa fixa "Filtrando todo el panel: … (N proyectos) · Quitar filtro" só aparece com um indicador, um departamento ou um estado escolhido.
  2a. **Dependências** (§42, por área: TI, Finanças…): faixa entre os indicadores e a linha do tempo, ⚠ ao lado do nome do projeto na linha do tempo e painel lateral.
  3. **Línea de tiempo** dos projetos do filtro que têm **início e entrega** reais (`start_date`/`due_date`); os sem datas simplesmente não são desenhados. Barras por estado (planificación azul, en curso verde, pausado âmbar, completado cinza, sempre com a legenda em texto), linha vermelha "Hoy", contorno vermelho em entrega vencida e dica ao passar o mouse (nome, estado, entrega). Sem clique nas barras.
  4. **Proyectos por departamento** (pizza com legenda clicável: quantidade e %, "Sin departamento" em cinza; o clique soma o departamento ao filtro) e, ao lado, **Estado de ejecución** (torta igual, desde 25/11/2026). O cartão **Tareas por proyecto** saiu do painel a pedido da coordenação (19/11/2026); as contagens de `GET /project-task-counts` seguem no painel do "+" do Equipo ahora.
  5. **Estado de ejecución** (ao lado dos departamentos): título e "N proyectos" à direita; **torta no mesmo formato da de departamentos** (ajuste 25/11/2026, aprovado em demonstração; antes eram barras): sector por estado com as cores de sempre (planificación azul, en curso verde, pausado âmbar, completado cinza) e a legenda ao lado com nome, quantidade e % (Planificación, En curso, Pausado; Completado só se houver). Estado com zero fica na legenda (0 %) e não desenha sector. Dica ao passar o mouse no sector (nome, quantidade e %). Clicar no sector ou na linha da legenda filtra o painel junto com os outros filtros; os outros sectores ficam atenuados; clicar de novo limpa.
  6. **Equipo ahora** (as demandas internas que a pessoa enxerga contam na atividade de quem executa, num bloco **"Demandas internas"** que leva à tela Demandas — §45): um cartão por pessoa (3 colunas no desktop, empilhados no celular) com os mesmos dados e grupos do botão "Equipo ahora" das listas (`GET /team-activity`: Trabajando ahora, Activo esta semana, Con tareas abiertas sin movimiento) e os movimentos à direita ("3 mov. · hace 4 horas"). **Desde 25/11/2026 a atividade é medida pelas ações da própria pessoa** (ver "Equipo ahora: ações da própria pessoa", abaixo): o cartão diz "Actuó en N tareas esta semana" e, **embaixo de cada projeto, até 3 tarefas em que ela agiu**, com a ação e quando ("pasó a Prueba · hace 4 horas", "comentó · hace 5 horas", "adjuntó 1 archivo · hace 6 días", "editó · ayer"); com mais, **"+N más"** abre o painel. Respeita o filtro: só os projetos dele e quem fica sem nenhum sai. O **"+"** de cada projeto (no cartão de uma pessoa) abre o painel lateral **"<Nome> en <Projeto>"** ("Lo que hizo en los últimos 7 días") com duas abas: **"Tareas de <Nome> · n"** (padrão: só as tarefas em que ela agiu, cada uma com a ação por extenso — "Pasó de Desarrollo a Prueba", "Comentó: «…»" —, quando e a chip de estado; sem ações, "<Nome> no actuó en tareas de este proyecto…") e **"Todo el proyecto"**: estado e nome, **Tareas** (executadas / faltan / % de avanço e a barra de duas partes), **Tareas recientes** (as que o "+" do Equipo ahora já traz, título completo, sem código, estado e "hace N días") e **Quién está trabajando**. Embaixo, "Abrir el proyecto". Aberto de outro lugar que não seja o cartão de uma pessoa, o painel é só o do projeto. Sem "Responsables" nem "Fechas".
  7. **Tabela** igual à de hoje (mesmas colunas e barra: busca, Estado, Prioridade, Urgência, Colunas), filtrada pelo painel (a interseção vai ao servidor). Ações da linha: só **Ver**.
- **Só consulta:** nessa vista somem criar, editar, arquivar, excluir e duplicar (o olho "Ver" fica; a urgência e o departamento da tabela não se trocam com um clique). **As permissões reais continuam as do perfil**: para impedir a edição em todo o Avanza (Kanban, tarefas, projeto), desligue as permissões de edição do **mesmo perfil** em Controle de acesso → Perfis → Editar permissões. Nada em RBAC mudou.

- **Equipo ahora: ações da própria pessoa (25/11/2026, aprovado em demonstração):** a atividade de cada pessoa é o que **ela mesma fez** nas tarefas nos últimos 7 dias, lido do histórico da tarefa (`audit_logs` com `entity_type = 'task'`; quem fez = `user_id`; `domain/team-activity.js`): mudar o status (de/para), um passo do fluxo do responsável (§45: atribuir, começar, passar, concluir, validar, devolver), comentar (ou editar o comentário), anexar, criar ou editar a tarefa (qualquer outra mudança: campos, relações, documentos, exclusões). **Mudar a tarefa de outra pessoa conta para quem mudou, não para o dono da tarefa** (antes, qualquer mudança na tarefa contava como atividade de quem era o responsável). Linhas sem pessoa (rotinas) não contam.
  - **Grupos** (mesmo significado de antes, medido pelas ações próprias): **Trabajando ahora** = tem tarefa atribuída em andamento **e** agiu na janela; **Activo esta semana** = agiu na janela (em tarefa dela ou de outra pessoa do projeto, aberta ou concluída); **Con tareas abiertas sin movimiento** = tem tarefas abertas atribuídas e não agiu na janela (com tarefa em andamento, "parada"). A pessoa aparece num projeto se agiu nele na janela ou tem tarefas abertas atribuídas ali.
  - **Números:** `recent` = **em quantas tarefas** a pessoa agiu na janela ("Actuó en N tareas"); `actions` = quantas ações ("N mov."); `last_activity` = a última ação dela no projeto, mesmo antes da janela (o "sin movimiento hace 12 días" do parado); sem nenhuma ação, só "N abiertas".
  - **Tarefas em que agiu** (`acted_tasks`, até 20 por projeto): a última ação de cada uma (tipo, status de/para, as primeiras 80 letras do comentário ou a quantidade de anexos) e a data, da mais recente para a mais antiga, com o status atual da tarefa.
  - Permissões como antes: só projetos em andamento vistos por inteiro e as demandas internas que quem consulta enxerga; ações em tarefas fora disso não aparecem. Leitura em lote (`taskRepository.listActions` e `lastActions`, `= ANY($1::text[])`, sem N+1).

- **Ambas (19/11/2026):** o perfil pode ter `ongoing_view = both`. Em Em andamento aparece no topo o seletor **Gestão | Direção e gerência**; abre em Direção e o navegador lembra a última escolha de cada pessoa. Perfil Admin (Angelica e Douglas) usa essa opção.

### Tabelas: larguras ajustáveis e filtro em cada coluna (ajuste 24/11/2026)

Vale para todas as listagens (o componente de tabela é um só):
- **Larguras:** arrastar o separador do cabeçalho ajusta a coluna — todas, também a do nome (antes ela nunca ficava mais estreita que o título mais longo, e a largura que sobrava era repartida entre as colunas, então o arrasto não valia). Sem nenhuma largura escolhida, a tabela se arruma sozinha, como sempre. Ao arrastar pela primeira vez, as larguras que estão na tela viram as escolhidas (nada pula) e a tabela passa a respeitá-las exatamente: o que não cabe corta ou quebra dentro da coluna, e o espaço que sobra fica numa coluna vazia antes das ações. Setas do teclado ajustam de 16 em 16 px; **duplo clique** devolve a coluna à largura original. Ficam guardadas por tabela, na conta da pessoa desde 27/11/2026 (§54; as guardadas antes deste ajuste não valem).
- **Filtro na coluna:** toda coluna com filtro tem um **funil** no cabeçalho, que abre as opções (com busca quando são muitas). É o mesmo filtro da barra — o que se marca num aparece no outro — e conta em "Limpar (n)". A coluna filtrando fica marcada (fundo e traço na cor do botão principal, funil cheio). A coluna do nome filtra pela busca ("contém"). Alguns filtros ficam só na coluna (ex.: Projeto e Prazo na Lista de tarefas).
- **Barra:** os seletores e menus ficam juntos, um ao lado do outro, e depois os grupos de botões. Além das larguras fixas do AppToolbar, a barra mede a si mesma: quando não cabe, os grupos de botões viram seletores, depois "Colunas e ações" fica só com o ícone e "Limpar" só com o número — nunca corta o que está à direita.
- **Lista de tarefas do menu:** filtros novos **Responsável** e **Atribuída a** na barra (várias pessoas ao mesmo tempo, com "Sem responsável" / "Sem atribuir"), ao lado de Status e Empresa; no funil da coluna, **Projeto** e **Prazo** em grupos (Vencidas, Hoje, Próximos 7 dias, Mais adiante, Sem prazo — pelo "hoje" de quem olha). O nome da tarefa quebra em até duas linhas e depois corta com "…" (inteiro na dica).

### "Com cópia" na tarefa (ajustes de 24/11/2026)

Ao abrir uma tarefa de projeto ou uma demanda interna, logo abaixo do responsável há o campo **Com cópia**: um ou mais e-mails (até 5), opcional. Serve para avisar quem não usa o Avanza — o caso que motivou: a caixa do suporte de TI, cujo sistema de chamados abre o chamado a partir do e-mail.
- Cada endereço recebe **um e-mail só, na criação**: assunto `[código] título` (o sistema de chamados usa o assunto como nome), quem abriu, o responsável, projeto, prioridade, urgência, empresa, prazo, a **descrição** (até 2000 caracteres) e o botão da tarefa. Não recebe comentários nem mudanças depois, e não vira usuário nem notificação da plataforma.
- No idioma de quem abriu. Sai pela fila de e-mails, na mesma transação da criação; com o envio de e-mails desligado, a tarefa nasce igual e nada é enviado.
- O histórico da tarefa guarda para quem foi (`task.created` → **Com cópia**).
- Os endereços usados ficam lembrados no navegador de cada pessoa ("Usados antes") para não digitar de novo.
- **Tarefa que já existe:** o mesmo campo aparece ao **editar** a tarefa ou a demanda, no mesmo lugar, sempre vazio (a cópia é um envio, não fica guardada na tarefa). Ao salvar, a tarefa é gravada e, em seguida, cada endereço recebe o mesmo e-mail da abertura, uma vez — o texto diz "colocou você em cópia nesta tarefa" e "Pedida por" continua sendo quem abriu. A tela diz para quem foi; com o envio de e-mails desligado, avisa que a cópia não saiu. De quem edita a tarefa; não exige os obrigatórios do status; o histórico guarda para quem foi (`task.updated` → **Com cópia**). Mandar de novo para o mesmo endereço manda outro e-mail (num sistema de chamados, abre outro chamado).
- API: `cc_emails` em `POST /tasks` e `POST /demands`; `POST /tasks/{id}/copy` para a tarefa que já existe.

### Tarefas por perfil (ajustes 23 e 24/11/2026)

Em Controle de acesso → Perfis, cada perfil tem o bloco **Tarefas** — só a tela, para a pessoa ver o que precisa sem se perder (o acesso continua nas permissões):
- **O que aparece:** uma caixa de marcar por tela — **Lista**, **Recebidas por mim**, **Atribuídas a mim**, **Pedidas por mim** e **Todas**. Por padrão todas marcadas (como antes). Sempre fica ao menos uma: a última marcada não se desmarca.
- **Ao entrar em Tarefas abre:** uma das telas marcadas (Lista ou "Caixa de entrada · caixa") — é para onde o item Tarefas do menu (e a paleta) leva; o item segue marcado na Lista e na Caixa de entrada. Desmarcar a tela de entrada passa a entrada para a primeira marcada.
- Ex.: Diretoria só com **Todas** marcada → entra direto na caixa Todas e não vê a Lista nem as outras caixas.
- Só as caixas marcadas aparecem na Caixa de entrada; sem `?box=` (ou com uma caixa que a pessoa não vê) ela abre na primeira visível. As abas **Lista | Caixa de entrada** só aparecem quando o perfil tem as duas. **Uma caixa só** (ajuste de 25/11/2026): sem os botões das caixas; sem a Lista, a linha começa com o nome "Caixa de entrada" e o número (§44). Sem a Lista, `/tasks` leva à Caixa de entrada; sem nenhuma caixa, `/tasks/demands` leva à Lista.
- A caixa **Todas** continua exigindo `projects.view_all`; o perfil só pode escondê-la. Ninguém fica sem nada: perfil sem a Lista cujas caixas marcadas a pessoa não pode ver (só a Todas, sem `projects.view_all`) volta a mostrar Recebidas por mim.
- É só tela: dentro de cada projeto as tarefas seguem como antes, e a API (`GET /tasks`, `GET /demands`) não muda — quem tem `projects.view_all` ainda chega a todas pelos projetos, pelo Kanban e pela busca. Restringir dados é tirar a permissão.
- Gravado em `roles.tasks_start`, `roles.tasks_list`, `roles.tasks_all_box` (migration 0034) e `roles.tasks_hidden_boxes` (migration 0035); listas fechadas em `domain/permissions.js#TASK_VIEWS` e `#TASK_HIDDEN_BOXES`; auditado em `role.updated`/`role.created`; chega ao navegador em `GET /auth/me` → `role`. O perfil próprio de uma pessoa herda tudo do perfil compartilhado. `tasks_list = mine` (Lista sem "Ver todas") segue aceito pela API, mas a tela do perfil só marca ou desmarca a Lista. **Desde 25/11 (§48): faz parte do "O que aparece" do perfil (`roles.hidden_screens`/`screen_starts`, migration 0038, que converteu o que estava gravado).**

### Projetos por perfil — listas do menu (ajuste 25/11/2026)

Em Controle de acesso → Perfis, cada perfil tem o bloco **Projetos — Listas no menu** (aprovado em demonstração) — só a tela, como as Tarefas do perfil; nunca por pessoa:
- Uma caixa de marcar por lista: **Todos os meus projetos**, **Em andamento**, **Concluídos** e **Arquivados**. Por padrão as quatro (como antes). Sempre fica ao menos uma: a última marcada não se desmarca.
- O menu lateral (e a paleta de comandos) mostra só as listas do perfil, na ordem de sempre. **Com uma só**, o item vira **"Projetos · <lista>"**, sem submenu, e leva direto a ela; segue marcado em todo `/projects/...` (o projeto aberto inclusive).
- Entrar pelo endereço de uma lista escondida (favorito, link antigo, "Voltar" de um projeto, `/projects?new=1` da paleta) leva à **primeira lista visível**, com a mesma query. A página de um projeto por link direto (`/projects/:id`) e "Meus projetos" (`/projects/mine`, fora do menu) seguem abrindo.
- **Página inicial** (§38): as opções de Projetos são só as listas do perfil da pessoa; a escolhida que o perfil deixou de mostrar e a automática (de quem não vê o Panorama) levam à primeira lista visível.
- Ex.: perfil do diretor só com **Em andamento** → o menu mostra "Projetos · Em andamento" e o link para Concluídos abre Em andamento.
- É só tela: as permissões do perfil seguem iguais e a API das listas (`GET /projects?view=`) não muda. Restringir dados é tirar a permissão.
- Gravado em `roles.projects_lists` (migration 0037; as visíveis separadas por vírgula, na ordem do menu; `''` = as quatro); lista fechada em `domain/permissions.js#PROJECT_LISTS` (validação `projectListsIssue`: lista, só as conhecidas, ao menos uma — senão `VALIDATION_ERROR`). Na API sempre a lista das visíveis (`projects_lists`), em `GET/POST/PATCH /roles` e em `GET /auth/me` → `role`; auditado em `role.updated`/`role.created` (campo `projects_lists`, como na API). O SUPER_ADMIN é imutável (as quatro). O perfil próprio de uma pessoa herda as listas do perfil compartilhado. **Desde 25/11 (§48): faz parte do "O que aparece" do perfil (`roles.hidden_screens`/`screen_starts`, migration 0038, que converteu o que estava gravado).**

## 42. Dependências por área (painel Direção e gerência)

> Até 19/11/2026 esta seção era "Dependências de TI". A regra foi generalizada para qualquer área (TI, Finanças…); a TI continua como uma área fixa e a configuração antiga dela continua valendo.

- **Onde:** só na vista **Direção e gerência** de Em andamento (§41), para quem tem `tasks.view`. Dados de `GET /dependencies` (calculados no servidor, `domain/dependencies.js`), atualizados junto com as tarefas: qualquer mudança de tarefa ou de relação no Avanza recarrega o bloco (chave sob `tasks`). `GET /ti-dependencies` continua para compatibilidade, só com a área TI.
- **Áreas:** **Configurações → Dependências por área** (`settings.manage`; rota antiga `/settings/it-people` leva à tela nova). Cada área tem nome e pessoas (`platform_settings.values.dependency_areas` = `[{ key, name, user_ids }]`; `GET/PUT /settings/dependency-areas`, histórico `platform_settings.update` com "Área: nomes"). Dá para adicionar, renomear e remover áreas e escolher as pessoas de cada uma. Regras: no máximo 20 áreas, nome até 40 caracteres e sem repetir, até 50 pessoas por área, **uma pessoa fica numa área só** (a tela já esconde quem está em outra área).
- **Área TI (fixa):** a área `ti` sempre existe (pode ser renomeada, não removida) e inclui também o **Responsável TI** de cada projeto (papel de membro `it`, §33), **só no projeto dele**. **Compatibilidade:** enquanto ninguém salvar a tela nova, a área TI é a lista antiga **Pessoas de TI** (`it_people`) — em produção, "Equipo de Informática" aparece como área TI sem migração. Ao salvar, a TI é espelhada em `it_people`; `GET/PUT /settings/it-people` continua funcionando e troca só as pessoas da TI.
- **Entrega:** tarefa **aberta** (status fora de concluído/cancelado) atribuída a uma pessoa de alguma área (ou ao Responsável TI do projeto). Cada entrega leva a **área** dela.
- **Prazo e cor, só pelo prazo da própria tarefa** (o encerramento do projeto não entra): **sem prazo** → âmbar "Sem prazo"; **vencida** → vermelho "dd/mm · vencida há N dias"; o resto → verde ("dd/mm · hoje", "dd/mm · amanhã", "dd/mm · em N dias"); "/aa" quando o prazo não é do ano atual. Saiu "depois do encerramento" (e o "vence em até 3 dias") das contagens, rótulos e totais. Totais: bloqueadas, sem prazo, vencidas e a validar.
- **Bloqueada por outra área:** tarefa aberta que **depende de** (ou é **bloqueada por**) uma entrega aberta — a mesma regra de "bloqueada" do resto do Avanza (`blocks`/`depends_on`). A tarefa pode ser de **outro projeto**: ela conta no projeto dela (com o chip "de <projeto da entrega>") e a entrega conta no dela ("bloqueia N tarefas (de <projeto>)").
- **A validar:** tarefa aberta ligada a uma entrega aberta só por **relacionada** (`relates`). **Nunca conta como bloqueio.** A linha é **só informação** (a tarefa, "Relacionada com <entrega>" e o chip do projeto): o botão **Confirmar bloqueio** saiu do painel em 25/11/2026 (aprovado em demonstração). Para transformar a relação em bloqueio, troca-se a relação na própria tarefa (Relacionamentos). A API não mudou: `pending[].can_confirm` continua em `GET /dependencies` (sem uso no web) e o botão só usava as rotas de relações de sempre (`POST /tasks/{id}/relations` + `DELETE /relations/{id}`), que seguem para os outros usos. Duas entregas relacionadas entre si não entram; tarefa já bloqueada pela mesma entrega também não.
- **Visibilidade:** só projetos não arquivados que a pessoa vê **por inteiro** — quem tem acesso limitado de Responsável TI (§33) não recebe aquele projeto; a entrega e a tarefa que espera por ela precisam estar visíveis.
- **Demandas internas** (§45, ajuste de 20/11/2026): a demanda **aberta** atribuída a alguém de uma área também é entrega dessa área, num bloco **"Demandas internas"** (sem link de projeto); entram as que a pessoa enxerga (todas com `projects.view_all`). Demandas não têm relações, então não bloqueiam nem ficam "a validar".
- **Faixa** (~48 px, âmbar suave), entre os indicadores e a linha do tempo: "⚠ Dependências · N bloqueada(s) · N sem prazo · N vencida(s) · N a validar | N projetos · Ver impacto ›" — **só os alertas que existem** (zero não aparece). Conta só os projetos afetados **do recorte do painel**; sem nenhum, a faixa some.
- **⚠ na linha do tempo:** botão pequeno ao lado do nome de cada projeto afetado ("Dependências neste projeto"; as barras não mudam de cor). Abre o painel só com aquele projeto e o link "Ver todos os projetos".
- **Painel lateral "Dependências":** sem subtítulo (as linhas de ajuda saíram em 20/11/2026). Sem cartões de números, sem "Entregas a cargo de…" e sem "Como é calculado". **Chips de área:** "Todas as áreas N" + uma chip por área com entregas (com a quantidade); escolher uma filtra o painel (só os projetos com algo daquela área; bloqueios e a validar ligados a entregas dela). Um bloco **por projeto**: cabeçalho com o nome e, à direita, **só o número de entregas pendentes**. Dentro, nesta ordem: **Bloqueado por outra área** (linhas vermelhas suaves: a tarefa e "Espera <título da entrega>" + chip "de <projeto>" quando é de outro projeto), **A validar** (linhas tracejadas, "Relacionada com <título>", só informação) e a lista de entregas com as colunas "Entrega" / "Prazo"; embaixo de cada entrega, a chip da área, "Esperando há N dias" e "bloqueia N tarefas (de <projeto>)". **Sem códigos de tarefa**; títulos inteiros, alinhados quando quebram.
- **Abrir a tarefa:** cada linha (bloqueada ou entrega) é um botão (teclado: Tab + Enter/Espaço) que abre por cima o painel de tarefa de sempre (descrição, campos, propriedades, "Abrir tarefa" e "Editar"), com "‹ Voltar a Dependências"; fechar volta para o painel.

## 43. Módulos da documentação

- **O que é:** lista única da empresa (ex.: Comercial, Marketing, Finanças) que organiza os espaços na tela inicial da **Documentação**. Cada espaço fica em um módulo ou em nenhum ("Sem módulo"). O módulo **não muda permissão**: quem lê e quem edita o espaço continuam pela visibilidade e pelo projeto (§13).
- **Tela inicial (`/docs`):** à esquerda, a coluna **Módulos** com **Todos (n)**, cada módulo (quadrado da cor + quantos espaços a pessoa vê nele), **Sem módulo** (só quando há espaço sem módulo) e **＋ Novo módulo** (só com `docs.manage`). Em **Todos**, os espaços aparecem agrupados por módulo, na ordem da lista (faixa da cor + nome + quantidade; módulo sem espaço não aparece) e "Sem módulo" no fim. Escolher um módulo mostra só os espaços dele (módulo vazio mostra um aviso). O filtro fica no endereço (`/docs?module=<id>` ou `?module=none`): o "voltar" do navegador volta a ele; um módulo que não existe mais volta para Todos. No celular, a coluna vira uma faixa rolável acima dos espaços. "Novo espaço" com um módulo escolhido já vem nesse módulo.
- **Cartão do espaço:** mostra **"Criado em dd/mm/aaaa"** (no formato do idioma) no lugar da chave; a chave continua no endereço e em "Configurar espaço". O **"⋯"** do cartão (só para quem configura o espaço: `docs.manage` e, no espaço de projeto, gestor do projeto) tem **Mover para módulo**: os módulos da lista e "Sem módulo" (o atual com ✓).
- **Gerenciar módulos (`docs.manage`):** o "⋯" de cada módulo (aparece ao passar o mouse ou com o foco) tem **Renomear ou trocar a cor**, **Subir/Descer na lista** e **Excluir módulo**. O módulo tem nome (obrigatório, até 60 caracteres, **único sem diferença de maiúsculas, acentos e espaços**) e cor de uma **paleta fixa** (as 10 cores das opções, sem cor livre). O novo entra no fim da lista. **Excluir** pede confirmação dizendo quantos espaços vão para "Sem módulo"; nenhum espaço nem página é apagado.
- **Dentro do espaço:** no topo da coluna do espaço (acima do nome) fica o botão **"← Todas as documentações"**, que volta para a tela inicial; com a coluna recolhida vira um ícone, e no celular aparece no topo do painel "Páginas do espaço". Abaixo do nome do espaço aparece o módulo (leva à tela inicial filtrada por ele). A trilha mostra **Documentação › Módulo › Espaço** (sem o nível do módulo quando o espaço não tem); o módulo leva à tela inicial filtrada por ele.
- **"Novo espaço" e "Configurar espaço"** têm o campo **Módulo** (lista + "Sem módulo"). Trocar o módulo de um espaço exige configurar o espaço (a mesma regra de editar o espaço).
- **Exportar o módulo:** o título de cada módulo na tela inicial tem **Exportar módulo** (ver "Exportar PDF", abaixo); o "⋯" do cartão passou a aparecer para **todos que leem** o espaço, com **Exportar PDF** (para quem configura, também Mover para módulo).
- **API e dados:** tabela `doc_modules` (`name`, `name_key` para a unicidade, `color`, `position`, `created_by`) e `doc_spaces.module_id` (sem módulo = `NULL`; excluir o módulo solta os espaços) — migration 0029. `GET /docs/modules` (`docs.view`; `space_count` = espaços que a pessoa vê), `POST`, `PATCH` (`name`, `color`, `position` = novo índice) e `DELETE /docs/modules/{id}` (`docs.manage`; devolve quantos espaços ficaram sem módulo); `module_id` em `POST`/`PATCH /docs/spaces` (`""` ou `null` = Sem módulo) e `module: { id, name, color } | null` nos espaços. Erros `DOC_MODULE_NOT_FOUND` e `DOC_MODULE_NAME_IN_USE`. Histórico: `doc_module.created/updated/deleted` (a exclusão grava quantos espaços saíram) e a troca de módulo entra em `doc_space.updated` (com os nomes dos módulos). MCP: `list_doc_modules` e `module_id` em `create_doc_space`/`update_doc_space`.

### Exportar PDF (pedido da coordenação, aprovado em demonstração em 22/11/2026)

- **Quem exporta:** quem lê o espaço (`docs.view` + visibilidade, §13) — as mesmas regras da tela. **Só sai o publicado:** página nunca publicada fica de fora e a página com rascunho pendente sai como foi publicada.
- **Onde:** na página (botão **Exportar PDF** ao lado de Versões, e no "⋯" da página; só quando ela já foi publicada); na tela inicial, **Exportar módulo** no título de cada módulo; no "⋯" do cartão do espaço, **Exportar PDF**.
- **Janela "Exportar PDF":** à esquerda, o que exportar — na página: **Esta página** (com o título), **Esta página e suas subpáginas** (n páginas; só quando ela tem subpáginas e o ramo **não** é o espaço inteiro) e **Documentação completa** (as n páginas do espaço); no módulo: só **Todo o módulo <nome>** (n espaços · n páginas: os espaços do módulo que a pessoa lê, pelo nome); no cartão: só a documentação completa. Com mais de uma página, **Capa e índice** (ligado) e **Incluir anexos** (ligado; só quando há anexos — páginas cujo título começa com "Anexo"). À direita, a pilha de folhas (capa ou página) e **≈ n folhas A4**: cada página começa numa folha nova e conta máx(1, palavras ÷ 290), + 2 com capa e índice, + 1 por espaço no módulo. **Cancelar** / **Ver e imprimir**.
- **Vista de impressão** (`/print/docs?…`, dentro do app autenticado, sem o menu e a barra; a escolha fica no endereço): barra fixa com **Voltar** (para a página, a tela inicial ou o módulo), o nome da escolha e quantas páginas, **Alterar seleção** (reabre a janela) e **Imprimir ou salvar PDF** (o navegador imprime ou salva em PDF; o botão espera as fontes e as imagens das páginas carregarem). Folhas A4: **capa** (faixa verde com o bloco escuro, "Avanza · Somax", "Documentação" ou "Módulo X", título grande — o espaço, a página de partida do ramo ou o módulo —, a descrição do espaço e Módulo, Projeto (ou Espaços, no módulo), Conteúdo e "Exportado em <data> por <pessoa>"); **índice** numerado na ordem de leitura (título + "Versão n · data"; no módulo, separado por espaço); no módulo, uma **folha de abertura** por espaço; e **cada página numa folha nova**, com o cabeçalho corrido (espaço · módulo · data), o número, o título, "Versão n · publicada em <data> por <pessoa>" e o conteúdo com o **mesmo leitor da página** (destaques, tabelas, imagens, código e links iguais à tela).
- **No papel:** A4 com margens 16/15/18 mm, "Avanza · Somax" embaixo à esquerda e "n / total" embaixo à direita; a capa ocupa a primeira folha inteira, sem margens nem rodapé. Não quebra dentro de tabelas, destaques, blocos de código, imagens e itens de lista, nem logo depois de um título. A vista é sempre clara (o tema escuro sai enquanto ela está aberta).
- **API:** `GET /docs/export?space=<chave>` ou `?module=<id>` (exatamente um) → `{ module, spaces: [{ …, pages: [{ id, parent_id, depth, title, version, published_at, published_by, words, content }] }] }` na ordem de leitura (página publicada debaixo de um rascunho sobe para o primeiro ancestral publicado). Espaço invisível = `DOC_SPACE_NOT_FOUND`; módulo inexistente = `DOC_MODULE_NOT_FOUND`; sem `docs.view` = `FORBIDDEN`. Uma busca só: a janela e a vista usam a mesma resposta (a escolha de página, ramo e anexos é feita na tela). Não grava histórico. ADR-059.

## 44. Lista de tarefas (menu Tarefas)

Pedido da coordenação, aprovado em demonstração (19/11/2026): a lista de todas as tarefas volta ao menu, com o que é de cada pessoa à frente.

- **Módulo próprio no Controle de acesso:** **Lista de tarefas** (`tasks.list`, módulo `task_list`), com interruptor por perfil em **Por pessoa** (logo abaixo de Tarefas, com a explicação do que faz) e na matriz **Permissões por perfil**. É só de tela: decide se o item **Tarefas** aparece no menu e se a página `/tasks` abre. **Não muda o que a pessoa vê**: as tarefas dentro de cada projeto, a tarefa aberta por link (`/tasks/{id}`), notificações, Kanban, relatórios, MCP e a API (`GET /tasks`) continuam com `tasks.view` e o acesso ao projeto, como sempre.
- **Depende de "ver tarefas":** sem `tasks.view` a lista não serve. Na tela, ligar Lista de tarefas liga também Tarefas; desligar Tarefas desliga a Lista. O menu exige as duas.
- **Na migração** (`0030_task_list_permission.sql`), todo perfil que já tinha `tasks.view` recebeu `tasks.list`: o menu aparece para todos até o administrador desligar no perfil. Os perfis padrão Gestor, Membro e Leitor vêm com ela; o SUPER_ADMIN tem tudo.
- **Menu:** **Tarefas** logo depois de Projetos. Na paleta de comandos (Ctrl+K), "Tarefas", "Criar tarefa" e "Buscar tarefas…" seguem a mesma regra (abrem `/tasks`); as tarefas encontradas pela busca da paleta continuam abrindo direto, com `tasks.view`. **Tarefas** também pode ser a página inicial da pessoa (§38).
- **Página** (`/tasks`): título "Tarefas", "As tarefas dos projetos a que você tem acesso." e **+ Nova tarefa** (com `tasks.create`). Acima da barra, **Minhas tarefas (n) | Ver todas (n)**:
  - **Minhas tarefas** (padrão de quem **não** tem `projects.view_all`; desde 20/11/2026 a última escolha fica guardada por pessoa, ver abaixo): as atribuídas a quem olha (`assignee_id=me`). **Ver todas:** as dos projetos que a pessoa vê (o recorte de sempre, inclusive o do Responsável TI, §36).
  - **(n)** = quantas tarefas **abertas** há em cada escopo, sem os filtros da barra.
  - **Só as abertas** (backlog, a fazer, em andamento): o filtro Status parado mostra **"Status: Abertas"** (desde 20/11/2026; antes, uma linha de texto ao lado). Escolher um **Status** mostra esse status, aberto ou encerrado. A coordenação decidiu não trazer de volta o filtro Situação (§39).
  - **Ordem inicial:** Minhas pelo **prazo** (mais próximo primeiro; sem prazo no fim); Todas pelas **movidas mais recentes**. Trocar de escopo volta à ordem dele; dentro do escopo, as colunas ordenáveis continuam.
- **Barra** igual à das listas de projetos (§37): busca · **Status** (seletor) · **Prioridade** e **Urgência** em botões que ligam e desligam (vários ao mesmo tempo: "ou" dentro do grupo, "e" entre grupos) · Limpar (n) · Colunas. **Sem Responsável** (o escopo decide) e **sem "Minhas tarefas primeiro"** (substituído pelo escopo nesta página; continua na aba do projeto e no Kanban).
- **Colunas:** **Tarefa** (o ícone do tipo e o título; o código saiu em 20/11/2026), **Projeto**, **Status**, **Responsável**, **Atribuída a** (ver abaixo), **Prioridade**, **Urgência**, **Prazo** (vencido em vermelho com "· vencida") e as ações (ver, editar e ⋯; excluir fica no ⋯ — ver "Colunas e ações"). Área, Tipo, Etiquetas, Etapa da gestão, Situação e Atualizada ficam ocultas por padrão em Colunas.
- **Nada filtra escondido:** a página guarda os filtros no navegador com uma chave nova (`kamban.table.task-list`; a antiga `kamban.table.tasks` deixa de ser usada); um Responsável, Área ou qualquer filtro fora da barra guardado ali é descartado ao abrir.
- **API:** `GET /tasks` passou a aceitar **vários valores separados por vírgula** em `priority_id` e `urgency` (aditivo; um valor continua valendo).

### Tela limpa, Responsável × Atribuída a e "Colunas e ações" (ajuste aprovado pela coordenação em demonstração, 20/11/2026)

- **Uma linha para a visão:** o cabeçalho tem só o título e os dois botões (sem subtítulo). Embaixo, **numa linha só**: Lista | Demandas · Minhas tarefas | Ver todas · Todas | Com projeto | Sem projeto e, à direita, **Colunas e ações**; na linha seguinte, a busca e os filtros Status, Prioridade e Urgência. Em Demandas, a mesma linha leva Lista | Demandas e as caixas (Recebidas, Atribuídas a mim, Pedidas por mim, Todas), sem descrição no cabeçalho.
- **Sem textos de ajuda** nas telas de Tarefas e Demandas e nos formulários e janelas delas (subtítulo, "só as abertas…", a nota de "Minhas tarefas", as descrições de cada caixa, as notas da carga da equipe, a descrição dos formulários de nova tarefa e nova demanda, as dicas do Markdown, da etapa da Gestão e do responsável, e as notas das janelas Passar, Concluir e Devolver). Ficam os estados vazios (a carga da equipe vazia diz "Ninguém com demandas abertas."), os erros, as validações e as dicas ao passar o mouse.
- **Sem o código nas linhas:** a Lista de tarefas, as linhas das Demandas e o topo do painel lateral (Visualizar) não mostram mais o código (ex.: ADP-6); ele continua na página da tarefa e na busca (por código ou título). A aba Tarefas → Lista do projeto mantém o código.
- **Indicadores da linha e do painel:** o checklist aparece só **enquanto falta algo** (ex.: "0/8"; some quando completo ou sem checklist) e o número de comentários saiu (as abas da tarefa continuam com a contagem). Subtarefas, anexos e bloqueio continuam. O Kanban não muda.
- **Responsável × Atribuída a:** **Responsável** = quem recebe e distribui (`demand_owner_id`, §45) ou, sem ele, a pessoa atribuída; **Atribuída a** = quem executa (`assignee_id`) — "Sem atribuir" (selo) quando há quem recebe e distribui mas ainda ninguém executa; "—" nos demais casos. Na tarefa comum as duas mostram a mesma pessoa. As duas colunas podem ser escondidas em Colunas e ações. O filtro **Responsável: Eu** da aba Tarefas → Lista do projeto segue a regra da coluna (`GET /tasks?responsible_id=me`: `COALESCE(demand_owner_id, assignee_id)`); antes filtrava só pela pessoa atribuída. A Lista do menu continua sem esse filtro (o escopo decide; "Minhas tarefas" segue a regra de sempre, com as demandas pedidas ou recebidas).
- **Colunas e ações:** o botão de colunas virou **Colunas e ações**, com a seção **Ações em cada linha** — Visualizar, Editar, Excluir e Mais (···). Padrão: Visualizar, Editar e Mais ligados; **Excluir desligado** (continua no ··· de cada linha, para quem pode, e na página da tarefa). Nada ligado = sem a coluna Ações. A escolha fica guardada com as colunas (por pessoa; na conta dela desde 27/11/2026, §54). Vale para a Lista do menu e para a aba Tarefas → Lista do projeto (a mesma tabela) e, desde 22/11/2026, para todas as tabelas — ver "Colunas e ações" e nomes das colunas em todas as tabelas, abaixo.
- **Página da tarefa:** no topo, **Status, Prioridade e Responsável**; com quem recebe e distribui, quatro campos — Status, Prioridade, **Responsável** (quem recebe e distribui, só leitura; muda no formulário) e **Atribuída a** (quem executa; muda pelo fluxo). A caixa **"Recebe e distribui"** saiu da página: o passo aparece como selo ao lado das etiquetas, os botões do papel (Atribuir, Começar, Concluir…) ficam junto de Editar, e **Propriedades** mostra Responsável, Atribuída a, Prazo (com hora) e Estimativa. O painel lateral continua com a caixa.
- **Quem vê tudo abre em "Ver todas":** quem tem `projects.view_all` abre a Lista em **Ver todas**; os demais em **Minhas tarefas**. Depois, vale a **última escolha da pessoa** (guardada neste navegador, por pessoa). **Ctrl K → Buscar tarefas** abre a Lista em **Ver todas** (`/tasks?scope=all&search=…`), para buscar em todas as tarefas que a pessoa vê; vale só para aquela entrada.

### "Colunas e ações" e nomes das colunas em todas as tabelas (aprovado pela coordenação em demonstração, 22/11/2026)

- **Em todo módulo:** toda tabela padrão (`AppDataTable`) com ações por linha tem **Colunas e ações** (Projetos, Usuários, Perfis, Campos, Empresas, Webhooks, Tokens de API, Auditoria, Relatórios, Gestão do projeto, Ficha, Tarefas…); a que não tem ações por linha mostra só **Colunas**. **Excluir começa desligado** em todas (no menu, com o nome da tela: Desativar, Arquivar, Revogar) e continua no ··· de cada linha, para quem pode, e onde já existia (ex.: a página do registro); numa tela sem outras ações no ···, ele aparece só para levar o Excluir. A escolha fica guardada com as colunas da tabela (por pessoa; na conta dela desde 27/11/2026, §54).
- **Nome de cada coluna:** no menu, cada coluna tem a caixa de mostrar/ocultar (a primeira, que identifica a linha, não se oculta) e um campo com o nome. Enter ou sair do campo grava; **vazio volta ao nome do sistema**; Esc desfaz o que foi digitado; **Restaurar nomes** volta todos. O cabeçalho, o botão de ordenar e o filtro que tem o mesmo nome da coluna passam a mostrar o nome novo. Até 40 caracteres.
- **Para mim × para todos:** o nome dado pela pessoa fica com as colunas da tabela: na conta dela desde 27/11/2026 (§54), com uma cópia no navegador (`kamban.table.<tabela>.labels`). Quem tem `platform.manage` vê também **Usar estes nomes para todos**: ao marcar, os nomes à vista passam a valer para todas as pessoas daquela tabela (e deixam de ser só dela); com a caixa marcada, cada nome gravado e o **Restaurar nomes** valem para todos. Ficam nas configurações da plataforma (`platform_settings.values.table_column_labels`: `{ tabela: { coluna: nome } }`; `GET /settings/table-column-labels` para quem está logado, `PATCH` com `platform.manage`), com histórico `platform_settings.update`.
- **Qual nome vale:** o da pessoa > o definido para todos > o do sistema (traduzido). O nome para todos é **um texto só**, igual nos três idiomas (quem usa outro idioma vê o mesmo nome); sem ele, cada idioma mostra o nome traduzido do sistema.
- **Uma tabela, um id:** cada tabela tem um id estável (`tasks` para a Lista do menu e a aba Tarefas do projeto, `projects` para todas as visões de Projetos, `users`, `roles`, `custom-fields`, `companies`, `webhooks`, `audit`…). Mesmo id = mesmos nomes; as colunas à vista continuam por visão, como antes.

### Duas linhas que não quebram e a Caixa de entrada (ajuste aprovado pela coordenação em demonstração, 22/11/2026)

- **Cabeçalho só com o título.** **Linha 1:** Lista | **Caixa de entrada** · Minhas tarefas | Ver todas · Todas | Com projeto | Sem projeto e, no fim, **＋ Tarefa de projeto** e **＋ Demanda interna**. **Linha 2:** busca · Status · Empresa · Prioridade · Urgência e, no fim, Limpar (n) e **Colunas e ações**. Na Caixa de entrada, a linha 1 leva as caixas e os mesmos dois botões no fim.
- **Regra para todos os módulos (pedido da usuária):** barras de ferramentas e de filtros **se adaptam à largura, mas nunca quebram em outra linha nem trocam as coisas de lugar**. A linha mede a própria largura e compacta em etapas: a busca é a primeira a encolher (até ~110px) e os seletores param em ~132px (o texto ganha reticências, nunca fica com duas letras); abaixo de 1440px, os grupos de botões com nome (Prioridade, Urgência) viram seletores compactos ("Prioridade: todas"; escolher ali troca a seleção por um valor; com vários escolhidos nos botões, "Prioridade: Alta +1"); abaixo de 1150px, **Colunas e ações** fica só com o ícone (o nome segue na dica e para o leitor de tela); abaixo de 1060px, os botões de criar encurtam ("＋ Tarefa", "＋ Demanda") e a aba vira "Caixa"; abaixo de 960px, os números das opções segmentadas somem, "Limpar (n)" vira ✕ com o número e os espaços diminuem. Só quando nem assim cabe (celular, ~780px) a linha rola na horizontal. Vale para toda barra de filtros padrão (listagens, Kanban, Planejamento, Cronograma, Relatórios).
- **Atribuída a** tem a mesma largura de **Responsável** (200px, também como mínimo): nome e sobrenome aparecem inteiros, mesmo para quem tinha guardado a coluna mais estreita.

### Caixa de entrada de uma caixa só, filtros numa linha, Lista sem "Com/Sem projeto", página da tarefa e linha do tempo (ajustes aprovados pela coordenação em demonstração, 25/11/2026)

- **Uma caixa só, sem a Lista (ex.: perfil só com Todas):** a linha **não mostra** as abas Lista | Caixa de entrada **nem** os botões das caixas. No começo da linha fica o nome **"Caixa de entrada"** com o número das abertas da caixa (soma de Sem atribuir, Atribuídas, Em andamento e Para validar), e a tela abre direto com os dados dela. Com a Lista e uma caixa só, ficam as abas (a aba já diz onde se está) e os botões das caixas também somem. Com duas caixas ou mais, nada muda. A dica do bloco **Tarefas** do perfil diz isso: "Com uma só marcada, a tela se chama Caixa de entrada, sem botões, e abre direto com esses dados."
- **Filtros numa linha só, para todos:** na caixa **Todas**, **Responsável**, **Atribuída a** e **Empresa** saíram do bloco embaixo dos números e subiram para a linha de Buscar · Projeto · Prioridade · Urgência, com o mesmo botão-menu ("Responsável: todos"; com escolha, "Responsável: César"). Cada um é de um valor só, como antes (ficam no endereço: `owner`, `assignee`, `company`); listas longas (pessoas) ganham uma busca no menu. **Limpar** tira todos de uma vez. Os números de cima seguem os filtros de pessoa também (como os da Bandeja). A linha compacta sem quebrar (`useFitToolbar`): primeiro os filtros perdem ": todos", depois os botões de criar encurtam, e assim por diante.
- **Lista sem "Todas · Com projeto · Sem projeto":** a Lista mostra sempre as tarefas com e sem projeto. Para ver só as demandas internas, o filtro **Projeto** (funil da coluna) ganhou a opção **Demanda interna** no topo (vira `kind=demand` na consulta; a API não mudou).
- **Formulário da tarefa de projeto com "Responsável (recebe e distribui)":** o campo **Status sai** do formulário (o status é do fluxo). Embaixo do responsável aparece **"Passo do fluxo:"** com o passo em selo — "Atribuída a Jorge Benitez", "Sem atribuir", "Em andamento", "Para validar"… Ao criar com responsável, o passo é "Sem atribuir"; ao ligar o responsável numa tarefa que já existe, o servidor decide o passo (§45), e fica o aviso de que muda pelo fluxo. Tirar o responsável devolve o campo Status. Sem responsável, nada muda. A demanda interna já não tinha o campo.
- **Página da tarefa no módulo Tarefas (`/tasks/{id}`: Lista, Caixa de entrada, notificações, busca):** a tarefa de projeto abre **no mesmo formato da demanda interna** — "← Voltar a …"; **código · projeto · tipo** ("Demanda interna" no lugar do projeto); título; selos do **passo do fluxo** (por extenso: "Atribuída a …") ou do **status**, da **prioridade** e da **urgência** — com permissão de editar, o status (só as transições permitidas), a prioridade e a urgência **trocam no próprio selo**, com "desfazer" e o "Preencha para mover" quando o status exige campos; os botões do papel (Atribuir, Começar, Passar a…, Concluir, Validar, Devolver) + Editar, Fork e Excluir. À esquerda: **Descrição**, **Campos de <tipo>** (só quando o tipo tem campos), **Checklist** (só quando tem itens) e uma só **Linha do tempo e comentários** (histórico e comentários juntos, do mais antigo ao mais novo, com o campo de comentar e as menções; "criou a tarefa" quando não há quem recebe e distribui). À direita: **Propriedades** só com o que tem dado — Projeto, Área/Departamento, Empresa, Pediu/Relator, Responsável, Atribuída a (com o fluxo), Abertura 🔒 (demanda interna), Início planejado, Prazo, Estimativa, Horas realizadas, Sprint, Elemento da Gestão — e as tarjetas compactas **Anexos (n)**, **Relações (n)** e **Documentação (n)** (esta para quem lê a documentação), que abrem o painel de sempre ao lado. Endereços antigos com `?tab=`: `attachments`, `relations` e `docs` abrem o painel; `comments` e `history` levam à linha do tempo. **Dentro do projeto** a tarefa continua abrindo como antes (a janela sobre o quadro/lista, com abas e campos rápidos).
- **"Lista | Linha do tempo" na Caixa de entrada (opção B):** no começo da linha dos filtros. **Linha do tempo** troca a lista (e a carga) por um **Gantt das tarefas da caixa e dos filtros atuais**, a toda a largura, no desenho da "Linha do tempo dos projetos" de Em andamento: agrupado por **Pessoa** (Atribuída a; padrão; "Sem atribuir" por último) ou **Projeto** ("Demanda interna" por último), com o número de tarefas e as horas estimadas de cada grupo, a linha de **HOJE**, a **cor do passo** (a mesma dos selos: Atribuída, Em andamento, Para validar; Sem atribuir quando tem prazo) e **contorno vermelho** quando o prazo venceu. Cada barra vai do **início planejado** (sem ele, da **abertura** da tarefa — a API não guarda a data da atribuição) até o **prazo** (o do fluxo, com hora; ou o dia de entrega). As **sem prazo não aparecem** — nota "N sem prazo seguem na Lista" — e as concluídas também não (em Atribuídas a mim, só o que está com a pessoa). Clicar no título ou na barra abre a tarefa (o "← Voltar" volta à caixa com os filtros); a dica mostra tarefa, passo e datas. Os números de cima e os filtros valem para as duas vistas. A vista e o agrupamento ficam lembrados **por pessoa, neste navegador** (`avanza.inbox.view.<usuário>`). Janela de até ~4 meses marca as semanas (segunda-feira); mais longa, os meses.

## 45. Demandas internas e o responsável que recebe e distribui

Pedido da coordenação, aprovado em demonstração (20/11/2026): pedidos a **uma pessoa** que não pertencem a um projeto — ela recebe, atribui à equipe dela com prazo e acompanha tudo. Na mesma entrega (extensão aprovada no mesmo dia), o **mesmo fluxo vale para uma tarefa de projeto** quando ela ganha um responsável que recebe e distribui; a tarefa continua no projeto.

- **Pessoas da demanda:** **Pediu** (`reporter_id`, quem abriu), **Responsável** (`demand_owner_id`: quem recebeu o pedido; fixo na demanda interna) e **Atribuída a** (`assignee_id`: quem executa; muda). **Departamento que pede** = a área da tarefa (`area_id`, lista de Configurações → Áreas). **Abertura** = `created_at` (automática, não muda, com data e hora).
- **Equipe do responsável:** as **outras pessoas da mesma área** em Configurações → **Dependências por área** (§42; uma pessoa fica numa área só). O próprio responsável também pode ficar com a demanda. **Responsável fora de qualquer área:** qualquer pessoa ativa pode receber.
- **Passos** (`demand_status`): **Sem atribuir** (nova) → **Atribuída** (o responsável escolheu quem executa) → **Em andamento** (quem executa começou) → **Para validar** (quem executa concluiu, com comentário do que foi entregue) → **Concluída** (quem pediu validou) — ou volta para **Em andamento** (quem pediu devolveu, com comentário). O status do fluxo de trabalho da tarefa acompanha o passo (Sem atribuir → status padrão; Atribuída → primeiro "a fazer"; Em andamento e Para validar → primeiro "em andamento"; Concluída → primeiro "concluído"), por isso a demanda concluída sai das "abertas", ganha as datas de início/conclusão e os lembretes de prazo valem.
- **Quem faz o quê** (o servidor confere; os botões só aparecem para quem pode):
  - **Abrir:** `tasks.create`. Obrigatórios: tipo, título, **Responsável** (qualquer pessoa ativa cujo perfil vê tarefas — não um departamento) e **Departamento que pede**; opcionais: descrição (Markdown) e prioridade (sem ela, a padrão). Quem pede **não** define início, prazo nem executor. Numeração própria: **DEM-1, DEM-2…**
  - **Campos do tipo** (correção de 20/11/2026): os mesmos da tarefa de projeto, configurados em Configuração → Tipos de tarefa. Ao escolher o tipo, o quadro **"Campos de <tipo>"** aparece abaixo da Descrição, com os padrões do tipo já preenchidos; são exigidos os obrigatórios sempre e os obrigatórios do status em que a demanda nasce (o status padrão, Sem atribuir); os ocultos nunca. Arquivo e imagem obrigatórios são escolhidos no formulário e enviados logo depois de criar. Os valores ficam na demanda e no histórico de criação (`cf:<rótulo>`).
  - **Atribuir / Reatribuir:** o **responsável** e quem tem **`projects.view_all`** (admins e SUPER_ADMIN; ajuste aprovado em 20/11/2026), em qualquer demanda — interna ou tarefa de projeto com responsável —, enquanto não chegou em Para validar. Quem vê todas escolhe na **mesma equipe** que o responsável (o responsável incluído); na linha do tempo o passo fica com o nome de quem fez. Começar, passar, concluir, validar e devolver continuam só dos papéis. Escolhe alguém da equipe, o **prazo com data e hora (obrigatório)** e a **estimativa em horas** (opcional). Trocar a pessoa volta o passo para Atribuída (a nova pessoa começa quando puder); manter a pessoa só troca prazo e estimativa.
  - **Começar · Passar a… · Concluir:** só quem está **atribuído**. Passar é para outra pessoa da equipe do responsável, com **comentário obrigatório** (o responsável é avisado; a carga muda de barra; volta para Atribuída). Concluir exige o **comentário do que foi entregue** e vai para Para validar.
  - **Validar · Devolver:** só quem **pediu**. Devolver exige comentário.
  - **Editar** (título, descrição, tipo, prioridade, departamento, urgência e os **campos do tipo**): quem pediu, o responsável, quem executa e `projects.view_all`. Os campos vêm preenchidos e seguem a regra da tarefa: exigem os obrigatórios sempre e os do **status atual** da demanda (o que acompanha o passo); trocar o tipo pede os do novo tipo e descarta os valores que ele não tem. Demanda aberta antes desta correção pede os obrigatórios do tipo na próxima edição pelo formulário. Status, executor, prazo e estimativa **não** mudam pela edição (`demand_flow`), nem pelo Kanban. **Excluir:** quem criou (com `tasks.delete`) ou `projects.view_all`.
- **Quem vê a demanda interna:** quem pediu, o responsável, quem executa **e quem já executou** (continua vendo depois de passar), as **pessoas da área do responsável** e quem tem `projects.view_all`. Os demais recebem "não encontrada" (também em comentários, anexos, histórico e notificações). Comentar: todos que veem; anexar: quem edita.
- **Linha do tempo:** cada passo vai para o histórico da tarefa com quem e quando — abriu para…, atribuiu/reatribuiu a… · prazo · horas, passou a… (com o comentário), começou, concluiu (com o que foi entregue), validou, devolveu (com o comentário) — e os comentários são os de sempre (menções e anexos). Na página da demanda, histórico e comentários aparecem juntos, do mais antigo ao mais novo.
- **Notificações** (as de sempre, no app; o e-mail só sai com a integração ligada): o responsável ao receber; quem passa a executar ao ser atribuído ou receber uma passagem; o responsável quando alguém passa e quando conclui; quem pediu quando conclui; quem executa e o responsável quando quem pediu valida ou devolve; nos comentários, também o responsável.
- **Quem vê todas também recebe o que é para ele** (ajuste de 20/11/2026): quem tem `projects.view_all` pode ser **mencionado** em qualquer tarefa, demanda ou elemento da Gestão (entra na lista de menções, menos para quem só trabalha naquela tarefa — Responsável TI ou participante de fora do projeto) e os avisos dirigidos a ele (menção, autor da tarefa, atribuição…) não se perdem por não ser membro. **Não** passa a receber avisos de tudo: só os que já eram para ele.
- **Onde aparece (módulo Tarefas):**
  - Botões **＋ Tarefa de projeto** e **＋ Demanda interna** (com `tasks.create`; desde 22/11/2026 no fim da linha das visões, §44). Cada botão abre **só o seu formulário** — "Nova tarefa" (o de projeto, que não muda) ou "Nova demanda interna" —, **sem** botões de tipo dentro da janela (ajuste aprovado pela coordenação em 20/11/2026: quem errou o botão fecha e abre o outro).
  - **Lista:** Minhas tarefas · Ver todas (desde 25/11/2026 sem "Todas · Com projeto · Sem projeto": a Lista mostra as duas, e o filtro Projeto tem **Demanda interna**, §44). "Minhas tarefas" inclui as demandas que a pessoa **pediu, recebeu ou executa**. A demanda interna mostra o chip **"Demanda interna"** na coluna Projeto, o passo na coluna Status e o prazo com hora; clicar abre a **página inteira** da demanda.
  - **Caixa de entrada** (era "Demandas"; es **Bandeja**, en **Inbox**; mesmo endereço `/tasks/demands`, links antigos continuam valendo): **Recebidas por mim** (grupos por passo, números de Sem atribuir/Atribuídas/Em andamento/Para validar, Atribuir/Reatribuir e **Carga da minha equipe**: por pessoa, demandas atribuídas e em andamento e as horas estimadas, barra pelas horas), **Atribuídas a mim** (Começar · Passar a… · Concluir), **Pedidas por mim** (Validar · Devolver) e **Todas** (só com `projects.view_all`, ver abaixo). A aba **Caixa de entrada** e o menu **Tarefas** mostram um selo com **o que espera por quem olha** (desde 22/11/2026): recebidas por ela ainda **Sem atribuir** + atribuídas a ela e não concluídas (**Atribuída** e **Em andamento**) + pedidas por ela **Para validar**. Cada demanda está num passo só, então nenhuma conta duas vezes; sem nada pendente, sem selo. Dentro da tela, "demandas" continua sendo o nome das coisas (caixas, números, carga).
  - **Todas** (aba só para quem tem `projects.view_all` — admins e SUPER_ADMIN; ajuste de 20/11/2026): **todas** as demandas da empresa — as internas e as tarefas de projeto com responsável —, com os mesmos passos e grupos, e o botão **Atribuir/Reatribuir** em cada linha que ainda não chegou em Para validar. Mostra os números de Sem atribuir / Atribuídas / Em andamento / Para validar **de todas**, os filtros **Responsável**, **Atribuída a** e **Empresa** (desde 25/11/2026 na linha dos filtros da Bandeja, com o mesmo botão-menu, §44; ficam no endereço, `?box=all&owner=&assignee=&company=`), a lista agrupada (cada linha com o responsável, quem executa e o chip do projeto ou "Demanda interna"; clicar abre a página inteira, como nas outras caixas) e o quadro **Carga das equipes**: por pessoa — todas as que têm demandas atribuídas ou em andamento —, quantas demandas e as horas estimadas. A lista traz até 100 (as mais recentes); havendo mais, um aviso pede para filtrar. Quem não tem `projects.view_all` não vê a aba; pela API, a caixa `all` responde **`FORBIDDEN`** e o resumo não traz os números nem a carga de todas.
  - **Página da demanda:** "← Voltar a …" (de onde veio), código · Demanda interna · tipo, título, passo e prioridade, os botões do papel + Editar; Descrição e **Linha do tempo e comentários**; à direita, Propriedades (Pediu, Departamento que pede, Responsável, Atribuída a, Abertura 🔒, Prazo, Estimativa) e Anexos. Desde 25/11/2026 é o formato de **toda** tarefa aberta no módulo Tarefas (também a de projeto), com a urgência nos selos, "Campos de <tipo>" e as tarjetas Anexos, Relações e Documentação — ver §44.
- **Projeto de sistema (onde as demandas moram):** um projeto oculto `kind = 'demands'` (chave **DEM**, sem dono) criado pela migration 0031. Ele **não é projeto de ninguém**: não aparece em nenhuma lista de projetos (Todos, Em andamento, Concluídos, Arquivados, botões de filtro, seletores de projeto, cores), nem no Kanban de todos os projetos, Painel executivo/Panorama e contagens por projeto. Em **Relatórios**, **Equipo ahora** e **Dependências por área** as demandas internas entram como um bloco **"Demandas internas"** (ajuste de 20/11/2026: ver §8, §41 e §42), sem link de projeto; abrir, editar, arquivar ou excluir pela API responde "projeto não encontrado", inclusive para quem vê todos os projetos. Demandas internas não entram em relações (bloqueios/dependências) nem em fork.
- **Tarefa de projeto com responsável que recebe e distribui** (extensão de 20/11/2026):
  - O formulário da tarefa de projeto (criar e editar) tem o campo opcional **"Responsável (recebe e distribui)"**: qualquer pessoa ativa, **mesmo de fora do projeto**. Escolher é como atribuir (precisa poder atribuir no projeto).
  - Com ele, a tarefa segue **o mesmo fluxo e os mesmos passos** da demanda (atribuir à equipe do responsável com prazo e estimativa, começar, passar, concluir, validar/devolver por quem pediu), com as mesmas notificações e a mesma linha do tempo. Status, executor, prazo e estimativa passam a mudar só pelo fluxo (o formulário trava esses campos; o Kanban recusa mover). Numa tarefa que **já existe**, o passo vem do que ela tem: sem executor, Sem atribuir; com executor, Atribuída (ou Em andamento, se já está em andamento); encerrada, Concluída — executor e status ficam. **Tirar** o responsável volta a tarefa ao normal.
  - **Acesso:** quem vê o projeto, como sempre. Quem participa do fluxo **sem ser do projeto** (o responsável, quem executa agora ou antes, quem pediu) vê e trabalha **só nessa tarefa** (comentar, começar, passar, concluir, anexar, editar os campos dela) — **não** vê o projeto nem as outras tarefas, não exclui, não relaciona, não faz fork e não troca o responsável; as referências ao resto do projeto (elemento da Gestão, tarefa pai) ficam ocultas. Quem executa é validado pela **equipe do responsável**, não pela lista de membros do projeto. A equipe do responsável **não** ganha a tarefa de projeto só por ser da área.
  - **Onde aparece:** continua no projeto (lista, Kanban, Gestão, relatórios, painéis, Dependências) como tarefa de projeto; também nas caixas **Recebidas / Atribuídas / Pedidas** com o chip do **nome do projeto** e na **Carga da minha equipe**. No painel lateral, o quadro **"Recebe e distribui"** mostra o passo, o responsável, a quem está atribuída, o prazo com hora, a estimativa e os botões do papel; na página da tarefa (desde 20/11/2026, §44) esses dados ficam no topo (Responsável e Atribuída a) e nas Propriedades, e os botões junto de Editar. Na lista, conta como **Com projeto**; a coluna **Responsável** mostra quem recebe e distribui e **Atribuída a**, quem executa.
- **Decisões que ficaram como proposta (a confirmar com César):** passar demanda só dentro da equipe e com comentário obrigatório; ao concluir, vai para **Para validar** de quem pediu (que fecha ou devolve), e o responsável acompanha na caixa dele; **só o responsável distribui** (quem pede não abre a demanda já com executor).
- **API e dados:** migration **0031** (`projects.kind` + índice único por tipo de sistema; `owner_id` opcional só para projeto de sistema, com `CHECK`; `tasks.demand_status`, `demand_owner_id`, `demand_past_assignees`; o prazo usa o `due_date` que já existia, agora com a hora). Rotas `GET/POST /demands` (`POST` com `custom_values`, como `POST /tasks`; caixas `received|assigned|requested|all`, filtros `owner_id` e `assignee_id`; `all` só com `projects.view_all`), `GET /demands/overview` (`pending` = o selo da Caixa de entrada; com `projects.view_all`, também `counts.all` e `all_team`), `GET /demands/owners`, `GET /demands/{id}/team` (o responsável, quem executa e `projects.view_all`), `POST /demands/{id}/assign|start|pass|conclude|validate|return`; `GET /tasks` com `kind=project|demand` e `mine=true`; `demand_owner_id` em `POST/PATCH /tasks`; toda tarefa sai com `demand` (`{ status, owner, due_at, opened_at }` ou `null`; no detalhe, também `actions`) e a demanda interna com `project: null`. Nos painéis, a caixa das demandas sai com `kind: 'demands'` (`GET /reports` → `breakdown.rows[].label.kind`; `GET /dependencies` → `projects[].project.kind`; `GET /team-activity` → `people[].projects[].project.kind`). Erros: `DEMAND_STATE_CONFLICT` (ação fora do passo), `fields.demand_flow`, `not_in_team`, `same_assignee`. Histórico: `task.demand_assigned|reassigned|started|passed|concluded|validated|returned`. Notificações: `demand_received`, `demand_passed`, `demand_concluded`, `demand_validated`, `demand_returned` (e `assigned`). MCP: `list_tasks` traz `demand` e filtra por `kind`; `create_task`/`update_task` aceitam `demand_owner_id`; as ações do fluxo ficam na tela. ADR-057.

## 46. Empresas

Pedido da coordenação, aprovado em demonstração (20/11/2026): saber de qual **empresa do grupo** é cada projeto e cada demanda interna, e filtrar as listas por ela.

- **Cadastro** (Configurações → **Empresas**, `platform.manage` — a mesma do Configurador geral): grade padrão com Empresa, Sigla, **Projetos e demandas** (quantos usam a empresa) e Estado (Ativa/Inativa), busca por nome ou sigla, filtro de estado e as ações **Editar** e **Desativar**/**Ativar**; botão **＋ Empresa**. Nome obrigatório (até 120), **único sem diferença de maiúsculas/minúsculas** (espaços repetidos viram um só); sigla opcional, gravada em **maiúsculas** (até 10: letras, dígitos e `. & -`).
- **Não se exclui: desativa-se.** A empresa inativa continua nos projetos e demandas que já a usam (e aparece neles), mas **não é oferecida** para registros novos nem nos filtros. Toda criação e alteração vai para o histórico (`company.created`, `company.updated`).
- **Projeto:** campo **Empresa** no formulário (criar e editar), com as empresas ativas. **Obrigatória ao criar quando existe ao menos uma empresa ativa** (sem nenhuma, o campo fica opcional — instalações e testes antigos continuam iguais). Os projetos que já existiam começam **sem empresa** e ganham uma ao editar; depois de ter empresa, o projeto não volta a ficar sem enquanto houver empresa ativa. A empresa aparece nos Detalhes do projeto e no painel de visualização.
- **Demanda interna:** campo **Empresa** no formulário "Nova demanda interna" — o **primeiro da coluna da direita**, sem texto de ajuda —, com a mesma regra (obrigatória quando há empresa ativa). Editar a demanda troca a empresa (só por uma ativa).
- **Tarefa de projeto:** **não guarda empresa — herda a do projeto.** No formulário "Nova tarefa" a Empresa aparece **só para leitura** (com cadeado, como a Abertura da demanda), acompanhando o projeto escolhido ("Sem empresa" se o projeto não tem). Uma `company_id` enviada para a tarefa de projeto é ignorada.
- **Onde aparece:** propriedades da tarefa (página e painel lateral) e da demanda; **Tarefas → Lista**: coluna **Empresa** (chip com o nome, "—" sem empresa; visível por padrão e no menu Colunas) e o filtro **Empresa** na barra (as ativas e "Sem empresa"); **Tarefas → Caixa de entrada → Todas**: o filtro **Empresa** ao lado de Responsável e Atribuída a, na linha dos filtros desde 25/11/2026 (fica no endereço, `?company=`). O filtro vale pela empresa que a tarefa mostra: a do projeto ou, na demanda interna, a dela.
- **API e dados:** migration **0032** (`companies` com `name_key` único; `projects.company_id` e `tasks.company_id`, chaves estrangeiras `RESTRICT`). `GET /companies` (qualquer pessoa autenticada: as ativas; `include_inactive=true` com `platform.manage` traz também as inativas e `project_count`/`demand_count`/`usage_count`), `POST /companies` e `PATCH /companies/{id}` (`name`, `short_code`, `active`; `platform.manage`; erros `COMPANY_NAME_IN_USE`, `COMPANY_NOT_FOUND`). `company_id` em `POST/PATCH /projects` e `POST /demands` (`fields.company_id`: `required`, `invalid_option`); `PATCH /tasks/{id}` da demanda interna aceita `company_id`. Projetos, tarefas e demandas saem com `company: { id, name, short_code } | null`; `GET /tasks` e `GET /demands` aceitam `company_id` (id ou `none`). MCP: `list_companies`; `company_id` em `create_project`/`update_project` e no filtro de `list_tasks`. ADR-058.

## 47. Avisar sobre uma página da Documentação

Pedido da coordenação, aprovado em demonstração (25/11/2026): quem carrega uma documentação para o desenvolvedor olhar precisa avisá-lo pelo Avanza, sem depender de mensagem por fora, e saber se ele já abriu.

- **Botão "Avisar"** na página publicada (ao lado de Editar, Versões e Exportar PDF; no celular, no "⋯"), só para quem **edita** o espaço. Página nunca publicada não tem o botão (ninguém a lê): a API responde `409 DOC_PAGE_NOT_PUBLISHED`.
- **Ao publicar** uma página (nova ou alteração), a mesma janela **abre sozinha** na leitura da página; **"Agora não"** fecha sem avisar ninguém. Voltar no navegador não a abre de novo.
- **A janela "Avisar sobre esta página"**: **A quem avisar** (várias pessoas, até 20) e **O que olhar** (opcional, até 500 caracteres). Só aparecem **pessoas ativas que leem a página** (`docs.view` + visibilidade do espaço, §43 — num espaço do projeto, quem vê o projeto); quem avisa não entra na lista. Pedir outra pessoa responde `400` com `user_ids: no_access`. Os perfis sem `docs.view` (hoje, os de TI) não aparecem: para eles, o caminho continua sendo o PDF anexado à tarefa.
- **Sugestão:** o **responsável de Desenvolvimento** do projeto do espaço (`dev_lead_id`) vem **marcado** e primeiro na lista, com a frase que explica por quê; pode ser tirado.
- **O aviso** chega como notificação `doc_shared` no **sino** ("Angélica pediu que você olhe “Tabla de costos”", com o projeto e o "O que olhar") e por **e-mail** (se a pessoa recebe e-mails; assunto "Documentação no Avanza | Projeto", linhas Projeto e O que olhar, botão **Ver página**). Clicar abre a página.
- **Quem abriu:** quando a pessoa avisada **abre a página**, o aviso fica "aberto em" (data e hora) e as notificações dela sobre a página viram **lidas**. Quem edita vê, abaixo de "Versão n · publicada por…", a linha **Avisada a:** com cada pessoa e **"a abriu há …"** ou **"ainda não a abriu"** (vale o aviso mais recente de cada pessoa: avisar de novo volta a "ainda não"). Quem só lê não vê essa linha.
- **Histórico:** `doc_page.notified` (quem foi avisado e se houve "O que olhar"). Excluir a página leva os avisos e as notificações dela.
- **API e dados:** migration **0036** (`doc_page_notices`; `notifications.doc_page_id`). `GET /docs/pages/{id}/notices/candidates`, `GET /docs/pages/{id}/notices` e `POST /docs/pages/{id}/notices` `{ user_ids, note }`; a notificação sai com `doc_page: { id, space_key, space_name, title, project_name }`. ADR-060.

## 48. "O que aparece" por perfil

Pedido da coordenação, aprovado em demonstração (25/11/2026): cada perfil escolhe o que aparece na tela — submenus, listas, caixas, visões, abas, blocos, filtros e botões — e onde cada módulo abre. Um mecanismo só, que absorveu os ajustes de tela que existiam (vista de Em andamento §41, Tarefas do perfil de 23 e 24/11, listas do menu Projetos de 25/11).

- **Onde:** Configurações → Controle de acesso → **Perfis** → no perfil, **"O que aparece"** (`/settings/access?tab=roles&screens=<id>`; também pelo link no "Por pessoa"). Um cartão por módulo do menu (Panorama, Projetos, Tarefas, Kanban, Documentação, Usuários, Configurações) com o **"Lo ve"** e o **"O que pode fazer"** do perfil (como hoje; mudam em "Editar permissões") e o bloco **"O que aparece"**: uma caixa de marcar por parte e, onde há escolha, **"Abre em"**. À direita, a **prévia** do menu lateral, da linha de cima de Tarefas, dos blocos de Em andamento e das abas do projeto, com o que está marcado.
- **Por perfil, nunca por pessoa.** O formulário do perfil ficou só com nome e descrição.
- **Só a tela:** esconder não tira permissão. A API continua validando tudo como antes (quem tem a permissão abre a lista escondida pelo endereço ou pela API). Uma parte que exige uma permissão que o perfil não tem não aparece, mesmo marcada (a caixa avisa com um cadeado: "Sem a permissão «…» não aparece").
- **Sempre fica uma:** em cada grupo, a última opção marcada não se desmarca (a API recusa um grupo todo escondido: `VALIDATION_ERROR` `required`). **Com uma só, não há botões de escolha** e a tela abre direto nela.
- **Tudo visível por padrão:** o perfil guarda o que está **escondido**; o perfil novo vê tudo, e uma parte nova do catálogo aparece para todos.
- **Catálogo** (chaves `<grupo>.<item>`, `domain/screens.js` e `web/src/domain/screens.ts`, iguais — o teste compara):
  - Panorama — `tracking.blocks`: síntese, indicadores, saúde, execução × planejamento, projetos que requerem atenção, próximos marcos (o Panorama não tem abas; os blocos são as partes reais da tela).
  - Projetos — `projects.lists` (Todos, Em andamento, Concluídos, Arquivados; **Abre em**), `projects.ongoing_views` (Gestão, Direção e gerência; **Abre em**, e a última escolha da pessoa neste navegador continua valendo), `projects.blocks` (Indicadores, Dependências, Linha do tempo, Por departamento, Estado de execução, Equipe agora, Tabela — os blocos da Direção e gerência; Equipe agora também sai da Gestão de Em andamento), `projects.tabs` (as dez abas do projeto) e `projects.task_views` (Lista, Kanban, Planejamento, Cronograma).
  - Tarefas — `tasks.screens` (Lista, Caixa de entrada; **Abre em**), `tasks.scopes` (Minhas tarefas, Finalizadas — desde 02/12/2026, §56 —, Ver todas — com um só, o nome com o número no lugar dos botões), `tasks.boxes` (Recebidas, Atribuídas, Pedidas, Todas; **Abre em**; a Todas segue exigindo `projects.view_all`), `tasks.views` (Lista, Linha do tempo; **Abre em**, e a última escolha da pessoa continua valendo), `tasks.filters` (Buscar, Projeto, Prioridade, Urgência, Responsável, Atribuída a, Empresa — os da linha da Caixa de entrada) e `tasks.create` (＋ Tarefa de projeto, ＋ Demanda interna; a paleta de comandos continua abrindo o formulário).
  - Kanban e Usuários — só "Lo ve" (permissão).
  - Documentação — `docs.actions` (Avisar, Versões, Exportar PDF).
  - Configurações — `settings.menu` (cada submenu: some do menu e da paleta; `/settings` leva ao primeiro visível).
- **Abas do projeto e seções do perfil (§35):** Ficha, Informe, Membros e Histórico continuam **permissões** (`projects.charter|report|members|history`), porque a API as valida — absorvê-las mudaria acesso, não só a tela. No "O que aparece" elas aparecem como as demais abas (esconder é só a tela) e, sem a permissão, com o cadeado. Aba escondida também fecha pelo endereço: leva à primeira aba que a pessoa vê (a Visão geral, a menos que o perfil a esconda). Se o perfil esconde justo todas as abas que a pessoa pode abrir, ficam as permitidas.
- **Conversão (migration 0038):** o que estava gravado virou chaves escondidas sem mudar o que cada perfil via — `projects_lists` → `projects.lists.*`; `ongoing_view` `''` → sem Direção, `executive` → sem Gestão, `both` → as duas com **Abre em** Direção; `tasks_list` `hidden` → sem a Lista, `mine` → sem "Ver todas"; `tasks_hidden_boxes` e `tasks_all_box` → `tasks.boxes.*`; `tasks_start` → **Abre em** de `tasks.screens` e `tasks.boxes`. Perfil sem caixa nenhuma: sem a Caixa de entrada (com a Lista) ou só Recebidas (sem a Lista). Os perfis do sistema, que estavam em Gestão, seguem só com a Gestão. As colunas antigas ficam no banco sem uso (para voltar atrás).
- **API e histórico:** `hidden_screens` (lista de chaves) e `screen_starts` (`{ grupo: item }`) em `GET/POST/PATCH /roles` e em `GET /auth/me` → `role`; omitir não muda; "Abre em" num item escondido = `VALIDATION_ERROR` `invalid_option`; esconder o item de entrada tira a entrada. `role.updated`/`role.created` gravam os dois campos como na API. Os antigos `ongoing_view`, `tasks_*` e `projects_lists` saíram da API.

## 50. Fixar tarefas no topo da Lista e linha do tempo estendida

Pedido da coordenação, aprovado em demonstração (26/11/2026, "Fijar tareas y Línea de tiempo extendida"). ADR-064.

### Fixar no topo da Lista (para todos)

- **Onde:** Tarefas › **Lista** (a do menu, §44). Em cada linha, o botão **📌 Fixar** (área de ações da linha, antes de Visualizar) e, no **⋯**, **Fixar no topo** / **Desafixar**. O pin não fixado aparece cinza e tênue; o fixado, **verde da marca e cheio** (desde o §51, antes na cor do destaque). O ícone aparece **uma vez por linha**.
- **Global:** fixar vale para **todas as pessoas** (não é preferência de quem fixa). As fixadas ficam **no topo** da Lista. Desde o §51 (fixar discreto) a linha fixada é **igual às outras** — sem as faixas "Fixadas · n" / "As demais", sem fundo nem borda de destaque; só o ícone muda.
- **Quem fixou e quando:** na **dica do ícone** — "Fixada por <nome> · <quando> — clique para desafixar" (há quanto tempo; sem o nome quando a pessoa foi excluída; sem o "clique para desafixar" para quem não pode). Desde o §51 não aparece mais embaixo do título.
- **Respeitam os filtros:** só sobem as fixadas que passam no escopo (Minhas tarefas / Ver todas), na busca e nos filtros da barra e das colunas; entre as fixadas, **a mais recente fica primeiro**; o resto segue a ordem escolhida (prazo, mais recentes, coluna ordenada).
- **Quem pode:** quem pode **editar a tarefa** (a mesma regra da edição no servidor: `tasks.edit`, colaborador do projeto ou do fluxo da demanda, projeto não arquivado). Sem isso, o botão aparece desligado (a dica de quem fixou continua aparecendo) e o ⋯ não oferece fixar. Desde o §55, quem não edita pode **fixar para si** e o "para todos" fica só para quem edita.
- **Máximo de 10 fixadas ao mesmo tempo** (no total, para todos). A 11ª recusa com `TASK_PIN_LIMIT` ("Já há 10 tarefas fixadas. Desafixe uma antes de fixar outra."). O limite é conferido sob trava, então duas pessoas fixando ao mesmo tempo não passam de 10.
- **Fixar não "mexe" na tarefa:** não exige os campos obrigatórios do status, não muda o "atualizada" (a ordem "movidas mais recentes") nem o status. Fixar o que já está fixado (ou desafixar o que não está) não muda nada.
- **Histórico:** `task.pinned` ("Fixou a tarefa no topo da Lista") e `task.unpinned` ("Desafixou a tarefa"), na mesma transação.
- **Excluir a tarefa** tira a fixação; excluir quem fixou deixa a fixação sem autor.
- **"Colunas e ações":** **Fixar** entra em "Ações em cada linha" (depois de Visualizar e Editar; **ligado por padrão**), por pessoa neste navegador, como as demais.
- **"O que aparece" (§48):** novo grupo **Tarefas — Ações em cada linha da Lista** (`tasks.row_actions`, item `pin`; exige `tasks.edit`, senão o cadeado). É o primeiro grupo **opcional**: pode ficar sem nenhum item marcado (a regra "sempre fica uma" não vale para ele). Esconder só tira o botão e o item do ⋯; **as fixadas continuam no topo** para esse perfil. Desde o §55 o grupo tem dois itens: **Fixar para mim** (`pin_mine`) e **Fixar para todos** (`pin`).
- **A aba Tarefas do projeto** não muda (sem o botão); as tarefas continuam trazendo `pinned` na API.
- **API:** `POST /tasks/{id}/pin` e `DELETE /tasks/{id}/pin` (devolvem a tarefa); toda tarefa sai com `pinned: { by, at } | null`; `GET /tasks?pinned_first=true` põe as fixadas primeiro (a Lista pede; sem o parâmetro, a ordem de sempre). Claude (MCP): `set_task_pinned` e `pinned` nos resumos de `list_tasks`.

### Linha do tempo das tarefas: formato estendido

- **Onde:** Caixa de entrada › **Linha do tempo** (§44, ajuste de 25/11).
- **Títulos inteiros:** desde o ajuste de 26/11 (§52) vão **inteiros numa linha só**, sem quebra e sem "…" (antes quebravam em até 2 linhas); a dica do título e a da barra mostram o **título completo**; a da barra também o **passo** e as **datas** (início → prazo, "(vencida)" quando passou).
- **Sempre abre estendida:** a coluna dos títulos toma a **largura automática** pelos títulos à vista. Desde §52 é a **largura medida do título mais longo**, sem o teto de 480px / 40% e sem o piso de 200px: as barras se estreitam para dar lugar (até o mínimo delas; abaixo disso, a linha do tempo rola para o lado).
- **Divisor** entre os títulos e as barras (separador vertical): desde §52 **só alarga** — nunca deixa a coluna abaixo do título mais longo, até sobrar o mínimo das barras; **← →** no teclado movem de 20 em 20px (← até o título mais longo, aí volta à automática); **duplo clique** volta à largura automática. **Restabelecer**, no cabeçalho, também volta.
- **Lembrada por pessoa neste navegador**, junto da visão e do agrupamento (`avanza.inbox.view.<pessoa>`, campo `labelWidth`; sem escolha, a automática); uma largura guardada menor que o título mais longo não vale (§52).

## 51. Fixar discreto e filtros de várias opções na Caixa de entrada

Pedido da coordenação, aprovado em demonstração (26/11/2026). ADR-065 (números por passo na resposta da lista).

### Fixar discreto (Tarefas › Lista)

- As fixadas **continuam no topo** (a ordem vem do servidor, `pinned_first`, §50), mas a linha fixada é **igual às outras**: sem as faixas "Fixadas · n" e "As demais", sem fundo e sem borda de destaque, e sem o "Fixada por…" embaixo do título.
- **Só o ícone muda:** sem fixar, cinza e tênue (como antes); fixada, **verde da marca** (`text-primary-text`, AA no claro e no escuro) e **cheio**.
- **Quem fixou e quando** vão para a **dica do ícone**: "Fixada por Ana · há 2 horas — clique para desafixar". Quem não pode fixar vê o botão desligado (`aria-disabled`) e a dica sem o "clique para desafixar".
- Com o botão escondido pelo perfil (§48) ou desligado em "Colunas e ações", as fixadas continuam no topo, sem nenhuma marca.

### Filtros de várias opções na Caixa de entrada

- **Os seis filtros** da linha — **Projeto, Prioridade, Urgência** e, na caixa Todas, **Responsável, Atribuída a e Empresa** — aceitam **várias opções**: marcar e desmarcar deixa o painel **aberto** (fecha com clique fora ou Esc); o botão mostra "Projeto: Finanças +1".
- **Dentro de um filtro, "ou"; entre filtros, "e".** Ex.: Projeto = Demanda interna + Finanças e Urgência = Alta → as demandas internas **ou** as de Finanças, desde que de urgência alta.
- **Projeto** tem a opção **"Demanda interna"** (`internal`), combinável com projetos (demandas internas **ou** desses projetos). **Empresa** aceita "sem empresa" (`none`) junto das empresas (na API).
- **No endereço:** as mesmas chaves (`project`, `priority`, `urgency`, `owner`, `assignee`, `company`), com os valores separados por vírgula. **Enlaces antigos** com um valor só continuam valendo.
- **API:** `GET /demands` aceita listas separadas por vírgula em `project_id`, `owner_id`, `assignee_id`, `company_id` e `priority_id` (cada id é validado; `project_id` aceita `internal`, `company_id` aceita `none`; até 100 valores) e filtra com `= ANY`. Um valor só continua igual.

### Números (indicadores) com filtro

- Os cartões **Sem atribuir · Atribuídas · Em andamento · Para validar** (Recebidas por mim e Todas) **sempre respeitam os filtros**: com algum filtro, usam `meta.counts` da própria lista — quantas há em cada passo **com os mesmos filtros**, contadas pelo servidor **sem a paginação** (antes, se a lista passava de uma página, os cartões voltavam ao total da caixa sem filtro). Sem filtro, os números da caixa (`/demands/overview`) como sempre.
- Enquanto a lista de um filtro novo carrega, os cartões mantêm os números do filtro anterior (não piscam).
- A **Lista** e a **Linha do tempo** usam a **mesma lista filtrada**: os seis filtros valem para as duas.

## 52. Linhas do tempo: títulos inteiros numa linha e cabeçalho por semanas

Pedido da coordenação, aprovado em demonstração (26/11/2026, pontos 3 e 4 de "Ajustes lista, filtros e Gantt"). Vale para as duas linhas do tempo: **Tarefas › Caixa de entrada › Linha do tempo** (§44/§50) e **Projetos › Em andamento › "Linha do tempo dos projetos"** (§41). Cabeçalho, sombreado, HOJE, coluna e divisor são peças comuns (`presentation/components/gantt`, cálculo em `domain/gantt-scale.ts`).

### Títulos e coluna

- **Título inteiro, numa linha só:** sem quebra e sem "…", no mesmo tamanho de letra de antes. Em Projetos, o **⚠** das Dependências (§42) segue ao lado do nome; a lista **"Sem data de entrega"** também mostra os nomes inteiros.
- **Largura da coluna = o título mais longo à vista**, medido na tela com a fonte de verdade (o ⚠ entra na medida). Sem o teto de 480px / 40% de antes (§50): **as barras se estreitam** para dar lugar.
- **Mínimo das barras:** por semanas, **16px por dia** (os números dos dias cabem); por meses, **24px por semana**; e a faixa atual cabe o seu rótulo ("Esta semana · 23–29 nov"). Se título + mínimo não cabem (tela estreita), **o conjunto rola para o lado** dentro do cartão — o título nunca é cortado.
- **Altura fixa e igual** em todas as linhas: 28px nas tarefas (também a faixa do grupo, que ocupa a linha inteira, em maiúsculas, com o resumo "n · h"), 24px nos projetos.
- **Divisor:** continua, mas **só alarga** — nunca deixa a coluna abaixo do título mais longo (o mínimo do separador é a largura medida); ← → de 20 em 20px; **duplo clique** volta à automática. Uma largura guardada antiga menor que o mínimo **não vale**. A escolhida fica **por pessoa neste navegador**: nas tarefas, como em §50 (`avanza.inbox.view.<pessoa>`, `labelWidth`, e o botão **Restabelecer**); nos projetos, em `avanza.projects.timeline.labelWidth.<pessoa>` (sem botão: duplo clique volta).

### Cabeçalho

- **Duas linhas.** Janela curta (**por semanas**, até 120 dias — só nas tarefas): em cima, as semanas de segunda a domingo ("16–22 NOV", "30 NOV–6 DEZ"); a **semana atual em negrito**: "**ESTA SEMANA · 23–29 NOV**". Embaixo, o **número de cada dia**.
- Janela longa (**por meses** — as tarefas acima de 120 dias e, sempre, os projetos): em cima, os meses ("OUT 26"); o **mês atual em negrito**: "**ESTE MÊS · NOV 26**". Embaixo, o **dia de início de cada semana** (segunda-feira), sem a que esbarra em HOJE.
- **HOJE** em vermelho (token de perigo), na linha de baixo, no lugar do número do dia (os vizinhos que esbarram nele somem), com a **linha vertical vermelha** de todo o alto.
- **Sombreado de todo o alto**, por trás das barras: **fins de semana** em cinza muito suave (só por semanas); a **semana ou o mês atual** com o verde suave do sistema, bem tênue; **separador vertical** entre as semanas (ou os meses).
- Textos do cabeçalho com contraste AA sobre os fundos sombreados (o HOJE leva o fundo do cartão); os números do cabeçalho são visuais (as datas de cada barra estão na dica e no nome acessível dela).
- **Sem mudar:** agrupar por pessoa/projeto, legenda, dica da barra, link do título, contorno vermelho do prazo vencido, ⚠ das Dependências e a nota "n sem prazo seguem na Lista".

## 53. Comentários e descrições com a barra de formatação da Documentação

Pedido da coordenação, aprovado em demonstração (27/11/2026). Vale para a caixa **Novo comentário** e a edição de comentário das tarefas (também na linha do tempo da demanda interna) e para a **Descrição** ao criar e editar tarefa de projeto e demanda interna. **Não muda** os comentários da Gestão (painel do elemento), os motivos das ações da demanda nem outros campos de texto.

### Barra e atalhos

- A **mesma barra do editor da Documentação**, com os mesmos textos: desfazer, refazer, seletor Texto/Título 1–4, negrito, itálico, sublinhado, tachado, marca-texto, código em linha, link, lista com marcadores, lista numerada, lista de verificação, citação, imagem, tabela e **Inserir**. Nestes campos o **Inserir** oferece só **Menção (@)** (nos comentários), **Bloco de código** e **Divisor** — sem destaques, sumário ou menu "/". No menu da tabela ficam inserir/excluir linhas e colunas e excluir a tabela; **mesclar/dividir células e alternar o cabeçalho ficam de fora** (o Markdown não guarda).
- Os **atalhos de Markdown** funcionam ao digitar: `- ` (lista), `1. ` (numerada), `[ ] ` (verificação), `> ` (citação), `## ` (título), `**x**`, `*x*`, `~~x~~`, `==x==`, `` `x` ``, ```` ``` ```` (bloco de código) e `---` (divisor). **Ctrl/⌘+K** abre o link (só http/https); **Ctrl/⌘+Enter** envia o comentário.
- Altura mínima de ~130px; passando da máxima, o texto **rola por dentro** (a barra fica à vista). Rótulo, erro e dica acessíveis (`aria-invalid`, `aria-describedby`).

### Menções

- Nos comentários, **@** no começo, depois de espaço ou de "(" abre a lista de pessoas **ao lado do @, na linha em que se escreve**: à direita do que já foi digitado e acompanhando enquanto se digita; se não cabe à direita, à esquerda do @. `palavra@` (e-mail) **não abre**. Filtra por **nome ou sobrenome, sem acentos** (`@jo` → Jorge Benítez; quem tem um nome que começa assim vem antes; até 8). **↑↓** movem, **Enter/Tab** escolhem, **Esc** fecha só a lista (não a janela em volta). Dentro de código, o @ não abre a lista.
- As pessoas são **as mesmas de antes** (`GET /tasks/{id}/mention-candidates`, com "passa a ver esta tarefa" para quem ainda não via — §16). A pessoa escolhida aparece como "@Nome" e é gravada como `@[Nome](id)`; o servidor continua extraindo e validando (`domain/mentions.js`).
- **Descrições não têm @:** o servidor não lê menções na descrição (não avisaria ninguém). Uma `@[Nome](id)` que já esteja no texto (ex.: escrita pelo Claude) aparece como menção, mas não notifica.

### Formato gravado (o modelo de dados não muda)

- `content` do comentário e `description` da tarefa **continuam texto Markdown**: títulos `#`, `**negrito**`, `*itálico*`, `<u>sublinhado</u>`, `~~tachado~~`, `==destaque==`, `` `código` ``, `[link](https://…)`, listas, `- [ ]`/`- [x]`, `> citação`, blocos ```` ``` ````, `---`, tabelas GFM e `![nome](/api/v1/attachments/<id>/file)`. Nova linha simples dentro do parágrafo é **quebra de linha** (como sempre foi nos comentários); linha em branco separa parágrafos. Texto que pareceria marcação ganha escape (`\*`, `2\.`).
- O conversor é `web/src/domain/markdown-doc.ts` (porte do `backend/src/domain/doc-markdown.js` da Documentação, com menções e quebra simples), com ida e volta estável; o editor (`AppMarkdownEditor`, carregado sob demanda por `AppMarkdownField`) recebe e entrega Markdown. A **API** e o **MCP** leem e gravam o mesmo Markdown de antes.
- **Limites** iguais: comentário até 10.000 caracteres, descrição até 50.000, contados no Markdown (uma tabela 10×10 vazia ocupa ~400; cada imagem ~60).

### Imagens

- Botão **Imagem**, **colar** (Ctrl+V) ou **soltar** no texto: nos comentários e na **edição** da tarefa/demanda, a imagem **sobe na hora como anexo da tarefa** (aparece em **Anexos**; mesma pré-checagem e compressão dos anexos) e entra no texto. Imagem colada ganha o nome "imagem-colada-…". Texto copiado continua colando como texto (o Excel manda junto uma imagem da seleção). Outros arquivos colados ou soltos no comentário seguem como antes (anexos do comentário, enviados ao salvar).
- Na **criação** (a tarefa ainda não existe), a imagem fica **retida no navegador**: a tarefa é criada sem ela; logo depois a imagem sobe como anexo e a descrição é atualizada com o endereço definitivo (uma edição a mais no histórico). Se o envio falhar, a tarefa continua criada, a imagem sai do texto e o aviso diz qual faltou.
- Imagem apagada do texto **continua em Anexos** (exclui-se por lá).

### Mostrar

- Comentários (tarefa, demanda, linha do tempo), descrições (página da tarefa, gaveta de visualização, ficha) e notas da linha do tempo da demanda aparecem **com o mesmo visual da Documentação**, na escala do texto ao redor: títulos, sublinhado, destaque, citação, listas de verificação (**só leitura**), tabelas, imagens, bloco de código e divisor. **Textos antigos aparecem como antes** (quebras de linha, listas, negrito, links, menções); "texto" seguido de uma linha `---` continua texto + divisor (não vira título).
- Segurança: nada de HTML cru (o texto vira elementos React); links só **http(s)**; imagens só dos anexos (`/api/v1/attachments/<id>/file`) e da Documentação (`/api/v1/docs/files/<id>`) — de outro endereço, vira link ou só o nome.

### Histórico, avisos e e-mail

- O resumo do comentário no histórico, no sino e no e-mail (`plainText`) sai **sem marcas**: títulos e citações sem `#`/`>`, `☐`/`☑` nas listas de verificação, tabelas com as células separadas por " · ", blocos de código só com o conteúdo, imagens como "[imagem: nome]", sem `==`, `<u>` ou escapes.
- O e-mail da **cópia** da tarefa ("Com cópia") leva a descrição **como texto limpo**, com as quebras de linha (`<br>` no HTML).

## 54. Desenho das tabelas na conta da pessoa

Pedido da coordenação (27/11/2026): uma pessoa ajustava nas tabelas as colunas à vista e as larguras e, ao voltar outro dia, tinha perdido tudo. Até aqui esse desenho ficava só no navegador; no mesmo navegador ele era lembrado, mas no computador dela algo apagava esse armazenamento (causa externa, não identificada). Decisão aprovada: **guardar o desenho das tabelas no usuário, no servidor** (ADR-067). A interface não muda em nada visível.

### O que vai para a conta e o que fica no navegador

- **Na conta (vale em qualquer computador):** em toda tabela padrão (`AppDataTable` + `useDataTableState`), as **colunas à vista**, as **larguras** (arrastar o separador, setas, duplo clique), as **ações de cada linha** ("Colunas e ações", §44) e os **nomes próprios das colunas** (§44, inclusive "Restaurar nomes"). Os nomes "para todos" continuam nas configurações da plataforma (§44).
- **Só no navegador, como antes:** filtros, busca, ordem e linhas por página.
- **Onde:** preferência da pessoa `table_layout.<tabela>` (`user_preferences`, §27; sem migration), com as partes `columns`, `widths`, `row_actions` e `labels`. `<tabela>` é o id que a tela já usava no navegador, para que a primeira vez encontre o que estava guardado: o **estado** da tabela (ex.: `task-list`, `project-tasks`, `projects-ongoing`) guarda colunas, larguras e ações; o id dos **nomes** (ex.: `tasks`, `projects` — o mesmo em todas as visões de Projetos) guarda os nomes. Quando os dois ids coincidem, as partes ficam no mesmo registro; cada parte é gravada por cima do que o servidor já tem, sem apagar as outras.

### Ao abrir uma tabela

- Aparece **na hora** com a cópia do navegador e pede o desenho ao servidor (uma vez por tabela; relê depois de 30 minutos).
- Quando a resposta chega: **o que o servidor tem manda** — substitui as partes e atualiza a cópia do navegador. Coluna ou ação nova desligada por padrão continua desligada. Se a pessoa já mudou alguma parte antes da resposta, **essa parte não é pisada** (e sobe junto com o resto).
- **Primeira vez (migração):** a parte que o servidor ainda não tem e o navegador tem, **escolhida por essa mesma pessoa** (diferente do padrão da tabela), sobe para a conta — ninguém perde o que tinha. O que foi guardado antes desta mudança não tem dono: sobe só quando o servidor **não tem nada** daquela tabela. Caso aceito: num computador compartilhado, a primeira pessoa a abrir a tabela leva esse desenho antigo.

### Por pessoa

- A cópia do navegador leva o id de quem a gravou (`owner` no estado da tabela; os nomes em `{ owner, labels }`, lendo também o formato antigo). O desenho de **outra pessoa** no mesmo navegador **não aparece** (a tabela abre com o padrão) e **nunca sobe** para outra conta. Se a sessão trocar de pessoa antes de um envio pendente, o envio é descartado.

### Ao mudar

- Grava no navegador na hora e no servidor **600 ms depois da última mudança** (arrastar a largura manda um pedido só). Ao **fechar ou ocultar a página**, o que falta sobe de uma vez (`fetch` com `keepalive`).
- **Sem rede ou erro do servidor:** nada aparece na tela; vale a cópia do navegador e a **próxima mudança tenta de novo**, levando também o que faltou.
- **Limites (validados pelo servidor):** larguras inteiras de 40 a 2000 px; nomes de 1 a 60 caracteres, sem espaços nas pontas (a tela já limita a 40); ids de coluna e de ação `[A-Za-z0-9_.-]`, até 64; até 80 entradas por parte; campo desconhecido é recusado (`unknown_field`). Como as demais preferências (§27), não entra no histórico de auditoria.

## 55. Fixar para mim e fixar para todos

Pedido da coordenação, aprovado em demonstração (27/11/2026). ADR-068. Amplia o §50 (fixar para todos) e o §51 (fixar discreto).

### O 📌 da linha

- **Onde:** Tarefas › **Lista** (a do menu, §44), no mesmo botão 📌 de cada linha e no **⋯**.
- **Com as duas opções** (o perfil mostra as duas e a pessoa edita tarefas), o 📌 abre um **menu pequeno** (papel `menu`; setas percorrem, Enter escolhe, **Esc** fecha e devolve o foco ao 📌):
  - **Fixar para mim** — "Só você a vê no topo" (ou **Desafixar para mim** — "Volta ao lugar dela na sua Lista"), ícone azul;
  - separador;
  - **Fixar para todos** — "Fica no topo para toda a equipe" (ou **Desafixar para todos** — "Deixa de ficar no topo para a equipe"), ícone verde.
- **Com uma opção só**, um clique fixa/desafixa nela, **sem menu**: só "para mim" (perfil sem "para todos" ou pessoa que não edita tarefas) ou só "para todos" (perfil sem "para mim": o comportamento do §50).
- **Sem nenhuma**, sem botão (as fixadas para todos continuam no topo). Exceção: perfil com "para todos" e sem "para mim", para quem **não edita** tarefas — o 📌 só informa (desligado, com a dica de quem fixou), como no §50.
- **"Fixar para todos"** só aparece para quem pode editar tarefas (no servidor, a regra da edição da tarefa, §50). Quem não edita agora **pode fixar para si**.
- **No limite**, a opção fica desligada e diz por quê: "Já há 10 fixadas para todos" / "Você já tem 10 fixadas para você". Desafixar continua possível. Com um clique (sem menu), o servidor recusa e o aviso de erro explica.
- **O ⋯ da linha** oferece as mesmas opções (com a explicação), depois de "Abrir tarefa".

### Cor e dica

- **Fixada para mim:** 📌 **azul e cheio** (token `info-text`, AA no claro e no escuro); dica "Fixada para você · só você a vê no topo".
- **Fixada para todos:** 📌 **verde e cheio** (como no §51); dica "Fixada para todos por <nome> · <quando>" (sem o nome quando a pessoa foi excluída; com um clique, mais "— clique para desafixar").
- **As duas:** **azul** (a sua manda); dica "Fixada para você e para todos".
- **Sem fixar:** cinza e tênue. A linha continua igual às outras (sem fundos nem faixas, §51).

### Ordem da Lista

- Primeiro as **fixadas para mim** (a última fixada primeiro), depois as **fixadas para todos** (a última primeiro), depois o resto na ordem escolhida. Uma tarefa fixada para mim e para todos fica entre as minhas.
- Respeitam os filtros e o escopo, como no §50: só sobem as que passam.

### "Para mim": pessoal e privada

- **Só de quem fixou:** ninguém mais vê nem sabe — nem na Lista, nem na tarefa, nem na API (cada pessoa recebe só a própria fixação). **Não vai ao histórico** da tarefa e **não avisa o tempo real** de outras pessoas; também não renova o "atualizada" nem exige os campos do status.
- **Quem pode:** quem **vê a tarefa** (a mesma regra de abrir a tarefa: quem não vê recebe `TASK_NOT_FOUND`).
- **No máximo 10 por pessoa** (`domain/task.js#MAX_PERSONAL_PINNED`), à parte das 10 para todos. A 11ª recusa com `TASK_PIN_PERSONAL_LIMIT` (409, "Você já tem 10 tarefas fixadas para você…"); conferido sob trava por pessoa.
- **Excluir a tarefa** ou **a pessoa** apaga as fixações dela (cascata).

### "O que aparece" (§48)

- O grupo **Tarefas — Ações em cada linha da Lista** (`tasks.row_actions`, opcional) passa a ter dois interruptores: **Fixar para mim** (`pin_mine`) e **Fixar para todos** (`pin`, a chave de antes; exige `tasks.edit`, senão o cadeado). Por padrão, os dois visíveis.
- **Conversão (migration 0051):** perfil que escondia o "Fixar" fica com **os dois escondidos**; os outros continuam vendo tudo. Roda uma vez, junto da criação da tabela.
- **"Colunas e ações" › Fixar** continua ligando/desligando o botão inteiro (por pessoa neste navegador).

### API e Claude

- `POST /tasks/{id}/pin/me` e `DELETE /tasks/{id}/pin/me` (devolvem a tarefa); as rotas `/tasks/{id}/pin` continuam sendo "para todos", sem mudança.
- Toda tarefa sai com `pinned_mine: { at } | null` (só a fixação de quem consulta; nos resumos sem pessoa, `null`).
- `GET /tasks?pinned_first=true` ordena minhas → para todos → resto e devolve `meta.pins = { all, max_all, mine, max_mine }` (fixadas para todos no total e as de quem consulta, com os limites).
- Claude (MCP): `set_task_pinned` ganhou `for` (`everyone`, padrão, ou `me`); `pinned_mine` nos resumos de `list_tasks`.

## 56. Finalizadas na Lista de tarefas

Pedido da coordenação, aprovado em demonstração (02/12/2026). ADR-069. Amplia o §44 (Lista de tarefas do menu) e o §48 ("O que aparece").

Até aqui, "Minhas tarefas" só trazia as abertas: quando a pessoa finalizava uma tarefa, ela sumia da vista de quem a fez. A Lista ganha uma terceira opção para reencontrá-las.

### Onde

- Tarefas › **Lista** (a do menu, §44), no segmento de cima: **Minhas tarefas (n) · Finalizadas (n) · Ver todas (n)**, nessa ordem.
- **O número** de Finalizadas é o total das finalizadas pela pessoa, **sem os filtros da barra** (como os outros dois).
- A última escolha continua guardada por pessoa neste navegador (agora também "Finalizadas"); a entrada padrão não muda (Ver todas para quem tem `projects.view_all`, Minhas tarefas para os demais).
- Caixa de entrada, "Minhas tarefas" e "Ver todas" **não mudam**.

### O que entra (regra do servidor)

- Tarefas com status da categoria **Concluída** (`done`). As **canceladas não** entram, nem as abertas.
- E em que quem consulta:
  - é a pessoa **atribuída** (`assignee_id`); ou
  - **passou por ela** e a passou a outra pessoa (`demand_past_assignees`, o fluxo do responsável, §45); ou
  - na tarefa **com o fluxo do responsável** (demanda interna ou tarefa de projeto com responsável, `demand_status` preenchido), é **quem pediu** (`reporter_id`) ou **o responsável** (`demand_owner_id`). Fora do fluxo, ter pedido a tarefa não basta.
- **Sempre dentro do que a pessoa já vê** em `GET /tasks` (mesma visibilidade: membros, Responsável TI limitado, §33/§36, participantes do fluxo, §45).

### Ordem e coluna

- **A última finalizada primeiro** (`completed_at` decrescente; sem data, por último). As **fixadas não sobem** em Finalizadas (a ordem é só a da finalização; o 📌 da linha continua).
- A coluna **Prazo** vira **Finalizada**: o dia da finalização no formato do Prazo, pelo **calendário de quem olha** (o mesmo do filtro), ordenável; a dica mostra data e hora. As demais colunas não mudam.

### Filtros

- No lugar de **Status: Abertas** (mesmo lugar na barra) fica **Finalizada: qualquer data**, um seletor de uma opção: **Qualquer data** (padrão, sem filtro) · **Este mês** · **Mês passado** · **Últimos 90 dias** · **Este ano**.
- O período conta no **calendário local** de quem olha: o navegador calcula o intervalo e manda ao servidor `completed_from` (inclusive) e `completed_to` (exclusive) em ISO. **Últimos 90 dias** = de 89 dias atrás, à meia-noite local, até amanhã à meia-noite (contando hoje).
- Busca, Empresa, Responsável, Atribuída a, Prioridade, Urgência e Projeto **continuam valendo**.
- Um **Status** ou um **Prazo** escolhidos em outra vista **não filtram escondidos** em Finalizadas (saem, como os filtros antigos guardados, §44); o período da finalização também não vale nas outras vistas.

### "O que aparece" (§48)

- O grupo **Tarefas — Lista** (`tasks.scopes`) passa a ter **Minhas tarefas** (`mine`), **Finalizadas** (`finished`) e **Ver todas** (`all`). **Visível por padrão** para todos (sem migration; os perfis gravados não mudam). Sempre fica ao menos um.
- Com **um só** alcance visível, o nome com o número no lugar dos botões (inclusive "Finalizadas"). Perfil que escondia só "Ver todas" passa a ver **Minhas tarefas · Finalizadas**.
- Se a última escolha guardada está escondida pelo perfil, a Lista abre na entrada padrão (se visível) ou no primeiro alcance visível.

### API

- `GET /tasks?finished_mine=true` (valida como `mine`: `true`/`false`; outro valor = `invalid_option`): sozinho já quer dizer "concluídas" — com `category` ou `status_id`, vale a interseção.
- `completed_from` / `completed_to` (instantes ISO; `invalid_date`; `completed_to` antes de `completed_from` = `to_before_from`), em qualquer lista.
- `sort=completed_at` (prefixo `-` = decrescente).
