/* The meadow. You stand in it and look around, through a fisheye. The picture (field, stems, hills, sky) goes all the way round and never moves.
   The flowers stand in front of it, made of flat shapes, and stay exactly where they are until you touch them. */
/* ---------- Change these ---------- */
const REACH   = .24;   // how much of the ground a click covers, in metres. The further away you click, the smaller that is on the screen
const FLOAT   = 1.0;   // how fast they float away. 2 is twice as fast
const REGROW  = [55, 100];  // after how many seconds a new flower opens where one has left. [0, 0]: never
const WIDE    = 128;   // how much you see from left to right, in degrees. More bends the horizon more
const CLOSER  = 2.3;   // how far you can go in
/* ---------------------------------- */
import { KINDS } from './flowers.js?v=2';
const canvas = document.getElementById('meadow'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = () => { document.body.classList.add('plain'); canvas.remove(); };
if (!gl) fail(); else main().catch(e => { console.error(e); fail(); });

async function main() {
const { sin, cos, tan, atan, atan2, min, max, abs, sqrt, exp, log, PI, random, floor, ceil, hypot, round } = Math, TAU = PI * 2, DEG = PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const here = import.meta.url, file = async n => { const r = await fetch(new URL(n, here)); if (!r.ok) throw Error(n); return r; }, V = '?v=2', small = min(screen.width, screen.height) < 600;
const cam = await (await file('camera.json' + V)).json(), { width: W, height: H, tiles: T, margin: MG, ppd: P, rings: RINGS } = cam, TW = W / T, EZ = cam.eye;
const picture = async (n, half) => { const b = await (await file(n + V)).blob(), o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; if (half) { o.resizeWidth = (TW + 2 * MG) / 2; o.resizeHeight = H / 2; o.resizeQuality = 'high'; } return createImageBitmap(b, o); };
const list5 = [...Array(T).keys()], [raw, ...pics] = await Promise.all([file('flowers.bin' + V).then(r => r.arrayBuffer()), ...list5.map(i => picture(`field-${i}.webp`, small)), ...list5.map(i => picture(`depth-${i}.webp`))]);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- all flowers: ring after ring, the furthest first
const RB = 14, N = raw.byteLength / RB, dv = new DataView(raw), az = new Float32Array(N), el = new Float32Array(N), ds = new Float32Array(N), ra = new Float32Array(N), from = new Uint32Array(N + 1), kd = new Uint8Array(N);
const lin = h => { const v = parseInt(h, 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, PAL = KINDS.map(k => k.colours.map(c => c.split(' ').map(h => [h.slice(0, 2), h.slice(2, 4), h.slice(4, 6)].map(lin))));
const DETAIL = [10, 32, 110]; let total = 0;
for (let i = 0; i < N; i++) { const o = i * RB; az[i] = dv.getUint16(o, true) / 65535 * 360 - 180; el[i] = dv.getUint16(o + 2, true) / 65535 * 90 - 80; const d = ds[i] = .3 * 2500 ** (dv.getUint16(o + 4, true) / 65535), k = KINDS[kd[i] = dv.getUint8(o + 11)]; from[i] = total; total += d < DETAIL[0] ? k.full.length : d < DETAIL[1] ? k.few.length : d < DETAIL[2] ? 2 : 2; } from[N] = total;
// one shape: middle 3, x 3, y 3 (floats), colour 4 bytes, flower number, middle of the flower 3
const ST = 56, buf = new ArrayBuffer(total * ST), f32 = new Float32Array(buf), u8 = new Uint8Array(buf), u32 = new Uint32Array(buf), enc = v => max(0, min(255, round(255 * sqrt(max(0, v)))));
{
  const tmp = [], ord = [], key = [], Z3 = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const o = i * RB, d = ds[i], ce = cos(el[i] * DEG), ta = sin(az[i] * DEG), tb = cos(az[i] * DEG), x = ta * ce * d, y = tb * ce * d, z = EZ + sin(el[i] * DEG) * d, kn = kd[i], r = dv.getUint16(o + 6, true) / 1e4, a = dv.getUint8(o + 12) / 255 * TAU, tint = dv.getUint8(o + 13) / 255, K = KINDS[kn]; ra[i] = r / d / DEG;
    const pals = PAL[kn], pal = pals[min(pals.length - 1, floor(tint * pals.length))], light = .92 + rnd() * .14;
    if (d >= DETAIL[1]) {                                                  // far away: a few plain shapes
      const [t, c] = K.one, e = r * .82, tl = K.tall || 1, put = (j, near, s, col, X, Z) => { const q = (from[i] + j) * ST / 4, sw = e * s * (tl > 1 ? .55 : 1), sh = e * s * (tl > 1 ? 1.25 : 1); f32[q] = x + tb * X * r - ta * near; f32[q + 1] = y - ta * X * r - tb * near; f32[q + 2] = z + Z * r; f32[q + 3] = tb * sw; f32[q + 4] = -ta * sw; f32[q + 5] = 0; f32[q + 6] = -ta * .25 * sh; f32[q + 7] = -tb * .25 * sh; f32[q + 8] = sh * .92; const b = (q + 9) * 4; for (let g = 0; g < 3; g++) u8[b + g] = enc(col[g] * light); u8[b + 3] = t; u32[q + 10] = i; f32[q + 11] = x; f32[q + 12] = y; f32[q + 13] = z; };
      if (d < DETAIL[2]) { put(0, 0, .62, pal[c], rnd() * 2.6 - 1.3, .5 + rnd() * .8); put(1, .1, .86, pal[c], 0, 0); } else for (let j = 0; j < 2; j++) put(j, j * .05, .50 + rnd() * .30, pal[c], j ? rnd() * 4.0 - 2.0 : 0, j ? rnd() * 1.6 - .8 : 0); continue;
    }
    // the flower's own directions: n is where it looks
    let n0 = dv.getInt8(o + 8), n1 = dv.getInt8(o + 9), n2 = dv.getInt8(o + 10); { const l = hypot(n0, n1, n2); n0 /= l; n1 /= l; n2 /= l; } let X0, X1, X2; if (abs(n2) > .95) { X0 = 0; X1 = -n2; X2 = n1; } else { X0 = -n1; X1 = n0; X2 = 0; } { const l = hypot(X0, X1, X2); X0 /= l; X1 /= l; X2 /= l; } const Y0 = n1 * X2 - n2 * X1, Y1 = n2 * X0 - n0 * X2, Y2 = n0 * X1 - n1 * X0, ca = cos(a), sa = sin(a), A0 = X0 * ca + Y0 * sa, A1 = X1 * ca + Y1 * sa, A2 = X2 * ca + Y2 * sa, B0 = Y0 * ca - X0 * sa, B1 = Y1 * ca - X1 * sa, B2 = Y2 * ca - X2 * sa;
    const list = d < DETAIL[0] ? K.full : K.few, m = list.length, ex = -x / d, ey = -y / d, ez = (EZ - z) / d, sorted = K.up || n0 * ex + n1 * ey + n2 * ez < .2; ord.length = m; for (let j = 0; j < m; j++) { ord[j] = j; if (sorted) { const p = list[j].p; key[j] = (A0 * p[0] + B0 * p[1] + n0 * p[2]) * ex + (A1 * p[0] + B1 * p[1] + n1 * p[2]) * ey + (A2 * p[0] + B2 * p[1] + n2 * p[2]) * ez; } } if (sorted) ord.sort((g, h) => key[g] - key[h]);
    for (let j = 0; j < m; j++) { const s = list[ord[j]], q = (from[i] + j) * ST / 4, col = pal[s.c] || Z3, l2 = light * s.l * (1 + (rnd() - .5) * .07); f32[q + 11] = x; f32[q + 12] = y; f32[q + 13] = z; for (let v = 0; v < 3; v++) { const p = v ? v > 1 ? s.y : s.x : s.p, g = q + v * 3; f32[g] = (A0 * p[0] + B0 * p[1] + n0 * p[2]) * r + (v ? 0 : x); f32[g + 1] = (A1 * p[0] + B1 * p[1] + n1 * p[2]) * r + (v ? 0 : y); f32[g + 2] = (A2 * p[0] + B2 * p[1] + n2 * p[2]) * r + (v ? 0 : z); } const b = (q + 9) * 4; u8[b] = enc(col[0] * l2); u8[b + 1] = enc(col[1] * l2); u8[b + 2] = enc(col[2] * l2); u8[b + 3] = s.t; u32[q + 10] = i; }
  }
}

// ---------------------------------------------------------------- drawing
const shader = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
const program = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, v)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
const NEAR = .3, FARZ = 4000, QA = ((FARZ + NEAR) / (FARZ - NEAR)).toFixed(8), QB = (2 * FARZ * NEAR / (FARZ - NEAR)).toFixed(8), HEAD = `uniform vec3 uFw,uRt,uUp; uniform vec2 uCan; uniform float uFoc; const float EZ=${EZ.toFixed(5)}; `;
const VIEW = HEAD + `vec4 onto(vec3 p){ p.z-=EZ; float d=length(p),w=d+dot(p,uFw); return vec4(dot(p,uRt)*uFoc*4./uCan.x,dot(p,uUp)*uFoc*4./uCan.y,(${QA}-${QB}/d)*w,w); }`, LENS = `vec3 lens(vec2 s){ s/=2.*uFoc; return uFw*(1.-dot(s,s))+uRt*2.*s.x+uUp*2.*s.y; } `;
const ATT = `layout(location=0) in vec2 aQ; layout(location=1) in vec3 aP; layout(location=2) in vec3 aX; layout(location=3) in vec3 aY; layout(location=4) in vec4 aC; layout(location=5) in uint aI; layout(location=6) in vec3 aM;`;
const LOOK = `flat out vec4 vC; flat out vec3 vN; out vec2 vU; flat out vec2 vD; flat out vec2 vA; flat out vec3 vV;
void give(vec3 p,vec3 x,vec3 y,float a){ vec3 v=p-vec3(0.,0.,EZ); float d=length(v),z=d+dot(v,uFw); if(z<.30*d){ gl_Position=vec4(9.,9.,9.,1.); return; } float lx=length(x),ly=length(y),w=d*z/d*.5/uFoc; vec2 e=1.+1.6*w/max(vec2(lx,ly),1e-5); vU=aQ*e; vC=aC; vN=cross(x,y)/max(lx*ly,1e-9); vD=vec2(d,d); vV=v; vA=vec2(a,aC.w*255.); gl_Position=onto(p+x*vU.x+y*vU.y); }`;
const still = program(`${VIEW}${ATT} uniform highp sampler2D uState; ${LOOK} void main(){ int i=int(aI); if(texelFetch(uState,ivec2(i&511,i>>9),0).r>.5){ gl_Position=vec4(9.,9.,9.,1.); return; } give(aP,aX,aY,1.); }`, frag(false));
const flying = program(`${VIEW}${ATT} layout(location=7) in vec4 aT; layout(location=8) in vec4 aR; uniform float uT; ${LOOK}
float h(float n){ return fract(sin(n)*43758.5453); }
vec3 spin(vec3 v,vec3 k,float a){ float c=cos(a); return v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c); }
vec3 axis(float s){ float z=h(s*1.7)*2.-1.,a=h(s*2.9)*6.2832,r=sqrt(1.-z*z); return vec3(cos(a)*r,sin(a)*r,z); }
float ease(float t,float b){ return t-b*(1.-exp(-t/b)); }                                                          // starts slowly, then keeps going
vec3 path(float t,float s,vec3 p){                                                                                   // where the air takes something that light: up, and away from you
  float g=length(p.xy),far=1.+max(g-3.,0.)*.115,el=mix(.13,.47,pow(h(s*3.1),1.3)),az=(h(s*5.3)-.5)*.75+.10,e=ease(t,1.5),run=.135*pow(e,1.5)*mix(.75,1.3,h(s*7.7)),k=1.-exp(-t*.55); vec3 r=vec3(p.xy/max(g,.01),0.),d=vec3(r.y,-r.x,0.);
  vec3 o=(d*sin(az)*cos(el)+r*cos(az)*cos(el)+vec3(0.,0.,sin(el)))*run*far; o.z+=(.50+.50*h(s*9.1))*(1.-exp(-e/3.0))*sqrt(far);
  float q=p.x*.8+p.y*.5+h(s)*2.6; o+=(d*(sin(t*.92+q)*.13+sin(t*.37+q*1.7)*.22)+r*cos(t*.61+q)*.12+vec3(0.,0.,sin(t*.78+q*1.3)*.055))*k*k*(1.+run*.10)*sqrt(far); return o; }
void main(){ float t=uT-aT.x; if(aT.w<0.){                                                                          // a new flower opens
    float g=clamp((uT-aT.x)/aT.y,0.,1.),k=1.-pow(1.-g,3.); k*=1.+.06*sin(g*3.1416)*(1.-g); if(t<=0.) k=0.; if(g>=1.&&uT-aT.x>aT.y+.6){ gl_Position=vec4(9.,9.,9.,1.); return; } give(aM+(aP-aM)*k,aX*k,aY*k,1.); return; }
  t=max(t,0.)*${FLOAT.toFixed(3)}; float s=aR.x,own=aR.y,loose=smoothstep(0.,2.6,t-aT.y),tr=ease(t,.9),g=length(aM.xy); vec3 d=path(t,s,aM),r=aP-aM; float w=(.18+.5*h(s*4.3))*tr; vec3 K=axis(s); r=spin(r,K,w); vec3 x=spin(aX,K,w),y=spin(aY,K,w);
  if(loose>0.){ float u=max(t-aT.y,0.),a=ease(u,.9)*mix(.7,2.7,h(own*6.1))*(h(own*8.3)<.5?-1.:1.); vec3 k=axis(own*1.31); x=spin(x,k,a); y=spin(y,k,a); vec3 o=path(u,own,aM)-path(u,s,aM); d+=o*.62+normalize(r+vec3(0.,0.,1e-4))*(.10*(1.-exp(-u*.7))); }
  vec3 p=aM+r+d; float fade=1.-smoothstep(26.,46.,(length(p.xy)-g)/(1.+max(g-3.,0.)*.115)); if(fade<=0.||aC.w*255.>2.5&&t>0.){ gl_Position=vec4(9.,9.,9.,1.); return; } give(p,x,y,fade); }`, frag(true));
function frag(fly) { return `flat in vec4 vC; flat in vec3 vN; in vec2 vU; flat in vec2 vD; flat in vec2 vA; flat in vec3 vV; out vec4 o; uniform sampler2DArray uDeep; uniform highp sampler2D uHeads; uniform float uPass; ${HEAD}
${LENS}const vec3 SUN=vec3(${cam.sun.map(v => v.toFixed(5)).join(',')});
vec3 dev(vec3 x){ x*=.80; vec3 y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); y=y*.55+.45*(1.-exp(-x*1.25)); return pow(clamp(y,0.,1.),vec3(1./2.2)); }
float open(ivec2 s){ if(s.y<0||s.y>=${(cam.depthTop - cam.bottom) * P}) return 1.; int x=(s.x+${W})%${W},l=x/${TW}; float r=texelFetch(uDeep,ivec3(x-l*${TW}+${MG},s.y,l),0).r; return r>.995?1.:step(vD.x*.985-.035,exp(r*${log(60).toFixed(6)})); }
void main(){ int t=int(vA.y+.5); vec2 q=vU; float d=t==0||t==3?length(q)-1.:t==1?max(abs(q.x),abs(q.y))-1.:max(abs(q.x)*2.+q.y-1.,-q.y-1.)*.6; float w=max(fwidth(d),1e-4),a=clamp(.5-d/w,0.,1.)*vA.x; if(t==3) a=smoothstep(0.,-.75,d)*.34; if(a<=${fly ? '.12' : '.003'}) discard;
  if(vD.x<56.){ vec3 v=lens(gl_FragCoord.xy-uCan*.5); vec2 s=vec2(degrees(atan(v.x,v.y))-(${cam.left.toFixed(1)}),${cam.depthTop.toFixed(1)}-degrees(atan(v.z,length(v.xy))))*${P.toFixed(1)}-.5,f=fract(s); ivec2 b=ivec2(floor(s)); a*=mix(mix(open(b),open(b+ivec2(1,0)),f.x),mix(open(b+ivec2(0,1)),open(b+ivec2(1)),f.x),f.y); if(a<=.003) discard; }
  ${fly ? `{ float z=texelFetch(uHeads,ivec2(gl_FragCoord.xy),0).r*2.-1.,g=${QB}/(${QA}-z); if(g<vD.y*.99-.02) discard; }` : ''}
  if(uPass>.5){ if(a<.5||t==3) discard; o=vec4(1.); return; }
  if(t==3){ o=vec4(vec3(.03,.02,.03)*a,a); return; }
  vec3 n=vN; if(dot(n,vV)>0.) n=-n; float l=dot(n,SUN); vec3 c=vC.rgb*vC.rgb, sky=mix(vec3(.62,.66,.52),vec3(.92,1.08,1.36),n.z*.5+.5)*.62;
  vec3 L=c*(sky+vec3(2.5,2.34,2.06)*max(l,0.))+c*sqrt(c)*vec3(2.0,1.8,1.45)*max(-l,0.)*.75;
  float fog=1.-exp(-max(vD.x-25.,0.)/1500.); L=mix(L,vec3(.736,.856,1.03),fog); float y=dot(L,vec3(.2126,.7152,.0722)); L=max(vec3(0.),mix(vec3(y),L,1.10)); o=vec4(dev(L)*a,a); }`; }
const paper = program(`void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0.,1.); }`, `out vec4 o; uniform sampler2DArray uPlate; uniform sampler2D uFlowers; uniform float uLod; ${HEAD}${LENS} void main(){ vec4 f=texelFetch(uFlowers,ivec2(gl_FragCoord.xy),0); vec3 v=lens(gl_FragCoord.xy-uCan*.5); float x=mod((degrees(atan(v.x,v.y))-(${cam.left.toFixed(1)}))*${P.toFixed(1)},${W}.),y=(${cam.top.toFixed(1)}-degrees(atan(v.z,length(v.xy))))*${P.toFixed(1)},l=min(floor(x/${TW}.),${T - 1}.); o=vec4(textureLod(uPlate,vec3((x-l*${TW}.+${MG}.)/${TW + 2 * MG}.,y/${H}.,l),uLod).rgb*(1.-f.a)+f.rgb,1.); }`);

const params = (t, a, b) => { gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, a); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, b); gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
const stack = (unit, p, f, mip) => { const t = gl.TEXTURE_2D_ARRAY, w = p[0].width, h = p[0].height; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(t, gl.createTexture()); gl.texStorage3D(t, mip ? 4 : 1, f, w, h, p.length); p.forEach((q, i) => { gl.texSubImage3D(t, 0, 0, 0, i, w, h, 1, mip ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, q); q.close?.(); }); params(t, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST, mip ? gl.LINEAR : gl.NEAREST); if (mip) gl.generateMipmap(t); };
stack(0, pics.slice(0, T), gl.RGBA8, true); stack(1, pics.slice(T), gl.R8, false);
const flat = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); params(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST); return t; };
const SH = ceil(N / 512), state = new Uint8Array(512 * SH); flat(2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, SH, 0, gl.RED, gl.UNSIGNED_BYTE, state);
const fbT = flat(3), fbD = flat(4), fb = gl.createFramebuffer();
const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const ptr = (l, n, t, norm, st, o) => { gl.enableVertexAttribArray(l); t === gl.UNSIGNED_INT ? gl.vertexAttribIPointer(l, n, t, st, o) : gl.vertexAttribPointer(l, n, t, norm, st, o); gl.vertexAttribDivisor(l, 1); };
const point = (b, st, o) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); ptr(1, 3, gl.FLOAT, false, st, o); ptr(2, 3, gl.FLOAT, false, st, o + 12); ptr(3, 3, gl.FLOAT, false, st, o + 24); ptr(4, 4, gl.UNSIGNED_BYTE, true, st, o + 36); ptr(5, 1, gl.UNSIGNED_INT, false, st, o + 40); ptr(6, 3, gl.FLOAT, false, st, o + 44); }, attrs = (b, st) => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); point(b, st, 0); };
const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); const vaS = gl.createVertexArray(); gl.bindVertexArray(vaS); attrs(sb, ST);
// what is in the air: a ring of places, the oldest one is used again
const CAP = 36000, FT = ST + 32, air = new ArrayBuffer(CAP * FT), a32 = new Float32Array(air), a8 = new Uint8Array(air), db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, air.byteLength, gl.DYNAMIC_DRAW); const vaD = gl.createVertexArray(); gl.bindVertexArray(vaD); attrs(db, FT); ptr(7, 4, gl.FLOAT, false, FT, ST); ptr(8, 4, gl.FLOAT, false, FT, ST + 16); const none = gl.createVertexArray();
let head = 0, used = 0, until = 0, now = 0, CW = 0, CH = 0, stale = true, deepStale = true, last = 0, running = false;

// ---------------------------------------------------------------- where you look: to the side, up and down, and how close
const START = -14 * DEG, aim = { yaw: 0, pit: START, zoom: 1 }, look = { ...aim }, B = { f: [0, 1, 0], r: [1, 0, 0], u: [0, 0, 1], foc: 1000 };
const base = () => max(CW / 4 / tan(WIDE / 4 * DEG), CH / 4 / tan(20.7 * DEG));                                                   // so that the picture always fills the window
function hold(a) { a.zoom = clamp(a.zoom, 1, CLOSER); const v = 2 * atan(CH / 4 / (base() * a.zoom)); a.pit = clamp(a.pit, max((cam.bottom + .6) * DEG + v, -30 * DEG), -7 * DEG); return a; }
function stand() { const { yaw: y, pit: p } = look, s = sin(y), c = cos(y), S = sin(p), C = cos(p); B.f = [s * C, c * C, S]; B.r = [c, -s, 0]; B.u = [-s * S, -c * S, C]; B.foc = base() * look.zoom; }
const ray = (x, y) => { x /= 2 * B.foc; y /= 2 * B.foc; const k = 1 - x * x - y * y; return [0, 1, 2].map(i => B.f[i] * k + 2 * (B.r[i] * x + B.u[i] * y)); };
function size() { const r = min(devicePixelRatio || 1, 2), w = max(1, round(innerWidth * r)), h = max(1, round(innerHeight * r)); if (w === CW && h === CH) return; CW = canvas.width = w; CH = canvas.height = h;
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, fbT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, fbD); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbT, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, fbD, 0); hold(aim); hold(look); stand(); stale = deepStale = true; box = null; }
const use = (g, o = {}) => { gl.useProgram(g.p); const u = g.u; u.uFw && gl.uniform3f(u.uFw, ...B.f); u.uRt && gl.uniform3f(u.uRt, ...B.r); u.uUp && gl.uniform3f(u.uUp, ...B.u); u.uFoc && gl.uniform1f(u.uFoc, B.foc); u.uCan && gl.uniform2f(u.uCan, CW, CH); for (const [k, v] of [['uPlate', 0], ['uDeep', 1], ['uState', 2], ['uFlowers', 3], ['uHeads', 4]]) u[k] && gl.uniform1i(u[k], v); for (const k in o) u[k] && gl.uniform1f(u[k], o[k]); };
function rows() {                                                          // only the slices of every ring that are in view
  const L = RINGS.length - 1, y = look.yaw; let lo = 0, hi = 0; for (let i = -6; i <= 6; i++) for (const [px, py] of [[i / 12 * CW, CH / 2], [i / 12 * CW, -CH / 2], [CW / 2, i / 12 * CH], [-CW / 2, i / 12 * CH]]) { const v = ray(px, py); let a = atan2(v[0], v[1]) - y; a = atan2(sin(a), cos(a)); lo = min(lo, a); hi = max(hi, a); }
  const a = floor(((y + lo) / DEG + 177) / 5), b = floor(((y + hi) / DEG + 183) / 5), all = b - a >= 71, A = ((a % 72) + 72) % 72, Z = A + b - a, part = all ? [[0, 72]] : Z > 71 ? [[A, 72], [0, Z - 71]] : [[A, Z + 1]];
  RINGS.forEach((r, i) => { for (const [s, e] of i >= L - 1 ? [[0, 72]] : part) if (r[e] > r[s]) { point(sb, ST, from[r[s]] * ST); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, from[r[e]] - from[r[s]]); } });
}
let box = null;                                                            // the part of the screen where a flower has just left
function flowers(deep) {                                                   // draws every flower that is still standing. As long as nobody moves it is only a picture
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, CW, CH); if (box) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...box); } gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.bindVertexArray(vaS);
  if (stale) { gl.clear(gl.COLOR_BUFFER_BIT); use(still, { uPass: 0 }); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); rows(); gl.disable(gl.BLEND); }
  if (deep) { gl.disable(gl.SCISSOR_TEST); if (box && !deepAll) gl.enable(gl.SCISSOR_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); use(still, { uPass: 1 }); gl.colorMask(false, false, false, false); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); rows(); gl.colorMask(true, true, true, true); gl.disable(gl.DEPTH_TEST); deepStale = false; deepAll = false; } else if (stale) deepStale = deepAll = true;
  gl.disable(gl.SCISSOR_TEST); gl.depthMask(false); stale = false; box = null;
}
let deepAll = true;
function draw() {
  size(); const fly = used && now < until; if (stale || fly && deepStale) flowers(fly && (deepStale || stale)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, CW, CH); gl.disable(gl.BLEND); gl.bindVertexArray(none); use(paper, { uLod: max(0, Math.log2(P / DEG / B.foc * (small ? .5 : 1)) - .55) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (fly) { gl.bindVertexArray(vaD); use(flying, { uPass: 0, uT: now }); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); }
}

// ---------------------------------------------------------------- letting go
const back = [], opening = [], heard = [];                                 // where a new flower is on its way: [when, number]. heard: what sound/meadow.js still has to play
const onto = (a, e) => { const x = sin(a * DEG) * cos(e * DEG), y = cos(a * DEG) * cos(e * DEG), z = sin(e * DEG), w = 1 + x * B.f[0] + y * B.f[1] + z * B.f[2]; return w < .1 ? null : [CW / 2 + (x * B.r[0] + y * B.r[1]) / w * 2 * B.foc, CH / 2 + (x * B.u[0] + y * B.u[1] + z * B.u[2]) / w * 2 * B.foc, 2 / w]; };
let moved = false; const touch = (i, v) => { state[i] = v; gl.activeTexture(gl.TEXTURE2); gl.texSubImage2D(gl.TEXTURE_2D, 0, i & 511, i >> 9, 1, 1, gl.RED, gl.UNSIGNED_BYTE, state, i); const whole = stale && !box; stale = deepStale = true; const q = onto(az[i], el[i]); if (whole || !q) return; const r = (ra[i] * 2.6 + .15) * DEG * B.foc * q[2] * 1.2 + 4, a = max(0, floor(q[0] - r)), b = max(0, floor(q[1] - r)), c = min(CW, ceil(q[0] + r)), d = min(CH, ceil(q[1] + r)); if (c <= a || d <= b) { if (!box) box = [0, 0, 1, 1]; return; } if (!box) box = [a, b, c - a, d - b]; else { const X = min(box[0], a), Y = min(box[1], b); box = [X, Y, max(box[0] + box[2], c) - X, max(box[1] + box[3], d) - Y]; } };
function lift(i, grow) {
  const n = from[i + 1] - from[i], s = random() * 97 + 1, whole = random() < .45, sep = whole ? 2 + random() * 7 : 0; let lo = CAP, hi = 0;
  for (let j = 0; j < n; j++) { const o = head * FT, src = (from[i] + j) * ST; a8.set(u8.subarray(src, src + ST), o); const q = (o + ST) / 4; if (grow) { a32[q] = now + j / n * .5; a32[q + 1] = 2.4; a32[q + 2] = 0; a32[q + 3] = -1; } else { a32[q] = now + (whole ? 0 : random() * .75 * (ds[i] < 15 ? 1 : .3)); a32[q + 1] = sep; a32[q + 2] = 0; a32[q + 3] = 1; } a32[q + 4] = s; a32[q + 5] = random() * 97 + 1; lo = min(lo, head); hi = max(hi, head); head = (head + 1) % CAP; used = max(used, head || CAP); if (!head || j === n - 1) { gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferSubData(gl.ARRAY_BUFFER, lo * FT, a8, lo * FT, (hi - lo + 1) * FT); lo = CAP; hi = 0; } }
  until = max(until, now + (grow ? 4 : 75 / FLOAT)); if (!grow) heard.push({ d: ds[i], az: az[i], n, whole });
}
const cell = (a, e) => floor((((a + 180) % 360 + 360) % 360) * 2) + floor((e + 90) * 2) * 1000, grid = new Map(); for (let i = 0; i < N; i++) { const k = cell(az[i], el[i]); const g = grid.get(k); g ? g.push(i) : grid.set(k, [i]); }
const about = (a, e, R, f) => { for (let y = -ceil(R * 2); y <= ceil(R * 2); y++) { const c = cos(min(80, abs(e) + abs(y / 2)) * DEG), X = min(359, ceil(R / c * 2)); for (let x = -X; x <= X; x++) { const g = grid.get(cell(a + x / 2, e + y / 2)); if (g) for (const i of g) if (!state[i]) { let q = az[i] - a; q -= round(q / 360) * 360; f(i, hypot(q * cos(e * DEG), el[i] - e)); } } } };
const under = (X, Y) => { const r = CW / innerWidth, x = X * r - CW / 2, y = CH / 2 - Y * r, v = ray(x, y); return [atan2(v[0], v[1]) / DEG, atan2(v[2], hypot(v[0], v[1])) / DEG]; };
function blow(X, Y) {                                                      // what the click touches comes loose. It covers a piece of ground, so far away it is only a few pixels
  const [a, e] = under(X, Y), px = CW / innerWidth / B.foc / DEG; let d = 0, best = 1e9, near = -1, nd = 1e9; about(a, e, 3.2, (i, q) => { if (q < ra[i] * .95 && ds[i] < best) { best = ds[i]; d = best; } if (q < nd) { nd = q; near = i; } });
  if (near < 0) return; if (!d) { if (nd > max(1.6, ra[near] * 2)) return; d = ds[near]; } const at = (a, e, d) => [sin(a * DEG) * cos(e * DEG) * d, cos(a * DEG) * cos(e * DEG) * d, sin(e * DEG) * d], c = at(a, e, d), hit = []; about(a, e, min(atan(REACH * 1.6 / d) / DEG, 40), (i, q) => { const p = at(az[i], el[i], ds[i]); if (q < ra[i] * .95 && ds[i] === best || hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < REACH) hit.push(i); }); if (!hit.length && nd < 6 * px) hit.push(near);
  for (const i of hit) { lift(i); touch(i, 255); if (REGROW[1]) back.push([now + REGROW[0] + random() * (REGROW[1] - REGROW[0]), i]); } if (hit.length) wake(); return hit.length;
}

// ---------------------------------------------------------------- hands: press and drag to touch the flowers, two fingers to look around, pinch to go closer
let down = null, pair = null; const pts = new Map(), css = () => B.foc / (CW / innerWidth);
const turn = (dx, dy) => { const f = css(); aim.yaw += dx / f; aim.pit -= dy / f; hold(aim); wake(); };
function closer(k, X, Y) { const z0 = aim.zoom; aim.zoom = clamp(z0 * k, 1, CLOSER); const f0 = base() * z0 / (CW / innerWidth), f1 = f0 * aim.zoom / z0, x = X - innerWidth / 2, y = Y - innerHeight / 2; aim.yaw += 2 * atan(x / 2 / f0) - 2 * atan(x / 2 / f1); aim.pit -= 2 * atan(y / 2 / f0) - 2 * atan(y / 2 / f1); hold(aim); wake(); }
const two = () => { const [a, b] = [...pts.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hypot(a[0] - b[0], a[1] - b[1])]; };
canvas.addEventListener('pointerdown', e => { if (e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch { } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { down = null; pair = two(); return; } if (pts.size > 2) return; down = [e.clientX, e.clientY]; blow(...down); });
canvas.addEventListener('pointermove', e => { if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pair && pts.size === 2) { const n = two(); turn(pair[0] - n[0], pair[1] - n[1]); closer(n[2] / max(20, pair[2]), n[0], n[1]); pair = n; return; } if (!down) return; for (const c of (e.getCoalescedEvents?.() || []).concat(e)) { const n = min(40, ceil(hypot(c.clientX - down[0], c.clientY - down[1]) / 9)); for (let i = 1; i <= n; i++) blow(down[0] + (c.clientX - down[0]) * i / n, down[1] + (c.clientY - down[1]) * i / n); if (n) down = [c.clientX, c.clientY]; } });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, e => { pts.delete(e.pointerId); down = null; if (pts.size < 2) pair = null; });
let coarse = 0; canvas.addEventListener('wheel', e => { e.preventDefault(); const u = e.deltaMode ? 30 : 1, dx = e.deltaX * u, dy = e.deltaY * u; if (e.ctrlKey || e.metaKey) return closer(exp(-dy * .010), e.clientX, e.clientY);
  const wheel = e.deltaMode === 1 || (!dx && abs(e.wheelDeltaY || 0) >= 120 && abs(e.wheelDeltaY) % 120 === 0 && abs(dy) >= 60); coarse = wheel ? min(coarse + 1, 4) : max(coarse - 1, 0); if (wheel && coarse > 0) return closer(exp(-clamp(dy, -160, 160) * .0016), e.clientX, e.clientY); turn(dx * 1.15, dy * 1.15); }, { passive: false });
let gz = 1; addEventListener('gesturestart', e => { e.preventDefault(); gz = 1; }); addEventListener('gesturechange', e => { e.preventDefault(); if (!pts.size) closer(e.scale / gz, e.clientX, e.clientY); gz = e.scale; });
const keys = new Set(); addEventListener('keydown', e => { if (/^(Arrow|[wasd+\-=]$)/.test(e.key) && !e.metaKey && !e.ctrlKey) { keys.add(e.key); e.key.startsWith('Arrow') && e.preventDefault(); wake(); } }); addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());
const held = (...n) => n.some(q => keys.has(q)) ? 1 : 0;

// ---------------------------------------------------------------- time only runs while you move or something is in the air
let alarm = 0; const wake = () => { if (running) return; running = true; last = 0; requestAnimationFrame(loop); };
function tick(dt) { now += dt; if (keys.size) { const s = dt * .75 / aim.zoom; aim.yaw += (held('ArrowRight', 'd') - held('ArrowLeft', 'a')) * s; aim.pit += (held('ArrowUp', 'w') - held('ArrowDown', 's')) * s * .5; aim.zoom *= exp((held('+', '=') - held('-')) * dt); hold(aim); }
  moved = false; const k = 1 - exp(-dt * 13); for (const q in look) { const d = aim[q] - look[q]; if (abs(d) > 2e-5) { look[q] += d * k; moved = true; } else if (d) { look[q] = aim[q]; moved = true; } } if (moved) { stand(); stale = deepStale = deepAll = true; box = null; }
  for (let k = back.length - 1; k >= 0; k--) if (back[k][0] < now) { const i = back[k][1]; back.splice(k, 1); lift(i, true); opening.push([now + 3.0, i]); }
  for (let k = opening.length - 1; k >= 0; k--) if (opening[k][0] < now) { touch(opening[k][1], 0); opening.splice(k, 1); } }
function loop(t) { if (window.STILL) { running = false; return; } const dt = last ? min(.05, (t - last) / 1000) : .016; last = t; tick(dt); draw(); if (now < until || opening.length || stale || moved || keys.size) return requestAnimationFrame(loop); running = false;
  if (back.length) { clearTimeout(alarm); const w = max(.05, Math.min(...back.map(b => b[0])) - now), n0 = now; alarm = setTimeout(() => { if (running || now !== n0) return; now += w; wake(); }, w * 1000); } }
addEventListener('resize', () => { if (!running) draw(); });
draw(); canvas.classList.add('on');
window.MEADOW = { blow, tick, draw, wake, hold, stand, aim, look, heard, get now() { return now; }, get until() { return until; }, N, total, state, get used() { return used; }, get running() { return running; }, az, el, ds, ra, onto, under, back };
}
