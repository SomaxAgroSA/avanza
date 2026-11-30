/**
 * Preferências por pessoa (GET/PUT /api/v1/auth/preferences/{key}) contra a API real: cada um vê e grava
 * só as suas, por tela; nulo volta ao padrão; chave e formato validados. E o Painel executivo marca os
 * projetos de que a pessoa participa (`member`), usado pelo configurador "só os meus".
 */

const { describe, it, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { startServer, createClient } = require('../support/server-harness')

const PASSWORD = 'SenhaTeste123'

describe('API preferências', { timeout: 180000 }, () => {
  let pb
  let admin
  let gil

  before(async () => {
    pb = await startServer()
    admin = createClient(pb.api)
    await admin.login(pb.admin.email, pb.admin.password)
    const roles = (await admin.get('/roles')).body.data
    await admin.post('/users', { name: 'Gil', email: 'gil@example.com', password: PASSWORD, role_id: roles.find((r) => r.code === 'MANAGER').id })
    gil = createClient(pb.api)
    await gil.login('gil@example.com', PASSWORD)
  })

  after(async () => {
    if (pb) await pb.stop()
  })

  it('padrão nulo; grava por tela e por pessoa; nulo apaga', async () => {
    assert.deepEqual((await gil.get('/auth/preferences/project_filter.kanban')).body.data, { key: 'project_filter.kanban', value: null })

    const saved = await gil.put('/auth/preferences/project_filter.kanban', { value: { statuses: ['paused', 'active'], members_only: true } })
    assert.equal(saved.status, 200, JSON.stringify(saved.body))
    assert.deepEqual(saved.body.data.value, { statuses: ['active', 'paused'], members_only: true })
    await gil.put('/auth/preferences/project_filter.kanban', { value: { statuses: ['planning'], members_only: false } })
    assert.deepEqual((await gil.get('/auth/preferences/project_filter.kanban')).body.data.value, { statuses: ['planning'], members_only: false })

    // outra tela e outra pessoa não mudam
    assert.equal((await gil.get('/auth/preferences/project_filter.timeline')).body.data.value, null)
    assert.equal((await admin.get('/auth/preferences/project_filter.kanban')).body.data.value, null)

    await gil.put('/auth/preferences/project_filter.kanban', { value: null })
    assert.equal((await gil.get('/auth/preferences/project_filter.kanban')).body.data.value, null)
  })

  it('valida a chave, o formato e exige o header das mutações', async () => {
    const bad = await gil.put('/auth/preferences/project_filter.outra', { value: {} })
    assert.equal(bad.status, 400)
    assert.equal(bad.body.error.details.fields.key, 'invalid_option')
    assert.equal((await gil.put('/auth/preferences/project_filter.tasks', { value: { statuses: ['x'] } })).body.error.details.fields['value.statuses'], 'invalid_option')
    assert.equal((await gil.put('/auth/preferences/project_filter.tasks', {})).body.error.details.fields.value, 'required')
    assert.equal((await gil.put('/auth/preferences/project_filter.tasks', { value: {} }, { csrf: false })).status, 403)
    assert.equal((await createClient(pb.api).get('/auth/preferences/project_filter.tasks')).status, 401)
  })

  it('desenho da tabela (table_layout.<tabela>, §54): por pessoa e por tabela; o servidor limpa e valida', async () => {
    assert.deepEqual((await gil.get('/auth/preferences/table_layout.task-list')).body.data, { key: 'table_layout.task-list', value: null })

    const layout = { columns: { tags: true, area: false }, widths: { title: 320, assignee: 200 }, row_actions: { delete: false }, labels: { status: ' Situação ' } }
    const clean = { ...layout, labels: { status: 'Situação' } }
    const saved = await gil.put('/auth/preferences/table_layout.task-list', { value: layout })
    assert.equal(saved.status, 200, JSON.stringify(saved.body))
    assert.deepEqual(saved.body.data.value, clean)
    assert.deepEqual((await gil.get('/auth/preferences/table_layout.task-list')).body.data.value, clean)

    // outra tabela e outra pessoa não mudam; gravar de novo substitui o desenho inteiro
    assert.equal((await gil.get('/auth/preferences/table_layout.tasks')).body.data.value, null)
    assert.equal((await admin.get('/auth/preferences/table_layout.task-list')).body.data.value, null)
    await gil.put('/auth/preferences/table_layout.task-list', { value: { labels: {} } })
    assert.deepEqual((await gil.get('/auth/preferences/table_layout.task-list')).body.data.value, { labels: {} })

    const bad = await gil.put('/auth/preferences/table_layout.task-list', { value: { widths: { title: 10 }, filters: {} } })
    assert.equal(bad.status, 400)
    assert.deepEqual(bad.body.error.details.fields, { 'value.widths.title': 'too_small', 'value.filters': 'unknown_field' })
    assert.equal((await gil.put('/auth/preferences/table_layout.Task-List', { value: {} })).body.error.details.fields.key, 'invalid_option')
    assert.equal((await gil.put('/auth/preferences/table_layout.task-list', { value: {} }, { csrf: false })).status, 403)
  })

  it('painel executivo: projetos marcados com member (dono ou membro)', async () => {
    const mine = (await gil.post('/projects', { name: 'Do Gil', key: 'GIL' })).body.data
    const other = (await admin.post('/projects', { name: 'Do Admin', key: 'ADM' })).body.data
    const data = (await admin.get('/executive')).body.data
    assert.equal(data.projects.find((p) => p.id === other.id).member, true)
    assert.equal(data.projects.find((p) => p.id === mine.id).member, false)
  })
})
