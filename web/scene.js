// Static geometry: one fighter mesh and the street, all from boxes and tubes.
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
function normal(a, b, c) {
  const u = sub(b, a), v = sub(c, a)
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const l = Math.hypot(...n) || 1
  return n.map(x => x / l)
}

// ---- Fighter: position, normal, (bone, material, variant). Faces +x, 1.7 tall.
export function fighterMesh() {
  const out = []
  const tri = (a, b, c, tag) => { const n = normal(a, b, c); for (const p of [a, b, c]) out.push(...p, ...n, ...tag) }
  // Tapered tube along y. rx/rz per ring; rings run bottom to top.
  const tube = (x, z, rings, sides, tag) => {
    const at = (r, i) => {
      const a = (i + 0.5) / sides * Math.PI * 2
      return [x + (r[3] || 0) + Math.cos(a) * r[1], r[0], z + Math.sin(a) * r[2]]
    }
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) {
      const a = at(rings[k], i), b = at(rings[k], i + 1), c = at(rings[k + 1], i + 1), d = at(rings[k + 1], i)
      tri(a, d, c, tag); tri(a, c, b, tag)
    }
    const cap = (r, up) => { for (let i = 0; i < sides; i++) {
      const m = [x + (r[3] || 0), r[0], z], p = at(r, i), q = at(r, i + 1)
      up ? tri(m, q, p, tag) : tri(m, p, q, tag)
    } }
    cap(rings[0], false); cap(rings.at(-1), true)
  }
  // Tube along +x from the right hand.
  const rod = (x0, x1, r0, r1, tag, y = 0.8, z = 0.27) => {
    const at = (x, r, i) => { const a = i / 6 * Math.PI * 2; return [x, y + Math.sin(a) * r, z + Math.cos(a) * r] }
    for (let i = 0; i < 6; i++) {
      const a = at(x0, r0, i), b = at(x0, r0, i + 1), c = at(x1, r1, i + 1), d = at(x1, r1, i)
      tri(a, c, b, tag); tri(a, d, c, tag); tri([x1, y, z], c, d, tag); tri([x0, y, z], a, b, tag)
    }
  }
  const SKIN = 0, SHIRT = 1, PANTS = 2, DARK = 3, WOOD = 4, CLOTH = 5, BAND = 6, SOLE = 7, HELMET = 8, STRAW = 9, METAL = 10
  tube(0, 0, [[0.78, 0.13, 0.17], [0.95, 0.13, 0.17], [1.28, 0.17, 0.25], [1.42, 0.09, 0.14]], 8, [0, SHIRT, 0])
  tube(0, 0, [[1.4, 0.055, 0.055], [1.5, 0.055, 0.055]], 6, [1, SKIN, 0])
  tube(0, 0, [[1.46, 0.07, 0.07], [1.54, 0.12, 0.11], [1.65, 0.135, 0.12], [1.72, 0.11, 0.1]], 8, [1, SKIN, 0])
  tube(-0.01, 0, [[1.64, 0.145, 0.13], [1.73, 0.135, 0.12], [1.78, 0.06, 0.06]], 8, [1, DARK, 0])
  tube(0, 0, [[1.61, 0.147, 0.133], [1.66, 0.15, 0.136]], 8, [1, BAND, 0])
  for (const s of [0, 1]) {
    const z = s ? 0.1 : -0.1, az = s ? 0.27 : -0.27
    tube(0, z, [[0.43, 0.07, 0.07], [0.86, 0.1, 0.09]], 6, [2 + s, PANTS, 0])
    tube(0, z, [[0.06, 0.045, 0.045], [0.32, 0.065, 0.06], [0.45, 0.06, 0.06]], 6, [4 + s, SKIN, 0])
    tube(0.05, z, [[0, 0.13, 0.055], [0.06, 0.11, 0.05]], 6, [4 + s, SOLE, 0])
    tube(0, az, [[1.05, 0.05, 0.05], [1.2, 0.07, 0.07], [1.39, 0.06, 0.06]], 6, [6 + s, SHIRT, 0])
    tube(0, az, [[0.78, 0.05, 0.045], [0.88, 0.035, 0.035], [1.07, 0.045, 0.045]], 6, [8 + s, SKIN, 0])
  }
  // Headgear 1-3, weapons 4-7, sarung 8. The shader folds away the ones not worn.
  tube(-0.01, 0, [[1.52, 0.18, 0.16], [1.68, 0.2, 0.18], [1.8, 0.15, 0.13], [1.85, 0.06, 0.05]], 8, [1, HELMET, 1])
  tube(0, 0, [[1.68, 0.38, 0.38], [1.7, 0.36, 0.36], [1.92, 0.02, 0.02]], 10, [1, STRAW, 2])
  tube(0.02, 0, [[1.68, 0.16, 0.145], [1.78, 0.14, 0.125]], 8, [1, BAND, 3])
  tube(0.19, 0, [[1.67, 0.11, 0.09], [1.69, 0.1, 0.08]], 6, [1, BAND, 3])
  rod(-0.45, 1.5, 0.035, 0.028, [9, WOOD, 4])
  rod(0, 0.55, 0.03, 0.04, [9, CLOTH, 5]); rod(0.55, 0.95, 0.05, 0.11, [9, CLOTH, 5])
  rod(-0.2, 0.85, 0.02, 0.02, [9, WOOD, 6]); rod(0.85, 1.25, 0.04, 0.15, [9, STRAW, 6])
  rod(0, 0.4, 0.02, 0.02, [9, DARK, 7])
  tube(0.58, 0.27, [[0.77, 0.19, 0.19], [0.83, 0.21, 0.21]], 10, [9, METAL, 7])
  tube(0, 0, [[0.34, 0.24, 0.23], [0.7, 0.19, 0.2], [0.98, 0.145, 0.18]], 10, [0, CLOTH, 8])
  return new Float32Array(out)
}

// ---- Text and sprites
export const FONT = 'Anton, Impact, "Arial Narrow", sans-serif'
export const WORDS = ['BUK!', 'PLAK!', 'GEDEBUK!', 'WADAW!']
const SIGNS = [
  ['WARUNG HODL', '#f6c528', '#a3161a'], ['KOPI CUAN', '#5b2c1a', '#ffe7b8'],
  ['TAMBAL BAN', '#f4efe2', '#c21d1d'], ['PANGKAS RAMBUT', '#1f5fa8', '#ffffff'],
  ['PULSA & KOIN', '#d8262c', '#fff3c4'], ['BAKSO TO THE MOON', '#147a4a', '#fff7d6'],
]
const ROW = 128
export function drawAtlas() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')
  const rect = {}
  const cell = i => [i % 2 * 512, (i >> 1) * ROW]
  const text = (s, x, y, w, size) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `${size}px ${FONT}`
    g.fillText(s, x, y, w)
  }
  const put = (name, i, w = 512) => { const [x, y] = cell(i); rect[name] = [(x + 2) / 1024, (y + 2) / 1024, (x + w - 2) / 1024, (y + ROW - 2) / 1024] }
  SIGNS.forEach(([s, bg, fg], i) => {
    const [x, y] = cell(i)
    g.fillStyle = bg; g.fillRect(x, y, 512, ROW)
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, 494, ROW - 18)
    g.fillStyle = fg; text(s, x + 256, y + 68, 460, 84)
    put('sign' + i, i)
  })
  ;[['BUY', '#0f8f4c'], ['SELL', '#cf2020']].forEach(([s, bg], k) => {
    const [x, y] = cell(6 + k)
    g.fillStyle = bg; g.fillRect(x, y, 512, ROW)
    g.fillStyle = '#fff'; text(s, x + 256, y + 70, 400, 112)
    put(s, 6 + k)
  })
  WORDS.forEach((s, k) => {
    const [x, y] = cell(8 + k)
    g.font = `100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
    g.lineWidth = 18; g.strokeStyle = '#1b1210'; g.strokeText(s, x + 256, y + 68, 470)
    g.fillStyle = k % 2 ? '#ffffff' : '#ffd93b'; g.fillText(s, x + 256, y + 68, 470)
  })
  // Row 6: dust, stone, sandal, each 128 square (particle kinds 1, 2, 3).
  const y = 6 * ROW
  const d = g.createRadialGradient(64, y + 64, 4, 64, y + 64, 60)
  d.addColorStop(0, 'rgba(236,212,176,.75)'); d.addColorStop(1, 'rgba(236,212,176,0)')
  g.fillStyle = d; g.fillRect(0, y, 128, 128)
  g.fillStyle = '#6d675f'; g.beginPath()
  for (const [px, py] of [[30, 50], [60, 26], [98, 42], [104, 82], [70, 104], [32, 90]]) g.lineTo(128 + px, y + py)
  g.fill(); g.fillStyle = '#98918a'; g.beginPath()
  for (const [px, py] of [[38, 52], [62, 34], [92, 46], [64, 64]]) g.lineTo(128 + px, y + py)
  g.fill()
  g.fillStyle = '#f3efe4'; g.beginPath(); g.ellipse(256 + 64, y + 64, 26, 54, 0, 0, 7); g.fill()
  g.strokeStyle = '#1c62c4'; g.lineWidth = 11; g.lineCap = 'round'
  g.beginPath(); g.moveTo(256 + 44, y + 78); g.lineTo(256 + 64, y + 34); g.lineTo(256 + 84, y + 78); g.stroke()
  return { canvas: c, rect }
}

// ---- Street: position, normal, colour, uv (u < 0 means plain colour).
export const CELL = 9
export function streetMesh(rect) {
  const out = []
  const ranges = {}
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255)
  const vert = (p, n, c, uv = [-1, -1]) => out.push(...p, ...n, ...c, ...uv)
  const quad = (a, b, c, d, col, r) => {
    const n = normal(a, b, c)
    const uv = r && [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]]
    const p = [a, b, c, d]
    for (const i of [0, 1, 2, 0, 2, 3]) vert(p[i], n, col, uv ? uv[i] : undefined)
  }
  const box = (x, y, z, w, h, d, color) => {
    const c = Array.isArray(color) ? color : hex(color)
    const [a, b, e, f, g, k] = [x, x + w, y, y + h, z, z + d]
    quad([a, e, k], [b, e, k], [b, f, k], [a, f, k], c)
    quad([b, e, g], [a, e, g], [a, f, g], [b, f, g], c)
    quad([a, f, k], [b, f, k], [b, f, g], [a, f, g], c)
    quad([b, e, k], [b, e, g], [b, f, g], [b, f, k], c)
    quad([a, e, g], [a, e, k], [a, f, k], [a, f, g], c)
  }
  const tube = (x, y, z, r0, r1, h, color, sides = 8) => {
    const c = hex(color)
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 6.2832, b = (i + 1) / sides * 6.2832
      const p = (t, r, yy) => [x + Math.cos(t) * r, yy, z + Math.sin(t) * r]
      quad(p(b, r0, y), p(a, r0, y), p(a, r1, y + h), p(b, r1, y + h), c)
      quad([x, y + h, z], p(b, r1, y + h), p(a, r1, y + h), [x, y + h, z], c)
    }
  }
  const wheel = (x, y, z, r) => {
    const c = hex('#1b1a1c')
    for (const s of [-0.06, 0.06]) for (let i = 0; i < 10; i++) {
      const a = i / 10 * 6.2832, b = (i + 1) / 10 * 6.2832
      quad([x, y, z + s], [x + Math.cos(a) * r, y + Math.sin(a) * r, z + s], [x + Math.cos(b) * r, y + Math.sin(b) * r, z + s], [x, y, z + s], c)
      if (s < 0) quad([x + Math.cos(a) * r, y + Math.sin(a) * r, z - 0.06], [x + Math.cos(b) * r, y + Math.sin(b) * r, z - 0.06], [x + Math.cos(b) * r, y + Math.sin(b) * r, z + 0.06], [x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.06], c)
    }
  }
  const motor = (x, z, color) => {
    wheel(x, 0.32, z, 0.32); wheel(x + 1.3, 0.32, z, 0.32)
    box(x + 0.05, 0.42, z - 0.14, 0.8, 0.32, 0.28, color)
    box(x - 0.15, 0.74, z - 0.15, 0.85, 0.12, 0.3, '#221f22')
    box(x + 0.95, 0.4, z - 0.12, 0.2, 0.7, 0.24, color)
    box(x + 0.92, 1.08, z - 0.36, 0.08, 0.07, 0.72, '#2a282b')
    box(x + 1.1, 0.85, z - 0.09, 0.1, 0.16, 0.18, '#fff2c0')
  }
  const range = (name, build) => { const from = out.length / 11; build(); ranges[name] = [from, out.length / 11 - from] }

  const walls = ['#e9d3a4', '#8fc3b5', '#e8a48c', '#c9d6e4', '#f0e6d2', '#d7b4c8']
  const FRONT = -8.6
  for (let k = 0; k < 6; k++) range('house' + k, () => {
    const h = k % 3 === 2 ? 6.4 : 3.9, wall = walls[k], z = FRONT
    box(0.25, 0, z - 6, 8.5, h, 6, wall)
    box(0.25, 0, z, 8.5, 0.55, 0.06, '#7b6a5d')
    // Gable roof with the ridge along the street.
    const tile = hex(k % 2 ? '#a5492c' : '#8f3d2a'), e = h - 0.1, t = h + 1.9
    quad([-0.1, e, z + 0.8], [9.1, e, z + 0.8], [9.1, t, z - 3], [-0.1, t, z - 3], tile)
    quad([9.1, e, z - 6.6], [-0.1, e, z - 6.6], [-0.1, t, z - 3], [9.1, t, z - 3], tile)
    for (const x of [0.25, 8.75]) quad([x, h, z], [x, h, z - 6], [x, t, z - 3], [x, t, z - 3], hex(wall))
    box(-0.1, e - 0.08, z + 0.7, 9.2, 0.14, 0.12, '#f2ead8')
    const window = (x, y) => {
      box(x - 0.1, y - 0.1, z, 1.7, 1.5, 0.08, '#f5efe0')
      box(x, y, z + 0.05, 0.7, 1.3, 0.07, '#33505c'); box(x + 0.8, y, z + 0.05, 0.7, 1.3, 0.07, k % 2 ? '#ffd98a' : '#33505c')
    }
    if (h > 5) {
      window(1.2, 4.3); window(5.9, 4.3)
      box(0.3, 3.45, z, 8.4, 0.16, 1.1, '#e4ddcc')
      for (let x = 0.4; x < 8.7; x += 0.55) box(x, 3.6, z + 1, 0.06, 0.7, 0.06, '#4c6b74')
      box(0.3, 4.28, z + 0.98, 8.4, 0.08, 0.1, '#4c6b74')
      // Laundry over the balcony rail.
      ;['#d94f4f', '#f3f0e6', '#3f77b8', '#e7b93d'].forEach((c, i) => box(1.1 + i * 1.6, 3.62, z + 1.1, 0.95, 0.72 + i % 2 * 0.2, 0.05, c))
    }
    // Shop half with a lit opening, awning and sign; house half with door and window.
    const s = k % 2 ? 0.7 : 4.3
    box(s, 0.55, z + 0.02, 3.8, 1.9, 0.06, '#ffcf7a')
    box(s, 0.55, z + 0.05, 3.8, 0.75, 0.5, '#8a5a34')
    for (let i = 0; i < 6; i++) box(s + 0.2 + i * 0.6, 1.3, z + 0.2, 0.3, 0.35 + hash(k * 7 + i) * 0.25, 0.22, ['#d33c30', '#f1c232', '#3b8f5a', '#e9e4d6', '#2f6fb0', '#e2762b'][i])
    for (let i = 0; i < 8; i++) {
      const a = s - 0.1 + i * 0.5
      quad([a, 2.35, z + 1.7], [a + 0.5, 2.35, z + 1.7], [a + 0.5, 2.85, z], [a, 2.85, z], hex(i % 2 ? '#f4efe2' : ['#c92f2a', '#22759b', '#2c8a4d'][k % 3]))
    }
    for (const x of [s, s + 3.8]) box(x, 0, z + 1.55, 0.07, 2.4, 0.07, '#6f6a66')
    if (h < 5) quad([s, 2.92, z + 0.9], [s + 3.8, 2.92, z + 0.9], [s + 3.8, 3.87, z + 0.8], [s, 3.87, z + 0.8], [1, 1, 1], rect['sign' + k])
    else quad([s, 2.5, z + 1.75], [s + 3.8, 2.5, z + 1.75], [s + 3.8, 3.45, z + 1.65], [s, 3.45, z + 1.65], [1, 1, 1], rect['sign' + k])
    const d = k % 2 ? 5.2 : 0.8
    box(d, 0, z, 1.1, 2.3, 0.1, ['#5f3b25', '#2d6a72', '#7a2f2a'][k % 3]); box(d + 0.85, 1.1, z + 0.1, 0.1, 0.1, 0.06, '#e8c55a')
    window(d + 1.55, 1)
    // Water tank, the landmark of every Indonesian roof.
    if (k % 2) { box(6.4, h + 0.4, z - 3.6, 1.4, 1.6, 1.4, '#77716b'); tube(7.1, h + 2, z - 2.9, 0.7, 0.62, 1.5, k === 3 ? '#2f7fc1' : '#e8772e', 12) }
    if (k % 3 === 1) { tube(1.2, 0, z + 1.1, 0.24, 0.3, 0.4, '#b4583a'); tube(1.2, 0.4, z + 1.1, 0.4, 0.05, 0.9, '#3f8a45', 6) }
    if (k % 3 === 0) motor(k ? 5.6 : 1.4, z + 1.5, k ? '#2461b8' : '#c3272b')
  })
  range('pole', () => {
    tube(0, 0, -7.3, 0.13, 0.1, 7.2, '#8b867d')
    box(-0.06, 6.5, -8, 0.12, 0.12, 1.5, '#5a5048')
    box(-0.03, 5.6, -7.3, 0.06, 0.08, 1.7, '#77736c'); box(-0.16, 5.5, -5.9, 0.32, 0.12, 0.55, '#fff0c2')
    for (const [z, y, sag] of [[-7.9, 6.6, 0.7], [-7.3, 6.55, 1], [-6.7, 6.6, 0.85], [-7.3, 5.9, 1.3]]) for (let i = 0; i < 12; i++) {
      const f = t => y - sag * 4 * t * (1 - t), a = i / 12, b = (i + 1) / 12
      const c = hex('#1d1b20'), x = a * 18, X = b * 18
      quad([x, f(a), z], [X, f(b), z], [X, f(b) + 0.05, z], [x, f(a) + 0.05, z], c)
    }
    // Bunting.
    for (let i = 0; i < 24; i++) {
      const t = i / 24, y = 6 - 1.1 * 4 * t * (1 - t), x = t * 18
      const c = hex(i % 2 ? '#f6f1e6' : '#d5252b')
      quad([x, y, -6.9], [x + 0.55, y, -6.9], [x + 0.27, y - 0.6, -6.9], [x + 0.27, y - 0.6, -6.9], c)
    }
  })
  range('tree', () => {
    tube(0, 0, -17, 0.28, 0.18, 9, '#6e5a45')
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.2832, dx = Math.cos(a), dz = Math.sin(a), c = hex(i % 2 ? '#47803f' : '#376b38')
      const p = (t, w, y) => [dx * t - dz * w, y, -17 + dz * t + dx * w]
      quad(p(0, -0.15, 9), p(0, 0.15, 9), p(2, 0.5, 9.7), p(2, -0.5, 9.7), c)
      quad(p(2, -0.5, 9.7), p(2, 0.5, 9.7), p(4, 0.05, 7.9), p(4, -0.05, 7.9), c)
    }
  })
  range('skyline', () => {
    for (let i = 0; i < 6; i++) {
      const w = 4 + hash(i) * 4, h = 10 + hash(i + 9) * 11, x = i * 9, c = hex(['#b08f8b', '#9c8790', '#b79c8c'][i % 3])
      box(x, 0, -46, w, h, 5, c)
      for (let y = 2; y < h - 1; y += 1.7) for (let q = 0.6; q < w - 0.8; q += 1.3) if (hash(i * 50 + y * 9 + q) > 0.35) box(x + q, y, -41, 0.7, 0.9, 0.05, hash(i + y * 3 + q * 7) > 0.6 ? '#ffd58a' : '#6b6471')
    }
  })
  range('near', () => {
    motor(1, 11, '#2b2f36'); motor(3.4, 11.4, '#c9452a')
    tube(7, 0, 11, 0.32, 0.36, 0.9, '#2d7a4e', 10)
  })
  return { data: new Float32Array(out), ranges, hash }
}
