import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

describe('GRID Racing v1.5 Gold checks', () => {
  it('ships valid share-card.js rank thresholds and keeps icon.webp intact', () => {
    const dir = path.resolve('public/grid-racing')
    expect(fs.existsSync(path.join(dir, 'icon.webp'))).toBe(true)
    expect(fs.existsSync(path.join(dir, 'images', 'hero-grid.webp'))).toBe(true)
    expect(fs.statSync(path.join(dir, 'images', 'hero-grid.webp')).size).toBeLessThan(240 * 1024)
    expect(fs.existsSync(path.join(dir, 'share-card.js'))).toBe(true)

    const src = fs.readFileSync(path.join(dir, 'share-card.js'), 'utf8')
    const ctx = { Math, Number, String, Array, isFinite }
    ctx.window = ctx
    vm.createContext(ctx)
    vm.runInContext(src, ctx, { filename: 'share-card.js' })

    expect(ctx.GridShareCard.rankFor(50000).g).toBe('S+')
    expect(ctx.GridShareCard.rankFor(58000).g).toBe('S')
    expect(ctx.GridShareCard.rankFor(70000).g).toBe('A')
    expect(ctx.GridShareCard.rankFor(88000).g).toBe('B')
  })

  it('wires boost pads, minimap, FOV kick, top speed tracking, and Share Lap Ticket in index.html', () => {
    const html = fs.readFileSync(path.resolve('public/grid-racing/index.html'), 'utf8')
    expect(html).toContain('BOOST_INDICES')
    expect(html).toContain('id="minimap"')
    expect(html).toContain('id="boostFlash"')
    expect(html).toContain('id="btnShareTicket"')
    expect(html).toContain('share-card.js')
    expect(html).toContain('id="finalSpeed"')
    expect(html).toContain('camera.updateProjectionMatrix()')
  })
})
