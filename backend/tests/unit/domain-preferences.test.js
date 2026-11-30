const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { normalizePreference, isKnownKey } = require('../../src/domain/preferences')

describe('domain/preferences', () => {
  it('só chaves conhecidas: o filtro de projetos de cada tela', () => {
    ;['kanban', 'planning', 'plan', 'timeline', 'tasks', 'reports', 'executive'].forEach((screen) => assert.equal(isKnownKey(`project_filter.${screen}`), true, screen))
    assert.equal(isKnownKey('project_filter.outra'), false)
    assert.equal(isKnownKey('tema'), false)
    assert.deepEqual(normalizePreference('qualquer', {}), { fields: { key: 'invalid_option' } })
  })

  it('filtro de projetos: status na ordem do fluxo, sem repetir; padrões; nulo volta ao padrão', () => {
    assert.deepEqual(normalizePreference('project_filter.kanban', { statuses: ['paused', 'active', 'active'], members_only: true }), { value: { statuses: ['active', 'paused'], members_only: true } })
    assert.deepEqual(normalizePreference('project_filter.kanban', {}), { value: { statuses: [], members_only: false } })
    assert.deepEqual(normalizePreference('project_filter.kanban', null), { value: null })
  })

  it('formato errado volta com o campo e o código da API', () => {
    assert.deepEqual(normalizePreference('project_filter.tasks', { statuses: ['outro'] }).fields, { 'value.statuses': 'invalid_option' })
    assert.deepEqual(normalizePreference('project_filter.tasks', { statuses: 'active' }).fields, { 'value.statuses': 'invalid_type' })
    assert.deepEqual(normalizePreference('project_filter.tasks', { members_only: 'sim' }).fields, { 'value.members_only': 'invalid_type' })
    assert.deepEqual(normalizePreference('project_filter.tasks', { cor: 'azul' }).fields, { 'value.cor': 'unknown_field' })
    assert.deepEqual(normalizePreference('project_filter.tasks', []).fields, { value: 'invalid_type' })
  })
})

describe('domain/preferences — desenho da tabela (table_layout, §54)', () => {
  it('chave com o id da tabela da tela (minúsculas, números, - e _; até 64)', () => {
    ;['task-list', 'tasks', 'projects-ongoing', 'api-tokens-mine', 'plan_journal', '1a'].forEach((id) => assert.equal(isKnownKey(`table_layout.${id}`), true, id))
    ;['', 'Tasks', '-tasks', 'a b', 'a.b', 'x'.repeat(65)].forEach((id) => assert.equal(isKnownKey(`table_layout.${id}`), false, id))
    assert.equal(isKnownKey('table_layout.' + 'x'.repeat(64)), true)
  })

  it('guarda só as partes enviadas, com os nomes sem espaços nas pontas; mapas vazios valem; nulo volta ao padrão', () => {
    const value = { columns: { tags: false, code: true }, widths: { name: 240, 'cf.area': 40 }, row_actions: { delete: false, pin: true }, labels: { status: '  Situação ' } }
    assert.deepEqual(normalizePreference('table_layout.task-list', value), {
      value: { columns: { tags: false, code: true }, widths: { name: 240, 'cf.area': 40 }, row_actions: { delete: false, pin: true }, labels: { status: 'Situação' } },
    })
    assert.deepEqual(normalizePreference('table_layout.tasks', { labels: {} }), { value: { labels: {} } })
    assert.deepEqual(normalizePreference('table_layout.tasks', {}), { value: {} })
    assert.deepEqual(normalizePreference('table_layout.tasks', null), { value: null })
  })

  it('formato errado volta com o campo e o código da API', () => {
    const fields = (value) => normalizePreference('table_layout.users', value).fields
    assert.deepEqual(fields([]), { value: 'invalid_type' })
    assert.deepEqual(fields({ filters: {} }), { 'value.filters': 'unknown_field' })
    assert.deepEqual(fields({ columns: [] }), { 'value.columns': 'invalid_type' })
    assert.deepEqual(fields({ columns: { tags: 'sim' } }), { 'value.columns.tags': 'invalid_type' })
    assert.deepEqual(fields({ row_actions: { delete: 1 } }), { 'value.row_actions.delete': 'invalid_type' })
    assert.deepEqual(fields({ widths: { name: 39 } }), { 'value.widths.name': 'too_small' })
    assert.deepEqual(fields({ widths: { name: 2001 } }), { 'value.widths.name': 'too_large' })
    assert.deepEqual(fields({ widths: { name: 120.5 } }), { 'value.widths.name': 'invalid_type' })
    assert.deepEqual(fields({ widths: { name: '120' } }), { 'value.widths.name': 'invalid_type' })
    assert.deepEqual(fields({ labels: { name: '   ' } }), { 'value.labels.name': 'too_short' })
    assert.deepEqual(fields({ labels: { name: 'x'.repeat(61) } }), { 'value.labels.name': 'too_long' })
    assert.deepEqual(fields({ labels: { name: 7 } }), { 'value.labels.name': 'invalid_type' })
    assert.deepEqual(fields({ columns: { 'com espaço': true } }), { 'value.columns': 'invalid_format' })
    assert.deepEqual(fields({ columns: { ['x'.repeat(65)]: true } }), { 'value.columns': 'invalid_format' })
    assert.deepEqual(fields({ columns: JSON.parse('{"__proto__": true}') }), { 'value.columns': 'invalid_format' })
  })

  it('no máximo 80 entradas por mapa', () => {
    const many = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, true]))
    assert.equal(Object.keys(normalizePreference('table_layout.users', { columns: many(80) }).value.columns).length, 80)
    assert.deepEqual(normalizePreference('table_layout.users', { columns: many(81) }).fields, { 'value.columns': 'too_many' })
  })
})
