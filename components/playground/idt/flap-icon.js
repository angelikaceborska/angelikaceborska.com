/* eslint-disable */
// The IDT app icon as a working split-flap, for one tile of the Playground collage (idt-tile.ts): two flaps that
// fall, curl and land, drawn from the approved artwork (shapes.js).
//
// Ported from the icon's film, ~/IDT/Icon animation/icon.js: its fall, its flap in space, its shader and its paint
// are unchanged, so the two stay comparable. The moving flap is WebGL, everything else plain canvas. What differs:
//   - it is a factory that loads in steps, waiting on pause() between them: the context, the shaders (compiled in
//     the background where the browser can), and one digit at a time. So loading never holds the page for long;
//   - the flap's mesh is about a sixth as fine (ROWS, COLS), the digits' masks are 512×1024, half the film's size,
//     and the housing has no grain: at a tile's size none of it shows, and it takes about 2ms off a frame;
//   - the icon's light rim, which the film's phone draws, is part of the picture;
//   - it asks for a low-power GPU, and says when it has lost its context (onLost).
// It throws without WebGL; the tile keeps its still then.
import { SHAPES } from "./shapes.js";

export async function createFlapIcon({ pause, onLost = () => {} }) {
let done=false;const lost=()=>{if(!done)onLost();};
const S=SHAPES,W=348,L=424,R0=7,H=17,EYE=1900,TAPER=.35,NX=30,NY=58,RAD=Math.PI/180;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ss=t=>{t=clamp(t);return t*t*(3-2*t);},step=(a,b,v)=>ss((v-a)/(b-a));
const VANILLA='#FFFBF2',LIME='#D2DB76',DARK='#28301C';
const YOU={face:LIME,ink:DARK,lit:1,glow:'#fdffe0',shade:'#46520c',shadeUp:'#5d6f08',cast:'#2c3405',cast2:'#1d2303',gl:.34,sh:.30,rim:.5,rimLow:.10,low:.16};
const APP={face:DARK,ink:VANILLA,lit:0,glow:'#ffffff',shade:'#000000',shadeUp:'#000000',cast:'#000000',cast2:'#000000',gl:.075,sh:.44,rim:.15,rimLow:.05,low:.05};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),rgba=(h,a)=>{const[r,g,b]=rgb(h);return`rgba(${r*255|0},${g*255|0},${b*255|0},${a})`;};
const P2=new Map(),path=d=>{let p=P2.get(d);if(!p)P2.set(d,p=new Path2D(d));return p;};

// ---------- the fall ----------
const G=t=>Math.pow(clamp(t),2.2),hop=(t,a,b,h)=>t>a&&t<b?h*4*(t-a)*(b-t)/((b-a)*(b-a)):0;
function fall(tau){ // A: the end by the wheel, which leads. B: the free corner, which trails and slaps down last.
  const tb=tau-.191*step(.5,.936,tau);let A=180*(1-G(tau)),B=180*(1-G(tb));
  A+=hop(tau,1,1.42,7)+hop(tau,1.42,1.66,2);B+=hop(tb,1,1.44,13)+hop(tb,1.44,1.72,4);
  return{A,B:Math.max(B,A*.8)};}

// ---------- the flap in space ----------
const SH=(()=>{const a=.5,b=1.8,e=.05,k=(1-e)*ss((1-a)/(b-a))+e;return u=>((1-e)*ss((u-a)/(b-a))+e*u*u)/k;})();
const LIP=[[0,0],[20,1],[40,1.6],[60,2.6],[67,3.3],[76,5.4],[85.5,8.67],[100,3],[120,0],[181,0]];
const lipAt=B=>{let i=1;while(LIP[i][0]<B&&i<LIP.length-1)i++;const[a,b]=[LIP[i-1],LIP[i]];return mix(a[1],b[1],clamp((B-a[0])/(b[0]-a[0])));};
const KEY=(v=>{const m=Math.hypot(...v);return v.map(q=>q/m);})([-.45,.70,.62]),HALF=(v=>{const m=Math.hypot(...v);return v.map(q=>q/m);})([KEY[0],KEY[1],KEY[2]+1]);
function pose(A,B,mirror){
  const camX=254,Yp=R0*(1-2*step(150,60,A)),pv=1-2*step(70,130,A),lift=x=>A+(B-A)*SH(clamp((x+W/2)/W)),th=x=>Math.PI-lift(x)*RAD;
  const tp=a=>Math.pow(Math.max(0,Math.sin(a)),TAPER);
  const at=(x,r,q0)=>{const a=th(x),C=Math.cos(a),s=Math.sin(a),u=r-R0,q=(q0+H*pv)*tp(a),y=Yp+u*C-q*s,z=u*s+q*C,k=EYE/(EYE-z);return[258+camX+(x-camX)*k,512-y*k,z,1/k,x,y];};
  const n=(x,r,s)=>{const a=th(x),d=(th(x+.5)-th(x-.5)),v=[-(r-R0)*d,-Math.sin(a),Math.cos(a)],m=Math.hypot(...v);return[v[0]/m*s*(mirror?-1:1),v[1]/m*s,v[2]/m*s];};
  const lum=(v,amb)=>(amb+.95*Math.max(0,v[0]*KEY[0]+v[1]*KEY[1]+v[2]*KEY[2]))/(amb+.95*KEY[2]),spec=v=>Math.pow(Math.max(0,v[0]*HALF[0]+v[1]*HALF[1]+v[2]*HALF[2]),30);
  return{A,B,mirror,lift,th,at,lum,spec,n,lip:lipAt(B)};}
// the wheel pocket keeps its drawn size while the flap leans toward you
const pocket=(r,lift)=>{const w=step(75,40,lift);if(!w)return r;const f=v=>{const a=lift*RAD;return R0+EYE*(v-R0)/(EYE*Math.cos(a)+v*Math.sin(a));},g=r<=NY?f(r):r+(f(NY)-NY)*(1-ss((r-NY)/110));return mix(r,g,w);};
// (the rows only get narrower from the 33rd on, so the last one as wide as x is found by halving)
const topEdge=(()=>{const R=S.rows,has=(i,x)=>x>=R[i][1]&&x<=R[i][2];return x=>{if(!has(33,x)){for(let i=R.length-1;i>0;i--)if(has(i,x))return R[i][0];return R0;}let a=33,b=R.length;while(b-a>1){const m=(a+b)>>1;if(has(m,x))a=m;else b=m;}return R[a][0];};})();
// the mesh's rows: the film's, thinned where a tile can't show the difference
const ROWS=S.rows.filter((_,i)=>i<8?i%2===0:i<33?i%2===0||i===23:i<48?(i-33)%4===0:(i-48)%4===0||i===127),FREE=ROWS.indexOf(S.rows[23]);
const COLS=28,colT=Array.from({length:COLS+1},(_,i)=>i/COLS);
const outline=(()=>{const a=[],R=ROWS;for(let i=FREE;i<R.length;i++)a.push([R[i][1],R[i][0],0]);const l=a.at(-1),e=R.at(-1);for(let i=1;i<COLS;i++)a.push([mix(l[0],e[2],i/COLS),e[0],0]);for(let i=R.length-1;i>=0;i--)a.push([R[i][2],R[i][0],1]);return a;})();

// ---------- WebGL, for the moving flap only ----------
let gl,cv,prog,buf,loc={},tex=[],N=0;const MAX=130000,data=new Float32Array(MAX*8);
const VS=`attribute vec4 p;attribute vec4 d;varying vec4 v;void main(){v=d;gl_Position=p;}`;
const FS=`#extension GL_OES_standard_derivatives : enable
precision highp float;varying vec4 v;uniform sampler2D tNew,tOld;uniform vec3 face,ink,glow,shade,shadeUp;uniform vec4 k;uniform vec4 m;uniform float mir,pk;
// v: x, r, light, kind+extra   k: lit, gl, sh, low   m: landed, up, rim, rimLow
float fade(float t,float a,float x,float b,float y){return mix(x,y,smoothstep(a,b,t));}
vec3 ov(vec3 b,vec3 c,float a){return mix(b,c,clamp(a,0.,1.));}
void main(){float x=v.x,r=v.y,li=v.z;vec3 c;float lit=k.x;vec3 W=vec3(1.);vec3 Z=vec3(0.);
 if(v.w<1.5){ // printed on the back: the lower half of the new digit
  float t=(r-7.)/417.,L=m.x,y=(v.w-1.)/.4;c=face;
  c=ov(c,glow,min(.62,max(0.,li))*(1.-L));c=ov(c,shade,min(.8,max(0.,-li))*(1.-L));
  c=ov(c,mix(shadeUp,shade,L),fade(mix(y,t,L),0.,mix(.28,.34,L),mix(.13,.30,L),0.));
  c=ov(c,W,fade(t,.4,0.,1.,k.w)*L);
  float a=texture2D(tNew,vec2(.5+x*mir/360.,.5+r/880.),-.6).r;vec3 i=ink;float u=.5+x/348.;
  if(lit>.5){i=ov(i,W,mix(.08,.03,u)*(1.-L));}else{i=ov(i,vec3(.953,1.,.816),mix(.2,.03,u)*(1.-L));i=ov(i,vec3(.11,.133,0.),fade(t,0.,.34,.14,0.)*(1.-L));}
  i=ov(i,Z,fade(t,0.,.24,.30,0.)*L);
  float e=1.-smoothstep(mix(1.8,3.,L)-.5,mix(1.8,3.,L)+.5,r-7.);e=max(e,(1.-smoothstep(1.8,2.8,r-pk))*(1.-smoothstep(-158.,-150.,x))*step(pk-1.,r));float q=mix(lit>.5?.42:.147,m.w,L);
  c=ov(c,W,e*q);i=ov(i,W,e*q*(lit>.5?.34:1.)*(1.-L));c=mix(c,i,a);
 }else if(v.w<2.5){ // printed on the front: the upper half of the old digit
  float t=1.-(r-7.)/417.,U=m.y;vec3 a0=face,a1=face;
  a0=ov(a0,glow,fade(t,0.,k.y,.55,0.));a0=ov(a0,shadeUp,fade(t,.42,0.,1.,k.z));
  a1=ov(a1,W,min(.62,max(0.,li*.95)));a1=ov(a1,shade,min(.8,max(0.,-li*.95)));a1=ov(a1,shade,fade(t,.5,0.,1.,.38));
  c=mix(a1,a0,U);float e=1.-smoothstep(2.5,3.5,v.w<2.?0.:(v.w-2.)*1000.);c=ov(c,W,e*m.z*U);
  float a=texture2D(tOld,vec2(.5+x*mir/360.,.5-r/880.),-.6).r;vec3 i0=ink,i1=ink;
  if(lit>.5)i0=ov(i0,W,fade(t,0.,.07,1.,0.));else i0=ov(i0,Z,fade(t,.45,0.,1.,.26));
  i1=ov(i1,Z,min(.8,max(0.,-li*.55)));i1=ov(i1,Z,fade(t,.55,0.,1.,.26));c=mix(c,mix(i1,i0,U),a);
 }else{ // the card's cut edge
  float f=x,w=fwidth(f)+1e-4;c=vec3(1.,.984,.949);
  c=ov(c,W,.5*(1.-smoothstep(.19-w,.19+w,f)));c=ov(c,vec3(.157,.188,.11),.2*smoothstep(.65-w,.65+w,f));
  c=ov(c,vec3(.157,.188,.11),r*.55);
 }
 gl_FragColor=vec4(c,1.);}`;
async function boot(pause){
  cv=document.createElement('canvas');gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});if(!gl)throw Error('WebGL is off');
  cv.addEventListener('webglcontextlost',lost);await pause();
  gl.getExtension('OES_standard_derivatives');const par=gl.getExtension('KHR_parallel_shader_compile'),an=gl.getExtension('EXT_texture_filter_anisotropic');
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
  do await pause();while(par&&!gl.isContextLost()&&!gl.getProgramParameter(prog,par.COMPLETION_STATUS_KHR));
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
  for(const n of['tNew','tOld','face','ink','glow','shade','shadeUp','k','m','mir','pk'])loc[n]=gl.getUniformLocation(prog,n);
  buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(const[n,o]of[['p',0],['d',16]]){const a=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,o);}
  // one mask per digit, 512×1024, mip-mapped so it stays clean at any size
  for(const[i,d]of S.digits.entries()){await pause();const c=document.createElement('canvas');c.width=512;c.height=1024;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,512,1024);x.setTransform(512/360,0,0,1024/880,256,512);x.fillStyle='#fff';x.fill(path(d),'evenodd');
    tex[i]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);}
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);}
const put=(P,m,x,r,l,k)=>{const X=(m?1024-P[0]:P[0])/512-1,Y=1-P[1]/512,w=P[3],i=N++*8;data[i]=X*w;data[i+1]=Y*w;data[i+2]=-(P[2]-210)/320*w;data[i+3]=w;data[i+4]=x;data[i+5]=r;data[i+6]=l;data[i+7]=k;};
const quad=(a,b,c,d)=>{for(const q of[a,b,c,b,d,c])put(...q);};
function mesh(g){N=0;const m=g.mirror,R=ROWS,sq=g.B>6&&g.B<120,row=i=>{const[r,a0,b0]=R[i],w=r<=NY?step(75,40,g.lift(-W/2)):0,a=w?mix(a0,254+(a0-254)*g.at(a0,pocket(r,g.lift(a0)),-H)[3],w):a0,b=(sq&&r<16?W/2:b0)-g.lip*(b0>W/2-40?1:0);return[r,a,b];};
  const face=(q0,kind)=>{let prev=null;const Q=56,raw=Array.from({length:Q+1},(_,i)=>{const x=-W/2+W*i/Q;if(kind===1){const v=g.n(x,L*.5,-1);return(g.lum(v,.36)-1)*g.kL+g.spec(v)*g.kS;}return-(1-g.lum(g.n(x,L*.55,1),.62));}),
    sm=raw.map((_,i)=>{let s=0,w=0;for(let k=-10;k<=10;k++){const e=Math.exp(-k*k/2/16);s+=e*raw[clamp(i+k,0,Q)];w+=e;}return s/w;}),li=x=>{const u=clamp((x+W/2)/W)*Q,i=Math.min(Q-1,u|0);return mix(sm[i],sm[i+1],u-i);};
    let deep=60;if(kind===1)for(let i=0;i<=8;i++)deep=Math.max(deep,g.at(-W/2+W*i/8,L,-H)[1]-519);for(let i=0;i<R.length;i++){const[r,a,b]=row(i),cur=colT.map(t=>{const x=mix(a,b,t),lf=g.lift(x),rr=kind===1?pocket(r,lf):r;const l=li(x);
      const P=g.at(x,rr,q0);return[P,m,x,r===rr?r:rr,l,kind===1?1+.4*clamp((P[1]-519)/deep):2+Math.min(.4,Math.max(0,topEdge(x)-r)/1000)];});if(prev)for(let j=0;j<COLS;j++)quad(prev[j],prev[j+1],cur[j],cur[j+1]);prev=cur;}};
  if(g.A<150||g.B<150)face(-H,1);if(g.B>60)face(H,2);
  // the cut edge, all the way round the free side
  const V=[0,.19,.42,.65,1];let prev=null;const last=[];
  outline.forEach(([x0,r0,right],i)=>{const x=(sq&&right&&r0<16?W/2:x0)-g.lip*(x0>W/2-40?1:0),lf=g.lift(x),r=pocket(r0,lf);
    const cur=V.map(f=>[g.at(x,r,-H-(f?0:.6)+2*H*f),m,f,0,0,3]);if(prev)for(let j=0;j<4;j++)quad(prev[j],prev[j+1],cur[j],cur[j+1]);prev=cur;});
  // the edge runs up to the gap and ends in a clean cut
  if(sq&&g.B<96){const x=W/2-g.lip,ys=512+R0,E=V.map(f=>{const q=-H+2*H*f,A=g.at(x,R0,q),b=g.at(x,R0+4,q),d=b[1]-A[1];if(A[1]<ys+.05||d<.4)return null;const t=Math.max(-90,(ys-A[1])/d),e=[...A];e[0]+=(b[0]-A[0])*t;e[1]+=d*t;return[A,e];});
    for(let j=0;j<4;j++){const a=E[j],b=E[j+1];if(!b)continue;const A=a??[g.at(x,R0,-H+2*H*V[j]),g.at(x,R0,-H+2*H*V[j])],o=(P,f)=>[P,m,f,0,0,3];quad(o(A[0],V[j]),o(b[0],V[j+1]),o(A[1],V[j]),o(b[1],V[j+1]));}}
}
function drawFlap(ctx,c,g,digNew,digOld,px){
  const s=Math.max(256,Math.min(2600,Math.ceil(px*2/64)*64));if(cv.width!==s){cv.width=cv.height=s;}gl.viewport(0,0,s,s);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  g.kL=c.lit?.5:.16;g.kS=c.lit?.3:.16;mesh(g);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,N*8));
  for(const n of['face','ink','shade','shadeUp'])gl.uniform3fv(loc[n],rgb(c[n]));gl.uniform3fv(loc.glow,rgb(c.lit?c.glow:g.A<150?'#f3ffd0':c.glow));
  gl.uniform4f(loc.k,c.lit,c.gl,c.sh,c.low);gl.uniform4f(loc.m,1-step(0,22,g.A*.6+g.B*.4),1-step(0,42,180-g.A),c.rim,c.rimLow);gl.uniform1f(loc.mir,g.mirror?-1:1);gl.uniform1f(loc.pk,pocket(NY,g.lift(-W/2)));
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex[digNew]);gl.uniform1i(loc.tNew,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex[digOld]);gl.uniform1i(loc.tOld,1);
  gl.drawArrays(gl.TRIANGLES,0,N);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(cv,0,0,1024,1024);}

// ---------- everything that stays put, in plain canvas ----------
const lin=(ctx,y0,y1,stops)=>{const g=ctx.createLinearGradient(0,y0,0,y1);for(const[o,c]of stops)g.addColorStop(clamp(o),c);return g;};
const fade=(ctx,y0,y1,c,p0,a,p1,b)=>{const o=[];for(let i=0;i<=6;i++)o.push([p0+(p1-p0)*i/6,rgba(c,a+(b-a)*ss(i/6))]);return lin(ctx,y0,y1,[[0,rgba(c,a)],...o,[1,rgba(c,b)]]);};
const paint=(ctx,q)=>{const p=path(q.d);for(const f of q.fills){ctx.fillStyle=typeof f==='string'?f:lin(ctx,q.bb[1],q.bb[3],f.map(([o,c,a])=>[o,rgba(c,a??1)]));ctx.fill(p);}};
const BIG='M-900-900H2000V2000H-900Z',rim=(ctx,d,dy,a)=>{if(a<=.002)return;ctx.save();ctx.clip(path(d));ctx.translate(0,dy);const p=new Path2D(BIG);p.addPath(path(d));ctx.fillStyle=`rgba(255,255,255,${a})`;ctx.fill(p,'evenodd');ctx.restore();};
// blurred shape: drawn far outside the picture, so that only its shadow lands inside
const blur=(ctx,poly,sigma,color,a,k)=>{if(a<=.004)return;ctx.save();ctx.shadowColor=rgba(color,a);ctx.shadowBlur=2*sigma*k;ctx.shadowOffsetX=20000;ctx.shadowOffsetY=0;ctx.fillStyle='#000';ctx.beginPath();const o=20000/k;poly.forEach((p,i)=>i?ctx.lineTo(p[0]-o,p[1]):ctx.moveTo(p[0]-o,p[1]));ctx.closePath();ctx.fill();ctx.restore();};
const digit=(ctx,k,cx,up,fills)=>{ctx.save();ctx.beginPath();if(up)ctx.rect(cx-W/2,512-L,W,L-R0);else ctx.rect(cx-W/2,512+R0,W,L);ctx.clip();ctx.translate(cx,512);const p=path(S.digits[k]);for(const f of fills){ctx.fillStyle=f;ctx.fill(p,'evenodd');}ctx.restore();};
const hx=v=>Math.round(clamp(v,0,255)),teeth=v=>`rgb(${hx(v*.98)},${hx(v*1.08)},${hx(v*.80)})`;
function wheel(ctx,x0,x1,turn){const wh=52,n=9,A=80*RAD,r=(x,y,w,h,q)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,q);ctx.fill();},Y=i=>(wh-1.5)*Math.sin(-A+2*A*clamp(i/n))/Math.sin(A),ph=((turn%1)+1)%1;
  ctx.fillStyle=lin(ctx,512-wh,512+wh,[[0,teeth(15)],[.4,teeth(25)],[1,teeth(11)]]);r(x0,512-wh,x1-x0,2*wh,4);
  for(let i=ph>0?-1:0;i<n;i++){const a0=Y(i+ph),a1=Y(i+1+ph);if(a1-a0<.6)continue;const gp=Math.min(2.6,(a1-a0)*.34),y0=512+a0+gp/2,y1=512+a1-gp/2,k=Math.max(.16,Math.cos(Math.asin(clamp((a0+a1)/2/wh,-1,1))+.62)),h=y1-y0,e=Math.min(.45,1.7/h);
    ctx.fillStyle=lin(ctx,y0,y1,[[0,teeth(58+k*112)],[e,teeth(50+k*96)],[e+.02,teeth(30+k*52)],[1,teeth(17+k*24)]]);r(x0+.8,y0,x1-x0-1.6,h,Math.min(1.5,h/2.4));}}

// f: null when at rest, or {A,B,old,turn}; n: the digit showing (or arriving)
function side(ctx,who,c,n,f,k,px){
  const turn=f?f.turn:0;if(f&&f.A+f.B<=.6)f=null;else if(f&&f.A>=179.7){n=f.old;f=null;}
  const o=S[who],cx=o.cx,m=who==='app',g=f?pose(f.A,f.B,m):null,old=f?f.old:n;
  const s=f?step(125,50,f.A)*(f.A+f.B<4?0:1)*step(0,14,f.A*.5+f.B*.5):0; // how strongly the falling flap shades what is under it
  const X=x=>m?1024-x:x,poly=(fn)=>outline.map(([x,r])=>{const p=fn(x,r);return[X(p[0]),p[1]];}).concat([[NX-W/2,R0+1],[W/2,R0]].map(([x,r],i)=>{const p=fn(i?x:x,r);return[X(p[0]),p[1]];}).reverse());
  let cast,near;if(s>0){cast=(a,b)=>poly((x,r)=>{const p=g.at(x,r,0);return[258+p[4]+p[2]*a*(m?-1:1),512-(p[5]-p[2]*b)];});near=(dx,dy)=>poly((x,r)=>{const p=g.at(x,r,-H);return[p[0]+dx*(m?-1:1),p[1]+dy];});
    blur(ctx,cast(.16,.40),26,'#000000',.42*s,k);blur(ctx,near(3,12),12,'#000000',.5*s,k);}
  for(const q of o.under)paint(ctx,q);
  const y0=512+R0,y1=512+L,bot=path(o.bot),dim=mix(.34,.70,s),reach=mix(.30,.42,s);
  ctx.fillStyle=c.face;ctx.fill(bot);ctx.fillStyle=fade(ctx,y0,y1,c.shade,0,dim,reach,0);ctx.fill(bot);if(s>0){ctx.fillStyle=fade(ctx,y0,y1,c.cast2,0,.82*s,.2,0);ctx.fill(bot);}
  ctx.fillStyle=fade(ctx,y0,y1,'#ffffff',.4,0,1,c.low);ctx.fill(bot);rim(ctx,o.bot,3,c.rimLow*(1-s));
  digit(ctx,old,cx,false,[c.ink]);ctx.save();ctx.beginPath();ctx.rect(cx-W/2,y0,W,L);ctx.clip();ctx.translate(cx,512);ctx.fillStyle=fade(ctx,R0,314,'#000000',0,.24,reach,0);ctx.fill(path(S.digits[old]),'evenodd');ctx.restore();
  if(s>0){ctx.save();ctx.clip(bot);blur(ctx,cast(.15,.42),24,c.cast,(c.lit?.46:.34)*s,k);blur(ctx,cast(.05,.12),9,c.cast2,.55*s,k);blur(ctx,near(4,12),12,c.cast2,.55*s,k);ctx.restore();}
  const top=path(o.top),t0=512-L,t1=512-R0;ctx.fillStyle=c.face;ctx.fill(top);ctx.fillStyle=fade(ctx,t0,t1,c.glow,0,c.gl,.55,0);ctx.fill(top);ctx.fillStyle=fade(ctx,t0,t1,c.shadeUp,.42,0,1,c.sh);ctx.fill(top);rim(ctx,o.top,3,c.rim);
  const d0=n===1?-306:-314;digit(ctx,n,cx,true,[c.ink,c.lit?fade(ctx,d0,-R0,'#ffffff',0,.07,1,0):fade(ctx,d0,-R0,'#000000',.45,0,1,.26)]);
  if(f&&f.A>70){const a=.46*step(70,110,f.A)*step(180,166,f.A);if(a>.004){ctx.save();ctx.clip(top);blur(ctx,poly((x,r)=>{const p=g.at(x,r,H);return[p[0]-9*(m?-1:1),p[1]+5];}),15,'#000000',a,k);ctx.restore();}}
  const w0=m?cx+W/2-NX+6:cx-W/2-16,w1=m?cx+W/2+16:cx-W/2+NX-6;wheel(ctx,w0,w1,turn);
  return f?()=>drawFlap(ctx,c,g,n,old,px):null;}

// the icon's light rim, as on the film's Home Screen (its phone.js)
const edge=ctx=>{ctx.lineWidth=11;ctx.strokeStyle=lin(ctx,0,1024,[[0,'rgba(255,255,255,.34)'],[.18,'rgba(255,255,255,.16)'],[.82,'rgba(255,255,255,.12)'],[1,'rgba(255,255,255,.20)']]);ctx.stroke(path(S.mask));};

function draw(ctx,x,y,size,st){
  const T=ctx.getTransform(),k=T.a*size/1024,px=k*1024;ctx.save();ctx.translate(x,y);ctx.scale(size/1024,size/1024);ctx.clip(path(S.mask));
  S.housing.forEach(q=>paint(ctx,q));
  const app=side(ctx,'app',APP,st.app.n,st.app.f,k,px);
  const[sh,d]=S.dash;blur(ctx,[[463,494],[561,494],[561,558],[463,558]],9,'#000000',.55,k);paint(ctx,d);
  const you=side(ctx,'you',YOU,st.you.n,st.you.f,k,px);if(app)app();if(you)you();edge(ctx);ctx.restore();}

await boot(pause);
return {
  draw, fall, ss,
  destroy() { done = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); },
};
}
