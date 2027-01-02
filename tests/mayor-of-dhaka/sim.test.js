import { describe, expect, it, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

function loadMayorSandbox() {
  const dir = path.resolve('public/mayor-of-dhaka')
  const configSrc = fs.readFileSync(path.join(dir, 'config.js'), 'utf8')
  const simSrc = fs.readFileSync(path.join(dir, 'sim.js'), 'utf8')

  const context = {
    Math,
    Date,
    Number,
    String,
    Array,
    Set,
    Object,
    JSON,
    console,
    Renderer: { w: 1280, h: 720 },
  }
  vm.createContext(context)
  vm.runInContext(configSrc, context, { filename: 'config.js' })
  vm.runInContext(simSrc, context, { filename: 'sim.js' })
  return vm.runInContext(
    '({ Config, TILE, ROAD_TYPES, ZONE_TYPES, WARDS, SOUTH_WARDS, CITIES, TOOLS, UPKEEP, State, Iso, MapGen, TrafficSim, Sim, Builder })',
    context,
  )
}

function findGrassTile(m, skipTownHall = true) {
  for (let y = 2; y < m.Config.GRID_SIZE - 2; y++) {
    for (let x = 2; x < m.Config.GRID_SIZE - 2; x++) {
      const t = m.State.grid[y][x]
      if (t.type === m.TILE.GRASS && (!skipTownHall || (x !== 12 && y !== 10))) {
        return t
      }
    }
  }
  throw new Error('No open grass tile found')
}

describe('Mayor of Dhaka simulation engine', () => {
  let m

  beforeEach(() => {
    m = loadMayorSandbox()
    m.MapGen.createFresh('dhaka-north')
    m.Sim.recalculateAll()
  })

  it('generates valid Dhaka North and Dhaka South 24x24 grids with Town Hall and water', () => {
    expect(m.State.grid.length).toBe(24)
    expect(m.State.grid[0].length).toBe(24)
    expect(m.State.grid[10][12].type).toBe(m.TILE.TOWNHALL)
    expect(m.Iso.activeWards().map((w) => w.name)).toContain('Gulshan')

    m.MapGen.createFresh('dhaka-south')
    expect(m.State.cityId).toBe('dhaka-south')
    expect(m.State.cityName).toBe('Dhaka South')
    expect(m.State.grid[9][12].type).toBe(m.TILE.TOWNHALL)
    expect(m.Iso.activeWards().map((w) => w.name)).toContain('Old Dhaka')

    let waterCount = 0
    let bridgeCount = 0
    for (const row of m.State.grid) {
      for (const cell of row) {
        if (cell.type === m.TILE.WATER) waterCount++
        if (cell.type === m.TILE.BRIDGE) bridgeCount++
      }
    }
    expect(waterCount).toBeGreaterThan(30)
    expect(bridgeCount).toBeGreaterThanOrEqual(2)
  })

  it('deducts cost when placing zones/roads, blocks insufficient funds, and refunds bulldoze', () => {
    const startCash = m.State.treasury
    const plot = findGrassTile(m)
    m.State.activeCat = 'zones'
    m.State.activeTool = m.TOOLS.zones.find((t) => t.id === 'res')

    expect(m.Builder.canPlace(plot.x, plot.y).ok).toBe(true)
    expect(m.Builder.apply(plot.x, plot.y)).toBe(true)
    expect(plot.type).toBe(m.TILE.RES)
    expect(m.State.treasury).toBe(startCash - 400)

    // Cannot place another zone on occupied plot
    expect(m.Builder.canPlace(plot.x, plot.y).ok).toBe(false)

    // Blocks placement with insufficient treasury
    const plot2 = findGrassTile(m)
    m.State.treasury = 50
    expect(m.Builder.apply(plot2.x, plot2.y)).toBe(false)
    expect(plot2.type).toBe(m.TILE.GRASS)

    // Bulldozing refunds 150
    m.State.activeCat = 'clear'
    expect(m.Builder.apply(plot.x, plot.y)).toBe(true)
    expect(plot.type).toBe(m.TILE.GRASS)
    expect(m.State.treasury).toBe(200)
  })

  it('triggers load-shedding when power use exceeds capacity and clears after adding DESCO substation', () => {
    const plots = []
    for (let y = 1; y < 22 && plots.length < 10; y++) {
      for (let x = 1; x < 22 && plots.length < 10; x++) {
        if (m.State.grid[y][x].type === m.TILE.GRASS) plots.push(m.State.grid[y][x])
      }
    }
    plots.forEach((t) => {
      t.type = m.TILE.IND
      t.level = 2 // 16 MW each * 10 = 160 MW > base 40 MW
    })
    m.Sim.recalculateAll()
    expect(m.State.loadShedding).toBe(true)

    const pwrPlot = findGrassTile(m)
    pwrPlot.type = m.TILE.POWER // +120 MW
    const pwrPlot2 = findGrassTile(m)
    pwrPlot2.type = m.TILE.POWER // +120 MW (safely covers starter + 10 Lv2 IND)
    m.Sim.recalculateAll()
    expect(m.State.powerCap).toBeGreaterThanOrEqual(m.State.powerUse)
    expect(m.State.loadShedding).toBe(false)
  })

  it('floods undrained tiles during monsoon and keeps tiles inside Drain Pump radius dry', () => {
    m.State.month = 8 // Monsoon
    const home = m.State.grid[6][6]
    home.type = m.TILE.RES
    home.level = 1
    m.Sim.recalculateAll()
    expect(home.flooded).toBe(true)
    expect(m.State.floodedCount).toBeGreaterThan(0)

    const pump = m.State.grid[6][7]
    pump.type = m.TILE.DRAIN_PUMP
    m.Sim.recalculateAll()
    expect(home.drained).toBe(true)
    expect(home.flooded).toBe(false)
  })

  it('computes ward mood, vote bounds, and handles 2-station MRT activation seam', () => {
    m.State.grid[5][5].type = m.TILE.MRT_STATION
    m.State.grid[5][6].type = m.TILE.MRT_TRACK
    m.State.grid[5][7].type = m.TILE.MRT_STATION
    m.TrafficSim.rebuildMrtPath()
    expect(m.State.mrtActive).toBe(true)
    expect(m.TrafficSim.mrtPath.length).toBeGreaterThanOrEqual(2)

    m.Sim.recalculateAll()
    for (const w of m.State.wardStats) {
      expect(w.mood).toBeGreaterThanOrEqual(10)
      expect(w.mood).toBeLessThanOrEqual(100)
      expect(w.vote).toBeGreaterThanOrEqual(12)
      expect(w.vote).toBeLessThanOrEqual(96)
    }
  })

  it('ships valid hero WebP asset, share-card.js, 10 diorama sprites, and removes portrait-guard lock', () => {
    const dir = path.resolve('public/mayor-of-dhaka')
    const heroPath = path.join(dir, 'images', 'hero-dhaka.webp')
    expect(fs.existsSync(heroPath)).toBe(true)
    expect(fs.statSync(heroPath).size).toBeLessThan(250 * 1024)
    expect(fs.existsSync(path.join(dir, 'share-card.js'))).toBe(true)
    expect(fs.existsSync(path.join(dir, 'sprites.js'))).toBe(true)
    const spriteNames = [
      'townhall.webp',
      'townhall_rickshaw.webp',
      'mosque.webp',
      'bazaar.webp',
      'hospital.webp',
      'school.webp',
      'res_lv3.webp',
      'com_lv3.webp',
      'ind_lv2.webp',
      'mrt_station.webp',
    ]
    for (const file of spriteNames) {
      const spPath = path.join(dir, 'images', 'sprites', file)
      expect(fs.existsSync(spPath)).toBe(true)
      expect(fs.statSync(spPath).size).toBeLessThan(90 * 1024)
    }
    const css = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8')
    expect(css).toContain('#portrait-guard { display: none !important; }')
    expect(css).toContain('@media (orientation: portrait)')
  })
})
