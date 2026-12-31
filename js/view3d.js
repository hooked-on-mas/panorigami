import {clipped, profile} from './brace.js';
import {GREEN, INK, RED, badge, label, texture} from './draw.js';
import {within} from './route.js';
import {mean} from './solids.js';
import {app} from './state.js';
import {PI, TAU, cc, clamp, context, dot, path, ss} from './util.js';

// The directions right, down and toward the reader for a view.
export const axes=(yaw,pitch)=>({A:[ss(yaw)*cc(pitch),ss(pitch),cc(yaw)*cc(pitch)],X:[cc(yaw),0,-ss(yaw)],Y:[ss(yaw)*ss(pitch),-cc(pitch),cc(yaw)*ss(pitch)]});
export function projectBall(c,yaw,pitch,sample,gores=12){
 const g=context(c),W=c.width,b=g.createImageData(W,W),rad=W*.388,cy=W*.437;
 const s=ss(pitch),q=cc(pitch);
 for(let j=0,i=0;j<W;j++){
  let v=(cy-j-.5)/rad;
  for(let k=0;k<W;k++,i+=4){
    const x=(k+.5-W*.5)/rad,z2=1-x*x-v*v;if(z2<=0)continue;
    let z=Math.sqrt(z2),y=v*q+z*s,lon=yaw+Math.atan2(x,z*q-v*s);
    const shade=.71+.35*clamp(z*.8+v*.5-x*.38,-.5,1);
    let a=lon*gores/TAU+.5;
    sample(b.data,i,lon,Math.asin(clamp(y,-1,1)),shade*(Math.abs(a-Math.round(a))*cc(Math.asin(clamp(y,-1,1)))<.0035?.88:1));
   }
 }
 g.clearRect(0,0,W,W);g.putImageData(b,0,0);drawRing(g,W,pitch)
}
// Ring: diameter 0.56D and height 0.19D. Only its near wall can occlude the ball, and from higher up less of it does.
export function drawRing(g,W,pitch){
 const rad=W*.388,cy=W*.437,q=cc(pitch);
 if(pitch>-.06){
   const rw=rad*.56,ry=rw*ss(pitch),top=cy+rad*Math.sqrt(1-.56*.56)*q,base=top+rad*.38*q;
   let gradient=g.createLinearGradient(W/2-rw,0,W/2+rw,0);
   ['#7b9392','#c4d4cc','#e4e9d9','#acbdb6','#6c8280'].forEach((v,i)=>gradient.addColorStop(i/4,v));
   const h=t=>[W/2+rw*cc(t),ry*ss(t)];
   const hidden=Math.asin(clamp(Math.tan(pitch)/.676,0,1)),wall=(from,over)=>{
     const arc=Array.from({length:49},(_,i)=>h(from+(PI-2*from)*i/48));
     g.globalCompositeOperation=over;path(g,[...arc.map(([x,y])=>[x,top+y]),...arc.reverse().map(([x,y])=>[x,base+y])]);g.fill()
   };
   g.save();g.fillStyle=gradient;wall(0,'destination-over');if(hidden<PI/2)wall(hidden,'source-atop');g.restore()
 }
}
// fine: whether `sample` reads the large photo. A face made from it stays when the small one would do.
export function projectPaper(c,yaw,pitch,sample,res,target=app.net,fine=false){
 const g=context(c),W=c.width,{A,X,Y}=axes(yaw,pitch);
 const scale=W*.474/target.radius,pt=p=>[W/2+dot(p,X)*scale,W/2+dot(p,Y)*scale],quality=res/target.S;
 g.clearRect(0,0,W,W);
 for(const f of target.faces){
   const side=dot(f.normal,A);if(side<.0001)continue;
   const corners=f.space.map(pt),[x,y]=corners[0];
   if(!f.tex||f.rev!==app.sourceRevision||f.q<quality||f.texAngle!==app.offset||f.texSource!==app.smallSource||fine&&!f.fine){
     f.rev=app.sourceRevision;f.tex=texture(f,sample,quality);f.q=quality;f.texAngle=app.offset;f.texSource=app.smallSource;f.fine=fine;
   }
   const light=-dot(f.normal,X)*.30-dot(f.normal,Y)*.62+side*.55;
   g.save();path(g,corners);g.clip();
   g.save();g.transform(scale*dot(X,f.u),scale*dot(Y,f.u),scale*dot(X,f.v),scale*dot(Y,f.v),x,y);
   g.drawImage(f.tex,f.x0,f.y0,f.w,f.h);g.restore();
   g.fillStyle='rgba(16,27,38,'+clamp(.24-.34*light,0,.46)+')';g.fillRect(0,0,W,W);g.restore();
 }
 drawEdges(g,W,yaw,pitch,target)
}
// Stroke each physical edge between two visible faces once. A join shows the white of the cut paper. A hinge stays on
// one piece, so the shading change is enough to distinguish it.
export function drawEdges(g,W,yaw,pitch,target){
 const {A,X,Y}=axes(yaw,pitch),scale=W*.474/target.radius,pt=p=>[W/2+dot(p,X)*scale,W/2+dot(p,Y)*scale];
 for(const cut of [false,true]){
  g.beginPath();
  for(const item of cut?target.seams:target.joined){
   const edge=cut?item[0]:item,mate=cut?item[1].face:item.mate;
   if(dot(edge.face.normal,A)<.0001||dot(mate.normal,A)<.0001)continue;
   g.moveTo(...pt(edge.a));g.lineTo(...pt(edge.b))
  }
  g.strokeStyle=cut?'rgba(255,253,246,.6)':'rgba(35,46,50,.12)';
  g.lineWidth=W/(cut?640:920);g.stroke()
 }
}
// Orthographic cutaway of the same two cross sections as the reinforcement PDF.
export function seeCore(c,yaw,pitch){
 const g=context(c),w=c.width,scale=w*.474/app.net.radius;
 const {A:camera,X,Y}=axes(yaw,pitch);
 const project=p=>[w*.5+scale*dot(p,X),w*.5+scale*dot(p,Y)];
 g.save();g.globalCompositeOperation='destination-out';g.fillStyle='rgba(255,255,255,.69)';g.fillRect(0,0,w,w);g.restore();
 const parts=[];
 for(const i of [0,1]){
   const {poly}=profile(app.net,i);
   for(const k of [-1,1]){
     const points=clipped(poly,k,0,0).map(([x,y])=>i?[0,-y,-x]:[x,-y,0]);
     parts.push({i,points,center:mean(points)})
   }
 }
 parts.sort((a,b)=>dot(a.center,camera)-dot(b.center,camera));
 g.save();g.lineJoin='round';
 for(const {i,points,center} of parts){
   const front=dot(center,camera)>=0;
   path(g,points.map(project));
   g.fillStyle=i?(front?'#eaa564ed':'#ce8856e8'):(front?'#5daf9eee':'#48857eea');
   g.fill();g.lineWidth=w*.0035;g.strokeStyle=i?'#75401f':'#1e4d49';g.stroke()
 }
 for(const i of [0,1]){
   const visible=parts.filter(p=>p.i===i).pop();
   if(Math.abs(camera[i?0:2])<.19||Math.abs(camera[1])>.94)continue;
   const [x,y]=project(visible.center);
   g.fillStyle=i?'#733916':'#153c38';g.beginPath();g.arc(x,y,w*.038,0,TAU);g.fill();
   label(g,i?'B':'A',x,y,w*.041,'#fff',700,'center')
 }
 g.restore()
}
// Seam numbers on the finished solid. They match the numbers on the sheets, so
// the picture shows where each tab ends up. `region` is the current step.
// Small enough that the numbers of one face stay apart when the sheet lies flat. `print` is for paper.
const numberSize=(edge,W,print)=>print?clamp(edge*.21,W*.0165,W*.027):Math.min(clamp(edge*.145,W*.0105,W*.02),edge*.19);
export function drawSeamNumbers(c,yaw,pitch,region,print=false){
 const g=context(c),W=c.width,scale=W*.474/app.net.radius;
 const {A,X,Y}=axes(yaw,pitch);
 const pt=p=>[W/2+dot(p,X)*scale,W/2+dot(p,Y)*scale];
 const edge=Math.min(...app.net.seams.map(([e])=>e.len))*scale,r=numberSize(edge,W,print);
 const items=app.net.seams.map(([e,m])=>({id:e.id,a:e.a,b:e.b,front:Math.max(dot(e.face.normal,A),dot(m.face.normal,A)),
  both:Math.min(dot(e.face.normal,A),dot(m.face.normal,A)),on:!region||within(region,e.id)})).filter(e=>e.front>.02);
 g.save();g.lineCap='round';
 for(const e of items){
  if(!e.on)continue;
  g.beginPath();g.moveTo(...pt(e.a));g.lineTo(...pt(e.b));
  g.strokeStyle='#1d1d1b';g.lineWidth=W*.0085;g.stroke();g.strokeStyle='#ffd21f';g.lineWidth=W*.005;g.stroke()
 }
 for(const e of items){
  if(!e.on||!readable(e.front,e.both,region))continue;
  const [x,y]=pt(mean([e.a,e.b]));
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle='#ffd21f';g.fill();g.strokeStyle='#1d1d1b';g.lineWidth=W*.0022;g.stroke();
  label(g,String(e.id),x,y+r*.06,r*1.16,'#1d1d1b',700,'center')
 }
 g.restore()
}
// The same while the model opens. Each yellow seam comes apart into the green edges with a tab and
// the red ones without, as on the assembly sheets. `patches` are the posed faces in canvas
// pixels and `ids` says which of them each pixel shows, so nothing is drawn on a part that is covered.
const seamSides=new WeakMap();
export function drawSplitNumbers(c,net,patches,ids,scale,[k,tint],region){
 let list=seamSides.get(net);
 if(!list){
  const at=(f,p)=>f.space.reduce((best,q,i)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);return d<best[1]?[i,d]:best},[0,Infinity])[0];
  list=net.seams.map(pair=>({id:pair[0].id,len:pair[0].len,sides:pair.map(e=>({f:e.face,i:at(e.face,e.a),j:at(e.face,e.b),tab:!!e.tab}))}));
  seamSides.set(net,list)
 }
 const g=context(c),W=c.width,posed=new Map(),mix=(a,b)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*tint)).join()+')';
 patches.forEach((p,i)=>{if(p.node)posed.set(p.node.f,{corners:p.corners,facing:p.N[2],id:i+1})});
 const shows=([x,y],id)=>x>=0&&y>=0&&x<W&&y<W&&ids[(y|0)*W+(x|0)]===id;
 const between=(p,q,s)=>[p[0]+(q[0]-p[0])*s,p[1]+(q[1]-p[1])*s];
 const edge=Math.min(...list.map(s=>s.len))*scale,r=numberSize(edge,W);
 const ink=mix(YELLOW,rgb(GREEN)),over=mix(YELLOW,rgb(RED)),rim=mix(rgb(INK),[255,255,255]),digits=tint<.5?INK:'#fff',marks=[];
 for(const {id,len,sides} of list){
  if(region&&!within(region,id))continue;
  const both=Math.min(...sides.map(s=>posed.get(s.f).facing));
  for(const {f,i,j,tab} of sides){
   const {corners,facing,id:own}=posed.get(f);if(facing<.02)continue;
   const p=corners[i],q=corners[j],n=corners.length,middle=mean(corners),m=between(p,q,.5),depth=len*scale/2/Math.tan(PI/n);
   // Side by side on their own faces, and never so far in that the numbers of one face touch.
   const inset=k*Math.min(.0045*W/depth,.2),a=between(p,middle,inset),b=between(q,middle,inset),col=tab?ink:over;
   const inside=k*clamp(1-r/depth/Math.sin(PI/n),0,1.3*r/depth),spot=between(m,middle,inside),parts=16;
   const open=Array.from({length:parts+1},(_,s)=>s<parts&&shows(between(between(a,b,(s+.5)/parts),middle,Math.min(.2,2/depth)),own)),edgeOn=clamp((facing-.04)/.12,1-k,1);
   for(let s=0,from=-1;s<=parts;s++){
    const seen=open[s]||open[s-1]&&open[s+1];
    if(seen&&from<0)from=s;
    if(!seen&&from>=0){marks.push({line:[between(a,b,from/parts),between(a,b,s/parts)],col,alpha:edgeOn});from=-1}
   }
   const near=between(spot,middle,Math.min(.2,3/depth)),d=[(q[0]-p[0])/len/scale*r*.5,(q[1]-p[1])/len/scale*r*.5];
   const seen=[-1,0,1].filter(s=>shows([near[0]+s*d[0],near[1]+s*d[1]],own)).length/3;
   const alpha=seen*clamp((facing-.05)/.1,0,1)*(region?1:Math.max(k,clamp(both/.06,0,1)));
   if(alpha>0)marks.push({spot,id,col,alpha,square:tab?0:tint})
  }
 }
 g.save();g.lineCap='round';
 for(const [wide,colour] of [[.0085,()=>rim],[.005,m=>m.col]])for(const m of marks)if(m.line){
  g.globalAlpha=m.alpha;g.beginPath();g.moveTo(...m.line[0]);g.lineTo(...m.line[1]);g.strokeStyle=colour(m);g.lineWidth=W*wide;g.stroke()
 }
 for(const {spot:[x,y],id,col,alpha,square} of marks.filter(m=>m.spot)){
  g.globalAlpha=alpha;badge(g,x,y,r,square);g.fillStyle=col;g.fill();g.strokeStyle=rim;g.lineWidth=W*.0022;g.stroke();
  label(g,String(id),x,y+r*.06,r*1.16,digits,700,'center')
 }
 g.restore()
}
const YELLOW=[255,210,31],rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
// A number can sit on the outline too, as long as one of its two faces is well in view.
const readable=(front,both,region)=>region?front>.2:both>=.06;
// The angle that shows the most numbers of a step, as squarely and as level as possible.
export function viewOf(region){
 const list=app.net.seams.filter(([e])=>within(region,e.id)).map(([e,m])=>[e.face.normal,m.face.normal]);
 let best=null;
 for(let p=-60;p<=60;p+=10)for(let y=-170;y<=180;y+=10){
  const yaw=y*PI/180,pitch=p*PI/180,{A}=axes(yaw,pitch);
  let score=-Math.abs(p)*.004-Math.abs(y)*.0001;
  for(const [u,v] of list){
   const a=dot(u,A),b=dot(v,A);
   if(readable(Math.max(a,b),0,true))score+=1+clamp(Math.min(a,b),-.5,.3)
  }
  if(!best||score>best.score)best={score,yaw,pitch}
 }
 return best
}
