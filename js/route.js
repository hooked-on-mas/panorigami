import {planHooks} from './hooks.js';
import {mean, tag} from './solids.js';
import {app, isPoly} from './state.js';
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
// Numbers the edges in the order in which they are joined, and says which numbers belong to each step.
function joinOrder(p){
 const parts=['soccer','geo'].includes(p.shape);
 let stages;
 if(parts){
  const q=sequenceShell(p),k=q.length;
  p.strips=[...q.first,...q.second];
  for(const f of p.faces)f.group=q.first.includes(f.part)?1:2;
  const pair=a=>'P'+a.join(' + P');
  stages=[{title:pair(q.first),start:1,end:k},{title:pair(q.second),start:k+1,end:2*k},
    {start:2*k+1,end:p.seams.length}]
 }else stages=p.pattern&&!(p.shape==='paper'&&p.pattern===2)?variantOrder(p):sequenceSimple(p);
 return {stages,parts}
}
// No hand fits inside any more to hook in the last edges, so the model is shut like a box of sweets: a lid
// goes in with its tabs, and only the last edge hooks in, by being pushed. It is a single face, or two where one would leave a hole that no finger fits through.
const FINGER=17;
const wide=({flat})=>{
 let area=0,round=0;
 flat.forEach(([x,y],i)=>{const [u,v]=flat[(i+1)%flat.length];area+=x*v-y*u;round+=Math.hypot(u-x,v-y)});
 return 2*Math.abs(area)/round
};
const folds=({faces,joined})=>{
 const next=new Map(faces.map(f=>[f,[]]));
 for(const e of joined){next.get(e.face).push(e.mate);next.get(e.mate).push(e.face)}
 return next
};
// S: millimetres per edge length on the paper. Returns the edges that carry the tabs of the lid, and its faces where the
// model has to be put together in another order to end with them.
export function planLid(net,S){
 joinOrder(net);
 const {faces,seams}=net,order=[...seams].sort(([a],[b])=>a.id-b.id);
 // How many of the last edges belong to this face.
 const run=face=>order.length-1-order.findLastIndex(pair=>pair.every(e=>e.face!==face));
 const face=order.at(-1).map(e=>e.face).sort((a,b)=>run(b)-run(a))[0];
 if(face.flat.length-run(face)<2)return {edges:order.slice(-Math.min(run(face),3)).map(pair=>pair.find(e=>e.face===face))};
 // In the usual order, two stiff halves come together at the end, and all of the edges between them would have to be hooked in
 // at once. So the lid is a face at the end of a strip, high up and at the back.
 const next=folds(net),R=Math.max(...faces.map(f=>f.center[1])),found=[];
 for(const [f,list] of next)for(const from of list){
  const rest=list.filter(g=>g!==from),lid=[f,...rest];
  if(rest.length>1||rest.some(g=>next.get(g).length>1)||f.part&&f.part!==net.strips.at(-1)||seams.some(pair=>pair.every(e=>lid.includes(e.face))))continue;
  const [,y,z]=mean(lid.map(f=>f.center));
  if(!f.part&&y<.1*R)continue;
  found.push({lid,score:(y-.5*z)/R-(rest.length?10:wide(f)*S<FINGER?20:0)})
 }
 const {lid}=found.sort((a,b)=>b.score-a.score)[0];
 return {faces:lid,edges:seams.flat().filter(e=>lid.includes(e.face))}
}
// The order for a small lid: the model grows face by face, so that only a few edges close at a time and what is still open
// stays in one piece, for the fingers. Of the many ways to do that, the best few are followed at each step.
const FOLLOWED=12,orders=new Map();
function growOrder(net){
 const {faces,seams}=net,index=new Map(faces.map((f,i)=>[f,i])),last=net.lidFaces.map(f=>index.get(f));
 const next=folds(net),fold=faces.map(f=>next.get(f).map(g=>index.get(g)).sort((a,b)=>a-b)),seam=faces.map(()=>[]);
 // The same strips on more sheets are joined in the same order.
 const id=[net.shape,net.pattern,net.count===6,last,net.strips,fold.join(';')].join('/');
 if(orders.has(id))return orders.get(id);
 for(const [a,b] of seams){const i=index.get(a.face),j=index.get(b.face);seam[i].push(j);seam[j].push(i)}
 const near=faces.map((_,i)=>[...fold[i],...seam[i]]),low=Math.min(...faces.map(f=>f.center[1]));
 // A piece of paper is finished before the next one is begun, and the lid belongs to the last one.
 const piece=faces.map(()=>0),size=[0];
 faces.forEach((_,i)=>{
  if(piece[i])return;
  const todo=[i];piece[i]=size.length;size.push(0);
  for(const j of todo){if(!last.includes(j))size[piece[j]]++;for(const k of fold[j])if(!piece[k]){piece[k]=piece[i];todo.push(k)}}
 });
 // The strips of a shell are joined in their usual order.
 const end=piece[last[0]],turn=net.strips?.map(part=>piece[faces.findIndex(f=>f.part===part)]);
 const holes=done=>{
  const seen=done.slice();let n=0;
  seen.forEach((_,i)=>{if(seen[i])return;n++;const todo=[i];seen[i]=1;for(const j of todo)for(const k of near[j])if(!seen[k]){seen[k]=1;todo.push(k)}});
  return n
 };
 // bits: the same faces as in done, for telling quickly whether two ways have built the same part.
 const mark=(bits,i)=>{const b=bits.slice();b[i/30|0]|=1<<i%30;return b};
 const add=(way,i,cost)=>{const done=way.done.slice();done[i]=1;return {done,bits:mark(way.bits,i),list:[...way.list,i],cost,left:(way.left||size[piece[i]])-1}};
 let ways=faces.flatMap((f,i)=>last.includes(i)||(turn?piece[i]!==turn[0]:piece[i]===end)?[]:[add({done:new Uint8Array(faces.length),bits:[0,0,0],list:[],left:0},i,3*(f.center[1]-low))]);
 for(let n=1;n<faces.length-last.length;n++){
  const found=new Map();
  for(const way of ways){
   const {done,list,left}=way,before=list.at(-1);
   for(let i=0;i<faces.length;i++){
    if(done[i]||last.includes(i))continue;
    const hinges=fold[i].filter(j=>done[j]).length,edges=seam[i].filter(j=>done[j]).length;
    if(left?hinges!==1:hinges||!edges||(turn?piece[i]!==turn[turn.indexOf(piece[before])+1]:piece[i]===end&&n+size[end]<faces.length-last.length))continue;
    const once=Math.max(0,edges-!hinges),cost=way.cost+(once*once+(near[i].includes(before)?0:.6)+.3*(faces[i].center[1]-low)),key=mark(way.bits,i).join();
    if(!found.has(key)||found.get(key).cost>cost)found.set(key,{way,i,cost})
   }
  }
  // Counting the holes takes the longest, and they only add to the cost. So the cheapest come first, until none of the
  // others can still get among the best.
  ways=[];
  [...found.values()].forEach((step,k)=>step.k=k);
  for(const {way,i,cost,k} of [...found.values()].sort((a,b)=>a.cost-b.cost)){
   if(ways.length===FOLLOWED&&cost>ways.at(-1).cost)break;
   const step=add(way,i,cost);step.k=k;step.cost+=6*(holes(step.done)-1);
   ways.push(step);ways.sort((a,b)=>a.cost-b.cost||a.k-b.k);ways.length=Math.min(ways.length,FOLLOWED)
  }
 }
 const way=[...ways[0].list,...last],pieces=[...new Set(way.map(i=>piece[i]))];
 // The first step ends where the upper part of the model begins.
 const upper=pieces.slice(turn?-2:net.count===6?-3:-1),ends=way.findIndex(i=>upper.includes(piece[i]));
 orders.set(id,{way,ends});return orders.get(id)
}
function numberGrown(net){
 const {way,ends}=growOrder(net),{faces,seams,lid}=net,own=new Map(faces.map(f=>[f,[]])),done=new Set();
 for(const pair of seams)for(const [i,e] of pair.entries())own.get(e.face).push([e,pair[1-i]]);
 let id=0,at=[],first=0;
 way.forEach((k,n)=>{
  const f=faces[k];f.group=n<ends?1:2;if(n===ends)first=id;
  // Around the face from the edge next to the one before, or else from the hinge.
  const corner=p=>f.space.findIndex(v=>tag(v)===tag(p)),size=f.space.length;
  const list=own.get(f).filter(([,o])=>done.has(o.face)).map(([e,o])=>{const a=corner(e.a),b=corner(e.b);return {e,o,i:(a+1)%size===b?a:b}}).sort((a,b)=>a.i-b.i);
  const gap=list.findIndex((t,j)=>(t.i+size-list.at(j-1).i)%size!==1),run=gap>0?[...list.slice(gap),...list.slice(0,gap)]:list;
  if(run.length&&at.some(p=>[run.at(-1).e.a,run.at(-1).e.b].some(v=>tag(v)===p))&&!at.some(p=>[run[0].e.a,run[0].e.b].some(v=>tag(v)===p)))run.reverse();
  for(const {e,o} of run){e.id=o.id=++id;at=[tag(e.a),tag(e.b)]}
  done.add(f)
 });
 return [first,seams.length-lid.length]
}
// Numbers the edges in the order in which they are joined. The last one is the edge of the lid that is
// furthest from its hinge.
function numberEdges(p){
 let {stages,parts}=joinOrder(p);
 if(p.lidFaces){
  const [a,b]=numberGrown(p),[one,two]=stages;
  stages=[{title:one.title,start:1,end:a},{title:two.title,start:a+1,end:b},{start:b+1,end:p.seams.length}]
 }
 if(p.lid?.length){
  const own=new Set(p.lid.map(e=>e.face)),pairs=p.seams.filter(pair=>pair.some(e=>p.lid.includes(e))).sort(([a],[b])=>a.id-b.id);
  const middle=e=>mean([e.a,e.b]),held=[...p.joined.map(e=>[e,e.mate]),...p.seams.filter(pair=>!pairs.includes(pair)).map(([e,o])=>[e,o.face])];
  const hinge=mean(held.filter(([e,face])=>own.has(e.face)!==own.has(face)).map(([e])=>middle(e)));
  const away=([e])=>Math.hypot(...middle(e).map((x,i)=>x-hinge[i]));
  const far=pairs.reduce((best,pair)=>away(pair)>away(best)+1e-6?pair:best),end=pairs.at(-1),{id}=far[0];
  for(const e of end)e.id=id;
  for(const e of far)e.id=p.seams.length
 }
 return {stages,parts}
}
// How the tabs of each edge hold. left: which end is snipped. arm: how long the loose end is for an edge of
// this length, in millimetres. tuck: the edge whose tab is only pushed in. last: the edge that hooks in through a gap.
export function planJoints(net){
 numberEdges(net);
 const {shape,faces,seams,lid}=net,index=new Map(faces.map((f,i)=>[f,i])),order=[...seams].sort(([a],[b])=>a.id-b.id);
 const {left,arm}=planHooks(shape,order.map(pair=>pair.map(e=>index.get(e.face))));
 return new Map(order.map((pair,i)=>{
  const last=i===order.length-1;
  return [pair,{left:left(i),arm:edge=>arm(i,edge),last,tuck:!last&&pair.find(e=>lid.includes(e))||null}]
 }))
}
// The range for each step is shared by the screen and the printed key.
export function buildRoute(p){
 const {stages,parts}=numberEdges(p);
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
export const rangeText=s=>(s.start===s.end?s.end:s.start+'–'+s.end);
// The numbers that are only pushed in at the end.
export function lidRange(){const {seams,lid}=app.net;return {start:seams.length-lid.length+1,end:seams.length}}
export function guideRanges(){
 const [a,b,c]=app.net.route.stages;
 return [a,b,c]
}
export function within(r,id){return id>=r.start&&id<=r.end}
export function activeRegion(){
 if(app.printKeys||!app.keyView||!isPoly())return null;
 return guideRanges()[app.stage-1]||null
}
