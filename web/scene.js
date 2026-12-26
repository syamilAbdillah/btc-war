// Static geometry: one fighter mesh and the street, all from boxes and tubes.
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
function normal(a, b, c) {
  const u = sub(b, a), v = sub(c, a)
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const l = Math.hypot(...n) || 1
  return n.map(x => x / l)
}

// ---- Fighter: faces +x, 1.8 tall, arms hanging. One indexed mesh holds two
// levels of detail plus every hat and weapon as its own index range.
// Vertex, 20 bytes: position 3 x f32, normal 3 x i8 + pad, bone u8, material u8, pad.
export const VERTEX = 20
export function fighterMesh() {
  const pos = [], tag = [], index = [], ranges = {}
  let detail = 1
  const add = (p, t) => { pos.push(p); tag.push(t); return pos.length - 1 }
  // Closed surface through elliptical rings [y, rx, rz, x, z], bottom to top.
  const loft = (rings, sides, t) => {
    if (detail < 1) {
      sides = Math.max(5, Math.round(sides * 0.6))
      if (rings.length > 4) rings = rings.filter((_, i) => i % 2 === 0 || i === rings.length - 1)
    }
    const rows = rings.map(([y, rx, rz, x = 0, z = 0]) => Array.from({ length: sides }, (_, i) => {
      const a = (i + 0.5) / sides * Math.PI * 2
      return add([x + Math.cos(a) * rx, y, z + Math.sin(a) * rz], t)
    }))
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, [p, q] = [rows[k], rows[k + 1]]
      index.push(p[i], q[i], q[j], p[i], q[j], p[j])
    }
    const cap = (ring, row, up) => {
      const m = add([ring[3] || 0, ring[0], ring[4] || 0], t)
      for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; up ? index.push(m, row[j], row[i]) : index.push(m, row[i], row[j]) }
    }
    cap(rings[0], rows[0], false); cap(rings.at(-1), rows.at(-1), true)
  }
  // A loft laid along +x out of the right fist: rings are [x, ry, rz].
  const rod = (rings, sides, t, y = 0.79, z = 0.255) => {
    const from = pos.length
    loft(rings, sides, t)
    for (let i = from; i < pos.length; i++) { const [a, b, c] = pos[i]; pos[i] = [b, y - a, z + c] }
  }
  const range = (name, build) => { const from = index.length; build(); ranges[name] = [from, index.length - from] }
  const SKIN = 0, SHIRT = 1, PANTS = 2, HAIR = 3, WOOD = 4, CLOTH = 5, BAND = 6, SOLE = 7, HELMET = 8, STRAW = 9, METAL = 10, SHORTS = 11

  const body = () => {
    loft([[0.8, 0.128, 0.178], [0.9, 0.12, 0.166], [1.02, 0.122, 0.166], [1.16, 0.136, 0.188, 0.006], [1.28, 0.132, 0.2, 0.004], [1.36, 0.112, 0.19, -0.004], [1.42, 0.08, 0.13, -0.008], [1.455, 0.06, 0.072, -0.004]], 12, [0, SHIRT])
    loft([[0.72, 0.09, 0.13], [0.8, 0.118, 0.165], [0.88, 0.112, 0.158]], 10, [0, PANTS])
    loft([[1.42, 0.056, 0.056, -0.006], [1.5, 0.052, 0.052, 0.004], [1.535, 0.07, 0.054, 0.02], [1.58, 0.089, 0.067, 0.016], [1.64, 0.098, 0.076, 0.006], [1.7, 0.097, 0.077], [1.76, 0.08, 0.064, -0.004], [1.79, 0.04, 0.034, -0.006]], 12, [1, SKIN])
    loft([[1.57, 0.06, 0.066, -0.046], [1.62, 0.082, 0.084, -0.028], [1.69, 0.103, 0.09, -0.014], [1.755, 0.098, 0.082, -0.006], [1.805, 0.06, 0.052, -0.008], [1.82, 0.02, 0.02, -0.01]], 10, [1, HAIR])
    if (detail === 1) loft([[1.605, 0.014, 0.015, 0.106], [1.63, 0.012, 0.012, 0.108], [1.665, 0.006, 0.008, 0.098]], 5, [1, SKIN])
    for (const s of [0, 1]) {
      const d = s ? 1 : -1, z = 0.088 * d
      loft([[0.09, 0.056, 0.06, -0.004, z], [0.28, 0.066, 0.063, -0.014, z], [0.41, 0.062, 0.06, -0.004, z], [0.44, 0.072, 0.066, 0, z], [0.52, 0.074, 0.068, 0.004, z], [0.66, 0.083, 0.076, 0.004, z], [0.8, 0.096, 0.086, 0, z], [0.88, 0.088, 0.078, 0, z * 0.9]], 8, [2 + s, SHORTS])
      loft([[0, 0.132, 0.046, 0.055, z], [0.035, 0.134, 0.05, 0.055, z], [0.075, 0.098, 0.046, 0.026, z], [0.125, 0.05, 0.046, -0.008, z]], 8, [2 + s, SOLE])
      loft([[1.105, 0.058, 0.055, 0, 0.243 * d], [1.2, 0.057, 0.053, 0, 0.236 * d], [1.31, 0.066, 0.056, 0, 0.222 * d], [1.385, 0.06, 0.054, 0, 0.198 * d], [1.42, 0.034, 0.036, 0, 0.176 * d]], 8, [4 + s, SHIRT])
      loft([[0.69, 0.024, 0.014, 0.012, 0.257 * d], [0.75, 0.04, 0.022, 0.008, 0.257 * d], [0.81, 0.034, 0.023, 0, 0.256 * d], [0.85, 0.027, 0.026, 0, 0.255 * d], [0.97, 0.04, 0.036, 0, 0.25 * d], [1.06, 0.04, 0.038, 0, 0.246 * d], [1.14, 0.044, 0.042, 0, 0.24 * d]], 7, [4 + s, SKIN])
    }
  }
  range('body0', body)
  detail = 0
  range('body1', body)
  detail = 1
  range('hat1', () => {
    loft([[1.55, 0.115, 0.105, -0.022], [1.62, 0.132, 0.118, -0.014], [1.72, 0.138, 0.122, -0.01], [1.81, 0.108, 0.096, -0.01], [1.86, 0.05, 0.045, -0.01]], 10, [1, HELMET])
    loft([[1.725, 0.05, 0.1, 0.1], [1.745, 0.048, 0.095, 0.096]], 8, [1, SOLE])
  })
  range('hat2', () => loft([[1.7, 0.31, 0.31], [1.715, 0.3, 0.3], [1.8, 0.15, 0.15], [1.87, 0.02, 0.02]], 14, [1, STRAW]))
  range('hat3', () => {
    loft([[1.7, 0.112, 0.098, -0.008], [1.77, 0.108, 0.093, -0.01], [1.825, 0.06, 0.052, -0.01]], 10, [1, BAND])
    loft([[1.7, 0.09, 0.075, 0.115], [1.712, 0.086, 0.072, 0.11]], 8, [1, BAND])
  })
  range('hat4', () => loft([[1.68, 0.112, 0.097, -0.008], [1.72, 0.112, 0.096, -0.008]], 10, [1, BAND]))
  range('arm4', () => rod([[-0.45, 0.028, 0.028], [0.5, 0.025, 0.025], [1.45, 0.021, 0.021]], 6, [6, WOOD]))
  range('arm5', () => rod([[-0.1, 0.03, 0.03], [0.5, 0.04, 0.04], [0.95, 0.045, 0.045]], 7, [6, CLOTH]))
  range('arm6', () => {
    rod([[-0.25, 0.014, 0.014], [0.85, 0.014, 0.014]], 5, [6, WOOD])
    rod([[0.83, 0.025, 0.03], [1.05, 0.045, 0.1], [1.22, 0.05, 0.13]], 7, [6, STRAW])
  })
  range('arm7', () => {
    rod([[-0.08, 0.016, 0.02], [0.4, 0.014, 0.018]], 5, [6, SOLE])
    loft([[0.765, 0.13, 0.13, 0.52, 0.255], [0.775, 0.155, 0.155, 0.52, 0.255], [0.81, 0.17, 0.17, 0.52, 0.255]], 14, [6, METAL])
  })
  range('sarung', () => loft([[0.3, 0.17, 0.19], [0.5, 0.165, 0.19], [0.7, 0.155, 0.19], [0.84, 0.14, 0.186], [0.93, 0.13, 0.174]], 12, [0, CLOTH]))

  const normals = pos.map(() => [0, 0, 0])
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [pos[index[i]], pos[index[i + 1]], pos[index[i + 2]]], u = sub(b, a), v = sub(c, a)
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const k of [0, 1, 2]) for (const q of [0, 1, 2]) normals[index[i + k]][q] += n[q]
  }
  const data = new DataView(new ArrayBuffer(pos.length * VERTEX))
  pos.forEach((p, i) => {
    const at = i * VERTEX, l = Math.hypot(...normals[i]) || 1
    for (const k of [0, 1, 2]) { data.setFloat32(at + k * 4, p[k], true); data.setInt8(at + 12 + k, Math.round(normals[i][k] / l * 127)) }
    data.setUint8(at + 16, tag[i][0]); data.setUint8(at + 17, tag[i][1])
  })
  return { data: data.buffer, index: new Uint16Array(index), ranges }
}

// ---- Text and sprites
export const FONT = 'Anton, Impact, "Arial Narrow", sans-serif'
const SIGNS = [
  ['WARUNG HODL', '#c9a02c', '#7a1a18'], ['KOPI CUAN', '#432719', '#e6d2ac'],
  ['TAMBAL BAN', '#d8d2c2', '#a02420'], ['PANGKAS RAMBUT', '#27507e', '#e8e8e2'],
  ['PULSA & KOIN', '#a82c2c', '#f0e4bc'], ['BAKSO TO THE MOON', '#1f5c40', '#ece4c8'],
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
  ;[['BUY', '#14693c'], ['SELL', '#a51d1d']].forEach(([s, bg], k) => {
    const [x, y] = cell(6 + k)
    g.fillStyle = bg; g.fillRect(x, y, 512, ROW)
    g.fillStyle = '#fff'; text(s, x + 256, y + 70, 400, 112)
    put(s, 6 + k)
  })
  // Rows 4-5: a leaf cluster and a palm frond, cut out by alpha.
  const leaf = (x, y, a, l, w, light) => {
    g.fillStyle = `hsl(${88 + light * 22} ${30 + light * 14}% ${15 + light * 21}%)`
    g.beginPath(); g.ellipse(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, l / 2, w, a, 0, 7); g.fill()
  }
  for (let i = 0; i < 230; i++) {
    const a = hash(i) * 6.283, r = Math.sqrt(hash(i + 300)) * 92
    leaf(128 + Math.cos(a) * r, 4 * ROW + 128 + Math.sin(a) * r, hash(i + 600) * 6.283, 16 + hash(i + 900) * 14, 4.5, i / 230 * 0.7 + hash(i + 50) * 0.3)
  }
  rect.leaves = [2 / 1024, (4 * ROW + 2) / 1024, 254 / 1024, (6 * ROW - 2) / 1024]
  for (let i = 0; i < 74; i++) for (const d of [-1, 1]) {
    const t = i / 74, l = 34 + 88 * Math.sin(Math.min(1, t * 1.5 + 0.12) * 2.2) * (1 - t * 0.55)
    leaf(270 + t * 440, 5 * ROW, d * (1.15 - t * 0.6), l, 2.6, hash(i * 2 + d) * 0.8)
  }
  g.strokeStyle = '#6f6a38'; g.lineWidth = 5; g.beginPath(); g.moveTo(262, 5 * ROW); g.lineTo(735, 5 * ROW); g.stroke()
  rect.frond = [260 / 1024, (4 * ROW + 2) / 1024, 764 / 1024, (6 * ROW - 2) / 1024]
  // Row 6: dust, stone, sandal, each 128 square (particle kinds 1, 2, 3).
  const y = 6 * ROW
  const d = g.createRadialGradient(64, y + 64, 4, 64, y + 64, 60)
  d.addColorStop(0, 'rgba(255,255,255,.6)'); d.addColorStop(1, 'rgba(255,255,255,0)')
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

// ---- Street: position, normal, colour, uv. A negative u names a material
// instead of an atlas position: u = -1 - material.
export const CELL = 9
export const MAT = { ASPHALT: 0, PLASTER: 1, ROOF: 2, PAVING: 3, SLAT: 4, FABRIC: 5, PLAIN: 6, GLOW: 7, GLASS: 8 }
export function streetMesh(rect) {
  const out = [], ranges = {}
  const { PLASTER, ROOF, SLAT, FABRIC, PLAIN, GLOW, GLASS } = MAT
  const hex = s => Array.isArray(s) ? s : [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255)
  // skin is a material number or an atlas rectangle.
  const quad = (a, b, c, d, color, skin = PLAIN) => {
    const n = normal(a, b, c), col = hex(color), p = [a, b, c, d]
    const uv = Array.isArray(skin) ? [[skin[0], skin[3]], [skin[2], skin[3]], [skin[2], skin[1]], [skin[0], skin[1]]] : null
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...p[i], ...n, ...col, ...(uv ? uv[i] : [-1 - skin, 0]))
  }
  // Faces nobody can see (backs, and bottoms at ground level) are left out.
  const box = (x, y, z, w, h, d, c, m = PLAIN) => {
    const [a, b, e, f, g, k] = [x, x + w, y, y + h, z, z + d]
    quad([a, e, k], [b, e, k], [b, f, k], [a, f, k], c, m)
    quad([a, f, k], [b, f, k], [b, f, g], [a, f, g], c, m)
    quad([b, e, k], [b, e, g], [b, f, g], [b, f, k], c, m)
    quad([a, e, g], [a, e, k], [a, f, k], [a, f, g], c, m)
    if (y > 0.5) quad([a, e, g], [b, e, g], [b, e, k], [a, e, k], c, m)
  }
  const tube = (x, y, z, r0, r1, h, c, sides = 8, m = PLAIN, lean = 0) => {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 6.2832, b = (i + 1) / sides * 6.2832
      const p = (t, r, yy, dx) => [x + dx + Math.cos(t) * r, yy, z + Math.sin(t) * r]
      quad(p(b, r0, y, 0), p(a, r0, y, 0), p(a, r1, y + h, lean), p(b, r1, y + h, lean), c, m)
      quad([x + lean, y + h, z], p(b, r1, y + h, lean), p(a, r1, y + h, lean), [x + lean, y + h, z], c, m)
    }
  }
  const wheel = (x, y, z, r) => {
    const ring = (r0, r1, z0, z1, c) => { for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.2832, b = (i + 1) / 16 * 6.2832, p = (t, q, zz) => [x + Math.cos(t) * q, y + Math.sin(t) * q, zz]
      quad(p(a, r0, z0), p(b, r0, z0), p(b, r1, z1), p(a, r1, z1), c)
    } }
    ring(r * 0.68, r, z + 0.05, z + 0.05, '#17171a'); ring(r, r, z - 0.05, z + 0.05, '#1c1c1f'); ring(r * 0.68, r, z - 0.05, z - 0.05, '#17171a')
    ring(0, r * 0.2, z + 0.04, z + 0.04, '#8d9094'); ring(r * 0.62, r * 0.68, z + 0.052, z + 0.052, '#9a9da1')
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, c = Math.cos(a), s = Math.sin(a), l = r * 0.66; quad([x - s * 0.012, y + c * 0.012, z + 0.03], [x + s * 0.012, y - c * 0.012, z + 0.03], [x + c * l + s * 0.012, y + s * l - c * 0.012, z + 0.03], [x + c * l - s * 0.012, y + s * l + c * 0.012, z + 0.03], '#85888c') }
  }
  // An underbone motorbike, the default vehicle of the gang.
  const motor = (x, z, c) => {
    wheel(x, 0.29, z, 0.29); wheel(x + 1.24, 0.29, z, 0.29)
    const slab = (pts, w, col) => {
      const [a, b, d, e] = pts.map(([u, v]) => [x + u, v]), f = (p, s) => [p[0], p[1], z + s * w]
      quad(f(a, 1), f(b, 1), f(d, 1), f(e, 1), col); quad(f(b, -1), f(a, -1), f(e, -1), f(d, -1), col)
      for (const [p, q] of [[a, b], [b, d], [d, e], [e, a]]) quad(f(p, -1), f(q, -1), f(q, 1), f(p, 1), col)
    }
    slab([[-0.12, 0.56], [0.62, 0.44], [0.66, 0.66], [-0.22, 0.76]], 0.11, c)
    slab([[-0.26, 0.76], [0.6, 0.67], [0.56, 0.75], [-0.24, 0.84]], 0.12, '#1b1a1c')
    slab([[0.6, 0.36], [0.72, 0.36], [1.12, 0.9], [0.96, 0.95]], 0.13, c)
    slab([[0.3, 0.24], [0.68, 0.24], [0.68, 0.46], [0.3, 0.46]], 0.1, '#55575a')
    slab([[1.2, 0.28], [1.27, 0.3], [1.08, 0.98], [1.01, 0.96]], 0.035, '#75787c')
    slab([[0.94, 0.86], [1.16, 0.84], [1.12, 1.04], [0.98, 1.06]], 0.1, c)
    box(x + 1.13, 0.86, z - 0.07, 0.05, 0.13, 0.14, '#d9dcda', GLASS)
    box(x + 0.98, 1.04, z - 0.33, 0.035, 0.035, 0.66, '#222224')
    slab([[-0.3, 0.27], [0.36, 0.23], [0.36, 0.3], [-0.3, 0.37]], 0.15, '#6d6f72')
  }
  const range = (name, build) => { const from = out.length / 11; build(); ranges[name] = [from, out.length / 11 - from] }
  // Crossed cards of leaves; shade darkens the underside of the crown.
  const leaves = (x, y, z, size, i, shade) => {
    const a = hash(i) * 3.14, t = hash(i + 40) * 0.9 - 0.45, c = Math.cos(a) * size, s = Math.sin(a) * size
    const u = [-Math.sin(a) * t * size, Math.cos(t) * size, Math.cos(a) * t * size]
    const p = (k, l) => [x + c * k + u[0] * l, y + u[1] * l, z + s * k + u[2] * l]
    const v = 0.7 + shade * 0.75
    quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [v, v, v * 0.92], rect.leaves)
  }
  const plant = (x, z, size, i) => {
    tube(x, 0, z, 0.15, 0.2, 0.32, ['#8a4a34', '#4b4d50', '#a39c8d'][i % 3], 8)
    for (let k = 0; k < 4; k++) leaves(x, 0.32 + size * 0.7, z, size, i * 9 + k, 0.4 + k * 0.1)
  }

  const walls = ['#c4b48f', '#8aa39a', '#b98f7a', '#a3adb4', '#cdc5b3', '#ab929a']
  const FRONT = -8.6
  for (let k = 0; k < 6; k++) range('house' + k, () => {
    const h = k % 3 === 2 ? 6.4 : 3.9, wall = walls[k], z = FRONT
    box(0.12, 0, z - 6, 8.76, h, 6, wall, PLASTER)
    box(0.12, 0, z, 8.76, 0.7, 0.03, ['#6b5648', '#4d5a57', '#5f4a42'][k % 3], PLASTER)
    // Gable roof with the ridge along the street.
    const tile = ['#7d4330', '#8c4c33', '#6a4034'][k % 3], e = h - 0.1, t = h + 1.9
    quad([-0.05, e, z + 0.8], [9.05, e, z + 0.8], [9.05, t, z - 3], [-0.05, t, z - 3], tile, ROOF)
    for (const x of [0.12, 8.88]) quad([x, h, z], [x, h, z - 6], [x, t, z - 3], [x, t, z - 3], wall, PLASTER)
    box(-0.05, t - 0.06, z - 3.12, 9.1, 0.14, 0.24, '#6b3a2b')
    quad([0, e - 0.05, z], [9, e - 0.05, z], [9, e - 0.05, z + 0.8], [0, e - 0.05, z + 0.8], '#8f8878')
    box(-0.05, e - 0.12, z + 0.78, 9.1, 0.16, 0.03, '#6f665a')
    tube(8.7, 0, z + 0.08, 0.045, 0.045, h - 0.2, '#8d8f8c', 6)
    const window = (x, y, lit) => {
      box(x - 0.08, y - 0.08, z, 1.66, 1.46, 0.07, '#d5cdbb')
      for (const q of [0, 0.8]) {
        box(x + q, y, z + 0.02, 0.7, 1.3, 0.055, lit ? '#d9a860' : '#1c2628', lit ? GLOW : GLASS)
        box(x + q + 0.335, y, z + 0.07, 0.03, 1.3, 0.02, '#4a3b30')
      }
      box(x - 0.14, y - 0.16, z, 1.78, 0.07, 0.17, '#a59d8d')
      // Trellis: every ground-floor window has one.
      if (y < 3) for (let i = 0; i < 7; i++) box(x + 0.05 + i * 0.235, y, z + 0.13, 0.018, 1.3, 0.018, '#2c2e30')
    }
    const ac = (x, y) => { box(x, y, z + 0.05, 0.8, 0.55, 0.3, '#c4c3ba'); box(x + 0.07, y + 0.06, z + 0.34, 0.46, 0.43, 0.02, '#3b3e40', SLAT); box(x + 0.05, y - 0.06, z, 0.7, 0.05, 0.4, '#4b4b4b') }
    if (h > 5) {
      window(1.2, 4.3, true); window(5.9, 4.3)
      box(0.2, 3.45, z, 8.6, 0.16, 1.1, '#aaa292', PLASTER)
      for (let x = 0.3; x < 8.7; x += 0.28) box(x, 3.6, z + 1.02, 0.025, 0.72, 0.025, '#2f3a3d')
      box(0.25, 4.3, z + 1, 8.5, 0.05, 0.06, '#2f3a3d')
      ;['#8c3b38', '#c9c5ba', '#3a5878', '#a8893c'].forEach((c, i) => box(1.1 + i * 1.6, 3.62, z + 1.08, 0.85, 0.72 + i % 2 * 0.15, 0.03, c, FABRIC))
      ac(4, 4.5)
    } else ac(k % 2 ? 7.6 : 3.2, 3.1)
    // Shop half: a dark room, a lamp, shelves, a counter, an awning.
    const s = k % 2 ? 0.7 : 4.3
    if (k === 3) box(s, 0.1, z + 0.01, 3.8, 2.3, 0.06, '#7d8a90', SLAT)
    else {
      box(s, 0.55, z + 0.01, 3.8, 1.85, 0.04, '#2a1e16')
      box(s + 0.3, 2.2, z + 0.06, 3.2, 0.05, 0.06, '#ffd9a0', GLOW)
      for (const y of [1.25, 1.7]) {
        box(s + 0.1, y, z + 0.05, 3.6, 0.04, 0.25, '#5b412c')
        for (let i = 0; i < 17; i++) { const v = hash(k * 71 + i + y * 13); if (v > 0.18) box(s + 0.18 + i * 0.205, y + 0.04, z + 0.08, 0.1 + v * 0.07, 0.14 + v * 0.17, 0.15, ['#8f2f28', '#b08c34', '#34694a', '#b9b4a6', '#315a80', '#a35c2c'][Math.floor(v * 97) % 6]) }
      }
      box(s, 0, z + 0.45, 3.8, 0.95, 0.5, '#5d3f2a'); box(s - 0.05, 0.95, z + 0.4, 3.9, 0.05, 0.6, '#76563a')
      for (let i = 0; i < 5; i++) tube(s + 0.4 + i * 0.66, 1, z + 0.72, 0.09, 0.08, 0.24, ['#b7bfb9', '#8d5a2c', '#9b322c'][i % 3], 8, i % 2 ? GLASS : PLAIN)
    }
    if (k % 3 === 1) quad([s - 0.2, 2.3, z + 1.75], [s + 4, 2.3, z + 1.75], [s + 4, 2.85, z], [s - 0.2, 2.85, z], '#8b8a84', SLAT)
    else for (let i = 0; i < 8; i++) {
      const a = s - 0.1 + i * 0.5, c = i % 2 ? '#bdb6a5' : ['#8b2f2b', '#2f5f78', '#356648'][k % 3]
      quad([a, 2.35, z + 1.7], [a + 0.5, 2.35, z + 1.7], [a + 0.5, 2.85, z], [a, 2.85, z], c, FABRIC)
      quad([a, 2.13, z + 1.72], [a + 0.5, 2.13, z + 1.72], [a + 0.5, 2.35, z + 1.7], [a, 2.35, z + 1.7], c, FABRIC)
    }
    for (const x of [s, s + 3.8]) box(x, 0, z + 1.6, 0.05, 2.35, 0.05, '#54524f')
    const [y0, z0] = h < 5 ? [2.92, z + 0.9] : [2.5, z + 1.82]
    quad([s, y0, z0], [s + 3.8, y0, z0], [s + 3.8, y0 + 0.92, z0 - 0.06], [s, y0 + 0.92, z0 - 0.06], [1, 1, 1], rect['sign' + k])
    const d = k % 2 ? 5.2 : 0.8
    box(d - 0.08, 0, z, 1.2, 2.32, 0.05, '#93897a'); box(d, 0, z + 0.02, 1.04, 2.22, 0.06, ['#4a2f20', '#2f4e52', '#553029'][k % 3]); box(d + 0.88, 1.05, z + 0.08, 0.04, 0.14, 0.05, '#a89a6a')
    window(d + 1.55, 1, k === 1)
    box(d - 0.2, 0, z, 1.45, 0.14, 0.5, '#8c857a', PLASTER)
    // Water tank, the landmark of every Indonesian roof.
    if (k % 2) { box(6.4, h + 0.4, z - 3.6, 1.4, 1.6, 1.4, '#6d6963', PLASTER); tube(7.1, h + 2, z - 2.9, 0.62, 0.62, 1.2, k === 3 ? '#2c5a80' : '#b0642f', 16, SLAT); tube(7.1, h + 3.2, z - 2.9, 0.62, 0.2, 0.18, k === 3 ? '#2c5a80' : '#b0642f', 16) }
    else { box(2.2, h + 1.6, z - 2.6, 0.04, 2.2, 0.04, '#7b7d7e'); for (let i = 0; i < 6; i++) box(1.9 + i * 0.03, h + 3 + i * 0.12, z - 2.6, 0.7 - i * 0.06, 0.02, 0.02, '#8b8d8e') }
    if (k % 3 === 1) { plant(k % 2 ? 6.6 : 1.9, z + 0.75, 0.36, k); plant(k % 2 ? 7.2 : 2.5, z + 0.7, 0.28, k + 1) }
    if (k % 3 === 0) motor(k ? 6.2 : 1.6, z + 1.05, k ? '#26456e' : '#7f2222')
    // Litter and broken brick on the road.
    for (let i = 0; i < 9; i++) {
      const v = hash(k * 31 + i), x = hash(k * 17 + i * 3) * 9, q = hash(k * 7 + i * 5) * 15 - 7.5, w = 0.07 + v * 0.13
      if (i % 3) box(x, 0, q, w, w * 0.45, w * 0.7, ['#8a4a36', '#77736c', '#96543f'][i % 3])
      else quad([x, 0.015, q + 0.16], [x + 0.2, 0.03, q + 0.13], [x + 0.23, 0.012, q], [x + 0.03, 0.02, q], '#b5b0a2')
    }
  })
  range('pole', () => {
    tube(0, 0, -7.3, 0.15, 0.1, 7.2, '#77736b', 10, PLASTER)
    box(-0.05, 6.5, -8, 0.1, 0.1, 1.5, '#4c4742')
    for (const z of [-7.9, -7.3, -6.7]) tube(0, 6.6, z, 0.04, 0.05, 0.14, '#5b3a30', 6)
    tube(0.3, 5.2, -7.3, 0.2, 0.2, 0.75, '#70757a', 10)
    box(-0.03, 5.6, -7.3, 0.06, 0.06, 1.7, '#5d5f61'); box(-0.12, 5.53, -5.95, 0.24, 0.1, 0.55, '#4d5053'); box(-0.09, 5.5, -5.9, 0.18, 0.03, 0.45, '#ffe2b0', GLOW)
    // Cables, including the usual tangle that belongs to nobody.
    for (const [z, y, sag] of [[-7.9, 6.7, 0.5], [-7.3, 6.7, 0.65], [-6.7, 6.7, 0.55], [-7.25, 5.95, 0.9], [-7.2, 5.85, 1.15], [-7.32, 5.8, 1]]) for (let i = 0; i < 14; i++) {
      const f = t => y - sag * 4 * t * (1 - t), a = i / 14, b = (i + 1) / 14
      quad([a * 18, f(a), z], [b * 18, f(b), z], [b * 18, f(b) + 0.03, z], [a * 18, f(a) + 0.03, z], '#161618')
    }
    // Bunting, faded since August.
    for (let i = 0; i < 30; i++) {
      const t = i / 30, y = 5.6 - 0.9 * 4 * t * (1 - t), x = t * 18, w = hash(i + 5) * 0.12 - 0.06
      quad([x, y, -6.9], [x + 0.36, y, -6.9], [x + 0.18 + w, y - 0.42, -6.9 + w], [x + 0.18 + w, y - 0.42, -6.9 + w], i % 2 ? '#c4bdae' : '#93302d', FABRIC)
    }
  })
  range('tree0', () => {
    // Coconut palm: a leaning trunk and drooping fronds.
    for (let i = 0; i < 5; i++) tube(i * i * 0.06, i * 1.9, -16.5, 0.24 - i * 0.02, 0.22 - i * 0.02, 1.9, '#6f6355', 8, PLASTER, (i * 2 + 1) * 0.06)
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, up = 0.9 - i / 17 * 1.7, dx = Math.cos(a), dz = Math.sin(a), [u0, v0, u1, v1] = rect.frond
      const at = t => [1.5 + dx * 3.6 * t, 9.4 + up * 2.2 * t - 2.4 * t * t, -16.5 + dz * 3.6 * t], v = 0.85 + hash(i) * 0.5
      for (let k = 0; k < 4; k++) {
        const p = at(k / 4), q = at((k + 1) / 4), w = 0.75, U = t => u0 + (u1 - u0) * t
        for (const d of [-1, 1]) {
          const m = (v0 + v1) / 2, edge = d < 0 ? v0 : v1, o = [-dz * w * d, -0.3, dx * w * d], add = c => [c[0] + o[0], c[1] + o[1], c[2] + o[2]]
          const n = normal(p, q, add(q)), up_ = n[1] < 0 ? n.map(e => -e) : n
          for (const [c, uv] of [[p, [U(k / 4), m]], [q, [U((k + 1) / 4), m]], [add(q), [U((k + 1) / 4), edge]], [p, [U(k / 4), m]], [add(q), [U((k + 1) / 4), edge]], [add(p), [U(k / 4), edge]]]) out.push(...c, ...up_, v, v, v, ...uv)
        }
      }
    }
  })
  range('tree1', () => {
    tube(0, 0, -16, 0.32, 0.2, 5.5, '#5c5044', 8, PLASTER, 0.3)
    for (let i = 0; i < 95; i++) {
      const y = 1 - 2 * (i + 0.5) / 95, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = 0.62 + hash(i + 7) * 0.4
      leaves(0.3 + Math.cos(a) * r * 3.1 * k, 7.6 + y * 2.3 * k, -16 + Math.sin(a) * r * 2.6 * k, 0.95, i, y * 0.5 + 0.5)
    }
  })
  range('skyline', () => {
    for (let i = 0; i < 6; i++) {
      const w = 5 + hash(i) * 4, h = 10 + hash(i + 9) * 11, x = i * 9
      box(x, 0, -46, w, h, 5, ['#8b8884', '#7f8489', '#948b80'][i % 3], PLASTER)
      for (let y = 2; y < h - 1; y += 1.7) for (let q = 0.5; q < w - 0.9; q += 1.25) box(x + q, y, -41, 0.85, 1, 0.05, hash(i + y * 3 + q * 7) > 0.85 ? '#c79a5c' : '#2c363c', hash(i + y * 3 + q * 7) > 0.85 ? GLOW : GLASS)
    }
  })
  range('near', () => {
    motor(1, 11, '#25282d'); motor(3.2, 11.3, '#6f2c20')
    tube(7, 0, 11, 0.3, 0.34, 0.85, '#2d5540', 12)
  })
  return { data: new Float32Array(out), ranges, hash }
}
