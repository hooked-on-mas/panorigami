import {LID} from './hooks.js';
import {planJoints,planLid} from './route.js';
import {dims} from './state.js';
import {DEG, PI, TAU, cc, dot, ss, vec} from './util.js';

// Two five-petal flowers. Every edge has unit length on the sheet and on the solid.
function pentagons(split){
 const step=TAU/5,phi=(1+Math.sqrt(5))/2,r=.5/ss(step/2),ap=r*cc(step/2);
 const low=r/(2*phi),high=low+r,seq=[0,1,2,3,4],out=[];
 // The base is horizontal. The first upper petal faces the viewer (+Z).
 // The two equatorial rings are offset by half a step. Reuse their vertices at the seam.
 const ring=(h,radius,phase)=>seq.map(i=>{
  const t=(i+phase)*step;
  return [radius*ss(t),h,radius*cc(t)];
 });
 const middle=[ring(low,r*phi,-.5),ring(-low,r*phi,0)];
 for(const side of [0,1]){
  const sign=side?-1:1,leaf=split?side:0;
  const cap=ring(sign*high,r,side?0:-.5),rim=middle[side],other=middle[1-side];
  // Two flowers fit best with their tips facing inwards. For a single flower
  // per sheet, place a tip vertically so that its bounding height is minimal.
  const phase=split?0:sign*PI/2;
  const pent=seq.map(i=>[r*ss(phase+(i-.5)*step),sign*r*cc(phase+(i-.5)*step)]);
  const flower=[{flat:side?pent.slice().reverse():pent,space:side?cap.slice().reverse():cap,leaf}];
  for(const i of seq){
   const j=(i+1)%5,nx=ss(phase+i*step),ny=sign*cc(phase+i*step);
   // Mirror the three vertices opposite the hinge across the shared edge.
   const mirror=k=>{
    const [x,y]=pent[k%5],t=2*(ap-x*nx-y*ny);
    return [x+t*nx,y+t*ny];
   };
   const flat=[pent[i],pent[j],mirror(i+2),mirror(i+3),mirror(i+4)];
   const space=[cap[i],cap[j],rim[j],other[side?j:i],rim[i]];
   // Negative signed areas on the paper correspond to outward world normals.
   if(!side){flat.reverse();space.reverse()}
   flower.push({flat,space,leaf});
  }
  const points=flower.flatMap(f=>f.flat);
  const [cx,cy]=[0,1].map(k=>{
   const values=points.map(p=>p[k]);
   return (Math.max(...values)+Math.min(...values))/2;
  });
  const width=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]));
  const shift=split?0:-sign*(width+.35)/2;
  for(const f of flower)out.push({flat:f.flat.map(([x,y])=>[x-cx+shift,y-cy]),space:f.space,leaf});
 }
 return out;
}
export const faceCount={cube:6,ico:20,dodeca:12,paper:26,soccer:32,geo:80};
export const counts={paper:4,cube:6,dodeca:6,ico:5,soccer:4,geo:4};
export const unit=a=>a.map(v=>v/Math.hypot(...a));
export const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
export const mean=P=>P[0].map((_,k)=>P.reduce((s,p)=>s+p[k]/P.length,0));
export const tag=p=>p.map(v=>Math.round(v*1e5)).join(',');
export const ek=(p,q)=>[tag(p),tag(q)].sort().join('/');
export function box(polys){
 const points=polys.flat();
 const [x0,y0]=[0,1].map(i=>Math.min(...points.map(p=>p[i]))),[x1,y1]=[0,1].map(i=>Math.max(...points.map(p=>p[i])));
 return {w:x1-x0,h:y1-y0,x:(x0+x1)/2,y:(y0+y1)/2}
}
export function conflict(P,Q){
 for(const face of [P,Q])for(let i=0;i<face.length;i++){
   const p=face[i],q=face[(i+1)%face.length];
   const proj=v=>(v[0]-p[0])*(q[1]-p[1])-(v[1]-p[1])*(q[0]-p[0]);
   const a=P.map(proj),b=Q.map(proj);
   if(Math.max(...a)<Math.min(...b)+1e-7||Math.min(...a)>Math.max(...b)-1e-7)return false
 }
 return true
}
function rings(shape,n){
 const cube=shape==='cube',N=cube?4:8,r=.5/Math.tan(PI/N),F=[];
 for(let i=0;i<N;i++){
  const t=(i-(cube?1:3))*TAU/N;
  const at=(x,h,d)=>[cc(t)*x+ss(t)*d,h,cc(t)*d-ss(t)*x];
  const z=cube?(n===1?0:n===2?+(i===3):i):Math.floor(i*n/N);
  F.push({kind:'band',leaf:z,flat:[[i,0],[i+1,0],[i+1,1],[i,1]],space:[at(-.5,.5,r),at(.5,.5,r),at(.5,-.5,r),at(-.5,-.5,r)]});
  for(let s of [1,-1]){
   const y=s===1?0:1;
   if(!cube){
    const tri=i%2===0,outer=tri?[[i+.5,y-s*Math.sqrt(.75)]]:[[i+1,y-s],[i,y-s]];
    F.push({kind:tri?'tri':'ramp',leaf:z,flat:[[i,y],[i+1,y],...outer],
     space:[at(-.5,s*.5,r),at(.5,s*.5,r),...(tri?[at(0,s*r,Math.SQRT1_2)]:[at(.5,s*r,.5),at(-.5,s*r,.5)])]});
   }
   if(i!==(cube?(n===2?3:1):3))continue;
   const loose=!cube&&n===2;
   const x=loose?(s===1?4:8)+.44:i,b=loose?(s===1?1:0):y-(cube?0:s);
   F.push({kind:'lid',leaf:cube&&n===6?(s===1?4:5):loose?+(s===-1):z,flat:[[x,b],[x+1,b],[x+1,b-s],[x,b-s]],space:[at(-.5,s*r,.5),at(.5,s*r,.5),at(.5,s*r,-.5),at(-.5,s*r,-.5)]});
  }
 }
 return F
}
function triangles(n){
 const r=.5/ss(PI/5),h=.5*Math.sqrt(1-4*(r*ss(PI/10))**2),H=h+Math.sqrt(1-r*r),a=Math.sqrt(.75);
 const f=[],ring=(i,s)=>[r*ss(i*TAU/5),s*h,r*cc(i*TAU/5)];
 for(let i=0;i<5;i++){
   const u=ring(i,1),v=ring(i+1,1),b=ring(i+.5,-1),c=ring(i+1.5,-1);
   const l=k=>Math.floor((2*i+k)*n/10);
   f.push({leaf:l(0),flat:[[i,0],[i+1,0],[i+.5,a]],space:[u,v,b]},
     {leaf:l(0),flat:[[i,0],[i+1,0],[i+.5,-a]],space:[u,v,[0,H,0]]},
     {leaf:l(1),flat:[[i+.5,a],[i+1,0],[i+1.5,a]],space:[b,v,c]},
     {leaf:l(1),flat:[[i+.5,a],[i+1.5,a],[i+1,2*a]],space:[b,c,[0,-H,0]]});
 }
 // Rest on a face, instead of a vertex. Center the closest face of the middle row on the photo.
 const yAxis=unit(mean(f[1].space)),front=mean(f[0].space),xAxis=unit(cross(yAxis,front)),zAxis=cross(xAxis,yAxis);
 for(const face of f)face.space=face.space.map(p=>[dot(p,xAxis),dot(p,yAxis),dot(p,zAxis)]);
 return f
}
function flowers(n){
 const F=pentagons(n>1);
 if(n===6){
  // Six pairs, each sharing one hinge. Each page can be oriented independently.
  function match(left){
    if(!left.length)return [];
    const [i,...others]=left;
    for(let j of others){
      const e=F[i].space.filter(p=>F[j].space.some(q=>tag(p)===tag(q)));
      if(e.length!==2)continue;
      const end=match(others.filter(k=>k!==j));if(end)return [[i,j,e],...end];
    }
  }
  match(F.map((_,i)=>i)).forEach(([i,j,e],k)=>{
    for(let a of [i,j]){
     const f=F[a],[p,q]=e.map(v=>f.flat[f.space.findIndex(u=>tag(v)===tag(u))]);
     const u=q[0]-p[0],v=q[1]-p[1];f.leaf=k;
     f.flat=f.flat.map(([x,y])=>[v*(x-p[0])-u*(y-p[1]),u*(x-p[0])+v*(y-p[1])])
    }
  })
 }
 return F
}
export function makeEdges(faces){
 const pairs=new Map();
 for(const f of faces){
   const n=f.flat.length;f.center=mean(f.space);
   f.normal=unit(cross(vec(f.space[1],f.space[0],-1),vec(f.space[2],f.space[0],-1)));
   if(dot(f.normal,f.center)<0)f.normal=f.normal.map(x=>-x);
   const [mx,my]=mean(f.flat);
   for(let i=0;i<n;i++){
    const j=(i+1)%n,p=f.flat[i],q=f.flat[j],a=f.space[i],b=f.space[j],k=ek(a,b);
    const len=Math.hypot(q[0]-p[0],q[1]-p[1]),dx=(q[0]-p[0])/len,dy=(q[1]-p[1])/len,sgn=dy*(mx-p[0])-dx*(my-p[1])>0?-1:1;
    if(!pairs.has(k))pairs.set(k,[]);
    pairs.get(k).push({face:f,p,q,a,b,len,dx,dy,nx:dy*sgn,ny:-dx*sgn,leaf:f.leaf});
   }
 }
 let joined=[],seams=[];
 for(let pair of pairs.values()){
  if(pair.length!==2)throw new Error('Unmatched edge');
  const [a,b]=pair;
  if(a.leaf===b.leaf&&ek(a.p,a.q)===ek(b.p,b.q)){a.mate=b.face;joined.push(a)}else seams.push(pair)
 }
 return {joined,seams}
}
// The paper is joined without glue. Both edges get the same tab, and each tab is snipped along its fold line, from one end to the middle of
// the edge. The two then cross like the dividers of a box: the loose end of each lies behind the fold of the other, which
// holds the edges together. Everything can be cut with scissors, from the outside.
// planJoints() tells how long the loose end has to be at each edge.
// The loose end gets shorter towards its rim, so that it slides past the other tab when the two are pushed together.
// In millimetres: how far the snip goes past the middle, and what fingers and paper can still handle.
const SNIP=.3,LEAST_DEPTH=2.5,LEAST_HALF=4.5;
// How long the folded half of a tab is and how deep, both compared with its edge, and how far the crossing is moved along
// the edge: the best ones first. Between two edges that meet at a narrow angle there is more room a little way out from the middle.
const HOOKS=[.36,.33,.3,.27,.24,.21].flatMap(h=>[.188,.165,.14,.115,.09].flatMap(d=>[0,.05,-.05,.1,-.1,.15,-.15].map(aside=>({h,d,aside,worth:h*d*(1-1.5*Math.abs(aside))}))))
 .filter(({h,d,aside})=>h>d&&h+Math.abs(aside)<.46).sort((a,b)=>b.worth-a.worth);
// The two ends of an edge as its own face sees them: left, right.
const sides=({p,q,nx,ny})=>(q[0]-p[0])*-ny+(q[1]-p[1])*nx>0?[p,q]:[q,p];
// left: the loose end is the left one, as its own face sees it.
function hook(e,{h,d,aside},S,{left,arm:loose}){
 const [rx,ry]=[-e.ny,e.nx],[x0,y0]=mean([e.p,e.q]),L=e.len,arm=Math.min(h,loose(L*S)/S/L),turn=left?-1:1;
 const at=(x,y)=>[x0+L*((aside+x*turn)*rx+y*e.nx),y0+L*((aside+x*turn)*ry+y*e.ny)],ends=sides(e);
 return {depth:d*L,arm:arm*L,half:h*L,poly:[at(-h,0),at(d-h,d),at(Math.max(arm-d,0),d),at(arm,0)],middle:at(0,0),ends:left?ends.reverse():ends}
}
// The tangent of half the angle that a face has at the left and at the right end of an edge.
function halfAngles(e){
 const {flat}=e.face,n=flat.length;
 return sides(e).map(v=>{
  const i=flat.indexOf(v),[a,b]=[flat[(i+1)%n],flat[(i+n-1)%n]].map(w=>unit([w[0]-v[0],w[1]-v[1]]));return Math.tan(Math.acos(a[0]*b[0]+a[1]*b[1])/2)})
}
function addHooks(pair,occupied,w,S,joint){
 const near=pair.map(e=>{
  // Only what stands around the edge can be in the way.
  const reach=e.len/2+w,[x,y]=mean([e.p,e.q]);
  return occupied[e.leaf].filter(p=>p.some(v=>v[0]>x-reach)&&p.some(v=>v[0]<x+reach)&&p.some(v=>v[1]>y-reach)&&p.some(v=>v[1]<y+reach))
 });
 // Behind a face, the tabs that come in over its edges have to stay clear of each other too.
 const [a,b]=pair.map(halfAngles),L=pair[0].len,right=Math.min(a[1],b[0]),left=Math.min(a[0],b[1]);
 for(const {h,d,aside} of HOOKS){
  const depth=Math.min(d,(joint.last?Math.min(w,LID.deep/S):w)/L);
  if(depth*L*S<LEAST_DEPTH||h*L*S<LEAST_HALF||depth>right*(.5-h-aside+depth)||depth>left*(.5-h+aside+depth))continue;
  const tabs=pair.map((e,i)=>hook(e,{h,d:depth,aside:i?-aside:aside},S,joint));
  if(tabs.some((t,i)=>near[i].some(p=>conflict(p,t.poly)))||pair[0].leaf===pair[1].leaf&&conflict(tabs[0].poly,tabs[1].poly))continue;
  for(const [i,e] of pair.entries()){e.tab=tabs[i];occupied[e.leaf].push(tabs[i].poly)}
  return true
 }
 return false
}
// The last face hooks in at the edge across from its hinge, where the two tabs are pushed past each other. Without that,
// only friction would keep it shut. Its other tabs have no snip and nothing on the other side to hook into. They hold by
// going in deep and by being wide: `h` is half the length, `d` the depth, `k` how much the ends slant.
const DEEPEST=14;
const TUCKS=[.47,.43,.39,.35,.3,.25,.21].flatMap(h=>[.3,.27,.24,.21,.188,.165,.14,.115,.09,.075,.06,.05].flatMap(d=>[.3,.6,1].flatMap(k=>[0,.05,-.05,.1,-.1].map(aside=>({h,d,k,aside,worth:d*(2*h-k*d)})))))
 .filter(({h,d,k,aside})=>h-k*d>.08&&h+Math.abs(aside)<.48).sort((a,b)=>b.worth-a.worth);
function tuck(e,other,occupied,fits,S){
 const L=e.len,own=e.tab.poly,reach=.8*L,[x0,y0]=mean([e.p,e.q]),[left,right]=halfAngles(other).reverse(),rest=occupied[e.leaf].filter(p=>p!==own);
 const near=rest.filter(p=>p.some(v=>v[0]>x0-reach)&&p.some(v=>v[0]<x0+reach)&&p.some(v=>v[1]>y0-reach)&&p.some(v=>v[1]<y0+reach));
 const at=(x,y)=>[x0+L*(-x*e.ny+y*e.nx),y0+L*(x*e.nx+y*e.ny)],all=box(rest);
 const lines=[all.x-all.w/2,all.x+all.w/2,all.y-all.h/2,all.y+all.h/2],corners=[[lines[0],lines[2]],[lines[1],lines[3]]];
 let poly=own,depth=e.tab.depth;
 // Where there is no room to go deeper, it can still get wider.
 for(const {h,d,k,aside} of [...TUCKS,...TUCKS.filter(t=>t.d===.3).map(t=>({...t,d:depth/L}))]){
  if(d*L*S>DEEPEST||d*L<depth||d>right*(.5-h-aside+k*d)||d>left*(.5-h+aside+k*d))continue;
  const P=[at(aside-h,0),at(aside-h+k*d,d),at(aside+h-k*d,d),at(aside+h,0)];
  if(near.some(p=>conflict(p,P))||!fits(box([corners,P])))continue;
  poly=P;depth=d*L;break
 }
 occupied[e.leaf]=[...rest,poly];e.tab={poly,depth,ends:poly===own?e.tab.ends:sides(e)}
}
const score=e=>({ramp:5,band:2,lid:-2,tri:-1}[e.face.kind]||0)+(e.dx===0&&e.nx>0?.25:0);
const pref=e=>score(e)+.03*e.ny;
function arrange(seams){
 seams.sort(([a,b],[p,q])=>+(a.leaf!==b.leaf)-+(p.leaf!==q.leaf));
 for(const pair of seams)pair.sort((a,b)=>pref(b)-pref(a))
}
// Gives each edge its tab. Returns what stands on each sheet, or nothing if one of the edges has no room for tabs that hook in.
function addTabs(faces,seams,n,w,S,joints){
 const occupied=Array.from({length:n},(_,j)=>faces.filter(f=>f.leaf===j).map(f=>f.flat));
 let id=0;
 arrange(seams);
 for(const pair of seams){
  id++;
  for(const [i,e] of pair.entries()){
    e.id=id;e.tab=null;e.along=unit(vec(e.b,e.a,-1));
    const dest=vec(pair[1-i].face.center,mean([e.a,e.b]),-1);
    e.inward=unit(vec(dest,e.along,-dot(dest,e.along)));
  }
  const joint=joints.get(pair);
  if(!addHooks(pair,occupied,w,S,joint))return null;
  // The edge that a tab is only pushed in at has no tab of its own.
  if(joint.tuck)for(const e of pair)if(e!==joint.tuck){occupied[e.leaf]=occupied[e.leaf].filter(p=>p!==e.tab.poly);e.tab=null}
 }
 return occupied
}
export function patternFaces(shape,n,pattern){
 return pattern?(shape==="soccer"?soccerVariant(n,pattern):shape==="geo"?geoVariant(n,pattern):otherPanels(shape,n,pattern)):shape==="soccer"?soccer(n):shape==='geo'?geodesic(n):shape==='dodeca'?flowers(n):shape==='ico'?triangles(n):rings(shape,n);
}
// In millimetres: how deep the tabs may be.
const DEPTH=6;
// Returns nothing if the paper is too small for the tabs of this net.
export function planPaper(shape,n,fmt,pattern=0){
 if(shape==="cube"&&n===6)pattern=0;
 const F=patternFaces(shape,n,pattern);
 const {joined,seams}=makeEdges(F),[W,H]=dims(fmt),tiny=W<160,mini=W<210;
 const limitX=W-(tiny?16:mini?19:29),limitY=H-(tiny?28:mini?34:48);
 let S,boxes,laid;
 const avail=bs=>Math.min(...bs.map(b=>Math.min(limitX/Math.max(b.w,b.h),limitY/Math.min(b.w,b.h))));
 // Solve for the printed scale and tab depth jointly, in millimetres.
 const base=Array.from({length:n},(_,k)=>box(F.filter(f=>f.leaf===k).map(f=>f.flat)));
 let upper=avail(base);
 // How each edge is joined depends on the order, and that has to be known before there are any tabs.
 const net={faces:F,joined,seams,shape,count:n,pattern};
 arrange(seams);
 const {edges:lid,faces:lidFaces=null}=planLid(net,upper),joints=planJoints({...net,lid,lidFaces});
 S=upper;
 for(let it=0;it<5;it++){
   laid=addTabs(F,seams,n,Math.min(.188,DEPTH/S),S,joints);
   // A little smaller, the tabs can still find their places.
   if(!laid){S=upper=Math.floor(S*9.7)/10;continue}
   boxes=laid.map(box);
   const fits=Math.floor(Math.min(upper,avail(boxes))*10+1e-6)/10;
   const goal=(shape==='paper'&&fmt==='a4'&&n===1)?Math.min(32,fits):fits;
   if(Math.abs(S-goal)<.00001)break;
   if(it===4){S=Math.min(S,goal);break}
   S=goal
 }
 if(!laid)return null;
 for(const pair of seams){const {tuck:e}=joints.get(pair);if(e)tuck(e,pair.find(o=>o!==e),laid,b=>avail([b])>=S,S)}
 boxes=laid.map(box);
 const pt=(p,leaf)=>{
  const b=boxes[leaf],x=(p[0]-b.x)*S,y=(p[1]-b.y)*S,turn=b.h>b.w;
  return [W/2+(turn?-y:x),H/2+(turn?x:y)];
 };
 const pts=F.flatMap(f=>f.space),height=S*(Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1])));
 const mapped=new Map(),P=(p,l)=>{if(!mapped.has(p))mapped.set(p,pt(p,l));return mapped.get(p)};
 for(let f of F){
   f.flat=f.flat.map(p=>P(p,f.leaf));f.space=f.space.map(p=>p.map(x=>x*S));
   const [a,b]=f.space,[p,q]=f.flat;
   f.u=unit(vec(b,a,-1));
   const centerVector=vec(mean(f.space),mean([a,b]),-1);
   f.v=unit(vec(centerVector,f.u,-dot(centerVector,f.u)));
   const [mx,my]=mean(f.flat),length=Math.hypot(q[0]-p[0],q[1]-p[1]),dx=(q[0]-p[0])/length,dy=(q[1]-p[1])/length,sgn=dy*(mx-p[0])-dx*(my-p[1])>0?1:-1;
   f.t=[dx,dy,dy*sgn,-dx*sgn];
   const uv=f.space.map(x=>[dot(vec(x,a,-1),f.u),dot(vec(x,a,-1),f.v)]);
   const B=box([uv]);f.x0=B.x-B.w/2;f.y0=B.y-B.h/2;f.w=B.w;f.h=B.h
 }
 for(const e of [...joined,...seams.flat()]){
   const {leaf}=e,rotate=boxes[leaf].h>boxes[leaf].w;
   e.p=P(e.p,leaf);e.q=P(e.q,leaf);
   if(rotate){[e.dx,e.dy]=[-e.dy,e.dx];[e.nx,e.ny]=[-e.ny,e.nx]}
   e.len*=S;e.a=e.a.map(x=>x*S);e.b=e.b.map(x=>x*S);
   if(e.tab){e.tab.poly=e.tab.poly.map(p=>P(p,leaf));e.tab.ends=e.tab.ends.map(p=>P(p,leaf));e.tab.depth*=S}
   if(e.tab?.arm){
    // The snip runs from the loose end of the tab to a little past the crossing.
    e.tab.arm*=S;e.tab.half*=S;
    const a=P(e.tab.middle,leaf),b=e.tab.poly[3],k=1+SNIP/e.tab.arm;
    e.tab.snip=[b,[b[0]+(a[0]-b[0])*k,b[1]+(a[1]-b[1])*k]]
   }
 }
 const depths=seams.flat().filter(e=>e.tab).map(e=>e.tab.depth);return {pattern,lid,lidFaces,minDepth:Math.min(...depths),faces:F,joined,seams,edges:seams.flat(),S,height,count:n,radius:Math.max(...pts.map(p=>Math.hypot(...p)))*S,W,H,shape}
}
// The same oriented icosahedron is used by both geodesic and truncated shells.
// Build the surface in 3D first; every printed polygon is then unfolded isometrically.
function shell3D(truncated){
 const input=triangles(1).map(t=>t.space);
 const pts=new Map(),faces=[];
 const clip=(a,b)=>vec(a,b,.5).map(t=>2*t);
 const difference=(a,b)=>vec(a,b,-1);
 let scale=1;
 if(!truncated){
  const [a,b]=input[0],u=unit(mean([a,b]));
  scale=1/Math.hypot(...difference(unit(a),u));
 }
 for(const [a,b,c] of input){
  if(truncated){
   const hex=[];
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const l=clip(u,v),r=clip(v,u);
    hex.push(l,r);
    for(const [p,q] of [[u,l],[v,r]]){
      if(!pts.has(tag(p)))pts.set(tag(p),new Map());
      pts.get(tag(p)).set(tag(q),q)
    }
   }
   faces.push(hex)
  }else{
   const [p,q,r,x,y,z]=[a,b,c,mean([a,b]),mean([b,c]),mean([c,a])].map(o=>unit(o).map(t=>t*scale));
   faces.push([x,y,z],[p,x,z],[q,y,x],[r,z,y])
  }
 }
 if(truncated)for(const ring of pts.values()){
   const f=[...ring.values()],m=mean(f),u=unit(difference(f[0],m)),v=cross(unit(m),u);
   const angle=q=>Math.atan2(dot(v,q),dot(u,q));
   faces.push(f.sort((a,b)=>angle(a)-angle(b)))
 }
 return faces.map(p=>dot(cross(difference(p[1],p[0]),difference(p[2],p[0])),p[0])>0?p:p.reverse())
}
function shellFlat(space,i,a,b){
 const k=(i+1)%space.length,base=space[i];
 const u=unit(vec(space[k],base,-1)),normal=unit(cross(u,vec(space[(i+2)%space.length],base,-1)));
 const v=cross(normal,u),L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L;
 return space.map((p,j)=>{
  if(i===j)return a;if(k===j)return b;
  const d=vec(p,base,-1),x=dot(d,u),y=dot(d,v);
  return [a[0]+x*dx+y*dy,a[1]+x*dy-y*dx]
 })
}
// A panel is a tree of rigid faces. Each pair is [already unfolded parent, child].
// These cuts avoid completing the fan of hinges around any one vertex, so there
// is enough room between separated edges for tapered tabs.
function shellPanels(truncated,n,trees){
 const solids=shell3D(truncated),layout=trees.map(([angle,...pairs])=>{
   const first=pairs[0][0],root=solids[first],len=Math.hypot(...vec(root[1],root[0],-1));
   const placed=new Map([[first,shellFlat(root,0,[0,0],[len,0])]]);
   for(const [from,to] of pairs){
     const parent=solids[from],f=placed.get(from),child=solids[to];
     const j=child.findIndex((p,i)=>parent.some(v=>tag(v)===tag(p))&&parent.some(v=>tag(v)===tag(child[(i+1)%child.length])));
     const find=p=>f[parent.findIndex(v=>tag(v)===tag(p))];
     placed.set(to,shellFlat(child,j,find(child[j]),find(child[(j+1)%child.length])));
   }
   const c=cc((angle+(n===2?90:0))*DEG),s=ss((angle+(n===2?90:0))*DEG);
   const group=Array.from(placed,([i,points])=>({space:solids[i],flat:points.map(([x,y])=>[c*x-s*y,s*x+c*y])}));
   return {group,...box(group.map(f=>f.flat))}
 });
 const w=Math.max(...layout.map(t=>t.w))+.49,h=Math.max(...layout.map(t=>t.h))+.49;
 return layout.flatMap(({group,x,y},j)=>{
   const tx=(n<4?j%2*w:0)-x,ty=(n===1?Math.floor(j/2)*h:0)-y;
   return group.map(f=>({space:f.space,flat:f.flat.map(([a,b])=>[tx+a,ty+b]),leaf:Math.floor(j*n/4)}))
 })
}
function soccer(n){
 return shellPanels(true,n,[
  [162,[5,26],[26,8],[8,10],[10,29],[5,23],[23,13],[29,14]],
  [222,[18,31],[31,15],[15,11],[11,27],[18,22],[22,3],[27,6]],
  [282,[12,30],[30,17],[17,1],[1,21],[12,28],[28,9],[21,4]],
  [222,[7,24],[24,2],[2,0],[0,20],[7,25],[25,19],[20,16]]
 ])
}
function geodesic(n){
 return shellPanels(false,n,[
  [93,[1,5],[5,4],[5,70],[4,6],[4,7],[70,66],[6,2],[7,71],[2,10],[71,55],[10,8],[8,11],[8,9],[11,19],[9,13],[19,16],[19,25],[16,18],[25,24]],
  [30,[12,14],[14,29],[29,28],[28,31],[28,30],[31,47],[30,27],[27,35],[35,32],[32,34],[32,33],[33,37],[33,26],[37,22],[22,20],[20,23],[20,21],[23,39],[21,17]],
  [60,[0,3],[3,75],[75,72],[75,78],[72,74],[72,73],[78,76],[76,79],[79,63],[79,15],[63,60],[60,61],[61,57],[61,46],[57,56],[57,51],[46,44],[56,58],[51,48],[44,45]],
  [171,[36,38],[38,53],[53,49],[53,52],[49,42],[52,54],[42,40],[54,69],[54,50],[40,43],[40,41],[69,65],[69,68],[65,64],[64,67],[67,59],[59,62],[62,77]]
 ])
}
// Each panel is a tree of hinges. Face IDs refer to the original, oriented solid.
// The print and animation use the same resulting face array.
function otherPanels(shape,n,v){
 const A=shape==='dodeca'?flowers(1):shape==='ico'?triangles(1):rings(shape,1);
 const pages=Array.from({length:n},()=>[]);
 let part=0;
 for(const f of A){
  const p=f.space;
  if(dot(cross(vec(p[1],p[0],-1),vec(p[2],p[0],-1)),p[0])<0)p.reverse()
 }
 // An array is a path. Multiple paths in a panel branch from a shared face.
 function piece(leaf,...paths){
  const root=A[paths[0][0]],r=root.space;
  root.flat=shellFlat(r,0,[0,0],[Math.hypot(...vec(r[1],r[0],-1)),0]);
  const laid=[root];
  for(const path of paths)for(let i=1;i<path.length;i++){
   const parent=A[path[i-1]],child=A[path[i]],p=child.space;
   const at=u=>parent.space.findIndex(v=>tag(u)===tag(v));
   const a=p.findIndex((x,j)=>at(x)>=0&&at(p[(j+1)%p.length])>=0),b=(a+1)%p.length;
   if(a<0||!laid.includes(parent)||laid.includes(child))throw Error('Invalid fold tree');
   child.flat=shellFlat(p,a,parent.flat[at(p[a])],parent.flat[at(p[b])]);laid.push(child)
  }
  ++part;
  for(const f of laid){f.leaf=leaf;f.panel=part}
  pages[leaf].push(laid)
 }
 if(shape==='cube'){
  if(n===6)return rings(shape,6);
  if(v===1){
   if(n===1)piece(0,[0,1,4,5],[0,2],[4,3]);
   else{piece(0,[0,1,4],[0,2]);piece(1,[5,3])}
  }else{
   piece(0,[0,1,2]);piece(n-1,[4,5,3])
  }
 }else if(shape==='dodeca'){
  for(let side=0;side<2;side++){
   const t=side*6,k=side%n;
   const petal=i=>1+(i-1+5)%5+t;
   if(n===6){
    const b=1+v;
    piece(3*side,[t,petal(b)]);piece(3*side+1,[petal(b+1),petal(b+2)]);piece(3*side+2,[petal(b+3),petal(b+4)])
   }else if(v===1)piece(k,[t,t+1,t+2],[t,t+3,t+4],[t,t+5]);
   else piece(k,[t+2,t+1,t,t+4,t+3],[t+4,t+5])
  }
 }else if(shape==='ico'){
  // A hemisphere may keep its ten triangles in a star, or leave the
  // equatorial row attached as a completely separate belt.
  if(v===1){
   for(const s of [0,1]){
    const cap=[1,5,9,13,17].map(j=>j+s*2),leaf=i=>[i,i-1];
    if(n===5){
     for(let t=0;t<2;t++){
      const pair=cap.slice(2*t,2*t+2);
      piece(2*s+t,pair,...pair.map(leaf))
     }
     piece(4,leaf(cap[4]))
    }else piece(s%n,cap,...cap.map(leaf))
   }
  }else{
   piece(0,[1,5,9,13,17]);piece(n-1,[3,7,11,15,19]);
   const belt=[0,2,4,6,8,10,12,14,16,18];
   if(n===5){piece(1,belt.slice(0,4));piece(2,belt.slice(4,7));piece(3,belt.slice(7))}
   else for(let i=0;i<2;i++)piece(i%n,belt.slice(i*5,i*5+5))
  }
 }else{
  const belt=[0,3,6,9,14,17,20,23];
  if(v===1){
   piece(0,[11,4,1],[11,10,7],[11,18,15],[11,24,21]);
   piece(n===1?0:n===2?1:3,[13,5,2],[13,12,8],[13,19,16],[13,25,22]);
   for(let i=0;i<2;i++)piece(n===4?i+1:i%n,belt.slice(i*4,i*4+4))
  }else{
   const top=[1,4,7,10,15,18,21,24],base=[2,5,8,12,16,19,22,25];
   for(let i=0;i<8;i++){
    const path=[top[i],belt[i],base[i]];
    if(i===3)path.unshift(11);if(i===7)path.push(13);
    piece(Math.floor(i*n/8),path)
   }
  }
 }
 for(const pieces of pages)arrangePanels(pieces);
 return A
}
// Find the tightest rectangular orientation, then fit the separated pieces
// in shelves. Leave at least two tab depths of air between adjacent pieces.
function arrangePanels(pieces){
 const rotate=([x,y],c,s)=>[c*x-s*y,s*x+c*y];
 const boxes=pieces.map(set=>{
  let best;
  const angles=[0];
  for(const f of set)for(let i=0;i<f.flat.length;i++){
   const p=f.flat[i],q=f.flat[(i+1)%f.flat.length];
   angles.push(Math.atan2(q[1]-p[1],p[0]-q[0]))
  }
  for(const theta of angles){
   const c=cc(theta),s=ss(theta),B=box(set.map(f=>f.flat.map(p=>rotate(p,c,s))));
   const score=B.w*B.h+.08*(B.w+B.h);
   if(!best||score<best.score-1e-6)best={...B,c,s,score}
  }
  return best
 });
 const n=boxes.length,gap=.54;
 let best;
 for(let cols=1;cols<=n;cols++)for(let mask=0;mask<(n>5?2:1<<n);mask++){
  const rows=[];
  for(let i=0;i<n;i++){
   const b=boxes[i],turn=n>5?mask:mask>>i&1;
   const w=turn?b.h:b.w,h=turn?b.w:b.h;
   if(i%cols===0)rows.push({w:0,h:0,list:[]});
   const r=rows.at(-1);r.list.push({i,x:r.w+w/2,turn});
   r.h=Math.max(r.h,h);r.w+=w+gap
  }
  const w=Math.max(...rows.map(r=>r.w))-gap,h=rows.reduce((k,r)=>k+r.h+gap,0)-gap;
  const score=Math.max(Math.max(w,h)/1.58,Math.min(w,h));
  if(!best||score<best.score-1e-6)best={score,rows}
 }
 let y=0;
 for(const r of best.rows){
  for(const {i,x,turn} of r.list){
   const b=boxes[i];
   for(const f of pieces[i])f.flat=f.flat.map(p=>{
    const u=rotate(p,b.c,b.s),X=u[0]-b.x,Y=u[1]-b.y;
    return [x-r.w/2+(turn?-Y:X),y+r.h/2+(turn?X:Y)]
   })
  }
  y+=r.h+gap
 }
}
// Four panels with eight faces each. Parts 1–2 and 3–4 each form an open bowl.
// Hinges are disjoint at 3D vertices, keeping tabs out of acute slits.
function soccerVariant(n,pattern){
 const trees=pattern===1?[
  [72,[0,18],[0,2],[18,19],[2,24],[19,25],[24,6],[6,27]],
  [72,[11,7],[11,15],[7,3],[15,31],[3,22],[31,16],[16,20]],
  [12,[1,5],[1,17],[5,9],[17,30],[9,28],[30,14],[14,29]],
  [12,[10,12],[10,8],[12,13],[8,26],[13,23],[26,4],[4,21]]
 ]:[
  [60,[0,18],[18,19],[18,16],[19,3],[16,14],[14,29],[29,11]],
  [109,[2,24],[2,21],[2,22],[24,7],[7,25],[25,15],[15,31]],
  [0,[1,5],[5,9],[5,4],[9,13],[4,6],[6,27],[27,10]],
  [169,[17,30],[17,20],[17,23],[30,12],[12,28],[28,8],[8,26]]
 ];
 const faces=shellPanels(true,n,trees);
 faces.forEach((f,i)=>{f.part=1+Math.floor(i/8);f.group=1+Math.floor(i/16)});
 return faces
}
// Two 80-face layouts. Congruent quarters are related by half-turns of the solid.
// Both close along two 12-edge paths and one 20-edge rim; the second tree
// is an unbranched path, which keeps the entire fold sequence on one strip.
function geoVariant(n,pattern){
 const trees=pattern===1?[
  [131,[0,2],[0,3],[3,9],[3,75],[9,13],[75,72],[13,12],[12,14],[12,15],[14,11],[14,29],[29,25],[25,24],[24,27],[24,26],[27,35],[27,30],[35,32],[30,45]],
  [251,[40,41],[40,42],[42,34],[42,49],[34,38],[49,48],[38,36],[36,37],[36,39],[37,33],[37,22],[22,18],[18,16],[16,17],[16,19],[17,10],[17,21],[10,8],[21,6]],
  [131,[44,46],[44,47],[47,63],[47,31],[63,79],[31,28],[79,76],[76,77],[76,78],[77,62],[77,73],[73,67],[67,64],[64,66],[64,65],[66,70],[66,74],[70,68],[74,1]],
  [251,[4,5],[4,7],[7,71],[7,23],[71,55],[23,20],[55,52],[52,54],[52,53],[54,69],[54,50],[50,58],[58,56],[56,57],[56,59],[57,61],[57,51],[61,60],[51,43]]
 ]:[
  [204,[0,2],[0,3],[2,6],[3,75],[75,78],[78,76],[76,79],[79,63],[63,60],[60,61],[61,57],[57,51],[51,48],[48,50],[50,54],[54,69],[69,65],[65,64],[64,67]],
  [324,[40,41],[40,42],[41,45],[42,49],[49,53],[53,52],[52,55],[55,71],[71,68],[68,70],[70,66],[66,74],[74,72],[72,73],[73,77],[77,62],[62,59],[59,56],[56,58]],
  [204,[44,46],[44,47],[46,43],[47,31],[31,15],[15,12],[12,13],[13,9],[9,8],[8,10],[10,17],[17,21],[21,20],[20,22],[22,37],[37,33],[33,26],[26,24],[24,25]],
  [324,[4,5],[4,7],[5,1],[7,23],[23,39],[39,36],[36,38],[38,34],[34,32],[32,35],[35,27],[27,30],[30,28],[28,29],[29,14],[14,11],[11,19],[19,16],[16,18]]
 ];
 // For two sheets, each holds a pair of portrait-oriented pieces.
 if(n===2)for(const tree of trees)tree[0]-=pattern===1?7:123;
 const faces=shellPanels(false,n,trees);
 faces.forEach((f,i)=>{f.part=1+Math.floor(i/20);f.group=1+Math.floor(i/40)});
 return faces
}
// The three nets of a solid are called A, B and C.
export const cutLetter=i=>'ABC'[i]||'A';
