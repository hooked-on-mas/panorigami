import {askToReplace} from './ask.js';
import {ballMax} from './ball.js';
import {makeTexture, sampler, toCanvas} from './draw.js';
import {photoEditor} from './editor.js';
import {exportPDF, exportPhotos} from './export.js';
import {renew} from './focus.js';
import {isolate, language, preferredLanguage, setLanguage, t} from './i18n.js';
import {LANDING, landing, rising} from './landing.js';
import {closeLanguages, isChoosing, setupLanguages, showCurrent} from './language-picker.js';
import {drawOptionPictures} from './option-pictures.js';
import {cuttingOut} from './opening.js';
import {isPhotoPaper, other, otherPapers, paperCode, paperLabel, papers, pickPaper, placePaper, savedPaper} from './paper.js';
import {pinchZoom} from './pinch.js';
import {holdFront, minutes, netFor, planFor, rebuild} from './plan.js';
import {ballSize, ballSizes, checkLine, degrees, findRegion, firmPaper, inches, length, matSquare, number, percent, pickUnit, regionName, scaleMark, unitNames, usualBall} from './region.js';
import {guideRanges, rangeText} from './route.js';
import {makeSample} from './sample.js';
import {BESIDE, LEAST, LOWEST, drawRoom, printing} from './scene.js';
import {subjectPicker} from './seam-picker.js';
import {setupSent} from './sent.js';
import {sheet} from './sheet.js';
import {counts, cutLetter, faceCount} from './solids.js';
import {app, backOn, dims, formatName, isPoly, keyCount, leaves, pages, support} from './state.js';
import {drawUnfold, drawUnwrap} from './unfold.js';
import {DEG, PI, TAU, calm, canvas, cc, clamp, context, el, line, narrow, onRest, path, ss} from './util.js';
import {drawSeamNumbers, projectBall, projectPaper, seeCore, viewOf} from './view3d.js';

// The model stands on a desk in a room, and a photo that is chosen goes through the printer there.
// false brings back the plain cutting mat, where the photo is only printed and folded.
const ROOM=true;
const model=el('model'),strip=el('strip'),desk=el('desk'),file=el('file');
const SOLIDS=['cube','dodeca','ico','paper','soccer','geo'];
const dialogActive=()=>photoEditor.isOpen()||subjectPicker.isOpen()||el('sent').open;
// The value of a slider, which is also read aloud with its unit.
const tell=(input,out,text)=>{el(out).textContent=text;el(input).setAttribute('aria-valuetext',text)};
const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;return o};
const press=(id,on)=>el(id).setAttribute('aria-pressed',String(on));
// A row of buttons of which one is on.
const choose=(id,value)=>{for(const b of el(id).children)b.setAttribute('aria-pressed',String(b.dataset.value===value))};
const pickFrom=(id,pick)=>{el(id).onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.value)}};
// How high the model is at most when it closes, by the height of its middle when it stands.
const HOP=.27;
let paperZoom=1,view={z:1,x:0,y:0},aim=view,gliding=0,stood=null;
// Where the reader is: turn to the right of the model, and tip above it. yaw and pitch are how the model is seen from there.
const front=()=>({turn:0,tip:app.mode==='ball'?10*DEG:LOWEST}),MOST=70*DEG;let seat={turn:0,tip:LOWEST};
// bound: where a turn that is on its way will end. posed: angles that the page has chosen, with the ones before them.
// tilted: how a solid was tilted before the ball, which always stands upright, took its place. left: the view before
// the languages were opened.
// sized: whether the things that tell the size are on the desk. They come with the choice of the shape and stay.
// snip: where the scissors are while they cut out the net as the page opens. alone: whether the net has no sheet around it
// any more, until it is folded up. hop: how the finished model drops onto the desk, as landing.js tells it.
let bound=null,posed=null,tilted=0,left=null,sized=false,snip=null,alone=false,hop=null;
let step='photo',plans=[],yaw=0,pitch=0,spin=null,drag=null,raf=0,settle=0,playing=false,turning=false,printingNow=false,film='',run=0,goal=1,played=false,tilting=false;

// ---------- Photo

// Safari on older iPhones draws nothing on a canvas of more than 16.7 million pixels.
function setSource(img,w,h,name=''){
 const scale=Math.min(1,5760/w,2880/h),big=canvas(w*scale,h*scale),g=context(big);
 g.fillStyle='#fff';g.fillRect(0,0,big.width,big.height);g.imageSmoothingQuality='high';g.drawImage(img,0,0,big.width,big.height);
 const small=canvas(Math.min(big.width,2048),Math.min(big.height,1024)),m=context(small);
 m.imageSmoothingQuality='high';m.drawImage(big,0,0,small.width,small.height);
 app.source=makeTexture(big);app.smallSource=makeTexture(small);app.sourceRevision++;app.demo=!name;
 photoEditor.replace(app.source,app.smallSource);big.width=small.width=1;
 for(const face of app.net?.faces||[]){face.texSource=null;face.tex=null}
 el('filename').textContent=name;el('status').textContent=name&&w<1500?t('photo.small'):'';
 app.anchorAngle=app.offset=app.vertical=app.tilt=0;app.protectedAreas=[];app.allowedTurn=180;app.held=null;app.page=0;
 homeView();update()
}
const fail=(key,vars)=>{el('status').textContent=t(key,vars)};
async function load(f){
 if(app.busy||app.loading||!f||dialogActive()||el('ask').open)return;
 closeLanguages(true);goTo('photo');
 if(!/\.(jpe?g|png|webp)$/i.test(f.name)&&!/^image\/(jpeg|png|webp)$/i.test(f.type)){fail('error.type');return}
 if((photoEditor.edited()||app.protectedAreas.length)&&!await askToReplace())return;
 app.loading=true;document.body.classList.add('busy');fail('photo.loading');
 const url=URL.createObjectURL(f);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
  const w=img.naturalWidth,h=img.naturalHeight;
  if(w<2||h<1||Math.abs(w/h-2)>.02){fail('error.ratio',{w,h});return}
  setSource(img,w,h,f.name);app.photoBytes=f.size;if(app.flat)show(false);
  presentPhoto()
 }catch{fail('error.read')}
 finally{URL.revokeObjectURL(url);app.loading=false;document.body.classList.remove('busy')}
}
// Photo, sheet, globe: what this page is for, told with the sample.
function drawFlow(){
 const s=app.smallSource,small=(id,c)=>{const o=el(id),g=context(o);g.clearRect(0,0,o.width,o.height);g.imageSmoothingQuality='high';g.drawImage(c,0,0,o.width,o.height)};
 small('flow0',toCanvas(s));
 small('flow1',sheet(3,0,false,false));
 projectPaper(el('flow2'),-12*DEG,12*DEG,sampler(s,app.offset),el('flow2').width*.5*app.net.S/app.net.radius)
}
// The whole photo with the front marked. Dragging the mark turns the globe.
function drawStrip(){
 const g=context(strip),W=strip.width,H=strip.height,mid=W*(.5+app.offset/360);
 const im=g.createImageData(W,H),sample=sampler(app.smallSource,app.offset);
 for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4)
  sample(im.data,i,(x+.5-mid)*TAU/W,(H/2-y-.5)*PI/H);
 g.putImageData(im,0,0);
 if(app.demo)return;
 if(app.vertical||app.tilt||el('level').open)for(const [col,w] of [['#0006',4],['#fff',2]])line(g,0,H/2,W,H/2,col,w,[13,7]);
 if(app.offset!==app.anchorAngle){
  const x=W*(.5+app.anchorAngle/360);line(g,x,0,x,H,'#ffd21f',3,[9,7])
 }
 const text=t('photo.front');g.font='700 24px '+getComputedStyle(document.body).fontFamily;
 const w=g.measureText(text).width+24;
 for(const x of [mid-W,mid,mid+W]){
  if(x<-w||x>W+w)continue;
  line(g,x,0,x,H,'#0007',6);line(g,x,0,x,H,'#ffd21f',3);
  g.fillStyle='#ffd21f';g.fillRect(x-w/2,0,w,38);path(g,[[x-9,38],[x+9,38],[x,50]]);g.fill();
  g.fillStyle='#1d1d1b';g.direction=document.documentElement.dir;g.textAlign='center';g.textBaseline='middle';g.fillText(text,x,20)
 }
}
function align(v){
 if(app.busy||app.demo)return;
 app.anchorAngle=clamp(Math.round(v),-180,180);app.held=null;realign()
}
function realign(){
 app.sourceRevision++;seat=front();yaw=0;pitch=app.mode==='ball'?10*DEG:ROOM?LOWEST:0;update(true)
}

// ---------- Preview

const home=()=>({yaw:app.mode==='ball'?0:app.mode==='cube'?-23*DEG:-12*DEG,pitch:app.mode==='ball'?10*DEG:ROOM?LOWEST:12*DEG,seat:front()});
function homeView(){
 cancelAnimationFrame(gliding);gliding=0;view=aim={z:1,x:0,y:0};zoomUI();
 spin=posed=left=null;tilted=0;({yaw,pitch,seat}=home())
}
// Shows the model from an angle that suits what is asked for, until the next step.
function pose(to){posed={...to,back:isPosed()?posed.back:{yaw,pitch}};({yaw,pitch}=to)}
const isPosed=()=>posed&&yaw===posed.yaw&&pitch===posed.pitch;
// Another step, shape or size is seen from where the one before it was seen, as large and as far open.
function sameView(change){
 if(turning&&bound)({yaw,pitch,seat}=bound);
 if(isPosed())({yaw,pitch}=posed.back);
 posed=null;
 const open=playing||film||app.flat?0:app.progress,by=spin;
 change();
 if(open&&!app.flat){app.progress=open;spin=by&&[by[0],app.mode==='ball'?0:by[1]];motionUI();refresh()}
}
// Moves the reader around the model, who sees another side of it then. A model that has been tilted by hand stays
// tilted toward the reader.
function sitAt(turn,tip){
 turn=clamp(turn,-MOST,MOST);tip=clamp(tip,3*DEG,80*DEG);
 yaw+=turn-seat.turn;pitch=app.mode==='ball'?tip:clamp(pitch+tip-seat.tip,-PI/2,PI/2);seat={turn,tip}
}
const moved=()=>Math.hypot(seat.turn,seat.tip-front().tip);
// Takes the reader to another place, and the model to these two angles.
async function glide(to,a,b){
 const {turn,tip}=seat,by=Math.atan2(ss(yaw-a),cc(yaw-a)),lean=pitch;
 pauseMotion();
 if(!calm()&&ROOM&&!app.flat){
  turning=true;bound={yaw:a,pitch:b,seat:to};
  if(!await during(450,k=>{
   const q=k*k*(3-2*k);
   seat={turn:turn+(to.turn-turn)*q,tip:tip+(to.tip-tip)*q};yaw=a+by*(1-q);pitch=lean+(b-lean)*q;
   // Where a picture takes too long, it is drawn smaller until the reader has arrived.
   drawModel(heavy)
  }))return;
  turning=false;bound=null
 }
 seat=to;yaw=a;pitch=b;motionUI();refresh()
}
// One square of the mat is always 1 cm (half an inch in the US) of paper, at whatever size the model is drawn.
function setMat(pxPerMm){
 desk.style.setProperty('--square',(pxPerMm*matSquare().mm).toFixed(2)+'px');
 const [long,name]=scaleMark(pxPerMm,96);desk.style.setProperty('--mark',(pxPerMm*long).toFixed(1)+'px');
 if(el('matUnit').textContent!==name)el('matUnit').textContent=name
}
// While the model is partly open, turning it by hand is kept in `spin`: the way it opens starts from yaw and pitch.
function rest(){if(spin){yaw+=spin[0];pitch=clamp(pitch+spin[1],-PI/2,PI/2);spin=null}}
// While a language is chosen, the map globe is turned instead: {yaw, pitch, lift}. lift is 1 when it floats
// just above the desk, where it can turn any way without bumping up and down.
let mapView=null;
// When the map is gone, the reader goes back to where they were.
function goBack(){
 if(!left||isChoosing())return false;
 const {at,seat,yaw,pitch}=left;left=null;aimAt(at.z,at.x,at.y);glide(seat,yaw,pitch);return true
}
function standMap(view){
 mapView=view;
 if(!view&&goBack())return;
 if(ROOM&&!app.flat&&isPoly()){const css=model.offsetWidth||600;standInRoom(css*.474/app.net.radius,css)}
}
let heavy=false;
function drawModel(fast=false,blank=false){
 const since=performance.now();
 if(!app.progress)rest();
 const css=model.offsetWidth||600,close=clamp(view.z,1,3);
 const size=Math.round(fast?410*Math.min(close,app.mode==='ball'?1.4:2):app.progress>0?clamp(css*(playing?1:close),400,playing?676:1200):clamp(css*devicePixelRatio*close,500,close>1?1400:1100));
 if(model.width!==size)model.width=model.height=size;
 const fine=close>1.5&&!fast&&!playing,sample=sampler(fine?app.source:app.smallSource,app.offset);let scale;
 if(app.mode==='ball'){
  scale=size*.388/(app.diameter/2);
  if(app.progress>0)scale=drawUnwrap(model,app.ball,app.progress,yaw,pitch,sample,blank,spin)||scale;
  else projectBall(model,yaw,pitch,sample,app.ball.gores)
 }else if(app.progress>0)scale=drawUnfold(model,app.net,app.progress,yaw,pitch,sample,blank,spin,step==='build'?{region:guideRanges()[app.stage-1]}:null,alone);
 else{
  scale=size*.474/app.net.radius;
  projectPaper(model,yaw,pitch,sample,(fast?210:size*.5)*app.net.S/app.net.radius,app.net,fine);
  if(app.cutaway)seeCore(model,yaw,pitch);
  else if(step==='build')drawSeamNumbers(model,yaw,pitch,guideRanges()[app.stage-1])
 }
 if(!fast)heavy=performance.now()-since>45;
 // Behind a flat sheet the mat keeps the scale of the sheet.
 if(app.flat)return;
 stood=[scale*css/size,css];placeRoom()
}
function placeRoom(){if(stood&&!app.flat)setMat(stood[0]*(ROOM?standInRoom(...stood)*view.z:1))}
// How the sheets lie on the desk when the model is flat.
function sheetPlan(){
 const net=app.mode==='ball'?{W:app.ball.w||app.ball.W,H:app.ball.h||app.ball.H,count:app.ball.sheets.length}:app.net;
 const places=drawUnfold.layout(net,1,1).points,reach=i=>Math.max(...places.map(p=>Math.abs(p[i])))*2;
 return {W:net.W,H:net.H,places,width:reach(0)+net.W,depth:reach(1)+net.H}
}
// The photo as the computer on the desk shows it.
let screenPhoto=null,screenOf=null;
function onScreen(){
 if(screenOf!==app.smallSource){screenOf=app.smallSource;screenPhoto=canvas(700,350);context(screenPhoto).drawImage(toCanvas(screenOf),0,0,700,350)}
 return screenPhoto
}
// Puts the desk under the model. The room keeps still while the model itself is turned by hand: a room that
// swings up and down with it makes people dizzy. Returns how much smaller the model is shown to leave some room around it.
function standInRoom(perMm,css){
 const flat=drawUnfold.ease(.025,.9,app.progress),ball=app.mode==='ball',seen=seat.tip,points=[],c=cc(seat.turn*(1-flat)),s=ss(seat.turn*(1-flat));
 const [byHand,nod]=spin||[0,0],around=mapView?mapView.yaw:yaw+byHand,lean=(mapView?mapView.pitch:pitch+nod)-seen;
 let height,radius,upright;
 if(ball){
  const r=app.diameter/2;height=upright=r*1.2085;radius=r;
  for(let i=0;i<24;i++){const x=cc(i*TAU/24),z=ss(i*TAU/24);points.push([.56*r*x,0,.56*r*z],[r*x,height,r*z],[r*.7*x,height+r*.7,r*.7*z],[r*.7*x,height-r*.7,r*.7*z])}
 }else{
  for(const f of app.net.faces)for(const [a,b,c] of f.space){
   const x=a*cc(around)-c*ss(around),z=a*ss(around)+c*cc(around);points.push([x,b*cc(lean)-z*ss(lean),b*ss(lean)+z*cc(lean)])
  }
  height=-Math.min(...points.map(p=>p[1]));if(mapView)height+=(app.net.radius-height)*mapView.lift;
  // As it stands without a hand on it: what lies next to it must not move while it is tilted.
  radius=Math.max(...app.net.faces.flatMap(f=>f.space.map(p=>Math.hypot(p[0],p[2]))));
  upright=-Math.min(...app.net.faces.flatMap(f=>f.space.map(p=>p[1])));
  // From the way the reader looks to the way the desk stands.
  for(const p of points){const [x,,z]=p;p[0]=x*c+z*s;p[1]+=height;p[2]=z*c-x*s}
 }
 const stage=el('stage'),fall=.31*css,sheets=sheetPlan(),half=desk.clientWidth/2/perMm;
 // Leaves room for the things that tell the size, unless the model is there to be looked at closely.
 const close=step==='build'||app.cutaway;
 const small=Math.min(close?.94:Math.min(clamp(1.05-css/1600,.7,.94),half/LEAST[0],stage.offsetHeight/perMm/LEAST[1]),Math.max(.58,half/(radius+BESIDE))),near=small+(1-small)*flat,drop=(1-near)*fall;
 const middle=(ball?-.063*(1-drawUnfold.ease(0,.25,app.progress)):0)*css*near;
 // Standing on an edge or a corner, the model is a little higher.
 const rise=(height-upright)*(1-flat)*cc(seen)*perMm*near;
 const {z,x,y}=view,zoom=Math.max(1,z);
 stage.style.setProperty('--near',(near*z).toFixed(4));stage.style.setProperty('--shift',x.toFixed(1)+'px');stage.style.setProperty('--drop',((drop-rise)*z+y).toFixed(1)+'px');stage.style.setProperty('--lying',flat.toFixed(3));
 if(hop){
  // Millimetres become pixels, counted from the middle of the stage. It rises as far as there is room above it.
  const px=perMm*near*z,floor=(drop+middle)*z+y+upright*cc(seen)*px,across=p=>p[0]*c-p[2]*s,a=cc(hop.roll),b=ss(hop.roll),side=Math.sign(hop.roll);
  const above=(stage.offsetTop+stage.offsetHeight/2+floor)/px/cc(seen)-Math.max(...points.map(p=>p[1])),up=hop.up*clamp(above,.2*upright,HOP*upright);
  // It leans on the outermost point that touches the desk on that side.
  const edge=side*Math.max(...points.filter(p=>p[1]<.5).map(p=>side*across(p))),on=x+edge*px;
  for(const p of points){const from=across(p),by=edge+(from-edge)*a+p[1]*b-from;p[1]=Math.max(0,p[1]*a-(from-edge)*b)+up;p[0]+=by*c;p[2]-=by*s}
  stage.style.setProperty('--hop',`translate(${on}px,${floor-up*cc(seen)*px}px) rotate(${hop.roll}rad) scale(${1+hop.squash/2},${1-hop.squash}) translate(${-on}px,${-floor}px)`)
 }else stage.style.removeProperty('--hop');
 // Going away, the camera steps back. Coming closer, it only enlarges the picture, as the model has no perspective either.
 if(film!=='pictures')drawRoom({cx:stage.offsetLeft+stage.offsetWidth/2+x,cy:stage.offsetTop+stage.offsetHeight/2+(drop+middle)*z+y,scale:perMm*near*z/zoom,zoom,pitch:seen,turn:seat.turn,home:front().tip,height:upright},
  {flat,radius,sheets,points,photo:onScreen(),reach:half/near,sized,snip});
 return near
}
const shownCount=()=>app.braceView?app.brace.count:app.keyView?keyCount():pages();
function drawSheet(fast=false){
 const count=shownCount(),box=el('sheets');app.page=clamp(app.page,0,count-1);
 const [w,h]=app.braceView?[app.brace.W,app.brace.H]:dims(app.format);
 const width=sheetWidth(w,h),c=sheet(fast?2:clamp(Math.ceil(width*devicePixelRatio/w),3,10),app.page,app.keyView,app.braceView),{scrollLeft,scrollTop}=box;
 c.style.width=width+'px';box.replaceChildren(c);box.scrollLeft=scrollLeft;box.scrollTop=scrollTop;setMat(width/w);
 el('pager').hidden=count<2;el('pnum').textContent=(app.page+1)+' / '+count
}
const sheetWidth=(w,h)=>{const box=el('sheets');return Math.min(box.offsetWidth,box.offsetHeight*w/h)*paperZoom};

// ---------- Zoom

// The model and its room are shown view.z times as large, with their middle x and y pixels aside. `aim` is where
// that is going, and stood is how the model was drawn last. The sheets have a zoom of their own.
const middle={x:.5,y:.5};
function zoomUI(){
 const now=app.flat?paperZoom:aim.z,[least,most]=app.flat?[1,8]:[.32,5];
 el('zoomer').hidden=!ROOM&&!app.flat;el('wholeView').hidden=app.flat?now===1:now===1&&!aim.x&&!aim.y;
 el('closer').disabled=now>=most;el('farther').disabled=now<=least
}
// `at` is the point of the picture, 0 … 1 across and down, that stays where it is.
function zoomModel(z,at=middle){
 if(!ROOM||film||app.busy||isChoosing())return;
 const stage=el('stage'),px=(at.x-.5)*stage.offsetWidth,py=(at.y-.5)*stage.offsetHeight,k=clamp(z,.32,5)/aim.z;
 aimAt(aim.z*k,px-(px-aim.x)*k,py-(py-aim.y)*k)
}
function aimAt(z,x,y){
 if(Math.abs(z-1)<.03)z=1;
 const most=Math.max(0,z-1)*model.offsetWidth*.55;
 aim={z,x:clamp(x,-most,most),y:clamp(y,-most,most)};el('tipDrag').hidden=true;zoomUI();
 if(gliding)return;
 let last=performance.now();
 const step=now=>{
  const k=calm()?1:1-Math.exp(-Math.max(1,now-last)/55),there=k===1||Math.abs(aim.z/view.z-1)<.003&&Math.hypot(aim.x-view.x,aim.y-view.y)<.6;last=now;
  view=there?aim:{z:view.z*(aim.z/view.z)**k,x:view.x+(aim.x-view.x)*k,y:view.y+(aim.y-view.y)*k};
  placeRoom();gliding=there?0:requestAnimationFrame(step);
  if(!there)return;
  clearTimeout(settle);settle=setTimeout(()=>{if(!playing&&!turning&&!drag&&!app.flat)refresh()},150)
 };
 gliding=requestAnimationFrame(step)
}
function zoomSheet(z,at=middle){
 const box=el('sheets'),c=box.firstElementChild;if(!c||app.busy)return;
 z=clamp(z,1,8);if(z<1.03)z=1;
 const b=box.getBoundingClientRect(),r=c.getBoundingClientRect(),px=b.left+at.x*b.width,py=b.top+at.y*b.height,u=clamp((px-r.left)/r.width,0,1),v=clamp((py-r.top)/r.height,0,1);
 paperZoom=z;box.classList.toggle('zoomed',z>1);
 if(z>1)box.tabIndex=0;else box.removeAttribute('tabindex');
 const [w,h]=app.braceView?[app.brace.W,app.brace.H]:dims(app.format),width=sheetWidth(w,h);
 c.style.width=width+'px';setMat(width/w);zoomUI();
 const n=c.getBoundingClientRect();box.scrollLeft+=n.left+u*n.width-px;box.scrollTop+=n.top+v*n.height-py;
 clearTimeout(settle);settle=setTimeout(()=>{if(app.flat)drawSheet()},150)
}
const zoomBy=k=>app.flat?zoomSheet(paperZoom*k):zoomModel(aim.z*k);
const zoomBack=()=>app.flat?zoomSheet(1):aimAt(1,0,0);

const redraw=fast=>app.flat&&!isChoosing()?drawSheet(fast):drawModel(fast);
export function refresh(fast=false){
 clearTimeout(settle);cancelAnimationFrame(raf);
 if(fast){raf=requestAnimationFrame(()=>redraw(true));settle=setTimeout(()=>redraw(false),190)}
 else redraw(false)
}

// ---------- Folding and unfolding

function motionUI(){
 if(!app.progress){rest();alone=false}
 el('unfold').value=Math.round(app.progress*1000);el('unfold').setAttribute('aria-valuetext',percent(app.progress));
 el('playIcon').setAttribute('d',playing?'M7 5h4v14H7ZM13 5h4v14h-4Z':'M8 5v14l11-7Z');
 const label=t(playing?'view.pause':'view.unfold');el('play').title=label;el('play').setAttribute('aria-label',label);
 const [a,b]=app.progress?spin||[0,0]:[yaw,pitch];
 el('straight').hidden=app.flat||playing||Math.abs(Math.sin(a))<.4&&Math.cos(a)>0&&Math.abs(b)<.3&&(app.progress>0||moved()<.2);
 el('inside').hidden=app.flat||app.progress>0||support()!=='cross';press('inside',app.cutaway)
}
export function pauseMotion(){
 // What moved was drawn small, and the bar below it may have another height now.
 if(playing){clearTimeout(settle);settle=setTimeout(()=>{if(!playing&&!turning&&!drag&&app.net)refresh()},60)}
 run++;playing=turning=false;bound=null;
 // Stopped while it is being cut out, the sheet is whole again.
 if(snip){snip=null;alone=false}
 // Stopped in the air, the model stands on the desk at once.
 if(hop){hop=null;placeRoom()}
 if(film){if(app.progress){app.progress=0;homeView()}setFilm('');refresh(true)}
 if(printingNow){printingNow=false;refresh(true)}
 motionUI()
}
function resetMotion(){spin=null;app.cutaway=false;app.progress=0;pauseMotion()}
function begin(){pauseMotion();clearTimeout(settle);cancelAnimationFrame(raf);app.cutaway=false;playing=true;motionUI()}
// Calls draw(0…1) for `time` ms. Resolves to false when something else has stopped the motion.
function during(time,draw=()=>{}){
 const mine=run;let last=0,spent=0;
 return new Promise(done=>{
  const tick=now=>{
   if(mine!==run){done(false);return}
   spent+=last?clamp(now-last,0,110):14;last=now;
   draw(Math.min(1,spent/time));
   if(spent<time)requestAnimationFrame(tick);else done(true)
  };
  requestAnimationFrame(tick)
 })
}
// Moves the paper to 0 (folded up) or 1 (flat). lift: whether the model rises at the end, to land() afterwards.
async function moveTo(to,speed=1,lift=false){
 // Flat sheets face the reader again. A shape that is folded up stays the way it has been turned.
 const from=app.progress,[a,b]=to&&spin?[Math.atan2(ss(spin[0]),cc(spin[0])),spin[1]]:[0,0],back=1000*Math.hypot(a,b)/PI;
 const there=await during(Math.max(1,back,Math.abs(to-from)*3600/speed),k=>{
  if(to&&spin){const left=1-drawUnfold.ease(0,1,k);spin=k<1?[a*left,b*left]:null}
  app.progress=from+(to-from)*k;if(lift)hop=rising(app.progress);drawModel();motionUI()
 });
 if(there){playing=false;motionUI()}
 return there
}
// The finished model drops onto the desk and bounces.
async function land(){
 playing=true;motionUI();refresh();
 if(!await during(LANDING,k=>{hop=landing(k);placeRoom()}))return false;
 playing=false;motionUI();return true
}
async function playMotion(){
 if(app.busy||app.loading||app.flat)return;
 if(playing){pauseMotion();return}
 // From the finished shape: open it, wait a moment, and fold it up again.
 const roundTrip=app.progress===0;
 if(roundTrip)goal=1;else if(app.progress===1)goal=0;
 begin();
 if(calm()){if(goal)spin=null;app.progress=goal;pauseMotion();refresh();return}
 if(!await moveTo(goal,1,!goal))return;
 if(roundTrip){
  playing=true;goal=0;motionUI();
  if(!await during(600)||!await moveTo(0,1,true))return
 }
 if(!goal&&!await land())return;
 refresh()
}
// Tells the style sheet which part of the film is on, so that the buttons over it are out of the way.
function setFilm(part){film=part;desk.dataset.film=part;el('skip').hidden=!part}
// From the photo to the model on the desk. `start` holds the acts that come first.
async function filmed(photo){
 // A hand that still turns the old model lets go of it.
 drag=null;
 if(calm())return true;
 el('tipDrag').hidden=true;begin();homeView();app.progress=1;goal=0;setFilm('pictures');motionUI();drawModel();
 const css=model.offsetWidth,perPixel=css/model.width,sheets=sheetPlan(),stage=el('stage');
 const scale=parseFloat(desk.style.getPropertyValue('--square'))/matSquare().mm,W=sheets.W*scale/perPixel,H=sheets.H*scale/perPixel;
 const images=sheets.places.map(([x,y])=>{
  const c=canvas(W,H);context(c).drawImage(model,model.width/2+x*scale/perPixel-W/2,model.height/2-y*scale/perPixel-H/2,W,H,0,0,c.width,c.height);return c
 });
 const end=()=>({at:[0,0,0],pitch:PI/2,scale,cx:stage.offsetLeft+stage.offsetWidth/2,cy:stage.offsetTop+stage.offsetHeight/2});
 for(const [time,draw] of printing(photo,onScreen(),sheets,images,end,sized))if(!await during(time,draw))return false;
 setFilm('folding');
 if(!await moveTo(0,1.8,true)||!await land()||!await turnIn(1,1600))return false;
 setFilm('');return true
}
// The page opens: the net is cut out of its sheet and folds up into the model, which lands on the desk.
async function cutAndFold(){
 if(calm())return true;
 app.progress=1;goal=0;alone=true;drawModel();
 const acts=cuttingOut(model,app.net,stood[0]*model.width/stood[1]),show=draw=>k=>{snip=draw(k);stood=[stood[0]*model.offsetWidth/stood[1],model.offsetWidth];placeRoom()};
 begin();show(acts[0][1])(0);
 for(const [time,draw] of acts)if(!await during(time,show(draw)))return false;
 snip=null;
 // The first bend shows at once, and the last one closes gently.
 if(!await during(1800,k=>{app.progress=.965*(1-k)**1.3;hop=rising(app.progress);drawModel();motionUI()})||!await land())return false;
 refresh();return true
}
// Turns the model into its place.
async function turnIn(turns,time){
 if(calm())return true;
 const end=yaw;turning=true;bound={yaw,pitch,seat};
 if(!await during(time,k=>{yaw=end+TAU*turns*(1-k*k*(3-2*k));drawModel()}))return false;
 turning=false;bound=null;yaw=end;motionUI();refresh();return true
}
const showHow=done=>{if(done&&step==='photo'&&!app.flat)el('tipDrag').hidden=false};
const presentPhoto=()=>(ROOM?filmed(toCanvas(app.smallSource)):printAndFold()).then(showHow);
// The photo is printed on the blank template, and the template folds up into the globe.
// Resolves to false when something has stopped it.
async function printAndFold(){
 if(calm())return true;
 begin();app.progress=1;goal=0;motionUI();
 const copy=blank=>{drawModel(false,blank);const c=canvas(model.width);context(c).drawImage(model,0,0);return c};
 const photo=copy(false),blank=copy(true),box=inked(blank),g=context(model);
 printingNow=true;
 const print=k=>{
  const W=model.width,y=box.top+(box.bottom-box.top)*k,u=W/100;
  g.clearRect(0,0,W,W);g.drawImage(blank,0,0);
  if(y>0){g.clearRect(0,0,W,y);g.drawImage(photo,0,0,W,y,0,0,W,y)}
  if(k===1)return;
  // The rail and the print head, which runs to and fro.
  const swing=Math.abs((k*7)%2-1),x=box.left+(box.right-box.left-9*u)*swing;
  g.fillStyle='#1d1d1b';g.fillRect(box.left-1.5*u,y-.6*u,box.right-box.left+3*u,1.2*u);
  g.fillStyle='#ffd21f';g.fillRect(x,y-2.4*u,9*u,4.8*u)
 };
 if(!await during(350)||!await during(1500,print)||!await during(400))return false;
 printingNow=false;return moveTo(0)
}
// The part of a picture that is not transparent.
function inked(c){
 const {width:w,height:h}=c,d=context(c).getImageData(0,0,w,h).data;
 let left=w,right=0,top=h,bottom=0;
 for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4)if(d[i]){
  if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;bottom=y
 }
 return {left,right:right+1,top,bottom:bottom+1}
}

// ---------- Panels

// Small pictures of each solid, made from the photo that is loaded.
let shapesKey='';
function drawShapes(){
 const key=[app.sourceRevision,app.offset,app.format,app.nSheets,language].join();
 if(step!=='shape'||key===shapesKey)return;
 shapesKey=key;
 const cards=[...SOLIDS,'ball'].map(m=>{
  const label=document.createElement('label'),input=document.createElement('input'),c=canvas(150),name=document.createElement('b'),note=document.createElement('small');
  input.type='radio';input.name='shape';input.value=m;input.checked=m===app.mode;input.onchange=()=>setMode(m);
  const sample=sampler(app.smallSource,app.offset);
  if(m==='ball'){projectBall(c,0,10*DEG,sample);name.textContent=t('ball')}
  else{
   const plan=netFor(planFor(m,1));
   projectPaper(c,m==='cube'?-23*DEG:-12*DEG,12*DEG,sample,75*plan.S/plan.radius,plan);
   name.textContent=t('faces',{n:faceCount[m]})
  }
  note.textContent=t('time',{n:minutes(m,app.nSheets>2&&m!=='ball'?counts[m]:Math.min(app.nSheets,2))});
  c.setAttribute('aria-hidden','true');label.append(input,c,name,note);return label
 });
 const box=el('shapes');renew(box,[box.querySelector('legend'),...cards])
}
function drawSizes(){
 const box=el('sizes').querySelector('div');
 renew(box,plans.map(p=>{
  const label=document.createElement('label'),input=document.createElement('input'),size=document.createElement('b'),note=document.createElement('small');
  input.type='radio';input.name='size';input.value=p.n;input.checked=p.n===app.nSheets;
  input.onchange=()=>{app.nSheets=p.n;app.page=0;sameView(update)};
  size.textContent=length(p.metrics.height);note.textContent=t('sheets',{n:p.n});
  label.append(input,size,note);return label
 }))
}
function drawOrder(){
 el('orderBox').hidden=el('howPaper').hidden=!isPoly();el('howBall').hidden=isPoly();
 if(!isPoly())return;
 renew(el('order'),guideRanges().map((s,i)=>{
  const b=document.createElement('button'),range=document.createElement('span');
  range.textContent=rangeText(s);b.append(range);
  if(s.title){const part=document.createElement('small');part.textContent=s.title;b.append(part)}
  b.setAttribute('aria-pressed',String(app.stage===i+1));
  b.onclick=()=>{
   app.stage=app.stage===i+1?0:i+1;
   if(app.keyView&&app.stage)app.page=Math.min(...app.net.edges.filter(e=>e.id>=s.start&&e.id<=s.end).map(e=>e.leaf));
   if(app.stage)pose(viewOf(s));
   resetMotion();updateControls();refresh()
  };
  return b
 }))
}
function seamSummary(){
 const n=app.protectedAreas.length,r=app.chosen.risk,out=el('protectResult');
 out.hidden=!n;out.classList.toggle('warn',r.cut>0);
 out.textContent=n?t(r.cut?'seams.left':'seams.clear',{n:r.cut}):'';
 // It pushes the sliders down, so it waits until they are let go.
 if(!tilting)el('turnFree').hidden=!app.canTurn
}
export function updateControls(){
 const sphere=app.mode==='ball',fmt=formatName();
 for(const s of document.querySelectorAll('[data-panel]'))s.hidden=s.dataset.panel!==step;
 for(const b of document.querySelectorAll('.steps button'))if(b.dataset.step===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
 document.body.dataset.step=step;document.body.classList.toggle('demo',app.demo);
 // photo
 el('pick').lastElementChild.textContent=t(app.demo?'photo.choose':'photo.change');el('pick').classList.toggle('main',app.demo);
 el('filename').hidden=el('photoTools').hidden=el('photo').hidden=app.demo;
 for(const id of ['lead','flow','photoHint','trySample'])el(id).hidden=!app.demo;
 el('openEdit').classList.toggle('set',photoEditor.edited());el('protect').classList.toggle('set',!!app.protectedAreas.length);
 el('pitchAdjust').value=app.vertical;tell('pitchAdjust','pitchValue',degrees(app.vertical));
 el('rollAdjust').value=app.tilt;tell('rollAdjust','rollValue',degrees(app.tilt));
 strip.setAttribute('aria-valuenow',app.anchorAngle);strip.setAttribute('aria-valuetext',degrees(app.anchorAngle));
 strip.setAttribute('aria-disabled',String(app.demo));seamSummary();
 // shape
 for(const i of document.querySelectorAll('input[name=shape]'))i.checked=i.value===app.mode;
 el('format').value=other?'other':app.format;el('otherRow').hidden=!other;el('otherPaper').value=other?other.where+':'+other.id:'';el('sizes').hidden=sphere;el('ballSetting').hidden=!sphere;
 el('diameter').max=ballMax(app.format);el('diameter').value=app.diameter;tell('diameter','dText',length(app.diameter));
 for(const b of el('ballSizes').children){b.hidden=+b.dataset.value>ballMax(app.format);b.setAttribute('aria-pressed',String(+b.dataset.value===app.diameter))}
 el('paperThick').hidden=sphere||isPhotoPaper(app.format);el('paperThick').textContent=t('paper.thick',{weight:isolate(firmPaper())});
 el('ballSheets').textContent=sphere?t('sheets',{n:leaves()}):'';
 // print
 el('setPaper').textContent=t('print.landscape',{paper:fmt});
 el('setDuplex').hidden=!backOn();el('setBorderless').hidden=!isPhotoPaper(app.format);
 el('pdf').textContent=t(app.demo?'print.samplePDF':'print.pdf');el('jpeg').textContent=t(pages()>1?'print.zip':'print.jpeg');
 el('tab').value=app.tabWidth;tell('tab','tabValue',length(app.tabWidth,{digits:1,fine:2}));
 el('foldRow').hidden=sphere;choose('fold',app.fold);choose('cutLine',app.hideCut?'none':'normal');
 el('withGuide').checked=app.withGuide;el('guideLabel').textContent=t('print.guide',{n:t('sheets',{n:keyCount()}).replaceAll(' ','\u00a0')});
 el('backInk').checked=app.backInk;el('core').checked=app.core;
 el('coreLabel').textContent=t(sphere?'core.ringUse':'core.crossUse');el('coreWhy').textContent=t(sphere?'core.ringWhy':'core.crossWhy');
 el('bracePDF').hidden=!app.core;el('bracePDF').textContent=t('core.pdf');
 // preview
 press('solid',!app.flat);press('flat',app.flat&&!app.keyView&&!app.braceView);press('key',app.keyView);press('braceTab',app.braceView);
 el('braceTab').hidden=!app.core;el('stage').hidden=app.flat;el('pages').hidden=!app.flat;
 el('movie').hidden=app.flat;zoomUI();
 if(!app.flat)el('pager').hidden=true;
 // Read aloud when it changes, unless a slider already says so.
 el('measure').ariaLive=document.activeElement?.type==='range'?'off':'polite';
 const now=t(sphere?'diameter':'size')+' '+isolate(length(sphere?app.diameter:app.net.height))+'　'+isolate(fmt)+'　'+t('sheets',{n:leaves()});
 if(el('measure').textContent!==now)el('measure').textContent=now;
 // next step
 const next={photo:'shape',shape:'print',print:'build'}[step];
 el('forward').parentElement.hidden=!next||step==='photo'&&app.demo;el('pdf').hidden=step!=='print';
 if(next){el('forward').textContent=t('next.'+next);el('forward').classList.toggle('main',step!=='print')}
 if(app.flat||step!=='photo')el('tipDrag').hidden=true;
 el('tipPlay').hidden=played||app.flat||step!=='shape';
 el('forward').dataset.next=next||'';
 drawShapes();drawOrder();motionUI();if(step==='photo')drawStrip();if(step==='print')drawOptionPictures()
}
function update(fast=false){
 resetMotion();plans=rebuild();
 if(app.stage>3)app.stage=0;
 drawSizes();updateControls();refresh(fast)
}
function show(flat,keys=false,braces=false){
 if(app.busy)return;
 if(paperZoom>1){paperZoom=1;el('sheets').classList.remove('zoomed');el('sheets').removeAttribute('tabindex')}
 app.flat=flat;app.keyView=keys;app.braceView=braces;app.page=0;resetMotion();updateControls();refresh()
}
// Each step shows the view that belongs to it. The other views stay one press away.
function goTo(next){
 if(app.busy||next===step||!app.net)return;
 const onward=el('forward').matches(':focus-visible');
 step=next;sized||=next==='shape';app.stage=0;el('saveStatus').textContent=el('keyStatus').textContent='';
 sameView(()=>show(next==='print'));el('panel').scrollTop=0;
 // Where the room fills a small window, the step comes into sight instead.
 if(narrow())scrollTo({top:innerHeight>500?0:desk.offsetTop+desk.offsetHeight,behavior:calm()?'auto':'smooth'});
 // After the last step there is no way onward, and the keyboard goes to the name of the step.
 if(onward&&el('forward').parentElement.hidden)document.querySelector('.steps [aria-current]').focus({preventScroll:true})
}
function setMode(next){
 if(next===app.mode||app.busy)return;
 sameView(()=>{
  const was=home(),untouched=Math.hypot(yaw-was.yaw,pitch-was.pitch,seat.turn,seat.tip-was.seat.tip)<.01;
  if(app.nSheets>2&&next!=='ball')app.nSheets=counts[next];
  if(next==='ball')tilted=pitch-seat.tip;
  else if(app.mode==='ball')pitch=clamp(seat.tip+tilted,-PI/2,PI/2);
  app.mode=next;app.stage=app.page=0;
  // As long as nobody has turned it, each shape is shown from its own best side.
  if(untouched)({yaw,pitch,seat}=home());else if(next==='ball')pitch=seat.tip;
  update()
 })
}

// ---------- Saving

async function save(kind,status){
 if(app.busy||app.loading||dialogActive())return;
 pauseMotion();app.busy=true;document.body.classList.add('busy');status.textContent=t('print.working');
 app.printKeys=kind==='keys';app.printBraces=kind==='core';
 try{
  await new Promise(r=>setTimeout(r,45));
  const blob=await (kind==='jpg'?exportPhotos():exportPDF()),link=document.createElement('a'),url=URL.createObjectURL(blob);
  link.href=url;
  link.download=['Panorigami',app.mode==='ball'?app.diameter+'mm':faceCount[app.mode]+cutLetter(app.net.pattern),
   paperCode(app.printBraces&&app.brace.format||app.format),{keys:'assembly',core:'core'}[kind],app.demo&&kind!=='core'?'sample':'']
   .filter(Boolean).join('-')+(kind==='jpg'?(pages()>1?'.zip':'.jpg'):'.pdf');
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
  status.textContent=t('print.saved');
  // What matters most when it is printed comes into sight now, as it stands far below the button.
  if(kind==='pdf'||kind==='core'){
   status.textContent+=(/^(ja|zh)/.test(language)?'':' ')+t('print.remember',{percent:isolate(percent(1))});
   el('howToPrint').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'})
  }
 }catch(e){console.error(e);status.textContent=t('error.save')}
 finally{app.printKeys=app.printBraces=app.busy=false;document.body.classList.remove('busy')}
}

// ---------- Events

file.onchange=()=>{const f=file.files[0];file.value='';if(f)load(f)};
el('pick').onclick=()=>file.click();
for(const e of ['dragenter','dragover'])document.addEventListener(e,v=>{v.preventDefault();if(!dialogActive())document.body.classList.add('dropping')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dropping')});
document.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('dropping');if(e.dataTransfer.files.length)load(e.dataTransfer.files[0])});
const stripAt=e=>{const r=strip.getBoundingClientRect();align(((e.clientX-r.left)/r.width-.5)*360)};
// A finger on the photo may only want to scroll the page. The front goes along once it moves sideways, or to where it taps.
let touched=null;
strip.onpointerdown=e=>{strip.setPointerCapture(e.pointerId);if(e.pointerType==='mouse')stripAt(e);else touched={x:e.clientX,y:e.clientY}};
strip.onpointermove=e=>{
 if(!strip.hasPointerCapture(e.pointerId))return;
 if(touched){
  const dx=Math.abs(e.clientX-touched.x),dy=Math.abs(e.clientY-touched.y);
  if(dx<8||dx<dy)return;
  touched=null
 }
 stripAt(e)
};
// A finger that only stops the page from gliding makes no click.
strip.onclick=e=>{if(touched)stripAt(e);touched=null};
strip.onpointercancel=()=>{touched=null};
strip.onkeydown=e=>{
 const d={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,PageDown:-15,PageUp:15}[e.key];
 if(d){e.preventDefault();align((app.anchorAngle+d+540)%360-180)}
};
// The front stays about where it is while the tilt changes. It only goes far when asked to.
for(const [id,key] of [['pitchAdjust','vertical'],['rollAdjust','tilt']]){
 el(id).oninput=e=>{
  if(app.busy||app.demo)return;
  tilting=true;app.held=app.protectedAreas.length?holdFront(app.offset):null;app[key]=+e.target.value;realign()
 };
 onRest(el(id),()=>{tilting=false;seamSummary()})
}
el('alignReset').onclick=()=>{if(!app.busy&&!app.demo){app.tilt=app.vertical=0;app.held=null;realign()}};
el('turnFree').onclick=()=>{if(!app.busy){app.held=null;realign();el('protect').focus()}};
el('level').ontoggle=drawStrip;
el('protect').onclick=()=>{
 if(app.busy||app.loading||dialogActive())return;
 pauseMotion();subjectPicker.open(app.protectedAreas,app.allowedTurn,(areas,limit,view)=>{
  app.protectedAreas=areas;app.allowedTurn=limit;app.anchorAngle=view.anchor;app.vertical=view.p;app.tilt=view.r;app.held=view.held;app.sourceRevision++;
  homeView();update()
 })
};
// The editor opens itself; the film must not go on behind it.
el('openEdit').addEventListener('click',()=>{if(film)pauseMotion()});
el('format').onchange=e=>{
 // The other sizes only open here. The paper stays until one of them is picked.
 if(e.target.value==='other'){el('otherRow').hidden=false;return}
 takePaper(e.target.value)
};
el('otherPaper').onchange=e=>{const [where,id]=e.target.value.split(':');takePaper(id,where)};
el('diameter').oninput=e=>{app.requestD=+e.target.value;sameView(()=>update(true))};
for(const b of document.querySelectorAll('.steps button'))b.onclick=()=>goTo(b.dataset.step);
el('forward').onclick=e=>goTo(e.currentTarget.dataset.next);el('trySample').onclick=()=>goTo('shape');

el('pdf').onclick=()=>save('pdf',el('saveStatus'));el('jpeg').onclick=()=>save('jpg',el('saveStatus'));
el('bracePDF').onclick=()=>save('core',el('saveStatus'));el('keyPDF').onclick=()=>save('keys',el('keyStatus'));
const toSheet=(page=0)=>{resetMotion();app.flat=true;app.keyView=app.braceView=false;app.page=page};
el('tab').oninput=e=>{app.tabWidth=+e.target.value;toSheet();update(true)};
pickFrom('fold',v=>{app.fold=v;toSheet();updateControls();refresh()});
pickFrom('cutLine',v=>{app.hideCut=v==='none';toSheet();updateControls();refresh()});
el('backInk').onchange=e=>{app.backInk=e.target.checked;toSheet(app.backInk?1:0);updateControls();refresh()};
el('withGuide').onchange=e=>{app.withGuide=e.target.checked};
el('core').onchange=e=>{app.core=e.target.checked;show(true,false,app.core)};

el('solid').onclick=()=>show(false);el('flat').onclick=()=>show(true);
el('key').onclick=()=>show(true,true);el('braceTab').onclick=()=>show(true,false,true);
el('play').onclick=()=>{played=true;el('tipPlay').hidden=true;playMotion()};
el('unfold').oninput=e=>{played=true;el('tipPlay').hidden=true;app.cutaway=false;app.progress=+e.target.value/1000;pauseMotion();goal=1;refresh()};
el('skip').onclick=()=>{homeView();pauseMotion();model.focus({preventScroll:true});el('tipDrag').hidden=step!=='photo'||app.flat};
el('straight').onclick=()=>{if(app.progress){spin=null;motionUI();refresh();return}tilted=0;glide(front(),0,app.mode==='ball'?10*DEG:ROOM?LOWEST:0)};
el('inside').onclick=()=>{app.cutaway=!app.cutaway;if(app.cutaway)pose({yaw:34*DEG,pitch:23*DEG});motionUI();refresh()};
const flip=by=>{app.page=(shownCount()+app.page+by)%shownCount();refresh()};
el('prev').onclick=()=>flip(-1);el('next').onclick=()=>flip(1);
el('closer').onclick=()=>zoomBy(1.4);el('farther').onclick=()=>zoomBy(1/1.4);el('wholeView').onclick=zoomBack;
// In a narrow window the wheel scrolls the page.
const scrolls=()=>!narrow();
pinchZoom(el('stage'),el('stage'),{scale:()=>aim.z,zoom:zoomModel,pan:(x,y)=>aimAt(aim.z,aim.x-x*el('stage').offsetWidth,aim.y-y*el('stage').offsetHeight),cancel(){drag=null},scrolls});
pinchZoom(el('sheets'),el('sheets'),{scale:()=>paperZoom,zoom:zoomSheet,pan(x,y){const box=el('sheets');box.scrollLeft+=x*box.offsetWidth;box.scrollTop+=y*box.offsetHeight},cancel(){},scrolls});
// The ball stands on its ring, so it only turns sideways.
function turnTo(a,b){
 const ball=app.mode==='ball';
 if(app.progress)spin=[a,ball?0:clamp(pitch+b,-PI/2,PI/2)-pitch];
 else{yaw=a;if(!ball)pitch=clamp(b,-PI/2,PI/2)}
}
// Whether the pointer is on the model itself, or close enough for a finger.
const probe=canvas(8);
function onModel({clientX,clientY,pointerType}){
 const b=model.getBoundingClientRect(),k=model.width/b.width,r=pointerType==='mouse'?2:12,g=probe.getContext('2d',{willReadFrequently:true});
 g.clearRect(0,0,8,8);g.drawImage(model,(clientX-b.left-r)*k,(clientY-b.top-r)*k,2*r*k,2*r*k,0,0,8,8);
 return g.getImageData(0,0,8,8).data.some((v,i)=>i%4===3&&v>20)
}
// Dragging the model turns the model. Dragging the room around it moves the reader. Open paper turns either way.
desk.onpointerdown=e=>{
 const top=e.pointerType==='mouse'&&e.target.matches('.top');
 if(app.busy||e.button||e.target!==model&&(!ROOM||app.flat||isChoosing()||e.target!==el('stage')&&!top))return;
 // Stopped halfway, the model is turned as it is. The film of a new photo and the one at the start end first.
 if((film||alone&&playing)&&app.progress){resetMotion();refresh(true)}else if(playing||turning)pauseMotion();
 const [a,b]=app.progress?spin||[0,0]:[yaw,pitch];
 el('tipDrag').hidden=true;e.preventDefault();model.classList.add('held');model.focus({preventScroll:true});model.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,a,b,id:e.pointerId,around:ROOM&&!app.progress&&!onModel(e)}
};
model.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const speed=3.2/(drag.around?model.offsetWidth:model.getBoundingClientRect().width);
 if(drag.around){sitAt(seat.turn-(e.clientX-drag.x)*speed,seat.tip+(e.clientY-drag.y)*speed);drag.x=e.clientX;drag.y=e.clientY;refresh(true);return}
 // Step by step, as the zoom may change on the way.
 drag.a-=(e.clientX-drag.x)*speed;drag.b+=(e.clientY-drag.y)*speed;drag.x=e.clientX;drag.y=e.clientY;
 turnTo(drag.a,drag.b);refresh(true)
};
model.onlostpointercapture=()=>{drag=null;motionUI();refresh()};
model.onblur=()=>model.classList.remove('held');
model.onkeydown=e=>{
 if({'+':1,'=':1,'-':1,'0':1}[e.key]&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();e.key==='0'?zoomBack():zoomBy(e.key==='-'?1/1.4:1.4);return}
 model.classList.remove('held');if(turning)pauseMotion();
 const d={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(!d||app.busy)return;
 e.preventDefault();if(playing)pauseMotion();
 if(e.shiftKey&&ROOM&&!app.progress){sitAt(seat.turn+d[0]*DEG*10,seat.tip+d[1]*DEG*10);motionUI();refresh();return}
 const [a,b]=app.progress?spin||[0,0]:[yaw,pitch];turnTo(a+d[0]*DEG*12,b+d[1]*DEG*12);motionUI();refresh()
};
{
 const box=el('sheets');let from=null,moved=false;
 box.onpointerdown=e=>{moved=false;from=paperZoom>1&&e.pointerType==='mouse'&&e.button===0?{x:e.clientX,y:e.clientY,left:box.scrollLeft,top:box.scrollTop}:null};
 box.onpointermove=e=>{
  if(!from)return;
  if(!(e.buttons&1)){from=null;return}
  const dx=e.clientX-from.x,dy=e.clientY-from.y;if(Math.hypot(dx,dy)>4)moved=true;
  if(moved){box.scrollLeft=from.left-dx;box.scrollTop=from.top-dy}
 };
 box.onpointerup=()=>{from=null};
 box.onclick=e=>{
  if(app.busy||moved||e.target.tagName!=='CANVAS')return;
  const b=box.getBoundingClientRect();zoomSheet(paperZoom>1?1:2.4,{x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height})
 }
}
new ResizeObserver(()=>{if(!playing&&app.net)refresh(true)}).observe(desk);

// ---------- Language

function takePaper(id,where){pickPaper(id,where);app.format=id;app.page=0;fillStock();sameView(update)}
const paperGroup=(title,options)=>{const g=document.createElement('optgroup');g.label=title;g.append(...options);return g};
const paperText=(...a)=>paperLabel(...a).filter(Boolean).map(isolate).join('　');
const usualGroups=()=>papers().map(([title,ids])=>paperGroup(t(title),ids.map(id=>option(id,paperText(id)))));
// The test print is made on the paper of the globe or another usual one.
function fillStock(){
 const box=el('proofStock'),now=box.value;box.replaceChildren(...usualGroups());
 if(other){
  [...box.querySelectorAll('option')].find(o=>o.value===other.id)?.remove();
  box.prepend(option(other.id,paperText(other.id,other.where,true)))
 }
 box.value=now
}
function fillPapers(){
 placePaper(app.format);fillStock();
 el('format').replaceChildren(...usualGroups(),option('other',t('paper.others')+'…'));
 const first=option('',t('paper.choose'));first.disabled=true;
 el('otherPaper').replaceChildren(first,...otherPapers().map(([where,ids])=>paperGroup(regionName(where),ids.map(id=>option(where+':'+id,paperText(id,where,true))))));
 el('ballSizes').replaceChildren(...ballSizes().map(d=>{
  const b=document.createElement('button');b.dataset.value=d;b.textContent=ballSize(d);b.onclick=()=>{app.requestD=d;sameView(update)};return b
 }));
 el('percent').textContent=percent(1);desk.style.setProperty('--bold',matSquare().bold);
 choose('unitPick',inches()?'inch':'cm');[...el('unitPick').children].forEach((b,i)=>{b.textContent=unitNames()[i]});
 const {label,mm,parts}=checkLine();el('rulerText').textContent=label;el('rulerWhy').textContent=t('print.ruler',{length:isolate(label)});
 el('rulerLine').setAttribute('d','M6 26H206'+Array.from({length:parts+1},(_,i)=>'M'+(6+200*i/parts)+(i%parts?' 19':' 14')+'V26').join(''))
}
function rewrite(){fillPapers();if(app.net){drawSizes();updateControls();refresh()}}
async function changeLanguage(code,remember){await setLanguage(code,remember);showCurrent();rewrite()}
pickFrom('unitPick',unit=>{if(!app.busy){pickUnit(unit);rewrite()}});
setupSent();
setupLanguages({
 change:code=>changeLanguage(code,true),
 isFlat:()=>app.flat,
 // The sheet that comes back may be in another language.
 closed(){if(app.flat)refresh();if(el('earth').hidden)goBack()},
 async foldUp(){
  if(app.progress&&!app.flat&&!calm()){begin();await moveTo(0,8)}
  if(!isChoosing())return;
  if(!left&&(aim.z!==1||aim.x||aim.y||moved()))left={at:aim,yaw,pitch,seat};
  if(aim.z!==1||aim.x||aim.y){cancelAnimationFrame(gliding);gliding=0;view=aim={z:1,x:0,y:0};zoomUI()}
  resetMotion();
  // The map is looked at from the front, and the room keeps still under it.
  if(moved())await glide(front(),yaw-seat.turn,clamp(pitch-seat.tip+front().tip,-PI/2,PI/2));
  if(!isChoosing())return;
  clearTimeout(settle);cancelAnimationFrame(raf);drawModel();return {yaw,pitch,stand:standMap}
 }
});

await setLanguage(preferredLanguage());findRegion();app.format=savedPaper();app.requestD=usualBall();
showCurrent();fillPapers();
desk.classList.toggle('room',ROOM);
{const s=makeSample();setSource(s,s.width,s.height);drawFlow()}
if(ROOM)cutAndFold().then(showHow);else printAndFold();
document.body.classList.add('ready')
window.countVisit?.();
