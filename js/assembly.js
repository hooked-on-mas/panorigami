import {clipped, profile} from './brace.js';
import {CLOSING, drawStill} from './closing.js';
import {GREEN, INK, badge, label} from './draw.js';
import {t} from './i18n.js';
import {length} from './region.js';
import {guideRanges, lidRange, rangeText} from './route.js';
import {legend} from './sheet.js';
import {box, cross, cutLetter, faceCount, mean, tag, unit} from './solids.js';
import {app, formatName, leaves, support} from './state.js';
import {canvas, cc, dot, line, path, ss, vec} from './util.js';
import {drawSeamNumbers, projectPaper, viewOf} from './view3d.js';

// A diagram of the open shell. The two colours match the assembly groups.
// The gap in the exploded views is for readability, not a prescribed motion.
// lid: the faces that are shut last, drawn swung open on the finished rest of the model.
function jointSketch(g,net,x,y,w,h,method,lid=null){
 const {faces,shape,radius:R}=net;
 const crossCore=method==='cross';
 const separate=!lid&&(['dodeca','soccer','geo'].includes(shape)||net.pattern===1&&shape==='paper'||!!net.pattern&&shape==='ico');
 const flower=shape==='dodeca'&&!net.lidFaces,baseGroup=flower?2:1;
 const below=f=>lid?!lid.includes(f):f.group===baseGroup,lower=faces.filter(below),upper=faces.filter(f=>!below(f));
 const sub=(a,b)=>vec(a,b,-1),up=unit(mean(upper.map(f=>f.normal)));
 const norm=(p,s)=>p.map(t=>t*s);
 const hinge=f=>net.joined.find(e=>e.face===f&&e.mate.group===1||e.mate===f&&e.face.group===1);
 const top=!lid&&upper.find(f=>f.kind==='lid'),cube=shape==='cube';
 const pivot=lid&&net.joined.find(e=>lid.includes(e.face)!==lid.includes(e.mate));
 // The hinge of an open lid is on the far side, so that one looks into the model.
 const ref=lid?vec(sub(mean(lid.flatMap(f=>f.space)),mean([pivot.a,pivot.b])),unit(sub(pivot.b,pivot.a)),.2*R):
           shape==='geo'?[-.69,.67,.94]:shape==='ico'?[.94,0,-.57]:
           separate?[.72,.35,.8]:[.58,.44,cube&&net.count===2?.94:-.94];
 const side=unit(vec(ref,up,-dot(ref,up)));
 const pitch=separate?.42:.56;
 const V=vec(norm(side,cc(pitch)),up,ss(pitch)),X=unit(cross(up,V)),Y=cross(V,X);
 const angle=separate?.72:0,s=ss(angle),c=cc(angle);
 const proj=p=>{
  const u=dot(p,X)/R,v=dot(p,Y)/R;
  return [u*c+v*s,u*s-v*c]
 };
 const gap=shape==='geo'?2.66:2.32;
 // The axis and the direction in which the lid opens, away from the model.
 const swing=2;
 const open=upper.map(f=>{
  if(lid){
   const axis=unit(sub(pivot.b,pivot.a)),turn=dot(cross(axis,sub(mean(lid[0].space),pivot.a)),lid[0].normal)>0?swing:-swing;
   return f.space.map(p=>{
    const d=sub(p,pivot.a),along=norm(axis,dot(d,axis)),flat=sub(d,along);
    return vec(vec(vec(pivot.a,along),flat,cc(turn)),cross(axis,flat),ss(turn))
   })
  }
  if(separate)return f.space.map(p=>vec(p,up,gap*R));
  // The flaps remain attached along the actual fold. Lift them about
  // these hinges, leaving the flat body and its bottom in assembled position.
  const e=hinge(f);
  if(e){
   const axis=unit(sub(e.b,e.a)),m=mean([e.a,e.b]),out=unit(vec(m,up,-dot(m,up)));
   const a=cube?.31:.55,away=vec(norm(up,cc(a)),out,ss(a));
   return f.space.map(p=>{
    const base=vec(e.a,axis,dot(sub(p,e.a),axis));
    return vec(base,away,Math.hypot(...sub(p,base)))
   })
  }
  return null
 });
 if(top&&!open[upper.indexOf(top)]){
  const e=net.joined.find(e=>e.face===top||e.mate===top);
  if(e){
   // The 26-face lid hinges on one of the raised shoulders.
   const face=e.face===top?e.mate:e.face,other=open[upper.indexOf(face)];
   const lookup=v=>other[face.space.findIndex(p=>tag(p)===tag(v))];
   const axis=unit(sub(e.b,e.a)),m=mean([e.a,e.b]),out=unit(vec(m,up,-dot(m,up)));
   const d=vec(norm(up,.9),out,-Math.sqrt(1-.9*.9));
   open[upper.indexOf(top)]=top.space.map(p=>{
    const a=dot(sub(p,e.a),axis);
    return vec(vec(lookup(e.a),axis,a),d,Math.hypot(...sub(p,vec(e.a,axis,a))))
   })
  }else{
   // A loose square is shown above its opening.
   open[upper.indexOf(top)]=top.space.map(p=>vec(p,up,R*(cube?.98:.72)))
  }
 }
 const a=lower.map(f=>f.space.map(proj)),b=open.map(poly=>poly.map(proj));
 const frame=box([...a,...b]);
 const scale=Math.min((w-1.2)/frame.w,(h-1.2)/frame.h);
 const pad=(v)=>v/scale;
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
 g.translate(x+w/2-frame.x*scale,y+h/2-frame.y*scale);g.scale(scale,scale);
 g.lineJoin='round';g.lineCap='round';
 function poly(p,fill,stroke,width,alpha=1){
  g.save();g.globalAlpha*=alpha;path(g,p);
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=pad(width);g.stroke()}
  g.restore()
 }
 function surface(fs,projected,gold,front){
  fs.forEach((f,i)=>{
   if((dot(f.normal,V)>0)!==front)return;
   const light=dot(f.normal,Y)-.55*dot(f.normal,X);
   const colors=gold?['#edcd8e','#e2af63','#cd9141']:['#90c9be','#64b2a3','#449686'];
   const ink=gold?'#875416':'#195953';
   const fill=front?colors[light>.22?0:light<-.32?2:1]:gold?'#fff1da':'#daebe5';
   const fade=front&&fs===lower&&crossCore;
   poly(projected[i],fill,ink,.15,fade?.27:front?1:.85);
   if(fade)poly(projected[i],null,ink,.13,.43)
  })
 }
 function flap(points,front){
  const color=front?'#f3c979':'#f3d7a2';
  poly(points,color,null,0,front?.19:.8);
  g.save();
  if(front)g.setLineDash([pad(.65),pad(.38)]);
  poly(points,null,'#9d651d',.2,front?.77:1);
  g.restore()
 }
 const front=poly=>dot(mean(poly),side)>.01*R;
 if(!separate)open.forEach((p,i)=>{if(!front(p))flap(b[i],false)});
 surface(lower,a,flower,false);
 if(crossCore){
  const parts=[];
  for(const i of [0,1]){
   const {poly:P}=profile(net,i);
   for(const k of [-1,1]){
    const half=clipped(P,k,0,0).map(([u,v])=>i?[0,-v,-u]:[u,-v,0]);
    const depth=dot(mean(half),V);
    parts.push({i,depth,points:half.map(proj)})
   }
  }
  for(const p of parts.sort((l,r)=>l.depth-r.depth))
   poly(p.points,p.i?'#f2a45e':'#51b6b4',p.i?'#9b4d16':'#115e69',.225)
 }
 surface(lower,a,flower,true);
 if(!separate)open.forEach((p,i)=>{if(front(p))flap(b[i],true)});
 if(separate){
  surface(upper,b,!flower,false);surface(upper,b,!flower,true);
  // Draw the alignment arrows in clear space at each side of the core.
  for(const u of [-.65,.65]){
   const crossYs=polys=>{
    const yy=[];
    for(const face of polys)for(let j=0;j<face.length;j++){
     const [p,q]=[face[j],face[(j+1)%face.length]];
     const left=p[0]*c+p[1]*s,right=q[0]*c+q[1]*s;
     const t=(u-left)/(right-left);
     if(t>=0&&t<=1)yy.push((p[0]*s-p[1]*c)*(1-t)+(q[0]*s-q[1]*c)*t)
    }
    return yy
   };
   const top=Math.min(...crossYs(b))-.09,base=Math.max(Math.max(...crossYs(a)),crossCore?.77:0)+.1;
   if(!isFinite(top+base)||top-base<.15)continue;
   const point=(k,t)=>[k*c+t*s,k*s-t*c],ink='#45605a';
   const tip=Math.min(.12,(top-base)*.4);
   line(g,...point(u,top),...point(u,base+tip*.6),ink,pad(.21),[pad(.62),pad(.38)]);
   poly([point(u,base),point(u-tip*.55,base+tip),point(u+tip*.55,base+tip)],ink)
  }
 }
 g.restore()
}
// The last page of the key: one picture per step, with the numbers that are joined in it.
export function instructionPage(g,W,H,sample){
 const u=W/178,h=H/u,l=8,r=170,steps=guideRanges(),hard=support()==='cross';
 g.save();g.scale(u,u);
 label(g,t('faces',{n:faceCount[app.mode]})+' '+cutLetter(app.net.pattern)+'　'+t('build.order'),l,10.6,5.2,INK,700,'left',95);
 label(g,formatName()+'　'+t('sheets',{n:leaves()})+'　'+length(app.net.height,{both:true}),r,11,3.3,INK,600,'right',60);
 line(g,l,17,r,17,INK,.25);
 // A row at the bottom shows how the last tabs go in.
 const gap=9,cell=(r-l-gap*(steps.length-1))/steps.length,row=h-51,size=Math.min(cell,row-34),top=21+Math.max(0,(row-size-34)*.4);
 const arrow=(x,y)=>{
  line(g,x,y,x+4.6,y,INK,.35);path(g,[[x+4.2,y-1.1],[x+6.2,y],[x+4.2,y+1.1]]);g.fillStyle=INK;g.fill()
 };
 steps.forEach((step,i)=>{
  const x=l+i*(cell+gap)+(cell-size)/2;
  if(i)arrow(l+i*(cell+gap)-7.3,top+10+size/2);
  label(g,rangeText(step),x+1,top+3.7,5.4,INK,700);
  if(step.title)label(g,step.title,x+size,top+3.7,3.4,INK,600,'right');
  // Before the last step, the open halves (with the core, if any) are easier to read than the closed solid.
  const {lidFaces}=app.net,final=i===steps.length-1;
  if(final||lidFaces&&hard&&i)jointSketch(g,app.net,x+1,top+10,size-2,size,hard&&!(lidFaces&&final)?'cross':'none',final?lidFaces:null);
  else{
   const c=canvas(size*u*8),v=viewOf(step);
   projectPaper(c,v.yaw,v.pitch,sample,c.width*.474*app.net.S/app.net.radius);
   drawSeamNumbers(c,v.yaw,v.pitch,step,true);
   g.drawImage(c,x,top+10,size,size)
  }
 });
 line(g,l,row,r,row,INK,.25);label(g,t('close.name')+'　'+rangeText(lidRange()),l,row+5.2,3.6,INK,700,'left',r-l);
 const high=22,wide=high*CLOSING.w/CLOSING.h,part=(r-l-2*gap)/3;
 for(let i=0;i<3;i++){const x=l+i*(part+gap);drawStill(g,i,x+(part-wide)/2,row+8,high/CLOSING.h);if(i)arrow(x-7.3,row+21)}
 const y=h-13;
 line(g,l,y-6,r,y-6,INK,.25);
 const x=legend(g,l,y,3.6)+4,dot=(cx,col,square)=>{
  g.fillStyle=col;badge(g,cx,y,2.7,square);g.fill();label(g,'1',cx,y,3.1,'#fff',700,'center')};
 dot(x+2.7,GREEN,0);line(g,x+6.8,y,x+13,y,INK,.35);dot(x+17,GREEN,0);
 label(g,t('sheet.insert'),x+22,y,3.6,INK,600,'left',r-x-22);
 g.restore()
}
