import {askToSave, justAsked} from './ask.js';
import {font, sampler, toCanvas} from './draw.js';
import {t} from './i18n.js';
import {pinchZoom} from './pinch.js';
import {holdFront, netFor, previewSeams} from './plan.js';
import {degrees, percent} from './region.js';
import {app, currentView} from './state.js';
import {DEG, PI, TAU, cc, clamp, context, el, fill, onRest, peek, ss} from './util.js';
import {projectBall, projectPaper} from './view3d.js';

// Mark what must not be cut, on the edited, unrotated panorama, and set the front
// and the tilt by hand. Nothing reaches the globe until Apply is pressed.
export const subjectPicker=(()=>{
 const d=el('subjectDialog'),c=el('spCanvas'),g=context(c),W=c.width,H=c.height;
 const copy=rs=>rs.map(r=>({...r})),mod=u=>u-Math.floor(u);
 let photo,areas=[],lines=[],past=[],selected=-1,pan=false,gesture=null,apply=null;
 let cx=.5,cy=.5,z=1,limit=180,frame=0;
 let comparing=false,lastPreview=null,view={anchor:0,p:0,r:0,held:null},opened='',sliding=false,job=0,asking=false;
 const current=()=>areas[selected],isOpen=()=>!!d.open;
 const bounds=()=>c.getBoundingClientRect();
 const position=e=>{const b=bounds();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]};
 const imagePoint=([x,y])=>[cx+(x-.5)/z,cy+(y-.5)/z];
 const center=(x,y)=>{cx=mod(x);cy=clamp(y,.5/z,1-.5/z)};
 const corners=({x,y,w,h})=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 const state=()=>({areas:copy(areas),selected,limit,view:{...view}});
 const draft=()=>JSON.stringify([areas,limit,view]);
 function restore(o){
  areas=o.areas;selected=o.selected;limit=o.limit;view=o.view;
  pan=false;sync()
 }
 // After a change of the boxes the front is chosen afresh. A change of the tilt holds it.
 function choose(){view.held=null;sync()}
 function record(old){
  past.push(old);if(past.length>40)past.shift()
 }
 function mark(id,v){el(id).setAttribute('aria-pressed',String(v))}
 function refresh(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(isOpen())draw()})
 }
 function tools(){
  mark('spPan',pan);el('spFit').hidden=z===1&&cx===.5;el('spTip').hidden=areas.length>0||pan||!!gesture;
  el('spPercent').textContent=percent(z);
  el('spMinus').disabled=z<=1;el('spPlus').disabled=z>=12;
  el('spRemove').disabled=!current();el('spUndo').disabled=!past.length;
  c.style.cursor=gesture?.op==='pan'?'grabbing':pan?'grab':'crosshair';
  refresh()
 }
 function sync(recalc=true){
  if(recalc){
   lastPreview=previewSeams(copy(areas),limit,view);comparing=false;mark('spBefore',false);lines=lastPreview.lines;
   // One takes the place of the other, so that the sliders below stay where they are.
   el('spTurn').hidden=!lastPreview.canTurn;el('spBefore').hidden=!areas.length||lastPreview.canTurn;el('spFoldKey').hidden=app.mode==='ball';
   report();globe()
  }
  el('spAuto').checked=limit>0;
  for(const [id,v] of [['spFront',lastPreview.now.angle],['spPitch',view.p],['spRoll',view.r]]){
   el(id).value=v;fill(el(id));el(id+'Value').textContent=degrees(v);el(id).setAttribute('aria-valuetext',degrees(v))
  }
  tools()
 }
 // The finished shape with the draft settings, seen from the front.
 function globe(){
  const G=el('spGlobe'),sample=sampler(app.smallSource,lastPreview.now.angle,view.r,view.p);
  if(app.mode==='ball'){projectBall(G,0,10*DEG,sample,lastPreview.plan.ballData.gores);return}
  const net=netFor(lastPreview.plan);
  projectPaper(G,0,8*DEG,sample,G.width*.5*net.S/net.radius,net);
 }
 // Where a direction on the globe lies on the photo. Same turn order as sampler().
 function onPhoto(lon,lat){
  const x=ss(lon)*cc(lat),y=ss(lat),q=cc(lon)*cc(lat),a=view.p*DEG,b=view.r*DEG,yr=ss(b)*x+cc(b)*y;
  const angle=comparing?view.anchor:lastPreview.now.angle;
  return [.5+Math.atan2(cc(b)*x-ss(b)*y,cc(a)*q-ss(a)*yr)/TAU+angle/360,.5-Math.asin(clamp(cc(a)*yr+ss(a)*q,-1,1))/PI]
 }
 function report(){
  const {now,before}=lastPreview,r=comparing?before:now,on=areas.length>0,change=k=>!on?'':comparing||before[k]===now[k]?String(r[k]):before[k]+(document.dir==='rtl'?' ← ':' → ')+now[k];
  // Without a frame there is nothing yet that a line could cross.
  el('spHit').parentElement.hidden=!on;el('spFoldKey').children[1].textContent=t(on?'seams.fold':'lines.fold');
  el('spHit').textContent=change('cut');el('spFold').textContent=change('fold');
  el('spStatus').textContent=!on?'':t(!now.cut?'seams.clear':lastPreview.canTurn?'seams.left':'seams.more',{n:now.cut});el('spStatus').classList.toggle('warn',on&&now.cut>0)
 }
 function draw(){
  if(!photo)return;
  const left=cx-.5/z,top=cy-.5/z,right=left+1/z;
  const X=u=>(u-left)*W*z,Y=v=>(v-top)*H*z,k=W/(bounds().width||800);
  g.clearRect(0,0,W,H);g.imageSmoothingQuality='high';
  for(let j=Math.floor(left);j<right;j++)g.drawImage(photo,X(j),Y(0),W*z,H*z);
  function repeats(a,draw){
   for(let j=Math.ceil(left-a.x-a.w);j<=Math.floor(right-a.x);j++)
    draw(X(a.x+j),Y(a.y),a.w*W*z,a.h*H*z)
  }
  // Keep wrapped segments together instead of connecting the two image ends.
  function trace(kind,warn){
   g.save();g.beginPath();
   for(const edge of lines){
    if(edge.kind!==kind||(warn&&!edge.hit)||!edge.points.length)continue;
    let lo=Infinity,hi=-Infinity;
    for(const p of edge.points){lo=Math.min(lo,p[0]);hi=Math.max(hi,p[0])}
    for(let j=Math.ceil(left-hi);j<=Math.floor(right-lo);j++){
     const points=edge.points;g.moveTo(X(points[0][0]+j),Y(points[0][1]));
     for(let i=1;i<points.length;i++)g.lineTo(X(points[i][0]+j),Y(points[i][1]))
    }
   }
   g.lineJoin='round';
   const fold=kind==='fold';
   if(fold)g.setLineDash([k*4,k*4]);
   g.lineWidth=k*(warn?4.6:fold?2.2:3.1);g.strokeStyle=warn?'#ffffffed':fold?'#15294180':'#152941cc';g.stroke();
   g.lineWidth=k*(warn?2.7:fold?1:1.35);g.strokeStyle=warn?'#e41835':fold?'#ffffffde':'#ffffff';g.stroke();
   g.restore()
  }
  {
   trace('fold',false);trace('cut',false);
   if(areas.length&&!gesture?.moved){
    g.save();g.beginPath();
    for(const a of areas)repeats(a,(x,y,w,h)=>g.rect(x,y,w,h));
    g.clip();trace('cut',true);g.restore()
   }
  }
  // The front and the horizon of the globe
  function guide(points,dash){
   for(let i=1;i<points.length;i++)points[i][0]+=Math.round(points[i-1][0]-points[i][0]);
   const us=points.map(p=>p[0]);
   g.save();g.beginPath();
   for(let j=Math.floor(left-Math.max(...us));j<=Math.ceil(right-Math.min(...us));j++)points.forEach(([u,v],i)=>g[i?'lineTo':'moveTo'](X(u+j),Y(v)));
   g.setLineDash(dash?[k*9,k*6]:[]);
   for(const [col,w] of [['#1d1d1b99',4.5],['#ffd21f',2.2]]){g.strokeStyle=col;g.lineWidth=k*w;g.stroke()}
   g.restore()
  }
  const arc=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  guide(arc(72,s=>onPhoto((s-.5)*TAU*.9999,0)),true);
  guide(arc(36,s=>onPhoto(0,(s-.5)*1.8)),false);
  {
   const [u,v]=onPhoto(0,.9),text=t('photo.front');
   g.save();g.font='700 '+14*k+'px '+font();g.textAlign='center';g.textBaseline='middle';
   const w=g.measureText(text).width+14*k;
   for(let j=-2;j<=2;j++){g.fillStyle='#ffd21f';g.fillRect(X(u+j)-w/2,Y(v)-12*k,w,24*k);g.fillStyle='#1d1d1b';g.fillText(text,X(u+j),Y(v)+k)}
   g.restore()
  }
  const drawBox=i=>{
   const active=i===selected;
   repeats(areas[i],(x,y,w,h)=>{
    if(y>H||y+h<0)return;
    g.save();
    const tint=active?'#ffda71':'#96f7ec';
    g.lineWidth=4*k;g.strokeStyle='#112845d9';g.strokeRect(x,y,w,h);
    g.lineWidth=2*k;g.strokeStyle=tint;g.strokeRect(x,y,w,h);
    if(active)for(const [u,v] of corners({x,y,w,h})){
     g.beginPath();g.arc(u,v,k*4.2,0,TAU);g.fillStyle=tint;g.fill();
     g.strokeStyle='#132b46';g.lineWidth=k*1.5;g.stroke()
    }
    const label=String(i+1),r=(label.length>1?12:9)*k;
    const tx=clamp(x+w/2,r+1,W-r-1),ty=y>21*k?y-11*k:y+h+11*k;
    if(ty<H-r&&ty>r&&x+w>r&&x<W-r){
     g.beginPath();g.arc(tx,ty,r,0,TAU);g.fillStyle='#132b46';g.fill();
     g.fillStyle=tint;g.font='700 '+(11*k)+'px '+font();g.textAlign='center';g.textBaseline='middle';g.fillText(label,tx,ty)
    }
    g.restore()
   })
  };
  areas.forEach((a,i)=>{if(i!==selected)drawBox(i)});if(current())drawBox(selected)
 }
 function zoom(v,x=.5,y=.5){
  if(gesture)return;
  const [u,b]=imagePoint([x,y]);z=clamp(v,1,12);center(u-(x-.5)/z,b-(y-.5)/z);tools()
 }
 function addBox(u,v){
  const w=.07/z,h=.14/z;
  selected=areas.push({x:mod(u-w/2),y:clamp(v-h/2,0,1-h),w,h})-1
 }
 function start(e){
  if(gesture||e.button>1||!isOpen())return;
  compare(false);e.preventDefault();c.focus?.({preventScroll:true});
  const local=position(e),p=imagePoint(local),[x,y]=p,b=bounds();
  gesture={id:e.pointerId,local,p,cx,cy,prev:state(),op:'create',anchor:p,px:e.clientX,py:e.clientY};
  if(pan||e.shiftKey||e.button===1)gesture.op='pan';
  else{
   if(current()){
    let closest=e.pointerType==='touch'?13:8;
    const a=current(),u=Math.floor(x-a.x);
    for(let j=u-1;j<=u+1;j++){
     const pts=corners({...a,x:a.x+j});
     pts.forEach(([s,t],k)=>{
      const dist=Math.hypot((s-x)*b.width*z,(t-y)*b.height*z);
      if(dist<closest){gesture.op='resize';gesture.anchor=pts[(k+2)%4];closest=dist}
     })
    }
   }
   if(gesture.op==='create'){
    const order=areas.map((_,i)=>i).reverse();if(current())order.unshift(selected);
    for(const i of order){
     const a=areas[i];if(mod(x-a.x)>a.w||y<a.y||y>a.y+a.h)continue;
     gesture.op='move';gesture.orig={...a};selected=i;break
    }
   }
  }
  c.setPointerCapture(e.pointerId);tools()
 }
 function move(e){
  const t=gesture;if(!t||e.pointerId!==t.id)return;
  if(!t.moved&&Math.hypot(e.clientX-t.px,e.clientY-t.py)<3)return;
  const first=!t.moved;t.moved=true;
  const q=position(e),[x,y]=imagePoint(q);
  if(t.op==='pan'){
   center(t.cx+(t.local[0]-q[0])/z,t.cy+(t.local[1]-q[1])/z)
  }else if(t.op==='move'){
   const a=current();a.x=mod(t.orig.x+x-t.p[0]);a.y=clamp(t.orig.y+y-t.p[1],0,1-a.h)
  }else{
   const [u,v]=t.anchor;
   const w=clamp(Math.abs(x-u),.006/z,1),h=clamp(Math.abs(clamp(y,0,1)-v),.012/z,1);
   if(first&&t.op==='create')selected=areas.push({})-1;
   Object.assign(current(),{x:mod(x<u?u-w:u),y:clamp(y<v?v-h:v,0,1-h),w,h})
  }
  refresh()
 }
 function end(e,cancel=false){
  if(!gesture||e.pointerId!==gesture.id)return;
  if(!cancel)move(e);
  const t=gesture;gesture=null;
  if(c.hasPointerCapture?.(e.pointerId))c.releasePointerCapture(e.pointerId);
  if(cancel)center(t.cx,t.cy);
  if(t.op==='pan'){tools();return}
  if(cancel){restore(t.prev);return}
  if(!t.moved&&t.op==='create')addBox(...t.p);
  const changed=t.moved||t.op==='create';
  if(changed){record(t.prev);choose()}else sync(false)
 }
 c.onpointerdown=start;c.onpointermove=move;c.onpointerup=e=>end(e);
 c.onpointercancel=c.onlostpointercapture=e=>end(e,true);
 pinchZoom(d,c,{
  scale:()=>z,zoom:(v,p)=>zoom(v,p.x,p.y),
  pan:(x,y)=>{if(!gesture){center(cx+x/z,cy+y/z);tools()}},
  cancel:()=>{if(gesture)end({pointerId:gesture.id},true)}
 });
 function remove(){
  if(!current()||gesture)return;
  record(state());areas.splice(selected,1);selected=Math.min(selected,areas.length-1);pan=false;choose()
 }
 function undo(){sliding=false;if(past.length&&!gesture)restore(past.pop())}
 c.onkeydown=e=>{
  if(gesture)return;
  const step=(e.shiftKey?.005:.0025)/z;
  const p={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();return}
  if(e.key==='Enter'){e.preventDefault();record(state());addBox(cx,cy);pan=false;choose();return}
  if(!p)return;e.preventDefault();
  const [x,y]=p,a=current();
  if(pan||!a){center(cx+x*.04/z,cy+y*.08/z);tools();return}
  if(!e.repeat)record(state());
  if(e.shiftKey){a.w=clamp(a.w+x*step,.006/z,1);a.h=clamp(a.h+y*step*2,.012/z,1-a.y)}
  else{a.x=mod(a.x+x*step);a.y=clamp(a.y+y*step*2,0,1-a.h)}
  choose()
 };
 // The button is switched off when nothing is selected, so the keyboard goes back to the photo.
 el('spRemove').onclick=()=>{remove();c.focus({preventScroll:true})};el('spUndo').onclick=undo;
 el('spPan').onclick=()=>{pan=!pan;tools()};
 el('spMinus').onclick=()=>zoom(z/1.5);el('spPlus').onclick=()=>zoom(z*1.5);
 el('spFit').onclick=()=>{if(!gesture){cx=cy=.5;z=1;tools()}};
 function compare(on){
  if(!isOpen()||gesture||!lastPreview?.linesBefore||comparing===on)return;
  comparing=on;mark('spBefore',on);lines=on?lastPreview.linesBefore:lastPreview.lines;report();refresh()
 }
 peek(el('spBefore'),()=>comparing,compare);
 el('spAuto').onchange=e=>{record(state());limit=e.target.checked?180:0;view.anchor=lastPreview.now.angle;choose()};
 el('spTurn').onclick=()=>{record(state());choose();c.focus({preventScroll:true})};
 // Moving the front by hand means that it stays exactly there.
 function slide(id,set){
  el(id).oninput=e=>{
   if(!sliding){record(state());sliding=true}
   set(+e.target.value);
   if(!job)job=requestAnimationFrame(()=>{job=0;if(isOpen())sync()})
  };
  onRest(el(id),()=>{sliding=false})
 }
 const tilt=(key,v)=>{view.held=areas.length?holdFront(lastPreview.now.angle):null;view[key]=v};
 slide('spFront',v=>{view.anchor=v;if(areas.length)limit=0});slide('spPitch',v=>tilt('p',v));slide('spRoll',v=>tilt('r',v));
 el('spLevel').onclick=()=>{record(state());view={anchor:0,p:0,r:0,held:null};limit=180;sync()};
 function close(ok){
  if(!isOpen()||(gesture&&ok))return;
  const cb=apply;apply=null;gesture=null;lastPreview=null;comparing=false;
  cancelAnimationFrame(frame);cancelAnimationFrame(job);frame=job=0;sliding=false;
  g.clearRect(0,0,W,H);if(photo)photo.width=1;photo=null;
  const output=copy(areas);areas=[];past=[];lines=[];d.close();if(ok)cb(output,limit,view)
 }
 async function leave(){
  if(!isOpen()||asking)return;
  if(draft()===opened){close(false);return}
  asking=true;const answer=await askToSave();asking=false;
  if(answer!=='stay')close(answer==='save')
 }
 el('spCancel').onclick=el('spClose').onclick=leave;
 el('spApply').onclick=()=>close(true);
 d.oncancel=e=>{if(e.cancelable){e.preventDefault();leave()}};
 d.onclose=()=>{if(apply){d.showModal();if(!justAsked())leave()}};
 document.addEventListener('keydown',e=>{
  if(isOpen()&&!el('ask').open&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
 });
 function open(input,range,onCommit){
  if(isOpen()||!app.smallSource)return;
  apply=onCommit;areas=copy(input);limit=range;view=currentView();selected=areas.length?0:-1;opened=draft();
  pan=false;z=1;cx=cy=.5;
  photo=toCanvas(app.smallSource);
  d.showModal();for(const e of d.querySelectorAll('.dbody,.dphoto,.dside'))e.scrollTop=0;sync();
  c.focus({preventScroll:true})
 }
 return {open,isOpen}
})();
