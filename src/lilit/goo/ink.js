/* How the goo is painted. Cones melt into a field; at a modest size the field gets its relief and its cords; the ink over it is drawn at full size,
   in flat tones like a cartoon, so every edge stays sharp and the heavy part is only paid for once. */
window.LilitInk = (() => {
  // The pointer as a solid thing: tip first, y down, the whole arrow is 1 tall.
  const OUTLINE = [
      [0, 0],
      [0, 0.88],
      [0.21, 0.69],
      [0.35, 1],
      [0.49, 0.94],
      [0.35, 0.63],
      [0.63, 0.63],
    ],
    MIDDLE = [0.22, 0.56],
    ROUND = 0.42,
    SHADOW = 24; // a fingertip is a little longer than it is wide
  // Both clocks of the pattern run in a ring: left to grow, after half a working day they outgrow the precision of the card and the strokes break along straight lines. The noise repeats every 64 cells and every speed fits LOOP a whole number of times, so the ring has no seam.
  const LOOP = 12800,
    TURNS = 40 * Math.PI,
    hum = ([loud, petals, ring, turn]) => [loud, petals, ring, turn % TURNS];
  const COMMON = `
uniform vec3 uDeep,uInk,uGloss; uniform float uT,uFlow;
float h21(vec2 p){p=fract(mod(p,64.)*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
  // uCast: where a pointer sits in it or was pulled out: its tip, its height (below zero for a finger), how open the hole is. From 0 down to -1 the meat it closed with turns back into skin.
  const CAST = `
uniform vec4 uCast[2]; const vec2 OUT[7]=vec2[7](${OUTLINE.map(p => `vec2(${p.map(v => v.toFixed(2))})`)}),MIDDLE=vec2(${MIDDLE});
float hole(vec4 c,vec2 P){
  float s=abs(c.z); if(s<1.) return 1e3; vec2 p=(P-c.xy)/s; if(dot(p-MIDDLE,p-MIDDLE)>9.) return 1e3; if(c.z<0.){p-=MIDDLE; p.y-=clamp(p.y,-.16,.20); return (length(p)-${ROUND - 0.1})*s;}
  vec2 f=p-OUT[0]; float d=dot(f,f),k=1.; for(int i=0,j=6;i<7;j=i,i++){vec2 e=OUT[j]-OUT[i],w=p-OUT[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b)); bvec3 t=bvec3(p.y>=OUT[i].y,p.y<OUT[j].y,e.x*w.y>e.y*w.x); if(all(t)||all(not(t)))k=-k;}
  return (k*sqrt(d)-.05)*s;
}`;
  const QUAD_VS = `#version 300 es
in vec2 a; out vec2 v; void main(){v=a*2.-1.;gl_Position=vec4(v,0,1);}`;
  // Pass one: every cone adds its weight, so neighbours melt together. It also leaves the direction it runs in, for the brush.
  const FIELD_VS = `#version 300 es
in vec2 a; in vec4 aA,aB,aC,aD,aE; out vec2 vP; flat out vec4 vA,vB,vC,vD,vE; uniform vec4 uView; uniform float uK;
void main(){
  vec2 d=aB.xy-aA.xy; float l=length(d),w=max(aA.z,aB.z)+5.*uK; vec2 x=l>.01?d/l:vec2(1,0),q=a*2.-1.;
  vP=mix(aA.xy,aB.xy,a.x)+x*q.x*w+vec2(-x.y,x.x)*q.y*w; vA=aA; vB=aB; vC=aC; vD=aD; vE=aE; gl_Position=vec4((vP.x-uView.x)/uView.z,-(vP.y-uView.y)/uView.w,0,1);
}`;
  // vC: whether the cone goes on past its start or its end. Neighbours in a run share the joint, so it leaves no knuckle. Then: skin or torn meat, and how far it stands apart from what lies under it.
  const FIELD_FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vA,vB,vC,vD,vE; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uK,uH,uR,uWins,uRound[12]; uniform vec4 uWin[12];
float open(float code){ // 1 where nothing lies over this cone, less where it is sinking under a window: the windows are the bits of the code, how far it is down is the rest
  if(code<1.5) return code; float c=code-2.,bits=floor(c/64.),deep=c-bits*64.; int m=int(bits); for(int i=0;i<12;i++){ if(float(i)>=uWins) break; if(((m>>i)&1)==0) continue; vec4 w=uWin[i]; vec2 q=abs(vP-(w.xy+w.zw)*.5)-(w.zw-w.xy)*.5+uRound[i]; if(length(max(q,0.))+min(max(q.x,q.y),0.)<uRound[i]) return deep>62.5?0.:exp(-deep*.4); } return 1.;
}
void main(){
  vec2 p=vP-vA.xy,b=vB.xy-vA.xy; float l=max(length(b),1e-3),x=dot(p,b)/l,e=uK*1.3,h=clamp(x/l,-vC.x*e/l,1.+vC.y*e/l),r=max(mix(vA.z,vB.z,clamp(h,-.7,1.7)),.5),q=length(p-b*h),d=q-r;
  float fade=(1.-smoothstep(2.5,5.,d/uK))*(mix(1.,smoothstep(-e,e,x),vC.x)-smoothstep(-e,e,x-l)*vC.y); if(fade<=0.) discard;
  float raw=floor(vC.z/8.); raw=mix(raw/200.-1.,vC.z-raw*8.-2.,clamp(h,0.,1.)); float w=exp(min(-d/uK,7.))*fade,H=d<0.?sqrt(r*r-q*q):-d*1.5; o0=vec4(w,w*r*.002,w*raw,w*open(vC.w)); o2=mix(vD,vE,clamp(h,0.,1.))*w; vec2 g=b/l; float lean=exp(clamp((H+mix(vA.w,vB.w,clamp(h,0.,1.))-uR*.36)/uH,-8.5,8.))*fade;
  float side=dot(p,vec2(-g.y,g.x))/r; o1=vec4(lean,vec2(g.x*g.x-g.y*g.y,2.*g.x*g.y)*lean*l/(l+r),clamp(side,-1.3,1.3)*lean); // and how far across the limb this point is, so cords can run along it
}`;
  // Pass two: which way the surface leans, where the cords run, where light sits under them.
  const RELIEF_FS = `#version 300 es
precision highp float; in vec2 v; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uMass,uDome,uFrame; uniform vec4 uView,uVoice; uniform vec2 uCore; uniform float uK,uH,uR,uE,uAmp,uMorph,uTwist,uRim; uniform vec3 uDrift; uniform vec2 uPart;
${COMMON}${CAST}
mat2 turn; vec2 shift; vec2 own(vec2 P){return turn*(P-uCore)/uR+shift;} // where a point was before its piece was carried off
vec2 grain; // where a point lies on its own fold, for the brush
vec2 cord(float x,float along,float id){float u=abs(fract(x)-.5),h=h21(vec2(id,3.7)); grain=vec2(id*7.+u*9.,along*3.4-uFlow*.10); return vec2(sqrt(max(1.-4.*u*u,0.))*(.55+.45*h),smoothstep(.27,.49,u));}
// heavy folds that lie over one another; no middle, nothing repeats, the current turns by itself
vec2 fold(vec2 d){
  float tw=uTwist*exp(-dot(d,d)*1.5)+uDrift.z-.75; d=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*d+uDrift.xy;
  float n=d.y+1.50*(vn(vec2(d.x*1.15-uFlow*.05,d.y*.27+uFlow*.045))-.5)+.34*(vn(vec2(d.x*2.5+uFlow*.06,d.y*.55+4.-uFlow*.05))-.5),x=n*2.9; // it bends as it likes along the fold and hardly at all across it, so a fold never closes into a ring: a ring looks like an eye
  float f=fract(x),id=floor(x),up=min(f/.86,1.),h=h21(vec2(id,3.7)),dense=smoothstep(.10,.03,fwidth(x)),lip=smoothstep(1.,.90,f),many=3.+floor(h*2.),rib=fract(f*many)-.5; grain=vec2(id*7.+f*6.,d.x*1.4-uFlow*.09); // long quiet strokes that only ever run with the fold: anything across it turns into a net
  return vec2(sqrt(max(1.-(1.-up)*(1.-up),0.))*lip*1.25+.20*dense*sqrt(max(1.-4.*rib*rib,0.)),max(smoothstep(.84,.93,f),smoothstep(.055,.0,f)*.9)+.38*dense*smoothstep(.40,.5,abs(rib))*step(.64,h21(vec2(id,floor(f*many+.5)))));
}
// It has no mouth: every sound stands on its surface as a figure, the way sand does on a plate that is being bowed.
float figure(vec2 P){
  vec2 d=(P-uCore)/uR; float r=length(d),a=atan(d.y,d.x)+.35*sin(r*2.6-uVoice.w*.15); return cos(r*mix(17.,10.,uVoice.z)-uVoice.w)*mix(cos(a*uVoice.y),1.,uVoice.z)*smoothstep(.10,.34,r)*smoothstep(1.5,.6,r);
}
float height(vec2 uv,vec2 P){
  vec2 a=texture(uMass,uv).rg; float D=uK*log(max(a.x,1e-4)),r=a.y/max(a.x,1e-4)*500.,e=min(max(r,1.),uR*.23),t=clamp(D/e,0.,1.);
  float z=e*sqrt(max(1.-(1.-t)*(1.-t),0.)); vec2 m=own(P)/.40; m+=vec2(vn(m+uFlow*.16),vn(m+7.3-uFlow*.13))*1.5;
  for(int i=0;i<2;i++){float s=abs(uCast[i].z),d=hole(uCast[i],P)/max(s,1.); if(d<2.) z+=(exp(-pow((d-.24)/.20,2.))*.34-smoothstep(.06,-.10,d)*.35)*s*max(uCast[i].w,0.);} // the flesh is pushed out into a lip all round it
  return z+((vn(m*vec2(1.,.8)+uFlow*.10)-.5)*uR*.17*(1.-uMorph*.8)+figure(P)*uR*.060*uVoice.x)*t*t;
}
void main(){
  vec2 uv=(v*.5+.5)*uPart,P=vec2(uView.x+v.x*uView.z,uView.y-v.y*uView.w),a=texture(uMass,uv).rg; if(a.x<.25){o0=vec4(0);o1=vec4(0);return;}
  float D=uK*log(max(a.x,1e-4)),r=a.y/max(a.x,1e-4)*500.,scale=uR/430.; vec4 fr=texture(uFrame,uv)/a.x; turn=mat2(1.+fr.x,-fr.y,fr.y,1.+fr.x); shift=fr.zw; vec2 M=own(P); vec2 s=vec2(uE/uView.z,uE/uView.w)*.5*uPart;
  float gx=height(uv+vec2(s.x,0),P+vec2(uE,0))-height(uv-vec2(s.x,0),P-vec2(uE,0)),gy=height(uv+vec2(0,s.y),P-vec2(0,uE))-height(uv-vec2(0,s.y),P+vec2(0,uE));
  vec2 k=fold(M);
  float meat=smoothstep(.15,.75,texture(uMass,uv).b/a.x),cover=smoothstep(6.*scale,60.*scale,D)*(1.-uMorph*.85)*(1.-meat*.9),brush=(vn(grain)-.5)*.42*mix(.35,1.,smoothstep(.12,.05,fwidth(grain.x)/6.)); if(cover<.99){ vec4 o=texture(uDome,uv); float u=clamp(o.a/max(o.r,1e-5),-1.2,1.2); brush=mix(brush*cover,sin(u*8.+vn(M*7.)*2.2)*(uRim>1.&&uRim<1.4?.05:.20),(1.-cover)*max(1.-smoothstep(30.*scale,64.*scale,r),meat)); } // on anything lean the ink runs along it
  vec2 lines=k*cover; if(uRim>1.4){ vec4 o=texture(uDome,uv); float u=clamp(o.a/max(o.r,1e-5),-1.2,1.2)*1.15+(vn(M*1.9)-.5)*.75; lines=vec2(cord(u,M.x+M.y,floor(u)).x*.8,smoothstep(.41,.485,abs(fract(u)-.5))*.45)*smoothstep(8.*scale,30.*scale,D)*(1.-meat*.8); k.x=lines.x; brush+=(vn(grain)-.5)*.22; }
  if(uRim>1.){ float own_=smoothstep(.45,.95,texture(uMass,uv).a/a.x); lines*=own_; k*=own_; brush*=own_; } // a slab has strands running down its length instead of folds
  vec4 near=texture(uMass,uv+(vec2(vn(M*8.),vn(M*7.+9.))+.16*vec2(vn(M*15.),vn(M*14.+5.))-.58)*uR*.22/uView.zw*.5*uPart); // skin gives way to meat along a torn line and never where a limb happens to end
  o0=vec4(gx,gy,lines); o1=vec4(brush,near.r>.6?near.b/near.r:texture(uMass,uv).b/a.x,k.x,figure(P)*uVoice.x);
}`;
  // The glass over what lies under it: a skin that is stretched, so nothing sharp of what is below gets through, and a thin strand does not lift it at all. The body's height, smoothed along one axis and then along the other, in a small picture of its own.
  const SHEET_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 c; uniform sampler2D uFrom; uniform vec2 uPart,uStep; uniform float uK,uR,uFirst;
void main(){
  vec2 uv=(v*.5+.5)*uPart,most=uPart-.5/vec2(textureSize(uFrom,0)); float sum=0.,all=0.; for(int i=-6;i<=6;i++){float k=float(i),w=exp(-k*k/9.); vec4 a=texture(uFrom,clamp(uv+uStep*k,vec2(0),most)); sum+=w*(uFirst>.5?smoothstep(8.,120.,uK*log(max(a.x,1e-5))*430./uR):a.x); all+=w;} c=vec4(sum/all);
}`;
  // Pass three: three flat tones, light that only gets out through the cracks, one line round it all.
  const INK_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 c; uniform sampler2D uMass,uLean,uCords,uSheet; uniform vec4 uView; uniform float uK,uR,uPx,uE,uRim,uAmp,uMorph,uBack,uFade,uDrop; uniform vec3 uLamp[3]; uniform vec2 uPart,uPart2,uPart3; uniform vec4 uShape,uWin[12]; uniform float uWins,uRound[12],uShare[12],uLift,uPush; uniform vec4 uRing[2],uRingBox[2],uDent[2],uDentBox[2];
${COMMON}${CAST}
float dusk(vec2 P){float k=1.; for(int i=0;i<12;i++){if(float(i)>=uWins)break; vec4 w=uWin[i]; vec2 q=abs(P-(w.xy+w.zw)*.5)-(w.zw-w.xy)*.5+uRound[i]; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-uRound[i]; if(d>0.) k*=1.-.72*uShare[i]*exp(-d/(26.*uR/430.));} return k;} // it is dark where it comes out from under a window
// How far its shadow falls says how high it is over the glass.
float fall(vec2 uv){vec4 b=texture(uMass,uv+vec2(-.50,.80)*uLift*uR*.62/uView.zw*.5*uPart); return smoothstep(-44.,30.+110.*uLift,uK*log(max(b.x,1e-5))*430./uR)*smoothstep(.35,.65,b.w/max(b.x,1e-3))*mix(.28,.46,min(uLift,1.));}
// A ring that runs over the glass from where it was struck: the side of it that looks at the light is bright and the other dark.
vec4 wave(vec2 P){
  float lit=0.; for(int i=0;i<2;i++){vec4 q=uRing[i],w=uRingBox[i]; if(q.w<=0.||P.x<w.x||P.y<w.y||P.x>w.z||P.y>w.w) continue; vec2 d=P-q.xy; float l=max(length(d),1.),slope=0.; for(int k=0;k<2;k++){float u=(l-q.z*(1.-.42*float(k)))/(uR*(.10+.05*q.z/uR)); slope+=u*exp(-u*u)*(1.-.45*float(k));} lit+=dot(d/l,vec2(-.6,-.8))*slope*q.w*smoothstep(0.,uR*.35,q.z);}
  for(int i=0;i<2;i++){vec4 q=uDent[i],w=uDentBox[i]; if(q.w==0.||P.x<w.x||P.y<w.y||P.x>w.z||P.y>w.w) continue; vec2 d=P-q.xy; float l=max(length(d),1.),u=l/q.z; lit+=dot(d/l,vec2(-.6,-.8))*u*exp(-u*u*1.35)*q.w*1.05;} // it bends up over something that pushes from below and down under a weight
  float up=clamp(lit*1.9,0.,1.)*.6,down=clamp(-lit*1.9,0.,1.)*.40; return vec4(vec3(up),up+down*(1.-up));
}
// What lies under a window shows as through frosted glass: a soft patch of its colour, and the glass over it is pushed up a little, light on one side and in shade on the other. Round a hole it has made the glass bends down to it.
vec4 buried(vec4 a){
  float all=smoothstep(.35,.65,(a.x-a.w)/a.x); if(all<=0.) return vec4(0); vec2 at=(v*.5+.5)*uPart3,s=30.*uR/430./uView.zw*.5*uPart3,g=vec2(texture(uSheet,at+vec2(s.x,0)).x-texture(uSheet,at-vec2(s.x,0)).x,texture(uSheet,at+vec2(0,s.y)).x-texture(uSheet,at-vec2(0,s.y)).x); float h=texture(uSheet,at).x;
  float lit=-dot(g,vec2(-.6,.8))*1.5*(1.+.9*uPush),up=clamp(lit,0.,1.)*.55,lip=smoothstep(-46.,-4.,uK*log(max(a.w,1e-5))*430./uR),down=min(clamp(-lit,0.,1.)*.50+.42*lip,.7),tint=.46*smoothstep(.04,.80,h); up*=1.-lip; vec4 through=vec4(uInk*tint+uDeep*down*(1.-tint),tint+down*(1.-tint)); return (vec4(vec3(1.)*up,up)+through*(1.-up))*all;
}
const vec3 SORE=vec3(.86,.20,.72);
float whorl(vec2 p,float grit){vec2 f=p+vec2(.03*sin(p.y*9.),0.); f.y-=clamp(f.y,-.02,1.); return sin(length(f)*62.+grit*1.2)*.30-.10;} // the lines of a fingertip
vec3 torn(float shade,float w){vec3 c=mix(vec3(.10,.012,.075),vec3(.46,.040,.22),smoothstep(-.16-w,-.16+w,shade)); c=mix(c,vec3(.84,.17,.38),smoothstep(.10-w,.10+w,shade)); return mix(c,vec3(1.,.70,.78),smoothstep(.34-w,.34+w,shade));}
void main(){
  vec2 uv=(v*.5+.5)*uPart,at=(v*.5+.5)*uPart2,P=vec2(uView.x+v.x*uView.z,uView.y-v.y*uView.w); float seen=uFade; vec4 a=texture(uMass,uv); float scale=uR/430.,lies=step(1.,uRim),shadow=(lies<.5||uDrop==0.)&&uLift>0.?fall(uv):0.; vec4 below=vec4(0); if(lies<.5&&uWins>0.&&a.x>1e-4) below=buried(a)*seen; if(uRing[0].w>0.||uDent[0].w!=0.){vec4 w=wave(P)*seen; below=w+below*(1.-w.a);} if(lies>0.&&uShape.z==0.&&uDrop>0.){vec4 b=texture(uMass,uv+vec2(-.62,.78)*uDrop*scale/uView.zw*.5*uPart); shadow=.62*(1.-smoothstep(.3,.9,a.x))*step(.9,b.x)*smoothstep(.45,.52,b.w/max(b.x,1e-3));} if(a.x<.6){c=vec4(0,0,0,shadow*seen)+below;return;} float r=a.y/a.x*500.; vec4 q=texture(uCords,at); float meat=smoothstep(.36,.46,q.y+q.x*.22),D=uK*log(max(lies>0.?a.x:a.w,1e-6))+(min(q.z,1.2)-.85)*3.*scale*smoothstep(40.*scale,120.*scale,r)*(1.-uMorph)*(1.-meat)+meat*q.x*18.*scale+lies*(1.-meat)*q.x*16.*scale,A; if(lies>0.&&uShape.z==0.) for(int i=0;i<2;i++) if(uCast[i].w>0.) D=min(D,hole(uCast[i],P)+(1.-uCast[i].w)*abs(uCast[i].z)*.26); // pressed against the pointer it takes the shape of its edge
  vec2 turned=vec2(0); if(uShape.z!=0.){ float s=abs(uShape.z),k1=cos(uShape.w),k2=sin(uShape.w); vec2 p=turned=mat2(k1,-k2,k2,k1)*(P-uShape.xy); D=min(D,-hole(vec4(0.,0.,uShape.z,1.),p)+(vn(p/s*7.)-.4)*s*.045); } // meat that has set in the shape of a pointer: where its tip is, how tall, how far it leans
  A=smoothstep(-.5*uPx,.5*uPx,D)*(lies>0.?smoothstep(.42,.50,a.w/a.x+(vn(P/uR*7.)-.5)*.5):1.); if(A<=0.){c=vec4(0,0,0,shadow*seen)+below;return;} // what lies on top drops one flat shadow, so it reads as a thing with weight
  float thin=1.-smoothstep(5.*scale,34.*scale,r),cover=smoothstep(6.*scale,60.*scale,D)*(1.-uMorph*.85); vec4 m=texture(uLean,at); float glow=0.; for(int i=0;i<3;i++){float d=length(P-uLamp[i].xy)/uR; glow=max(glow,uLamp[i].z*exp(-d*d*2.6));} float far_=clamp(-log(max(glow,1e-3))*.42,0.,2.); vec2 st=5.*scale/uView.zw*.5*uPart2;
  vec3 n=normalize(vec3(-m.xy,2.*uE)); n=normalize(n+vec3(m.z-texture(uLean,at+vec2(st.x,0)).z,m.z-texture(uLean,at+vec2(0,st.y)).z,0.)*3.4);
  float wet=lies*(1.-smoothstep(26.*scale,70.*scale,r))*(1.-meat),brush=q.x,ridge=m.z,key=dot(n,normalize(vec3(-.45,.60,.66))),lam=wet*.26+key*.72+ridge*.34*(1.-uMorph*.7)+brush*(1.-thin)*(1.-uMorph*.6)+(1.-cover)*.10+glow*.13+uMorph*.30,w1=fwidth(lam)*.8+.004,lit1=smoothstep(.38-w1,.38+w1,lam),lit2=smoothstep(.80-w1,.80+w1,lam),back=dot(n,normalize(vec3(.72,-.52,.46)))+brush*.8+ridge*.10,w5=fwidth(back)*.8+.004,under=smoothstep(.74-w5,.74+w5,back);
  float spark=wet*.115+dot(n,normalize(vec3(-.34,.46,.82)))+brush*.42*(1.-uMorph*.6)+ridge*.05+uMorph*.135,w2=fwidth(spark)*.8+.003,hot=smoothstep(1.075-w2,1.075+w2,spark)*max(1.-thin,wet)*max(smoothstep(.12,.26,far_),wet);
  vec3 col=vec3(.022,.011,.040); col=mix(col,mix(uDeep*.80,vec3(.17,.045,.20),.30),lit1); col=mix(col,mix(uDeep,uInk,.42),under); col=mix(col,mix(uInk*.86,vec3(.42,.13,.52),.28),lit2); col=mix(col,mix(uGloss,vec3(1.),.35),hot*.92);
  float loud=max(q.w,0.),gap=m.w*(1.-uMorph),leak=exp(-far_*(3.4-1.4*uAmp))+.55*smoothstep(.35,.95,loud),run=.5+.5*sin(uFlow*2.3998823-far_*9.),in_=gap+brush*.35+.22*loud*step(.05,gap),w3=fwidth(in_)+.01; vec3 fire=mix(mix(SORE*.55,uInk,.35)*(.30+.55*step(.62,run)),mix(uInk,uGloss,.30+.45*step(.52,leak)),smoothstep(.27,.29,leak+brush*.12)); col=mix(col,fire,smoothstep(.62-w3,.62+w3,in_)*smoothstep(.02,.10,leak+.25*step(.62,run)));
  float horn=smoothstep(-.35,-.75,a.z/a.x),sleek=smoothstep(-.03,-.14,a.z/a.x); col=mix(col,mix(vec3(.030,.014,.055),mix(uDeep,uInk,.35),step(.62,lam)),horn); // tips are dark and hard; sleek matter keeps its skin however thin it is drawn
  // stretched thin it burns: two flat tones along the strand, torn at the ends like a dry brush
  float raw=max((1.-smoothstep(mix(9.,1.,lies)*scale,mix(24.,3.,lies)*scale,r))*.85*(1.-sleek),meat*.96)*smoothstep(3.*scale,7.*scale,D)*(1.-uMorph)*(1.-horn),wr=fwidth(brush)+.02,shade=brush+(lam-.55)*.55; if(uShape.z<0.) shade=mix(shade,whorl(turned/-uShape.z-MIDDLE,brush*.5),.8); col=mix(col,torn(shade,wr),raw); // torn meat, its grain runs along the fibre
  float sore=q.y+q.x*.22,lip=smoothstep(.17,.22,sore)*(1.-smoothstep(.27,.31,sore))*(1.-lies)*(1.-uMorph),cut=smoothstep(.28,.32,sore)*(1.-smoothstep(.44,.52,sore))*(1.-lies)*(1.-uMorph); col=mix(col,mix(uGloss,vec3(1.,.72,.86),.30),lip*.85); col=mix(col,vec3(.05,.006,.045),cut*.9); // the skin curls up along a tear: a bright lip, and the dark where the meat goes in under it
  float hot2=((1.-smoothstep(4.*scale,17.*scale,r))*(1.-.85*sleek)+brush*1.3)*(1.-meat*.95)*(1.-lies)*(1.-horn),wh=fwidth(hot2)+.01; col=mix(col,mix(uInk,uGloss,.42),smoothstep(.40-wh,.40+wh,hot2)); col=mix(col,mix(uGloss,vec3(1.),.35),smoothstep(.72-wh,.72+wh,hot2));
  // the hole: its far wall is meat and catches the light, the near one and the floor are dark; it closes from the edges, and what closed it stays sore for a while
  if(lies<.5) for(int i=0;i<2;i++){
    vec4 k=uCast[i]; float s=abs(k.z),d=hole(k,P); if(d>s*.6) continue; float o=clamp(k.w,0.,1.),sore=clamp(1.+k.w,0.,1.),in1=d+(1.-o)*s*.26; vec2 p=(P-k.xy)/s-MIDDLE; float grit=(vn(vec2(p.x*8.+p.y*3.+k.x*.01,p.y*2.4-p.x))-.5)*.9;
    float edge=smoothstep(uPx,-uPx,d-s*.03*o); col=mix(col,torn(grit+.12-in1/s*.5,.05),edge*smoothstep(0.,.35,sore+grit*.5*(1.-sore))); if(o<=0.) continue;
    float deep=hole(vec4(k.xy+vec2(.10,.15)*s,k.z,k.w),P)+(1.-o)*s*.26,wall=smoothstep(uPx,-uPx,in1);
    if(k.z<0.){ col=mix(col,torn(whorl(p,grit),.05)*.85,wall); col=mix(col,vec3(.012,.006,.020),smoothstep(uPx*1.6,uPx*.4,abs(in1))); continue; } // a finger leaves its print
    col=mix(col,torn(grit*.7-.10+.30*smoothstep(.0,.16,deep/s),.05)*.8,wall); col=mix(col,vec3(.016,.006,.022),wall*smoothstep(uPx,-uPx,deep)); col=mix(col,vec3(.012,.006,.020),smoothstep(uPx*1.6,uPx*.4,abs(in1)));
  }
  float fine=mix(1.,mix(mix(.30,.95,step(1.9,uRim)),1.,smoothstep(8.*scale,60.*scale,r)),lies),dark=lies*(2.5+5.*max(dot(n.xy,vec2(.62,-.78)),0.))*smoothstep(.45,.95,a.w/a.x)*scale*fine; col=mix(col,mix(vec3(.012,.006,.020),mix(mix(uInk,uGloss,.30),SORE*.22,(1.-lies)*smoothstep(.10,.30,a.z/a.x)),step(.5,uRim)),1.-smoothstep(4.5*scale*fine,6.*scale*fine,D-dark)); col=mix(col,vec3(.012,.006,.020),lies*(1.-smoothstep(dark-uPx,dark,D))); // what lies on top has a dark line outside the bright one, heavier on the side away from the light
  col=col/(1.+max(max(col.r,col.g),col.b)*.14); col=mix(col,uDeep*.25+col*.62,uBack); if(lies<.5) col*=dusk(P); c=vec4(col*A,A+(1.-A)*shadow)*seen+below*(1.-A);
}`;

  const program = (gl, vs, fs, at) => {
    const p = gl.createProgram();
    [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ].forEach(([kind, src]) => {
      const s = gl.createShader(kind);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    });
    at.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  };
  const FIELD = 1400,
    RELIEF = 1050,
    SHEET = 300,
    SOFT = 17,
    GRAIN = 256; // the longest side of the first two pictures and of the glass; how far apart it is felt when it is smoothed; their memory grows by so much at a time and is never given back: asking for it anew is what makes a frame late

  class Painter {
    constructor(gl, { SIZE, MAX }) {
      this.gl = gl;
      this.SIZE = SIZE;
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
        throw new Error('float render targets are not available');
      this.field = program(gl, FIELD_VS, FIELD_FS, ['a', 'aA', 'aB', 'aC', 'aD', 'aE']);
      this.relief = program(gl, QUAD_VS, RELIEF_FS, ['a']);
      this.sheet = program(gl, QUAD_VS, SHEET_FS, ['a']);
      this.ink = program(gl, QUAD_VS, INK_FS, ['a']);
      this.mass = this.target(3);
      this.lean = this.target(2);
      this.glass = [this.target(1), this.target(1)];
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      this.flat = gl.createVertexArray();
      this.vao = gl.createVertexArray();
      for (const v of [this.flat, this.vao]) {
        gl.bindVertexArray(v);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      }
      this.cones = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cones);
      gl.bufferData(gl.ARRAY_BUFFER, MAX * SIZE * 4, gl.DYNAMIC_DRAW);
      [
        [1, 4, 0],
        [2, 4, 16],
        [3, 4, 32],
        [4, 4, 48],
        [5, 4, 64],
      ].forEach(([i, n, off]) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, SIZE * 4, off);
        gl.vertexAttribDivisor(i, 1);
      });
      gl.bindVertexArray(null);
    }
    target(n) {
      const { gl } = this;
      return { fbo: gl.createFramebuffer(), tex: Array.from({ length: n }, () => gl.createTexture()), w: 0, h: 0 };
    }
    into(t, w, h) {
      const { gl } = this;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.viewport(0, 0, w, h);
      const part = () => [w / t.w, h / t.h];
      if (t.w >= w && t.h >= h) return part();
      [w, h].forEach((v, i) => {
        const k = i ? 'h' : 'w';
        t[k] = Math.max(t[k], Math.ceil(v / GRAIN) * GRAIN);
      });
      t.tex.forEach((tex, i) => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, t.w, t.h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        for (const [n, v] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
          gl.texParameteri(gl.TEXTURE_2D, n, v);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, tex, 0);
      });
      gl.drawBuffers(t.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      return part();
    }
    use({ p, u }, floats, textures) {
      const { gl } = this;
      gl.useProgram(p);
      for (const [n, v] of Object.entries(floats))
        if (u[n])
          gl[
            Array.isArray(v) || ArrayBuffer.isView(v)
              ? `uniform${n === 'uShare' || n === 'uRound' ? 1 : v.length > 4 ? (v.length % 4 ? 3 : 4) : v.length}fv`
              : 'uniform1f'
          ](u[n], v);
      Object.entries(textures).forEach(([n, tex], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(u[n], i);
      });
      gl.bindVertexArray(this.flat);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    /** mass: a list of cones. o: { view [x, y, half w, half h], W, H, at (the lower left corner of that picture on the canvas), target, R, K, colors, t, flow, core [x, y], box [x0, y0, x1, y1] (nothing of it lies outside), cast [x, y, height, open] twice over (where a pointer sits in it), voice [loud, petals, round, phase], lamps [x, y, strength] three times over (the light inside), twist, drift [x, y, turn] (how far the folds have wandered through it), amp, morph, back, rim (above 1: it lies over something; above 1.4: strands run along it in place of folds), shape [x, y, height, lean] (cut to the outline of a pointer), drop (how far its shadow falls), windows [x0, y0, x1, y1] one after another (what lies over some of it; which cones those are says their `free`), shares (how much of it is under each), lift (how high it is over the glass, 1 at the top of a leap; 0 throws no shadow), push (how hard it presses the glass from below), rings [{ at: [x, y, how far it has got, strength], box }] (what runs over a window that was struck), rounds (the corners of each), fade } */
    draw(mass, o) {
      if (!mass.count) return;
      const { gl, field } = this,
        { W, H, R, K, colors, view } = o,
        size = most => {
          const k = Math.min(1, most / Math.max(W, H));
          return [Math.round(W * k), Math.round(H * k)];
        },
        [w, h] = size(FIELD),
        [rw, rh] = size(RELIEF);
      const { box } = o,
        only = (w, h, more, [ox, oy] = [0, 0]) => {
          if (!box) return;
          const at = [
            (box[0] - view[0]) / view[2],
            (view[1] - box[3]) / view[3],
            (box[2] - view[0]) / view[2],
            (view[1] - box[1]) / view[3],
          ].map((v, i) => Math.round((v * 0.5 + 0.5) * (i % 2 ? h : w)) + (i < 2 ? -more : more));
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(at[0] + ox, at[1] + oy, Math.max(at[2] - at[0], 0), Math.max(at[3] - at[1], 0));
        }; // each picture a little smaller than the one it reads, so nothing old gets in
      const { mass: mid, lean } = this;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.activeTexture(gl.TEXTURE0);
      const uPart = this.into(mid, w, h);
      only(w, h, 14 + Math.ceil((((SHADOW * R) / 430) * h) / view[3] / 2));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cones);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mass.cones.subarray(0, mass.count * this.SIZE));
      const u = {
        uView: view,
        uK: K,
        uH: R * 0.16,
        uR: R,
        uT: o.t,
        uFlow: o.flow % LOOP,
        uDeep: colors.deep,
        uInk: colors.ink,
        uGloss: colors.gloss,
        uCore: o.core ?? [0, 0],
        uVoice: hum(o.voice ?? [0, 3, 0, 0]),
        uLamp: o.lamps ?? [0, 0, 1, 0, 0, 0, 0, 0, 0],
        uTwist: o.twist ?? 0,
        uDrift: o.drift ?? [0, 0, 0],
        uAmp: o.amp ?? 0,
        uMorph: o.morph ?? 0,
        uCast: o.cast ?? [0, 0, 0, 0, 0, 0, 0, 0],
        uE: Math.max((view[3] * 2) / rh, 1.6),
        uPx: (view[3] * 2) / H,
        uRim: o.rim ?? 0.3,
        uBack: o.back ?? 0,
        uFade: o.fade ?? 1,
        uDrop: o.drop ?? SHADOW,
        uShape: o.shape ?? [0, 0, 0, 0],
        uLift: o.lift ?? 0,
        uPush: o.push ?? 0,
        uRing: [...(o.rings ?? []).flatMap(q => q.at), ...Array(8).fill(0)].slice(0, 8),
        uRingBox: [...(o.rings ?? []).flatMap(q => q.box), ...Array(8).fill(0)].slice(0, 8),
        uDent: [...(o.dents ?? []).flatMap(q => q.at), ...Array(8).fill(0)].slice(0, 8),
        uDentBox: [...(o.dents ?? []).flatMap(q => q.box), ...Array(8).fill(0)].slice(0, 8),
        uWins: (o.windows?.length ?? 0) / 4,
        uWin: [...(o.windows ?? []), ...Array(48).fill(0)].slice(0, 48),
        uShare: [...(o.shares ?? []), ...Array(12).fill(0)].slice(0, 12),
        uRound: [...(o.rounds ?? []), ...Array(12).fill(1)].slice(0, 12),
        uPart,
      };
      gl.useProgram(field.p);
      for (const n of ['uK', 'uH', 'uR', 'uWins']) gl.uniform1f(field.u[n], u[n]);
      gl.uniform1fv(field.u.uRound, u.uRound);
      gl.uniform4fv(field.u.uView, view);
      gl.uniform4fv(field.u.uWin, u.uWin);
      gl.bindVertexArray(this.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, mass.count);
      gl.disable(gl.BLEND);
      u.uPart2 = this.into(lean, rw, rh);
      only(rw, rh, 6);
      this.use(this.relief, u, { uMass: mid.tex[0], uDome: mid.tex[1], uFrame: mid.tex[2] });
      const seen = { uMass: mid.tex[0], uLean: lean.tex[0], uCords: lean.tex[1] };
      if (u.uWins && !box) {
        const [sw, sh] = size(SHEET),
          [one, two] = this.glass,
          far = (SOFT * R) / 430;
        u.uPart3 = this.into(one, sw, sh);
        this.use(this.sheet, { uK: K, uR: R, uFirst: 1, uPart, uStep: [(far / view[2] / 2) * uPart[0], 0] }, { uFrom: mid.tex[0] });
        const part = u.uPart3;
        this.into(two, sw, sh);
        this.use(this.sheet, { uK: K, uR: R, uFirst: 0, uPart: part, uStep: [0, (far / view[3] / 2) * part[1]] }, { uFrom: one.tex[0] });
        seen.uSheet = two.tex[0];
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.target ?? null);
      gl.viewport(...(o.at ?? [0, 0]), W, H);
      only(W, H, 0, o.at);
      this.use(this.ink, u, seen);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(null);
    }
  }
  return { Painter, program, COMMON, QUAD_VS, OUTLINE, MIDDLE, ROUND };
})();
