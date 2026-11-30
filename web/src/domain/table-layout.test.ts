import { describe, expect, it } from 'vitest'
import { hasOwnChoice, isSyncableTableId, sanitizeTableLayout } from './table-layout'

describe('desenho da tabela (§54)', () => {
  it('só ids de tabela que o servidor aceita', () => {
    expect(isSyncableTableId('task-list')).toBe(true)
    expect(isSyncableTableId('plan_journal')).toBe(true)
    expect(isSyncableTableId('Tasks')).toBe(false)
    expect(isSyncableTableId('a'.repeat(65))).toBe(false)
  })

  it('limpa para o formato do servidor: ids válidos, larguras inteiras nos limites, nomes recortados, até 80 por mapa', () => {
    const many = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`c${i}`, true]))
    const clean = sanitizeTableLayout({
      columns: { ...many, 'com espaço': false },
      widths: { title: 300.6, tiny: 10, huge: 9000, bad: 'x' },
      rowActions: { delete: false, pin: 'sim' },
      labels: { status: '  Situação  ', empty: '  ', long: 'x'.repeat(70) },
      outro: { a: 1 },
    })
    expect(Object.keys(clean.columns ?? {})).toHaveLength(80)
    expect(clean.columns?.['com espaço']).toBeUndefined()
    expect(clean.widths).toEqual({ title: 301, tiny: 40, huge: 2000 })
    expect(clean.rowActions).toEqual({ delete: false })
    expect(clean.labels).toEqual({ status: 'Situação', long: 'x'.repeat(60) })
    expect(clean).not.toHaveProperty('outro')
    // parte ausente continua ausente; mapa vazio vale
    expect(sanitizeTableLayout({ labels: {} })).toEqual({ labels: {} })
    expect(sanitizeTableLayout(null)).toEqual({})
  })

  it('escolha da pessoa = algo diferente do padrão da tabela (ausente = à vista / ligada)', () => {
    expect(hasOwnChoice('columns', { tags: false }, { tags: false })).toBe(false)
    expect(hasOwnChoice('columns', { tags: true, name: true }, { tags: false })).toBe(true)
    expect(hasOwnChoice('columns', { name: false })).toBe(true)
    expect(hasOwnChoice('rowActions', { delete: false, view: true }, { delete: false })).toBe(false)
    expect(hasOwnChoice('widths', {})).toBe(false)
    expect(hasOwnChoice('widths', { title: 200 })).toBe(true)
    expect(hasOwnChoice('labels', { status: 'Fase' })).toBe(true)
    expect(hasOwnChoice('labels', undefined)).toBe(false)
  })
})
