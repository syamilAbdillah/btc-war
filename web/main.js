import { createFeed, WINDOW } from './feed.js'
import { createRenderer } from './render.js'
import { createSound } from './sound.js'
import { createPacer } from './pace.js'

const UNITS = 1200, PARTS = 384, CELLS = 1122 + UNITS
// Indexes into the shared parameters; battle.blood owns the layout.
const G = { time: 0, front: 1, frontV: 2, wantBuy: 3, wantSell: 4, rageBuy: 5, rageSell: 6, whaleBuy: 7, whaleSell: 8, aliveBuy: 9, aliveSell: 10, hits: 11 }
const TYPICAL_ARMY = 520, MAX_ARMY = 880

const $ = id => document.getElementById(id)
const number = (n, digits) => n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const dollars = n => '$' + number(n, n < 100 ? 1 : 0)
const calm = matchMedia('(prefers-reduced-motion: reduce)')

function loadBattle() {
  const bytes = Uint8Array.from(atob(document.getElementById('battle').textContent.trim()), c => c.charCodeAt(0))
  const e = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports
  e.__wasm_call_ctors?.()
  const alloc = n => {
    const p = e.blood_alloc(n * 4, 16) >>> 0
    if (!p) throw Error('wasm: out of memory')
    new Uint32Array(e.memory.buffer, p, n).fill(0)
    return p
  }
  const u = alloc(UNITS * 16), p = alloc(PARTS * 8), c = alloc(CELLS), g = alloc(16)
  return {
    // Views are rebuilt on use: memory growth would detach a kept one.
    get units() { return new Float32Array(e.memory.buffer, u, UNITS * 16) },
    get parts() { return new Float32Array(e.memory.buffer, p, PARTS * 8) },
    get g() { return new Float32Array(e.memory.buffer, g, 16) },
    step: dt => e.battle_step(u, UNITS * 16, p, PARTS * 8, c, CELLS, g, 16, dt),
  }
}

async function start() {
  await Promise.race([document.fonts.load('40px Anton'), new Promise(r => setTimeout(r, 2500))]).catch(() => {})
  const battle = loadBattle(), sound = createSound(), canvas = $('scene')
  let renderer = createRenderer(canvas, UNITS, PARTS)
  if (!renderer) throw Error('Browser ini belum mendukung WebGL2.')
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer = null })
  canvas.addEventListener('webglcontextrestored', () => { renderer = createRenderer(canvas, UNITS, PARTS) })

  // Price to street position, fixed once the first history arrives.
  let origin = 0, usdPerUnit = 1, tickUsd = 10, placed = false
  let front = 0, frontV = 0, cameraX = 0, shake = 0, warming = 0
  let buyHeat = 0, sellHeat = 0, whaleSize = 1, wasReady = false
  const xOf = price => (price - origin) / usdPerUnit

  const feed = createFeed({
    onStatus(s) {
      $('status').dataset.state = s
      $('status').textContent = s === 'live' ? 'Live' : 'Putus, nyambung ulang…'
    },
    onTrade(side, amount, price) {
      if (side === 'buy') buyHeat += amount; else sellHeat += amount
      if (amount < whaleSize || document.hidden) return
      const g = battle.g, slot = side === 'buy' ? G.whaleBuy : G.whaleSell
      g[slot] = Math.min(3, g[slot] + 1)
      if (!calm.matches) shake = 0.16
      sound.whale()
      whaleNote(side, amount, price)
    },
  })

  function place() {
    origin = feed.price
    // About one screen of street for the last five minutes of movement.
    usdPerUnit = Math.min(20, Math.max(1, feed.range() / 22))
    tickUsd = [5, 10, 20, 25, 50, 100, 200, 250].find(t => t / usdPerUnit >= 8) || 250
    placed = true
  }

  function whaleNote(side, amount, price) {
    const li = document.createElement('li')
    li.className = side
    li.innerHTML = `<b>Whale ${side.toUpperCase()}</b> ${number(amount, 2)} BTC <span>${dollars(amount * price)}</span>`
    $('whales').prepend(li)
    while ($('whales').children.length > 3) $('whales').lastChild.remove()
    setTimeout(() => li.remove(), 7000)
  }

  function headcount() {
    const { buy, sell } = feed.volume(WINDOW), total = buy + sell
    whaleSize = Math.min(5, Math.max(0.25, feed.minuteAverage * 0.06))
    if (!total) return { buy, sell, perHead: 0, busy: 0, nBuy: 0, nSell: 0 }
    // Both sides share one scale, so the ratio on screen is the real ratio.
    const busy = total / (feed.minuteAverage || total)
    const army = TYPICAL_ARMY * Math.min(MAX_ARMY / TYPICAL_ARMY, Math.max(0.3, Math.sqrt(busy)))
    return { buy, sell, busy, perHead: total / army, nBuy: army * buy / total, nSell: army * sell / total }
  }

  function story(n) {
    const d = feed.price - feed.priceAgo(20), big = usdPerUnit * 2.5
    if (Math.abs(d) >= big) {
      const [win, lose] = d > 0 ? ['BUY', 'SELL'] : ['SELL', 'BUY']
      const outnumbered = d > 0 ? n.sell > n.buy * 1.25 : n.buy > n.sell * 1.25
      return outnumbered ? `Pasukan ${lose} lebih rame, tapi tetap kepukul mundur ${dollars(Math.abs(d))}` : `${lose} dipukul mundur ${dollars(Math.abs(d))}, ${win} maju terus`
    }
    if (n.busy > 1.4) return 'Rame banget, tapi belum ada yang mau mundur'
    if (n.busy < 0.45) return 'Lagi sepi, sebagian pada ngopi dulu'
    if (n.buy > n.sell * 1.8) return 'BUY menang jumlah, SELL masih nahan'
    if (n.sell > n.buy * 1.8) return 'SELL menang jumlah, BUY masih nahan'
    return 'Imbang, saling dorong di tengah'
  }

  function hud() {
    if (!feed.ready) return
    const n = headcount(), g = battle.g
    g[G.wantBuy] = n.nBuy; g[G.wantSell] = n.nSell
    const d = feed.price - feed.priceAgo(300)
    $('price').textContent = '$' + number(feed.price, 2)
    $('change').textContent = `${d < 0 ? '▼' : '▲'} ${dollars(Math.abs(d))} dalam 5 menit`
    $('change').className = d < 0 ? 'sell' : 'buy'
    $('buy-volume').textContent = number(n.buy, 2)
    $('sell-volume').textContent = number(n.sell, 2)
    $('buy-army').textContent = number(g[G.aliveBuy], 0)
    $('sell-army').textContent = number(g[G.aliveSell], 0)
    $('scale').textContent = n.perHead ? `1 orang ≈ ${n.perHead.toLocaleString('id-ID', { maximumSignificantDigits: 2 })} BTC` : ''
    $('story').textContent = story(n)
    document.title = `$${number(feed.price, 0)} · Tawuran BTC`
  }
  setInterval(hud, 250)

  let yaw = 0, yawTo = 0, zoom = 1, drag = null
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, yawTo]; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', e => { if (drag) yawTo = Math.max(-0.6, Math.min(0.6, drag[1] - (e.clientX - drag[0]) * 0.003)) })
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null })
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.55, Math.min(1.35, zoom * Math.exp(e.deltaY * 0.0008))) }, { passive: false })
  $('sound').onclick = () => {
    const on = sound.toggle()
    $('sound').textContent = on ? 'Matikan suara' : 'Nyalakan suara'
  }

  const due = createPacer(), nobody = new Float32Array(UNITS * 16)
  let before = performance.now(), quality = 1, pace = 1 / 60, wait = 20, patience = 20
  function frame(now) {
    requestAnimationFrame(frame)
    if (!due(now)) return
    const real = (now - before) / 1000, dt = Math.min(0.05, real)
    before = now
    const g = battle.g

    if (feed.ready) {
      if (!placed) place()
      const target = xOf(feed.price)
      // After a long gap the street moves, not the fighters.
      if (Math.abs(target - front) > 45) {
        const jump = target - front, units = battle.units
        for (let i = 0; i < units.length; i += 16) units[i] += jump
        front += jump; cameraX += jump
      }
      const step = (target - front) * (1 - Math.exp(-dt / 0.9))
      front += step
      frontV += (step / Math.max(dt, 0.001) - frontV) * Math.min(1, dt * 5)
      if (!wasReady) {
        // Arrive mid-brawl instead of on an empty street.
        wasReady = true
        hud()
        warming = 280
      }
    }
    // Heat is recent taker volume; it sets how hard each side swings.
    const cool = Math.exp(-dt / 2)
    buyHeat *= cool; sellHeat *= cool
    const normal = Math.max(0.01, feed.minuteAverage / 60)
    g[G.front] = front
    g[G.frontV] = Math.max(-6, Math.min(6, frontV))
    g[G.rageBuy] = 1 - Math.exp(-buyHeat / normal * 0.35)
    g[G.rageSell] = 1 - Math.exp(-sellHeat / normal * 0.35)
    if (warming) {
      // Fast-forward a few milliseconds at a time, so the page never freezes.
      const until = performance.now() + 6
      while (warming && performance.now() < until) { battle.step(0.05); warming-- }
    } else battle.step(dt)

    cameraX += (front - cameraX) * (1 - Math.exp(-dt / 2.6))
    yaw += (yawTo - yaw) * Math.min(1, dt * 8)
    shake *= Math.exp(-dt * 4)
    sound.frame((g[G.aliveBuy] + g[G.aliveSell]) / MAX_ARMY * (0.4 + 0.6 * Math.max(g[G.rageBuy], g[G.rageSell])), g[G.hits])

    // Trade resolution for frame rate, and try to win it back once things calm
    // down. A failed attempt doubles the wait, so it never flip-flops.
    if (real < 0.25) {
      // Capped, so one hitch cannot pass for a slow GPU.
      pace += (Math.min(real, 0.06) - pace) * 0.05
      wait -= real
      if (pace > 0.024 && quality > 0.5 && wait < patience - 2) {
        quality = Math.max(0.5, quality - 0.15); patience = Math.min(320, patience * 2); wait = patience; pace = 1 / 60
        renderer?.setQuality(quality)
      } else if (wait <= 0 && quality < 1 && pace < 0.018) {
        quality = Math.min(1, quality + 0.15); wait = patience
        renderer?.setQuality(quality)
      }
    }

    const first = Math.ceil(origin / tickUsd) * tickUsd
    renderer?.draw({
      units: warming ? nobody : battle.units, parts: battle.parts, front, time: now / 1000, simTime: g[G.time], shake, yaw, zoom, cameraX,
      hasPrice: placed, ago: placed ? xOf(feed.priceAgo(300)) : 0,
      tick: { gap: tickUsd / usdPerUnit, x0: xOf(first), text: k => '$' + number(first + k * tickUsd, 0) },
    })
  }
  requestAnimationFrame(frame)
}

start().catch(e => { $('status').dataset.state = 'error'; $('status').textContent = e.message })
