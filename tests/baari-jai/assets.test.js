import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

describe('Baari Jai & Main Hub card asset budgets', () => {
  it('keeps baari-jai hero.webp and hub card copy under 220 KB and wires bridge + share card', () => {
    const hero = path.resolve('public/baari-jai/hero.webp')
    const card = path.resolve('public/cards/baari-jai.webp')
    expect(fs.existsSync(hero)).toBe(true)
    expect(fs.existsSync(card)).toBe(true)
    expect(fs.statSync(hero).size).toBeLessThan(220 * 1024)
    expect(fs.statSync(card).size).toBeLessThan(220 * 1024)

    const html = fs.readFileSync(path.resolve('public/baari-jai/index.html'), 'utf8')
    expect(html).toContain('NostalogicBridge.claimReward')
    expect(html).toContain('downloadCardBtn')
    expect(html).toContain('class="back-link"')
  })

  it('keeps heavy Main Hub card images compressed under 260 KB each', () => {
    const cardsDir = path.resolve('public/cards')
    for (const file of [
      'gramer-bari.jpg',
      'mayor-of-dhaka.jpg',
      'jam-space.jpg',
      'super-league.jpg',
      'doura-baagh-ailo.jpg',
      'live-auction.jpg',
      'ryze-coming-soon.jpg',
    ]) {
      const p = path.join(cardsDir, file)
      expect(fs.existsSync(p)).toBe(true)
      expect(fs.statSync(p).size).toBeLessThan(260 * 1024)
    }
  })
})
