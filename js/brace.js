import {INK, TERRA, label} from './draw.js';
import {t} from './i18n.js';
import {usualPaper} from './paper.js';
import {checkLine, length} from './region.js';
import {ballScale} from './sheet.js';
import {box, cutLetter, faceCount} from './solids.js';
import {app, dims} from './state.js';
import {clamp, dot, line, path} from './util.js';

// Internal ribs. Intersect a vertical plane with the inward-offset half-spaces of the solid.
export function clipped(poly,a,b,c){
 const out=[];
 for(let j=0;j<poly.length;j++){
  let p=poly[j],q=poly[(j+1)%poly.length],u=a*p[0]+b*p[1]-c,v=a*q[0]+b*q[1]-c;
  if(u<=1e-8)out.push(p);
  if((u<=1e-8)!==(v<=1e-8)){
    const t=u/(u-v);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
  }
 }
 return out
}
export function profile(polyhedron,i){
 let poly=[[-999,-999],[999,-999],[999,999],[-999,999]];
 for(const f of polyhedron.faces){
   const N=f.normal;
   poly=clipped(poly,i?-N[2]:N[0],-N[1],dot(N,f.space[0])-.65)
 }
 const v=poly.map((p,j)=>{
   const q=poly[(j+1)%poly.length],x=p[0],y=q[0];
   if(x*y>0||Math.abs(x-y)<1e-8)return null;
   return p[1]+(q[1]-p[1])*x/(x-y)
 }).filter(x=>x!==null);
 return {poly,i,slot:i?Math.max(...v):Math.min(...v)}
}
export function planBrace(){
 const [W,H]=dims(app.format);
 if(app.mode==='ball'){
   const length=app.ball.standW-(app.ball.tab||8),parts=app.ball.split?2:1,total=length*parts-1.75;
   const n=Math.ceil(total/(W-21)),top=app.ball.standH-1;
   const per=Math.max(1,Math.floor((H-27)/(top+3)));
   return {kind:'ring',W,H,count:Math.ceil(n/per),length:total/n+5,height:top,n,per}
 }
 const pieces=[profile(app.net,0),profile(app.net,1)];
 const slots=pieces.map(p=>box([p.poly]));
 let use=W,h=H,fmt=app.format;
 for(const f of [app.format,...usualPaper()==='letter'?['letter','tabloid']:['a4','a3']]){
   if(dims(f)[0]<W)continue;
   [use,h]=dims(f);fmt=f;
   if(slots.every(s=>s.w<=use-18&&s.h<=h-31))break
 }
 const together=slots[0].w+slots[1].w+24<=use&&slots.every(s=>s.h<=h-31);
 const parts=[];
 if(together){
   const mid=(use-slots[0].w-slots[1].w-6)/2;
   for(const p of pieces){
     const s=slots[p.i];parts.push({...p,leaf:0,x:mid+(p.i?slots[0].w+6:0)+s.w/2-s.x,y:h/2-s.y})
   }
 }else{
   for(const p of pieces){
    let s=slots[p.i];
    if(s.h>h-31){
     for(const j of [0,1]){
      const poly=clipped(p.poly,0,j?-1:1,0),b=box([poly]);
      parts.push({...p,leaf:parts.length,poly,half:j?'bottom':'up',x:use/2-s.x,y:h/2-b.y})
     }
    }else parts.push({...p,leaf:parts.length,x:use/2-s.x,y:h/2-s.y})
   }
 }
 return {kind:'cross',W:use,H:h,format:fmt,placements:parts,count:parts[parts.length-1].leaf+1,split:parts.some(p=>p.half)}
}
export function bracePage(g,plan,leaf){
 const {W,H,count,kind}=plan,check=checkLine(),mini=W<160,L=mini?7:10,y=mini?7.7:9.5;
 const name=kind==='cross'?t('faces',{n:faceCount[app.mode]})+' '+cutLetter(app.net.pattern):length(app.ball.d,{both:true});
 label(g,t('core.'+kind)+'　'+name+'　'+(leaf+1)+' / '+count,L,y,mini?2.7:3.55,INK,700,'left',W-2*L-18-check.mm);
 label(g,check.label,W-L-check.mm-3,y,2.3,INK,500,'right');ballScale(g,W-L-check.mm,y);
 const note=(text)=>label(g,text,L,H-y,mini?2.18:2.65,INK,500,'left',W-2*L);
 if(kind==='ring'){
  for(let i=0;i<plan.per&&plan.per*leaf+i<plan.n;i++){
   let x=(W-plan.length)/2,top=15+i*(plan.height+3);
   g.lineWidth=.18;g.strokeStyle=INK;g.strokeRect(x,top,plan.length,plan.height);
   line(g,x+plan.length-5,top,x+plan.length-5,top+plan.height,INK,.15,[1,1]);
   label(g,(leaf*plan.per+i+1)+' / '+plan.n,W/2-3,top+plan.height/2,2.5,INK,600,'center');
  }
  note(t('core.ringNote'));return
 }
 for(const p of plan.placements.filter(p=>p.leaf===leaf)){
   g.save();g.translate(p.x,p.y);
   path(g,p.poly);g.fillStyle=p.i?'#fcf0e0':'#e8f4ec';g.fill();g.lineWidth=.18;g.strokeStyle=INK;g.stroke();
   const b=box([p.poly]),side=p.i?'B':'A';
   if(p.half){
     const xs=p.poly.filter(v=>Math.abs(v[1])<.00001).map(v=>v[0]);
     line(g,Math.min(...xs),0,Math.max(...xs),0,INK,.21,[1.3,1.3]);
     line(g,0,-1,0,1,INK,.21);
     label(g,side+' '+t('core.'+p.half),b.x,b.y-8,3.4,INK,700,'center',b.w*.8);
   }
   if(!p.half||(p.half==='up')===!p.i){
     g.fillStyle='#c15539';const u=p.slot>0?1:-1;
     // Taper the slot mouth so the two boards engage without catching.
     path(g,[[-.29,0],[.29,0],[.29,p.slot-1.25*u],[1,p.slot+.02*u],[-1,p.slot+.02*u],[-.29,p.slot-1.25*u]]);
     g.fill();
     line(g,-1.1,0,1.1,0,TERRA,.22)
   }
   let x=b.x+(p.i?-1:1)*b.w*.165,sz=clamp(Math.min(b.w,b.h)*.14,2,7);
   label(g,side,x,b.y,sz,INK,700,'center');
   label(g,'↑ '+t('core.up'),x,b.y-sz*1.15,sz*.52,INK,600,'center');
   label(g,p.i?'← '+t('core.front'):t('core.front'),x,b.y+sz*1.03,sz*.5,INK,600,'center');
   g.restore()
 }
 note(t(plan.split?'core.splitNote':'core.crossNote'))
}
