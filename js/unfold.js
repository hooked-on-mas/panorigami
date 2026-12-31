import {texture} from './draw.js';
import {cross, ek, mean, unit} from './solids.js';
import {app} from './state.js';
import {PI, TAU, cc, clamp, context, dot, ss, vec} from './util.js';
import {drawRing, drawSplitNumbers, projectBall} from './view3d.js';

// Both drawing functions return the scale they used, in canvas pixels per millimetre.
// Articulated paper model. Each uncut edge links two rigid panels in a hinge tree.
// Independent pieces move to the physical positions of their own printing sheets.
export const drawUnfold=(()=>{
 const cache=new WeakMap(),buffers=new WeakMap(),sub=(a,b)=>vec(a,b,-1),mv=(R,p)=>[dot(R[0],p),dot(R[1],p),dot(R[2],p)];
 const blend=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
 const transpose=A=>[0,1,2].map(i=>[A[0][i],A[1][i],A[2][i]]);
 const mul=(A,B)=>{const T=transpose(B);return A.map(r=>mv(T,r))};
 function ease(a,b,t){const x=clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)}
 function rotation([x,y,z],t){
  const c=Math.cos(t),s=Math.sin(t),d=1-c;
  return [[c+x*x*d,x*y*d-z*s,x*z*d+y*s],[x*y*d+z*s,c+y*y*d,y*z*d-x*s],[x*z*d-y*s,y*z*d+x*s,c+z*z*d]];
 }
 // Infer a stable rotation axis even when a panel has to turn over exactly 180 degrees.
 function turn(A,B,k){
  if(k<=0)return A;if(k>=1)return B;
  const M=mul(B,transpose(A)),theta=Math.acos(clamp((M[0][0]+M[1][1]+M[2][2]-1)*.5,-1,1));
  if(theta<1e-7)return B;
  let axis=[M[2][1]-M[1][2],M[0][2]-M[2][0],M[1][0]-M[0][1]];
  if(Math.hypot(...axis)<1e-6){
   const i=M[0][0]>M[1][1]?(M[0][0]>M[2][2]?0:2):(M[1][1]>M[2][2]?1:2);
   axis=M[i].slice();axis[i]+=1;
  }
  return mul(rotation(unit(axis),k*theta),A)
 }
 // Turns everything on the screen by hand, about `at`. On the closed shape this is the same as adding
 // the two angles to its yaw and pitch, so nothing jumps where the opening begins.
 function spinner([a,b],pitch,at){
  const tilt=p=>[[1,0,0],[0,cc(p),-ss(p)],[0,ss(p),cc(p)]];
  const M=mul(tilt(pitch+b),mul([[cc(a),0,-ss(a)],[0,1,0],[ss(a),0,cc(a)]],tilt(-pitch)));
  return {way:v=>mv(M,v),place:p=>vec(at,mv(M,sub(p,at)))}
 }
 const middle=(lo,hi,t)=>lo.map((v,i)=>.5*(v+hi[i])*ease(0,.15,t));
 const angle=(a,b,axis)=>Math.atan2(dot(axis,cross(a,b)),dot(a,b));
 function setup(net){
  const edges=new Map(),info=new Map(),groups=[];
  for(const f of net.faces){
   const u=unit(sub(f.space[1],f.space[0])),center=mean(f.space);
   let normal=unit(cross(u,sub(f.space[2],f.space[0])));
   if(dot(normal,center)<0)normal=normal.map(v=>-v);
   const v=cross(normal,u),p=f.flat[0],q=f.flat[1],L=Math.hypot(q[0]-p[0],q[1]-p[1]),a=(q[0]-p[0])/L,b=(q[1]-p[1])/L;
   const R=[u.map((x,i)=>a*x+b*v[i]),u.map((x,i)=>a*v[i]-b*x),normal];
   const node={f,R,center,flat:mean(f.flat),normal,links:[],tabs:[]};info.set(f,node);
   for(let j=0;j<f.space.length;j++){
    const k=(j+1)%f.space.length,key=ek(f.space[j],f.space[k]);
    if(!edges.has(key))edges.set(key,[]);
    edges.get(key).push({node,j,k})
   }
  }
  // The 3D edge pair determines attachment; coincident 2D endpoints on one page are hinges.
  for(const [a,b] of edges.values()){
   if(!b)continue;
   const f=a.node.f,g=b.node.f;
   if(f.leaf!==g.leaf||ek(f.flat[a.j],f.flat[a.k])!==ek(g.flat[b.j],g.flat[b.k]))continue;
   const anchor=f.space[a.j],axis=unit(sub(f.space[a.k],anchor));
   a.node.links.push({next:b.node,anchor,axis});b.node.links.push({next:a.node,anchor,axis});
  }
  for(const pair of net.seams)for(const edge of pair)if(edge.tab){
   const node=info.get(edge.face),other=info.get(pair.find(e=>e!==edge).face),f=node.f;
   const axis=unit(sub(edge.b,edge.a)),theta=angle(node.normal,other.normal,axis);
   const coords=edge.tab.poly.map(([x,y])=>vec(vec(f.space[0],node.R[0],x-f.flat[0][0]),node.R[1],f.flat[0][1]-y));
   node.tabs.push({anchor:edge.a,axis,theta,coords})
  }
  const done=new Set();
  for(const start of info.values())if(!done.has(start)){
   const part=[start];done.add(start);
   for(const p of part)for(const {next} of p.links)if(!done.has(next)){part.push(next);done.add(next)}
   const center=mean(part.map(p=>p.center)),flat=mean(part.map(p=>p.flat));
   const cost=p=>Math.hypot(flat[0]-p.flat[0],flat[1]-p.flat[1])-.12*net.S*p.links.length;
   const root=part.reduce((a,b)=>cost(a)<cost(b)?a:b),order=[root],seen=new Set(order);
   root.depth=0;
   for(const parent of order)for(const {next,anchor,axis} of parent.links)if(!seen.has(next)){
    seen.add(next);order.push(next);
    Object.assign(next,{parent,depth:parent.depth+1,anchor,axis,theta:angle(next.normal,parent.normal,axis)})
   }
   groups.push({order,root,center,flat,maxDepth:Math.max(1,...order.map(p=>p.depth)),leaf:root.f.leaf})
  }
  return groups
 }
 function layout(net,w,h){
  let best=Infinity,cols=1;
  const pad=.04*Math.max(net.W,net.H),dx=net.W+pad,dy=net.H+pad;
  for(let c=1;c<=net.count;c++){
   const error=Math.max((dx*c-pad)/w,(dy*Math.ceil(net.count/c)-pad)/h);
   if(error<best){best=error;cols=c}
  }
  const rows=Math.ceil(net.count/cols),points=Array.from({length:net.count},(_,i)=>{
    const row=Math.floor(i/cols),n=Math.min(cols,net.count-row*cols);
    return [(i%cols-(n-1)/2)*dx,((rows-1)/2-row)*dy,0];
  });
  return {points,fit:best}
 }
 function pose(groups,net,pack,time,yaw,pitch){
  const C=[[cc(yaw),0,-ss(yaw)],[-ss(yaw)*ss(pitch),cc(pitch),-cc(yaw)*ss(pitch)],[ss(yaw)*cc(pitch),ss(pitch),cc(yaw)*cc(pitch)]];
  const drift=ease(.005,.83,time),pieces=[],tabs=[];
  for(const group of groups){
   const {order,root,center,flat,leaf,maxDepth}=group;
   const target=vec(pack.points[leaf],[flat[0]-net.W/2,net.H/2-flat[1],0]);
   const begin=mv(C,center);
   let pivot=blend(begin,target,drift);
   if(groups.length>1)pivot=vec(pivot,begin,.5*ss(PI*drift));
   root.rot=turn(C,root.R,ease(.025,.90,time));root.pos=[0,0,0];
   for(let i=1;i<order.length;i++){
    const p=order[i],q=p.parent,delay=.16*(1-p.depth/maxDepth),k=ease(.035+delay,.80+delay,time);
    p.rot=mul(q.rot,rotation(p.axis,p.theta*k));
    p.pos=vec(q.pos,sub(mv(q.rot,p.anchor),mv(p.rot,p.anchor)))
   }
   // Recenter the entire island, never the individual faces: all hinge endpoints remain coincident.
   const shift=sub(pivot,mean(order.map(p=>vec(p.pos,mv(p.rot,p.center)))));
   for(const p of order){
    const f=p.f,pos=vec(shift,p.pos),map=x=>vec(mv(p.rot,x),pos);
    const corners=f.space.map(map),N=mv(p.rot,p.normal);
    pieces.push({corners,N,node:p,U:mv(p.rot,f.u),V:mv(p.rot,f.v)});
    // Tabs fold in before the panels close, and lean a little further in than
    // the panel that covers them, so that they never lie over the picture.
    if(time>.015)for(const tab of p.tabs){
     const k=1-ease(.79,.965,time),R=rotation(tab.axis,k*(tab.theta+.2*Math.sign(tab.theta)));
     const pts=tab.coords.map(x=>map(vec(tab.anchor,mv(R,sub(x,tab.anchor)))));
     tabs.push({corners:pts,N:mv(p.rot,mv(R,p.normal)),tab:true})
    }
   }
  }
  return [...pieces,...tabs]
 }
 // Filled convex panels with per-pixel depth; independent pieces may pass in front of one another.
 // Tabs come last. `behind` keeps them under a picture they are only just in front of,
 // because a neighboring piece can sink a little while the pieces come apart.
 // A patch with `blank` has no picture yet: bare paper.
 function raster(buf,patch,id,w,h,fade,behind=0){
  const {Z,ids,rgba,picture}=buf,{N,corners,tab,node}=patch;
  picture[id]=!tab&&N[2]>0?1:0;
  if(Math.abs(N[2])<1e-5)return;
  const n=corners.length,[x0,y0,z0]=corners[0],dx=-N[0]/N[2],dy=N[1]/N[2];
  const light=-N[0]*.30+N[1]*.62+N[2]*.55,shade=clamp(.24-.34*light,0,.46)*(1-fade);
  const img=tab||patch.blank||N[2]<0?null:node.img;
  const bg=tab?[179,211,197]:[248,244,231],level=tab?1-.5*shade:.97-.45*shade;
  const R=bg[0]*level,G=bg[1]*level,B=bg[2]*level;
  let ux,uy,vx,vy,ut,vt,pixels,tw,th;
  if(img){
   const {U,V}=patch,f=node.f;
   tw=img.width;th=img.height;pixels=img.data;
   if(patch.uv){
    const [a,b,c]=corners,det=(b[0]-x0)*(c[1]-y0)-(b[1]-y0)*(c[0]-x0);
    if(Math.abs(det)<1e-6)return;
    ut=a[3];vt=a[4];
    ux=((b[3]-ut)*(c[1]-y0)-(c[3]-ut)*(b[1]-y0))/det;
    uy=((b[0]-x0)*(c[3]-ut)-(c[0]-x0)*(b[3]-ut))/det;
    vx=((b[4]-vt)*(c[1]-y0)-(c[4]-vt)*(b[1]-y0))/det;
    vy=((b[0]-x0)*(c[4]-vt)-(c[0]-x0)*(b[4]-vt))/det;
   }else{
   const su=tw/f.w/patch.scale,sv=th/f.h/patch.scale;
   ux=(U[0]+dx*U[2])*su;uy=(-U[1]+dy*U[2])*su;
   vx=(V[0]+dx*V[2])*sv;vy=(-V[1]+dy*V[2])*sv;
   ut=-f.x0*tw/f.w;vt=-f.y0*th/f.h;
   }
  }
  const first=Math.max(0,Math.ceil(Math.min(...corners.map(v=>v[1]))-.5));
  const stop=Math.min(h,Math.ceil(Math.max(...corners.map(v=>v[1]))-.5));
  for(let j=first;j<stop;j++){
   const y=j+.5;
   let xl=w,xr=0;
   for(let a=0,b=n-1;a<n;b=a++){
    const p=corners[a],q=corners[b];
    if((p[1]>y)===(q[1]>y))continue;
    const x=p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]);
    if(x<xl)xl=x;if(x>xr)xr=x
   }
   const lo=Math.max(0,Math.ceil(xl-.5)),hi=Math.min(w,Math.ceil(xr-.5)),xd=lo+.5-x0,yd=y-y0;
   let z=z0+dx*xd+dy*yd,u=img?ut+ux*xd+uy*yd:0,v=img?vt+vx*xd+vy*yd:0;
   for(let i=lo,k=j*w+i;i<hi;i++,k++,z+=dx){
    if(tab&&picture[ids[k]]?z-behind>Z[k]:z>Z[k]){
      Z[k]=z;ids[k]=id;
      const at=k*4;
      if(img){
       const t=4*(Math.min(tw-1,Math.max(0,u|0))+tw*Math.min(th-1,Math.max(0,v|0)));
       rgba[at]=pixels[t]+(16-pixels[t])*shade;
       rgba[at+1]=pixels[t+1]+(27-pixels[t+1])*shade;
       rgba[at+2]=pixels[t+2]+(38-pixels[t+2])*shade
      }else{rgba[at]=R;rgba[at+1]=G;rgba[at+2]=B}
      rgba[at+3]=255
    }
    if(img){u+=ux;v+=vx}
   }
  }
 }
 function prepare(c){
  const g=context(c),w=c.width,h=c.height;
  let buf=buffers.get(c);
  if(!buf||w!==buf.w||h!==buf.h){
    const image=g.createImageData(w,h);
    buf={w,h,image,rgba:image.data,Z:new Float32Array(w*h),ids:new Uint16Array(w*h),picture:new Uint8Array(1024)};
    buffers.set(c,buf)
  }
  const {rgba,ids,Z}=buf;Z.fill(-Infinity);ids.fill(0);rgba.fill(0);
  return buf
 }
 function finish(c,buf,net,pack,scale,cx,cy,t,patches=[],spin=null,alone=false){
  const {ids,rgba,w,h}=buf,g=context(c);
  const stride=patches.length+1,hinges=new Uint8Array(stride*stride);
  const index=new Map(),closed=1-ease(0,.12,t);
  patches.forEach((p,i)=>{if(p.node)index.set(p.node.f,i+1)});
  for(const e of net.joined||[]){
   const a=index.get(e.face),b=index.get(e.mate);
   hinges[a*stride+b]=hinges[b*stride+a]=1
  }
  for(let k=w;k<ids.length;k++)if(ids[k]&&(ids[k-1]!==ids[k]||ids[k-w]!==ids[k])){
    const id=ids[k],left=ids[k-1],up=ids[k-w];
    const hinge=patches.length>0&&(id===left||hinges[id*stride+left])&&(id===up||hinges[id*stride+up]);
    // As it closes, a join becomes the light line of view3d.js, and the outline has none.
    for(let i=4*k;i<4*k+3;i++)rgba[i]=hinge?rgba[i]*.9+3:!left||!up?rgba[i]:rgba[i]*(.72-.22*closed)+10+116*closed
  }
  g.putImageData(buf.image,0,0);
  if(t>.76&&!alone){
   g.save();g.globalCompositeOperation='destination-over';g.globalAlpha=ease(.76,.985,t);
   for(const [x,y] of pack.points){
    if(spin){
     const q=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>spin.place([x+i*net.W/2,y+j*net.H/2,0]));
     g.beginPath();q.forEach(([u,v],i)=>g[i?'lineTo':'moveTo'](w/2+scale*(u-cx),h/2-scale*(v-cy)));g.closePath();
     g.fillStyle='#fffefa';g.fill();g.strokeStyle='#c5cfc9';g.stroke();continue
    }
    const a=w/2+scale*(x-cx-net.W/2),b=h/2-scale*(y-cy+net.H/2),rw=scale*net.W,rh=scale*net.H;
    g.fillStyle='#fffefa';g.fillRect(a,b,rw,rh);g.strokeStyle='#c5cfc9';g.strokeRect(a-.5,b-.5,rw+1,rh+1)
   }
   g.restore()
  }
 }
 // alone: without the sheet that the net is printed on.
 function drawUnfold(c,net,progress,yaw,pitch,sample,blank=false,turned=null,numbers=null,alone=false){
  const g=context(c),w=c.width,h=c.height,t=clamp(progress,0,1),pack=layout(net,w,h);
  let groups=cache.get(net);
  if(!groups){groups=setup(net);cache.set(net,groups)}
  const patches=pose(groups,net,pack,t,yaw,pitch),fade=ease(.55,.94,t);
  const revision=app.sourceRevision;
  const pts=patches.flatMap(p=>p.corners),X=pts.map(p=>p[0]),Y=pts.map(p=>p[1]),Z=pts.map(p=>p[2]);
  const xmin=Math.min(...X),xmax=Math.max(...X),ymin=Math.min(...Y),ymax=Math.max(...Y);
  const track=.5*ease(0,.38,t)*(1-ease(.64,.97,t)),cx=track*(xmin+xmax),cy=track*(ymin+ymax);
  let extent=Math.max((xmax-cx)/w,(cx-xmin)/w,(ymax-cy)/h,(cy-ymin)/h);
  const spin=turned&&spinner(turned,pitch*(1-ease(.025,.9,t)),middle([xmin,ymin,Math.min(...Z)],[xmax,ymax,Math.max(...Z)],t));
  if(spin)for(const p of patches){
   p.corners=p.corners.map(spin.place);p.N=spin.way(p.N);if(p.U){p.U=spin.way(p.U);p.V=spin.way(p.V)}
   for(const [x,y] of p.corners)extent=Math.max(extent,Math.abs(x-cx)/w,Math.abs(y-cy)/h)
  }
  const init=net.radius/Math.min(w,h),goal=pack.fit/2;
  const scale=.474/Math.max(extent,init+(goal-init)*ease(.04,.94,t));
  const buf=prepare(c);
  const px=Math.min(240,.36*Math.min(w,h))/net.radius;
  const behind=scale*net.radius*.35*(1-ease(.12,.34,t));
  for(let j=0;j<patches.length;j++){
   const part=patches[j],p=part.node;
   if(p&&part.N[2]>0&&(!p.img||p.rev!==revision||p.px<px||p.src!==app.smallSource)){
     const f=p.f,ready=f.tex&&f.rev===revision&&f.texSource===app.smallSource&&f.texAngle===app.offset&&f.q>=.85*px;
     const img=ready?f.tex:texture(f,sample,px);
     p.img=context(img).getImageData(0,0,img.width,img.height);p.rev=revision;p.px=px;p.src=app.smallSource
   }
   part.corners=part.corners.map(([x,y,z])=>[w/2+scale*(x-cx),h/2-scale*(y-cy),scale*z]);
   part.scale=scale;part.blank=blank;raster(buf,part,j+1,w,h,fade,behind)
  }
  finish(c,buf,net,pack,scale,cx,cy,t,patches,spin,alone);
  if(numbers)drawSplitNumbers(c,net,patches,buf.ids,scale,[ease(0,.1,t),ease(0,.05,t)],numbers.region);
  return scale
 }
 return Object.assign(drawUnfold,{ease,layout,prepare,raster,finish,spinner,middle})
})();
// Open the spherical gores at their common back seam. Both meridians
// and parallels relax into arcs of decreasing curvature, preserving arc length.
export const drawUnwrap=(()=>{
 let prepared;
 function panorama(g,sample,w,N){
   const width=N*Math.round(Math.min(1584,2.2*w)/N),height=width/2;
   if(prepared&&prepared.rev===app.sourceRevision&&prepared.src===app.smallSource&&prepared.width===width&&prepared.N===N)return prepared;
   const img=g.createImageData(width,height);
   for(let j=0,i=0;j<height;j++){
     const phi=PI*(.5-(j+.5)/height);
     for(let k=0;k<width;k++,i+=4)sample(img.data,i,TAU*((k+.5)/width-(N-1)/(2*N)),phi)
   }
   return prepared={img,N,width,height,src:app.smallSource,rev:app.sourceRevision}
 }
 function triangle(buffer,node,id,a,b,c,fade,blank){
   const u=b[0]-a[0],v=a[1]-b[1],w=b[2]-a[2],p=c[0]-a[0],q=a[1]-c[1],r=c[2]-a[2];
   const x=v*r-w*q,y=w*p-u*r,z=u*q-v*p;
   if(Math.abs(z)<.00001)return;
   const m=1/Math.sqrt(x*x+y*y+z*z),N=[x*m,y*m,z*m];
   drawUnfold.raster(buffer,{corners:[a,b,c],N,node,uv:true,blank},id,buffer.w,buffer.h,fade)
 }
 return function drawUnwrap(c,ball,progress,yaw,pitch,sample,blank=false,turned=null){
   const {ease,layout,prepare,finish,spinner,middle}=drawUnfold,g=context(c),w=c.width,h=c.height;
   const t=clamp(progress,0,1),N=ball.gores,node=panorama(g,sample,w,N);
   if(t===0){projectBall(c,yaw,pitch,sample,N);return}
   const net={W:ball.w||ball.W,H:ball.h||ball.H,count:ball.sheets.length};
   const pack=layout(net,w,h),R=ball.d/2,dx=TAU/N,cols=Math.ceil(72/N),rows=36,all=[];
   const yaw0=dx/2-yaw,look=Math.atan2(ss(yaw0),cc(yaw0))*(1-ease(0,.52,t)),tip=pitch*(1-ease(0,.52,t));
   const cl=cc(look),sl=ss(look),cp=cc(tip),sp=ss(tip);
   const bend=1-ease(.075,.74,t),curve=1-ease(.10,.77,t),move=ease(.43,.934,t);
   let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,zmin=Infinity,zmax=-Infinity;
   for(const [leaf,sheet] of ball.sheets.entries())for(const {idx,x,y,turn} of sheet.gores){
     const lon=(idx-(N-1)*.5)*dx,cLon=cc(lon*bend),sLon=ss(lon*bend);
     const X=bend<1e-6?R*lon:R*sLon/bend,Z=bend<1e-6?0:R*(bend+(cLon-1)/bend);
     const tx=pack.points[leaf][0]+x-net.W/2,ty=pack.points[leaf][1]+net.H/2-y;
     const roll=turn?-PI/2*ease(.49,.90,t):0,ca=cc(roll),sa=ss(roll),pts=[];
     for(let j=0;j<=rows;j++){
       const phi=PI*(j/rows-.5),r=R*cc(phi);
       const v=curve<1e-6?R*phi:R*ss(phi*curve)/curve,d=curve<1e-6?0:R*(cc(phi*curve)-1)/curve;
       for(let i=0;i<=cols;i++){
         const theta=dx*(i/cols-.5),u=curve<1e-6?r*theta:r*ss(theta*curve)/curve;
         const dz=d+(curve<1e-6?0:r*(cc(theta*curve)-1)/curve);
         const q=ca*u-sa*v,s=sa*u+ca*v;
         const a=X*(1-move)+tx*move+cLon*q+sLon*dz,b=s+ty*move;
         const z=Z*(1-move)-sLon*q+cLon*dz,depth=cl*z-sl*a;
         const px=cl*a+sl*z,py=cp*b-sp*depth,pz=sp*b+cp*depth;
         xmin=Math.min(xmin,px);xmax=Math.max(xmax,px);ymin=Math.min(ymin,py);ymax=Math.max(ymax,py);zmin=Math.min(zmin,pz);zmax=Math.max(zmax,pz);
         pts.push([px,py,pz,(idx+i/cols)*node.width/N,(1-j/rows)*node.height])
       }
     }
     all.push({idx,pts})
   }
   const follow=.5*ease(0,.25,t)*(1-ease(.58,.93,t)),cx=follow*(xmin+xmax),cy=follow*(ymin+ymax);
   const begin=R*.474/(.388*w),spin=turned&&spinner(turned,tip,middle([xmin,ymin,zmin],[xmax,ymax,zmax],t));
   let extent=Math.max((xmax-cx)/w,(cx-xmin)/w,(ymax-cy)/h,(cy-ymin)/h);
   if(spin)for(const {pts} of all)for(const p of pts){
     [p[0],p[1],p[2]]=spin.place(p);extent=Math.max(extent,Math.abs(p[0]-cx)/w,Math.abs(p[1]-cy)/h)
   }
   const scale=.474/Math.max(extent,begin+(pack.fit*.5-begin)*ease(.17,.96,t));
   const offsetY=h*.063*(1-ease(0,.25,t)),buffer=prepare(c),fade=ease(.45,.83,t);
   for(const {idx,pts} of all){
     for(const p of pts){p[0]=w*.5+scale*(p[0]-cx);p[1]=h*.5-scale*(p[1]-cy)-offsetY;p[2]*=scale}
     for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
       const k=i+j*(cols+1),a=pts[k],b=pts[k+1],d=pts[k+cols+1],e=pts[k+cols+2];
       triangle(buffer,node,idx+1,a,b,d,fade,blank);
       triangle(buffer,node,idx+1,d,b,e,fade,blank)
     }
   }
   finish(c,buffer,net,pack,scale,cx,cy,t,[],spin);
   g.save();g.globalAlpha=1-ease(0,.125,t);drawRing(g,w,pitch);g.restore();
   return scale
 }
})();
