import {language} from './i18n.js';
import {inches, matSquare} from './region.js';
import {lettering, paint, scissors, shade, sizeThing} from './things.js';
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
// How much room the model has to leave at its side for the thing that tells its size, which may be partly behind it.
export function besideModel(tall){const {left,right}=sizeThing(tall);return .7*left+right+6}
// Scissors on the left, and on the right something that tells how large the model is. They are drawn on a
// sheet of their own, which is kept for as long as they and the camera stay the same.
// reach: how many millimetres of the desk can be seen on either side of the middle.
const layer=canvas(1);let layerOf='';
function things({flat,radius,sheets,reach}){
 // Next to flat sheets they lie halfway to the edge of the picture.
 const thing=sizeThing(sheets.tall),edge=sheets.width/2,gap=(reach-edge)/2,tight=clamp((radius+58-reach)/34,0,1);
 const cut=[-lerp(radius+31-24*tight,edge+clamp(gap,29,60),flat),lerp(-30-46*tight,0,flat)];
 const near=clamp(reach-thing.right-6,radius*(thing.behind>0?.7:1)+thing.left+3,radius+thing.left+15);
 const spot=[lerp(near,edge+clamp(gap,thing.left+3,thing.left+40),flat),lerp(-thing.behind,0,flat)],key=JSON.stringify([W,H,box.width,eye,cut,spot,thing.right,inches(),language]);
 if(key!==layerOf){
  layerOf=key;layer.width=box.width;layer.height=box.height;
  const l=context(layer),view={see,away,eye:[eye.x,eye.y,eye.z]};l.setTransform(box.width/W,0,0,box.height/H,0,0);
  const all=[[scissors,...cut],[thing.parts,...spot]];
  for(const one of all)shade(l,see,...one);
  for(const one of all)paint(l,view,...one);
  lettering(l,view,thing,...spot)
 }
 g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(layer,0,0);g.restore()
}
// flat: 0 with the model standing on the mat … 1 with its sheets lying there, for which things move aside.
function room({flat=0,radius=45,sheets,photo=null,on=false,points=[],lights=1,reach=Infinity}){
 const dz=-flat*Math.max(0,sheets.depth/2-215),wide=Math.max(400,sheets.W+110);
 wall(BACK+dz);desk(BACK+dz);printer(wide,dz,on);laptop(photo,dz);
 shadow(points,lights*(1-part(flat,0,.45)));
 things({flat,radius,sheets,reach})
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
 const wide=Math.max(400,sheets.W+110),slotX=150+wide/2,base={flat:1,sheets,reach:box.clientWidth/2/end().scale};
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
