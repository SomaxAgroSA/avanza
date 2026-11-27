/**
 * Preferências da própria pessoa (application/preferences.js) com um repositório em memória: o desenho das
 * tabelas (`table_layout.<tabela>`, §54) passa pela mesma validação e fica por pessoa e por chave.
 */

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { createPreferenceService } = require('../../src/application/preferences')

function memoryRepository() {
  const rows = new Map()
  const key = (userId, prefKey) => `${userId}|${prefKey}`
  return {
    rows,
    find: async (userId, prefKey) => rows.get(key(userId, prefKey)) ?? null,
    save: async (userId, prefKey, value) => {
      const row = { user_id: userId, key: prefKey, value }
      rows.set(key(userId, prefKey), row)
      return row
    },
    remove: async (userId, prefKey) => {
      rows.delete(key(userId, prefKey))
    },
  }
}

const ctxOf = (userId) => ({ principal: { userId, permissions: [] } })

describe('application/preferences — desenho da tabela (§54)', () => {
  it('grava limpo, lê de volta, por pessoa; nulo apaga', async () => {
    const repo = memoryRepository()
    const service = createPreferenceService({ userPreferenceRepository: repo })
    const saved = await service.savePreference(ctxOf('u1'), 'table_layout.task-list', { value: { widths: { title: 300 }, labels: { status: ' Fase ' } } })
    assert.deepEqual(saved, { key: 'table_layout.task-list', value: { widths: { title: 300 }, labels: { status: 'Fase' } } })
    assert.deepEqual((await service.getPreference(ctxOf('u1'), 'table_layout.task-list')).value, { widths: { title: 300 }, labels: { status: 'Fase' } })
    assert.equal((await service.getPreference(ctxOf('u2'), 'table_layout.task-list')).value, null)
    await service.savePreference(ctxOf('u1'), 'table_layout.task-list', { value: null })
    assert.equal(repo.rows.size, 0)
  })

  it('recusa chave e formato errados com VALIDATION_ERROR e os campos; sem sessão, UNAUTHENTICATED', async () => {
    const service = createPreferenceService({ userPreferenceRepository: memoryRepository() })
    await assert.rejects(service.savePreference(ctxOf('u1'), 'table_layout.Task', { value: {} }), (e) => e.code === 'VALIDATION_ERROR' && e.details.fields.key === 'invalid_option')
    await assert.rejects(
      service.savePreference(ctxOf('u1'), 'table_layout.users', { value: { widths: { name: 5 } } }),
      (e) => e.code === 'VALIDATION_ERROR' && e.details.fields['value.widths.name'] === 'too_small',
    )
    await assert.rejects(service.getPreference({ principal: null }, 'table_layout.users'), (e) => e.code === 'UNAUTHENTICATED')
  })
})
