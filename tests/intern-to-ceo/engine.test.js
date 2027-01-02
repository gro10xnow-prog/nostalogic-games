import { describe, expect, it, beforeEach, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

function loadInternSandbox() {
  const dir = path.resolve('public/intern-to-ceo')
  const scenSrc = fs.readFileSync(path.join(dir, 'scenarios.js'), 'utf8')
  const engSrc = fs.readFileSync(path.join(dir, 'engine.js'), 'utf8')

  const store = {}
  const context = {
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    JSON,
    Promise,
    console,
    setTimeout: vi.fn(() => 1),
    clearTimeout: vi.fn(),
    setInterval: vi.fn(() => 2),
    clearInterval: vi.fn(),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => {
        store[k] = String(v)
      },
    },
  }
  context.window = context
  vm.createContext(context)
  vm.runInContext(scenSrc, context, { filename: 'scenarios.js' })
  vm.runInContext(engSrc, context, { filename: 'engine.js' })
  return context
}

describe('CORPORATE: Intern to CEO engine & assets', () => {
  let ctx

  beforeEach(() => {
    ctx = loadInternSandbox()
  })

  it('ships valid 14 scenarios, 9 career ranks, optimized hero.webp, and removes duplicate raw asset', () => {
    expect(ctx.INTERN_DATA.RANKS).toHaveLength(9)
    expect(ctx.INTERN_DATA.RANKS[0]).toBe('Intern')
    expect(ctx.INTERN_DATA.RANKS[8]).toBe('CEO')
    expect(ctx.INTERN_DATA.SCENARIOS).toHaveLength(14)

    const dir = path.resolve('public/intern-to-ceo')
    const hero = path.join(dir, 'assets', 'hero.webp')
    expect(fs.existsSync(hero)).toBe(true)
    expect(fs.statSync(hero).size).toBeLessThan(180 * 1024)

    const dup = path.join(
      dir,
      'assets',
      'media-generation-hero-intern-dhaka-office-0-bb6d1ff8-dc3c-4a0f-8d17-36ef9547ec4f.webp',
    )
    expect(fs.existsSync(dup)).toBe(false)
    expect(fs.existsSync(path.join(dir, 'share-card.js'))).toBe(true)

    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
    expect(html).not.toContain('position:fixed;top:10px;right:12px')
    expect(html).toContain('window.CorporateEngine.reset()')
  })

  it('clamps all 4 stats between 0 and 100 and computes effective rank bonus', () => {
    const eng = ctx.CorporateEngine
    eng.applyDelta(999, -999, 50, -200)
    expect(eng.state.kaj).toBe(100)
    expect(eng.state.tel).toBe(0)
    expect(eng.state.pop).toBe(65)
    expect(eng.state.pat).toBe(0)

    // With 0 dhoirjo, no bonus rank
    expect(eng.computeEffectiveRank(2, ctx.INTERN_DATA.RANK_AFTER)).toBe(1)

    // Healthy dhoirjo + strong combined stats grants +1 bonus rank
    eng.state.pat = 60
    expect(eng.computeEffectiveRank(2, ctx.INTERN_DATA.RANK_AFTER)).toBe(2)
  })

  it('runs 30s shift station actions cleanly and keeps state reference intact on reset()', () => {
    const eng = ctx.CorporateEngine
    const originalRef = eng.state
    eng.startShift()
    eng.performStationAction('kaj')
    eng.performStationAction('cha')
    eng.performStationAction('tel')
    expect(eng.state.kaj).toBe(26) // 20 + 8 - 2
    expect(eng.state.tel).toBe(18) // 10 + 8

    eng.reset()
    expect(eng.state).toBe(originalRef)
    expect(eng.state.idx).toBe(0)
    expect(eng.state.kaj).toBe(20)
    expect(eng.state.tel).toBe(10)
    expect(eng.state.pat).toBe(70)
    expect(eng.state.streak).toBe(0)
  })
})
