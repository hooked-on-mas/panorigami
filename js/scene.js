import {label} from './draw.js';
import {inches, length, matSquare, unitNames} from './region.js';
import {canvas, cc, clamp, context, DEG, el, path, PI, ss, TAU} from './util.js';

// The room behind the model, and the film that shows how a chosen photo is printed there and laid on
// the desk. ROOM in main.js switches all of it off.
// Lengths are in millimetres: x to the right, y up, z toward the reader. The model stands at 0,0,0.
const box=el('scene'),g=context(box);
const LENS=3.4,BACK=-480,FRONT=430,SLOT=-235;
export const LOWEST=8*DEG;
const lerp=(a,b,k)=>a+(b-a)*k,smooth=k=>k*k*(3-2*k),part=(k,a,b)=>smooth(clamp((k-a)/(b-a),0,1));
let W=1,H=1,eye;

// ---------- Camera

function clear(){
 const r=Math.min(2,devicePixelRatio||1);W=box.clientWidth;H=box.clientHeight;
 if(box.width!==Math.round(W*r)||box.height!==Math.round(H*r)){box.width=Math.round(W*r);box.height=Math.round(H*r)}
 g.setTransform(box.width/W,0,0,box.height/H,0,0);g.clearRect(0,0,W,H)
}
// at: the point in the middle of the picture, which is at cx,cy on the page. scale: pixels per millimetre there.
// zoom enlarges the picture and leaves the camera where it is.
function look({at,pitch,scale,cx,cy,zoom=1}){
 const D=LENS*H/scale,s=ss(pitch),c=cc(pitch);
 eye={at,pitch,scale:scale*zoom,cx,cy,D,s,c,x:at[0],y:at[1]+D*s,z:at[2]+D*c}
}
const between=(a,b,k)=>({
 at:a.at.map((v,i)=>lerp(v,b.at[i],k)),pitch:lerp(a.pitch,b.pitch,k),scale:a.scale*(b.scale/a.scale)**k,cx:lerp(a.cx,b.cx,k),cy:lerp(a.cy,b.cy,k)
});
const away=([,y,z])=>eye.D-(y-eye.at[1])*eye.s-(z-eye.at[2])*eye.c;
function see(p){
 const k=eye.scale*eye.D/away(p),y=p[1]-eye.at[1],z=p[2]-eye.at[2];
 return [eye.cx+(p[0]-eye.at[0])*k,eye.cy-(y*eye.c-z*eye.s)*k]
}
// The part of a shape in front of the camera, on the page.
function seen(points){
 const near=eye.D*.05,out=[];
 points.forEach((p,i)=>{
  const q=points[(i+1)%points.length],a=away(p)-near,b=away(q)-near;
  if(a>=0)out.push(see(p));
  if(a<0!==b<0){const k=a/(a-b);out.push(see(p.map((v,j)=>lerp(v,q[j],k))))}
 });
 return out
}
function shape(points,color){const p=seen(points);if(p.length<3)return;path(g,p);g.fillStyle=color;g.fill()}
const floor=(x0,x1,z0,z1,y=0)=>[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
const upright=(x0,x1,y0,y1,z)=>[[x0,y1,z],[x1,y1,z],[x1,y0,z],[x0,y0,z]];
function block(x0,x1,y0,y1,z0,z1,front,top,side){
 if(eye.x<x0)shape([[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1]],side);
 if(eye.x>x1)shape([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],side);
 if(eye.y>y1)shape(floor(x0,x1,z0,z1,y1),top);
 if(eye.z>z1)shape(upright(x0,x1,y0,y1,z1),front)
}
// Part of a picture (from,to: 0 top … 1 bottom) between a far and a near edge. The camera never turns sideways, so rows stay level.
function picture(img,x0,x1,far,near,from=0,to=1){
 const a=see([x0,...far])[1],b=see([x0,...near])[1],n=clamp(Math.ceil(Math.abs(b-a)/2),1,400),row=img.height*(to-from)/n;
 for(let i=0;i<n;i++){
  const at=k=>[lerp(far[0],near[0],k),lerp(far[1],near[1],k)],p=at(i/n),q=at((i+1)/n);
  if(away([0,...q])<eye.D*.05)break;
  const [x,y]=see([x0,...p]),y2=see([x0,...q])[1],m=at((i+.5)/n),l=see([x0,...m])[0],r=see([x1,...m])[0];
  if(y2>y&&y<H&&y2>0)g.drawImage(img,0,img.height*from+row*i,img.width,row,l,y,r-l,y2-y+.7)
 }
}

// ---------- Room

let town=null;
// What the window shows. One pixel is 1 mm, so that it is out of focus from close by.
function outside(){
 if(town)return town;
 const w=1040,h=740,c=town=canvas(w,h),q=context(c),sky=q.createLinearGradient(0,0,0,h);
 [[0,'#5f8ea6'],[.5,'#a9c3bd'],[.8,'#f3dcae'],[1,'#f3b27c']].forEach(([k,v])=>sky.addColorStop(k,v));
 q.fillStyle=sky;q.fillRect(0,0,w,h);
 let seed=11;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
 q.fillStyle='#fff3d6b0';
 for(const [x,y,r] of [[190,210,120],[640,130,150],[850,330,90],[420,400,80]]){q.beginPath();q.ellipse(x,y,r,r*.07,0,0,TAU);q.ellipse(x+r*.5,y+r*.11,r*.6,r*.05,0,0,TAU);q.fill()}
 for(const [color,roof,base,tall] of [['#a8a69c','#97968f',46,30],['#6f7f80','#5b6b6f',26,28],['#43595d','#344a50',8,26]])
  for(let x=-30;x<w;){
   const wide=34+rand()*44,y=h-base-tall*rand()*.7-tall*.3,up=8+rand()*9;
   q.fillStyle=color;q.fillRect(x,y,wide,h-y);q.fillStyle=roof;path(q,[[x-4,y+1],[x+wide*.22,y-up],[x+wide*.78,y-up],[x+wide+4,y+1]]);q.fill();
   if(base<30)for(let i=0;i<3;i++)if(rand()<.5){q.fillStyle='#ffd98a';q.fillRect(x+7+i*(wide-14)/3,y+7,5,6)}
   x+=wide+rand()*9
  }
 return c
}
function wall(back){
 shape(upright(-5000,5000,-3000,4000,back),'#cfc6b2');
 picture(outside(),-520,520,[760,back],[20,back]);
 for(const x of [-520,-181,169,508])shape(upright(x,x+12,20,760,back+4),'#f4efe2');
 for(const y of [748,330])shape(upright(-520,520,y,y+12,back+4),'#f4efe2')
}
function desk(back,sheets){
 shape(upright(-5000,5000,-3000,0,FRONT-60),'#5b4a3c');
 shape(floor(-900,900,back,FRONT),'#b98b61');
 for(let i=0;i<9;i++)shape(floor(-900,900,back+i*100+34,back+i*100+36.5),'#a67a52');
 block(-900,900,-34,0,FRONT-2,FRONT,'#94693f','#b98b61','#94693f');
 block(-545,545,0,20,back,back+24,'#e6dfcd','#f4efe2','#d8d0bc');
 // The last light of the day comes in through the panes.
 for(const [a,b] of [[-508,-181],[-169,169],[181,508]])
  shape([[a+30,0,back+60],[b+30,0,back+60],[b+240,0,back+610],[a+240,0,back+610]],'#ffe6ae2e');
 shape(floor(-314,314,-229,232),'#0002');shape(floor(-310,310,-225,225),'#2f5d52');
 const {mm,bold:every}=matSquare();
 for(const bold of [false,true]){
  g.beginPath();
  for(let i=-Math.floor(300/mm);i*mm<=300;i++)if((i%every===0)===bold)seen([[i*mm,0,-220],[i*mm,0,220]]).slice(0,2).forEach((p,j)=>j?g.lineTo(...p):g.moveTo(...p));
  for(let i=-Math.floor(220/mm);i*mm<=220;i++)if((i%every===0)===bold)seen([[-305,0,i*mm],[305,0,i*mm]]).slice(0,2).forEach((p,j)=>j?g.lineTo(...p):g.moveTo(...p));
  g.strokeStyle=bold?'#ffffff40':'#ffffff1f';g.lineWidth=1;g.stroke()
 }
}
const SCREEN={x0:-446,x1:-154,far:[186,-452],near:[36,-428]};
function laptop(photo,dz){
 const {x0,x1,far,near}=SCREEN,shift=([y,z])=>[y,z+dz];
 shape(floor(-466,-126,-440+dz,-200+dz),'#0003');
 block(-460,-140,0,11,-430+dz,-212+dz,'#a9adaa','#cfd2cf','#b9bdba');
 shape(floor(-440,-160,-400+dz,-310+dz,11.2),'#33383a');shape(floor(-340,-260,-292+dz,-232+dz,11.2),'#bcc0bd');
 shape([[-460,214,-458+dz],[-140,214,-458+dz],[-140,11,-424+dz],[-460,11,-424+dz]],'#1d1d1b');
 if(photo)picture(photo,x0,x1,shift(far),shift(near));
 else shape([[x0,...shift(far)],[x1,...shift(far)],[x1,...shift(near)],[x0,...shift(near)]],'#2c3335')
}
function printer(wide,dz,on){
 const a=150,b=a+wide,f=SLOT+dz,k=(a+b)/2;
 shape(floor(a-6,b+14,-470+dz,f+16),'#0003');
 block(a,b,0,150,-470+dz,f,'#e9e6dd','#f7f5ef','#cbc7bc');
 shape(floor(a+24,b-24,-450+dz,f-70,150.3),'#dcd8cd');
 shape(upright(a+30,b-30,12,52,f+.3),'#2b2f30');
 shape(upright(b-92,b-22,92,128,f+.3),'#2b2f30');shape(upright(b-84,b-58,100,120,f+.5),on?'#ffd21f':'#5e6a68');
 shape(upright(a,b,72,73.5,f+.3),'#c4c0b4');
 shape([[k-wide*.37,10,f],[k+wide*.37,10,f],[k+wide*.37,5,f+64],[k-wide*.37,5,f+64]],'#d3cfc3')
}
function scissors(x,z){
 const turn=-.62,at=(a,b)=>[x+a*cc(turn)-b*ss(turn),.6,z+a*ss(turn)+b*cc(turn)],flat=(pts,c)=>shape(pts.map(p=>at(...p)),c);
 for(const [side,color] of [[1,'#dfe5e4'],[-1,'#c3cccb']]){
  const r=(a,b)=>{const t=side*.13;return [a*cc(t)-b*ss(t),a*ss(t)+b*cc(t)]};
  flat([r(-4,-4),r(62,-1),r(4,5)],color);
  flat([r(-2,-3),r(-2,3),r(-22,3.5-side*2),r(-22,-3.5-side*2)],'#e9b90f');
  const loop=k=>seen(Array.from({length:28},(_,i)=>at(...r(-32+13*k*cc(i*TAU/28),-side*(3+6)+9.5*k*ss(i*TAU/28)))));
  g.beginPath();for(const k of [1,.6])loop(k).forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p)),g.closePath();
  g.fillStyle='#ffd21f';g.fill('evenodd')
 }
 flat(Array.from({length:12},(_,i)=>[3*cc(i*TAU/12),3*ss(i*TAU/12)]),'#7d8786')
}
const stout=tall=>clamp(tall/77,.75,2.6)**.55;
// How far it reaches to the side of a model of that height.
export const besideModel=tall=>19+15.6*stout(tall);
// A height gauge, as in a workshop: a scale that stands by itself, and a slider whose arm lies on top of the
// model and shows how tall it is. A ball stands in a ring, so there a second arm marks its lowest point.
// tall, low: top and bottom of the model. up: 0 while nothing stands there and the arms are drawn in … 1.
function gauge(x,z,{tall,low=0},reach,up){
 const u=stout(tall),half=5.5*u,foot=8*u,inch=inches(),every=inch?25.4:10,small=inch?25.4/8:1;
 const top=Math.ceil((tall+9*u)/(inch?12.7:5))*(inch?12.7:5),end=top+3*u,back=z-5*u,y=tall;
 // Things on its front are drawn in millimetres, from the point px,py on.
 const front=(px,py,draw)=>{
  const [ox,oy]=see([px,py,z]),a=see([px+1,py,z]),b=see([px,py-1,z]);
  g.save();g.transform(a[0]-ox,a[1]-oy,b[0]-ox,b[1]-oy,ox,oy);draw();g.restore()
 };
 const part=(x0,x1,y0,y1,color,over=0)=>shape(upright(x+x0,x+x1,y0,y1,z+over),color);
 shape([[x-half,.3,z],[x+half,.3,z],[x+half+end*.24,.3,z+end*.62],[x-half+end*.24,.3,z+end*.62]],'#04140f2b');
 shape(floor(x-17*u,x+17*u,z-13*u,z+15*u,.3),'#04140f40');
 block(x-15*u,x+15*u,0,foot,z-14*u,z+9*u,'#24292a','#3c4446','#14181a');
 shape(upright(x-15*u,x+15*u,foot-2*u,foot-1.1*u,z+9*u+.1),'#ffd21f');
 block(x-half,x+half,foot,end,back,z,'#e6ebe9','#f7f9f8','#aeb8b6');
 if(eye.pitch>70*DEG)return;
 const size=see([x,0,z])[0]-see([x-1,0,z])[0];
 for(const [step,long,wide] of [[small,.3,.8],[small*(inch?4:5),.46,1],[every,.62,1.3]]){
  if(step*size<2.4)continue;
  g.beginPath();
  for(let i=Math.ceil(foot/step);i*step<=top+.01;i++){const a=see([x-half,i*step,z]),b=see([x-half+2*half*long,i*step,z]);g.moveTo(...a);g.lineTo(...b)}
  g.strokeStyle='#1d1d1b';g.lineWidth=clamp(size*.16,.6,2)*wide;g.stroke()
 }
 const skip=every*size<11?5:1;
 for(let i=Math.ceil((foot+2*u)/every);i*every<=top;i++)if(i%skip===0&&Math.abs(i*every-y)>9*u)front(x+half*.94,i*every,()=>label(g,String(i),0,0,3.9*u,'#1d1d1b',700,'right'));
 // The arms
 const tip=lerp(half+15*u,reach,up),arm=(at,over)=>shape([[x+half,at,z],[x+tip,at,z],[x+tip,at+(over?.8:-.8)*u,z],[x+half+9*u,at+(over?3:-3)*u,z],[x+half,at+(over?3:-3)*u,z]],'#c9d2d0');
 arm(y,true);if(low)arm(low,false);
 // The slider with its display
 const wide=11.5*u;
 shape(upright(x-wide+1.2*u,x+wide+1.2*u,y-9*u,y+5*u,z+.4),'#04140f30');
 block(x-wide,x+wide,y-8*u,y+6*u,back-1.5*u,z+1.6*u,'#1d2223','#4a5355','#0f1213');
 part(-wide+1.3*u,wide-1.3*u,y-3.4*u,y+4.6*u,'#d3e2d6',1.7*u);
 front(x,y+.5*u,()=>label(g,length(y-low),0,0,5*u,'#1d1d1b',700,'center',2*wide-4*u));
 part(-wide+1.6*u,-wide+4.6*u,y-6.9*u,y-4.6*u,'#ffd21f',1.7*u);part(wide-9.2*u,wide-1.6*u,y-6.2*u,y-5.2*u,'#5c6668',1.7*u)
}
function outline(points){
 const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),half=list=>{
  const out=[];
  for(const q of list){while(out.length>1&&(out.at(-1)[0]-out.at(-2)[0])*(q[1]-out.at(-2)[1])<=(out.at(-1)[1]-out.at(-2)[1])*(q[0]-out.at(-2)[0]))out.pop();out.push(q)}
  out.pop();return out
 };
 return [...half(p),...half(p.reverse())]
}
// The window is behind the model, so its shadow falls toward the reader.
function shadow(points,strength){
 if(strength<=0)return;
 g.save();
 for(const [grow,dark] of [[1.1,.1],[1,.13],[.86,.13]]){
  const p=outline(points.map(([x,y,z])=>[x+y*.24,z+y*.62])),mx=p.reduce((s,q)=>s+q[0],0)/p.length,mz=p.reduce((s,q)=>s+q[1],0)/p.length;
  g.globalAlpha=strength*dark;shape(p.map(([x,z])=>[mx+(x-mx)*grow,.3,mz+(z-mz)*grow]),'#04140f')
 }
 const low=outline(points.filter(p=>p[1]<8).map(p=>[p[0],p[2]]));
 g.globalAlpha=strength*.4;if(low.length>2)shape(low.map(([x,z])=>[x*1.05,.4,z*1.05]),'#04140f');
 g.restore()
}
// flat: 0 with the model standing on the mat … 1 with its sheets lying there, for which things move aside.
function room({flat=0,radius=45,sheets,photo=null,on=false,points=[],lights=1,up=0}){
 const dz=-flat*Math.max(0,sheets.depth/2-215),wide=Math.max(400,sheets.W+110);
 wall(BACK+dz);desk(BACK+dz);printer(wide,dz,on);laptop(photo,dz);
 const side=lerp(radius,sheets.width/2+34,flat);
 scissors(side+52,lerp(radius*.3,40,flat));
 shadow(points,lights*(1-part(flat,0,.45)));
 const away=lerp(radius+19,sheets.width/2+34,flat);
 gauge(-away,-lerp(0,46,flat),sheets,away,up)
}
// The room as it is behind the model. `at` tells where on the page the model is and how it stands.
export function drawRoom(at,rest){
 clear();
 look({at:[0,at.height*(1-rest.flat),0],pitch:lerp(at.pitch,PI/2,rest.flat),scale:at.scale,cx:at.cx,cy:at.cy,zoom:at.zoom});
 room(rest)
}

// ---------- Film

const fit=(wide,high)=>Math.min(W/wide,H/high);
const whole=()=>({at:[52,200,-150],pitch:15*DEG,scale:fit(1120,640),cx:W/2,cy:H*.5});
const atPrinter=wide=>({at:[120+wide/2,60,-160],pitch:27*DEG,scale:fit(wide*1.5,380),cx:W/2,cy:H*.5});
const framed=()=>{const w=Math.min(W*.8,H*1.3);return {x:(W-w)/2,y:(H-w/2)/2,w,h:w/2}};
const mix=(a,b,k)=>({x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),w:lerp(a.w,b.w,k),h:lerp(a.h,b.h,k)});
function print(photo,to,border){
 g.fillStyle='#0004';g.fillRect(to.x-border+3,to.y-border+6,to.w+2*border,to.h+2*border);
 g.fillStyle='#fff';g.fillRect(to.x-border,to.y-border,to.w+2*border,to.h+2*border);g.drawImage(photo,to.x,to.y,to.w,to.h)
}
// Each act is a time in milliseconds and a function that draws it at 0…1.
// The photo goes into the computer, the printer prints the template, and the sheets are laid on the mat.
// small: the photo for the screen. sheets: their size, how much room they take and where each of them lies. end: the camera above them.
export function printing(photo,small,sheets,images,end){
 const wide=Math.max(400,sheets.W+110),slotX=150+wide/2,base={flat:1,sheets};
 const lay=(img,x,y,z,dark=.25)=>{
  shape(floor(x-sheets.W/2+3+y*.2,x+sheets.W/2+3+y*.2,z-sheets.H/2+3+y*.4,z+sheets.H/2+3+y*.4,.3),'rgba(0,20,15,'+dark+')');
  picture(img,x-sheets.W/2,x+sheets.W/2,[y,z-sheets.H/2],[y,z+sheets.H/2])
 };
 const home=arrived=>{
  clear();look(whole());room({...base,flat:0,radius:84,photo:arrived?small:null});
  const a=see([SCREEN.x0,...SCREEN.far]),b=see([SCREEN.x1,...SCREEN.near]);return {x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1]}
 };
 return [
  [300,()=>{home();print(photo,framed(),W*.012)}],
  [500,k=>{const screen=home(k>.985),q=smooth(k);if(k<=.985)print(photo,mix(framed(),screen,q),W*.012*(1-q))}],
  [1300,k=>{
   clear();look(between(whole(),atPrinter(wide),part(k,0,.42)));room({...base,flat:0,radius:84,photo:small,on:k*7%1<.6});
   // The paper comes out line by line.
   const q=clamp((k-.24)/.7,0,1)*10,out=Math.min(1,(Math.floor(q)+smooth(q%1))/10),z=SLOT+sheets.H*out;
   if(out>0){
    shape(floor(slotX-sheets.W/2+4,slotX+sheets.W/2+6,SLOT+8,z+5,.4),'rgba(0,20,15,.3)');
    picture(images[0],slotX-sheets.W/2,slotX+sheets.W/2,[12,SLOT],[5,z],1-out,1)
   }
  }],
  [950,k=>{
   clear();look(between(atPrinter(wide),end(),smooth(k)));
   room({...base,flat:part(k,0,.7),radius:84,photo:small,lights:0});
   for(let i=images.length-1;i>=0;i--){
    const q=part(k,.3*i/images.length,.7+.3*(i+1)/images.length),[x,y]=sheets.places[i];
    lay(images[i],lerp(slotX,x,q),lerp(8,.6,q)+36*ss(PI*q),lerp(SLOT+sheets.H/2,-y,q))
   }
  }]
 ]
}
