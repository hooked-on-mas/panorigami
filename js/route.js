import {mean, tag} from './solids.js';
import {app, isPoly, support} from './state.js';
import {PI, TAU} from './util.js';

// The cut strips of each shell stay in mesh order even when pages are regrouped.
// Join two pairs of strips first, then close the one continuous 20-edge rim.
function sequenceShell(net){
 const soccer=net.shape==='soccer';
 const first=soccer&&!net.pattern?[1,3]:[1,2],second=soccer&&!net.pattern?[2,4]:[3,4];
 const ends=soccer?[8,16,24,32]:net.pattern?[20,40,60,80]:[20,40,61,80];
 net.faces.forEach((f,i)=>{f.part=1+ends.findIndex(end=>i<end)});
 const inside=parts=>net.seams.filter(pair=>pair.every(e=>parts.includes(e.face.part)));
 const rim=net.seams.filter(([a,b])=>first.includes(a.face.part)!==first.includes(b.face.part));
 function walk(pairs){
  // Match in 3D, since adjacent edges may be on different printed pages.
  const links=new Map(),vertices=new Map();
  for(const pair of pairs){
   const ends=[tag(pair[0].a),tag(pair[0].b)];
   vertices.set(pair,ends);
   for(const key of ends){
    if(!links.has(key))links.set(key,[]);
    links.get(key).push(pair)
   }
  }
  const tips=Array.from(links.keys()).filter(k=>links.get(k).length===1);
  // A stable starting tip makes the printed numbers independent of sheet count.
  const rank=k=>Math.min(...links.get(k)[0].map(e=>net.faces.indexOf(e.face)));
  let key=tips.sort((a,b)=>rank(a)-rank(b))[0]||links.keys().next().value;
  const path=[],used=new Set();
  while(path.length<pairs.length){
   const pair=links.get(key).find(p=>!used.has(p));
   if(!pair)throw new Error('Seams do not form a chain');
   path.push(pair);used.add(pair);
   const [a,b]=vertices.get(pair);key=key===a?b:a
  }
  return path
 }
 const a=walk(inside(first)),b=walk(inside(second)),cycle=walk(rim);
 // Reserve a low, rear-facing edge and approach it along the lower arc.
 const center=([e])=>mean([e.a,e.b]);
 const score=p=>{const [,y,z]=center(p);return y+.5*z};
 const n=cycle.length;
 const last=cycle.reduce((i,p,j)=>score(p)<score(cycle[i])?j:i,0);
 const at=k=>cycle[(last+n+k)%n];
 const height=k=>center(at(k))[1]+center(at(2*k))[1];
 const dir=height(-1)<height(1)?1:-1;
 const final=Array.from({length:n},(_,i)=>at((i+1)*dir));
 const order=[...a,...b,...final];
 order.forEach((pair,i)=>pair.forEach(e=>{e.id=i+1}));
 return {first,second,length:a.length}
}
// Assembly order for the two flowers and the three belt-and-cap nets.
// The numbering is shared by the artwork and key. Hinges never receive a number.
function sequenceSimple(net){
 const {faces,seams,shape,count}=net,flower=shape==='dodeca',ico=shape==='ico',cube=shape==='cube';
 const index=new Map(faces.map((f,i)=>[f,i]));
 const ring=[];
 const row=new Map();
 faces.forEach((f,i)=>{
   if(flower){f.group=i<6?1:2;return}
   // In triangles() the two ends of the belt are tilted relative to world Y.
   const band=ico?i%2===0:f.kind==='band';
   f.group=band?1:ico?(i%4===1?2:1):f.normal[1]>0?2:1;
   if(band)ring.push(f);
   row.set(f,ring.length-1)
 });
 const batches=[[],[],[]];
 // Number the join from last panel to first after all sheet-to-sheet joins.
 const walk=(a,b,n)=>Math.abs(a-b)===n-1?n:Math.max(a,b);
 const az=e=>Math.atan2(e.a[0]+e.b[0],e.a[2]+e.b[2]);
 for(const pair of seams){
   const [u,v]=pair,a=u.face,b=v.face;
   let stage,rank;
   if(flower){
     stage=a.group===b.group?a.group-1:2;
     if(stage===2)rank=az(u);
     else{
       const [i,j]=[index.get(a)%6,index.get(b)%6].sort((x,y)=>x-y);
       // On six sheets, first join adjacent petals, attach them to the
       // central pentagon as we go, and finish on the last pair of petals.
       rank=i===0?j*2:(walk(i-1,j-1,5)+1)*2-1
     }
   }else if(ico){
     stage=[0,2,0,1][index.get(a)%4];
     rank=stage===0?walk(row.get(a),row.get(b),ring.length):walk(row.get(a)>>1,row.get(b)>>1,ring.length/2)
   }else if(a.kind==='band'&&b.kind==='band'){
     stage=0;rank=walk(row.get(a),row.get(b),ring.length)
   }else{
     stage=Math.max(a.group,b.group);
     if(a.kind==='lid'||b.kind==='lid'){
       // Walk the three free edges from one end of the hinge to the other.
       // Loose lids on separate sheets start at the front.
       const loose=cube?count===6:count===2;
       const hinge=cube&&count===2?PI:0;
       rank=ring.length+1+((az(u)-hinge+TAU+(loose ? .01 : 0))%TAU)
     }else rank=walk(row.get(a),row.get(b),ring.length)
   }
   batches[stage].push({pair,rank})
 }
 let id=0;
 return batches.map(batch=>{
   const start=id+1;
   for(const {pair} of batch.sort((a,b)=>a.rank-b.rank)){
     id++;for(const e of pair)e.id=id
   }
   return {start,end:id}
 })
}
// Number seams by assembly stage. Internal seams are closed before an entire
// cap is attached. A closed ring is numbered in actual order around its rim.
function variantOrder(net){
 const {shape,pattern:v,faces,seams}=net;
 const ico=shape==='ico',star=ico&&v===1,paper=shape==='paper',flower=shape==='dodeca';
 const index=new Map(faces.map((f,i)=>[f,i]));
 const band=f=>ico?index.get(f)%2===0:f.kind==='band';
 const rank=f=>ico?Math.floor(index.get(f)/4):flower?index.get(f)%6:0;
 
 faces.forEach((f,i)=>{
  f.group=flower?(i<6?1:2):ico?(star?(i%4<2?2:1):i%4===1?2:1):f.normal[1]>0?2:1
 });
 const sets=[[],[],[]];
 for(const pair of seams){
  const [e,d]=pair,a=e.face,b=d.face;
  const x=index.get(a),y=index.get(b);
  let k,order=0;
  if(flower||star){
   k=a.group===b.group?a.group-1:2;
   if(k<2)order=flower?(!rank(a)||!rank(b)?0:1):0;
  }else if(band(a)&&band(b)){
   k=0;order=0;
  }else{
   k=Math.max(a.group,b.group);
   order=band(a)||band(b)?1:0;
  }
  sets[k].push({pair,order,rank:Math.min(x,y)})
 }
 // Walk from an endpoint if this is an open path (e.g. three sides of a lid).
 // Close complete cycles behind the object where possible.
 let id=0;
 return sets.map(list=>{
  const start=id+1;
  for(const order of [...new Set(list.map(t=>t.order))].sort((a,b)=>a-b)){
   const pending=list.filter(item=>item.order===order).sort((a,b)=>a.rank-b.rank);
   let end='';
   while(pending.length){
    const adj=new Map();
    for(const item of pending){
     const [e]=item.pair;
     item.ends=[tag(e.a),tag(e.b)];
     for(const p of item.ends)adj.set(p,(adj.get(p)||0)+1)
    }
    let i=end?pending.findIndex(t=>t.ends.includes(end)):-1;
    if(i<0){
     i=pending.findIndex(t=>t.ends.some(v=>adj.get(v)===1));
     if(i<0)i=0;
     const pts=pending[i].ends;
     end=pts.find(v=>adj.get(v)===1)||pts[0]
    }
    const item=pending.splice(i,1)[0];
    end=item.ends.find(v=>v!==end);
    ++id;item.pair.forEach(e=>e.id=id)
   }
  }
  return {start,end:id}
 })
}
// The range for each step is shared by the screen and the printed key.
export function buildRoute(p){
 const parts=['soccer','geo'].includes(p.shape);
 let stages;
 if(parts){
  const q=sequenceShell(p),k=q.length;
  for(const f of p.faces)f.group=q.first.includes(f.part)?1:2;
  const pair=a=>'P'+a.join(' + P');
  stages=[{title:pair(q.first),start:1,end:k},{title:pair(q.second),start:k+1,end:2*k},
    {start:2*k+1,end:p.seams.length}]
 }else stages=p.pattern&&!(p.shape==='paper'&&p.pattern===2)?variantOrder(p):sequenceSimple(p);
 // A flat print of the 3D section lines makes the orientation transferable to the back.
 const rank=(i)=>p.faces.slice().sort((a,b)=>b.normal[i]-a.normal[i])[0];
 rank(1).badge='up';rank(2).badge='front';
 if(parts)for(let i=1;i<=4;i++){
  const faces=p.faces.filter(f=>f.part===i&&!f.badge);
  const count=f=>p.edges.filter(e=>e.face===f).length;
  faces.sort((a,b)=>count(a)-count(b)||b.w*b.h-a.w*a.h);
  faces[0].badge='P'+i;
 }
 return {stages,parts}
}
export const rangeText=s=>(s.start===s.end?s.end:s.start+'–'+s.end)+(s.extra?', '+s.extra.join('–'):'');
export function guideRanges(){
 const [a,b,c]=app.net.route.stages;
 if(app.mode==='geo'&&support()==='cross')return [
  {...a,end:9},{...b,end:21},
  {start:10,end:12,extra:[22,24]},
  c];
 return [a,b,c]
}
export function within(r,id){return id>=r.start&&id<=r.end||!!(r.extra&&id>=r.extra[0]&&id<=r.extra[1])}
export function activeRegion(){
 if(app.printKeys||!app.keyView||!isPoly())return null;
 return guideRanges()[app.stage-1]||null
}
