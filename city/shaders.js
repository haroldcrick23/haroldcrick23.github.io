// how everything on the street is drawn
const HEAD = `precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform mat4 projectionMatrix,viewMatrix,modelMatrix;`;
// the street is a circle: every point knows how far it is along the houses (from where you look), how far in front of them, and which way they face there
const RING = `uniform sampler2D uRing,uG; uniform vec4 uRC; uniform float uRL;
vec4 ringAt(vec2 p){ vec2 v=p-uRC.xy; float n=float(textureSize(uRing,0).x),f=fract(atan(v.x,-v.y)/6.28318531)*n-.5,i=floor(f),k=f-i; vec4 a=texelFetch(uRing,ivec2(int(mod(i+n,n)),0),0),b=texelFetch(uRing,ivec2(int(mod(i+1.+n,n)),0),0); float ds=b.z-a.z; ds-=uRL*floor(ds/uRL+.5); float dp=b.w-a.w; dp-=6.28318531*floor(dp/6.28318531+.5); float s=a.z+ds*k,q=a.w+dp*k,c=cos(q),n2=sin(q); vec2 e=p-mix(a.xy,b.xy,k); float w=s+e.x*c-e.y*n2-uRC.w; w-=uRL*floor(w/uRL+.5); return vec4(w,e.x*n2+e.y*c,c,n2); }
vec4 gu(int g){ return texelFetch(uG,ivec2(g,0),0); } vec4 gv(int g){ return texelFetch(uG,ivec2(g,1),0); } vec2 gd(int g,vec3 p){ vec4 w=texelFetch(uG,ivec2(g,3),0); return vec2(dot(w,vec4(p,1.)),length(w.xyz)*.35); }
out vec4 rY; `;
const PRE = HEAD + `
uniform float uT,uPx; uniform vec3 uEye,uSun; uniform sampler2D uMask,uNoise,uLight,uWear,uArt; uniform vec2 uMS; uniform sampler2DArray uTile,uBump; uniform sampler2DShadow uShade; uniform mat4 uShM;
in vec4 rY; const vec3 SUNC=vec3(1.30,1.20,1.02);
vec3 loc(vec3 v){ return vec3(v.x*rY.z-v.z*rY.w,v.y,v.x*rY.w+v.z*rY.z); }                    // seen from the houses here
bool rubs(float g){ g=mod(g,32.); return g<10.5||g>11.5; }
// how much paint is on the wall here (x), how wet it still is (y), where its edge runs (z)
vec3 coat(vec2 m){ vec2 t=texture(uMask,m).rg; vec2 q=m*uMS; float n=texture(uNoise,q*.55).r*.55+texture(uNoise,q*2.3).r*.45, b=t.r+(n-.5)*.75*(1.-abs(t.r*2.-1.)), w=max(fwidth(b),.03); return vec3(smoothstep(.5-w,.5+w,b),t.g,b); }
// the same, for things that lie in depth: behind the front of the wall there is a block of cells
uniform lowp sampler3D uBack; uniform sampler2D uFront; uniform vec2 uFS;
vec3 coatz(vec2 m,float d,float th){ float f=texelFetch(uFront,ivec2(m*uFS),0).r*1.003937-.003937; if(f>=0.&&abs(d-f)<th) return coat(m); float r=texture(uBack,vec3(m,d/(1.+th*2.857))).r; vec2 q=m*uMS; float n=texture(uNoise,q*.55).r*.55+texture(uNoise,q*2.3).r*.45, b=r+(n-.5)*.5*(1.-abs(r*2.-1.)), w=max(fwidth(b),.03); return vec3(smoothstep(.5-w,.5+w,b),0.,b); }
// shadows of the things that move
float moving(vec3 p,vec3 n){ vec4 s=uShM*vec4(vec3(rY.x,p.y,rY.y)+n*.035,1.); vec3 c=s.xyz*.5+.5; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) return 1.; c.z-=.0006; float k=1./2048.; return (texture(uShade,c+vec3(-k,-k*.4,0.))+texture(uShade,c+vec3(k*.4,-k,0.))+texture(uShade,c+vec3(k,k*.4,0.))+texture(uShade,c+vec3(-k*.4,k,0.)))*.25; }
vec3 lit(vec3 al,vec3 N,vec3 B,vec3 V,vec3 E,float S,float gl,float me){ N=loc(N); B=loc(B); V=loc(V);
  float d=S>.01?S*moving(vP,N):0.; vec3 sun=SUNC*max(dot(B,uSun),0.)*d, am=E*(1.+clamp(dot(B-N,vec3(-.1,.8,.6)),-.7,.7)); vec3 c=al*(am+sun)*(1.-me*.55);
  if(gl>.01){ vec3 R=reflect(-V,B),H=normalize(V+uSun); float f0=mix(.045,.55,me), f=f0+(1.-f0)*pow(1.-max(dot(B,V),0.),5.), sk=.25+.75*smoothstep(-.25,.65,R.y*.65+R.z*.55), sp=pow(max(dot(B,H),0.),mix(18.,140.,gl)); float e=dot(E,vec3(.33)); vec3 tint=mix(vec3(1.),al*1.8+.1,me); c+=tint*gl*(f*sk*e*1.5+sp*d*(.25+gl*.9)*mix(.5,1.,me)); }
  return c; }
vec3 film(vec3 c){ c*=1.34; c=c*(1.+c*.02)/(1.+c*.20); c=pow(max(c,0.),vec3(1./2.2)); float l=dot(c,vec3(.30,.59,.11)); c=mix(vec3(l),c,.90); c=mix(c,c*c*(3.-2.*c),.10); c=pow(c,vec3(.955,1.,1.075)); return min(c,1.)*.962+.038*vec3(1.,.99,.985); }
`;
const FRAG = `in vec3 vP; uniform float uIn;
// how the street builds itself when you arrive: 0 not there yet, 1 there. It goes up brick by brick, every house in its own time
float bh(vec2 c){ return fract(sin(dot(c,vec2(12.98,78.23)))*43758.55); }
float line(vec3 p){ return rY.y; }                 // how far in front of the houses
float born(vec3 p,float late){ if(uIn>50.) return 1.; late+=clamp((-line(p)-.25)*.6,0.,1.8); float s=p.x+p.z*.9,y=max(p.y,0.),row=floor(p.y/.085),c=bh(vec2(floor(s/.25+.5*mod(row,2.)),row)),a=texture(uNoise,vec2(p.x*.0105+.2,.31)).a,n=texture(uNoise,vec2(s*.05,p.y*.035)).a;
  return smoothstep(0.,1.,(uIn-(.9+min(abs(rY.x),50.)*.03+clamp((a-.5)*7.,-1.1,1.1)+5.4*pow(y/16.,.82)+clamp((n-.5)*3.2,-.8,.8)*smoothstep(0.,1.5,y)+c*.45+late))/.95); }
void there(vec3 p,float late){ if(uIn>50.) return; if(born(p,late)<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; }
// the far ends of the street go off into white
float mist(vec3 p){ return 0.; }
// whatever comes right up to your eyes gives way
void shy(vec3 p){ float q=length(uEye-p); if(q<1.7&&rY.y>1.5&&smoothstep(.9,1.7,q)<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; } `;
const flatly = v => v.replace(/gl_Position=[^;]*;/, 'gl_Position=projectionMatrix*viewMatrix*vec4(rY.x,vP.y,rY.y,1.);');         // for the shadows the circle is unrolled, so that the sun comes from one side only
export const GL = {
  PRE,
  townV: HEAD + RING + `in vec4 tp,tn,ta,tc,tl; in vec2 tu,tw; out vec3 vP,vN; out vec2 vU,vM,vW; out float vDz; flat out float vTh; flat out vec4 vA; flat out float vF; out vec4 vC,vL;
void main(){ int g=int(ta.w+.5); vec3 P=tp.xyz/560.+texelFetch(uG,ivec2(g,2),0).xyz; vP=P; rY=ringAt(P.xz); vN=tn.xyz/127.; vF=tn.w; vU=tu/512.; vA=ta; vC=tc; vL=tl; vW=tw; vM=vec2(dot(gu(g),vec4(P,1.)),dot(gv(g),vec4(P,1.))); vec2 dz=gd(g,P); vDz=dz.x; vTh=dz.y; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
  townF: PRE.replace('float moving', FRAG + 'float moving') + `in vec3 vN; in vec2 vU,vM,vW; in float vDz; flat in float vTh; flat in vec4 vA; flat in float vF; in vec4 vC,vL; out vec4 o;
uniform vec3 uBall;
vec3 party(vec3 al,vec3 p,vec3 N){ vec3 d=p-uBall,q=normalize(d); float r=length(d),t=uT; vec3 c=al*vec3(.20,.13,.26)*1.2;
  for(int i=0;i<4;i++){ float f=float(i),a=t*(.35+.11*f)*(i==1||i==3?-1.:1.)+f*1.7,b=.55+.45*sin(t*(.8+.17*f)+f*2.1); vec3 w=normalize(vec3(cos(a),-.45+.35*sin(t*.5+f),sin(a))); vec3 h=.5+.5*cos(6.283*(f*.27+t*.05+vec3(0.,.33,.67))); c+=al*h*h*pow(max(dot(q,w),0.),14.)*b*2.6; }
  float s=t*.22,x=atan(q.z,q.x)+s,y=asin(clamp(q.y,-1.,1.)); vec2 g=vec2(x*20./6.283,y*20./6.283); g.x*=max(.25,cos(floor(y*20./6.283+.5)*6.283/20.)); vec2 id=floor(g+.5),e=g-id; float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5),dot_=smoothstep(.20,.12,length(e))*step(.35,h); c+=al*vec3(1.05,1.,.95)*dot_*(.5+.5*sin(t*1.3+h*20.))*1.1/(1.+r*.12);
  if(r<.24) c=mix(vec3(.10,.10,.14),vec3(1.5),pow(fract(sin(dot(floor(vec2(x*26./6.283,y*13.)),vec2(41.3,17.7)))*9371.1+t*.6),6.)); return film(c*.95); }
const float SZ[42]=float[42](2.4,2.0,2.6,2.6,2.4,2.2,2.4,2.2,2.2,2.6,2.0,1.25,2.1,2.1,1.9,1.15,1.5,1.9,1.9,3.0,2.2,2.0,1.12,1.2,3.0,3.0,2.4,2.2,1.6,1.6,1.7,1.4,2.3,2.6,.8,2.4,1.,1.,1.,1.,1.,1.);
vec3 bump(vec3 N,vec2 dh,float s){ vec3 x=dFdx(vP),y=dFdy(vP),a=cross(y,N),b=cross(N,x); float d=dot(x,a); vec3 g=sign(d)*(dh.x*a+dh.y*b); return normalize(abs(d)*N-s*g); }
void main(){
  float gi=mod(vA.w,32.); bool er=rubs(gi); vec3 k=er?coatz(vM,vDz,vTh):vec3(1.,0.,1.); if(k.x<.004){ o=vec4(1.); return; }
  float la=vA.x,lb=vA.y,kd=vA.z; vec3 N=normalize(vN),V=normalize(uEye-vP); vec2 u=vU;
  if(kd>4.5&&kd<5.5){ o=vec4(mix(vec3(1.),pow(vC.rgb,vec3(.8)),k.x),1.); return; }
  if(kd>8.5&&kd<9.5){ float r=length(vU),sd=vC.g*37.+vC.b*11.,w=2.5*uT+4.2*sin(uT*.37+sd),c=cos(w),s=sin(w); vec2 q=mat2(c,s,-s,c)*vU; float a=texture(uNoise,q*.085+sd*.13).a,b=texture(uNoise,q*.21+sd*.37).a,f=a*.62+b*.38; vec3 cl=.46+.40*cos(6.283*(floor(f*13.)/13.*1.7+sd+vec3(0.,.33,.62))); cl*=.55+.9*smoothstep(.40,.60,b); float lv=vU.y+.18+.05*sin(vU.x*5.+uT*3.1)+.04*sin(uT*1.9+sd),fo=smoothstep(.03,-.05,lv)*(.35+.65*smoothstep(.45,.62,texture(uNoise,vU*.33+vec2(uT*.05,uT*.03)).a)); cl=mix(cl,vec3(.80,.90,.94),fo*.75); cl*=mix(1.,.28,smoothstep(.55,1.,r)); cl+=vec3(.5)*smoothstep(.16,.0,abs(length(vU-vec2(-.25,.30))-.42))*smoothstep(.1,.6,vU.y-vU.x*.4)*.5; o=vec4(mix(vec3(1.),pow(cl,vec3(.9))*.86,k.x),1.); return; }
  if(kd>9.5){ float on=mod(floor(uT*7.)+floor(vC.a*4.+.5),4.)<.5?1.:.42; o=vec4(mix(vec3(1.),min(vec3(1.),pow(vC.rgb,vec3(.8))*mix(.62,1.12,on)),k.x),1.); return; }
  if(kd>7.5){ o=vec4(mix(vec3(1.),party(pow(texture(uTile,vec3(vU,la)).rgb,vec3(2.2))*pow(vC.rgb,vec3(1.6)),vP,N),k.x),1.); return; }
  float ws=texture(uNoise,vP.xy*.031+vP.z*.017).g, fn=texture(uNoise,(vP.xy+vP.z*.7)*.37).r;
  vec3 t=texture(uTile,vec3(u,la)).rgb; float h=la<35.5?texture(uBump,vec3(u,la)).r:.5; vec2 dh=vec2(dFdx(h),dFdy(h)); vec3 al=pow(t,vec3(2.2))*pow(vC.rgb,vec3(1.6)),E; float S,wet=0.;
  if(vF>.5){ vec3 L=texture(uLight,vW).rgb; E=L*L*2.; vec3 w=texture(uWear,vW).rgb; S=w.r;
    if(la!=lb){ float p=w.g+(h-.5)*.20+(fn-.5)*.16; vec2 u2=u*SZ[int(la)]/SZ[int(lb)]; if(p>.40){ vec3 a2=pow(texture(uTile,vec3(u2,lb)).rgb,vec3(2.2)); float h2=texture(uBump,vec3(u2,lb)).r, q=smoothstep(.50,.525,p), rim=smoothstep(.475,.50,p)*(1.-smoothstep(.50,.515,p)), under=q*(1.-smoothstep(.52,.575,p)); al=mix(al*(1.+rim*.45),a2*(1.-under*.55),q); dh=mix(dh,vec2(dFdx(h2),dFdy(h2)),q);
      if(la<9.5&&(lb<9.5||lb>34.5)){ float p3=w.g+(h2-.5)*.10+(fn-.5)*.10,q3=smoothstep(.685,.70,p3); vec2 u3=u*SZ[int(la)]/SZ[13]; vec3 a3=pow(texture(uTile,vec3(u3,13.)).rgb,vec3(2.2)); float r3=smoothstep(.665,.685,p3)*(1.-q3),un=q3*(1.-smoothstep(.70,.75,p3)); al=mix(al*(1.+r3*.35),a3*(1.-un*.5),q3); } } }
    al*=mix(vec3(1.),vec3(.40,.36,.32),clamp(w.b*.95,0.,.80)); al*=mix(vec3(.90,.93,.97),vec3(1.09,1.05,1.),ws); }
  else { E=vL.rgb*vL.rgb*2.; S=vL.a; al*=mix(.93,1.06,ws); if(kd<1.5) al*=mix(1.,.90,smoothstep(.55,.9,fn)); }
  float worn=0.,wat=0.;
  // old paint on wood: it flakes, an older colour comes through, then the wood
  if(la>28.5&&la<29.5){ vec2 q=vec2(vP.x+vP.z*.8,vP.y); float lo=smoothstep(1.3,.05,vP.y)*step(-.4,vP.y), a=texture(uNoise,q*vec2(.155,.105)+.37).a, b=texture(uNoise,q*vec2(.62,.30)+.11).a, p=a*.60+b*.40+(h-.5)*.10+lo*.07, w=max(fwidth(p),.004), c1=smoothstep(.585-w,.585+w,p), c2=smoothstep(.632-w,.632+w,p); vec3 od=mix(vec3(.56,.52,.42),vec3(.20,.29,.31),step(.5,fract(vC.r*7.3+vC.b*3.1)));
    al=mix(al*(1.+.35*smoothstep(.565,.584,p))*mix(1.10,.78,smoothstep(.35,.62,b)),od*(.72+.45*h),c1); al=mix(al,pow(texture(uTile,vec3(u,30.)).rgb,vec3(2.2))*vec3(1.02,.95,.86)*(1.-.45*(1.-smoothstep(.632,.650,p))),c2); al*=1.-.55*lo*smoothstep(.36,.62,a*.4+b*.6); worn=max(c1,lo*.5); }
  // rust
  if((kd>2.5&&kd<3.5&&la>34.5&&la<35.5)||(la>27.5&&la<28.5)){ vec2 q=vP.xy+vP.z*vec2(.7,.4); float a=texture(uNoise,q*.21).a,b=texture(uNoise,q*1.3+.3).a,lo=smoothstep(1.1,.0,vP.y)*step(-.4,vP.y),r=smoothstep(.535,.635,a*.55+b*.45+lo*.06); al=mix(al,vec3(.235,.095,.040)*(.45+1.1*b),r*.82); al*=1.-.35*lo*b; worn=r; }
  // awnings: bleached by the sun, mildew and rain marks
  if(kd>6.5){ float a=texture(uNoise,vec2(u.y*.035,u.x*.16)).b,b=texture(uNoise,u*vec2(.21,.15)+.2).a,c0=texture(uNoise,u*.9).a,e=smoothstep(.45,1.45,u.y); al=mix(al,vec3(dot(al,vec3(.33)))*vec3(1.10,1.03,.90),.24); al*=mix(vec3(1.),vec3(.42,.36,.27),clamp(smoothstep(.40,.70,a*.42+b*.42+c0*.12+e*.13)*.95,0.,.86)); }
  // the ground: years of dirt, chewing gum, cracks, puddles
  if(gi>9.5&&gi<10.5&&la>31.5&&la<33.5&&N.y>.9){ vec2 g=vP.xz; float n1=texture(uNoise,g*.031).a,n2=texture(uNoise,g*.17+.4).a,n3=texture(uNoise,g*.93).a, far=length(uEye-vP),dd=rY.y; bool sl=la>32.5&&la<33.5;
    al*=mix(1.06,.50,smoothstep(.36,.66,n1*.45+n2*.42+n3*.13)*.88); float ed=max(exp(-abs(dd-.02)*2.6),exp(-abs(dd-3.30)*3.4)); al*=1.-.60*ed*smoothstep(.30,.62,n2*.6+n3*.4); al*=mix(vec3(1.),vec3(1.,.95,.86),n2);
    if(sl){ vec2 q=g*2.7,ce=floor(q),f=fract(q); float hh=fract(sin(dot(ce,vec2(12.98,78.23)))*43758.55),r=length((f-(.2+.6*vec2(fract(hh*17.31),fract(hh*91.73))))*vec2(1.,.85+.5*fract(hh*5.))),gr=.030+.045*fract(hh*7.77),w=fwidth(r)+.006; al*=1.-.58*(1.-smoothstep(gr-w,gr+w,r))*step(.50,hh)*(1.-smoothstep(10.,24.,far));
      float cr=abs(texture(uNoise,g*.085+.23).a-.5),cw=fwidth(cr); al*=1.-.62*(1.-smoothstep(.0012,.0030+cw,cr))*smoothstep(.50,.56,texture(uNoise,g*.045+.7).a)*(1.-smoothstep(9.,24.,far)); }
    wat=smoothstep(.640,.652,texture(uNoise,g*vec2(.036,.060)+.13).a+(la<32.5?(.5-h)*.05+.050*exp(-abs(dd-3.85)*1.8):-.030)); al*=1.-.55*wat; dh*=1.-.96*wat; }
  float gl=0.,me=0.,bs=vF>.5?.010:.0035; if(kd>1.5&&kd<2.5){ gl=.42; bs=la<1.5&&la>.5?.0006:.003; } else if(kd>2.5&&kd<3.5){ gl=.75; me=.55; bs=.004; } else if(kd>3.5){ bs=.002; }
  if(la>22.5&&la<23.5) gl=.85; if(la>21.5&&la<22.5) gl=.5; if(la>25.5&&la<27.5) gl=max(gl,.25);
  float far=length(uEye-vP); vec3 B=bump(N,dh,bs*SZ[int(la)]*(1.-smoothstep(9.,34.,far)*.55)); float w2=k.y; gl*=1.-.75*worn; me*=1.-.8*worn; al*=1.-.22*w2; gl=max(gl,w2*.9);
  vec3 c=lit(al,N,B,V,E,S,gl,me); if(wat>.01){ float f=.05+.95*pow(1.-clamp(V.y,0.,1.),4.); vec3 R=loc(reflect(-V,vec3(0.,1.,0.))); float hb=smoothstep(.30,.75,R.y/max(-R.z,.05)*max(rY.y+.6,.4)*.075+(texture(uNoise,vec2((vP.x+vP.z)*.19,3.)).r-.5)*.5); c=mix(c,mix(vec3(.20,.18,.16),vec3(1.,1.02,1.05),hb),wat*clamp(f,0.,.85)); }
  if(kd>5.5&&kd<6.5) c+=al*vec3(1.25,.55,.35);
  else if(kd>3.5){ float th=max(dot(-loc(N),uSun),0.)*S; c+=al*SUNC*th*.55; }
  c=film(c); float ek=smoothstep(.5,.56,k.z); c=mix(c*.96+.04,c,ek); c=mix(vec3(1.),c,k.x);
  if(gi>9.5&&gi<10.5){ vec2 g=vP.xz; float d=rY.y; float n1=texture(uNoise,g*.031).a,n2=texture(uNoise,g*.11+.3).a; c=mix(c,vec3(1.),smoothstep(13.4,19.4,d+(n1-.5)*3.2+(n2-.5)*1.6)); }
  c=mix(c,vec3(1.),mist(vP));
  o=vec4(c,1.); }`,
  decoV: HEAD + RING + `in vec3 p,n; in vec2 u; in vec4 l,c; in float w,g; out vec3 vP,vN; out vec2 vU,vM; out vec4 vL,vC; out float vDz; flat out float vTh; flat out float vF,vG;
void main(){ vP=p+n*.0015; vN=n; vU=u; vL=l; vC=c; vF=w; vG=g; int i=int(g+.5); rY=ringAt(p.xz); vM=vec2(dot(gu(i),vec4(p,1.)),dot(gv(i),vec4(p,1.))); vec2 dz=gd(i,p); vDz=dz.x; vTh=dz.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  decoF: PRE.replace('float moving', FRAG + 'float moving') + `in vec3 vN; in vec2 vU,vM; in vec4 vL,vC; in float vDz; flat in float vTh; flat in float vF,vG; out vec4 o;
void main(){ bool er=rubs(vG); vec3 k=er?coatz(vM,vDz,vTh):vec3(1.,0.,1.); vec4 t=texture(uArt,vU); float a=t.a*vC.a*k.x*born(vP,2.0); if(a<.004) discard; if(vF>1.5){ o=vec4(t.rgb*1.04+.03,a); return; } vec3 N=normalize(vN),V=normalize(uEye-vP),E; float S; vec3 al=pow(t.rgb,vec3(2.2))*pow(vC.rgb,vec3(1.6));
  if(vF<-.5){ vec3 L=texture(uLight,vL.xy).rgb; E=L*L*2.; vec3 w=texture(uWear,vL.xy).rgb; S=w.r; al*=mix(vec3(1.),vec3(.62,.58,.52),clamp(w.b*.8,0.,.7)); } else { E=vL.rgb*vL.rgb*2.; S=vL.a; }
  o=vec4(mix(film(lit(al,N,N,V,E,S,.10+k.y*.6,0.)),vec3(1.),mist(vP)),a); }`,
  paneV: HEAD + RING + `in vec3 p,ax,ay; in vec2 q,s; in vec4 r,l; in float g; uniform vec3 uEye; out vec3 vP,vD; out vec2 vQ,vM; flat out vec4 vR,vL; flat out vec2 vS; out float vDz; flat out float vTh; flat out float vG; out vec3 vN;
void main(){ vP=p; vQ=q; vR=r; vS=s; vL=l; vG=g; vec3 n=cross(ax,ay); vN=n; vec3 d=p-uEye; vD=vec3(dot(d,ax),dot(d,ay),dot(d,n)); int i=int(g+.5); rY=ringAt(p.xz); vM=vec2(dot(gu(i),vec4(p,1.)),dot(gv(i),vec4(p,1.))); vec2 dz=gd(i,p); vDz=dz.x; vTh=dz.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  // r: width, height, how deep the room is, a number to tell rooms apart. s: light on, curtains
  paneF: PRE.replace('float moving', FRAG + 'float moving') + `in vec3 vD,vN; in vec2 vQ,vM; flat in vec4 vR,vL; flat in vec2 vS; in float vDz; flat in float vTh; flat in float vG; out vec4 o;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ bool er=rubs(vG); vec3 k=er?coatz(vM,vDz,vTh):vec3(1.,0.,1.); float li=vS.x,cu=vS.y,sd=vR.w; vec3 d=normalize(vD),n=normalize(vN); vec3 E=vL.rgb*vL.rgb*2.;
  if(uIn<50.){ float b=born(vP,.8); if(b<.01) discard; k.x*=li<-2.5?1.:b; } if(li<-2.5){ if(k.x>.996) discard; o=vec4(vec3(1.)*(1.-k.x),1.-k.x); return; }
  vec3 V=normalize(uEye-vP); float f=.05+.95*pow(1.-clamp(abs(dot(V,n)),0.,1.),5.); vec3 Rr=reflect(-V,n); float cl=texture(uNoise,Rr.xy*vec2(.12,.2)+sd*.013).g; float sky=mix(.55,1.05,smoothstep(-.1,.45,Rr.y*.7+cl*.5)); vec3 rf=vec3(.93,.965,1.)*sky*clamp(dot(E,vec3(.6)),.15,1.1);
  vec2 ed=min(vQ,vR.xy-vQ); float g1=texture(uNoise,vQ*.17+sd*.11).a,g2=texture(uNoise,vec2(vQ.y*.030,vQ.x*.36+sd*.07)).b,g3=texture(uNoise,vQ*.9).a, gr=smoothstep(.40,.86,g1*.44+g2*.28+g3*.20+.26*exp(-min(ed.x,ed.y)*13.)+.10*exp(-ed.y*2.5)); vec3 du=vec3(.46,.41,.32)*(E*.95+SUNC*vL.a*max(dot(loc(n),uSun),0.)*.55);
  if(li<-.5){ gr=gr*.62+.045; float a=clamp(f*1.1+.035,0.,1.); vec3 c=film(mix(rf*1.15,du,clamp(gr/(gr+a*.9),0.,1.))); a=a+(1.-a)*gr; c=mix(c,vec3(1.),mist(vP)); o=vec4(mix(vec3(1.),c*a,k.x),mix(1.,a,k.x)); return; }
  // the room behind
  vec3 lo=vec3(-.55,-.7,-vR.z),hi=vec3(vR.x+.55,vR.y+.35,0.),p=vec3(vQ,0.),i=1./d,ta=(lo-p)*i,tb=(hi-p)*i,tm=max(ta,tb); float t=min(tm.x,min(tm.y,tm.z)); vec3 q=p+d*t; float z=-q.z/vR.z;
  float a1=h1(sd+1.),a2=h1(sd+2.),a3=h1(sd+3.); vec3 wall=.35+.5*cos(6.283*(a1+vec3(0.,.23,.42))); wall=mix(vec3(dot(wall,vec3(.33))),wall,.55)*mix(.55,1.05,a2); vec3 c;
  if(t==tm.y){ c=q.y>vR.y?vec3(.80,.78,.74):texture(uTile,vec3(q.xz*.6,31.)).rgb*vec3(.75,.55,.4); }
  else if(t==tm.z){ vec2 b=vec2(q.x,q.y); c=wall; c*=.92+.08*step(.5,fract(b.x*(4.+3.*a3))); float px=mix(.1,.9,a3)*vR.x; vec2 e=abs(b-vec2(px,vR.y*.62))-vec2(.24,.30); if(max(e.x,e.y)<0.){ float fr=step(-.04,max(e.x,e.y)); vec3 pc=.5+.45*cos(6.283*(a2+vec3(.1,.4,.65)+floor(e.y*9.)*.13)); c=mix(pc*.8,vec3(.30,.19,.09),fr); }
    vec2 g2=abs(b-vec2(vR.x*(1.-a3),.12))-vec2(.42,.52); if(max(g2.x,g2.y)<0.&&a1>.35) c=vec3(.26,.16,.10)*(.8+.4*step(.0,fract(b.y*2.4)-.5)); }
  else { c=wall*.8; }
  float lum=mix(.95,.16,smoothstep(0.,1.,z)); vec3 lamp=vec3(1.,.72,.42)*li*1.15*exp(-.35*dot(q-vec3(vR.x*.5,vR.y*.95,-vR.z*.5),q-vec3(vR.x*.5,vR.y*.95,-vR.z*.5))); c=c*c*(E*lum*.85+lamp*1.4);
  if(li>.05){ vec3 lp=vec3(vR.x*(.3+.4*a2),vR.y*.86,-vR.z*.45); vec3 w=lp-p; float s=dot(w,d); vec3 near=p+d*s-lp; near.y*=near.y<0.?1.5:1.; float r2=dot(near,near); if(s<t) c+=vec3(1.,.80,.52)*li*(smoothstep(.016,.010,r2)*1.2+.035/(r2*22.+.35)); }
  // curtains just behind the glass
  if(cu>.5){ vec2 b=vQ+d.xy/max(-d.z,.15)*.07; float X=b.x/vR.x,Y=b.y/vR.y; float fn=texture(uNoise,vec2(b.x*.35+sd*.07,b.y*.03)).g, fo=.5+.34*sin(b.x*41.+fn*9.+sin(b.y*1.9+sd)*.7)+.16*sin(b.x*97.+fn*5.); vec3 cc; float on=0.,op=1.;
    if(cu<1.5){ float e=.24+.05*sin(b.y*3.+sd)+.10*smoothstep(.75,.2,Y); on=step(X,e)+step(1.-e,X); cc=mix(vec3(.55,.12,.10),vec3(.74,.62,.40),step(.5,a1)); cc=a2>.6?vec3(.20,.32,.30):cc; }
    else if(cu<2.5){ on=1.; op=.70+.18*fo; cc=vec3(.95,.94,.90); }
    else if(cu<3.5){ on=step(Y,.52+.012*sin(b.x*40.)); op=.72+.2*fo; cc=vec3(.94,.92,.88); if(Y>.47) op=1.; }
    else { on=step(.35+.3*a2,Y); cc=a1<.4?vec3(.80,.50,.24):a1<.7?vec3(.86,.82,.70):vec3(.45,.58,.56); fo=.7+.3*step(.12,fract(b.y*9.)); }
    vec3 cv=cc*cc*(E*1.05)*(.66+.40*fo)+cc*lamp*.4; if(b.x>0.&&b.x<vR.x) c=mix(c,cv,on*op); }
  c=c*(1.-f)+rf*f; c=mix(c,du,gr*.42); c=mix(vec3(1.),mix(film(c),vec3(1.),mist(vP)),k.x); o=vec4(c,1.); }`,
  // people: 52 joints, lit by the light that hangs in the air around them
  bodyV: HEAD + RING + `in vec4 p,n,j,w; in vec2 u; uniform vec4 uB[156],uGU,uGV,uGW; out vec3 vP,vN,vO; out vec2 vU,vM; out float vDz; flat out float vTh;
void main(){ vec4 P=vec4(p.xyz/8000.,1.); vO=P.xyz; vec3 q=vec3(0.),m=vec3(0.); for(int i=0;i<4;i++){ float k=w[i]; if(k>0.){ int b=int(j[i]+.5)*3; vec4 a=uB[b],c=uB[b+1],d=uB[b+2]; q+=k*vec3(dot(a,P),dot(c,P),dot(d,P)); m+=k*vec3(dot(a.xyz,n.xyz),dot(c.xyz,n.xyz),dot(d.xyz,n.xyz)); } } vP=q; rY=ringAt(q.xz); vN=m; vU=u; vM=vec2(dot(uGU,vec4(q,1.)),dot(uGV,vec4(q,1.))); vDz=dot(uGW,vec4(q,1.)); vTh=length(uGW.xyz)*.35; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
  bodyF: PRE.replace('float moving', FRAG + 'float moving') + `in float vDz; flat in float vTh; in vec3 vN,vO; in vec2 vU,vM; uniform sampler2D uPic; uniform vec3 uA[5],uF; out vec4 o; uniform int uHn; uniform vec4 uH[12]; uniform vec3 uHd[12]; float hole(vec3 q){ float k=1.; for(int i=0;i<uHn;i++){ vec3 e=q-uH[i].xyz; e-=uHd[i]*dot(e,uHd[i]); float r=uH[i].w,d=length(e)/max(r,.001)+(texture(uNoise,q.xy*1.9+q.z*.7).r-.5)*.34; k=min(k,smoothstep(.84,.97,d)); } return k; }
void main(){ vec4 t=texture(uPic,vU); if(t.a<.5) discard; shy(vP); there(vP,2.4); float k=uF.z>.5?coatz(vM,vDz,vTh).x:1.; if(uHn>0) k*=hole(vO); vec3 N=normalize(gl_FrontFacing?vN:-vN),V=normalize(uEye-vP),s=N*N; vec3 E=s.x*(N.x>0.?uA[2]:uA[3])+s.y*(N.y>0.?uA[0]:uA[1]*.45+uA[4]*.25)+s.z*(N.z>0.?uA[1]:uA[4]); vec3 c=film(lit(pow(t.rgb,vec3(2.2))*.94,N,N,V,E,uF.x,.05,0.)); o=vec4(mix(vec3(1.),c,k*uF.y*(1.-mist(vP))),1.); }`,
  bodyD: `precision highp float; in vec2 vU; uniform sampler2D uPic; out vec4 o; void main(){ if(texture(uPic,vU).a<.5) discard; o=vec4(1.); }`,
  // things people carry, ride and climb on
  thingV: HEAD + RING + `in vec4 tp,tn,ta,tc; in vec2 tu; uniform mat4 uM; uniform vec4 uGU,uGV,uGW; out vec3 vP,vN,vO; out vec2 vU,vM; out float vDz; flat out float vTh; flat out vec4 vA; out vec4 vC;
void main(){ vec3 p=tp.xyz/2000.; vO=p; vP=(uM*vec4(p,1.)).xyz; rY=ringAt(vP.xz); vM=vec2(dot(uGU,vec4(vP,1.)),dot(uGV,vec4(vP,1.))); vDz=dot(uGW,vec4(vP,1.)); vTh=length(uGW.xyz)*.35; vN=mat3(uM)*tn.xyz; vU=tu/512.; vA=ta; vC=tc; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  thingF: PRE.replace('float moving', FRAG + 'float moving') + `in float vDz; flat in float vTh; in vec3 vN,vO; in vec2 vU,vM; flat in vec4 vA; in vec4 vC; uniform vec3 uA[5],uF,uK; uniform sampler2D uPic; out vec4 o; uniform int uHn; uniform vec4 uH[12]; uniform vec3 uHd[12]; float hole(vec3 q){ float k=1.; for(int i=0;i<uHn;i++){ vec3 e=q-uH[i].xyz; e-=uHd[i]*dot(e,uHd[i]); float r=uH[i].w,d=length(e)/max(r,.001)+(texture(uNoise,q.xy*1.9+q.z*.7).r-.5)*.34; k=min(k,smoothstep(.84,.97,d)); } return k; }
void main(){ shy(vP); there(vP,2.4); float ink=uF.y*(uF.z>.5?coatz(vM,vDz,vTh).x:1.); if(uHn>0) ink*=hole(vO); vec3 N=normalize(gl_FrontFacing?vN:-vN),V=normalize(uEye-vP),s=N*N; float la=vA.x,kd=vA.z; vec3 al; float a=1.; if(kd>7.5){ vec4 t=texture(uPic,vU*.0625); if(t.a<.35) discard; al=pow(t.rgb,vec3(2.2)); } else { al=pow(texture(uTile,vec3(vU,la)).rgb,vec3(2.2))*pow(vC.rgb,vec3(1.6)); if(vA.y>.5) al*=uK; }
  if(kd>4.5&&kd<5.5){ o=vec4(mix(vec3(1.),pow(vC.rgb,vec3(.8)),ink),1.); return; }
  vec3 E=s.x*(N.x>0.?uA[2]:uA[3])+s.y*(N.y>0.?uA[0]:uA[1]*.45+uA[4]*.25)+s.z*(N.z>0.?uA[1]:uA[4]); E*=mix(.40,1.,vC.a); float gl=0.,me=0.; if(kd>1.5&&kd<2.5) gl=.42; else if(kd>2.5&&kd<3.5){ gl=.75; me=.55; }
  float d=texture(uNoise,vO.xy*.31+vO.z*.23).a,e=texture(uNoise,vO.xy*1.7+vO.z*1.1).a; bool pane=kd>1.5&&kd<2.5&&max(vC.r,vC.b)<.14&&vC.g>vC.r; if(pane) gl=1.; else if(kd>1.5&&kd<3.5){ float r=smoothstep(.55,.63,d*.6+e*.4); al=mix(al,vec3(.22,.10,.05)*(.5+e),r*vA.w/255.); gl*=1.-.6*r; } if(!pane) al*=mix(1.06,.74,smoothstep(.35,.7,d));
  vec3 c=lit(al,N,N,V,E,uF.x,gl,me); if(kd>3.5&&kd<4.5) c+=al*SUNC*max(dot(-loc(N),uSun),0.)*uF.x*.45; o=vec4(mix(vec3(1.),film(c),ink),1.); }`,
  flatD: `precision highp float; out vec4 o; void main(){ o=vec4(1.); }`,
  // the soft dark patch under feet and wheels
  blobV: HEAD + `in vec2 v; in vec4 i,s; out vec2 vQ; out float vK; void main(){ vQ=v; vK=s.z; float c=cos(i.w),d=sin(i.w); vec2 q=v*s.xy; gl_Position=projectionMatrix*viewMatrix*vec4(i.x+q.x*c+q.y*d,i.y,i.z-q.x*d+q.y*c,1.); }`,
  blobF: `precision highp float; in vec2 vQ; in float vK; out vec4 o; void main(){ float r=length(vQ); float a=pow(max(1.-r,0.),1.5)*vK; if(a<.004) discard; o=vec4(.10,.09,.08,a); }`,
  puffV: HEAD + `in vec2 v; in vec4 i,c; out vec2 vQ; out vec4 vC; void main(){ vQ=v; vC=c; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); gl_Position=projectionMatrix*viewMatrix*vec4(i.xyz+(R*v.x+U*v.y)*i.w,1.); }`,
  puffF: `precision highp float; uniform sampler2D uNoise; uniform float uT; in vec2 vQ; in vec4 vC; out vec4 o; void main(){ float r=length(vQ),n=texture(uNoise,vQ*.11+vec2(vC.y,vC.y*.7+uT*.012)).a; float a=smoothstep(1.,.1,r+(n-.5)*1.5)*vC.x; if(a<.003) discard; o=vec4(vec3(vC.z),a); }`,
  // washing on the line and paper carps, moved by the wind
  // the fountain: u.y below 0 is a surface, from 0 to 1 a curtain of falling water
  waterV: HEAD + RING + `in vec3 v; in vec2 u; uniform vec4 uGU,uGV,uGW; out vec3 vP; out vec2 vU,vM; out float vDz; flat out float vTh; void main(){ vDz=dot(uGW,vec4(v,1.)); vTh=length(uGW.xyz)*.35; vP=v; vU=u; rY=ringAt(v.xz); vM=vec2(dot(uGU,vec4(v,1.)),dot(uGV,vec4(v,1.))); gl_Position=projectionMatrix*viewMatrix*vec4(v,1.); }`,
  waterF: PRE.replace('float moving', FRAG + 'float moving') + `in float vDz; flat in float vTh; in vec2 vU,vM; uniform float uR; out vec4 o;
void main(){ shy(vP); there(vP,2.4); float k=coatz(vM,vDz,vTh).x,t=uT; if(vU.y<0.){ vec2 q=vP.xz; float a=texture(uNoise,q*.55+vec2(t*.045,-t*.03)).r,b=texture(uNoise,q*.9-vec2(t*.05,t*.06)).r, r=vU.x, w=sin((r-uR)*34.-t*9.)*exp(-abs(r-uR)*3.6); vec3 V=normalize(uEye-vP); float f=pow(1.-max(V.y,0.),3.),g=a+b-1.+w*.22; vec3 c=mix(vec3(.30,.41,.39),vec3(.80,.86,.86),clamp(f*.75+g*1.1+.12,0.,1.)); c+=smoothstep(.20,.34,g)*.35; c=mix(c,vec3(.97),smoothstep(.16,.0,abs(r-uR))*(.35+.5*a)); o=vec4(mix(vec3(1.),c,k),.93); return; }
  float x=vU.x*2.2,y=vU.y, s=texture(uNoise,vec2(x,y*.16-t*.42)).r*.6+texture(uNoise,vec2(x*2.7,y*.3-t*.75)).r*.4, a=smoothstep(.40+.16*y,.62+.12*y,s); float e=smoothstep(0.,.05,y); vec3 c=mix(vec3(.72,.80,.81),vec3(1.),smoothstep(.5,.72,s)); o=vec4(mix(vec3(1.),c,k),a*e*.82); if(o.a<.01) discard; }`,
  clothV: HEAD + RING + `in vec3 p,r,c,e; in vec4 u; uniform float uT; out vec3 vP,vC,vE; out vec4 vU; out vec2 vM; out float vDz; flat out float vTh; flat out float vG;
void main(){ float ty=floor(u.w),sd=fract(u.w)*57.,t=uT; vec3 d=vec3(0.,-1.,0.),n=normalize(cross(r,d)); rY=ringAt(p.xz); if(n.x*rY.w+n.z*rY.z<0.) n=-n; vec3 P; float g=floor(fract(u.z)*1000.+.5),h=floor(u.z)*.01;
  if(ty<4.5){ float v=u.y,q=pow(v,1.35)*h; float s=q*(.13+.17*sin(t*1.5+sd+u.x*1.3)+.075*sin(t*3.7+sd*2.+u.x*4.+v*2.)); P=p+r*u.x+d*(v*h-abs(s)*.25)+n*s+r*q*.06*sin(t*1.1+sd); }
  else { float L=length(r),a=u.x+.5,wv=a*a; vec3 k=r/L; P=p+k*L*(a*(1.-.06*sin(t*2.+sd)))+vec3(0.,1.,0.)*(-u.y*h*(1.-.25*a)+wv*(-.30+.22*sin(t*2.3+sd-a*4.2)))+n*(wv*.30*sin(t*2.9+sd*1.7-a*5.)+(1.-pow(abs(u.y*2.),2.))*h*.42*(1.-.6*a)); }
  vP=P; rY=ringAt(P.xz); vC=c; vE=e; vU=vec4(u.xy,ty,sd); float g_=u.z; vG=g; int i=int(g+.5); vM=vec2(dot(gu(i),vec4(P,1.)),dot(gv(i),vec4(P,1.))); vec2 dz=gd(i,P); vDz=dz.x; vTh=dz.y; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
  clothF: PRE.replace('float moving', FRAG + 'float moving') + `in float vDz; flat in float vTh; in vec3 vC,vE; in vec4 vU; in vec2 vM; flat in float vG; out vec4 o;
void main(){ float x=abs(vU.x),y=vU.y,ty=vU.z,k=coatz(vM,vDz,vTh).x; if(k<.004) discard; there(vP,2.2); vec3 al=pow(vC,vec3(2.2));
  if(ty>.5&&ty<1.5){ float b=y<.34?mix(.5,.36,smoothstep(.10,.34,y)*0.+0.)-.0:.30; if(y<.36){ float sl=.30+.20*(1.-smoothstep(.0,.36,abs(y-.16))); b=sl; } if(x>b||(x<.09&&y<.05)) discard; }
  else if(ty>1.5&&ty<2.5){ if(x>.40+.08*y||(y>.30&&x<.035+.05*y)) discard; if(y<.05) al*=.7; }
  else if(ty>2.5&&ty<3.5){ float f=fract((vU.x+.5)*4.); if(f>.56) discard; float id=floor((vU.x+.5)*4.); al=mix(al,al.zxy,step(1.5,mod(id+vU.w,3.))); if(y>.8&&f<.1) discard; }
  else if(ty>4.5){ float a=vU.x+.5,b=y*2.; if(a>.80&&abs(b)<(a-.80)*4.2) discard; if(abs(b)>.94&&a<.06) discard; float ed=smoothstep(.0,.03,a-.20); vec2 q=vec2(a*17.,b*4.+mod(floor(a*17.),2.)*.5); vec2 f=vec2(fract(q.x),fract(q.y)-.5); float sc=length(vec2(f.x-.1,f.y*1.05)); vec3 w=vec3(.86,.84,.78); al=a<.20?mix(w,al,step(.13,a)*0.+smoothstep(.6,.95,abs(b))):mix(al,w,smoothstep(.55,.62,sc)*.8); float e=length(vec2((a-.10)*3.1,abs(b)-.42)); al=e<.20?(e<.10?vec3(.01):w):al; if(a>.80) al*=.75; al*=mix(1.,.8,smoothstep(.0,1.,abs(b))); }
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uEye-vP); if(dot(N,V)<0.) N=-N; float s=texture(uNoise,vP.xy*.4).a,fo=texture(uNoise,vec2(vU.y*.02+vU.w,vU.x*.10+vU.w*.3)).a; al*=mix(.80,.60,s)*mix(1.12,.80,smoothstep(.35,.65,fo)); vec3 E=vE*(.80+.30*N.y+.15*N.z); float su=.75; vec3 c=lit(al,N,N,V,E,su,.02,0.); c+=al*SUNC*max(dot(-loc(N),uSun),0.)*.4; o=vec4(mix(vec3(1.),film(c),k*(1.-mist(vP))),1.); }`,
};
GL.bodyS = flatly(GL.bodyV); GL.thingS = flatly(GL.thingV);
