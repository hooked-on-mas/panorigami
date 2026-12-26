import {label} from './draw.js';
import {language} from './i18n.js';
import {inches, number, unitNames} from './region.js';
import {cc, clamp, PI, ss, TAU} from './util.js';

// The things that lie and stand around the model: solids made of flat faces, each with its own light.
// Lengths are in millimetres: x to the right, y up, z toward the reader. 0,0,0 is where a thing stands.
const minus=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));

// ---------- Solids

// A skin over rings of points, which run around and lead up. color: one, or a function of the ring it starts from.
// It is {points, faces}, and a face names its points by their place in the list.
function skin(rings,color,{finish='',loop=false,lid=!loop,floor=false,inside=false}={}){
 const faces=[],paint=typeof color==='function'?color:()=>color,n=rings[0].length,m=rings.length,row=i=>rings[i].map((_,j)=>i*n+j);
 const add=(at,c)=>faces.push({at:inside?at.reverse():at,color:c,finish});
 for(let i=0;i<(loop?m:m-1);i++)for(let j=0;j<n;j++){const b=(i+1)%m,k=(j+1)%n;add([i*n+j,b*n+j,b*n+k,i*n+k],paint(i))}
 if(lid)add(row(m-1).reverse(),paint(m-1));
 if(floor)add(row(0),paint(0));
 return {points:rings.flat(),faces}
}
const move=({points,faces},f)=>({points:points.map(f),faces});
const turned=turn=>{const c=cc(turn),s=ss(turn);return ([x,y,z])=>[x*c-z*s,y,x*s+z*c]};
const ring=(r,y,n=56)=>Array.from({length:n},(_,i)=>[r*cc(i*TAU/n),y,r*ss(i*TAU/n)]);
// A rectangle with round corners
const pad=(w,d,r,y)=>[[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([a,b],q)=>Array.from({length:6},(_,i)=>{
 const t=(q+i/5)*PI/2;return [a*(w/2-r)+r*cc(t),y,b*(d/2-r)+r*ss(t)]
}));
// A round bar along a line. wide,high: half its size across `up` and along it, from the start (0) to the end (1).
function bar(points,wide,high,color,{up=[0,1,0],n=12,...rest}){
 const m=points.length,last=i=>rest.loop?(i+m)%m:clamp(i,0,m-1);
 return skin(points.map((p,i)=>{
  const side=unit(cross(up,minus(points[last(i+1)],points[last(i-1)]))),w=wide(i/m),h=high(i/m);
  return Array.from({length:n},(_,j)=>p.map((v,q)=>v+side[q]*w*cc(j*TAU/n)-up[q]*h*ss(j*TAU/n)))
 }),color,{floor:!rest.loop,...rest})
}
// A plate with its upper edge ground off. outline: [x,z] all round.
function plate(outline,y,thick,color,edge,finish){
 const area=outline.reduce((s,p,i)=>{const q=outline[(i+1)%outline.length];return s+p[0]*q[1]-q[0]*p[1]},0),o=area>0?outline:outline.slice().reverse();
 const ground=o.map(([x,z],i)=>{
  const a=o.at(i-1),b=o[(i+1)%o.length],p=unit([a[1]-z,0,x-a[0]]),q=unit([z-b[1],0,b[0]-x]),m=unit(p.map((v,j)=>v+q[j])),d=.9/Math.max(.45,dot(m,p));
  return [x+m[0]*d,y+thick,z+m[2]*d]
 });
 return skin([o.map(([x,z])=>[x,y,z]),o.map(([x,z])=>[x,y+thick/2,z]),ground],i=>i===2?color:edge,{finish})
}
// ---------- Light

// It is bright in the room, and the low sun comes in through the window behind.
const LAMP=unit([-.62,.75,.6]),SUN=[-.24,1,-.62],DARK=[.1,.17,.2],GLEAM=unit([-.62,1,1.6]);
function tone(c,finish,n){
 const k=finish==='steel'?.8+.16*ss((n[0]*.8+n[1]*.5-n[2]*.35)*5.2+.9)+.12*Math.max(0,n[1]):
  .74+.27*Math.max(0,dot(n,LAMP))+.14*Math.max(0,dot(n,unit(SUN)))+.12*Math.min(0,n[1]);
 const shine=finish==='satin'?.16*Math.max(0,dot(n,GLEAM))**10:0;
 return c.map((v,i)=>{const lit=k<1?v*(k+(1-k)*DARK[i]):v+(255-v)*(k-1);return Math.round(clamp(lit+(255-lit)*shine,0,255))})
}
// Turns the parts of a thing the way it stands and gives every face its middle, its direction and its colour for good:
// only the camera moves later on.
// side: which way a part sticks out, if it is painted first when that is the far side, and last when it is the near one.
const finished=(parts,turn)=>parts.map(part=>{
 const {points,faces}=move(part,turned(turn)),under=new Map(),side=part.side&&turned(turn)(part.side);
 for(const f of faces){
  const p=f.at.map(i=>points[i]),n=[0,0,0];
  for(let i=1;i<p.length-1;i++)cross(minus(p[i],p[0]),minus(p[i+1],p[0])).forEach((v,j)=>n[j]+=v);
  const lit=tone(rgb(f.color),f.finish,unit(n));
  Object.assign(f,{n:unit(n),mid:[0,1,2].map(j=>p.reduce((s,q)=>s+q[j],0)/p.length),fill:`rgb(${lit})`});
  if(!under.has(f.color))under.set(f.color,[0,0,0,0]);[...lit,1].forEach((v,j)=>under.get(f.color)[j]+=v)
 }
 return {points,faces,side,under:new Map([...under].map(([c,[r,g,b,n]])=>[c,`rgb(${[r,g,b].map(v=>Math.round(v/n))})`]))}
});
const trace=(g,at,on)=>{at.forEach((i,j)=>j?g.lineTo(...on[i]):g.moveTo(...on[i]));g.closePath()};
// Draws a thing that stands at x,z: its parts one after the other, and the faces of each from the back to the front.
// see: a point on the page. away: how far it is. eye: where the reader is.
export function paint(g,{see,away,eye},parts,x,z){
 const order=({side})=>side?Math.sign((eye[0]-x)*side[0]+(eye[2]-z)*side[2]):0;
 for(const {points,faces,under} of parts.slice().sort((a,b)=>order(a)-order(b))){
  const on=points.map(p=>see([p[0]+x,p[1],p[2]+z])),show=[];
  for(const f of faces){
   const [a,b,c]=f.mid;if((eye[0]-a-x)*f.n[0]+(eye[1]-b)*f.n[1]+(eye[2]-c-z)*f.n[2]>0)show.push([away([a+x,b,c+z]),f])
  }
  // One colour under all of them, so that nothing shines through between two faces
  for(const [color,fill] of under){g.beginPath();for(const [,f] of show)if(f.color===color)trace(g,f.at,on);g.fillStyle=fill;g.fill()}
  for(const [,f] of show.sort((a,b)=>b[0]-a[0])){g.beginPath();trace(g,f.at,on);g.fillStyle=f.fill;g.fill()}
 }
}
// The faces that the sun reaches throw one shadow on the desk together.
export function shade(g,see,parts,x,z){
 g.beginPath();
 for(const {points,faces} of parts){
  const on=points.map(([a,b,c])=>see([a+x+b*.24,.2,c+z+b*.62]));
  for(const f of faces)if(dot(f.n,SUN)>0)trace(g,f.at,on)
 }
 g.fillStyle='#04140f4d';g.fill()
}

// ---------- Things

// Scissors, 12 cm long, with the screw at 0,0. open: how far each blade is turned. The first part is the lower blade.
const SIZE=.74;
export const scissorsAt=(turn,open)=>finished([...[-1,1].map((side,i)=>{
 const s=-side,y=1.2+i*2.6,grip='#24292b',c=cc(open),q=side*ss(open),at=([a,b,d])=>[(a*c-d*q)*SIZE,b*SIZE,(a*q+d*c)*SIZE];
 const blade=plate([[-14,3.2],[-6,6.4],[8,7],[34,6],[58,4],[74,1.8],[79,.2],[78,-.9],[40,-1.6],[0,-2.4],[-14,-4]].map(([a,d])=>[a,s*d]),y,2.4,'#d3dad9','#aab5b4','steel');
 const shank=bar([[-8,y+1,s],[-20,y+1.4,side*1.5],[-30,4.4,side*4.5],[-37,4.6,side*8]],k=>3.4+1.4*k,k=>2.2+2.2*k,grip,{finish:'satin'});
 const bow=bar(Array.from({length:44},(_,j)=>{const a=j*TAU/44;return [-57+23*cc(a)-2*cc(2*a),4.2,side*(15.8+(13-i)*ss(a)+1.5*cc(a))]}),()=>2.9,()=>3.9,grip,{finish:'satin',loop:true});
 return [blade,shank,bow].map(part=>({...move(part,at),side:part===bow?[0,0,side]:null}))
}).flat(),skin([ring(3.3,4.4,24),ring(3.3,5.3,24),ring(2.4,5.9,24)],'#aab4b3',{finish:'steel'})],turn);
// How they lie on the desk, with the points at the back.
export const LYING={turn:-PI/2-.32,open:.1};
export const scissors=scissorsAt(LYING.turn,LYING.open);
// How far they are open when the edges of the blades meet this far from the screw.
export const gape=reach=>{const x=reach/SIZE;return -Math.atan((2.4-.02*x)/x)};

// An eraser and a mug tell the size: they are as high as they say, in the unit that is shown.
// wide: how far one reaches from its middle. parts: what it is made of. text: its lettering, as [words, height of their
// middle, size]. front: how far the lettering is from the middle. turn: how it stands.
const once=make=>{let made,of='';return ()=>{
 const inch=inches(),now=inch+language;if(of!==now){of=now;made=make(inch);made.parts=finished(made.parts,made.turn)}
 return made
}};
// "1.5" and "3" take the same form in Russian.
const unitOn=inch=>inch?language==='ru'?'дюйма':'inch':unitNames()[0];
export const eraser=once(inch=>{
 const w=18,d=11.5,cut=26,h=inch?38.1:40,paper=y=>pad(w+.9,d+.9,2.1,y);
 return {wide:10,parts:[
  skin([paper(0),paper(8),paper(11.5),paper(cut)],i=>i===1?'#fbf6ea':'#e2583a',{lid:false}),
  skin([paper(cut),pad(w,d,2,cut)],'#f4efe4',{lid:false}),
  skin([pad(w,d,2,cut-1),pad(w,d,2,h-2.4),pad(w-.9,d-.9,1.9,h-.9),pad(w-3,d-3,1.6,h)],'#fbfaf6')
 ],text:[[number(h/(inch?25.4:10),1),18.6,inch?8.4:11],[unitOn(inch),4.2,language==='ru'&&inch?4:4.6]],front:6.3,ink:'#fbf6ea',turn:.38}
});
export const mug=once(inch=>{
 const r=35,h=inch?76.2:80,white='#f4efe2',navy='#1f3a42';
 return {wide:r,parts:[
  skin([ring(r-2.2,h-13),ring(r-2.2,h)],'#e7e0d0',{lid:false,inside:true}),
  skin([ring(r-2.2,h-13.1),ring(r-2.2,h-13)],'#3a2417'),
  skin([ring(r+.2,h),ring(r-1.1,h+.6),ring(r-2.2,h)],navy,{lid:false}),
  skin([ring(r*.86,0),ring(r*.95,2.2),ring(r*.99,6),ring(r,11),ring(r,h*.5),ring(r,h-3.4),ring(r+.5,h-1.6),ring(r+.2,h)],i=>i<5?white:navy,{lid:false,finish:'satin'}),
  // The handle is on the left, where the model does not hide it.
  {...move(bar(Array.from({length:26},(_,i)=>{const a=(i/25-.5)*PI;return [r-3+26*Math.max(0,cc(a))**.8,h*.52+24*ss(a),0]}),()=>4.6,()=>3.2,white,{up:[0,0,1],finish:'satin'}),turned(PI-.8)),side:[-cc(.8),0,ss(.8)]}
 ],text:[[number(h/(inch?25.4:10),1),h*.5,34],[unitOn(inch),h*.2,language==='ru'&&inch?9:13]],front:r,round:true,ink:navy,turn:0}
});
// The lettering on the front of a thing that stands at x,z. On a mug, every letter follows the curve.
export function lettering(g,{see,eye},{text,front,round,ink,turn},x,z){
 const at=(a,r,u,y)=>see([x-ss(a)*r+cc(a)*u,y,z+cc(a)*r+ss(a)*u]);
 for(const [words,y,size] of text){
  g.save();g.font='800 100px '+getComputedStyle(document.body).fontFamily;const wide=t=>g.measureText(t).width*size/100;
  for(const [i,letter] of round?[...words].entries():[[0,words]]){
   const u=round?wide(words.slice(0,i))+wide(letter)/2-wide(words)/2:0,a=turn-(round?u/front:0);
   if((eye[2]-z)*cc(a)-(eye[0]-x)*ss(a)<front)continue;
   const o=at(a,front,0,y),p=at(a,front,1,y),q=at(a,front,0,y-1);
   g.save();g.transform(p[0]-o[0],p[1]-o[1],q[0]-o[0],q[1]-o[1],...o);label(g,letter,0,0,size,ink,800,'center');g.restore()
  }
  g.restore()
 }
}
