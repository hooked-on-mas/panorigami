import {unit} from './solids.js';
import {DEG, PI, TAU, cc, clamp, dot, ss, vec} from './util.js';

// Lexicographic keys. No number of avoided folds may purchase another
// physical cut, a deeper cut or a smaller safety margin within the allowed rotation.
export function emptyRisk(angle){
 return {angle,cut:0,hit:0,core:0,depth:0,near:0,fold:0,foldDepth:0,travel:0}
}
export function cutKey(r){return [r.cut,r.hit,r.core,r.depth,r.near]}
export function placementKey(r){
 // Close to where the front already is: any step away from it needs fewer cuts, or a wider margin nearby.
 if(r.close)return [r.cut,r.hit,r.travel>20?1:0,r.near,r.travel,r.fold,r.foldDepth];
 // Keep the front in the nearest suitable sector if the cuts are equivalent.
 const band=r.travel<=150?0:r.travel<=450?1:r.travel<=900?2:3;
 return [...cutKey(r),band,r.fold,r.foldDepth,r.travel]
}
// Edges project to great-circle arcs. Tilt is applied in the same order as
// sampler(); a change in viewing longitude then just translates the curves.
// Clip each arc to the selected latitudes once, before considering any yaw.
export const {seamSearch,seamLines}=(()=>{
 const cache=new Map(),eps=1e-11;
 let previousPitch,previousRoll;
 const near=(x,ref)=>x+Math.round(ref-x);
 const degrees=a=>a>=-180&&a<=180?a:a-360*Math.floor((a+180)/360);
 function geometry(plan,pitch,roll){
  if(previousPitch!==pitch||previousRoll!==roll){
   cache.clear();previousPitch=pitch;previousRoll=roll
  }
  const key=plan.gores?'g'+plan.gores:plan.shape&&[plan.shape,plan.count,plan.pattern||0].join('/');
  if(key&&cache.has(key))return cache.get(key);
  const cp=cc(pitch*DEG),sp=ss(pitch*DEG),cr=cc(roll*DEG),sr=ss(roll*DEG);
  const rotate=([x,y,z])=>{
   const yr=sr*x+cr*y;
   return unit([cr*x-sr*y,cp*yr+sp*z,cp*z-sp*yr])
  };
  const edges=[];
  // Split at latitude extrema. Longitude and latitude are now both monotonic.
  // A meridian reaching a pole terminates there at its limiting longitude.
  function arc(parts,a,b){
   const cos=clamp(dot(a,b),-1,1),d=Math.acos(cos);
   if(d<eps)return;
   const u=unit(vec(b,a,-cos)),radius=Math.hypot(a[1],u[1]);
   const phase=Math.atan2(u[1],a[1]),mid=phase<0?phase+PI:phase;
   const breaks=mid>eps&&mid<d-eps?[0,mid,d]:[0,d];
   for(let j=1;j<breaks.length;j++){
    const t0=breaks[j-1],t1=breaks[j],t=(t0+t1)*.5;
    const center=phase+TAU*Math.round((t-phase)/TAU);
    const part={a,u,radius,center,sign:t>=center?1:-1,t0,t1};
    part.p=uv(part,t0);part.q=uv(part,t1);
    part.q[0]=near(part.q[0],part.p[0]);
    parts.push(part)
   }
  }
  if(plan.gores){
   const north=rotate([0,1,0]),south=rotate([0,-1,0]);
   for(let i=0;i<plan.gores;i++){
    const lon=(i+.5)*TAU/plan.gores,equator=rotate([ss(lon),0,cc(lon)]),parts=[];
    arc(parts,north,equator);arc(parts,equator,south);
    edges.push({kind:'cut',parts})
   }
  }else{
   function add(e,kind){
    const parts=[];
    arc(parts,rotate(e.a),rotate(e.b));edges.push({kind,parts})
   }
   for(const [e] of plan.seams)add(e,'cut');
   for(const e of plan.joined)add(e,'fold')
  }
  const out={edges};
  if(key)cache.set(key,out);
  return out
 }
 function uv({a,u,t0},t){
  const c=cc(t),s=ss(t),y=a[1]*c+u[1]*s;
  let x=a[0]*c+u[0]*s,z=a[2]*c+u[2]*s;
  const horizontal=Math.hypot(x,z);
  if(horizontal<eps){
   const dir=t===t0?1:-1;
   x=dir*(u[0]*c-a[0]*s);z=dir*(u[2]*c-a[2]*s)
  }
  return [.5+Math.atan2(x,z)/TAU,.5-Math.atan2(y,horizontal)/PI]
 }
 // Return the true longitude at the point where this arc meets a latitude.
 function longitude(p,v){
  if(Math.abs(v-p.p[1])<eps)return p.p[0];
  if(Math.abs(v-p.q[1])<eps)return p.q[0];
  const alpha=Math.acos(clamp(cc(v*PI)/p.radius,-1,1));
  const t=clamp(p.center+p.sign*alpha,p.t0,p.t1);
  return near(uv(p,t)[0],(p.p[0]+p.q[0])*.5)
 }
 // For each zone, clipping in latitude leaves a longitude interval. Its
 // overlap with the box is a periodic interval in yaw. Keep the exact box
 // separate from the guard band so no close miss is reported as a cut.
 const guard=0,actual=1,core=6,levels=7;
 const scales=[1,1,.84,.68,.52,.36,.20];
 function windows(edge,areas,full=false){
  const ranges=[];
  for(let i=0;i<areas.length;i++){
   const r=areas[i];if(!(r.w>0&&r.h>0))continue;
   const cx=r.x+r.w*.5;
   const isCut=edge.kind==='cut';
   const end=!full?actual:isCut?core:3;
   for(const part of edge.parts){
    const a=part.p[1],b=part.q[1],lo=Math.min(a,b),hi=Math.max(a,b);
    for(let level=full&&isCut?guard:actual;level<=end;level++){
     const factor=isCut?scales[level]:level===actual?1:level===2?.6:.25;
     const dy=level===guard?-Math.min(r.h*.06,1/180):(1-factor)*r.h*.5;
     const w=level===guard?r.w+2*Math.min(r.w*.06,1/360):r.w*factor;
     const y0=Math.max(lo,r.y+dy),y1=Math.min(hi,r.y+r.h-dy);
     if(y0>y1+eps)break;
     const u0=lo===hi||y0<=lo+eps?(a<=b?part.p[0]:part.q[0]):longitude(part,y0);
     const u1=lo===hi||y1>=hi-eps?(a<=b?part.q[0]:part.p[0]):longitude(part,y1);
     ranges.push({i,level,center:cx-(u0+u1)*.5,half:(Math.abs(u1-u0)+w)*.5+eps})
    }
   }
  }
  return ranges
 }
 function intersects(r,yaw){
  const d=yaw-r.center;
  return Math.abs(d-Math.round(d))<=r.half
 }
 // Sweep every change on the 0.1-degree grid. The counts are constant
 // between adjacent events, so only the nearest yaw in each interval can
 // win. A shared edge is counted once even at a pole or in overlapping boxes.
 function search(plan,areas,base,limit,pitch=0,roll=0,close=false){
  if(!areas.length)return emptyRisk(degrees(base));
  const geo=geometry(plan,pitch,roll);
  const signature=JSON.stringify([areas,base,limit,close]);
  if(geo.signature===signature)return {...geo.best};
  const ticks=3600,steps=Math.round(clamp(limit,0,180)*10);
  const first=-steps,last=Math.min(steps,1799),events=[];
  for(let k=0;k<geo.edges.length;k++){
   const edge=geo.edges[k],cut=edge.kind==='cut';
   for(const r of windows(edge,areas,true)){
    const slot=k*levels+r.level;
    function interval(lo,hi){
     const start=Math.max(first,Math.ceil(lo)),end=Math.min(last,Math.floor(hi));
     if(start>end)return;
     events.push({at:start,slot,cut,i:r.i,step:1});
     if(end<last)events.push({at:end+1,slot,cut,i:r.i,step:-1})
    }
    if(r.half>=.5){interval(first,last);continue}
    const shift=r.center-base/360,mid=(shift-Math.round(shift))*ticks;
    const lo=mid-r.half*ticks,hi=mid+r.half*ticks;
    interval(lo,hi);
    if(hi>=first+ticks)interval(lo-ticks,hi-ticks);
    if(lo<=last-ticks)interval(lo+ticks,hi+ticks)
   }
  }
  events.sort((a,b)=>a.at-b.at);
  const refs=new Int32Array(geo.edges.length*levels),boxes=new Int32Array(areas.length);
  const r={...emptyRisk(base),close};
  function update({slot,cut,i,step}){
   const level=slot%levels;
   if(cut&&level===actual){
    boxes[i]+=step;
    if(boxes[i]===(step===1?1:0))r.hit+=step
   }
   refs[slot]+=step;
   if(refs[slot]!== (step===1?1:0))return;
   if(cut){
    if(level===guard)r.near+=step;
    else if(level===actual)r.cut+=step;
    else if(level===core)r.core+=step;
    else r.depth+=step
   }else if(level===actual)r.fold+=step;
   else r.foldDepth+=step
  }
  let best=null,bestKey=null,index=0;
  for(let lo=first;lo<=last;){
   while(index<events.length&&events[index].at===lo)update(events[index++]);
   const hi=index<events.length?events[index].at-1:last;
   const delta=clamp(0,lo,hi);
   r.angle=Math.round(degrees((base*10+delta)/10)*10)/10;
   r.travel=Math.abs(delta);
   const key=placementKey(r);
   if(!bestKey||cmpScore(key,bestKey)<0){best={...r};bestKey=key}
   lo=hi+1
  }
  geo.signature=signature;geo.best=best;
  return {...best}
 }
 // Adaptive drawing uses the same arc data as the search, including where
 // the curve wraps around the photo's left/right boundary.
 function polylines(edge){
  const chains=[];
  for(const part of edge.parts){
   const last=chains.at(-1)?.at(-1),u=part.p[0];
   const separate=!last||Math.abs(near(u,last[0])-last[0])>1e-7;
   const shift=separate?0:Math.round(last[0]-u);
   if(separate)chains.push([part.p]);
   const points=chains.at(-1);
   function refine(t0,p,t1,q,depth){
    const t=(t0+t1)*.5,mid=uv(part,t),x=(p[0]+q[0])*.5;
    mid[0]=near(mid[0],x);
    if(depth<15&&(t1-t0>.09||Math.abs(mid[0]-x)>.00006||
       Math.abs(mid[1]-(p[1]+q[1])*.5)>.00012)){
     refine(t0,p,t,mid,depth+1);refine(t,mid,t1,q,depth+1)
    }else points.push(q)
   }
   refine(part.t0,points.at(-1),part.t1,[part.q[0]+shift,part.q[1]],0)
  }
  return chains
 }
 function lines(plan,areas,angle,pitch=0,roll=0){
  const result=[],yaw=angle/360;
  for(const edge of geometry(plan,pitch,roll).edges){
   const hit=windows(edge,areas).some(r=>intersects(r,yaw));
   if(!edge.paths)edge.paths=polylines(edge);
   for(const path of edge.paths){
    const shift=yaw-Math.floor(path[0][0]+yaw);
    result.push({kind:edge.kind,hit,points:path.map(([x,y])=>[x+shift,y])})
   }
  }
  return result
 }
 return {seamSearch:search,seamLines:lines}
})();
export function cmpScore(a,b){
 for(let i=0;i<a.length;i++){
  const d=a[i]-b[i];if(Math.abs(d)>1e-8)return d
 }
 return 0
}
