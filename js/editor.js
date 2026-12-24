import {askToSave, justAsked} from './ask.js';
import {exportPDF, exportPhotos} from './export.js';
import {makeTexture, toCanvas} from './draw.js';
import {isolate, t} from './i18n.js';
import {paperCode} from './paper.js';
import {pauseMotion, refresh, updateControls} from './main.js';
import {pinchZoom} from './pinch.js';
import {fitProofPreview, proofCode, proofOptions, proofSteps, proofTopics, proofWindow, readProofCode} from './proof.js';
import {percent} from './region.js';
import {app, dims} from './state.js';
import {autoPhoto, maskPhoto, tonePhoto} from './tone.js';
import {TAU, clamp, context, el, fill, onRest, path, peek} from './util.js';

// Photo-space edits are kept independently of the globe and of the camera.
export const photoEditor=(()=>{
 const modal=el('editor'),surface=el('editCanvas'),g=context(surface);
 const tones=['light','contrast','shadows','highlights','saturation','warmth','sharpness'];
 const neutral=()=>Object.fromEntries(tones.map(k=>[k,0]));
 const defaults=()=>({kind:'mosaic',shape:'rect',level:7});
 const blank=()=>({tone:neutral(),masks:[]});
 const copy=o=>JSON.parse(JSON.stringify(o)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const changed=s=>s.masks.length>0||tones.some(k=>s.tone[k]!==0);
 const mod=n=>n-Math.floor(n),status=text=>el('editStatus').textContent=text;
 const on=(id,v)=>el(id).setAttribute('aria-pressed',String(!!v));
 // One press each. The pictures above the sliders show what they do. `auto` depends on the photo.
 const presets={
  resetTone:{},autoTone:null,
  presetNatural:{light:6,shadows:16,highlights:-12,contrast:5,saturation:6,sharpness:12},
  presetVivid:{light:5,contrast:18,shadows:16,highlights:-16,saturation:23,sharpness:23},
  presetWarm:{light:2,contrast:10,shadows:9,highlights:-22,saturation:14,warmth:35,sharpness:10},
  presetMono:{contrast:17,shadows:12,highlights:-8,saturation:-100,sharpness:17}
 };
 let raw,thumb,applied=blank(),draft=blank(),selected=-1,tool=defaults();
 let older=[],newer=[],pending=null,gesture=null,session=false,working=false;
 const kinds={styleMosaic:'mosaic',styleBlur:'blur',styleCover:'cover'};
 let modeMask=false,pan=false,frames=true,comparing=false,auto=null;
 let cx=.5,cy=.5,z=1,baseCanvas,workCanvas,cachedTone='',toned,processed,drawId=0;
 // A crop lives in unrotated panorama space, just like the privacy masks.
 let modeProof=false,placed=false,trial=null,priorTrial=null,lastProof='',proofSerial=0,proofKey='',stock='';
 function trialStart(){
   const old=trial?.area;
   trial={base:copy(draft.tone),topic:trial?.topic??proofTopics.indexOf('mixed'),step:trial?.step??1,choice:0,
     area:old||{x:mod(cx-.105/z),y:clamp(cy-.155/z,0,1-.31/z),w:.21/z,h:.31/z}};
 }
 function openTrial(){
   if(working||gesture)return;finish();toTop();
   if(!trial||!same(proofOptions(trial)[trial.choice].tone,draft.tone))trialStart();
   modeProof=true;modeMask=false;pan=false;frames=true;
   status('');sync()
 }
 function syncProof(){
   el('proofTools').hidden=!modeProof;
   on('tabProof',modeProof);el('savePanorama').hidden=modeProof;
   el('applyPhoto').textContent=modeProof?t('proof.apply',{n:trial.choice+1}):t('apply');
   if(!modeProof)return;
   el('proofStock').value=stock;
   el('proofTopic').value=String(trial.topic);el('proofStep').value=String(trial.step);
   const variants=proofOptions(trial);
   for(const [i,item] of variants.entries()){
    const b=el('choice'+i);on('choice'+i,trial.choice===i);
    el('choiceText'+i).textContent=item.title;b.title=item.detail;
    b.setAttribute('aria-label',(i+1)+' '+item.title+' '+item.detail)
   }
   if(!gesture&&!working)thumbProofs()
 }
 function thumbProofs(){
   const area=copy(trial.area);
   const key=JSON.stringify([area,trial.topic,trial.step,trial.base,draft.masks]);
   if(proofKey===key)return;
   const seq=++proofSerial;
   proofKey=key;
   const items=proofOptions(trial),masks=copy(draft.masks);
   const render=proofWindow(thumb,masks,area,420,300);
   for(let j=0;j<6;j++){
    const cv=el('trial'+j);context(cv).clearRect(0,0,cv.width,cv.height)
   }
   // Yield between variants so the editor can continue to accept gestures.
   let i=0;
   function next(){
    if(seq!==proofSerial||!session||!modeProof){if(seq===proofSerial)proofKey='';return}
    const im=render(items[i].tone);
    fitProofPreview(el('trial'+i),im);im.width=1;
    if(++i<6)requestAnimationFrame(next)
   }
   requestAnimationFrame(next)
 }
 function trialPick(i){
   if(!modeProof||!trial)return;
   action(()=>{trial.choice=i;draft.tone=copy(proofOptions(trial)[i].tone)})
 }
 function groupChange(){
   action(()=>{
    trial.topic=+el('proofTopic').value;trial.step=+el('proofStep').value;
    draft.tone=copy(trial.base);trial.choice=0
   })
 }
 function readTrial(){
   const data=readProofCode(el('proofCode').value);
   if(!data){status(t('proof.badCode'));return}
   action(()=>{
    Object.assign(trial,data,{choice:0});draft.tone=copy(data.base);
    el('proofReturn').open=false
   });
   status('')
 }
 // What a press at this point would do to the frame.
 function proofHit(p,e){
   const r=trial.area,rad=e.pointerType==='touch'?15:9,b=surface.getBoundingClientRect();
   const down={anchor:p,edit:'new'};
   let nearest=rad;
   for(const k of [-1,0,1]){
    const pts=corners({...r,x:r.x+k});
    for(let i=0;i<4;i++){
      const d=Math.hypot((pts[i].x-p.x)*b.width*z,(pts[i].y-p.y)*b.height*z);
      if(d<nearest){nearest=d;down.edit='resize';down.corner=i;down.anchor=pts[(i+2)%4]}
    }
   }
   if(down.edit==='new'&&mod(p.x-r.x)<=r.w&&p.y>=r.y&&p.y<=r.y+r.h)down.edit='move';
   return down
 }
 function proofDrag(t,p){
   const a=t.orig,u=t.anchor;
   if(t.edit==='move'){
     trial.area={...a,x:mod(a.x+p.x-t.p.x),y:clamp(a.y+p.y-t.p.y,0,1-a.h)}
   }else{
    const w=clamp(Math.abs(p.x-u.x),Math.max(.009/z,Math.min(.03,5/raw.w)),1);
    const h=clamp(Math.abs(p.y-u.y),Math.max(.018/z,Math.min(.06,5/raw.h)),1);
    trial.area={x:mod(p.x<u.x?u.x-w:u.x),y:clamp(p.y<u.y?u.y-h:u.y,0,1-h),w,h}
   }
   schedule()
 }
 function proofOverlay(w,h,left,top){
   const m=trial.area,K=clamp(w/(surface.getBoundingClientRect().width||700),1,6);
   const X=m.w*w*z,Y=m.h*h*z,y=(m.y-top)*h*z;
   g.save();
   for(const j of [-1,0,1]){
    const x=(m.x+j-left)*w*z;if(x+X<0||x>w)continue;
    for(const [col,l] of [['#1d1d1b',4],['#fff',1.7]]){g.strokeStyle=col;g.lineWidth=l*K;g.strokeRect(x,y,X,Y)}
    const L=Math.min(15*K,X*.27,Y*.27);
    for(const [a,b] of [[0,0],[0,1],[1,0],[1,1]]){
     const i=x+a*X,k=y+b*Y;
     for(const [col,l] of [['#203858',5],['#fff',2.7]]){
      g.strokeStyle=col;g.lineWidth=l*K;g.lineJoin='round';
      path(g,[[i+(a?-L:L),k],[i,k],[i,k+(b?-L:L)]],false);g.stroke()
     }
    }
   }
   g.restore()
 }
 function centerArea(){
  if(!trial||!modeProof||gesture)return;
  const ratio=trial.area;
  zoom(clamp(.79/Math.max(ratio.w,ratio.h),1,10));
  center(ratio.x+ratio.w/2,ratio.y+ratio.h/2);schedule()
 }
 async function printTrial(jpg){
   if(working||!session||!modeProof||gesture)return;
   finish();compare(false);workingUI(true);
   const area=copy(trial.area),stamp=proofCode(trial),topic=t('proof.'+proofTopics[trial.topic])+'　'+t('proof.'+proofSteps[trial.step]);
   const [W,H]=dims(stock),px=W>350?10:12,items=proofOptions(trial);
   const wait=()=>new Promise(resolve=>setTimeout(resolve,20));
   try{
    const render=proofWindow(raw,copy(draft.masks),area,Math.ceil(W*px/3),Math.ceil(H*px/2));
    for(let i=0;i<items.length;i++){
     status(t('print.working')+' '+isolate(i+1+' / 6'));await wait();
     items[i].image=render(items[i].tone)
    }
    const file=await (jpg?exportPhotos:exportPDF)({W,H,stamp,topic,area,items});
    const url=URL.createObjectURL(file),a=document.createElement('a');
    a.href=url;a.download='Panorigami-Proof-'+paperCode(stock)+'-'+stamp+(jpg?'.jpg':'.pdf');
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
    lastProof=stamp;el('proofCode').value=stamp;
    status(t('print.saved'))
   }catch(err){
    console.error(err);status(t('error.save'))
   }finally{for(const item of items)if(item.image)item.image.width=1;workingUI(false)}
 }
 el('tabProof').onclick=openTrial;
 for(let i=0;i<6;i++)el('choice'+i).onclick=()=>trialPick(i);
 el('proofStock').onchange=e=>{stock=e.target.value};
 el('proofTopic').onchange=el('proofStep').onchange=groupChange;
 el('proofPDF').onclick=()=>printTrial(false);el('proofJPG').onclick=()=>printTrial(true);
 el('proofRecall').onclick=readTrial;el('proofZoom').onclick=centerArea;
 el('proofCode').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();readTrial()}};

 const current=()=>draft.masks[selected]||null;
 const snap=()=>({draft:copy(draft),selected,trial:copy(trial)});
 const control=()=>current()||tool;
 const edited=()=>changed(applied);
 function clearBuffers(){
   cancelAnimationFrame(drawId);drawId=0;
   for(const c of [baseCanvas,workCanvas])if(c)c.width=1;
   baseCanvas=workCanvas=toned=processed=null;cachedTone='';
   g.clearRect(0,0,surface.width,surface.height)
 }
 function replace(big,small){
   clearBuffers();trial=priorTrial=null;stock=lastProof=proofKey='';el('proofCode').value='';raw=big;thumb=small;applied=blank();draft=blank();older=[];newer=[];auto=null
 }
 function invalidate(color=false){
   if(color)cachedTone='';
   processed=null;schedule()
 }
 function raster(){
   const tag=JSON.stringify(draft.tone);
   if(cachedTone!==tag){toned=tonePhoto(thumb,draft.tone);cachedTone=tag;processed=null}
   if(!processed){
    processed=maskPhoto(toned,draft.masks);
    if(processed!==thumb)workCanvas=toCanvas(processed,workCanvas)
   }
   return processed===thumb?baseCanvas:workCanvas
 }
 function schedule(){
   if(!session||drawId)return;
   drawId=requestAnimationFrame(()=>{drawId=0;if(session)draw()})
 }
 function begin(){if(comparing)compare(false);if(!pending)pending=snap()}
 function finish(){
   if(pending&&!same(pending.draft,draft)){
     older.push(pending);if(older.length>60)older.shift();newer=[];status('')
   }
   pending=null;historyUI()
 }
 function action(fn){
   if(working||gesture)return;
   compare(false);finish();begin();fn();finish();sync();invalidate()
 }
 function historyUI(){
  el('editUndo').disabled=!older.length&&!pending;
  el('editRedo').disabled=!newer.length||!!pending;
  const any=changed(draft);el('editCompare').disabled=!any;
  if(!any&&comparing){comparing=false;syncView();schedule()}
  for(const id in presets)on(id,looksLike(id));
 }
 const settings=id=>({...neutral(),...id==='autoTone'?auto??=autoPhoto(thumb):presets[id]});
 const looksLike=id=>(id!=='autoTone'||auto)&&same(draft.tone,settings(id));
 function restore(state){
   draft=state.draft;selected=state.selected;
   const old=trial;trial=state.trial;
   if(modeProof){
    if(!trial||!same(proofOptions(trial)[trial.choice].tone,draft.tone))trialStart();
    if(old)trial.area=old.area;
   }frames=true;sync();invalidate();status('')
 }
 function rewind(forward){
   if(working||gesture)return;finish();
   const from=forward?newer:older,to=forward?older:newer;
   if(!from.length)return;
   to.push(snap());restore(from.pop())
 }
 function select(i){
   selected=i;
   const m=current();if(m)tool={kind:m.kind,shape:m.shape,level:m.level}
 }
 function chooseToggle(k,v){
   if(working||gesture)return;
   tool[k]=v;frames=true;pan=false;
   if(current())action(()=>{current()[k]=v});else sync()
 }
 function preset(id){action(()=>{draft.tone=settings(id)})}
 // The photo in small with each preset, and a piece of it with each way to hide something.
 function drawLooks(){
   if(!session)return;
   const picture=id=>el(id).querySelector('canvas'),c=picture('resetTone'),m=context(c);
   m.imageSmoothingQuality='high';m.drawImage(baseCanvas,0,0,c.width,c.height);
   const tiny=makeTexture(c);
   for(const id in presets)if(id!=='resetTone')toCanvas(tonePhoto(tiny,{...settings(id),sharpness:0}),picture(id));
   const area={x:.4,y:.36,w:.2,h:.2};
   for(const id in kinds)fitProofPreview(picture(id),proofWindow(thumb,[{kind:kinds[id],shape:'rect',level:7,...area,x:.5,w:.1}],area,240,120)(neutral()));
   historyUI()
 }
 function syncTones(){
   for(const k of tones){
    const v=draft.tone[k],o=el('val_'+k);
    el('ed_'+k).value=String(v);fill(el('ed_'+k));o.textContent=(v>0?'+':'')+v;
   }
 }
 function syncView(){
   const dragging=gesture&&gesture.op==='pan';
   el('zoomRatio').textContent=percent(z);
   el('zoomIn').disabled=z>=10;el('zoomOut').disabled=z<=1;
   el('zoomFit').hidden=z===1&&cx===.5;
   el('handTool').hidden=!(modeMask||modeProof);el('proofZoom').hidden=!modeProof;on('handTool',pan);
   el('editBefore').hidden=!comparing;on('editCompare',comparing);
   el('editHint').hidden=!modeMask||draft.masks.length>0||pan||comparing||!!gesture;
   el('proofHint').hidden=!modeProof||placed||pan||comparing||!!gesture;
   surface.style.cursor=dragging?'grabbing':(modeMask||modeProof)&&!pan?'crosshair':'grab'
 }
 function syncMasks(){
  const list=el('areaList'),selectedTool=control(),focused=list.contains(document.activeElement),top=list.scrollTop;
  const rows=draft.masks.map((m,i)=>{
    const row=el('areaRow').content.firstElementChild.cloneNode(true),[choose,bin]=row.children,name=t('delete')+' '+(i+1);
    choose.firstChild.textContent=i+1;choose.lastChild.textContent=t('mask.'+m.kind);
    row.classList.toggle('on',i===selected);choose.setAttribute('aria-pressed',String(i===selected));choose.onclick=()=>pick(i);
    bin.title=name;bin.setAttribute('aria-label',name);bin.onclick=()=>remove(i);return row
  });
  list.replaceChildren(...rows);
  const row=rows[selected];
  if(row)list.scrollTop=clamp(top,row.offsetTop+row.offsetHeight-list.clientHeight,row.offsetTop);
  if(focused)(row?row.firstChild:el('addArea')).focus({preventScroll:true});
  el('areaNumber').hidden=!row;el('areaNumber').textContent=selected+1;
  for(const id in kinds)on(id,selectedTool.kind===kinds[id]);
  on('shapeRect',selectedTool.shape==='rect');on('shapeEllipse',selectedTool.shape==='ellipse');
  el('maskLevelRow').hidden=el('maskWarning').hidden=selectedTool.kind==='cover';
  el('maskLevel').value=selectedTool.level;fill(el('maskLevel'));el('levelRead').textContent=selectedTool.level
 }
 function sync(){
  syncProof();on('tabTone',!modeMask&&!modeProof);on('tabMask',modeMask);el('toneTools').hidden=modeMask||modeProof;el('maskTools').hidden=!modeMask;
  modal.dataset.mode=modeMask?'mask':modeProof?'proof':'tone';
  el('tabMask').textContent=t('edit.mask')+(draft.masks.length?' ('+draft.masks.length+')':'');
  syncTones();syncMasks();syncView();historyUI();schedule()
 }
 function center(x,y){cx=mod(x);cy=clamp(y,.5/z,1-.5/z)}
 function zoom(value,point={x:.5,y:.5}){
  if(gesture||working)return;
  const old=z;z=clamp(value,1,10);
  center(cx+(point.x-.5)*(1/old-1/z),cy+(point.y-.5)*(1/old-1/z));
  syncView();schedule()
 }
 function local(e){
  const box=surface.getBoundingClientRect();
  return {x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height}
 }
 function at(p){return {x:cx+(p.x-.5)/z,y:cy+(p.y-.5)/z}}
 function corners(m){
  return [{x:m.x,y:m.y},{x:m.x+m.w,y:m.y},{x:m.x+m.w,y:m.y+m.h},{x:m.x,y:m.y+m.h}]
 }
 function draw(){
  const w=surface.width,h=surface.height;
  const picture=comparing?baseCanvas:raster();
  g.clearRect(0,0,w,h);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  const left=cx-.5/z,top=cy-.5/z;
  for(let j=Math.floor(left);j<=Math.floor(left+1/z);j++)
   g.drawImage(picture,(j-left)*z*w,-top*z*h,z*w,z*h);
  if(modeProof&&!comparing){proofOverlay(w,h,left,top);return}
  if(!modeMask||!frames||comparing)return;
  const scale=clamp(w/(surface.getBoundingClientRect().width||700),1,6),numbers=[];
  for(const [i,m] of draft.masks.entries()){
   for(let k=-1;k<=1;k++){
    const x=(m.x+k-left)*w*z,y=(m.y-top)*h*z,W=m.w*w*z,H=m.h*h*z;
    if(x>w||x+W<0||y>h||y+H<0)continue;
    const active=selected===i;
    g.save();g.lineJoin='round';
    g.beginPath();if(m.shape==='ellipse')g.ellipse(x+W/2,y+H/2,W/2,H/2,0,0,TAU);else g.rect(x,y,W,H);
    g.strokeStyle='rgba(10,30,29,.66)';g.lineWidth=scale*2.7;g.stroke();
    if(!active)g.setLineDash([4*scale,4*scale]);
    g.strokeStyle=active?'#ffbd75':'white';g.lineWidth=scale*1.45;g.stroke();
    if(active)for(const p of corners({x,y,w:W,h:H})){
      g.beginPath();g.arc(p.x,p.y,scale*4.1,0,TAU);
      g.fillStyle='white';g.fill();g.strokeStyle='#994822';g.lineWidth=scale*1.3;g.stroke()
    }
    g.restore();
    // A frame across the edge of the photo shows on both sides; a sliver of it gets no number
    const r=scale*10,from=Math.max(x,0),to=Math.min(x+W,w);
    if(to-from>=Math.min(W,r*2)*.99)numbers.push([i,clamp(x+W/2,from+r,to-r),y>r*2.5?y-r*1.4:Math.min(y+H+r*1.4,h-r*1.2),r])
   }
  }
  // The same numbers as in the list, last, so that no frame covers them
  g.save();g.textAlign='center';g.textBaseline='middle';
  for(const [i,x,y,r] of numbers){
   g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=i===selected?'#ffd21f':'#fff';g.fill();g.strokeStyle='#1c1c19';g.lineWidth=r*.12;g.stroke();
   g.fillStyle='#1c1c19';g.font='700 '+r*1.25+'px sans-serif';g.fillText(i+1,x,y+r*.08)
  }
  g.restore()
 }
 // Use an unwrapped x while dragging, then fold the left endpoint into [0,1).
 function hit(p,e){
  const bounds=surface.getBoundingClientRect(),radius=e.pointerType==='touch'?13:8;
  if(current()&&frames)for(const k of [-1,0,1]){
    const m=current(),pts=corners({...m,x:m.x+k});
    const i=pts.findIndex(a=>Math.hypot((a.x-p.x)*z*bounds.width,(a.y-p.y)*z*bounds.height)<radius);
    if(i>=0)return {id:selected,op:'resize',corner:i,anchor:pts[(i+2)%4]}
  }
  const order=draft.masks.map((m,i)=>i).reverse();
  if(current())order.unshift(selected);
  for(const i of order){
   const m=draft.masks[i],dx=mod(p.x-m.x),dy=p.y-m.y;
   if(dx>m.w||dy<0||dy>m.h)continue;
   if(m.shape==='ellipse'&&Math.hypot(dx/m.w-.5,dy/m.h-.5)>.5)continue;
   return {id:i,op:'move',start:{...m}}
  }
  return null
 }
 // The mouse pointer says what a press would do here.
 function hover(e){
  if(gesture||pan||comparing||!modeMask&&!modeProof)return;
  const p=at(local(e)),h=modeMask?hit(p,e):proofHit(p,e),what=h&&(h.op||h.edit);
  surface.style.cursor=what==='resize'?h.corner%2?'nesw-resize':'nwse-resize':what==='move'?'move':'crosshair'
 }
 function pointerStart(e){
  if(working||gesture||e.button>1)return;
  e.preventDefault();finish();
  const q=local(e),p=at(q);
  const a={id:e.pointerId,px:e.clientX,py:e.clientY,q,p,cx,cy};
  if(!modeMask&&!modeProof||pan||comparing||e.button===1||e.shiftKey){
   gesture={...a,op:'pan'}
  }else if(modeProof){gesture={...a,op:'trial',orig:copy(trial.area),...proofHit(p,e)}}else{
   const found=hit(p,e);
   begin();frames=true;
   if(found){
    select(found.id);gesture={...a,op:found.op,anchor:found.anchor,start:found.start}
   }else{
    gesture={...a,op:'create',anchor:p};selected=-1
   }
  }
  surface.setPointerCapture(e.pointerId);sync()
 }
 function pointerMove(e){
   const t=gesture;if(!t){if(e.pointerType==='mouse')hover(e);return}
   if(t.id!==e.pointerId)return;
   const q=local(e),p=at(q),dx=p.x-t.p.x,dy=p.y-t.p.y;
   if(t.op==='pan'){
     center(t.cx-(q.x-t.q.x)/z,t.cy-(q.y-t.q.y)/z);schedule();return
   }
   if(!t.moved&&Math.hypot(e.clientX-t.px,e.clientY-t.py)<3)return;
   t.moved=true;
   if(t.op==='trial'){proofDrag(t,p);return}
   if(t.op==='move'){
    const m=current();m.x=mod(t.start.x+dx);m.y=clamp(t.start.y+dy,0,1-m.h)
   }else{
    const {x,y}=t.anchor,ex=clamp(p.x,x-1,x+1),ey=clamp(p.y,0,1);
    const minW=Math.min(.02,Math.max(2/raw.w,.003/z)),minH=Math.min(.04,Math.max(2/raw.h,.006/z));
    const w=clamp(Math.abs(ex-x),minW,1),h=clamp(Math.abs(ey-y),minH,1);
    if(t.op==='create'&&!current()){
      selected=draft.masks.push({...tool})-1
    }
    Object.assign(current(),{x:mod(ex<x?x-w:x),y:clamp(ey<y?y-h:y,0,1-h),w,h})
   }
   invalidate()
 }
 function pointerEnd(e,cancel=false){
  if(!gesture||e.pointerId!==gesture.id)return;
  const t=gesture;
  if(!cancel)pointerMove(e);
  gesture=null;
  if(surface.hasPointerCapture?.(e.pointerId))surface.releasePointerCapture(e.pointerId);
  if(t.op==='trial'){
    placed=placed||!cancel;
    if(cancel)trial.area=t.orig;
    else if(!t.moved&&t.edit==='new'){
     const w=Math.min(t.orig.w,.48/z),h=Math.min(t.orig.h,.66/z);
     trial.area={x:mod(t.p.x-w/2),y:clamp(t.p.y-h/2,0,1-h),w,h}
    }
    status('');sync();return
  }
  if(cancel&&pending){
    const a=pending;pending=null;restore(a);return
  }
  if(!cancel&&t.op==='create'&&!t.moved)place(t.p.x,t.p.y);
  if(t.op!=='pan')invalidate();finish();sync()
 }
 // A new area of the usual size around a point.
 function place(x,y){
  const w=.065/z,h=.13/z;frames=true;
  selected=draft.masks.push({...tool,x:mod(x-w/2),y:clamp(y-h/2,0,1-h),w,h})-1
 }
 // The next one is selected then, so that the controls always belong to a frame that is there.
 function remove(i=selected){
  if(!draft.masks[i])return;
  action(()=>{draft.masks.splice(i,1);select(Math.min(selected-(i<selected),draft.masks.length-1));frames=true})
 }
 // Without dragging: a new area in the middle of the view, a step aside for each one that is there already.
 function add(){
  let n=0;while(draft.masks.some(m=>Math.hypot(mod(m.x+m.w/2)-mod(cx+n*.075/z),m.y+m.h/2-cy)<.01/z))n++;
  pan=false;action(()=>place(cx+n*.075/z,cy))
 }
 function pick(i){
  if(working||gesture)return;
  finish();select(i);frames=true;pan=false;
  const b=current();if(z>1)center(b.x+b.w/2,b.y+b.h/2);
  sync()
 }
 // A tripod or a foot sits at the bottom edge, all the way around.
 function presetFloor(){
   action(()=>{
     pan=false;frames=true;z=1;cx=cy=.5;
     select(draft.masks.push({...tool,shape:'rect',x:0,y:.88,w:1,h:.12})-1)
   })
 }
 const toTop=()=>{for(const e of modal.querySelectorAll('.dbody,.dside'))e.scrollTop=0};
 function setTab(mask){
   if(gesture||working)return;
   status('');finish();toTop();modeProof=false;modeMask=mask;pan=false;frames=true;
   if(mask&&!current())select(draft.masks.length-1);sync()
 }
 function compare(val){
  if(working||gesture||comparing===val)return;
  comparing=val;syncView();schedule()
 }
 function show(){
   if(app.busy||app.loading||session||!raw)return;
   pauseMotion();draft=copy(applied);
   trial=copy(priorTrial);stock=app.format;modeProof=false;proofKey='';el('proofReturn').open=false;el('proofCode').value=lastProof;older=[];newer=[];pending=gesture=null;
   modeMask=false;pan=false;frames=true;comparing=false;select(-1);tool=defaults();
   z=1;cx=cy=.5;status('');
   baseCanvas=toCanvas(thumb);
   modal.showModal();session=true;for(const e of modal.querySelectorAll('.dbody,.dphoto,.dside'))e.scrollTop=0;el('toneLooks').scrollLeft=0;
   sync();el('tabTone').focus({preventScroll:true});
   requestAnimationFrame(()=>setTimeout(drawLooks))
 }
 function close(){
   if(working||!session)return;
   session=false;gesture=pending=null;proofSerial++;proofKey='';
   for(let i=0;i<6;i++){const c=el('trial'+i);context(c).clearRect(0,0,c.width,c.height)}comparing=false;
   clearBuffers();modal.close()
 }
 // Closing with changes asks first. Escape, the cross and the cancel button all come here.
 let asking=false;
 async function leave(){
   if(working||!session||asking)return;
   finish();
   if(same(draft,applied)){close();return}
   asking=true;const answer=await askToSave();asking=false;
   if(answer==='save')commit(false);else if(answer==='discard')close()
 }
 function workingUI(lock){
   working=lock;
   for(const b of modal.querySelectorAll('button,input,select'))b.disabled=lock;
   if(!lock)sync()
 }
 function fullTexture(){
   if(same(draft,applied))return app.source;
   const t=tonePhoto(raw,draft.tone);return maskPhoto(t,draft.masks,t!==raw)
 }
 // Derive every thumbnail from the final masked pixels, even for the smallest sheets.
 function smallTexture(t){
   if(t===raw)return thumb;
   if(t.w===thumb.w&&t.h===thumb.h)return t;
   const {w,h}=thumb,d=new Uint8ClampedArray(w*h*4);
   for(let y=0,j=0;y<h;y++){
    const y0=Math.round(y*t.h/h),y1=Math.round((y+1)*t.h/h);
    for(let x=0;x<w;x++){
      const x0=Math.round(x*t.w/w),x1=Math.round((x+1)*t.w/w);
      let r=0,g=0,b=0,n=(y1-y0)*(x1-x0);
      for(let row=y0;row<y1;row++)for(let i=(row*t.w+x0)*4,l=(row*t.w+x1)*4;i<l;i+=4){
       r+=t.d[i];g+=t.d[i+1];b+=t.d[i+2]
      }
      d[j++]=r/n;d[j++]=g/n;d[j++]=b/n;d[j++]=255
    }
   }
   return {w,h,d}
 }
 async function commit(saveJpg){
   if(working||gesture||!session)return;
   finish();compare(false);
   if(!saveJpg&&same(draft,applied)){priorTrial=copy(trial);close();return}
   workingUI(true);status(t('print.working'));
   try{
    await new Promise(resolve=>setTimeout(resolve,45));
    const full=fullTexture();
    if(saveJpg){
      const c=toCanvas(full);
      try{
       const data=await new Promise((ok,bad)=>c.toBlob(v=>v?ok(v):bad(new Error('JPEG')),'image/jpeg',.975));
       const url=URL.createObjectURL(data),a=document.createElement('a');
       a.href=url;a.download='Panorigami-Panorama-'+full.w+'x'+full.h+'.jpg';
       document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),90000);
       status(t('print.saved'))
      }finally{c.width=1}
    }else{
      const small=smallTexture(full);
      app.source=full;app.smallSource=small;applied=copy(draft);priorTrial=copy(trial);app.sourceRevision++;
      for(const f of app.net?.faces||[]){f.tex=f.texSource=null}
      workingUI(false);close();
      // Always repaint before any export. Keep orientation, stock, shape and assembly choices.
      updateControls();refresh()
    }
   }catch(err){
     console.error(err);if(session)status(t('error.photo'))
   }finally{if(working)workingUI(false)}
 }
 for(const k of tones){
   el('ed_'+k).oninput=e=>{
    if(working||gesture)return;
    begin();draft.tone[k]=+e.target.value;syncTones();invalidate(true);historyUI()
   };
   onRest(el('ed_'+k),finish);
   el('ed_'+k).ondblclick=()=>action(()=>{draft.tone[k]=0});
 }
 for(const id in presets)el(id).onclick=()=>preset(id);
 for(const id in kinds)el(id).onclick=()=>chooseToggle('kind',kinds[id]);
 el('tabTone').onclick=()=>setTab(false);el('tabMask').onclick=()=>setTab(true);
 for(const [id,k,v] of [['shapeRect','shape','rect'],['shapeEllipse','shape','ellipse']])
  el(id).onclick=()=>chooseToggle(k,v);
 el('maskLevel').oninput=e=>{
  if(working||gesture)return;
  const n=+e.target.value;tool.level=n;fill(e.target);el('levelRead').textContent=n;
  if(current()){begin();current().level=n;invalidate();historyUI()}
 };
 onRest(el('maskLevel'),finish);
 el('addArea').onclick=add;el('coverFloor').onclick=presetFloor;
 surface.onpointerdown=pointerStart;surface.onpointermove=pointerMove;
 surface.onpointerup=e=>pointerEnd(e);surface.onpointercancel=surface.onlostpointercapture=e=>pointerEnd(e,true);
 pinchZoom(modal,surface,{
  scale:()=>z,zoom,
  pan:(x,y)=>{if(!gesture&&!working){center(cx+x/z,cy+y/z);syncView();schedule()}},
  cancel:()=>{if(gesture)pointerEnd({pointerId:gesture.id},true)}
 });
 surface.onkeydown=e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(e.key==='Enter'&&modeMask&&!pan){e.preventDefault();action(()=>place(cx,cy));return}
  if(d){
    e.preventDefault();const m=current();
    if(modeMask&&m&&!pan&&!working&&!gesture){
     const step=(e.shiftKey?.005:.0025)/z;begin();
     if(e.shiftKey){m.w=clamp(m.w+d[0]*step,.006/z,1);m.h=clamp(m.h+d[1]*step*2,.012/z,1-m.y)}
     else{m.x=mod(m.x+d[0]*step);m.y=clamp(m.y+d[1]*step*2,0,1-m.h)}
     invalidate();historyUI()
    }else if(modeProof&&!pan&&!working&&!gesture){
     placed=true;const m=trial.area,unit=(e.shiftKey?.025:.005)/z;m.x=mod(m.x+unit*d[0]);m.y=clamp(m.y+unit*d[1]*2,0,1-m.h);sync()
    }else{center(cx+d[0]*.06/z,cy+d[1]*.12/z);syncView();schedule()}
   }
 };
 surface.onkeyup=()=>{if(pending&&!gesture)finish()};
 el('zoomIn').onclick=()=>zoom(z*1.5);el('zoomOut').onclick=()=>zoom(z/1.5);
 el('zoomFit').onclick=()=>{cx=cy=.5;zoom(1);surface.focus({preventScroll:true})};
 el('handTool').onclick=()=>{pan=!pan;syncView()};
 el('editUndo').onclick=()=>rewind(false);el('editRedo').onclick=()=>rewind(true);
 peek(el('editCompare'),()=>comparing,compare);
 document.addEventListener('keydown',e=>{
   if(!session||working||el('ask').open)return;
   if(e.target===el('proofCode'))return;const k=e.key.toLowerCase();
   if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')){e.preventDefault();rewind(e.shiftKey||k==='y')}
   else if((k==='delete'||k==='backspace')&&modeMask&&current()){e.preventDefault();if(!e.repeat)remove()}
 });
 modal.oncancel=e=>{if(e.cancelable){e.preventDefault();leave()}};
 // Browsers may close a dialog on Escape without letting the page stop it. Open it again and ask.
 modal.onclose=()=>{if(session){modal.showModal();if(!justAsked())leave()}};
 el('openEdit').onclick=show;el('editClose').onclick=el('editCancel').onclick=leave;
 el('applyPhoto').onclick=()=>commit(false);el('savePanorama').onclick=()=>commit(true);
 return {replace,isOpen:()=>session,edited}
})();
