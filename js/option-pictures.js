import {sampler} from './draw.js';
import {app} from './state.js';
import {DEG, PI, TAU, canvas, cc, context, dot, el, ss} from './util.js';
import {within} from './route.js';
import {axes, projectBall, projectPaper, seeCore, viewOf} from './view3d.js';

// What the print options change, first without the option, then with it. Two of them are shown on the
// globe that is on the mat.
const YAW=-24*DEG,PITCH=12*DEG,SIZE=184;

function globe(){
 const c=canvas(SIZE),sample=sampler(app.smallSource,app.offset);
 if(app.mode==='ball')projectBall(c,YAW,PITCH,sample,app.ball.gores);
 else projectPaper(c,YAW,PITCH,sample,SIZE*.5*app.net.S/app.net.radius);
 return c
}
function show(id,c,x=0,w=SIZE){
 const o=el(id),g=context(o);
 g.clearRect(0,0,o.width,o.height);g.drawImage(c,(o.width-w)/2+x,(o.height-SIZE)/2,w,SIZE);return g
}

// White paper along every joined edge.
function whiteSeams(c){
 const g=context(c),{A,X,Y}=axes(YAW,PITCH);
 g.save();g.beginPath();
 if(app.mode==='ball'){
  const n=app.ball.gores,r=SIZE*.388,cy=SIZE*.437;
  for(let i=0;i<n;i++){
   const lon=(i+.5)*TAU/n;let pen=false;
   for(let j=0;j<=24;j++){
    const lat=(j/24-.5)*PI,p=[ss(lon)*cc(lat),ss(lat),cc(lon)*cc(lat)];
    if(dot(p,A)<.02){pen=false;continue}
    g[pen?'lineTo':'moveTo'](SIZE/2+dot(p,X)*r,cy+dot(p,Y)*r);pen=true
   }
  }
 }else{
  const k=SIZE*.474/app.net.radius,pt=p=>[SIZE/2+dot(p,X)*k,SIZE/2+dot(p,Y)*k];
  for(const [e,m] of app.net.seams)if(dot(e.face.normal,A)>.02||dot(m.face.normal,A)>.02){g.moveTo(...pt(e.a));g.lineTo(...pt(e.b))}
 }
 g.lineCap='round';g.strokeStyle='#fff';g.lineWidth=2.5;g.stroke();g.restore();return c
}
// Two fingers press from the sides. Without a core the paper gives way.
function arrows(g,gap){
 const {width:w,height:h}=g.canvas,y=h*.5;
 g.fillStyle='#1d1d1b';
 for(const d of [-1,1]){
  const x=w/2+d*gap;
  g.beginPath();g.moveTo(x,y);g.lineTo(x+d*13,y-11);g.lineTo(x+d*13,y-4);g.lineTo(x+d*24,y-4);g.lineTo(x+d*24,y+4);g.lineTo(x+d*13,y+4);g.lineTo(x+d*13,y+11);g.closePath();g.fill()
 }
}
function squeezed(c){
 const o=canvas(SIZE),g=context(o),mid=SIZE/2;
 for(let y=0;y<SIZE;y++){
  const d=(y-mid)/(SIZE*.2),k=1-.42*Math.exp(-d*d);
  g.drawImage(c,0,y,SIZE,1,mid-mid*k,y,SIZE*k,1.5)
 }
 return o
}
// The band under the ball: folded over, or lined with cardboard.
function stand(c,firm){
 const o=canvas(SIZE),g=context(o),top=SIZE*.80,r=SIZE*.388,rx=r*.56;
 if(firm){
  g.drawImage(c,0,0);
  const cy=SIZE*.437+r*Math.sqrt(1-.56*.56)*cc(PITCH),h=r*.38*cc(PITCH),ry=rx*ss(PITCH);
  g.fillStyle='#d9a24f';g.strokeStyle='#1d1d1b';g.lineWidth=2;
  g.beginPath();g.ellipse(SIZE/2,cy+h*.55,rx*1.02,ry,0,0,PI);g.lineTo(SIZE/2-rx*1.02,cy+h*.2);g.ellipse(SIZE/2,cy+h*.2,rx*1.02,ry,0,PI,0,true);g.closePath();g.fill();g.stroke();
  return o
 }
 g.save();g.translate(SIZE/2,top);g.transform(1.18,0,-.35,.45,0,0);g.drawImage(c,0,top,SIZE,SIZE-top,-SIZE/2,0,SIZE,SIZE-top);g.restore();
 g.save();g.translate(SIZE*.49,SIZE*.437+SIZE*.04);g.rotate(-.16);g.beginPath();g.arc(0,0,r,0,TAU);g.clip();g.drawImage(c,-SIZE/2,-SIZE*.437);g.restore();
 return o
}
// One step of the assembly: the model as a press shows it, with the edges that are joined in it.
export function stepPicture(region){
 const c=canvas(SIZE),g=context(c),{yaw,pitch}=viewOf(region),{A,X,Y}=axes(yaw,pitch),k=SIZE*.474/app.net.radius,pt=p=>[SIZE/2+dot(p,X)*k,SIZE/2+dot(p,Y)*k];
 projectPaper(c,yaw,pitch,sampler(app.smallSource,app.offset),SIZE*.5*app.net.S/app.net.radius);
 g.beginPath();
 for(const [e,m] of app.net.seams)if(within(region,e.id)&&Math.max(dot(e.face.normal,A),dot(m.face.normal,A))>.02){g.moveTo(...pt(e.a));g.lineTo(...pt(e.b))}
 g.lineCap='round';for(const [color,width] of [['#1d1d1b',7],['#ffd21f',4]]){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 c.setAttribute('aria-hidden','true');return c
}
let key='';
export function drawOptionPictures(){
 const now=[app.sourceRevision,app.offset,app.mode,app.format,app.nSheets,app.mode==='ball'?app.ball.gores:app.net.pattern].join();
 if(now===key)return;
 key=now;
 const c=globe();
 show('seam1',c);show('seam0',whiteSeams(globe()));
 if(app.mode==='ball'){show('core0',stand(c,false));show('core1',stand(c,true));return}
 arrows(show('core0',squeezed(c)),62);
 const inside=globe();seeCore(inside,YAW,PITCH);arrows(show('core1',inside),92)
}
