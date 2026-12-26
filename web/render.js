import { fighterMesh, drawAtlas, streetMesh, CELL, FONT, VERTEX } from './scene.js'
import { SHADERS } from './shaders.js'

// ---- Column-major matrices
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
const perspective = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]) }
const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1])
function lookAt(e, t) {
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l) }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x)
  return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]), x, y }
}

const UNIT = 16, INSTANCE = 12, SHADOW = 2048, SKIN = 512, LAYERS = 7
const FOV = 0.62
// What a fighter wears comes from its seed, so it needs no storage.
const HATS = ['', 'hat1', '', 'hat3', 'hat2', '', 'hat4', '']
const ARMS = ['arm4', 'arm5', 'arm6', 'arm7', '']
const PARTS = ['body0', 'body1', 'hat1', 'hat2', 'hat3', 'hat4', 'arm4', 'arm5', 'arm6', 'arm7', 'sarung']
const fract = x => x - Math.floor(x)

export function createRenderer(canvas, unitCount, partCount) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' })
  if (!gl) return null
  // Start every compile before asking about any, so the driver can run them in parallel.
  const programs = {}
  for (const [name, sources] of Object.entries(SHADERS)) {
    const p = gl.createProgram()
    const shaders = sources.map((src, i) => {
      const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s)
      return s
    })
    gl.linkProgram(p)
    programs[name] = { p, shaders, u: {} }
  }
  for (const [name, { p, shaders, u }] of Object.entries(programs)) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(name + ': ' + (shaders.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(p)))
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name: k } = gl.getActiveUniform(p, i); u[k.replace('[0]', '')] = gl.getUniformLocation(p, k) }
  }

  const buffer = (data, usage = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b }
  const attribs = (sizes, stride, first = 0, divisor = 0, base = 0) => sizes.reduce((at, n, i) => {
    gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride * 4, base + at * 4); gl.vertexAttribDivisor(first + i, divisor)
    return at + n
  }, 0)
  const vao = build => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = build(); gl.bindVertexArray(null); return [v, b] }
  const texture = (source, unit) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }

  const atlas = drawAtlas(), street = streetMesh(atlas.rect), fighter = fighterMesh()
  const staging = new Float32Array(unitCount * 4 * INSTANCE)
  const [fighterVAO, instanceBuffer] = vao(() => {
    buffer(fighter.data); buffer(fighter.index, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX, 0)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, VERTEX, 12)
    gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, VERTEX, 16)
    const b = buffer(staging.byteLength, gl.DYNAMIC_DRAW); attribs([4, 4, 4], INSTANCE, 3, 1); return b
  })
  const [streetVAO] = vao(() => { buffer(street.data); attribs([3, 3, 3, 2], 11) })
  const flagMesh = []
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, b = (i + 1) / 6 * 6.2832; flagMesh.push(a, 0, 0, b, 0, 0, b, 1, 0, a, 0, 0, b, 1, 0, a, 1, 0) }
  for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) { const [a, b, c, d] = [i / 20, (i + 1) / 20, j / 3, (j + 1) / 3]; flagMesh.push(a, c, 1, b, c, 1, b, d, 1, a, c, 1, b, d, 1, a, d, 1) }
  const [flagVAO] = vao(() => { buffer(new Float32Array(flagMesh)); attribs([3], 3) })
  const [spriteVAO, partBuffer] = vao(() => { const b = buffer(partCount * 32, gl.DYNAMIC_DRAW); attribs([4, 4], 8, 0, 1); return b })
  const [emptyVAO] = vao(() => {})
  texture(atlas.canvas, 0)

  // Surface textures are drawn by the GPU once: nothing to download, no noise per frame.
  const skins = gl.createTexture()
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, skins)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, SKIN, SKIN, LAYERS)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4)
  const target = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, SKIN, SKIN)
  gl.useProgram(programs.bake.p); gl.bindVertexArray(emptyVAO)
  for (let i = 0; i < LAYERS; i++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, skins, 0, i)
    gl.uniform1i(programs.bake.u.uLayer, i); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteFramebuffer(target)

  // Painted price labels: one row per visible tick, last row for the marker.
  const paint = document.createElement('canvas'); paint.width = 512; paint.height = 1024
  const ink = paint.getContext('2d'), painted = []
  const paintTexture = texture(paint, 1)
  let fresh = false
  function label(row, text, color) {
    if (painted[row] === text) return
    painted[row] = text; fresh = true
    ink.clearRect(0, row * 128, 512, 128)
    ink.font = `92px ${FONT}`; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillStyle = color
    ink.fillText(text, 256, row * 128 + 68, 490)
  }

  const depth = gl.createTexture()
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, depth)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW)
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const shadowTarget = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0)

  // Samplers never move, so they are set once.
  for (const { p, u } of Object.values(programs)) {
    gl.useProgram(p)
    if (u.uTex) gl.uniform1i(u.uTex, p === programs.decal.p ? 1 : 0)
    if (u.uShadow) gl.uniform1i(u.uShadow, 2)
    if (u.uSkin) gl.uniform1i(u.uSkin, 3)
  }

  // Sort visible fighters into one run per mesh part: only what is worn is drawn.
  const lists = Object.fromEntries(PARTS.map(k => [k, { ids: new Uint16Array(unitCount), n: 0, at: 0 }]))
  const ROWS = 40, rows = new Uint8Array(unitCount), order = new Uint16Array(unitCount), rowStart = new Uint16Array(ROWS + 1)
  const rowOf = (units, i) => Math.min(ROWS - 1, Math.max(0, Math.floor((8 - units[i * UNIT + 2]) * 2.5)))
  function collect(units, vp, near) {
    for (const k of PARTS) lists[k].n = 0
    const put = (k, i) => { const l = lists[k]; l.ids[l.n++] = i }
    // Nearest rows first, so bodies in front spare the GPU the ones behind them.
    // Yaw stays under 35 degrees, so across the street is always depth.
    rowStart.fill(0)
    for (let i = 0; i < unitCount; i++) { const r = rowOf(units, i); rows[i] = r; rowStart[r + 1]++ }
    for (let r = 0; r < ROWS; r++) rowStart[r + 1] += rowStart[r]
    for (let i = 0; i < unitCount; i++) order[rowStart[rows[i]]++] = i
    for (let e = 0; e < unitCount; e++) {
      const i = order[e], o = i * UNIT
      if (units[o + 4] < 0.5) continue
      const x = units[o], z = units[o + 2], size = units[o + 7]
      const w = vp[3] * x + vp[7] + vp[11] * z + vp[15], cx = vp[0] * x + vp[4] + vp[8] * z + vp[12]
      // The margin keeps shadows that fall into view.
      if (w < 0.5 || Math.abs(cx) > w + 5 * size) continue
      const seed = units[o + 9]
      put(w < near * size ? 'body0' : 'body1', i)
      const hat = HATS[Math.floor(fract(seed * 7.13) * HATS.length)], arm = ARMS[Math.floor(fract(seed * 13.7) * ARMS.length)]
      if (hat) put(hat, i)
      if (arm) put(arm, i)
      if (fract(seed * 23.9) < 0.18) put('sarung', i)
    }
    let n = 0
    for (const k of PARTS) {
      const l = lists[k]
      l.at = n
      for (let j = 0; j < l.n; j++, n++) {
        const o = l.ids[j] * UNIT, q = n * INSTANCE
        for (let c = 0; c < INSTANCE; c++) staging[q + c] = units[o + c]
        // Slot 10 is health to the battle; the pose wants speed along the facing.
        staging[q + 10] = units[o + 12] * Math.cos(units[o + 3]) - units[o + 13] * Math.sin(units[o + 3])
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, staging, 0, n * INSTANCE)
  }
  function crowd(shadow) {
    gl.bindVertexArray(fighterVAO); gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
    const run = (part, at, n) => {
      if (!n) return
      attribs([4, 4, 4], INSTANCE, 3, 1, at * INSTANCE * 4)
      gl.drawElementsInstanced(gl.TRIANGLES, fighter.ranges[part][1], gl.UNSIGNED_SHORT, fighter.ranges[part][0] * 2, n)
    }
    // Shadows always use the light body; both body runs sit next to each other.
    if (shadow) run('body1', 0, lists.body0.n + lists.body1.n)
    for (const k of PARTS) if (!shadow || !k.startsWith('body')) run(k, lists[k].at, lists[k].n)
  }

  // Two samples per pixel look like the browser's usual four and cost far less,
  // but only an offscreen target lets us choose.
  const samples = Math.min(2, gl.getParameter(gl.MAX_SAMPLES))
  const scene = gl.createFramebuffer(), stores = [[gl.RGB8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([format, at]) => ({ format, at, store: gl.createRenderbuffer() }))
  let sized = false
  function resize(w, h) {
    canvas.width = w; canvas.height = h; sized = true
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene)
    for (const { format, at, store } of stores) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, store)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, store)
    }
  }
  function present(w, h) {
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  let quality = 1
  const marks = new Float32Array(16)
  function draw(view) {
    const { units, parts, front, time, tick, ago, shake, yaw, zoom, cameraX, hasPrice } = view
    const ratio = Math.min(devicePixelRatio || 1, 1.5) * quality
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (canvas.width !== w || canvas.height !== h || !sized) resize(w, h)
    const aspect = w / h, lens = Math.tan(FOV / 2)
    const distance = Math.min(56, Math.max(27, 8 / (lens * aspect))) * zoom
    // Portrait screens look down more steeply, so the street fills the height.
    const pitch = 0.27 + 0.41 * Math.min(1, Math.max(0, (1.2 - aspect) / 0.6))
    const eye = [
      cameraX + Math.sin(yaw) * Math.cos(pitch) * distance + Math.sin(time * 31) * shake,
      2.4 + Math.sin(pitch) * distance + Math.sin(time * 37) * shake,
      Math.cos(yaw) * Math.cos(pitch) * distance,
    ]
    const cam = lookAt(eye, [cameraX, 2.4, 0]), vp = mul(perspective(FOV, aspect, 1, 220), cam.m)
    const sun = lookAt([cameraX - 0.721 * 50, 0.551 * 50, 0.421 * 50], [cameraX, 0, 0])
    // Whole-texel steps keep shadow edges still while the camera glides.
    for (const [k, half] of [[12, 34], [13, 17]]) { const texel = half * 2 / SHADOW; sun.m[k] = Math.round(sun.m[k] / texel) * texel }
    const sunVP = mul(ortho(34, 17, 5, 110), sun.m)

    // Full detail for the front rows, or for everyone when zoomed in.
    collect(units, vp, Math.min(1.75 * h / (2 * lens) / 75, 26))
    gl.bindBuffer(gl.ARRAY_BUFFER, partBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts)

    const use = (name, matrix) => {
      const { p, u } = programs[name]
      gl.useProgram(p)
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, matrix)
      if (u.uSunVP) gl.uniformMatrix4fv(u.uSunVP, false, sunVP)
      if (u.uEye) gl.uniform3fv(u.uEye, eye)
      if (u.uFog) gl.uniform1f(u.uFog, distance)
      if (u.uTime) gl.uniform1f(u.uTime, time)
      if (u.uFront) gl.uniform1f(u.uFront, front)
      if (u.uRight) { gl.uniform3fv(u.uRight, cam.x); gl.uniform3fv(u.uUp, cam.y) }
      return u
    }
    // Half the street width in view at depth z, so far layers are kept and near ones cut.
    const wide = z => (Math.cos(pitch) * distance - z) * lens * aspect * (1 + Math.abs(yaw) * 1.6)
    const centre = z => cameraX + z * Math.tan(yaw)
    const each = (u, z, extent, body) => {
      const a = Math.floor((centre(z) - wide(z) - extent) / CELL), b = Math.ceil((centre(z) + wide(z)) / CELL)
      for (let i = a; i <= b; i++) body(i, (name, x) => { gl.uniform1f(u.uX, x); gl.drawArrays(gl.TRIANGLES, ...street.ranges[name]) })
    }
    // Consecutive steps coprime with 6, so neighbours never repeat.
    const houses = u => {
      gl.bindVertexArray(streetVAO)
      each(u, -11, CELL, (i, part) => part('house' + (((i * 5) % 6 + 6) % 6), i * CELL))
      each(u, -7, CELL * 2, (i, part) => { if (i % 2 === 0) part('pole', i * CELL) })
    }
    const flags = () => { if (hasPrice) { gl.bindVertexArray(flagVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, flagMesh.length / 3, 6) } }

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT)
    use('fighterShadow', sunVP); crowd(true)
    gl.disable(gl.CULL_FACE)
    houses(use('solidShadow', sunVP))
    use('flagShadow', sunVP); flags()

    gl.bindFramebuffer(gl.FRAMEBUFFER, scene); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.CULL_FACE)
    use('fighter', vp); crowd(false)
    gl.disable(gl.CULL_FACE)
    use('flag', vp); flags()
    let u = use('solid', vp)
    houses(u)
    each(u, 11, CELL, (i, part) => { if (street.hash(i + 70) > 0.6) part('near', i * CELL) })
    each(u, -44, CELL * 6, (i, part) => { if (i % 6 === 0) part('skyline', i * CELL) })

    u = use('road', vp)
    gl.uniform1f(u.uTime, view.simTime)
    gl.uniform1f(u.uTick, hasPrice ? tick.gap : 1e6); gl.uniform1f(u.uTick0, hasPrice ? tick.x0 : 5e5); gl.uniform1f(u.uAgo, hasPrice ? ago : 1e6)
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    u = use('leaves', vp)
    gl.bindVertexArray(streetVAO)
    each(u, -16, CELL, (i, part) => { const k = street.hash(i); if (k > 0.4) part(k > 0.72 ? 'tree0' : 'tree1', i * CELL + 3) })
    u = use('sky', vp)
    gl.uniform3f(u.uAhead, cameraX - eye[0], 2.4 - eye[1], -eye[2]); gl.uniform2f(u.uLens, lens * aspect * distance, lens * distance)
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
    if (hasPrice) {
      const mid = Math.round((cameraX - tick.x0) / tick.gap)
      let n = 0
      const mark = (row, x) => { marks[n * 2] = x; marks[n * 2 + 1] = row; n++ }
      for (let k = mid - 3; k <= mid + 3; k++) {
        const x = tick.x0 + k * tick.gap
        if (Math.abs(x - ago) < 5) continue
        const row = ((k % 7) + 7) % 7
        label(row, tick.text(k), '#e9e4d6'); mark(row, x)
      }
      label(7, '5 MENIT LALU', '#e8b92e'); mark(7, ago)
      if (fresh) {
        fresh = false
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, paintTexture)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, paint); gl.generateMipmap(gl.TEXTURE_2D)
      }
      u = use('decal', vp)
      gl.uniform2fv(u.uMark, marks); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
    }
    use('sprite', vp)
    gl.bindVertexArray(spriteVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, partCount)
    if (hasPrice) { use('haze', vp); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 26) }
    gl.depthMask(true)
    present(w, h)
  }
  return { draw, setQuality: q => { quality = q } }
}
