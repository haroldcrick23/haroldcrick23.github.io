/* The meadow. The picture behind it (field, stems, sky) never moves. The flowers stand in front of it, made of flat shapes,
   and stay exactly where they are until you touch them. */
/* ---------- Change these ---------- */
const TOUCH   = 26;    // how close to the cursor a flower has to be to come loose, in pixels
const FLOAT   = 1.0;   // how fast they float away. 2 is twice as fast
const REGROW  = [55, 100];  // after how many seconds a new flower opens where one has left. [0, 0]: never
/* ---------------------------------- */
import { KINDS, SOFT } from './flowers.js?v=1';
const canvas = document.getElementById('meadow'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = () => { document.body.classList.add('plain'); canvas.remove(); };
if (!gl) fail(); else main().catch(e => { console.error(e); fail(); });

async function main() {
const here = import.meta.url, file = async n => { const r = await fetch(new URL(n, here)); if (!r.ok) throw Error(n); return r; }, V = '?v=1';
const picture = async (n, o) => createImageBitmap(await (await file(n + V)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...o });
const [cam, raw, plate, deep] = await Promise.all([file('camera.json' + V).then(r => r.json()), file('flowers.bin' + V).then(r => r.arrayBuffer()), picture('field.webp'), picture('depth.webp')]);
const { sin, cos, min, max, sqrt, PI, random, floor, ceil, hypot } = Math, W = cam.w, H = cam.h, F = W / 2 / Math.tan(cam.hfov * PI / 360), HY = cam.hor * H, EZ = cam.eye[2], TAU = PI * 2;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- all flowers, the furthest first
const N = raw.byteLength / 20, dv = new DataView(raw), fx = new Float32Array(N), fy = new Float32Array(N), fz = new Float32Array(N), fr = new Float32Array(N), sx = new Float32Array(N), sy = new Float32Array(N), sr = new Float32Array(N), from = new Uint32Array(N + 1);
const lin = h => { const v = parseInt(h, 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, PAL = KINDS.map(k => k.colours.map(c => c.split(' ').map(h => [h.slice(0, 2), h.slice(2, 4), h.slice(4, 6)].map(lin))));
const DETAIL = [15, 50], lists = KINDS.map(k => [k.full, k.few, null]);
let total = 0; for (let i = 0; i < N; i++) { const o = i * 20, d = dv.getFloat32(o + 4, true), k = KINDS[dv.getUint8(o + 15)]; from[i] = total; total += d < DETAIL[0] ? k.full.length : d < DETAIL[1] ? k.few.length : d < 110 ? 3 : 5; } from[N] = total;
// one shape: middle 3, x 3, y 3 (floats), colour 4 bytes, flower number, middle of the flower 3
const ST = 56, buf = new ArrayBuffer(total * ST), f32 = new Float32Array(buf), u8 = new Uint8Array(buf), u32 = new Uint32Array(buf);
const enc = v => max(0, min(255, Math.round(255 * sqrt(max(0, v)))));
{
  const tmp = [], ord = [];
  for (let i = 0; i < N; i++) {
    const o = i * 20, x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true); let n = [dv.getInt8(o + 12) / 127, dv.getInt8(o + 13) / 127, dv.getInt8(o + 14) / 127]; const kn = dv.getUint8(o + 15), r = dv.getUint16(o + 16, true) / 1e4, a = dv.getUint8(o + 18) / 255 * TAU, tint = dv.getUint8(o + 19) / 255, K = KINDS[kn];
    fx[i] = x; fy[i] = y; fz[i] = z; fr[i] = r * (K.tall ? 1 : 1); sx[i] = W / 2 + F * x / y; sy[i] = HY - F * (z - EZ) / y; sr[i] = F * r / y;
    const pals = PAL[kn], pal = pals[min(pals.length - 1, floor(tint * pals.length))], light = .92 + rnd() * .14;
    // the flower's own directions: n is where it looks
    const l = hypot(...n); n = n.map(v => v / l); let u = Math.abs(n[2]) > .95 ? [1, 0, 0] : [0, 0, 1], X = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]]; const m = hypot(...X); X = X.map(v => v / m); const Y = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]], ca = cos(a), sa = sin(a), A = X.map((v, q) => v * ca + Y[q] * sa), B = X.map((v, q) => Y[q] * ca - v * sa);
    const w = (p, s) => [(A[0] * p[0] + B[0] * p[1] + n[0] * p[2]) * s, (A[1] * p[0] + B[1] * p[1] + n[1] * p[2]) * s, (A[2] * p[0] + B[2] * p[1] + n[2] * p[2]) * s];
    let list; if (y < DETAIL[0]) list = K.full; else if (y < DETAIL[1]) list = K.few; else list = null;
    if (!list) {                                                           // far away: one shape, with its middle as long as you can tell
      const [t, c] = K.one, e = r * .82, tl = K.tall || 1, put = (j, dz, s, ty, col, X = 0, Z = 0) => { const q = (from[i] + j) * ST / 4; f32[q] = x + X * r; f32[q + 1] = y - dz; f32[q + 2] = z + Z * r; f32[q + 3] = e * s * (tl > 1 ? .55 : 1); f32[q + 4] = f32[q + 5] = 0; f32[q + 6] = 0; f32[q + 7] = -.25 * e * s; f32[q + 8] = e * s * .92 * (tl > 1 ? 1.25 : 1); const b = (q + 9) * 4; for (let g = 0; g < 3; g++) u8[b + g] = enc(col[g] * light); u8[b + 3] = ty; u32[q + 10] = i; f32[q + 11] = x; f32[q + 12] = y; f32[q + 13] = z; };
      if (y < 110) { put(0, 0, .62, t, pal[c], rnd() * 2.6 - 1.3, .5 + rnd() * .8); put(1, .1, .84, t, pal[c]); put(2, .104, .30, t, pal[min(pal.length - 1, 2)]); } else for (let j = 0; j < 5; j++) put(j, j * .05, .36 + rnd() * .22, t, pal[c], j ? rnd() * 4.4 - 2.2 : 0, j ? rnd() * 1.8 - .9 : 0); continue;
    }
    tmp.length = 0; ord.length = 0; for (let j = 0; j < list.length; j++) { const s = list[j]; const p = w(s.p, r); tmp.push(p); ord.push(j); }
    if (K.up || n[1] > .15) { const ex = -x, ey = -y, ez = EZ - z, L = hypot(ex, ey, ez), key = tmp.map((p, j) => (p[0] * ex + p[1] * ey + p[2] * ez) / L); ord.sort((g, h) => key[g] - key[h]); }
    for (let j = 0; j < ord.length; j++) { const s = list[ord[j]], p = tmp[ord[j]], ax = w(s.x, r), ay = w(s.y, r), q = (from[i] + j) * ST / 4, col = pal[s.c] || [0, 0, 0], l2 = light * s.l; f32[q] = x + p[0]; f32[q + 1] = y + p[1]; f32[q + 2] = z + p[2]; for (let g = 0; g < 3; g++) { f32[q + 3 + g] = ax[g]; f32[q + 6 + g] = ay[g]; u8[(q + 9) * 4 + g] = enc(col[g] * l2 * (1 + (rnd() - .5) * .07)); } u8[(q + 9) * 4 + 3] = s.t; u32[q + 10] = i; f32[q + 11] = x; f32[q + 12] = y; f32[q + 13] = z; }
  }
}

// ---------------------------------------------------------------- drawing
const shader = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
const program = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, v)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
const NEAR = .3, FARZ = 4000, VIEW = `uniform vec4 uView; uniform vec2 uCan; uniform float uPx; const float EZ=${EZ.toFixed(5)};
vec4 onto(vec3 p){ float d=max(p.y,.02); vec2 s=vec2(${(W / 2).toFixed(1)}+${F.toFixed(3)}*p.x/d,${HY.toFixed(2)}-${F.toFixed(3)}*(p.z-EZ)/d)*uView.z+uView.xy; vec2 n=s/uCan*2.-1.; return vec4(n.x*d,-n.y*d,(${((FARZ + NEAR) / (FARZ - NEAR)).toFixed(8)}*d-${(2 * FARZ * NEAR / (FARZ - NEAR)).toFixed(8)}),d); }`;
const ATT = `layout(location=0) in vec2 aQ; layout(location=1) in vec3 aP; layout(location=2) in vec3 aX; layout(location=3) in vec3 aY; layout(location=4) in vec4 aC; layout(location=5) in uint aI; layout(location=6) in vec3 aM;`;
const LOOK = `flat out vec4 vC; flat out vec3 vN; out vec2 vU; flat out float vD; flat out vec2 vA; flat out float vS;
void give(vec3 p,vec3 x,vec3 y,float a,float s){ float lx=length(x),ly=length(y),w=uPx*p.y; vec2 e=1.+1.6*w/max(vec2(lx,ly),1e-5); vU=aQ*e; vC=aC; vN=cross(x,y)/max(lx*ly,1e-9); vD=p.y; vA=vec2(a,aC.w*255.); vS=s; gl_Position=onto(p+x*vU.x+y*vU.y); }`;
const still = program(`${VIEW}${ATT} uniform highp sampler2D uState; ${LOOK} void main(){ int i=int(aI); if(texelFetch(uState,ivec2(i&255,i>>8),0).r>.5){ gl_Position=vec4(9.,9.,9.,1.); return; } give(aP,aX,aY,1.,1.); }`, frag(false));
const flying = program(`${VIEW}${ATT} layout(location=7) in vec4 aT; layout(location=8) in vec4 aR; uniform float uT; ${LOOK}
float h(float n){ return fract(sin(n)*43758.5453); }
vec3 spin(vec3 v,vec3 k,float a){ float c=cos(a); return v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c); }
vec3 axis(float s){ float z=h(s*1.7)*2.-1.,a=h(s*2.9)*6.2832,r=sqrt(1.-z*z); return vec3(cos(a)*r,sin(a)*r,z); }
float ease(float t,float b){ return t-b*(1.-exp(-t/b)); }                                                          // starts slowly, then keeps going
vec3 path(float t,float s,vec3 p){                                                                                   // where the air takes something that light
  float far=1.+max(p.y-3.,0.)*.115, el=mix(.13,.47,pow(h(s*3.1),1.3)), az=(h(s*5.3)-.5)*.75+.10, e=ease(t,1.5), run=.135*pow(e,1.5)*mix(.75,1.3,h(s*7.7)), k=1.-exp(-t*.55);
  vec3 o=vec3(sin(az)*cos(el),cos(az)*cos(el),sin(el))*run*far; o.x+=p.x/max(p.y,1.)*run*far*.55; o.z+=(.50+.50*h(s*9.1))*(1.-exp(-e/3.0))*sqrt(far);
  float q=p.x*.8+p.y*.5+h(s)*2.6; o+=vec3(sin(t*.92+q)*.13+sin(t*.37+q*1.7)*.22,cos(t*.61+q)*.12,sin(t*.78+q*1.3)*.055)*k*k*(1.+run*.10)*sqrt(far); return o; }
void main(){ float t=uT-aT.x; if(aT.w<0.){                                                                          // a new flower opens
    float g=clamp((uT-aT.x)/aT.y,0.,1.),k=1.-pow(1.-g,3.); k*=1.+.06*sin(g*3.1416)*(1.-g); if(t<=0.) k=0.; give(aM+(aP-aM)*k,aX*k,aY*k,1.,1.); return; }
  t=max(t,0.)*${FLOAT.toFixed(3)}; float s=aR.x,own=aR.y,loose=smoothstep(0.,2.6,t-aT.y),tr=ease(t,.9); vec3 d=path(t,s,aM),r=aP-aM; float w=(.18+.5*h(s*4.3))*tr; vec3 K=axis(s); r=spin(r,K,w); vec3 x=spin(aX,K,w),y=spin(aY,K,w);
  if(loose>0.){ float u=max(t-aT.y,0.),a=ease(u,.9)*mix(.7,2.7,h(own*6.1))*(h(own*8.3)<.5?-1.:1.); vec3 k=axis(own*1.31); x=spin(x,k,a); y=spin(y,k,a); vec3 o=path(u,own,aM)-path(u,s,aM); d+=o*.62+normalize(r+vec3(0.,0.,1e-4))*(.10*(1.-exp(-u*.7))); }
  vec3 p=aM+r+d; float fade=1.-smoothstep(26.,46.,(p.y-aM.y)/(1.+max(aM.y-3.,0.)*.115)); if(fade<=0.||aC.w*255.>2.5&&t>0.){ gl_Position=vec4(9.,9.,9.,1.); return; } give(p,x,y,fade,1.); }`, frag(true));
function frag(fly) { return `flat in vec4 vC; flat in vec3 vN; in vec2 vU; flat in float vD; flat in vec2 vA; flat in float vS; out vec4 o; uniform sampler2D uDeep; uniform highp sampler2D uHeads; uniform vec4 uView; uniform vec2 uCan; uniform float uPass;
const vec3 SUN=vec3(${cam.sun.map(v => v.toFixed(5)).join(',')});
vec3 dev(vec3 x){ x*=.80; vec3 y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); y=y*.55+.45*(1.-exp(-x*1.25)); return pow(clamp(y,0.,1.),vec3(1./2.2)); }
float open(vec2 s){ return step(vD*.985-.035,exp(texelFetch(uDeep,ivec2(clamp(s,vec2(0.),vec2(${W - 1}.,${H - 1}.))),0).r*${Math.log(60).toFixed(6)})+(texelFetch(uDeep,ivec2(clamp(s,vec2(0.),vec2(${W - 1}.,${H - 1}.))),0).r>.995?1e5:0.)); }
void main(){ int t=int(vA.y+.5); vec2 q=vU; float d=t==0||t==3?length(q)-1.:t==1?max(abs(q.x),abs(q.y))-1.:max(abs(q.x)*2.+q.y-1.,-q.y-1.)*.6; float w=max(fwidth(d),1e-4),a=clamp(.5-d/w,0.,1.)*vA.x; if(t==3) a=smoothstep(0.,-.75,d)*.34; if(a<=${fly ? '.12' : '.003'}) discard;
  vec2 s=(vec2(gl_FragCoord.x,uCan.y-gl_FragCoord.y)-uView.xy)/uView.z; if(vD<56.){ vec2 b=s-.5,f=fract(b); a*=mix(mix(open(b),open(b+vec2(1.,0.)),f.x),mix(open(b+vec2(0.,1.)),open(b+vec2(1.))  ,f.x),f.y); if(a<=.003) discard; }
  ${fly ? `{ float z=texelFetch(uHeads,ivec2(gl_FragCoord.xy),0).r*2.-1.,g=${(2 * FARZ * NEAR / (FARZ - NEAR)).toFixed(8)}/(${((FARZ + NEAR) / (FARZ - NEAR)).toFixed(8)}-z); if(g<vD*.99-.02) discard; }` : ''}
  if(uPass>.5){ if(a<.5||t==3) discard; o=vec4(1.); return; }
  if(t==3){ o=vec4(vec3(.03,.02,.03)*a,a); return; }
  vec3 n=vN; float f=1.; if(n.y>0.) { n=-n; } float l=dot(n,SUN); vec3 c=vC.rgb*vC.rgb, sky=mix(vec3(.62,.66,.52),vec3(.92,1.08,1.36),n.z*.5+.5)*.62;
  vec3 L=c*(sky+vec3(2.5,2.34,2.06)*max(l,0.))+c*sqrt(c)*vec3(2.0,1.8,1.45)*max(-l,0.)*.75;
  float fog=1.-exp(-max(vD-25.,0.)/1500.); L=mix(L,vec3(.736,.856,1.03),fog); float y=dot(L,vec3(.2126,.7152,.0722)); L=max(vec3(0.),mix(vec3(y),L,1.10)); o=vec4(dev(L)*a,a); }`; }
const paper = program(`uniform vec4 uView; uniform vec2 uCan; out vec2 vT; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(p*2.-1.,0.,1.); vT=(vec2(p.x,1.-p.y)*uCan-uView.xy)/uView.z/vec2(${W}.,${H}.); }`, `in vec2 vT; out vec4 o; uniform sampler2D uPlate,uFlowers; void main(){ vec4 f=texelFetch(uFlowers,ivec2(gl_FragCoord.xy),0); o=vec4(texture(uPlate,vT,-.6).rgb*(1.-f.a)+f.rgb,1.); }`);

const tex = (unit, src, filter, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); src && gl.texImage2D(gl.TEXTURE_2D, 0, mip ? gl.RGBA8 : gl.R8, mip ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
tex(0, plate, gl.LINEAR, true); tex(1, deep, gl.NEAREST); plate.close?.(); deep.close?.();
const SH = ceil(N / 256), state = new Uint8Array(256 * SH); tex(2, null, gl.NEAREST); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, SH, 0, gl.RED, gl.UNSIGNED_BYTE, state);
const fbT = tex(3, null, gl.NEAREST), fbD = tex(4, null, gl.NEAREST), fb = gl.createFramebuffer();
const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const ptr = (l, n, t, norm, st, o) => { gl.enableVertexAttribArray(l); t === gl.UNSIGNED_INT ? gl.vertexAttribIPointer(l, n, t, st, o) : gl.vertexAttribPointer(l, n, t, norm, st, o); gl.vertexAttribDivisor(l, 1); };
const attrs = (b, st) => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); ptr(1, 3, gl.FLOAT, false, st, 0); ptr(2, 3, gl.FLOAT, false, st, 12); ptr(3, 3, gl.FLOAT, false, st, 24); ptr(4, 4, gl.UNSIGNED_BYTE, true, st, 36); ptr(5, 1, gl.UNSIGNED_INT, false, st, 40); ptr(6, 3, gl.FLOAT, false, st, 44); };
const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); const vaS = gl.createVertexArray(); gl.bindVertexArray(vaS); attrs(sb, ST);
// what is in the air: a ring of places, the oldest one is used again
const CAP = 36000, FT = ST + 32, air = new ArrayBuffer(CAP * FT), a32 = new Float32Array(air), a8 = new Uint8Array(air), db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, air.byteLength, gl.DYNAMIC_DRAW); const vaD = gl.createVertexArray(); gl.bindVertexArray(vaD); attrs(db, FT); ptr(7, 4, gl.FLOAT, false, FT, ST); ptr(8, 4, gl.FLOAT, false, FT, ST + 16); const none = gl.createVertexArray();
let head = 0, used = 0, until = 0, now = 0, view = [0, 0, 1, 0], CW = 0, CH = 0, stale = true, last = 0, running = false;

function size() { const r = min(devicePixelRatio || 1, 2), w = max(1, Math.round(innerWidth * r)), h = max(1, Math.round(innerHeight * r)); if (w === CW && h === CH) return; CW = canvas.width = w; CH = canvas.height = h; const s = max(w / W, h / H); view = [(w - W * s) / 2, (h - H * s) * .5, s, 0];
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, fbT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, fbD); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbT, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, fbD, 0); stale = true; box = null; }
const use = (g, o = {}) => { gl.useProgram(g.p); const u = g.u; u.uView && gl.uniform4f(u.uView, ...view); u.uCan && gl.uniform2f(u.uCan, CW, CH); u.uPx && gl.uniform1f(u.uPx, 1 / (F * view[2])); for (const [k, v] of [['uPlate', 0], ['uDeep', 1], ['uState', 2], ['uFlowers', 3], ['uHeads', 4]]) u[k] && gl.uniform1i(u[k], v); for (const k in o) u[k] && gl.uniform1f(u[k], o[k]); };
let box = null;                                                            // the part of the screen where a flower has just left
function flowers() {                                                       // draws every flower that is still standing, once. Afterwards it is only a picture
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, CW, CH); if (box) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...box); } gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(vaS);
  use(still, { uPass: 0 }); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total);
  use(still, { uPass: 1 }); gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total); gl.colorMask(true, true, true, true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.depthMask(false); stale = false; box = null;
}
function draw() {
  size(); if (stale) flowers(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, CW, CH); gl.disable(gl.BLEND); gl.bindVertexArray(none); use(paper); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (used && now < until) { gl.bindVertexArray(vaD); use(flying, { uPass: 0, uT: now }); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); }
}

// ---------------------------------------------------------------- letting go
const back = [], opening = [];                                             // where a new flower is on its way: [when, number]
const touch = (i, v) => { state[i] = v; gl.activeTexture(gl.TEXTURE2); gl.texSubImage2D(gl.TEXTURE_2D, 0, i & 255, i >> 8, 1, 1, gl.RED, gl.UNSIGNED_BYTE, state, i); stale = true; const r = (sr[i] * 2.2 + 3) * view[2] + 3, x = sx[i] * view[2] + view[0], y = CH - (sy[i] * view[2] + view[1]), a = max(0, floor(x - r)), b = max(0, floor(y - r)), c = min(CW, ceil(x + r)), d = min(CH, ceil(y + r)); if (fresh || c <= a || d <= b) return; if (!box) box = [a, b, c - a, d - b]; else { const X = min(box[0], a), Y = min(box[1], b); box = [X, Y, max(box[0] + box[2], c) - X, max(box[1] + box[3], d) - Y]; } };
let fresh = true;
function lift(i, grow) {
  const n = from[i + 1] - from[i], s = random() * 97 + 1, whole = random() < .45, sep = whole ? 2 + random() * 7 : 0; let lo = CAP, hi = 0;
  for (let j = 0; j < n; j++) { const o = head * FT, src = (from[i] + j) * ST; a8.set(u8.subarray(src, src + ST), o); const q = (o + ST) / 4; if (grow) { a32[q] = now + j / n * .5; a32[q + 1] = 2.4; a32[q + 2] = 0; a32[q + 3] = -1; } else { const y = f32[src / 4 + 1]; a32[q] = now + (whole ? 0 : random() * .75 * (y < 15 ? 1 : .3)); a32[q + 1] = sep; a32[q + 2] = 0; a32[q + 3] = 1; } a32[q + 4] = s; a32[q + 5] = random() * 97 + 1; lo = min(lo, head); hi = max(hi, head); head = (head + 1) % CAP; used = max(used, head || CAP); if (!head || j === n - 1) { gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferSubData(gl.ARRAY_BUFFER, lo * FT, a8, lo * FT, (hi - lo + 1) * FT); lo = CAP; hi = 0; } }
  until = max(until, now + (grow ? 4 : 75 / FLOAT));
}
const GR = 64, grid = new Map(); for (let i = 0; i < N; i++) { const k = floor(sx[i] / GR) + floor(sy[i] / GR) * 1000; let g = grid.get(k); g ? g.push(i) : grid.set(k, [i]); }
function blow(X, Y) {                                                      // everything near the cursor comes loose
  const r = devicePixelRatio ? CW / innerWidth : 1, x = (X * r - view[0]) / view[2], y = (Y * r - view[1]) / view[2], R = TOUCH * r / view[2], G = ceil((R + 130) / GR); let any = false;
  for (let b = -G; b <= G; b++) for (let a = -G; a <= G; a++) { const g = grid.get(floor(x / GR) + a + (floor(y / GR) + b) * 1000); if (g) for (const i of g) if (!state[i] && hypot(sx[i] - x, sy[i] - y) < R + sr[i] * .55) { lift(i); touch(i, 255); if (REGROW[1]) back.push([now + REGROW[0] + random() * (REGROW[1] - REGROW[0]), i]); any = true; } }
  if (any) wake();
}
let down = null; const move = e => { if (!down) return; for (const c of (e.getCoalescedEvents?.() || []).concat(e)) { const d = hypot(c.clientX - down[0], c.clientY - down[1]), n = max(1, ceil(d / (TOUCH * .7))); for (let i = 1; i <= n; i++) blow(down[0] + (c.clientX - down[0]) * i / n, down[1] + (c.clientY - down[1]) * i / n); down = [c.clientX, c.clientY]; } };
canvas.addEventListener('pointerdown', e => { if (e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch { } down = [e.clientX, e.clientY]; blow(...down); }); canvas.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, () => { down = null; });

// ---------------------------------------------------------------- time only runs while something is in the air
let alarm = 0; const wake = () => { if (running) return; running = true; last = 0; requestAnimationFrame(loop); };
function tick(dt) { now += dt;
  for (let k = back.length - 1; k >= 0; k--) if (back[k][0] < now) { const i = back[k][1]; back.splice(k, 1); lift(i, true); opening.push([now + 3.0, i]); }
  for (let k = opening.length - 1; k >= 0; k--) if (opening[k][0] < now) { touch(opening[k][1], 0); opening.splice(k, 1); } }
function loop(t) { if (window.STILL) { running = false; return; } const dt = last ? min(.05, (t - last) / 1000) : .016; last = t; tick(dt); draw(); if (now < until || opening.length || stale) return requestAnimationFrame(loop); running = false;
  if (back.length) { clearTimeout(alarm); const w = Math.min(...back.map(b => b[0])) - now; alarm = setTimeout(() => { now += w; wake(); }, w * 1000 + 30); } }
addEventListener('resize', () => { if (!running) draw(); });
draw(); fresh = false; canvas.classList.add('on');
window.MEADOW = { blow, tick, draw, get now() { return now; }, N, total, state, get used() { return used; }, sx, sy, view: () => view, back };
}
