// GLSL. Lighting is linear, with one sun, a sky that also feeds ambient light,
// reflections and haze, and a filmic curve at the end of every material.
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;precision mediump sampler2DArray;
`
const SKY = `
const vec3 SUN=vec3(-.721,.551,.421);
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 film(vec3 c){c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,.74)*.95;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 sky(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(vec3(.90,.72,.54),vec3(.20,.34,.56),pow(y,.5));
  return c+vec3(1.,.55,.22)*pow(max(dot(d,SUN),0.),6.)*.6;}
`
const LIGHT = SKY + `
uniform sampler2DShadow uShadow;uniform mat4 uSunVP;uniform vec3 uEye;uniform float uFog;
float shade(vec3 w,vec3 n){
  vec3 p=(uSunVP*vec4(w+n*.05,1.)).xyz*.5+.5;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;
  float a=0.;for(int i=0;i<4;i++)a+=texture(uShadow,vec3(p.xy+(vec2(i&1,i>>1)-.5)*.00085,p.z-.0011));
  return a*.25;}
vec3 haze(vec3 c,vec3 w){
  vec3 d=w-uEye;float l=length(d);
  float f=1.-exp(-max(l-uFog*.95,0.)*.0085);
  return mix(c,vec3(.86,.72,.58),f);}
// rough 0..1; ao only dims light that comes from the sky.
vec3 lit(vec3 c,vec3 w,vec3 n,float rough,float ao){
  vec3 v=normalize(uEye-w);float d=max(dot(n,SUN),0.);
  float s=d>0.?shade(w,n):0.;
  vec3 h=normalize(v+SUN);float g=exp2(9.*(1.-rough)+1.);
  float hi=(.04+.96*pow(1.-max(dot(v,h),0.),5.))*(g+2.)*.125*pow(max(dot(n,h),0.),g);
  vec3 o=vec3(3.3,2.35,1.45)*d*s*(c+hi);
  o+=c*mix(vec3(.15,.12,.095),vec3(.27,.33,.44),n.y*.5+.5)*ao;
  float gl=1.-rough;
  o+=sky(reflect(-v,n))*(.04+.6*pow(1.-max(dot(n,v),0.),5.))*gl*gl*ao;
  return film(haze(o,w));}
`
// ---- Bodies. i0: x y z yaw, i1: state gait t scale, i2: side seed ahead speed.
const POSE = `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in uvec2 aTag;
layout(location=3)in vec4 i0;layout(location=4)in vec4 i1;layout(location=5)in vec4 i2;
uniform float uTime;
vec3 P,N;
float h1(float k){return fract(i2.y*k);}
void rot(float a,float py){float c=cos(a),s=sin(a);mat2 m=mat2(c,s,-s,c);P.y-=py;P.xy=m*P.xy;P.y+=py;N.xy=m*N.xy;}
float swing(float t){return t<.38?mix(1.2,2.9,smoothstep(0.,.38,t)):t<.54?mix(2.9,.45,smoothstep(.36,.54,t)):mix(.45,1.2,smoothstep(.54,1.,t));}
void pose(){
  float state=i1.x,ph=i1.y,t=i1.z;int bone=int(aTag.x);
  P=aP;N=aN;
  float walk=smoothstep(.08,.9,i2.w),run=smoothstep(1.4,4.2,i2.w);
  float idle=sin(uTime*(2.2+h1(3.7))+i2.y*40.);
  // One limb is one surface: the lower part bends by a weight, not a seam.
  bool leg=bone==2||bone==3,arm=bone>=4;
  float s=(bone&1)==1?1.:-1.;
  float down=0.,up=0.;
  if(state>2.5&&state<3.5){down=smoothstep(0.,1.,min(t/.12,1.));down*=down*(1.-smoothstep(.84,.98,t));up=sin(clamp((t-.82)/.18,0.,1.)*3.14);}
  float lie=down*(1.-up);
  if(leg){
    float knee=-(.1+walk*mix(.55,1.45,run)*max(0.,s*cos(ph)))-up*1.7-lie*max(0.,h1(17.3+s*4.)-.35)*1.6;
    float hip=s*sin(ph)*walk*mix(.36,.8,run)+run*.18+(1.-walk)*(s*.2+.06)+up*1.3+lie*(h1(29.+s*3.)-.3)*.7;
    rot(knee*smoothstep(.56,.4,aP.y),.48);
    rot(hip,.86);
    P.z+=s*(.03*(1.-run)+lie*.12)*smoothstep(.85,.1,aP.y);
  }
  if(arm){
    float sh=-s*sin(ph)*walk*mix(.35,.85,run)+.12,el=.35+run*1.05,hold=1.-run*.45;
    if(s>0.){sh=mix(sh,.45+h1(23.)*.75+idle*.14,hold);el=mix(el,1.35-h1(37.)*.5,hold);}
    else if(run<.4&&h1(31.)<.3){sh=2.4+idle*.3;el=.45;}
    else if(run<.4&&h1(31.)<.7){sh=.75-idle*.15;el=1.25;}
    if(state>1.5&&state<2.5&&s>0.){sh=swing(t);el=mix(1.1,.25,smoothstep(.3,.5,t));}
    if(state>4.5&&s<0.){sh=swing(t);el=mix(1.5,.15,smoothstep(.3,.5,t));}
    if(state>3.5&&state<4.5){sh=-s*sin(ph)*.95+.1;el=1.35;}
    sh=mix(sh,.4+h1(11.+s*5.)*2.3,down);el=mix(el,h1(19.+s)*1.3,down);
    float w=bone==6?1.:smoothstep(1.14,1.,aP.y);
    rot(el*w,1.07);
    rot(sh,1.37);
    P.z+=(bone==4?-1.:1.)*(.07+down*.18)*max(0.,1.-abs(P.y-1.37)*.2)*smoothstep(1.4,1.,aP.y);
  }
  float body=bone==0?smoothstep(.82,1.12,aP.y):leg?0.:1.;
  if(aTag.y==5u&&bone==0){float k=(.93-aP.y)*walk;P.x+=P.x*k*(.7+run)+sin(ph*2.)*k*.06;}
  float hit=state>1.5&&state<2.5?smoothstep(.0,.36,t)-1.9*smoothstep(.36,.52,t)+.9*smoothstep(.6,1.,t):0.;
  float tw=(hit*.5-sin(ph)*walk*.16)*body,ct=cos(tw),st=sin(tw);
  P.xz=mat2(ct,-st,st,ct)*P.xz;N.xz=mat2(ct,-st,st,ct)*N.xz;
  // Lean into a run, fold with a blow, rock back when shoved.
  float lean=-.05-run*.2*step(0.,i2.z)+hit*.2+.3*smoothstep(-.7,-3.,i2.z)*step(state,3.);
  rot((lean*(1.-down)-up*.5)*body,.88);
  P.y+=(1.-down)*(abs(cos(ph))*.05*run+idle*.006*body-.015*walk)-up*.3;
  if(down>0.){
    rot((h1(53.)<.7?1.5:-1.5)*down,.08);
    P.y+=.09*down;
  }
  P.xz*=mix(.93,1.13,h1(61.));P.y*=mix(.95,1.05,h1(67.));
  float a=i0.w,c=cos(a),z=sin(a);
  P.xz=vec2(P.x*c+P.z*z,-P.x*z+P.z*c);N.xz=vec2(N.x*c+N.z*z,-N.x*z+N.z*c);
  P=P*i1.w+i0.xyz;
}`
const FLAG = `
layout(location=0)in vec3 aP;uniform float uTime,uFront;out vec2 vU;flat out float vCloth;
vec3 N;
// aP: along, up, cloth?. Six flags: three behind each side of the line.
vec3 flag(){
  float s=gl_InstanceID<3?-1.:1.;int k=gl_InstanceID%3;float q=float(k);
  vec3 o=vec3(uFront+s*(k==0?6.:k==1?10.5:15.)+sin(uTime*.7+q*2.)*.3,0.,k==0?-3.5:k==1?1.5:-5.);
  float tilt=sin(uTime*1.1+q*1.7)*.05;vCloth=aP.z;vec3 p;
  if(aP.z<.5){p=vec3(cos(aP.x)*.032,mix(.9,5.4,aP.y),sin(aP.x)*.032);N=vec3(cos(aP.x),0.,sin(aP.x));}
  else{
    float t=aP.x,a=uTime*4.6-t*7.+q*2.+aP.y*.9,b=uTime*7.3-t*13.+aP.y*2.;
    p=vec3(t*3.7,4.05+aP.y*1.25-t*t*.35+sin(a)*.06*t,(sin(a)*.34+sin(b)*.08)*t);
    float dz=(cos(a)*-7.*.34+cos(b)*-13.*.08)*t+(sin(a)*.34+sin(b)*.08);
    N=normalize(vec3(-dz/3.7,-.1,1.));
    vU=vec2((s<0.?0.:512.)+4.+t*504.,384.+4.+(1.-aP.y)*120.)/1024.;
  }
  p.x+=tilt*p.y;return p+o;}`
const VOID = HEAD + 'void main(){}'
const SOLID = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aU;uniform mat4 uVP;uniform float uX;`
const solidFragment = cut => HEAD + LIGHT + `in vec3 vW,vN,vC;in vec2 vU;uniform sampler2D uTex;uniform sampler2DArray uSkin;out vec4 o;
void main(){
  vec3 c=vC,n=normalize(vN),v=uEye-vW;float rough=.8,ao=1.;
  if(dot(n,v)<0.)n=-n;
  ${cut ? `vec4 t=texture(uTex,vU);if(t.a<.4)discard;c=lin(t.rgb)*vC*.95;
  // Light leaks through leaves.
  n=normalize(n+vec3(0.,.8,.2)+SUN*.5);ao=vC.r*.8;` : `
  if(vU.x>=0.){vec4 t=texture(uTex,vU);c=lin(t.rgb);rough=.6;}
  else{
    c=lin(c);int m=int(-vU.x-.5);
    if(m==7){o=vec4(film(haze(c*2.6,vW)),1.);return;}
    if(m==8){c*=.6;rough=.12;}
    else{
      vec3 a=abs(n),T=vec3(1,0,0),B=vec3(0,1,0);vec2 q=vW.xy;
      if(a.x>.7){T=vec3(0,0,1);q=vW.zy;}else if(a.y>.75){B=vec3(0,0,-1);q=vec2(vW.x,-vW.z);}
      if(m==2){q=vec2(vW.x,-vW.z*1.12);B=normalize(vec3(0.,.5,-1.));}
      vec4 k=texture(uSkin,vec3(q*(m==2?.5:.25),float(m)));
      c*=k.r*2.;n=normalize(n+(T*(k.g-.5)+B*(k.b-.5))*(m==5?.9:1.8));rough=k.a;
      // Grime: splash from the road, streaks under the eaves.
      if(m==1&&a.y<.5){float g=texture(uSkin,vec3(q*vec2(.11,.017),1.)).r;
        c*=mix(vec3(.55,.5,.44),vec3(1.),smoothstep(-.2,1.5,vW.y+g))*mix(.72,1.06,smoothstep(.36,.56,g));}
    }
  }
  // Ground and awnings hide the sky from anything low on the facade.
  ao=mix(1.,.45+.55*smoothstep(0.,3.4,vW.y),step(vW.z,-6.));`}
  o=vec4(lit(c,vW,n,rough,ao),1.);}`

export const SHADERS = {
  fighter: [HEAD + 'uniform mat4 uVP;out vec3 vW,vN,vR,vC,vD;flat out vec4 vK;' + SKY + POSE + `
vec3 pick(vec3 a,vec3 b,vec3 c,vec3 d,float h){return h<.25?a:h<.5?b:h<.75?c:d;}
void main(){pose();vW=P;vN=N;vR=aP;
  int m=int(aTag.y);float h=h1(41.7),q=h1(77.3),w=h1(91.1);bool buy=i2.x>0.;
  vec3 team=buy?pick(vec3(.10,.34,.20),vec3(.13,.46,.26),vec3(.25,.42,.20),vec3(.08,.42,.33),h)
               :pick(vec3(.46,.10,.10),vec3(.64,.13,.12),vec3(.66,.22,.14),vec3(.52,.09,.15),h);
  team*=.86+.3*w;
  vec3 skin=mix(vec3(.70,.50,.37),vec3(.42,.27,.19),q);
  vec3 pants=pick(vec3(.17,.21,.30),vec3(.13,.13,.14),vec3(.42,.37,.28),vec3(.29,.35,.43),fract(q*7.));
  vec3 alt=pick(vec3(.78,.76,.70),vec3(.12,.12,.13),vec3(.78,.76,.70),team*.55,fract(w*5.));
  vec3 c=skin;float rough=.62,cloth=0.,kind=0.;
  if(m==1){c=team;rough=.88;cloth=1.;kind=1.+floor(w*6.);if(kind==2.&&aTag.x>=4u)c=alt;if(kind==6.&&fract(w*29.)<.8)c=pick(vec3(.13),vec3(.20,.22,.25),vec3(.58,.56,.52),vec3(.28,.25,.20),h);}
  if(m==0&&aTag.x>=4u&&aP.y>.9&&fract(h*9.)<.35){c=team;rough=.88;cloth=1.;}
  if(m==0&&aTag.x==1u)kind=fract(h*13.)<.22?8.:7.;
  if(m==2){c=pants;cloth=1.;rough=.9;}
  if(m==11){c=pants;cloth=1.;rough=.9;if(fract(q*17.)<.35&&aP.y<.43){c=skin;cloth=0.;rough=.62;}}
  if(m==3){c=vec3(.075,.065,.06);rough=.74;}
  if(m==4){c=mix(vec3(.60,.50,.29),vec3(.42,.38,.24),h);rough=.5;}
  if(m==5){c=mix(team,vec3(.40,.34,.27),.4);rough=.9;cloth=1.;kind=9.;}
  if(m==6){c=fract(w*3.)<.5?team*1.15:alt;rough=.85;}
  if(m==7){c=pick(vec3(.10),vec3(.70,.69,.66),vec3(.22,.16,.12),vec3(.14,.15,.20),fract(h*23.));rough=.7;}
  if(m==8){c=pick(vec3(.74,.74,.71),team*.7,vec3(.07),vec3(.25,.27,.30),h);rough=.22;}
  if(m==9){c=vec3(.66,.54,.34);rough=.85;}
  if(m==10){c=vec3(.50,.51,.53);rough=.3;}
  vC=lin(c);vD=lin(kind==8.?mix(team,vec3(.1),step(.5,w)):alt);vK=vec4(rough,cloth,kind,i2.y);gl_Position=uVP*vec4(P,1.);}`,
  HEAD + LIGHT + `in vec3 vW,vN,vR,vC,vD;flat in vec4 vK;uniform sampler2DArray uSkin;out vec4 o;
void main(){
  vec3 n=normalize(vN),c=vC;float rough=vK.x,k=vK.z;
  if(vK.y>.5){
    vec4 f=texture(uSkin,vec3(vec2(vR.z+vR.x*.6,vR.y)*.9+vK.w*9.,5.));
    vec3 T=normalize(cross(vec3(0.,1.,.01),n));
    n=normalize(n+(T*(f.g-.5)+vec3(0.,f.b-.5,0.))*1.5);c*=.55+f.r*.9;
    if(k==3.)c=mix(c,vD,step(.5,fract(vR.y*7.)));
    if(k==4.)c=mix(c,vD,step(1.17,vR.y)*step(vR.y,1.25));
    if(k==5.){float a=step(.55,fract(vR.y*11.)),b=step(.55,fract(vR.z*11.));c=mix(c,vD*.5,(a+b)*.3);}
    if(k==9.){float a=step(.6,fract(vR.y*8.)),b=step(.6,fract(atan(vR.z,vR.x)*3.));c=mix(c,vec3(.03),(a+b)*.35);c=mix(c,vec3(.5,.45,.35),step(.93,fract(vR.y*8.))*.6);}
  }
  if(k==7.||k==8.){
    float z=abs(vR.z),f=step(.03,vR.x);
    float eye=(1.-smoothstep(.007,.016,length(vec2((z-.032)*.75,vR.y-1.652))))*f;
    float brow=(1.-smoothstep(.004,.01,abs(vR.y-1.678)))*step(z,.055)*step(.012,z)*f;
    float mouth=(1.-smoothstep(.003,.008,abs(vR.y-1.562)))*step(z,.026)*f;
    c*=1.-.35*(1.-smoothstep(.0,.03,length(vec2(z-.032,vR.y-1.66))))*f;
    c=mix(c,vec3(.012),max(eye,brow*.75));c=mix(c,c*vec3(.45,.3,.3),mouth);
    if(k==8.&&vR.y<1.615&&vR.y>1.46){c=vD;rough=.9;}
  }
  // Packed bodies block the sky from below.
  float ao=mix(.32,1.,smoothstep(.0,1.6,vW.y))*(.75+.25*n.y);
  o=vec4(lit(c,vW,n,rough,ao),1.);}`],
  fighterShadow: [HEAD + 'uniform mat4 uVP;' + POSE + 'void main(){pose();gl_Position=uVP*vec4(P,1.);}', VOID],
  flag: [HEAD + 'uniform mat4 uVP;out vec3 vW,vN;' + FLAG + 'void main(){vW=flag();vN=N;gl_Position=uVP*vec4(vW,1.);}',
    HEAD + LIGHT + `in vec3 vW,vN;in vec2 vU;flat in float vCloth;uniform sampler2D uTex;out vec4 o;
void main(){vec3 n=normalize(vN);if(dot(n,uEye-vW)<0.)n=-n;
  vec3 c=vCloth>.5?lin(texture(uTex,vU).rgb):vec3(.30,.22,.09);
  o=vec4(lit(c,vW,n,vCloth>.5?.85:.5,1.),1.);}`],
  flagShadow: [HEAD + 'uniform mat4 uVP;' + FLAG + 'void main(){gl_Position=uVP*vec4(flag(),1.);}', VOID],
  solid: [HEAD + SOLID + 'out vec3 vW,vN,vC;out vec2 vU;void main(){vW=aP+vec3(uX,0.,0.);vN=aN;vC=aC;vU=aU;gl_Position=uVP*vec4(vW,1.);}', solidFragment(false)],
  leaves: [HEAD + SOLID + 'out vec3 vW,vN,vC;out vec2 vU;void main(){vW=aP+vec3(uX,0.,0.);vN=aN;vC=aC;vU=aU;gl_Position=uVP*vec4(vW,1.);}', solidFragment(true)],
  solidShadow: [HEAD + SOLID + 'void main(){gl_Position=uVP*vec4(aP+vec3(uX,0.,0.),1.);}', VOID],
  road: [HEAD + `uniform mat4 uVP;uniform vec3 uEye;out vec3 vW;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vW=vec3(uEye.x+(q.x-.5)*260.,0.,mix(24.,-60.,q.y));gl_Position=uVP*vec4(vW,1.);}`,
    HEAD + LIGHT + `in vec3 vW;out vec4 o;uniform sampler2DArray uSkin;uniform float uFront,uTime,uTick,uTick0,uAgo;
void main(){
  vec2 p=vW.xz;float walk=min(step(7.2,-p.y)+step(9.3,p.y),1.),road=1.-walk;
  vec4 a=texture(uSkin,vec3(p*.25,0.)),b=texture(uSkin,vec3(p*.25,3.)),big=texture(uSkin,vec3(p*.021,6.)),mid=texture(uSkin,vec3(p*.083+.4,6.));
  vec4 k=mix(a,b,walk);
  vec3 c=mix(vec3(.105,.10,.097),vec3(.27,.245,.215),walk)*k.r*2.;
  c*=.62+big.r*.5+mid.r*.28;
  // A resurfaced strip, wheel-worn lanes and dirt gathered at the kerb.
  float patch_=road*step(.57,texture(uSkin,vec3(floor(p.x/5.)*.137,.3,6.)).r)*step(abs(fract(p.x/5.)-.5),.36)*step(abs(p.y-1.),2.2);
  c*=1.-.3*patch_;
  c=mix(c,vec3(.20,.165,.125)*k.r*2.,road*smoothstep(5.6,8.4,abs(p.y)+mid.r*1.2-.6)*.4);
  float gut=step(7.,abs(p.y))*step(abs(p.y),7.25);c*=1.-.6*gut;
  // Paint wears off where the asphalt sits proud.
  float wear=smoothstep(.36,.6,a.r*.5+mid.r*.55),w=fwidth(p.x),t=abs(fract((p.x-uTick0)/uTick+.5)-.5)*uTick;
  c=mix(c,vec3(.52,.50,.46),road*step(p.y,7.)*(1.-smoothstep(.05,.05+w*1.5,t))*wear*.85);
  c=mix(c,vec3(.72,.46,.06),road*(1.-smoothstep(.12,.12+w*1.5,abs(p.x-uAgo)))*step(p.y,7.)*step(.35,fract(p.y*.8))*(.35+.65*wear));
  // Each side's ground carries a stain of its colour, strongest at the line.
  float s=p.x-uFront-sin(p.y*.62+uTime*.35)*.9-sin(p.y*1.7-uTime*.5)*.35;
  float edge=exp(-abs(s)*.09);
  c=mix(c,s<0.?vec3(.035,.17,.08):vec3(.26,.035,.03),road*step(abs(p.y),7.1)*(.07+.24*edge));
  c=mix(c,vec3(.62,.54,.40),road*(1.-smoothstep(.03,.34*(.4+mid.r),abs(s)))*.62*smoothstep(.3,.6,a.r));
  // Puddles left in the low spots.
  float wet=road*smoothstep(.565,.60,big.r*.55+mid.r*.45)*(1.-edge*.7);
  c*=1.-.55*wet;
  vec3 n=normalize(vec3((k.g-.5)*1.3*(1.-wet),1.,-(k.b-.5)*1.3*(1.-wet)));
  float ao=mix(1.,.45,smoothstep(-7.4,-8.6,p.y))*(1.-.4*road*exp(-pow((p.x-uFront)*.06,2.)));
  o=vec4(lit(c,vW,n,mix(k.a,.04,wet),ao),1.);}`],
  decal: [HEAD + `uniform mat4 uVP;uniform vec2 uMark[8];out vec2 vU;out vec3 vW;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 m=uMark[gl_InstanceID];
  vW=vec3(m.x+(q.x-.5)*4.8,.02,mix(8.75,7.35,q.y));vU=vec2(.01+q.x*.98,(m.y+.98-q.y*.96)/8.);gl_Position=uVP*vec4(vW,1.);}`,
    HEAD + LIGHT + `in vec2 vU;in vec3 vW;uniform sampler2D uTex;uniform sampler2DArray uSkin;out vec4 o;
void main(){vec4 t=texture(uTex,vU);if(t.a<.01)discard;float k=texture(uSkin,vec3(vW.xz*.25,0.)).r;
  o=vec4(lit(lin(t.rgb)*.75,vW,vec3(0.,1.,0.),.8,1.),t.a*mix(.6,1.,smoothstep(.34,.5,k)));}`],
  sprite: [HEAD + `layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;uniform mat4 uVP;uniform vec3 uRight,uUp;out vec2 vU;out float vA;flat out float vDust;
void main(){int k=int(a0.w);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  if(k==0){gl_Position=vec4(2.,2.,2.,1.);return;}
  float L=a1.w,r=(a0.x+a0.y)*3.,s=k==2?.15:.23;vA=1.;vDust=0.;
  if(k==1){s=.45+(1.-L)*1.5;vA=L*L*.5;r=fract(a1.x*7.3)*6.;vDust=1.;}
  vec2 c=mat2(cos(r),sin(r),-sin(r),cos(r))*((q-.5)*s);
  vU=(vec2(float(k-1)*128.,768.)+vec2(q.x,1.-q.y)*124.+2.)/1024.;
  gl_Position=uVP*vec4(a0.xyz+uRight*c.x+uUp*c.y,1.);}`,
    HEAD + SKY + `in vec2 vU;in float vA;flat in float vDust;uniform sampler2D uTex;out vec4 o;
void main(){o=texture(uTex,vU);o.rgb=vDust>.5?vec3(.74,.65,.54):o.rgb*.85;o.a*=vA;if(o.a<.01)discard;}`],
  // Dust kicked up along the line: a few big soft cards, no simulation.
  haze: [HEAD + `uniform mat4 uVP;uniform vec3 uRight,uUp;uniform float uTime,uFront;out vec2 vQ;out float vA;flat out float vS;
float h(float n){return fract(sin(n*91.7)*4375.5);}
void main(){float i=float(gl_InstanceID),l=5.+h(i)*4.,n=uTime/l+h(i+9.),t=fract(n),g=i+floor(n)*31.;
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)-.5;float s=1.6+t*3.4;vS=h(g);
  vec3 p=vec3(uFront+(h(g+1.)-.5)*13.,.3+t*1.7,(h(g+2.)-.5)*12.)+vec3(t*.9,0.,0.);
  vQ=q*2.;vA=sin(t*3.14)*.2;gl_Position=uVP*vec4(p+uRight*q.x*s+uUp*q.y*s*.7,1.);}`,
    HEAD + `in vec2 vQ;in float vA;flat in float vS;uniform sampler2DArray uSkin;out vec4 o;
void main(){float d=1.-dot(vQ,vQ);if(d<=0.)discard;float n=texture(uSkin,vec3(vQ*.16+vS*7.,6.)).r;o=vec4(.80,.70,.57,d*vA*smoothstep(.3,.65,n)*1.4);}`],
  sky: [HEAD + 'uniform vec3 uRight,uUp,uAhead;uniform vec2 uLens;out vec3 vD;void main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vD=uAhead+uRight*v.x*uLens.x+uUp*v.y*uLens.y;gl_Position=vec4(v,.9999,1.);}',
    HEAD + SKY + `in vec3 vD;uniform sampler2DArray uSkin;uniform float uTime;out vec4 o;
void main(){vec3 d=normalize(vD);vec3 c=sky(d+vec3(0.,.06,0.));
  vec2 q=d.xz/(abs(d.y)+.22)*.09+uTime*.0004;
  float n=texture(uSkin,vec3(q,6.)).r*.6+texture(uSkin,vec3(q*2.7+.3,6.)).r*.4;
  c=mix(c,vec3(1.05,.92,.80),smoothstep(.47,.66,n)*.75);o=vec4(film(c),1.);}`],
  // Runs once per layer at start-up. r albedo/2, gb slope, a roughness.
  bake: [HEAD + 'out vec2 v;void main(){v=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(v*2.-1.,0.,1.);}',
    HEAD + `in vec2 v;uniform int uLayer;out vec4 o;
float h(vec2 p,float n){p=mod(p,n);uvec2 q=uvec2(p)*uvec2(1597334673u,3812015801u);uint k=(q.x^q.y)*1597334673u;k^=k>>15;k*=2246822519u;return float(k>>8)/16777216.;}
float ns(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+1.,n),f.x),f.y);}
float fb(vec2 p,float n){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*ns(p+float(i)*.173,n);w*=.5;n*=2.;}return a/.97;}
float pebble(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=g+vec2(h(i+g,n),h(i+g+37.,n))-f;d=min(d,dot(c,c));}return 1.-sqrt(d);}
float crack(vec2 p,float n){return 1.-smoothstep(0.,.022,abs(fb(p,n)-.5));}
// Height in x, albedo in y, roughness in z.
vec3 mat(vec2 p){
  if(uLayer==0){float g=pebble(p,72.),k=crack(p+.3,5.)*smoothstep(.58,.7,ns(p,5.))*.6;return vec3(g*.5-k*.8,.27+g*.24+(h(floor(p*180.),180.)-.5)*.12-k*.22+(fb(p,6.)-.5)*.2,.86);}
  if(uLayer==1){float g=fb(p,8.),k=crack(p,2.)*smoothstep(.5,.66,ns(p+.2,3.)),f=smoothstep(.62,.7,fb(p+.6,4.));return vec3(fb(p,40.)*.35+g*.4-k*.5-f*.5,.36+g*.24-k*.18-f*.1,.9);}
  if(uLayer==2){vec2 q=p*vec2(8.,6.);float r=floor(q.y);q.x+=mod(r,2.)*.5;float x=fract(q.x),y=fract(q.y);
    float t=h(vec2(floor(mod(q.x,8.)),r),48.);return vec3(sin(x*3.14)*1.6-y*1.6,(.34+t*.24+(fb(p,8.)-.5)*.35)*mix(.45,1.,smoothstep(0.,.16,y))*mix(.62,1.,smoothstep(0.,.22,x)*smoothstep(1.,.78,x)),.85);}
  if(uLayer==3){vec2 q=p*vec2(10.,20.);float r=floor(q.y);q.x+=mod(r,2.)*.5;vec2 f=fract(q);float e=smoothstep(0.,.05,min(f.x,1.-f.x))*smoothstep(0.,.1,min(f.y,1.-f.y));
    float t=h(vec2(floor(mod(q.x,10.)),r),60.);return vec3(e*.9+fb(p,30.)*.3,(.36+t*.16+(fb(p,9.)-.5)*.3)*mix(.45,1.,e),.88);}
  if(uLayer==4){float y=fract(p.y*36.),r=smoothstep(.58,.75,fb(p*1.,7.));return vec3(sin(y*3.14)*.9,.42+sin(y*3.14)*.1-r*.16+(fb(p,5.)-.5)*.2,mix(.5,.9,r));}
  if(uLayer==5){float a=fb(p,3.),f=sin((p.x*2.+a*2.2)*6.283)*.5+.5;return vec3(f*2.4+fb(p,7.)*3.4,.36+f*.13+fb(p,7.)*.14,.9);}
  float a=fb(p,4.);return vec3(a*.3,a,.75);}
// One texel is one pixel here, so screen derivatives are the slope.
void main(){vec3 m=mat(v);float k=uLayer==5?7.:1.6;o=vec4(m.y,clamp(.5-vec2(dFdx(m.x),dFdy(m.x))*k*.5,0.,1.),m.z);}`],
}
