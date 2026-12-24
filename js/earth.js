import {sampler} from './draw.js';
import {app} from './state.js';
import {DEG, PI, calm, canvas, cc, clamp, context, el, ss} from './util.js';
import {axes, drawEdges, drawRing, projectBall, projectPaper} from './view3d.js';

// While a language is chosen, the paper globe on the desk trades the photo for a map of the
// earth and shows where the language is spoken. Map: Natural Earth (public domain).
// img/world.png holds a country number in every pixel, in the order of CODES; 0 is sea. The last number
// is for areas that two countries claim (Crimea, the islands off Hokkaido, Kashmir with its neighbours,
// Arunachal Pradesh, the Golan Heights). No language lights them up.
const CODES='ZW ZM YE VN VE VA VU UZ UY FM MH MP VI GU AS PR US GS IO SH PN AI FK KY BM VG TC MS JE GG IM GB AE UA UG TM TR TN TT TO TG TL TH TZ TJ TW SY CH SE SZ SR SS SD LK ES KR ZA SO - SB SK SI SG SL SC RS SN SA ST SM WS VC LC KN RW RU RO QA PT PL PH PE PY PG PA PW PK OM NO KP NG NE NI NZ NU CK NL AW CW NP NR NA MZ MA EH ME MN MD MC MX MU MR MT ML MV MY MW MG MK LU LT LI LY LR LS LB LV LA KG KW XK KI KE KZ JO JP JM IT IL PS IE IQ IR ID IN IS HU HN HT GY GW GN GT GD GR GH DE GE GM GA FR PM WF MF BL PF NC TF AX FI FJ ET EE ER GQ SV EG EC DO DM DJ GL FO DK CZ - CY CU HR CI CR CD CG KM CO CN MO HK CL TD CF CV CA CM KH MM BI BF BG BN BR BW BA BO BT BJ BZ BE BY BB BD BH BS AZ AT AU AU HM NF AU AM AR AG AO AD DZ AL AF - AQ SX TV -'.split(' ');
// The point to face (longitude, latitude), then the countries where the language is the main or an official one, the best known first.
const SPOKEN={
 ja:[138,30,'JP'],ko:[128,30,'KR KP'],'zh-Hans':[106,28,'CN SG'],'zh-Hant':[120,22,'TW HK MO'],
 en:[-58,28,'US GB CA AU IE NZ ZA NG GH KE UG ZW ZM BW NA MW LR SL GM IN PK SG PH PG FJ JM TT BS GY BZ BB'],
 es:[-62,8,'ES MX CO AR PE VE CL EC GT CU BO DO HN PY SV NI CR PA UY PR GQ'],'pt-BR':[-52,-6,'BR'],
 fr:[8,22,'FR CA BE CH LU MC CD CI CM MG SN TD GN BJ TG CF CG GA HT DJ'],
 de:[11,36,'DE AT CH LI LU'],it:[12,34,'IT CH SM VA'],ru:[80,38,'RU BY KZ KG'],
 ar:[28,22,'EG DZ SD IQ MA SA YE SY TN JO AE LB LY PS OM MR KW QA BH TD DJ SO KM EH'],
 hi:[79,20,'IN'],id:[118,2,'ID'],th:[101,14,'TH'],vi:[107,14,'VN']
};
// Whichever border is drawn around these countries, it is wrong to somebody who lives there. They are not lit:
// a dot marks a city that is theirs beyond doubt (longitude, latitude): Delhi, Karachi, Hanoi, Beijing.
// Singapore would be too small to see. A language has three dots at most.
const CITIES={IN:[77.2,28.6],PK:[67,24.9],VN:[105.8,21],CN:[116.4,39.9],SG:[103.8,1.3]};
// The solid is a list of triangles, the ball one triangle over the whole picture.
const VERTEX=`attribute vec3 a,n;uniform vec3 X,Y,A;uniform float zoom,gores;varying vec3 at,normal;
void main(){
 at=a;normal=n;
 gl_Position=gores>0.?vec4(a.xy,0.,1.):dot(n,A)<.0001?vec4(2.,2.,2.,1.):vec4(zoom*dot(a,X),-zoom*dot(a,Y),0.,1.);
}`;
const FRAGMENT=`precision highp float;
uniform sampler2D ids,relief,on,photo;uniform vec3 X,Y,A,front;uniform vec4 turn;
uniform vec3 dots[3];uniform float px,gores,wave,shift,from,shown,reach;varying vec3 at,normal;
const float PI=3.14159265;const vec2 S=vec2(4096.,2048.);const vec3 PAPER=vec3(.985,.98,.95);
vec2 where(vec3 n){return vec2(fract(atan(n.x,n.z)/(2.*PI)+.5+shift),acos(clamp(n.y,-1.,1.))/PI);}
// x: land, y: how much the country is lit, z: how close the next country is
vec3 land(vec2 uv){
 vec2 g=uv*S-.5,f=fract(g);vec3 s=vec3(0.);g=floor(g);
 float here=texture2D(ids,(mod(g+step(.5,f),S)+.5)/S).r;
 for(int j=0;j<2;j++)for(int i=0;i<2;i++){
  vec2 o=vec2(float(i),float(j)),k=mix(1.-f,f,o);
  float id=texture2D(ids,(mod(g+o,S)+.5)/S).r;
  s+=k.x*k.y*vec3(step(.002,id),texture2D(on,vec2((id*255.+.5)/256.,.5)).r,step(.002,id)*step(.002,abs(id-here)));
 }
 return s;
}
vec3 earth(vec3 n){
 vec2 uv=where(n);vec3 s=land(uv),shade=land(where(normalize(n-.016*X-.02*Y)));
 float hills=texture2D(relief,uv).r*1.36;
 vec2 d=abs(fract(uv*vec2(24.,12.)+.5)-.5)*PI*vec2(2.*sin(uv.y*PI)/24.,1./12.);
 vec3 c=vec3(.42,.68,.77);
 c=mix(c,vec3(1.),.22*(1.-smoothstep(0.,max(px,.0035),min(d.x,d.y))));
 c*=1.-.26*shade.x*(1.-s.x);
 c=mix(c,vec3(.99,.965,.905)*mix(1.,hills,.72),s.x);
 c*=1.-.42*shade.y*(1.-s.y);
 c=mix(c,vec3(1.,.824,.122)*mix(1.,hills,.42)*(1.-.5*smoothstep(.02,.45,s.z)),s.y);
 for(int i=0;i<3;i++)c=mix(c,vec3(1.,.824,.122),shown*(1.-smoothstep(reach-px,reach+px,length(n-dots[i]))));
 return c;
}
// The same turns as sampler() in draw.js.
vec3 picture(vec3 n){
 n=vec3(turn.x*n.x-turn.y*n.y,turn.y*n.x+turn.x*n.y,n.z);
 n=vec3(n.x,turn.z*n.y+turn.w*n.z,turn.z*n.z-turn.w*n.y);
 return texture2D(photo,vec2(fract(from+atan(n.x,n.z)/(2.*PI)),acos(clamp(n.y,-1.,1.))/PI)).rgb;
}
void main(){
 float a=1.,light=1.;vec3 n,face=normal;
 if(gores>0.){
  vec2 p=vec2(at.x*.5,at.y*.5-.063)/.388;float r=length(p);
  a=1.-smoothstep(1.-px,1.+px,r);if(a<=0.)discard;
  if(r>1.)p/=r;
  float z=sqrt(max(0.,1.-dot(p,p)));
  face=n=p.x*X-p.y*Y+z*A;light=.71+.35*clamp(z*.8+p.y*.5-p.x*.38,-.5,1.);
 }else n=normalize(at);
 // Face by face, from the front to the back, the paper turns blank and then takes the other print.
 float k=clamp((wave*1.3-acos(clamp(dot(face,front),-1.,1.))/PI)/.3,0.,1.);
 vec3 c=k<.5?mix(picture(n),PAPER,2.*k):mix(PAPER,earth(n),2.*k-1.);
 if(gores>0.){
  float g=atan(n.x,n.z)*gores/(2.*PI);
  c*=light*(abs(fract(g)-.5)*sqrt(max(0.,1.-n.y*n.y))<.0035?.88:1.);
 }else c=mix(c,vec3(16.,27.,38.)/255.,clamp(.16-.19*(.55*dot(normal,A)-.3*dot(normal,X)-.62*dot(normal,Y)),0.,.35));
 gl_FragColor=vec4(c,1.)*a;
}`;

const show=el('earth'),HOLD=.9;
let gl=null,at={},broken=false,corners=0,loaded=null,raf=0,last=0;
// dots: the cities on the map, whether they belong to the language, and dotted how clearly they show.
let dots=[[0,0]],marked=false,dotted=0;
// lon and lat: the point of the map that faces the reader. home: the view of the photo to come back to.
let lon=0,lat=0,shift=0,home=null,wave=0,leaving=false,travel=null,waiting=[],held=null,aim=0,shown='',since=0;
const lit=new Float32Array(256),goal=new Float32Array(256),delay=new Float32Array(256),bytes=new Uint8Array(256);
const wrap=d=>((d+180)%360+360)%360-180;
const isBall=()=>app.mode==='ball';

function texture(unit,put,smooth){
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());put();
 const f=smooth?gl.LINEAR:gl.NEAREST;
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
}
const plain=(w,value)=>()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,w,1,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,new Uint8Array(w).fill(value));
function picture(unit,src,smooth){
 const img=new Image();
 img.onload=()=>{if(gl){texture(unit,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,img),smooth);if(home&&!raf)draw()}};
 img.src=src
}
function setup(){
 const c=canvas(8);gl=c.getContext('webgl',{antialias:true});loaded=null;
 if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096){gl=null;broken=true;return}
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,FRAGMENT]]){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s)
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.error(gl.getProgramInfoLog(program));gl=null;broken=true;return}
 gl.useProgram(program);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 for(const [k,offset] of [['a',0],['n',12]]){
  const i=gl.getAttribLocation(program,k);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,offset)
 }
 for(const k of ['ids','relief','on','photo','px','X','Y','A','front','turn','zoom','gores','wave','shift','from','dots','shown','reach'])at[k]=gl.getUniformLocation(program,k);
 ['ids','relief','on','photo'].forEach((k,i)=>gl.uniform1i(at[k],i));
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 texture(0,plain(1,0),false);texture(1,plain(1,188),true);texture(2,plain(256,0),false);
 picture(0,'img/world.png',false);picture(1,'img/relief.jpg',true);
 // Without a context there is only the caption, until the globe is opened again.
 c.addEventListener('webglcontextlost',()=>{gl=null;cancelAnimationFrame(raf);raf=0;arrive();if(leaving)hide();else if(home)draw()})
}
// Hands the shape and the photo on the mat to the shader.
function load(){
 const vertices=[];
 if(isBall())vertices.push(-1,-1,0,0,0,1,3,-1,0,0,0,1,-1,3,0,0,0,1);
 else for(const {space,normal} of app.net.faces)
  for(let i=2;i<space.length;i++)for(const p of [space[0],space[i-1],space[i]])vertices.push(...p,...normal);
 corners=vertices.length/6;gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
 const {w,h,d}=app.smallSource;
 if(loaded!==d){loaded=d;texture(3,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(d.buffer)),true)}
 gl.uniform1f(at.zoom,isBall()?1:.948/app.net.radius);gl.uniform1f(at.gores,isBall()?app.ball.gores:0);
 gl.uniform1f(at.from,.5+app.offset/360);gl.uniform1f(at.shift,shift/360);
 gl.uniform4f(at.turn,cc(app.tilt*DEG),ss(app.tilt*DEG),cc(app.vertical*DEG),ss(app.vertical*DEG));
 gl.uniform3f(at.front,...axes(home.yaw,home.pitch).A)
}
function draw(){
 const size=Math.round(clamp(show.clientWidth*devicePixelRatio,200,1100)),g=context(show);
 if(show.width!==size)show.width=show.height=size;
 if(!gl){
  home.stand(null);
  const sample=sampler(app.smallSource,app.offset);
  if(isBall())projectBall(show,home.yaw,home.pitch,sample,app.ball.gores);
  else projectPaper(show,home.yaw,home.pitch,sample,size*.5*app.net.S/app.net.radius);
  return
 }
 const c=gl.canvas,yaw=(lon-shift)*DEG,pitch=lat*DEG,view=axes(yaw,pitch);
 home.stand({yaw,pitch,lift:wave*wave*(3-2*wave)});
 if(c.width!==size)c.width=c.height=size;
 gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 for(let i=0;i<256;i++)bytes[i]=Math.round(lit[i]*255);
 gl.activeTexture(gl.TEXTURE2);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.LUMINANCE,gl.UNSIGNED_BYTE,bytes);
 for(const k of 'XYA')gl.uniform3f(at[k],...view[k]);
 gl.uniform1f(at.px,1/(size*.388));gl.uniform1f(at.wave,wave);
 gl.uniform3fv(at.dots,[0,1,2].flatMap(i=>{const [x,y]=dots[i]||dots[0],a=(x-shift)*DEG,b=y*DEG;return [ss(a)*cc(b),ss(b),cc(a)*cc(b)]}));
 // Large enough to be seen on the small globe of a phone.
 gl.uniform1f(at.shown,dotted);gl.uniform1f(at.reach,Math.max(.04,9/show.clientWidth));gl.drawArrays(gl.TRIANGLES,0,corners);
 g.clearRect(0,0,size,size);g.drawImage(c,0,0);
 if(isBall())drawRing(g,size,pitch);else drawEdges(g,size,yaw,pitch,app.net)
}
function frame(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;
 wave=clamp(wave+(leaving?-dt:dt)/HOLD,0,1);
 if(!held){
  if(travel){
   const k=clamp((now-travel.start)/travel.time,0,1),e=k<.5?4*k**3:1-(2-2*k)**3/2;
   lon=travel.lon+travel.east*e;lat=travel.lat+travel.north*e;if(k===1)arrive()
  }else if(!leaving){
   // Unhurried while the lit countries face the reader, quicker behind.
   const away=clamp((Math.abs(wrap(lon-aim))-55)/50,0,1);lon-=dt*(4.5+26*away)
  }
 }
 if(leaving&&!wave&&!travel){hide();return}
 for(let i=0;i<256;i++)if(now-since>delay[i]||!goal[i])lit[i]+=(goal[i]-lit[i])*(1-Math.exp(-dt*9));
 if(now-since>140)dotted+=(+marked-dotted)*(1-Math.exp(-dt*9));
 draw();raf=requestAnimationFrame(frame)
}
// Whoever waits for the globe goes on, also when it was sent elsewhere.
function arrive(){travel=null;for(const go of waiting.splice(0))go()}
function turnTo(east,north,time){
 arrive();
 const by=wrap(east-lon);travel={lon,lat,east:by,north:north-lat,start:performance.now(),time:time||650+Math.abs(by)*5}
}
function names(code,countries){
 try{
  const of=new Intl.DisplayNames([code],{type:'region',style:'short'}),list=countries.filter(c=>c!=='EH').slice(0,8).map(c=>of.of(c));
  return list.join(/^(ja|zh)/.test(code)?'、':code==='ar'?'، ':', ')+(countries.length>8?' …':'')
 }catch{return ''}
}
// Turns the countries of a language to the front and lights them up, or marks a city in them. Resolves when they are there.
export function showSpoken(code){
 const [east,north,codes]=SPOKEN[code],countries=codes.split(' ');
 if(code!==shown){
  shown=code;aim=east;since=performance.now();goal.fill(0);
  const cities=countries.filter(c=>c in CITIES).map(c=>CITIES[c]);marked=cities.length>0;if(marked){dots=cities;dotted=0}
  countries.forEach((c,i)=>{const n=CODES.indexOf(c)+1;if(n&&!(c in CITIES)){goal[n]=1;delay[n]=140+i*35}});
  const where=el('where');where.lang=code;where.dir=code==='ar'?'rtl':'ltr';
  where.firstElementChild.textContent=el('languages').querySelector(`[data-code="${code}"]`).textContent;
  where.lastElementChild.textContent=names(code,countries);
  if(gl&&home){
   const to=isBall()?home.pitch/DEG:north;
   if(calm()){lon=east;lat=to;lit.set(goal);dotted=+marked;draw();return Promise.resolve()}
   turnTo(east,to)
  }
 }
 return new Promise(done=>{if(travel&&!leaving)waiting.push(done);else done()})
}
// Takes over from the photo with the countries of `code` already in front. view: yaw, pitch and stand(), which
// puts the room under the globe as it turns.
export function openEarth(view,code){
 if(!gl&&!broken)setup();
 shown='';
 if(leaving)leaving=false;
 else{
  home=view;wave=dotted=0;lit.fill(0);
  lon=SPOKEN[code][0];lat=view.pitch/DEG;shift=lon-view.yaw/DEG
 }
 show.hidden=false;show.parentElement.classList.add('on-earth');
 if(gl){load();if(calm())wave=1;else if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
 draw();return showSpoken(code)
}
function hide(){
 cancelAnimationFrame(raf);raf=0;arrive();home?.stand(null);held=home=null;leaving=false;wave=0;
 show.hidden=true;show.parentElement.classList.remove('on-earth')
}
// The photo comes back, and the globe turns to where it was. `now` skips the way back.
export function closeEarth(now=false){
 if(!home)return;
 if(now||!raf){hide();return}
 leaving=true;held=null;turnTo(home.yaw/DEG+shift,home.pitch/DEG,HOLD*1000)
}

show.onpointerdown=e=>{
 if(!gl||!home||leaving)return;
 show.setPointerCapture(e.pointerId);held={x:e.clientX,y:e.clientY,lon,lat};arrive()
};
show.onpointermove=e=>{
 if(!held)return;
 const speed=3.2/DEG/show.clientWidth;
 lon=held.lon-(e.clientX-held.x)*speed;if(!isBall())lat=clamp(held.lat+(e.clientY-held.y)*speed,-90,90);
 if(!raf)draw()
};
show.onlostpointercapture=()=>{held=null};
// Whoever reaches for the page does not wait for the way back.
document.addEventListener('pointerdown',()=>{if(leaving)hide()},true);
new ResizeObserver(()=>{if(home&&!raf&&show.clientWidth)draw()}).observe(show);
