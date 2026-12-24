import { fighterMesh, drawAtlas, streetMesh, CELL, FONT } from './scene.js'

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`
const LIGHT = `
uniform sampler2DShadow uShadow;uniform mat4 uSunVP;uniform vec3 uEye;uniform float uFog;
const vec3 SUN=vec3(-.46,.62,.635);
vec3 lin(vec3 c){return c*c;}
float shade(vec3 w,vec3 n){
  vec4 s=uSunVP*vec4(w+n*.06,1.);vec3 p=s.xyz*.5+.5;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;
  float a=0.;for(int i=0;i<4;i++)a+=texture(uShadow,vec3(p.xy+(vec2(i&1,i>>1)-.5)*.0009,p.z-.0012));
  return a*.25;}
vec3 lit(vec3 c,vec3 w,vec3 n){
  float d=max(dot(n,SUN),0.)*shade(w,n);
  vec3 sky=mix(vec3(.34,.24,.22),vec3(.42,.46,.62),n.y*.5+.5);
  vec3 o=c*(sky+vec3(1.75,1.28,.82)*d);
  float f=smoothstep(uFog+4.,uFog+62.,distance(w,uEye))*.86;
  o=mix(o,vec3(.98,.60,.40),f);
  o=o/(1.+o*.22);return sqrt(clamp(o,0.,1.));}
`
const FIGHTER_POSE = `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aTag;
layout(location=3)in vec4 i0;layout(location=4)in vec4 i1;layout(location=5)in vec4 i2;
vec3 P,N;
void rot(float a,float py){float c=cos(a),s=sin(a);P.y-=py;P.xy=mat2(c,s,-s,c)*P.xy;P.y+=py;N.xy=mat2(c,s,-s,c)*N.xy;}
float swing(float t){return t<.38?mix(1.3,2.9,smoothstep(0.,.38,t)):t<.54?mix(2.9,.35,(t-.38)/.16):mix(.35,1.3,smoothstep(.54,1.,t));}
void pose(){
  float state=i1.x,ph=i1.y,t=i1.z,seed=i2.y,run=smoothstep(.35,3.2,i2.w);
  int bone=int(aTag.x+.5),v=int(aTag.z+.5);
  P=aP;N=aN;
  int hat=int(fract(seed*7.13)*6.),wpn=4+int(fract(seed*13.7)*5.);bool sarung=fract(seed*23.9)<.28;
  bool worn=v==0||(v<=3&&v==hat)||(v>=4&&v<=7&&v==wpn)||(v==8&&sarung);
  if(!worn||state<.5){P=vec3(0.,-50.,0.);return;}
  float step_=sin(ph*2.4),up=cos(ph*2.4),idle=sin(ph*3.+seed*20.);
  float sgn=(bone&1)==1?1.:-1.;
  if(bone==4||bone==5)rot(-max(0.,-sgn*up)*1.35*run-.06,.45);
  if(bone>=2&&bone<=5)rot(sgn*step_*.95*run+sgn*.16*(1.-run),.86);
  if(bone>=6){
    float sh=-sgn*step_*1.*run+.25,el=.7+.5*run;
    if(sgn>0.){sh=1.3+idle*.28;el=.55;}
    else if(run<.4&&fract(seed*31.)<.4){sh=2.5+idle*.35;el=.3;}
    if(state>1.5&&state<2.5&&sgn>0.){sh=swing(t);el=.45;}
    if(state>4.5&&sgn<0.){sh=swing(t);el=.4;}
    if(state>2.5&&state<4.5){sh=2.6+sin(ph*5.+sgn)*.4;el=.2;}
    if(bone>=8)rot(el,1.06);
    rot(sh,1.36);
  }
  float lean=-.05-run*.24;
  if(state>1.5&&state<2.5)lean-=(t>.38&&t<.75)?.32:-.12;
  if(bone<2||bone>5)rot(lean,.86);
  if(state>2.5&&state<3.5){
    rot(1.5*smoothstep(0.,.13,t),.1);
    P.y+=.12+sin(clamp(t/.13,0.,1.)*3.14)*.35-smoothstep(.86,1.,t)*.7;
  }else P.y+=abs(up)*.07*run+max(0.,idle)*.05*(1.-run);
  float a=i0.w,c=cos(a),s=sin(a);
  P.xz=vec2(P.x*c+P.z*s,-P.x*s+P.z*c);N.xz=vec2(N.x*c+N.z*s,-N.x*s+N.z*c);
  P=P*i1.w+i0.xyz;
}`
const S = {
  fighter: [HEAD + 'uniform mat4 uVP;out vec3 vW,vN;flat out vec3 vC;' + FIGHTER_POSE + `
vec3 pick(vec3 a,vec3 b,vec3 c,float h){return h<.33?a:h<.66?b:c;}
void main(){pose();vW=P;vN=N;
  int m=int(aTag.y+.5);float h=fract(i2.y*41.7),q=fract(i2.y*77.3);bool buy=i2.x>0.;
  vec3 team=buy?mix(vec3(.02,.50,.25),vec3(.16,.78,.38),h):mix(vec3(.74,.07,.08),vec3(.96,.24,.15),h);
  vec3 c=mix(vec3(.80,.55,.38),vec3(.52,.32,.21),q);
  if(m==1)c=team;
  if(m==2)c=pick(vec3(.20,.27,.40),vec3(.25,.23,.24),vec3(.52,.45,.34),q);
  if(m==3)c=vec3(.10,.08,.08);
  if(m==4)c=vec3(.80,.66,.32);
  if(m==5)c=mix(team,vec3(.95,.90,.78),step(.5,fract(aP.y*7.+aP.x*3.))*.55);
  if(m==6)c=buy?vec3(.75,1.,.55):vec3(1.,.86,.35);
  if(m==7)c=vec3(.16,.15,.17);
  if(m==8)c=pick(vec3(.93,.93,.9),team*.8,vec3(.12,.12,.15),h);
  if(m==9)c=vec3(.88,.72,.42);
  if(m==10)c=vec3(.72,.74,.77);
  vC=c;gl_Position=uVP*vec4(P,1.);}`,
    HEAD + LIGHT + `in vec3 vW,vN;flat in vec3 vC;out vec4 o;
void main(){vec3 n=normalize(vN);float r=pow(1.-max(dot(n,normalize(uEye-vW)),0.),3.);
o=vec4(lit(lin(vC)*mix(.55,1.,smoothstep(0.,.9,vW.y))+r*vec3(.10,.07,.05),vW,n),1.);}`],
  fighterShadow: [HEAD + 'uniform mat4 uVP;' + FIGHTER_POSE + 'void main(){pose();gl_Position=uVP*vec4(P,1.);}', HEAD + 'void main(){}'],
  solid: [HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aU;
uniform mat4 uVP;uniform float uX;out vec3 vW,vN,vC;out vec2 vU;
void main(){vW=aP+vec3(uX,0.,0.);vN=aN;vC=aC;vU=aU;gl_Position=uVP*vec4(vW,1.);}`,
    HEAD + LIGHT + `in vec3 vW,vN,vC;in vec2 vU;uniform sampler2D uTex;out vec4 o;
void main(){vec3 c=vC;float a=1.;if(vU.x>=0.){vec4 t=texture(uTex,vU);c*=t.rgb;a=t.a;}
vec3 n=normalize(vN);if(dot(n,uEye-vW)<0.)n=-n;o=vec4(lit(lin(c),vW,n),a);}`],
  solidShadow: [HEAD + `layout(location=0)in vec3 aP;uniform mat4 uVP;uniform float uX;void main(){gl_Position=uVP*vec4(aP+vec3(uX,0.,0.),1.);}`, HEAD + 'void main(){}'],
  road: [HEAD + `uniform mat4 uVP;uniform vec3 uEye;out vec3 vW;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vW=vec3(uEye.x+(q.x-.5)*260.,0.,mix(24.,-60.,q.y));gl_Position=uVP*vec4(vW,1.);}`,
    HEAD + LIGHT + `in vec3 vW;out vec4 o;uniform float uFront,uTime,uTick,uTick0,uAgo;
float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){
  vec2 p=vW.xz;float n=ns(p*.35)*.6+ns(p*2.)*.25+ns(p*9.)*.15;
  float walk=step(7.2,-p.y)+step(9.3,p.y);
  vec3 c=mix(vec3(.30,.27,.27),vec3(.44,.39,.36),n);
  c=mix(c,vec3(.66,.58,.48)*(.85+.2*n)*(1.-.25*step(.94,fract(p.x))),min(walk,1.));
  c*=1.-.55*(step(7.,abs(p.y))*step(abs(p.y),7.25));
  float road=1.-min(walk,1.),line=uFront+sin(p.y*.62+uTime*.35)*.9+sin(p.y*1.7-uTime*.5)*.35;
  float s=(p.x-line);
  c=mix(c,s<0.?vec3(.10,.44,.26):vec3(.58,.14,.12),road*.42*exp(-abs(s)*.045));
  c=mix(c,vec3(1.,.90,.62),road*(1.-smoothstep(.05,.24+.1*n,abs(s)))*.8);
  float w=fwidth(p.x),t=abs(fract((p.x-uTick0)/uTick+.5)-.5)*uTick;
  c=mix(c,vec3(.93,.91,.85),road*step(p.y,7.)*(1.-smoothstep(.05,.05+w*1.5,t))*(.45+.4*n));
  c=mix(c,vec3(1.,.80,.12),road*(1.-smoothstep(.14,.14+w*1.5,abs(p.x-uAgo)))*step(p.y,7.)*step(.35,fract(p.y*.8)));
  o=vec4(lit(lin(c),vW,vec3(0.,1.,0.)),1.);}`],
  sprite: [HEAD + `layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;uniform mat4 uVP;uniform vec3 uRight,uUp;out vec2 vU;out float vA;
void main(){int k=int(a0.w);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  if(k==0){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 s=vec2(.34);float r=0.,L=a1.w;vA=1.;vec4 uv;
  if(k<4){uv=vec4(float(k-1)*128.,768.,128.,128.);r=(a0.x+a0.y)*2.4;
    if(k==1){s=vec2(.5+(1.-L)*1.3);vA=L*.75;r=0.;}if(k==3)s=vec2(.5);}
  else{int w=k-4;uv=vec4(float(w&1)*512.,512.+float(w>>1)*128.,512.,128.);
    s=vec2(2.5,.62)*(.7+.5*smoothstep(1.,.86,L));vA=smoothstep(0.,.3,L);r=float(w)*.09-.13;}
  vec2 c=(q-.5)*s;c=mat2(cos(r),sin(r),-sin(r),cos(r))*c;
  vU=(uv.xy+vec2(q.x,1.-q.y)*(uv.zw-4.)+2.)/1024.;
  gl_Position=uVP*vec4(a0.xyz+uRight*c.x+uUp*c.y,1.);}`,
    HEAD + 'in vec2 vU;in float vA;uniform sampler2D uTex;out vec4 o;void main(){o=texture(uTex,vU);o.a*=vA;if(o.a<.01)discard;}'],
  sky: [HEAD + 'out vec2 v;void main(){v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,.9999,1.);}',
    HEAD + `in vec2 v;out vec4 o;void main(){float y=v.y;vec3 c=mix(vec3(.99,.77,.55),vec3(.93,.55,.42),smoothstep(.2,.55,y));
c=mix(c,vec3(.36,.36,.55),smoothstep(.5,1.15,y));o=vec4(c,1.);}`],
}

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

export function createRenderer(canvas, unitCount, partCount) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const programs = {}
  for (const [name, [vs, fs]] of Object.entries(S)) {
    const p = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, src); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(name + ': ' + gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(name + ': ' + gl.getProgramInfoLog(p))
    const u = {}
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name: k } = gl.getActiveUniform(p, i); u[k] = gl.getUniformLocation(p, k) }
    programs[name] = { p, u }
  }
  const buffer = (data, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b }
  const attribs = (sizes, stride, first = 0, divisor = 0) => sizes.reduce((at, n, i) => {
    gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(first + i, divisor)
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
  const [fighterVAO, unitBuffer] = vao(() => {
    buffer(fighter); attribs([3, 3, 3], 9)
    const b = buffer(unitCount * 64, gl.DYNAMIC_DRAW); attribs([4, 4, 4], 16, 3, 1); return b
  })
  const [streetVAO] = vao(() => { buffer(street.data); attribs([3, 3, 3, 2], 11) })
  const FLAG_SEGMENTS = 10, loose = new Float32Array(11 * 6 * 200)
  const [looseVAO, looseBuffer] = vao(() => { const b = buffer(loose.byteLength, gl.DYNAMIC_DRAW); attribs([3, 3, 3, 2], 11); return b })
  const [spriteVAO, partBuffer] = vao(() => { const b = buffer(partCount * 32, gl.DYNAMIC_DRAW); attribs([4, 4], 8, 0, 1); return b })
  const [emptyVAO] = vao(() => {})
  texture(atlas.canvas, 0)

  // Painted price labels: one row per visible tick, last row for the marker.
  const paint = document.createElement('canvas'); paint.width = 512; paint.height = 1024
  const ink = paint.getContext('2d'), painted = []
  const paintTexture = texture(paint, 1)
  function label(row, text, color) {
    if (painted[row] === text) return
    painted[row] = text
    ink.clearRect(0, row * 128, 512, 128)
    ink.font = `92px ${FONT}`; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillStyle = color
    ink.fillText(text, 256, row * 128 + 68, 490)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, paintTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paint); gl.generateMipmap(gl.TEXTURE_2D)
  }

  const SHADOW = 2048
  const depth = gl.createTexture()
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, depth)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW)
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const shadowTarget = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0)

  function quads(list) {
    let n = 0
    for (const { p, normal, color, uv } of list) for (const i of [0, 1, 2, 0, 2, 3]) { loose.set(p[i], n); loose.set(normal, n + 3); loose.set(color, n + 6); loose.set(uv ? uv[i] : [-1, -1], n + 9); n += 11 }
    gl.bindBuffer(gl.ARRAY_BUFFER, looseBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, loose, 0, n)
    return n / 11
  }
  function flags(front, time, out) {
    const white = [1, 1, 1], pole = [0.8, 0.66, 0.32]
    for (const [side, name] of [[-1, 'BUY'], [1, 'SELL']]) for (const [k, back, z] of [[0, 6, -3.5], [1, 10.5, 1.5], [2, 15, -5]]) {
      const x = front + side * back + Math.sin(time * 0.7 + k * 2) * 0.4, lift = Math.sin(time * 2.3 + k) * 0.12
      const bottom = 1.2, top = 5.3 + lift, W = 4.4, r = atlas.rect[name]
      out.push({ p: [[x - 0.05, bottom, z], [x + 0.05, bottom, z], [x + 0.05, top, z], [x - 0.05, top, z]], normal: [0, 0, 1], color: pole })
      const at = t => [x + t * W, Math.sin(time * 5 - t * 6 + k) * 0.13 * t, z + Math.sin(time * 4.2 - t * 5.5 + k * 2) * 0.45 * t]
      for (let i = 0; i < FLAG_SEGMENTS; i++) {
        const a = i / FLAG_SEGMENTS, b = (i + 1) / FLAG_SEGMENTS, A = at(a), B = at(b), u = t => r[0] + (r[2] - r[0]) * t
        const slope = (B[2] - A[2]) / (B[0] - A[0]), l = Math.hypot(slope, 1)
        out.push({ p: [[A[0], top - 1.15 + A[1], A[2]], [B[0], top - 1.15 + B[1], B[2]], [B[0], top + B[1], B[2]], [A[0], top + A[1], A[2]]], normal: [-slope / l, 0, 1 / l], color: white, uv: [[u(a), r[3]], [u(b), r[3]], [u(b), r[1]], [u(a), r[1]]] })
      }
    }
  }

  let quality = 1
  function draw(view) {
    const { units, parts, front, time, tick, ago, shake, yaw, zoom, cameraX, hasPrice } = view
    const ratio = Math.min(devicePixelRatio || 1, 1.75) * quality
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h
    const aspect = w / h, fov = 0.62
    const distance = Math.min(56, Math.max(27, 8 / (Math.tan(fov / 2) * aspect))) * zoom
    // Portrait screens look down more steeply, so the street fills the height.
    const pitch = 0.3 + 0.38 * Math.min(1, Math.max(0, (1.2 - aspect) / 0.6))
    const target = [cameraX, 2.4, 0]
    const eye = [
      cameraX + Math.sin(yaw) * Math.cos(pitch) * distance + Math.sin(time * 31) * shake,
      2.4 + Math.sin(pitch) * distance + Math.sin(time * 37) * shake,
      Math.cos(yaw) * Math.cos(pitch) * distance,
    ]
    const cam = lookAt(eye, target), vp = mul(perspective(fov, aspect, 1, 220), cam.m)
    const sun = lookAt([cameraX - 0.46 * 50, 0.62 * 50, 0.635 * 50], [cameraX, 0, 0]), sunVP = mul(ortho(33, 17, 5, 100), sun.m)

    gl.bindBuffer(gl.ARRAY_BUFFER, unitBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, units)
    gl.bindBuffer(gl.ARRAY_BUFFER, partBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts)

    const use = (name, matrix) => {
      const { p, u } = programs[name]
      gl.useProgram(p)
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, matrix)
      if (u.uSunVP) gl.uniformMatrix4fv(u.uSunVP, false, sunVP)
      if (u.uEye) gl.uniform3fv(u.uEye, eye)
      if (u.uFog) gl.uniform1f(u.uFog, distance)
      if (u.uShadow) gl.uniform1i(u.uShadow, 2)
      return u
    }
    const cells = (u, detail) => {
      gl.bindVertexArray(streetVAO)
      const part = (name, x) => { gl.uniform1f(u.uX, x); gl.drawArrays(gl.TRIANGLES, ...street.ranges[name]) }
      const reach = Math.ceil((distance * Math.tan(fov / 2) * aspect * 1.7 + 14) / CELL), mid = Math.floor(cameraX / CELL)
      for (let i = mid - reach; i <= mid + reach; i++) {
        // Consecutive steps coprime with 6, so neighbours never repeat.
        part('house' + (((i * 5) % 6 + 6) % 6), i * CELL)
        if (i % 2 === 0) part('pole', i * CELL)
        if (detail) {
          if (street.hash(i) > 0.45) part('tree', i * CELL + 3)
          if (i % 6 === 0) part('skyline', i * CELL)
          if (street.hash(i + 70) > 0.6) part('near', i * CELL)
        }
      }
    }

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT)
    use('fighterShadow', sunVP)
    gl.bindVertexArray(fighterVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, fighter.length / 9, unitCount)
    cells(use('solidShadow', sunVP), false)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    use('fighter', vp)
    gl.bindVertexArray(fighterVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, fighter.length / 9, unitCount)
    let u = use('solid', vp)
    gl.uniform1i(u.uTex, 0)
    cells(u, true)
    const banners = []
    if (hasPrice) flags(front, time, banners)
    gl.bindVertexArray(looseVAO); gl.uniform1f(u.uX, 0); gl.drawArrays(gl.TRIANGLES, 0, quads(banners))

    u = use('road', vp)
    gl.uniform1f(u.uFront, front); gl.uniform1f(u.uTime, view.simTime)
    gl.uniform1f(u.uTick, hasPrice ? tick.gap : 1e6); gl.uniform1f(u.uTick0, hasPrice ? tick.x0 : 5e5); gl.uniform1f(u.uAgo, hasPrice ? ago : 1e6)
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    use('sky', vp); gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
    if (hasPrice) {
      const decals = []
      const decal = (row, x) => { const a = row / 8 + 0.003, b = (row + 1) / 8 - 0.003; decals.push({ p: [[x - 2.4, 0.03, 8.75], [x + 2.4, 0.03, 8.75], [x + 2.4, 0.03, 7.35], [x - 2.4, 0.03, 7.35]], normal: [0, 1, 0], color: [1, 1, 1], uv: [[0.01, b], [0.99, b], [0.99, a], [0.01, a]] }) }
      const mid = Math.round((cameraX - tick.x0) / tick.gap)
      for (let k = mid - 3; k <= mid + 3; k++) {
        const x = tick.x0 + k * tick.gap
        if (Math.abs(x - ago) < 5) continue
        const row = ((k % 7) + 7) % 7
        label(row, tick.text(k), '#fbf6e8'); decal(row, x)
      }
      label(7, '5 MENIT LALU', '#ffd22e'); decal(7, ago)
      u = use('solid', vp)
      gl.uniform1i(u.uTex, 1); gl.uniform1f(u.uX, 0)
      gl.bindVertexArray(looseVAO); gl.drawArrays(gl.TRIANGLES, 0, quads(decals))
    }
    u = use('sprite', vp)
    gl.uniform1i(u.uTex, 0); gl.uniform3fv(u.uRight, cam.x); gl.uniform3fv(u.uUp, cam.y)
    gl.bindVertexArray(spriteVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, partCount)
    gl.depthMask(true)
  }
  return { draw, setQuality: q => { quality = q } }
}
