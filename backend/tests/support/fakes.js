/**
 * Implementações em memória das portas da aplicação, usadas nos testes unitários.
 * Espelham o contrato dos repositórios Postgres (src/infrastructure): para a aplicação, todo método de
 * repositório, o `unitOfWork`, o mailer e o cliente HTTP devolvem Promise — um `await` esquecido
 * aparece no teste (chega uma Promise onde se esperava o valor).
 */

const { DEFAULT_ROLES, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } = require('../../src/domain/permissions')
const { appError } = require('../../src/core/errors')

let seq = 0
const nextId = (prefix) => `${prefix}${++seq}`

function createFakeClock(start) {
  let current = new Date(start || '2026-01-10T12:00:00.000Z')
  return {
    now: () => new Date(current.getTime()),
    advanceMinutes: (m) => {
      current = new Date(current.getTime() + m * 60000)
    },
  }
}

function createFakeTokens() {
  return {
    generate: () => `tok_${++seq}_${'x'.repeat(40)}`,
    hash: (token) => `hash(${token})`,
  }
}

function createFakeStore() {
  const roles = DEFAULT_ROLES.map((r) => ({
    id: `role_${r.code}`,
    code: r.code,
    name: r.name,
    description: r.description,
    isSystem: true,
  }))
  const rolePermissions = {}
  roles.forEach((r) => {
    rolePermissions[r.id] = DEFAULT_ROLE_PERMISSIONS[r.code].slice()
  })
  return {
    users: [],
    passwords: {},
    roles,
    rolePermissions,
    sessions: [],
    audit: [],
    projects: [],
    projectMembers: [],
    customFields: [],
    fieldOptions: [],
    taskTypes: [],
    typeFields: [],
    /** Tarefas por tipo (Fase 4); os testes ajustam para simular uso. */
    taskCounts: {},
    statuses: [],
    priorities: [],
    areas: [],
    /** Empresas (§46). */
    companies: [],
    tasks: [],
    taskValues: [],
    tags: [],
    icons: [],
    taskTags: [],
    /** Tarefas fixadas no topo da Lista (§50): { taskId, pinnedBy, createdAt }. */
    taskPins: [],
    /** Fixadas "para mim" (§55): { taskId, userId, createdAt }. */
    taskPersonalPins: [],
    comments: [],
    attachments: [],
    projectFiles: [],
    notifications: [],
    sprints: [],
    milestones: [],
    charters: [],
    charterItems: [],
    charterMeasurements: [],
    projectGroups: [],
    planStatuses: [],
    planResources: [],
    planItems: [],
    planLinks: [],
    planUpdates: [],
    planFiles: [],
    planSettings: [],
    planJournal: [],
    planColumns: [],
    planIssues: [],
    docSpaces: [],
    docModules: [],
    docPages: [],
    docPageTasks: [],
    docPageNotices: [],
    docVersions: [],
    docFiles: [],
    relations: [],
    loginAttempts: [],
    /** Configurador geral (registro único). */
    platformSettings: { values: {}, files: {}, updatedAt: null },
    /** E-mail (integrações): configurações, fila e links de uso único. */
    emailSettings: { values: {}, password: '' },
    emailOutbox: [],
    authTokens: [],
    apiTokens: [],
    webhooks: [],
    webhookDeliveries: [],
    /** Tarefas por status/prioridade; os testes ajustam para simular uso. */
    lookupTaskCounts: {},
  }
}

/** Repositório em memória de status/prioridades/áreas (mesma porta de infrastructure/repositories.js). */
function createFakeLookupRepository(store, bucket, prefix) {
  let seq = 0
  const repo = {
    findById: (id) => store[bucket].find((x) => x.id === id) || null,
    findByKey: (key) => store[bucket].find((x) => x.key === key) || null,
    list: (query) =>
      store[bucket]
        .filter((x) => query.includeInactive || x.isActive)
        .slice()
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    maxOrder: () => store[bucket].reduce((max, x) => Math.max(max, x.order), -1),
    create: (data) => {
      seq += 1
      const item = Object.assign({ id: `${prefix}_${seq}`, createdAt: new Date(), updatedAt: new Date() }, data)
      store[bucket].push(item)
      return item
    },
    update: (id, patch) => Object.assign(repo.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store[bucket] = store[bucket].filter((x) => x.id !== id)
    },
    setOrder: (ids) =>
      ids.forEach((id, index) => {
        repo.findById(id).order = index
      }),
    clearDefault: () =>
      store[bucket].forEach((x) => {
        x.isDefault = false
      }),
    countTasks: (id) => store.lookupTaskCounts[id] || 0,
  }
  // a área também é usada por projetos
  if (bucket === 'areas') repo.countProjects = (id) => store.projects.filter((p) => p.areaId === id).length
  return repo
}

function createFakeRepositories(store) {
  const userRepository = {
    findById: (id) => store.users.find((u) => u.id === id) || null,
    findByEmail: (email) => store.users.find((u) => u.email === email) || null,
    findManyByIds: (ids) => store.users.filter((u) => ids.includes(u.id)),
    emailExists: (email, exceptId) => store.users.some((u) => u.email === email && u.id !== exceptId),
    list: (query) => {
      let items = store.users.slice()
      if (query.search) {
        const q = query.search.toLowerCase()
        items = items.filter((u) => u.name.toLowerCase().includes(q) || u.email.includes(q))
      }
      if (query.status) items = items.filter((u) => u.status === query.status)
      if (query.roleId) items = items.filter((u) => u.roleId === query.roleId)
      const total = items.length
      items = items.slice(query.pagination.offset, query.pagination.offset + query.pagination.perPage)
      return { items, total }
    },
    create: (data) => {
      const user = {
        id: nextId('user_'),
        name: data.name,
        email: data.email,
        avatarUrl: null,
        status: data.status,
        roleId: data.roleId,
        locale: data.locale || 'pt-BR',
        theme: data.theme || 'system',
        emailNotifications: data.emailNotifications !== false,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLoginAt: null,
      }
      store.users.push(user)
      store.passwords[user.id] = data.password
      return user
    },
    update: (id, patch) => {
      const user = userRepository.findById(id)
      Object.assign(user, patch)
      if (patch.password) {
        store.passwords[id] = patch.password
        delete user.password
      }
      return user
    },
    setAvatar: (id, handle) => {
      const user = userRepository.findById(id)
      user.avatarFile = `${handle.name}_${nextId('v')}`
      user.avatarUrl = `/api/v1/users/${id}/avatar?v=${user.avatarFile}`
      return user
    },
    clearAvatar: (id) => Object.assign(userRepository.findById(id), { avatarFile: '', avatarUrl: null }),
    avatarKeyOf: (id) => {
      const user = userRepository.findById(id)
      return user && user.avatarFile ? `users/${id}/${user.avatarFile}` : null
    },
    verifyPassword: (id, password) => store.passwords[id] === password,
    countByRole: (roleId) => store.users.filter((u) => u.roleId === roleId).length,
    searchActive: ({ search, excludeIds, limit }) => {
      const q = (search || '').toLowerCase()
      return store.users
        .filter((u) => u.status === 'active' && !(excludeIds || []).includes(u.id))
        .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.includes(q))
        .slice(0, limit)
    },
  }

  const roleRepository = {
    findById: (id) => store.roles.find((r) => r.id === id) || null,
    findByCode: (code) => store.roles.find((r) => r.code === code) || null,
    list: () => store.roles.map((r) => Object.assign({}, r)),
    getPermissionCodes: (roleId) => (store.rolePermissions[roleId] || []).slice(),
    setPermissionCodes: (roleId, codes) => {
      store.rolePermissions[roleId] = codes.slice()
    },
    create: (data) => {
      const role = Object.assign({ id: nextId('role_'), isSystem: false }, data)
      store.roles.push(role)
      store.rolePermissions[role.id] = []
      return role
    },
    update: (id, patch) => Object.assign(roleRepository.findById(id), patch),
    delete: (id) => {
      store.roles = store.roles.filter((r) => r.id !== id)
      delete store.rolePermissions[id]
    },
  }

  const permissionRepository = {
    list: () => PERMISSIONS.map((p) => ({ id: `perm_${p.code}`, code: p.code, module: p.module })),
  }

  const sessionRepository = {
    create: (data) => {
      const session = Object.assign({ id: nextId('sess_'), revokedAt: null, createdAt: data.lastSeenAt }, data)
      store.sessions.push(session)
      return session
    },
    findById: (id) => store.sessions.find((s) => s.id === id) || null,
    findByTokenHash: (hash) => store.sessions.find((s) => s.tokenHash === hash) || null,
    touch: (id, lastSeenAt, expiresAt) => Object.assign(sessionRepository.findById(id), { lastSeenAt, expiresAt }),
    revoke: (id, at) => Object.assign(sessionRepository.findById(id), { revokedAt: at }),
    revokeAllForUser: (userId, at, exceptId) => {
      const targets = store.sessions.filter((s) => s.userId === userId && !s.revokedAt && s.id !== exceptId)
      targets.forEach((s) => {
        s.revokedAt = at
      })
      return targets.length
    },
    listActiveForUser: (userId, now) =>
      store.sessions.filter((s) => s.userId === userId && !s.revokedAt && s.expiresAt > now),
  }

  let auditSeq = 0
  const auditRepository = {
    record: (entry) => {
      auditSeq++
      store.audit.push(Object.assign({ id: `audit_${auditSeq}`, createdAt: new Date(Date.UTC(2026, 0, 1, 0, auditSeq)) }, entry))
    },
    list: (query) => {
      const f = query.filters
      let items = store.audit.filter(
        (e) =>
          (!f.entityType || e.entityType === f.entityType) &&
          (!f.entityId || e.entityId === f.entityId) &&
          (!f.userId || e.userId === f.userId) &&
          (!f.action || e.action === f.action) &&
          (!f.from || e.createdAt >= f.from) &&
          (!f.to || e.createdAt <= f.to),
      )
      items = items.slice().sort((a, b) => b.createdAt - a.createdAt)
      return { items: items.slice(query.pagination.offset, query.pagination.offset + query.pagination.perPage), total: items.length }
    },
    countBefore: (date) => store.audit.filter((e) => e.createdAt < date).length,
    purgeBefore: (date) => {
      const before = store.audit.length
      const kept = store.audit.filter((e) => e.createdAt >= date)
      store.audit.length = 0
      kept.forEach((e) => store.audit.push(e))
      return before - kept.length
    },
  }

  let platformStamp = 0
  const touchPlatform = () => {
    store.platformSettings.updatedAt = new Date(Date.UTC(2026, 9, 1, 0, 0, ++platformStamp))
  }
  const platformSettingsRepository = {
    get: () => ({
      values: Object.assign({}, store.platformSettings.values),
      files: Object.assign({}, store.platformSettings.files),
      updatedAt: store.platformSettings.updatedAt,
    }),
    saveValues: (values) => {
      store.platformSettings.values = Object.assign({}, values)
      touchPlatform()
    },
    setFile: (slot, data) => {
      store.platformSettings.files[slot] = { name: data.name, mime: data.mime, size: data.size }
      touchPlatform()
    },
    clearFile: (slot) => {
      delete store.platformSettings.files[slot]
      touchPlatform()
    },
    fileKeyOf: (slot) => `platform/${slot}`,
  }

  const { DEFAULT_SETTINGS: EMAIL_DEFAULTS } = require('../../src/domain/email')
  const emailSettingsRepository = {
    get: () => ({ values: Object.assign({}, EMAIL_DEFAULTS, store.emailSettings.values), hasPassword: !!store.emailSettings.password }),
    save: (values, password) => {
      store.emailSettings.values = Object.assign({}, values)
      if (password !== undefined) store.emailSettings.password = password
    },
  }

  const emailOutboxRepository = {
    enqueue: (entry) => {
      const item = Object.assign({ id: nextId('mail_'), status: 'pending', attempts: 0, lastError: '', nextAttemptAt: null, sentAt: null, createdAt: new Date() }, entry)
      store.emailOutbox.push(item)
      return item
    },
    listDue: (now, limit) => store.emailOutbox.filter((m) => m.status === 'pending' && (!m.nextAttemptAt || m.nextAttemptAt <= now)).slice(0, limit),
    update: (id, patch) => Object.assign(store.emailOutbox.find((m) => m.id === id), patch),
    counts: () => ({
      pending: store.emailOutbox.filter((m) => m.status === 'pending').length,
      sent: store.emailOutbox.filter((m) => m.status === 'sent').length,
      failed: store.emailOutbox.filter((m) => m.status === 'failed').length,
    }),
    listRecent: (limit) => store.emailOutbox.slice().reverse().slice(0, limit),
  }

  const webhookRepository = {
    list: () => store.webhooks.slice(),
    listActive: () => store.webhooks.filter((w) => w.active),
    findById: (id) => store.webhooks.find((w) => w.id === id) || null,
    create: (data) => {
      const webhook = Object.assign({ id: nextId('wh_'), lastStatus: null, lastDeliveryAt: null, consecutiveFailures: 0, createdAt: new Date() }, data)
      store.webhooks.push(webhook)
      return webhook
    },
    update: (id, patch) => Object.assign(store.webhooks.find((w) => w.id === id), patch),
    delete: (id) => {
      store.webhooks = store.webhooks.filter((w) => w.id !== id)
      store.webhookDeliveries = store.webhookDeliveries.filter((d) => d.webhookId !== id)
    },
  }

  let deliveryClock = 0
  const webhookDeliveryRepository = {
    create: (data) => {
      const delivery = Object.assign({ id: nextId('whd_'), status: 'pending', attempts: 0, responseStatus: null, responseBody: '', error: '', deliveredAt: null, createdAt: new Date(Date.UTC(2026, 9, 1, 12, 0, ++deliveryClock)) }, data)
      store.webhookDeliveries.push(delivery)
      return delivery
    },
    findById: (id) => store.webhookDeliveries.find((d) => d.id === id) || null,
    listByWebhook: (webhookId, limit) => store.webhookDeliveries.filter((d) => d.webhookId === webhookId).slice().reverse().slice(0, limit),
    listDue: (now, limit) => store.webhookDeliveries.filter((d) => d.status === 'pending' && (!d.nextAttemptAt || d.nextAttemptAt <= now)).slice(0, limit),
    update: (id, patch) => Object.assign(store.webhookDeliveries.find((d) => d.id === id), patch),
    purgeBefore: (date) => {
      const before = store.webhookDeliveries.length
      store.webhookDeliveries = store.webhookDeliveries.filter((d) => d.status === 'pending' || (d.deliveredAt || d.createdAt) >= date)
      return before - store.webhookDeliveries.length
    },
  }

  const apiTokenRepository = {
    /** O valor fica "cifrado" (o banco real usa AES-GCM com a chave do servidor). */
    create: (data) => {
      const token = Object.assign({ id: nextId('pat_'), lastUsedAt: null, lastUsedIp: '', revokedAt: null }, data, { valueSecret: data.value ? `cifrado(${Buffer.from(data.value).toString('base64')})` : '', revealable: !!data.value })
      delete token.value
      store.apiTokens.push(token)
      return token
    },
    revealValue: (id) => {
      const token = store.apiTokens.find((t) => t.id === id)
      const match = token && /^cifrado\((.*)\)$/.exec(token.valueSecret)
      return match ? Buffer.from(match[1], 'base64').toString() : null
    },
    findById: (id) => store.apiTokens.find((t) => t.id === id) || null,
    findByHash: (hash) => store.apiTokens.find((t) => t.tokenHash === hash) || null,
    listByUser: (userId) => store.apiTokens.filter((t) => t.userId === userId).slice().reverse(),
    listAll: () => store.apiTokens.slice().reverse(),
    countActiveByUser: (userId, now) => store.apiTokens.filter((t) => t.userId === userId && !t.revokedAt && (!t.expiresAt || t.expiresAt > now)).length,
    touch: (id, at, ip) => Object.assign(store.apiTokens.find((t) => t.id === id), { lastUsedAt: at, lastUsedIp: ip }),
    revoke: (id, at) => Object.assign(store.apiTokens.find((t) => t.id === id), { revokedAt: at }),
  }

  const authTokenRepository = {
    create: (data) => {
      const token = Object.assign({ id: nextId('tok_'), usedAt: null }, data)
      store.authTokens.push(token)
      return token
    },
    findByHash: (hash) => store.authTokens.find((t) => t.tokenHash === hash) || null,
    markUsed: (id, at) => {
      store.authTokens.find((t) => t.id === id).usedAt = at
    },
    invalidateForUser: (userId, purpose, at) => {
      store.authTokens.filter((t) => t.userId === userId && t.purpose === purpose && !t.usedAt).forEach((t) => (t.usedAt = at))
    },
    countSince: (userId, purpose, since) => store.authTokens.filter((t) => t.userId === userId && t.purpose === purpose && t.createdAt >= since).length,
  }

  const RANKS = { status: ['planning', 'active', 'paused', 'completed', 'cancelled'], priority: ['low', 'medium', 'high', 'critical'], urgency: ['low', 'medium', 'high'] }
  const SORT_FIELDS = { name: 'name', key: 'key', created: 'createdAt', due_date: 'dueDate', status: 'statusRank', priority: 'priorityRank', urgency: 'urgencyRank', area: 'areaId', owner: 'ownerId', lead: 'leadId', dev_lead: 'devLeadId', members: 'memberCount' }
  // mesma regra do repositório real (infrastructure/repositories/projects.js#listFilter); `skip` = grupo contado
  const FACET_VALUE = { status: (p) => p.status, priority: (p) => p.priority, urgency: (p) => p.urgency || 'none' }
  const filterProjects = (query, skip) => {
    const memberOf = (p) => store.projectMembers.some((m) => m.projectId === p.id && m.userId === query.scope.userId)
    // projeto de sistema (caixa das demandas, §45) nunca entra na lista
    let items = store.projects.filter((p) => !p.kind).filter((p) => (query.view === 'mine' || !query.scope.viewAll ? memberOf(p) : true))
    items = items.filter((p) => (query.view === 'archived' ? !!p.archivedAt : !p.archivedAt))
    const viewStatuses = { ongoing: ['planning', 'active', 'paused'], finished: ['completed', 'cancelled'] }[query.view]
    if (viewStatuses) items = items.filter((p) => viewStatuses.includes(p.status))
    if (query.search) {
      const q = query.search.toLowerCase()
      items = items.filter((p) => p.name.toLowerCase().includes(q) || p.key.toLowerCase().includes(q))
    }
    Object.keys(FACET_VALUE).forEach((group) => {
      if (query[group] && skip !== group) items = items.filter((p) => [].concat(query[group]).includes(FACET_VALUE[group](p)))
    })
    if (query.areaId) items = items.filter((p) => (p.areaId || 'none') === query.areaId)
    if (query.parentId) items = items.filter((p) => (p.parentId || 'none') === query.parentId)
    if (query.ownerId) items = items.filter((p) => p.ownerId === query.ownerId)
    return items
  }
  const projectRepository = {
    findById: (id) => store.projects.find((p) => p.id === id) || null,
    findByKey: (key) => store.projects.find((p) => p.key === key) || null,
    facets: (query) => {
      const out = {}
      Object.keys(FACET_VALUE).forEach((group) => {
        out[group] = {}
        filterProjects(query, group).forEach((p) => {
          const value = FACET_VALUE[group](p)
          out[group][value] = (out[group][value] || 0) + 1
        })
      })
      return out
    },
    list: (query) => {
      let items = filterProjects(query)
      const sort = query.sort[0]
      if (sort) {
        const field = SORT_FIELDS[sort.column]
        const factor = sort.direction === 'DESC' ? -1 : 1
        const value = (p) => {
          if (RANKS[sort.column]) return RANKS[sort.column].indexOf(p[sort.column]) + 1
          if (field === 'memberCount') return store.projectMembers ? store.projectMembers.filter((m) => m.projectId === p.id).length : 0
          return p[field]
        }
        items = items.slice().sort((a, b) => (value(a) > value(b) ? factor : value(a) < value(b) ? -factor : 0))
      }
      return { items: items.slice(query.pagination.offset, query.pagination.offset + query.pagination.perPage), total: items.length }
    },
    create: (data) => {
      const project = Object.assign({ id: nextId('proj_'), archivedAt: null, createdAt: new Date(), updatedAt: new Date() }, data)
      store.projects.push(project)
      return project
    },
    update: (id, patch) => Object.assign(projectRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.projects = store.projects.filter((p) => p.id !== id)
      // como a FK (ON DELETE CASCADE): os espaços de documentação do projeto saem junto
      store.docSpaces.filter((sp) => sp.projectId === id).map((sp) => sp.id).forEach((spaceId) => docSpaceRepository.delete(spaceId))
      // como a FK (ON DELETE SET NULL): os subprojetos ficam sem pai
      store.projects.filter((p) => p.parentId === id).forEach((p) => {
        p.parentId = null
      })
    },
    findManyByIds: (ids) => store.projects.filter((p) => ids.includes(p.id)),
    listAll: (query) => store.projects.filter((p) => !p.kind && (!(query && query.ids) || query.ids.includes(p.id))).slice().sort((x, y) => (x.key > y.key ? 1 : -1)),
    findSystem: (kind) => store.projects.find((p) => p.kind === kind) || null,
    ensureSystem: (kind, data) => {
      const found = store.projects.find((p) => p.kind === kind)
      if (found) return found
      const key = data.keys.find((k) => !store.projects.some((p) => p.key === k))
      if (!key) return null
      const project = { id: nextId('sys_'), name: data.name, key, kind, ownerId: null, status: 'active', priority: 'medium', icon: data.icon || '', cover: data.cover || '', archivedAt: null, createdAt: new Date(), updatedAt: new Date() }
      store.projects.push(project)
      return project
    },
    countChildren: (ids) => {
      const counts = {}
      store.projects
        .filter((p) => p.parentId && ids.includes(p.parentId))
        .forEach((p) => {
          counts[p.parentId] = (counts[p.parentId] || 0) + 1
        })
      return counts
    },
    /** Abertos que a pessoa enxerga (dono, membro ou viewAll), pela chave; `ids` restringe. */
    listVisible: (query) =>
      store.projects
        .filter((p) => !p.archivedAt && !p.kind)
        .filter((p) => query.viewAll || p.ownerId === query.userId || store.projectMembers.some((m) => m.projectId === p.id && m.userId === query.userId))
        .filter((p) => !query.ids || query.ids.includes(p.id))
        .slice()
        .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)),
  }

  /** Mesma regra de visibleTasksClause (repositories/tasks.js): Responsável TI só vê as dele e as marcadas. */
  const seesTask = (t, userId) =>
    store.projectMembers.some((m) => m.projectId === t.projectId && m.userId === userId && (m.role !== 'it' || t.assigneeId === userId || !!t.itVisible))

  let taskClock = 0
  const TASK_SORT = {
    code: (t) => t.number,
    title: (t) => t.title.toLowerCase(),
    created: (t) => t.createdAt.getTime(),
    updated: (t) => t.updatedAt.getTime(),
    due_date: (t) => (t.dueDate ? t.dueDate.getTime() : Infinity),
    // sem data = null: sempre por último, nas duas direções (como o repositório real)
    completed_at: (t) => (t.completedAt ? new Date(t.completedAt).getTime() : null),
    priority: (t) => (store.priorities.find((p) => p.id === t.priorityId) || { order: 999 }).order,
    status: (t) => (store.statuses.find((p) => p.id === t.statusId) || { order: 999 }).order,
  }
  /** Tarefa enxuta do Equipo ahora (como o repositório real: status e fluxo do responsável). */
  const activityTask = (t) => {
    const st = store.statuses.find((x) => x.id === t.statusId) || { id: t.statusId, name: '', color: 'gray', category: 'todo' }
    return {
      id: t.id,
      code: t.code,
      title: t.title,
      projectId: t.projectId,
      assigneeId: t.assigneeId || null,
      updatedAt: t.updatedAt,
      reporterId: t.reporterId || null,
      demandOwnerId: t.demandOwnerId || null,
      demandPastAssignees: t.demandPastAssignees || [],
      demandStatus: t.demandStatus || '',
      status: { id: st.id, name: st.name, color: st.color, category: st.category },
    }
  }

  const taskRepository = {
    findById: (id) => store.tasks.find((t) => t.id === id) || null,
    nextNumber: (projectId) => store.tasks.filter((t) => t.projectId === projectId).reduce((max, t) => Math.max(max, t.number), 0) + 1,
    create: (data) => {
      taskClock += 1
      const at = new Date(Date.UTC(2026, 0, 1, 0, 0, taskClock))
      const task = Object.assign({ id: nextId('task_'), createdAt: at, updatedAt: at }, data)
      store.tasks.push(task)
      return task
    },
    update: (id, patch) => {
      taskClock += 1
      return Object.assign(taskRepository.findById(id), patch, { updatedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, taskClock)) })
    },
    delete: (id) => {
      store.tasks = store.tasks.filter((t) => t.id !== id)
      store.taskValues = store.taskValues.filter((v) => v.taskId !== id)
      store.taskTags = store.taskTags.filter((r) => r.taskId !== id)
      store.taskPins = store.taskPins.filter((p) => p.taskId !== id)
      store.taskPersonalPins = store.taskPersonalPins.filter((p) => p.taskId !== id)
      store.comments = store.comments.filter((c) => c.taskId !== id)
      store.attachments = store.attachments.filter((a) => a.taskId !== id)
      store.docPageTasks = store.docPageTasks.filter((l) => l.taskId !== id)
    },
    maxPosition: (projectId, statusId) => {
      const list = store.tasks.filter((t) => t.projectId === projectId && t.statusId === statusId && typeof t.position === 'number')
      return list.length ? Math.max(...list.map((t) => t.position)) : null
    },
    renumber: (projectId, statusId) => {
      store.tasks
        .filter((t) => t.projectId === projectId && t.statusId === statusId)
        .sort((a, b) => a.position - b.position)
        .forEach((t, index) => {
          t.position = (index + 1) * 1024
        })
    },
    countByStatus: (projectId) => {
      const counts = {}
      store.tasks
        .filter((t) => t.projectId === projectId)
        .forEach((t) => {
          counts[t.statusId] = (counts[t.statusId] || 0) + 1
        })
      return counts
    },
    listByProject: (projectId, limit) =>
      store.tasks
        .filter((t) => t.projectId === projectId)
        .slice()
        .sort((a, b) => a.number - b.number)
        .slice(0, limit || undefined),
    listForBoard: (projectId, statusId, options) => {
      const list = store.tasks.filter((t) => t.projectId === projectId && t.statusId === statusId)
      const sorted = options.closed
        ? list.slice().sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
        : list.slice().sort((a, b) => a.position - b.position || a.number - b.number)
      return sorted.slice(0, options.limit)
    },
    countByStatusIn: (projectIds) => {
      const counts = {}
      store.tasks
        .filter((t) => projectIds.includes(t.projectId))
        .forEach((t) => {
          counts[t.statusId] = (counts[t.statusId] || 0) + 1
        })
      return counts
    },
    listForBoardIn: (projectIds, statusId, options) => {
      const list = store.tasks.filter((t) => projectIds.includes(t.projectId) && t.statusId === statusId)
      const sorted = options.closed
        ? list.slice().sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
        : list.slice().sort((a, b) => a.position - b.position || a.number - b.number || (a.id < b.id ? -1 : 1))
      return sorted.slice(0, options.limit)
    },
    /** Backlog: tarefas nos status indicados, em ordem manual. */
    listBacklog: (projectId, statusIds, limit) =>
      store.tasks
        .filter((t) => t.projectId === projectId && statusIds.includes(t.statusId))
        .slice()
        .sort((a, b) => a.position - b.position || a.number - b.number)
        .slice(0, limit || undefined),
    maxPositionIn: (projectId, statusIds) => {
      const list = store.tasks.filter((t) => t.projectId === projectId && statusIds.includes(t.statusId) && typeof t.position === 'number')
      return list.length ? Math.max(...list.map((t) => t.position)) : null
    },
    renumberMany: (projectId, statusIds) => {
      store.tasks
        .filter((t) => t.projectId === projectId && statusIds.includes(t.statusId))
        .sort((a, b) => a.position - b.position || a.number - b.number)
        .forEach((t, index) => {
          t.position = (index + 1) * 1024
        })
    },
    findManyByIds: (ids) => store.tasks.filter((t) => ids.includes(t.id)),
    countByProject: (projectIds) => {
      const out = {}
      store.tasks
        .filter((t) => projectIds.includes(t.projectId))
        .forEach((t) => {
          const category = (store.statuses.find((x) => x.id === t.statusId) || { category: 'todo' }).category
          out[t.projectId] = out[t.projectId] || {}
          out[t.projectId][category] = (out[t.projectId][category] || 0) + 1
        })
      return out
    },
    listActivity: (projectIds, since) =>
      store.tasks
        .filter((t) => projectIds.includes(t.projectId) && t.assigneeId)
        .map(activityTask)
        .filter((t) => !['done', 'cancelled'].includes(t.status.category) || t.updatedAt >= since)
        .sort((x, y) => y.updatedAt - x.updatedAt),
    // Equipo ahora: o histórico da tarefa (store.audit) com quem fez, da ação mais recente para a mais antiga
    listActions: (projectIds, since) =>
      store.audit
        .filter((e) => e.entityType === 'task' && e.userId && e.createdAt >= since)
        .map((e) => ({ e, task: store.tasks.find((t) => t.id === e.entityId) }))
        .filter(({ task }) => task && projectIds.includes(task.projectId))
        .sort((a, b) => b.e.createdAt - a.e.createdAt || (b.e.id < a.e.id ? -1 : 1))
        .map(({ e, task }) => ({
          userId: e.userId,
          action: e.action,
          at: e.createdAt,
          statusChanged: !!(e.newValue && 'task_status' in e.newValue),
          fromStatus: (e.oldValue && e.oldValue.task_status) || null,
          toStatus: (e.newValue && e.newValue.task_status) || null,
          comment: (e.newValue && e.newValue.comment) || '',
          attachments: (e.newValue && e.newValue.attachments) || '',
          task: activityTask(task),
        })),
    lastActions: (userIds, projectIds, taskIds) => {
      const last = new Map()
      store.audit
        .filter((e) => e.entityType === 'task' && userIds.includes(e.userId))
        .forEach((e) => {
          const task = store.tasks.find((t) => t.id === e.entityId)
          if (!task || !(projectIds.includes(task.projectId) || (taskIds || []).includes(task.id))) return
          const key = `${e.userId}|${task.projectId}`
          if (!last.has(key) || last.get(key).at < e.createdAt) last.set(key, { userId: e.userId, projectId: task.projectId, at: e.createdAt })
        })
      return [...last.values()]
    },
    listForReport: (query) =>
      store.tasks
        // por padrão, só tarefas de projeto (a tarefa de projeto com responsável fica); `demandsOnly`: só as
        // demandas internas (§45), sem `scope` (quem chama filtra)
        .filter((t) => {
          const system = !!(store.projects.find((p) => p.id === t.projectId) || {}).kind
          return query.demandsOnly ? system && !!t.demandStatus : !system
        })
        .filter((t) => query.demandsOnly || !query.scope || query.scope.viewAll || seesTask(t, query.scope.userId))
        .filter((t) => query.includeArchived || !(store.projects.find((p) => p.id === t.projectId) || {}).archivedAt)
        .filter((t) => !query.projectId || t.projectId === query.projectId)
        .filter((t) => !query.projectIds || query.projectIds.includes(t.projectId))
        .filter((t) => !query.assigneeId || (query.assigneeId === 'none' ? !t.assigneeId : t.assigneeId === query.assigneeId))
        .filter((t) => !query.typeId || t.typeId === query.typeId)
        .filter((t) => !query.priorityId || t.priorityId === query.priorityId)
        .filter((t) => !query.statusId || t.statusId === query.statusId)
        .map((t) => ({
          id: t.id,
          projectId: t.projectId,
          typeId: t.typeId,
          statusId: t.statusId,
          priorityId: t.priorityId,
          assigneeId: t.assigneeId || null,
          createdAt: t.createdAt,
          startedAt: t.startedAt || null,
          completedAt: t.completedAt || null,
          dueDate: t.dueDate ? new Date(t.dueDate) : null,
          ...(query.withTitles ? { code: t.code, title: t.title } : {}),
          ...(query.demandsOnly
            ? { reporterId: t.reporterId || null, demandOwnerId: t.demandOwnerId || null, demandPastAssignees: t.demandPastAssignees || [], demandStatus: t.demandStatus }
            : {}),
        })),
    listChildren: (parentId) => store.tasks.filter((t) => t.parentTaskId === parentId).slice().sort((a, b) => a.number - b.number),
    listForks: (taskId) => store.tasks.filter((t) => t.forkedFromTaskId === taskId).slice().sort((a, b) => a.number - b.number),
    /** Progresso das subtarefas por pai: { total, done } (done = status encerrado). */
    subtaskStats: (parentIds, closedStatusIds) => {
      const map = {}
      store.tasks
        .filter((t) => t.parentTaskId && parentIds.includes(t.parentTaskId))
        .forEach((t) => {
          const entry = map[t.parentTaskId] || { done: 0, total: 0 }
          entry.total += 1
          if (closedStatusIds.includes(t.statusId)) entry.done += 1
          map[t.parentTaskId] = entry
        })
      return map
    },
    listBySprint: (sprintId) => store.tasks.filter((t) => t.sprintId === sprintId),
    planItemStats: (itemIds) => {
      const out = {}
      store.tasks
        .filter((t) => t.planItemId && itemIds.includes(t.planItemId))
        .forEach((t) => {
          const key = `${t.planItemId}|${t.statusId}`
          out[key] = out[key] || { planItemId: t.planItemId, statusId: t.statusId, total: 0 }
          out[key].total += 1
        })
      return Object.values(out)
    },
    listForReminders: (query) =>
      store.tasks.filter((t) => t.dueDate && t.dueDate < query.before && t.assigneeId && query.statusIds.includes(t.statusId)),
    demandCounts: (userId, options) => {
      const all = !!(options && options.all)
      const out = all ? { received: {}, assigned: {}, requested: {}, all: {} } : { received: {}, assigned: {}, requested: {} }
      const add = (box, t) => {
        out[box][t.demandStatus] = (out[box][t.demandStatus] || 0) + 1
      }
      store.tasks
        .filter((t) => t.demandStatus)
        .forEach((t) => {
          if (t.demandOwnerId === userId) add('received', t)
          if (t.assigneeId === userId) add('assigned', t)
          if (t.reporterId === userId) add('requested', t)
          if (all) add('all', t)
        })
      return out
    },
    demandLoadAll: (statuses) => {
      const out = {}
      store.tasks
        .filter((t) => statuses.includes(t.demandStatus) && t.assigneeId)
        .forEach((t) => {
          const entry = out[t.assigneeId] || { open: 0, hours: 0 }
          entry.open += 1
          entry.hours += t.estimatedHours || 0
          out[t.assigneeId] = entry
        })
      return out
    },
    demandLoad: (userIds, statuses) => {
      const out = {}
      store.tasks
        .filter((t) => statuses.includes(t.demandStatus) && userIds.includes(t.assigneeId))
        .forEach((t) => {
          const entry = out[t.assigneeId] || { open: 0, hours: 0 }
          entry.open += 1
          entry.hours += t.estimatedHours || 0
          out[t.assigneeId] = entry
        })
      return out
    },
    demandAssignees: (ownerId, statuses) =>
      [...new Set(store.tasks.filter((t) => statuses.includes(t.demandStatus) && t.demandOwnerId === ownerId && t.assigneeId).map((t) => t.assigneeId))].sort(),
    list: (query) => {
      const me = query.scope.userId
      const internal = (t) => !!(store.projects.find((p) => p.id === t.projectId) || {}).kind
      // fluxo do responsável (§45): quem pediu, responsável, quem executa (agora ou antes); na demanda
      // interna, também a área do responsável
      const seesDemand = (t) =>
        !!t.demandStatus &&
        (t.reporterId === me ||
          t.demandOwnerId === me ||
          t.assigneeId === me ||
          (t.demandPastAssignees || []).includes(me) ||
          (internal(t) && (query.scope.areaMates || []).includes(t.demandOwnerId)))
      const visible = (t) => query.scope.viewAll || seesTask(t, me) || seesDemand(t)
      let items = store.tasks.filter(visible)
      if (query.kind === 'project') items = items.filter((t) => !internal(t))
      if (query.kind === 'demand') items = items.filter((t) => internal(t))
      if (query.mineId) items = items.filter((t) => t.assigneeId === query.mineId || (!!t.demandStatus && (t.reporterId === query.mineId || t.demandOwnerId === query.mineId)))
      // Finalizadas (§56): concluídas (nunca canceladas) que fiz, passei a outra pessoa ou, no fluxo, pedi ou recebi
      if (query.finishedById) {
        const me = query.finishedById
        const done = (t) => (store.statuses.find((s) => s.id === t.statusId) || {}).category === 'done'
        items = items.filter(
          (t) => done(t) && (t.assigneeId === me || (t.demandPastAssignees || []).includes(me) || (!!t.demandStatus && (t.reporterId === me || t.demandOwnerId === me))),
        )
      }
      if (query.completedFrom) items = items.filter((t) => !!t.completedAt && new Date(t.completedAt) >= query.completedFrom)
      if (query.completedTo) items = items.filter((t) => !!t.completedAt && new Date(t.completedAt) < query.completedTo)
      if (query.demandBox) {
        const box = query.demandBox
        if (box.box === 'assigned') {
          items = items.filter((t) => !!t.demandStatus && (t.assigneeId === box.userId || (t.demandPastAssignees || []).includes(box.userId)))
          if (box.doneSince) items = items.filter((t) => t.demandStatus !== 'done' || !t.completedAt || t.completedAt >= box.doneSince)
        } else {
          const field = { received: 'demandOwnerId', requested: 'reporterId' }[box.box]
          items = items.filter((t) => !!t.demandStatus && (!field || t[field] === box.userId))
        }
      }
      if (query.demandOwnerId) items = items.filter((t) => [].concat(query.demandOwnerId).includes(t.demandOwnerId))
      if (query.demandStatuses) items = items.filter((t) => query.demandStatuses.includes(t.demandStatus))
      if (query.projectId) items = items.filter((t) => t.projectId === query.projectId)
      if (query.projectChoice) items = items.filter((t) => query.projectChoice.ids.includes(t.projectId) || (query.projectChoice.internal && internal(t)))
      if (query.typeId) items = items.filter((t) => t.typeId === query.typeId)
      if (query.statusIds) items = items.filter((t) => query.statusIds.includes(t.statusId))
      if (query.priorityId) items = items.filter((t) => [].concat(query.priorityId).includes(t.priorityId))
      const person = (value, id) => [].concat(value).includes(id || 'none')
      if (query.assigneeId) items = items.filter((t) => person(query.assigneeId, t.assigneeId))
      if (query.responsibleId) items = items.filter((t) => person(query.responsibleId, t.demandOwnerId || t.assigneeId))
      if (query.due && query.due.groups.length) {
        const { dueRange } = require('../../src/domain/task')
        items = items.filter((t) =>
          query.due.groups.some((group) => {
            const range = dueRange(group, query.due.today)
            if (!range) return !t.dueDate
            const due = t.dueDate ? new Date(t.dueDate).getTime() : null
            return due !== null && (!range.from || due >= range.from.getTime()) && (!range.before || due < range.before.getTime())
          }),
        )
      }
      if (query.tagId) items = items.filter((t) => store.taskTags.some((r) => r.taskId === t.id && r.tagId === query.tagId))
      if (query.sprintId) items = items.filter((t) => (query.sprintId === 'none' ? !t.sprintId : t.sprintId === query.sprintId))
      if (query.planItemId) items = items.filter((t) => t.planItemId === query.planItemId)
      if (query.inReport !== undefined) items = items.filter((t) => !t.reportExcluded === query.inReport)
      if (query.itVisible !== undefined) items = items.filter((t) => !!t.itVisible === query.itVisible)
      if (query.urgency) items = items.filter((t) => [].concat(query.urgency).includes(t.urgency || 'none'))
      if (query.areaId) items = items.filter((t) => (t.areaId || 'none') === query.areaId)
      if (query.companyId) {
        const companyOf = (t) => t.companyId || ((store.projects.find((p) => p.id === t.projectId) || {}).companyId) || 'none'
        items = items.filter((t) => [].concat(query.companyId).includes(companyOf(t)))
      }
      if (query.search) {
        const q = query.search.text.toLowerCase()
        items = items.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.code.toLowerCase().includes(q) ||
            store.taskValues.some(
              (v) => v.taskId === t.id && query.search.fieldIds.includes(v.fieldId) && String(v.value).toLowerCase().includes(q),
            ),
        )
      }
      const sorts = query.sort.concat([{ column: 'created', direction: 'ASC' }])
      const pinnedAt = (t) => {
        const pin = store.taskPins.find((p) => p.taskId === t.id)
        return pin ? pin.createdAt.getTime() : -1
      }
      const mineAt = (t) => {
        const pin = store.taskPersonalPins.find((p) => p.taskId === t.id && p.userId === query.pinnedFor)
        return pin ? pin.createdAt.getTime() : -1
      }
      items = items.slice().sort((a, b) => {
        // fixadas primeiro: as minhas (§55) e depois as para todos (§50), a mais recente no topo
        if (query.pinnedFirst && query.pinnedFor && mineAt(a) !== mineAt(b)) return mineAt(b) - mineAt(a)
        if (query.pinnedFirst && pinnedAt(a) !== pinnedAt(b)) return pinnedAt(b) - pinnedAt(a)
        if (query.firstAssigneeId) {
          const ma = a.assigneeId === query.firstAssigneeId ? 0 : 1
          const mb = b.assigneeId === query.firstAssigneeId ? 0 : 1
          if (ma !== mb) return ma - mb
        }
        for (const s of sorts) {
          const va = TASK_SORT[s.column](a)
          const vb = TASK_SORT[s.column](b)
          if (va === null || vb === null) {
            if (va !== vb) return va === null ? 1 : -1
            continue
          }
          if (va !== vb) return (va > vb ? 1 : -1) * (s.direction === 'DESC' ? -1 : 1)
        }
        return 0
      })
      return { items: items.slice(query.pagination.offset, query.pagination.offset + query.pagination.perPage), total: items.length }
    },
    /** Quantas há em cada passo com os filtros de `list`, sem paginação (§51). */
    countByDemandStatus: async (query) => {
      const { items } = await taskRepository.list(Object.assign({}, query, { pagination: { offset: 0, perPage: Infinity } }))
      const out = {}
      items
        .filter((t) => t.demandStatus)
        .forEach((t) => {
          out[t.demandStatus] = (out[t.demandStatus] || 0) + 1
        })
      return out
    },
  }

  let sprintSeq = 0
  const sprintRepository = {
    findById: (id) => store.sprints.find((c) => c.id === id) || null,
    findManyByIds: (ids) => store.sprints.filter((c) => ids.includes(c.id)),
    /** Encerradas por último; depois a ordem manual e a criação. */
    listByProject: (projectId, options) =>
      store.sprints
        .filter((c) => c.projectId === projectId && (options.includeClosed || c.state !== 'closed'))
        .slice()
        .sort(
          (a, b) =>
            (a.state === 'closed') - (b.state === 'closed') ||
            (a.order || 0) - (b.order || 0) ||
            a.createdAt - b.createdAt,
        ),
    create: (data) => {
      sprintSeq += 1
      const sprint = Object.assign({ id: `sprint_${sprintSeq}`, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, sprintSeq)), updatedAt: new Date() }, data)
      store.sprints.push(sprint)
      return sprint
    },
    update: (id, patch) => Object.assign(sprintRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.sprints = store.sprints.filter((c) => c.id !== id)
    },
  }

  let milestoneSeq = 0
  const milestoneRepository = {
    findById: (id) => store.milestones.find((m) => m.id === id) || null,
    /** Pela data; empate pela criação. */
    listByProject: (projectId) =>
      store.milestones.filter((m) => m.projectId === projectId).slice().sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.createdAt - b.createdAt)),
    create: (data) => {
      milestoneSeq += 1
      const milestone = Object.assign({ id: 'milestone_' + milestoneSeq, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, milestoneSeq)), updatedAt: new Date() }, data)
      store.milestones.push(milestone)
      return milestone
    },
    update: (id, patch) => Object.assign(milestoneRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.milestones = store.milestones.filter((m) => m.id !== id)
    },
  }

  const charterRepository = {
    findByProject: (projectId) => store.charters.find((c) => c.projectId === projectId) || null,
    listByProjects: (projectIds) => store.charters.filter((c) => projectIds.indexOf(c.projectId) >= 0),
    upsert: (projectId, patch) => {
      let found = charterRepository.findByProject(projectId)
      if (!found) {
        found = { id: 'charter_' + (store.charters.length + 1), projectId, objective: '', createdAt: new Date() }
        store.charters.push(found)
      }
      return Object.assign(found, patch, { updatedAt: new Date() })
    },
  }

  let charterItemSeq = 0
  const charterItemRepository = {
    findById: (id) => store.charterItems.find((i) => i.id === id) || null,
    /** Pela posição; empate pela criação. */
    listByProject: (projectId) =>
      store.charterItems
        .filter((i) => i.projectId === projectId)
        .slice()
        .sort((a, b) => (a.position || 0) - (b.position || 0) || a.createdAt - b.createdAt),
    create: (data) => {
      charterItemSeq += 1
      const item = Object.assign(
        { id: 'charter_item_' + charterItemSeq, taskIds: [], linkIds: [], current: null, measuredAt: null, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, charterItemSeq)), updatedAt: new Date() },
        data,
      )
      store.charterItems.push(item)
      return item
    },
    update: (id, patch) => Object.assign(charterItemRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.charterItems = store.charterItems.filter((i) => i.id !== id)
      store.charterMeasurements = store.charterMeasurements.filter((m) => m.itemId !== id)
    },
  }

  let measurementSeq = 0
  const charterMeasurementRepository = {
    /** Mais recente primeiro (pela data da medição; empate pela gravação). */
    listByItem: (itemId, limit) =>
      store.charterMeasurements
        .filter((m) => m.itemId === itemId)
        .slice()
        .sort((a, b) => (a.measuredAt < b.measuredAt ? 1 : a.measuredAt > b.measuredAt ? -1 : b.seq - a.seq))
        .slice(0, limit || undefined),
    create: (data) => {
      measurementSeq += 1
      const m = Object.assign({ id: 'measurement_' + measurementSeq, seq: measurementSeq, createdAt: new Date() }, data)
      store.charterMeasurements.push(m)
      return m
    },
  }

  let groupSeq = 0
  const projectGroupRepository = {
    findById: (id) => store.projectGroups.find((g) => g.id === id) || null,
    findManyByIds: (ids) => store.projectGroups.filter((g) => ids.indexOf(g.id) >= 0),
    listByProject: (projectId) => store.projectGroups.filter((g) => g.projectId === projectId).slice().sort((a, b) => a.position - b.position || a.createdAt - b.createdAt),
    maxPosition: (projectId, parentId) => {
      const list = store.projectGroups.filter((g) => g.projectId === projectId && (g.parentId || null) === (parentId || null))
      return list.length ? Math.max(...list.map((g) => g.position)) : null
    },
    renumber: (projectId, parentId) => {
      store.projectGroups
        .filter((g) => g.projectId === projectId && (g.parentId || null) === (parentId || null))
        .sort((a, b) => a.position - b.position)
        .forEach((g, index) => {
          g.position = (index + 1) * 1024
        })
    },
    create: (data) => {
      groupSeq += 1
      const group = Object.assign({ id: 'group_' + groupSeq, parentId: null, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, groupSeq)), updatedAt: new Date() }, data)
      store.projectGroups.push(group)
      return group
    },
    update: (id, patch) => Object.assign(projectGroupRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.projectGroups = store.projectGroups.filter((g) => g.id !== id)
    },
  }

  let planSeq = 0
  const planId = (prefix) => {
    planSeq += 1
    return prefix + String(planSeq).padStart(8, '0')
  }
  const planStatusRepository = {
    findById: (id) => store.planStatuses.find((s) => s.id === id) || null,
    listByProject: (projectId) => store.planStatuses.filter((s) => s.projectId === projectId).slice().sort((a, b) => a.position - b.position),
    create: (data) => {
      const status = Object.assign({ id: planId('st_') }, data)
      store.planStatuses.push(status)
      return status
    },
    update: (id, patch) => Object.assign(planStatusRepository.findById(id), patch),
    delete: (id) => {
      store.planStatuses = store.planStatuses.filter((s) => s.id !== id)
    },
  }
  const planResourceRepository = {
    findById: (id) => store.planResources.find((r) => r.id === id) || null,
    findByKey: (projectId, key) => store.planResources.find((r) => r.projectId === projectId && r.nameKey === key) || null,
    listByProject: (projectId) => store.planResources.filter((r) => r.projectId === projectId).slice().sort((a, b) => a.name.localeCompare(b.name)),
    create: (data) => {
      const resource = Object.assign({ id: planId('rs_') }, data)
      store.planResources.push(resource)
      return resource
    },
    update: (id, patch) => Object.assign(planResourceRepository.findById(id), patch),
    delete: (id) => {
      store.planResources = store.planResources.filter((r) => r.id !== id)
    },
  }
  const byPos = (a, b) => a.position - b.position || a.createdAt - b.createdAt
  const planItemRepository = {
    findById: (id) => store.planItems.find((i) => i.id === id) || null,
    listByProject: (projectId, limit) => store.planItems.filter((i) => i.projectId === projectId).slice().sort(byPos).slice(0, limit || undefined),
    listByGroups: (groupIds) => store.planItems.filter((i) => groupIds.includes(i.groupId)).slice().sort(byPos),
    listByIds: (ids) => store.planItems.filter((i) => ids.includes(i.id)),
    listByProjects: (projectIds) => store.planItems.filter((i) => projectIds.includes(i.projectId)).slice().sort(byPos),
    listChildren: (parentId) => store.planItems.filter((i) => i.parentId === parentId).slice().sort(byPos),
    maxPosition: (groupId, parentId) => {
      const list = store.planItems.filter((i) => i.groupId === groupId && (i.parentId || null) === (parentId || null))
      return list.length ? Math.max(...list.map((i) => i.position)) : null
    },
    listByStatus: (statusId) => store.planItems.filter((i) => i.statusId === statusId),
    listByResource: (resourceId) => store.planItems.filter((i) => (i.resourceIds || []).includes(resourceId)),
    listSiblings: (groupId, parentId) =>
      store.planItems.filter((i) => (parentId ? i.parentId === parentId : i.groupId === groupId && !i.parentId)).slice().sort(byPos),
    renumber: (groupId, parentId) =>
      planItemRepository.listSiblings(groupId, parentId).forEach((item, index) => {
        item.position = (index + 1) * 1024
      }),
    create: (data) => {
      planSeq += 1
      const item = Object.assign({ id: planId('it_'), parentId: null, resourceIds: [], metrics: {}, custom: {}, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, planSeq)), updatedAt: new Date() }, data)
      store.planItems.push(item)
      return item
    },
    update: (id, patch) => Object.assign(planItemRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.planItems = store.planItems.filter((i) => i.id !== id)
    },
  }

  const planLinkRepository = {
    findById: (id) => store.planLinks.find((l) => l.id === id) || null,
    listByProject: (projectId) => store.planLinks.filter((l) => l.projectId === projectId),
    create: (data) => {
      planSeq += 1
      const link = Object.assign({ id: planId('ln_'), createdAt: new Date() }, data)
      store.planLinks.push(link)
      return link
    },
    delete: (id) => {
      store.planLinks = store.planLinks.filter((l) => l.id !== id)
    },
    deleteByItems: (ids) => {
      store.planLinks = store.planLinks.filter((l) => !ids.includes(l.fromId) && !ids.includes(l.toId))
    },
  }
  const countByItem = (list) =>
    list.reduce((acc, x) => {
      acc[x.itemId] = (acc[x.itemId] || 0) + 1
      return acc
    }, {})
  const planUpdateRepository = {
    findById: (id) => store.planUpdates.find((u) => u.id === id) || null,
    listByItem: (itemId) => store.planUpdates.filter((u) => u.itemId === itemId).slice().sort((a, b) => a.createdAt - b.createdAt),
    create: (data) => {
      planSeq += 1
      const update = Object.assign({ id: planId('up_'), parentId: null, mentions: [], editedAt: null, deletedAt: null, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, planSeq)) }, data)
      store.planUpdates.push(update)
      return update
    },
    update: (id, patch) => Object.assign(planUpdateRepository.findById(id), patch),
    countByProject: (projectId) => countByItem(store.planUpdates.filter((u) => u.projectId === projectId && !u.deletedAt)),
  }
  const planFileRepository = {
    findById: (id) => store.planFiles.find((x) => x.id === id) || null,
    listByItem: (itemId) => store.planFiles.filter((x) => x.itemId === itemId).slice().reverse(),
    create: (data) => {
      planSeq += 1
      const file = Object.assign({ id: planId('fl_'), createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, planSeq)) }, data)
      delete file.handle
      store.planFiles.push(file)
      return file
    },
    delete: (id) => {
      store.planFiles = store.planFiles.filter((x) => x.id !== id)
    },
    fileKeyOf: (id) => `plan/${id}`,
    countByProject: (projectId) => countByItem(store.planFiles.filter((x) => x.projectId === projectId)),
  }
  const planSettingsRepository = {
    findByProject: (projectId) => store.planSettings.find((x) => x.projectId === projectId) || null,
    save: (projectId, data) => {
      let found = planSettingsRepository.findByProject(projectId)
      if (!found) {
        found = { projectId, dependencyRule: 'warn', baseline: null, issueSeq: 0 }
        store.planSettings.push(found)
      }
      if (data.dependencyRule !== undefined) found.dependencyRule = data.dependencyRule
      if (data.baseline !== undefined) found.baseline = data.baseline
      if (data.issueSeq !== undefined) found.issueSeq = data.issueSeq
      return found
    },
  }
  const planStamp = () => {
    planSeq += 1
    return new Date(Date.UTC(2026, 0, 1, 0, 0, planSeq))
  }
  const planColumnRepository = {
    findById: (id) => store.planColumns.find((x) => x.id === id) || null,
    listByProject: (projectId) => store.planColumns.filter((x) => x.projectId === projectId).sort((a, b) => a.position - b.position),
    maxPosition: (projectId) => store.planColumns.filter((x) => x.projectId === projectId).reduce((max, x) => Math.max(max, x.position), 0),
    create: (data) => {
      const at = planStamp()
      const column = Object.assign({ id: planId('cl_'), settings: {}, createdAt: at, updatedAt: at }, data)
      store.planColumns.push(column)
      return column
    },
    update: (id, patch) => Object.assign(planColumnRepository.findById(id), patch, { updatedAt: planStamp() }),
    delete: (id) => {
      store.planColumns = store.planColumns.filter((x) => x.id !== id)
    },
  }
  const planJournalRepository = {
    findById: (id) => store.planJournal.find((x) => x.id === id) || null,
    listByProject: (projectId) => store.planJournal.filter((x) => x.projectId === projectId),
    create: (data) => {
      const at = planStamp()
      const entry = Object.assign({ id: planId('jr_'), createdAt: at, updatedAt: at }, data)
      store.planJournal.push(entry)
      return entry
    },
    update: (id, patch) => Object.assign(planJournalRepository.findById(id), patch, { updatedAt: planStamp() }),
    delete: (id) => {
      store.planJournal = store.planJournal.filter((x) => x.id !== id)
    },
  }
  const planIssueRepository = {
    findById: (id) => store.planIssues.find((x) => x.id === id) || null,
    listByProject: (projectId) => store.planIssues.filter((x) => x.projectId === projectId),
    maxNumber: (projectId) => store.planIssues.filter((x) => x.projectId === projectId).reduce((max, x) => Math.max(max, x.number), 0),
    create: (data) => {
      const at = planStamp()
      const issue = Object.assign({ id: planId('is_'), ownerId: null, resolvedOn: null, createdAt: at, updatedAt: at }, data)
      store.planIssues.push(issue)
      return issue
    },
    update: (id, patch) => Object.assign(planIssueRepository.findById(id), patch, { updatedAt: planStamp() }),
    delete: (id) => {
      store.planIssues = store.planIssues.filter((x) => x.id !== id)
    },
  }

  let docSeq = 0
  const nextDocId = (prefix) => {
    docSeq += 1
    return prefix + String(docSeq).padStart(10, '0')
  }
  const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, docSeq))
  const docSpaceRepository = {
    findById: (id) => store.docSpaces.find((s) => s.id === id) || null,
    findByKey: (key) => store.docSpaces.find((s) => s.key === key) || null,
    list: () => store.docSpaces.slice().sort((a, b) => a.name.localeCompare(b.name)),
    listByProject: (projectId) => docSpaceRepository.list().filter((sp) => sp.projectId === projectId),
    create: (data) => {
      const space = Object.assign({ id: nextDocId('space'), createdAt: stamp(), updatedAt: stamp() }, data)
      store.docSpaces.push(space)
      return space
    },
    update: (id, patch) => Object.assign(docSpaceRepository.findById(id), patch, { updatedAt: stamp() }),
    /** Tira os espaços do módulo (ficam "Sem módulo"); devolve quantos. */
    clearModule: (moduleId) => {
      const inModule = store.docSpaces.filter((sp) => sp.moduleId === moduleId)
      inModule.forEach((sp) => Object.assign(sp, { moduleId: null, updatedAt: stamp() }))
      return inModule.length
    },
    delete: (id) => {
      const pageIds = store.docPages.filter((p) => p.spaceId === id).map((p) => p.id)
      docPageRepository.deleteMany(pageIds)
      store.docSpaces = store.docSpaces.filter((s) => s.id !== id)
    },
  }
  const docModuleRepository = {
    findById: (id) => store.docModules.find((m) => m.id === id) || null,
    list: () => store.docModules.slice().sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
    create: (data) => {
      if (store.docModules.some((m) => m.nameKey === data.nameKey)) throw appError('DOC_MODULE_NAME_IN_USE')
      const module = Object.assign({ id: nextDocId('module'), createdAt: stamp(), updatedAt: stamp() }, data)
      store.docModules.push(module)
      return module
    },
    update: (id, patch) => {
      if (patch.nameKey && store.docModules.some((m) => m.id !== id && m.nameKey === patch.nameKey)) throw appError('DOC_MODULE_NAME_IN_USE')
      return Object.assign(docModuleRepository.findById(id), patch, { updatedAt: stamp() })
    },
    /** Posições 0, 1, 2… na ordem dos ids. */
    setPositions: (ids) => {
      ids.forEach((id, index) => {
        const module = docModuleRepository.findById(id)
        if (module) module.position = index
      })
    },
    delete: (id) => {
      store.docSpaces.filter((sp) => sp.moduleId === id).forEach((sp) => (sp.moduleId = null))
      store.docModules = store.docModules.filter((m) => m.id !== id)
    },
  }
  const docPageRepository = {
    findById: (id) => store.docPages.find((p) => p.id === id) || null,
    listTree: (spaceId) => store.docPages.filter((p) => p.spaceId === spaceId).map((p) => Object.assign({}, p)),
    countPublishedBySpaces: (ids) => {
      const out = {}
      store.docPages.filter((p) => ids.includes(p.spaceId) && p.status === 'published').forEach((p) => {
        out[p.spaceId] = (out[p.spaceId] || 0) + 1
      })
      return out
    },
    create: (data) => {
      const page = Object.assign({ id: nextDocId('page'), createdAt: stamp(), updatedAt: stamp() }, data)
      store.docPages.push(page)
      return page
    },
    update: (id, patch) => Object.assign(docPageRepository.findById(id), patch, { updatedAt: stamp() }),
    deleteMany: (ids) => {
      store.docPages = store.docPages.filter((p) => !ids.includes(p.id))
      store.docVersions = store.docVersions.filter((v) => !ids.includes(v.pageId))
      store.docFiles = store.docFiles.filter((f) => !ids.includes(f.pageId))
      store.docPageTasks = store.docPageTasks.filter((l) => !ids.includes(l.pageId))
    },
    renumber: (ids) =>
      ids.forEach((id, index) => {
        docPageRepository.findById(id).position = (index + 1) * 1024
      }),
    search: (spaceIds, folded, limit) =>
      store.docPages
        .filter((p) => spaceIds.includes(p.spaceId) && p.status === 'published' && (p.searchText || '').includes(folded))
        .sort((a, b) => b.publishedAt - a.publishedAt)
        .slice(0, limit),
    recent: (spaceIds, limit) =>
      store.docPages
        .filter((p) => spaceIds.includes(p.spaceId) && p.status === 'published')
        .sort((a, b) => b.publishedAt - a.publishedAt)
        .slice(0, limit),
    /** Publicadas dos espaços, com o conteúdo publicado (exportar em PDF). */
    listPublishedContent: (spaceIds) =>
      store.docPages
        .filter((p) => spaceIds.includes(p.spaceId) && p.status === 'published')
        .map((p) => ({ id: p.id, spaceId: p.spaceId, title: p.title, content: p.content, contentText: p.contentText, version: p.version, publishedAt: p.publishedAt, publishedBy: p.publishedBy || null })),
  }
  const docPageVersionRepository = {
    create: (data) => {
      const version = Object.assign({ id: nextDocId('vers'), createdAt: stamp() }, data)
      store.docVersions.push(version)
      return version
    },
    listByPage: (pageId) => store.docVersions.filter((v) => v.pageId === pageId).sort((a, b) => b.version - a.version),
    find: (pageId, version) => store.docVersions.find((v) => v.pageId === pageId && v.version === version) || null,
  }
  const docFileRepository = {
    create: (data) => {
      const file = Object.assign({ id: nextDocId('file0'), createdAt: stamp() }, data)
      delete file.handle
      store.docFiles.push(file)
      return file
    },
    findById: (id) => store.docFiles.find((f) => f.id === id) || null,
  }
  const docPageTaskRepository = {
    listByPages: (pageIds) => store.docPageTasks.filter((l) => pageIds.includes(l.pageId)),
    listByTask: (taskId) => store.docPageTasks.filter((l) => l.taskId === taskId),
    find: (pageId, taskId) => store.docPageTasks.find((l) => l.pageId === pageId && l.taskId === taskId) || null,
    add: (data) => {
      if (docPageTaskRepository.find(data.pageId, data.taskId)) return null
      const link = { id: nextDocId('link0'), pageId: data.pageId, taskId: data.taskId, createdBy: data.createdBy || null, createdAt: stamp() }
      store.docPageTasks.push(link)
      return link
    },
    remove: (pageId, taskId) => {
      const before = store.docPageTasks.length
      store.docPageTasks = store.docPageTasks.filter((l) => !(l.pageId === pageId && l.taskId === taskId))
      return store.docPageTasks.length < before
    },
  }

  let noticeClock = 0
  const docPageNoticeRepository = {
    create: (data) => {
      noticeClock += 1
      const notice = { id: nextDocId('ntc0'), pageId: data.pageId, userId: data.userId, actorId: data.actorId || null, note: data.note || '', openedAt: null, createdAt: new Date(Date.UTC(2026, 3, 1, 0, 0, noticeClock)) }
      store.docPageNotices.push(notice)
      return notice
    },
    listByPage: (pageId) =>
      store.docPageNotices
        .filter((n) => n.pageId === pageId)
        .slice()
        .sort((a, b) => b.createdAt - a.createdAt),
    markOpened: (pageId, userId, at) => {
      const open = store.docPageNotices.filter((n) => n.pageId === pageId && n.userId === userId && !n.openedAt)
      open.forEach((n) => {
        n.openedAt = at
      })
      return open.length
    },
  }

  const loginAttemptRepository = {
    record: (key, at) => store.loginAttempts.push({ key, at: new Date(at) }),
    listSince: (key, since) => store.loginAttempts.filter((a) => a.key === key && a.at >= since).map((a) => a.at),
    clear: (key) => {
      store.loginAttempts = store.loginAttempts.filter((a) => a.key !== key)
    },
    purgeBefore: (date) => {
      const before = store.loginAttempts.length
      store.loginAttempts = store.loginAttempts.filter((a) => a.at >= date)
      return before - store.loginAttempts.length
    },
  }

  let relationSeq = 0
  const relationRepository = {
    findById: (id) => store.relations.find((r) => r.id === id) || null,
    listByTask: (taskId) => store.relations.filter((r) => r.sourceId === taskId || r.targetId === taskId),
    listByTasks: (taskIds) => store.relations.filter((r) => taskIds.includes(r.sourceId) || taskIds.includes(r.targetId)),
    /** Relações entre o mesmo par (qualquer sentido). */
    listBetween: (a, b) => store.relations.filter((r) => (r.sourceId === a && r.targetId === b) || (r.sourceId === b && r.targetId === a)),
    /** Arestas "vem antes" que saem dos ids (bloqueia: origem->destino; depende de: destino->origem). */
    precedenceFrom: (ids) =>
      store.relations.filter((r) => (r.type === 'blocks' && ids.includes(r.sourceId)) || (r.type === 'depends_on' && ids.includes(r.targetId))),
    /** Quem bloqueia cada tarefa: [{ taskId, blockerId }]. */
    blockersOf: (taskIds) =>
      store.relations
        .map((r) => {
          if (r.type === 'blocks' && taskIds.includes(r.targetId)) return { taskId: r.targetId, blockerId: r.sourceId }
          if (r.type === 'depends_on' && taskIds.includes(r.sourceId)) return { taskId: r.sourceId, blockerId: r.targetId }
          return null
        })
        .filter(Boolean),
    create: (data) => {
      relationSeq += 1
      const rel = Object.assign({ id: `rel_${relationSeq}`, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, relationSeq)) }, data)
      store.relations.push(rel)
      return rel
    },
    delete: (id) => {
      store.relations = store.relations.filter((r) => r.id !== id)
    },
    deleteByTask: (taskId) => {
      store.relations = store.relations.filter((r) => r.sourceId !== taskId && r.targetId !== taskId)
    },
  }

  const iconLibraryRepository = {
    list: () => store.icons.slice().reverse(),
    exists: (name) => store.icons.some((i) => i.name === name),
    addMany: (names, userId) => {
      const added = names.filter((name) => !iconLibraryRepository.exists(name))
      added.forEach((name) => store.icons.push({ name, createdBy: userId || null, createdAt: new Date() }))
      return added
    },
    remove: (name) => {
      store.icons = store.icons.filter((i) => i.name !== name)
    },
    usage: (names) => {
      const out = {}
      const count = (list, key) =>
        list.forEach((item) => {
          if (!names.includes(item.icon)) return
          out[item.icon] = Object.assign({ projects: 0, task_types: 0, doc_spaces: 0 }, out[item.icon])
          out[item.icon][key] += 1
        })
      count(store.projects, 'projects')
      count(store.taskTypes, 'task_types')
      count(store.docSpaces, 'doc_spaces')
      return out
    },
  }

  const companyRepository = {
    findById: (id) => store.companies.find((c) => c.id === id) || null,
    findByNameKey: (key) => store.companies.find((c) => c.nameKey === key) || null,
    findManyByIds: (ids) => store.companies.filter((c) => ids.includes(c.id)),
    list: (query) =>
      store.companies
        .filter((c) => (query && query.includeInactive) || c.active !== false)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
    create: (data) => {
      const company = Object.assign({ id: nextId('company_'), createdAt: new Date(), updatedAt: new Date() }, data)
      store.companies.push(company)
      return company
    },
    update: (id, patch) => Object.assign(companyRepository.findById(id), patch, { updatedAt: new Date() }),
    /** { companyId: { projects, demands } } — projetos comuns e demandas internas (tarefas com empresa própria). */
    countUsage: (ids) => {
      const out = {}
      ids.forEach((id) => {
        out[id] = {
          projects: store.projects.filter((p) => !p.kind && p.companyId === id).length,
          demands: store.tasks.filter((t) => t.companyId === id).length,
        }
      })
      return out
    },
  }

  const tagRepository = {
    findById: (id) => store.tags.find((t) => t.id === id) || null,
    findByKey: (key) => store.tags.find((t) => t.nameKey === key) || null,
    findManyByIds: (ids) => store.tags.filter((t) => ids.includes(t.id)),
    list: () => store.tags.slice().sort((a, b) => a.name.localeCompare(b.name)),
    create: (data) => {
      const tag = Object.assign({ id: nextId('tag_'), createdAt: new Date(), updatedAt: new Date() }, data)
      store.tags.push(tag)
      return tag
    },
    update: (id, patch) => Object.assign(tagRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.tags = store.tags.filter((t) => t.id !== id)
      store.taskTags = store.taskTags.filter((r) => r.tagId !== id)
    },
    countTasks: (ids) => {
      const counts = {}
      ids.forEach((id) => {
        counts[id] = store.taskTags.filter((r) => r.tagId === id).length
      })
      return counts
    },
  }

  const taskTagRepository = {
    listByTasks: (taskIds) => {
      const map = {}
      store.taskTags
        .filter((r) => taskIds.includes(r.taskId))
        .forEach((r) => {
          map[r.taskId] = (map[r.taskId] || []).concat(r.tagId)
        })
      return map
    },
    replace: (taskId, tagIds) => {
      store.taskTags = store.taskTags.filter((r) => r.taskId !== taskId)
      tagIds.forEach((tagId) => store.taskTags.push({ taskId, tagId }))
    },
  }

  let pinClock = 0
  const taskPinRepository = {
    listByTasks: (taskIds) => {
      const map = {}
      store.taskPins.filter((p) => taskIds.includes(p.taskId)).forEach((p) => (map[p.taskId] = Object.assign({}, p)))
      return map
    },
    count: () => store.taskPins.length,
    pin: (taskId, userId, max) => {
      const current = store.taskPins.find((p) => p.taskId === taskId)
      if (current) return { status: 'already', pin: Object.assign({}, current) }
      if (store.taskPins.length >= max) return { status: 'full', pin: null }
      pinClock += 1
      const pin = { taskId, pinnedBy: userId || null, createdAt: new Date(Date.UTC(2026, 0, 2, 0, 0, pinClock)) }
      store.taskPins.push(pin)
      return { status: 'pinned', pin: Object.assign({}, pin) }
    },
    unpin: (taskId) => {
      const current = store.taskPins.find((p) => p.taskId === taskId)
      store.taskPins = store.taskPins.filter((p) => p.taskId !== taskId)
      return current || null
    },
  }

  const taskPersonalPinRepository = {
    listByUser: (userId, taskIds) => {
      const map = {}
      store.taskPersonalPins.filter((p) => p.userId === userId && taskIds.includes(p.taskId)).forEach((p) => (map[p.taskId] = Object.assign({}, p)))
      return map
    },
    count: (userId) => store.taskPersonalPins.filter((p) => p.userId === userId).length,
    pin: (taskId, userId, max) => {
      const current = store.taskPersonalPins.find((p) => p.taskId === taskId && p.userId === userId)
      if (current) return { status: 'already', pin: Object.assign({}, current) }
      if (store.taskPersonalPins.filter((p) => p.userId === userId).length >= max) return { status: 'full', pin: null }
      pinClock += 1
      const pin = { taskId, userId, createdAt: new Date(Date.UTC(2026, 0, 2, 0, 0, pinClock)) }
      store.taskPersonalPins.push(pin)
      return { status: 'pinned', pin: Object.assign({}, pin) }
    },
    unpin: (taskId, userId) => {
      const current = store.taskPersonalPins.find((p) => p.taskId === taskId && p.userId === userId)
      store.taskPersonalPins = store.taskPersonalPins.filter((p) => p !== current)
      return current || null
    },
  }

  let commentClock = 0
  const commentRepository = {
    findById: (id) => store.comments.find((c) => c.id === id) || null,
    listByTask: (taskId) => store.comments.filter((c) => c.taskId === taskId).slice().sort((a, b) => a.createdAt - b.createdAt),
    hasMention: (taskId, userId) => store.comments.some((c) => c.taskId === taskId && !c.deletedAt && (c.mentions || []).includes(userId)),
    create: (data) => {
      commentClock += 1
      const at = new Date(Date.UTC(2026, 1, 1, 0, 0, commentClock))
      const comment = Object.assign({ id: nextId('cm_'), editedAt: null, deletedAt: null, createdAt: at, updatedAt: at }, data)
      store.comments.push(comment)
      return comment
    },
    update: (id, patch) => Object.assign(commentRepository.findById(id), patch),
    countByTasks: (taskIds) => {
      const counts = {}
      store.comments
        .filter((c) => taskIds.includes(c.taskId) && !c.deletedAt)
        .forEach((c) => {
          counts[c.taskId] = (counts[c.taskId] || 0) + 1
        })
      return counts
    },
  }

  let notificationClock = 0
  const notificationRepository = {
    create: (data) => {
      notificationClock += 1
      const item = Object.assign({ id: nextId('nt_'), readAt: null, createdAt: new Date(Date.UTC(2026, 3, 1, 0, 0, notificationClock)) }, data)
      store.notifications.push(item)
      return item
    },
    existsKey: (userId, key) => store.notifications.some((n) => n.userId === userId && n.dedupeKey === key),
    findById: (id) => store.notifications.find((n) => n.id === id) || null,
    listByUser: (userId, query) => {
      const items = store.notifications
        .filter((n) => n.userId === userId && (!query.unreadOnly || !n.readAt))
        .slice()
        .sort((a, b) => b.createdAt - a.createdAt)
      return { items: items.slice(query.pagination.offset, query.pagination.offset + query.pagination.perPage), total: items.length }
    },
    countUnread: (userId) => store.notifications.filter((n) => n.userId === userId && !n.readAt).length,
    markRead: (id, at) => {
      notificationRepository.findById(id).readAt = at
    },
    markReadByDocPage: (userId, pageId, at) => {
      const unread = store.notifications.filter((n) => n.userId === userId && n.docPageId === pageId && !n.readAt)
      unread.forEach((n) => {
        n.readAt = at
      })
      return unread.length
    },
    markAllRead: (userId, at) => {
      const unread = store.notifications.filter((n) => n.userId === userId && !n.readAt)
      unread.forEach((n) => {
        n.readAt = at
      })
      return unread.length
    },
  }

  let attachmentClock = 0
  const attachmentRepository = {
    /** Copia o arquivo para outra tarefa (fork). */
    copyTo: (id, target) => attachmentRepository.create(Object.assign({}, store.attachments.find((a) => a.id === id), { taskId: target.taskId, uploadedBy: target.uploadedBy, commentId: null })),
    findById: (id) => store.attachments.find((a) => a.id === id) || null,
    findManyByIds: (ids) => store.attachments.filter((a) => ids.includes(a.id)),
    listByTask: (taskId) => store.attachments.filter((a) => a.taskId === taskId && !a.commentId).slice().sort((a, b) => a.createdAt - b.createdAt),
    listByComments: (commentIds) => {
      const map = {}
      store.attachments
        .filter((a) => commentIds.includes(a.commentId))
        .forEach((a) => {
          map[a.commentId] = (map[a.commentId] || []).concat(a)
        })
      return map
    },
    deleteByComment: (commentId) => {
      store.attachments = store.attachments.filter((a) => a.commentId !== commentId)
    },
    create: (data) => {
      attachmentClock += 1
      const item = Object.assign({ id: nextId('att_'), createdAt: new Date(Date.UTC(2026, 2, 1, 0, 0, attachmentClock)) }, data)
      delete item.handle
      store.attachments.push(item)
      return item
    },
    delete: (id) => {
      store.attachments = store.attachments.filter((a) => a.id !== id)
    },
    countByTasks: (taskIds) => {
      const counts = {}
      store.attachments
        .filter((a) => taskIds.includes(a.taskId) && !a.commentId)
        .forEach((a) => {
          counts[a.taskId] = (counts[a.taskId] || 0) + 1
        })
      return counts
    },
  }

  let projectFileClock = 0
  const projectFileRepository = {
    findById: (id) => store.projectFiles.find((f) => f.id === id) || null,
    /** Mais recentes primeiro. */
    listByProject: (projectId) => store.projectFiles.filter((f) => f.projectId === projectId).slice().sort((a, b) => b.createdAt - a.createdAt),
    create: (data) => {
      projectFileClock += 1
      const item = Object.assign({ id: nextId('pf_'), createdAt: new Date(Date.UTC(2026, 2, 1, 0, 0, projectFileClock)) }, data)
      delete item.handle
      store.projectFiles.push(item)
      return item
    },
    delete: (id) => {
      store.projectFiles = store.projectFiles.filter((f) => f.id !== id)
    },
  }

  const taskValueRepository = {
    listByTasks: (taskIds) => {
      const map = {}
      store.taskValues
        .filter((v) => taskIds.includes(v.taskId))
        .forEach((v) => {
          map[v.taskId] = Object.assign(map[v.taskId] || {}, { [v.fieldId]: v.value })
        })
      return map
    },
    /** `values` = { fieldId: valor }; `types` = { fieldId: tipo do campo }. */
    replace: (taskId, values) => {
      store.taskValues = store.taskValues.filter((v) => v.taskId !== taskId)
      Object.keys(values).forEach((fieldId) => store.taskValues.push({ taskId, fieldId, value: values[fieldId] }))
    },
  }

  const projectMemberRepository = {
    find: (projectId, userId) => store.projectMembers.find((m) => m.projectId === projectId && m.userId === userId) || null,
    listByProject: (projectId) => store.projectMembers.filter((m) => m.projectId === projectId),
    add: (data) => {
      const member = Object.assign({ id: nextId('pm_'), createdAt: new Date() }, data)
      store.projectMembers.push(member)
      return member
    },
    updateRole: (projectId, userId, role) => Object.assign(projectMemberRepository.find(projectId, userId), { role }),
    remove: (projectId, userId) => {
      store.projectMembers = store.projectMembers.filter((m) => !(m.projectId === projectId && m.userId === userId))
    },
    removeAllForProject: (projectId) => {
      store.projectMembers = store.projectMembers.filter((m) => m.projectId !== projectId)
    },
    countByProjects: (ids) => {
      const counts = {}
      ids.forEach((id) => {
        counts[id] = store.projectMembers.filter((m) => m.projectId === id).length
      })
      return counts
    },
    listByRole: (role, ids) => store.projectMembers.filter((m) => m.role === role && ids.includes(m.projectId)).map((m) => ({ projectId: m.projectId, userId: m.userId })),
    rolesForUser: (userId, ids) => {
      const roles = {}
      store.projectMembers.filter((m) => m.userId === userId && ids.includes(m.projectId)).forEach((m) => {
        roles[m.projectId] = m.role
      })
      return roles
    },
  }

  const customFieldRepository = {
    findById: (id) => store.customFields.find((f) => f.id === id) || null,
    findByName: (name) => store.customFields.find((f) => f.name === name) || null,
    findManyByIds: (ids) => store.customFields.filter((f) => ids.includes(f.id)),
    list: (query) =>
      store.customFields
        .filter((f) => !query.type || f.type === query.type)
        .filter((f) => !query.search || f.label.toLowerCase().includes(query.search.toLowerCase()) || f.name.includes(query.search.toLowerCase()))
        .slice()
        .sort((a, b) => a.label.localeCompare(b.label)),
    create: (data) => {
      const field = Object.assign({ id: nextId('cf_'), createdAt: new Date(), updatedAt: new Date() }, data)
      store.customFields.push(field)
      return field
    },
    update: (id, patch) => Object.assign(customFieldRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.customFields = store.customFields.filter((f) => f.id !== id)
      store.fieldOptions = store.fieldOptions.filter((o) => o.fieldId !== id)
    },
    listOptions: (fieldIds) =>
      store.fieldOptions.filter((o) => fieldIds.includes(o.fieldId)).slice().sort((a, b) => a.order - b.order),
    lockOptions: (fieldId) => store.fieldOptions.filter((o) => o.fieldId === fieldId).slice().sort((a, b) => a.order - b.order),
    createOption: (fieldId, data) => {
      const created = { id: nextId('opt_'), fieldId, label: data.label, color: data.color, isActive: !!data.isActive, order: data.order }
      store.fieldOptions.push(created)
      return created
    },
    updateOption: (id, patch) => {
      const option = store.fieldOptions.find((o) => o.id === id)
      return option ? Object.assign(option, patch) : null
    },
    /** Substitui as opções: mantém IDs informados, cria novas e remove as ausentes. */
    syncOptions: (fieldId, options) => {
      const keep = options.filter((o) => o.id).map((o) => o.id)
      store.fieldOptions = store.fieldOptions.filter((o) => o.fieldId !== fieldId || keep.includes(o.id))
      return options.map((o, index) => {
        const existing = o.id && store.fieldOptions.find((x) => x.id === o.id && x.fieldId === fieldId)
        if (existing) return Object.assign(existing, { label: o.label, color: o.color, isActive: o.isActive, order: index })
        const created = { id: nextId('opt_'), fieldId, label: o.label, color: o.color, isActive: o.isActive, order: index }
        store.fieldOptions.push(created)
        return created
      })
    },
  }

  const taskTypeRepository = {
    findById: (id) => store.taskTypes.find((t) => t.id === id) || null,
    findByKey: (key) => store.taskTypes.find((t) => t.key === key) || null,
    list: (query) =>
      store.taskTypes
        .filter((t) => query.includeInactive || t.isActive)
        .slice()
        .sort((a, b) => a.order - b.order),
    maxOrder: () => store.taskTypes.reduce((max, t) => Math.max(max, t.order), -1),
    create: (data) => {
      const type = Object.assign({ id: nextId('tt_'), createdAt: new Date(), updatedAt: new Date() }, data)
      store.taskTypes.push(type)
      return type
    },
    update: (id, patch) => Object.assign(taskTypeRepository.findById(id), patch, { updatedAt: new Date() }),
    delete: (id) => {
      store.taskTypes = store.taskTypes.filter((t) => t.id !== id)
      store.typeFields = store.typeFields.filter((tf) => tf.typeId !== id)
    },
    setOrder: (ids) => {
      ids.forEach((id, index) => {
        taskTypeRepository.findById(id).order = index
      })
    },
    countTasks: (id) => store.taskCounts[id] || 0,
  }

  const taskTypeFieldRepository = {
    listByType: (typeId) => store.typeFields.filter((tf) => tf.typeId === typeId).slice().sort((a, b) => a.order - b.order),
    replace: (typeId, items) => {
      store.typeFields = store.typeFields.filter((tf) => tf.typeId !== typeId)
      items.forEach((item) => store.typeFields.push(Object.assign({ typeId }, item)))
    },
    typesUsingFields: (fieldIds) => {
      const map = {}
      store.typeFields
        .filter((tf) => fieldIds.includes(tf.fieldId))
        .forEach((tf) => {
          map[tf.fieldId] = (map[tf.fieldId] || []).concat(tf.typeId)
        })
      return map
    },
    countByTypes: (typeIds) => {
      const counts = {}
      typeIds.forEach((id) => {
        counts[id] = store.typeFields.filter((tf) => tf.typeId === id).length
      })
      return counts
    },
  }

  return {
    customFieldRepository,
    taskTypeRepository,
    taskTypeFieldRepository,
    userRepository,
    roleRepository,
    permissionRepository,
    sessionRepository,
    auditRepository,
    projectRepository,
    projectMemberRepository,
    taskRepository,
    relationRepository,
    loginAttemptRepository,
    platformSettingsRepository,
    emailSettingsRepository,
    emailOutboxRepository,
    authTokenRepository,
    apiTokenRepository,
    webhookRepository,
    webhookDeliveryRepository,
    sprintRepository,
    milestoneRepository,
    charterRepository,
    charterItemRepository,
    charterMeasurementRepository,
    projectGroupRepository,
    planStatusRepository,
    planResourceRepository,
    planItemRepository,
    planLinkRepository,
    planUpdateRepository,
    planFileRepository,
    planJournalRepository,
    planColumnRepository,
    planIssueRepository,
    planSettingsRepository,
    docSpaceRepository,
    docModuleRepository,
    docPageRepository,
    docPageVersionRepository,
    docFileRepository,
    docPageTaskRepository,
    docPageNoticeRepository,
    taskValueRepository,
    tagRepository,
    companyRepository,
    iconLibraryRepository,
    taskTagRepository,
    taskPinRepository,
    taskPersonalPinRepository,
    commentRepository,
    attachmentRepository,
    projectFileRepository,
    notificationRepository,
    statusRepository: createFakeLookupRepository(store, 'statuses', 'status'),
    priorityRepository: createFakeLookupRepository(store, 'priorities', 'priority'),
    areaRepository: createFakeLookupRepository(store, 'areas', 'area'),
  }
}

/** Mailer em memória: guarda o que foi enviado; `failNext(motivo)` faz o próximo envio falhar. */
function createFakeMailer() {
  let failure = null
  return {
    sent: [],
    failNext(reason) {
      failure = reason
    },
    async send(message) {
      if (failure) {
        const reason = failure
        failure = null
        throw new Error(reason)
      }
      this.sent.push(message)
    },
  }
}

/** Cliente HTTP em memória: guarda as chamadas; `respond(status, body)` ou `fail(motivo)` mudam a resposta. */
function createFakeHttpClient() {
  let response = { status: 200, body: 'ok' }
  let failure = null
  return {
    requests: [],
    respond(status, body) {
      response = { status, body }
      failure = null
    },
    fail(reason) {
      failure = reason
    },
    async post(url, body, headers, timeout) {
      this.requests.push({ url, body, headers, timeout })
      if (failure) throw new Error(failure)
      return response
    },
  }
}

/** Mesmo repositório com a interface assíncrona dos reais: cada método devolve uma Promise. */
function asyncRepository(repo) {
  const wrapped = {}
  Object.keys(repo).forEach((key) => {
    const value = repo[key]
    wrapped[key] = typeof value === 'function' ? (...args) => new Promise((resolve) => resolve(value.apply(repo, args))) : value
  })
  return wrapped
}

function createFakeDeps(options) {
  const store = createFakeStore()
  const raw = createFakeRepositories(store)
  const repos = {}
  Object.keys(raw).forEach((key) => {
    repos[key] = asyncRepository(raw[key])
  })
  const clock = createFakeClock(options && options.start)
  return Object.assign({}, repos, {
    store,
    clock,
    tokens: createFakeTokens(),
    sessionPolicy: { ttlHours: 12, rememberTtlDays: 30, idleMinutes: 120, touchIntervalSeconds: 300 },
    unitOfWork: { run: async (fn) => fn(repos) },
    mailer: createFakeMailer(),
    httpClient: createFakeHttpClient(),
    crypto: { hmacSha256Hex: (secret, data) => `hmac(${secret}|${data})` },
    logger: { info() {}, warn() {}, error() {} },
  })
}

/** Cria um usuário diretamente no store (atalho para arrange dos testes). */
async function seedUser(deps, overrides) {
  const roleCode = (overrides && overrides.roleCode) || 'MEMBER'
  const role = await deps.roleRepository.findByCode(roleCode)
  const data = Object.assign(
    { name: 'Ana', email: `ana${++seq}@example.com`, password: 'senhaForte123', status: 'active', roleId: role.id },
    overrides,
  )
  delete data.roleCode
  return deps.userRepository.create(data)
}

module.exports = { createFakeDeps, seedUser }
