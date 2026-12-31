import {instructionPage} from './assembly.js';
import {bracePage} from './brace.js';
import {GREEN, INK, RED, TAB, TERRA, badge, crease, font, label, sampler, texture} from './draw.js';
import {t} from './i18n.js';
import {checkLine, length, percent} from './region.js';
import {activeRegion, within} from './route.js';
import {conflict, cutLetter, faceCount, mean} from './solids.js';
import {app, backOn, dims, formatName, isPoly, leaves, showCut, showFold, support} from './state.js';
import {PI, TAU, canvas, cc, clamp, context, line, path} from './util.js';

function ballStrip(g,sample,px,plan,part,reverse,neighbours,{cut,fold,key}){
 const {d,len,span,gores}=plan,{x,y,turn,idx,sideLabel}=part;
 const r=d/2,B=span/2,pad=reverse?2:.55,ext=reverse?1.55:0,center=(idx+1-gores/2)*TAU/gores;
 const W=span+2*pad,H=len+2*ext,c=canvas(W*px,H*px),m=context(c),b=m.createImageData(c.width,c.height);
 for(let j=0;j<c.height;j++){
   const lat=clamp((.5-(j+.5)/c.height)*H/r,-PI/2,PI/2),half=B*cc(lat);
   // In close rows the backs of the strips can share bleed space. Split the
   // space evenly so an adjacent, staggered photograph never covers this cut.
   let lo=-Infinity,hi=Infinity;
   if(reverse){
     for(const other of neighbours){
       const du=turn?other.y-y:other.x-x;
       if(Math.abs(du)>span+2*pad)continue;
       const dy=turn?x-other.x:other.y-y;
       const dv=(.5-(j+.5)/c.height)*H+dy;
       if(Math.abs(dv)>len/2+ext)continue;
       const extent=B*cc(clamp(dv/r,-PI/2,PI/2));
       const middle=(du+Math.sign(du)*(half-extent))/2;
       if(du<0)lo=middle;else if(du>0)hi=middle
     }
   }
   for(let k=0;k<c.width;k++){
     const u=((k+.5)/c.width-.5)*W;
     if(reverse?(u<lo||u>hi||Math.abs(Math.abs(u)-half)>pad):Math.abs(u)>half+pad)continue;
     const f=reverse?(u>0?1:-1):clamp(u/half,-1,1);
     sample(b.data,(j*c.width+k)*4,center+f*PI/gores,lat)
   }
 }
 m.putImageData(b,0,0);
 g.save();g.translate(x,y);if(turn)g.rotate(PI/2);
 if(key)g.globalAlpha=.48;
 g.drawImage(c,-W/2,-H/2,W,H);g.globalAlpha=1;
 if(!reverse&&(cut||fold)){
   if(cut){
     const poly=[];
     for(const side of [1,-1])for(let t=0;t<=180;t++){
       const a=side*(t-90)*PI/180;poly.push([side*B*cc(a),a*r])
     }
     path(g,poly);g.strokeStyle=INK;g.lineWidth=key?.24:.125;g.stroke()
   }
   if(fold)for(const side of [1,-1])line(g,side*(B+.14),0,side*(B+.69),0,TERRA,.35);
   const num=String(idx+1).padStart(2,'0'),col=idx+1===gores/2?TERRA:INK;
   if(key){
     line(g,-B,0,B,0,TERRA,.33,[1.6,.65]);
     const radius=Math.min(4.1,B*.62),cy=-len*.16;
     g.fillStyle=col;g.beginPath();g.arc(0,cy,radius,0,TAU);g.fill();
     label(g,num,0,cy,radius*1.02,'white',700,'center');
     line(g,0,cy-radius-.8,0,cy-radius-5,col,.35);
     for(const sign of [-1,1])line(g,0,cy-radius-5,sign*1.2,cy-radius-3.3,col,.35)
   }else label(g,num,sideLabel?(gores===16?3.4:gores===8?4.7:4.2):0,-len/2+(sideLabel?2.6:-3.55),plan.small?2.7:3,col,700,'center')
 }
 g.restore()
}
function ballBand(g,plan,part,reverse,{cut,fold,key}){
 const tab=plan.tab||8,L=plan.standW-tab,H=plan.standH;
 g.save();g.translate(part.x,part.y);if(part.turn)g.rotate(PI/2);
 if(reverse){
   g.fillStyle='#a7c1bb';g.fillRect(-1.25,-1.25,L+tab+2.5,H+2.5)
 }else{
   const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#d5e5dd');grad.addColorStop(1,'#9ebdb6');
   g.fillStyle=grad;g.fillRect(0,0,L,H);g.fillStyle='#f2f4f1';g.fillRect(L,0,tab,H);
   if(cut){g.strokeStyle=INK;g.lineWidth=key?.24:.155;g.strokeRect(0,0,L+tab,H)}
   if(fold)line(g,L,0,L,H,INK,key?.25:.155);
   if(cut||fold){
     g.save();g.translate(L+tab/2,H/2);if(tab<5.5)g.rotate(-PI/2);
     label(g,t('sheet.glueTab'),0,0,Math.min(2.4,tab*.7),INK,500,'center',H*.9);g.restore()
   }
   if(key)label(g,t('sheet.stand'),L*.5,H/2,2.56,INK,700,'center',L*.9)
 }
 g.restore()
}
export function ballScale(g,x,y){
 const {mm,parts}=checkLine();
 line(g,x,y,x+mm,y,INK,.18);
 for(let i=0;i<=parts;i++){const h=i%parts?.8:1.45,at=x+mm*i/parts;line(g,at,y-h,at,y+h,INK,.18)}
}
function ballGuide(g,plan,leaf,reverse,{cut,fold,key}){
 const {format,w,h,rotate,d,count,split}=plan;
 const vertical=plan.gores===12&&format==='2l'&&count===2;
 const tiny=w<160||vertical,small=w<210,L=small?8.5:13;
 const reserved=plan.gores===12&&format==='a4'&&count>1;
 const x=reserved&&reverse?44:L;
 const width=vertical?h:w,y=vertical?10.6:format==='2l'?(plan.gores===12?9.6:8.2):tiny?7.6:11;
 const size=tiny?2.65:small?3:4.2;
 const title=reverse?t('sheet.back'):key?t('sheet.key'):t('ball');
 const caption=reverse?t('sheet.backNote'):[
   t(rotate?'sheet.skyRight':'sheet.skyTop'),t('sheet.front',{n:plan.front}),
   fold?t('sheet.equator'):'',t(split?'sheet.bandSplit':'sheet.band')].filter(Boolean).join('　');
 g.save();
 if(vertical){
   if(reverse){g.translate(0,h);g.rotate(-PI/2)}else{g.translate(w,0);g.rotate(PI/2)}
 }
 const right=width-L-(reserved?32:0),check=checkLine();
 label(g,title+'　'+length(d,{both:true})+'　'+(leaf+1)+' / '+count,x,y,size,INK,700,'left',right-check.mm-16-x);
 ballScale(g,right-check.mm,y);
 label(g,check.label,right-check.mm-2,y,tiny?2.45:3,INK,600,'right');
 if(format!=='2l')label(g,caption,x,h-y,tiny?2.38:3,INK,500,'left',width-x-L);
 else label(g,caption,x,vertical?y+6:h-4.4,2.4,INK,500,'left',width-x-L-(vertical?25:0));
 g.restore()
}
function drawBallPage(g,sample,px,plan,leaf,reverse,key=false){
 const s=plan.sheets[leaf];
 const flags={cut:key||showCut(),fold:key||showFold(),key};
 if(key)px=Math.min(4,px);
 g.save();
 if(reverse){g.translate(plan.w,0);g.scale(-1,1)}
 for(const part of s.stands)ballBand(g,plan,part,reverse,flags);
 for(const part of s.gores)ballStrip(g,sample,px,plan,part,reverse,s.gores,flags);
 g.restore();
 ballGuide(g,plan,leaf,reverse,flags)
}
// How far the picture goes on over the fold, onto the tab.
const bleed=depth=>Math.min(1.25,depth*.305);
function edgeColor(g,edge,sample,px,reverse){
 const {a,p,dx,dy,nx,ny,along,inward,tab}=edge;
 // Front printing extends over the fold onto the tab. It does not change the cut size.
 // On the back, repeat the edge colour so that a small shift of the paper still leaves colour.
 const lo=reverse?-2.0:-.1,hi=reverse?2.0:tab?bleed(tab.depth):.55;
 const count=reverse?1:Math.max(1,Math.ceil((hi-lo)*px)),c=canvas(edge.len*px,count),ctx=context(c);
 const im=ctx.createImageData(c.width,count);
 for(let j=0;j<count;j++){
   const v=reverse?0:lo+(hi-lo)*(j+.5)/count;
   for(let i=0;i<c.width;i++){
     const t=(i+.5)/px,x=a[0]+along[0]*t+inward[0]*v,y=a[1]+along[1]*t+inward[1]*v,z=a[2]+along[2]*t+inward[2]*v;
     sample(im.data,(j*c.width+i)*4,Math.atan2(x,z),Math.atan2(y,Math.hypot(x,z)));
   }
 }
 ctx.putImageData(im,0,0);g.save();
 if(tab&&!reverse){path(g,tab.poly);g.clip()}
 g.transform(dx,dy,nx,ny,p[0],p[1]);
 g.drawImage(c,0,lo,edge.len,hi-lo);
 if(reverse){
   g.drawImage(c,0,0,1,1,-1.65,lo,1.7,hi-lo);
   g.drawImage(c,c.width-1,0,1,1,edge.len-.05,lo,1.7,hi-lo)
 }
 g.restore()
}
// Underpaint the hinge to avoid a paper-colour hairline from two antialiased clips.
function paintHinge(g,e,sample,px){
 const {p,dx,dy,len,a,b,nx,ny}=e;
 const c=canvas(Math.max(2,Math.ceil(len*px)),1),ctx=context(c),row=ctx.createImageData(c.width,1);
 for(let i=0;i<c.width;i++){
  const t=(i+.5)/c.width,u=1-t;
  const x=a[0]*u+b[0]*t,y=a[1]*u+b[1]*t,z=a[2]*u+b[2]*t;
  sample(row.data,4*i,Math.atan2(x,z),Math.atan2(y,Math.hypot(x,z)))
 }
 ctx.putImageData(row,0,0);
 g.save();g.transform(dx,dy,nx,ny,p[0],p[1]);
 g.drawImage(c,0,-1.65/px,len,3.3/px);g.restore();
}
// The number of an edge without a tab stands outside the cut line, clear of the paper pieces and of
// the other numbers. Where the gap is narrow it moves along the edge, and then it gets smaller.
const spots=new WeakMap();
// Half the width and height of the number, and how far that reaches toward its edge.
const extent=({id,nx,ny},size)=>{const a=.3*size*String(id).length,b=.38*size;return {a,b,reach:Math.abs(nx)*a+Math.abs(ny)*b}};
export function numberSpots(net){
 if(spots.has(net))return spots.get(net);
 const {W,H}=net,top=W<160?11:W<210?13:18,found=new Map(),taken=net.count?Array.from({length:net.count},()=>[]):[];
 const paper=taken.map((_,leaf)=>[...net.faces.filter(f=>f.leaf===leaf).map(f=>f.flat),...net.edges.filter(e=>e.leaf===leaf&&e.tab).map(e=>e.tab.poly)]);
 for(const [size,space] of [[2.3,1.4],[2.3,.8],[1.9,.65],[1.6,.5],[1.3,.3]])for(const e of net.edges){
  if(e.tab||found.has(e))continue;
  const {a,b,reach}=extent(e,size),off=reach+space;
  for(const t of [.5,.4,.6,.3,.7,.2,.8,.12,.88,.05,.95]){
   const x=e.p[0]+(e.q[0]-e.p[0])*t+e.nx*off,y=e.p[1]+(e.q[1]-e.p[1])*t+e.ny*off,m=space*.6;
   const box=[[x-a-m,y-b-m],[x+a+m,y-b-m],[x+a+m,y+b+m],[x-a-m,y+b+m]];
   if(x-a<5||x+a>W-5||y-b<top||y+b>H-top||[...paper[e.leaf],...taken[e.leaf]].some(p=>conflict(p,box)))continue;
   found.set(e,{x,y,size});taken[e.leaf].push(box);break
  }
 }
 spots.set(net,found);return found
}
// On the back it stands inside the piece, past the printed colour, and stays there after cutting:
// right where the tab goes. On pieces too small for that it covers the colour.
const backs=new WeakMap();
export function backSpots(net){
 if(backs.has(net))return backs.get(net);
 const found=new Map(),taken=new Map(net.faces.map(f=>[f,[]]));
 const holds=(poly,box)=>poly.every((p,i)=>{
  const q=poly[(i+1)%poly.length],side=([x,y])=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]),way=Math.sign(side(mean(poly)));
  return box.every(v=>side(v)*way>0)
 });
 const strips=net.edges.filter(e=>!e.tab).map(({p,q,nx,ny,dx,dy,leaf})=>({leaf,box:[[p,-1.7,-2],[q,1.7,-2],[q,1.7,2],[p,-1.7,2]].map(([[x,y],s,t])=>[x+s*dx+t*nx,y+s*dy+t*ny])}));
 for(const [size,space,over] of [[2.6,2.7],[2.1,2.5],[1.7,2.3],[1.3,2.2],[2.1,1,true],[1.7,.5,true],[1.3,.3,true],[1,.2,true]])for(const e of net.edges){
  if(e.tab||found.has(e))continue;
  const {a,b,reach}=extent(e,size),off=reach+space;
  for(const t of [.5,.4,.6,.3,.7]){
   const x=e.p[0]+(e.q[0]-e.p[0])*t-e.nx*off,y=e.p[1]+(e.q[1]-e.p[1])*t-e.ny*off;
   const box=[[x-a,y-b],[x+a,y-b],[x+a,y+b],[x-a,y+b]];
   if(!holds(e.face.flat,box)||taken.get(e.face).some(p=>conflict(p,box))||!over&&strips.some(s=>s.leaf===e.leaf&&conflict(s.box,box)))continue;
   found.set(e,{x,y,size,a,b,over});taken.get(e.face).push(box);break
  }
 }
 backs.set(net,found);return found
}
// The snip lies beside the fold line, on the tab, where a light strip keeps it in sight next to a dark photo. It is
// drawn even without cut lines, because nothing else shows where it goes. The short line across is where it stops.
function drawSnip(g,{nx,ny,tab:{depth,poly,snip:[a,b]}},key){
 const out=([x,y],d)=>[x+nx*d,y+ny*d];
 const wide=bleed(depth)+.05;
 g.save();path(g,poly);g.clip();path(g,[a,b,out(b,wide),out(a,wide)]);g.fillStyle=key?'#9fcfc0':TAB;g.fill();g.restore();
 line(g,...out(a,.12),...out(b,.12),INK,.3);line(g,...b,...out(b,wide),INK,.3)
}
function marks(g,e){
 const {p,q,tab,nx,ny,id,dx,dy}=e;
 if(tab){
   const [mx,my]=mean([tab.poly[0],tab.poly[3]]),x=mx+.61*tab.depth*nx,y=my+.61*tab.depth*ny;
   g.save();g.translate(x,y);
   let a=Math.atan2(dy,dx);
   if(a>PI/2+.001||a< -PI/2-.001)a+=PI;
   g.rotate(a);label(g,''+id,0,0,clamp(tab.depth*.56,1.3,3.1),INK,700,'center');g.restore()
 }else{
   const at=numberSpots(app.net).get(e);
   if(at)label(g,''+id,at.x,at.y,at.size,TERRA,700,'center')
 }
}
function matchMark(g,e){
 const {p,q,nx,ny,id,tab}=e,r=Math.min(app.net.S*(e.face.flat.length===3?.084:.113),4.35),d=1.46*r;
 const x=(p[0]+q[0])/2-nx*d,y=(p[1]+q[1])/2-ny*d;
 const col=tab?GREEN:RED;
 line(g,x,y,x+nx*d,y+ny*d,col,.5);
 g.fillStyle=col;badge(g,x,y,r,+!tab);g.fill();
 label(g,''+id,x,y,r*1.11,'white',700,'center');
}
function paperPage(g,sample,px,leaf,reverse,key=false){
 const {W,H,S,shape,count,height}=app.net,is2=W<210,tiny=W<160;
 const faces=app.net.faces.filter(f=>f.leaf===leaf),edges=app.net.edges.filter(e=>e.leaf===leaf);
 const L=tiny?7:is2?9.5:15,T=tiny?8:is2?9.8:14.7,R=W-L;
 const part=app.net.route.parts&&count===4?'P'+(leaf+1)+'　':'';
 const name=t('faces',{n:faceCount[shape]})+' '+cutLetter(app.net.pattern)+'　'+
  (reverse?t('sheet.back'):key?t('sheet.key'):length(height,{both:true}))+'　'+part+(leaf+1)+' / '+count;
 const small=tiny?2.3:is2?2.5:3.3,check=checkLine(),scale=R-check.mm;
 label(g,name,L,T,tiny?2.38:is2?3.35:4.3,INK,700,'left',scale-L-(tiny?12:is2?38:52));
 label(g,(tiny?'':formatName()+'　'+(reverse?t('print.shortEdge'):percent(1))+'　')+check.label,scale-2.5,T,small,INK,600,'right',tiny?11:is2?34:48);
 ballScale(g,scale,T);
 if(reverse){
   g.save();g.translate(W,0);g.scale(-1,1);
   for(const e of edges)edgeColor(g,e,sample,px,true);
   g.restore();
   if(showCut()||showFold())for(const [e,{x,y,size,a,b,over}] of backSpots(app.net))if(e.leaf===leaf){
    if(over){g.fillStyle='#fff';g.fillRect(W-x-a,y-b,2*a,2*b)}
    label(g,''+e.id,W-x,y,size,TERRA,700,'center')
   }
   label(g,t('sheet.backNote'),L,H-T,is2?2.65:3.3,INK,500,'left',R-L);return
 }
 if(!key){
  // Past the ends of a tab that is shorter than its edge, the edge is cut like one without a tab.
  for(const e of edges)edgeColor(g,{...e,tab:null},sample,px,false);
 }
 for(const e of edges)if(e.tab){
   path(g,e.tab.poly);g.fillStyle=key?'#9fcfc0':TAB;g.fill();
   if(!key)edgeColor(g,e,sample,px,false)
 }
 if(!key){
  for(const e of app.net.joined)if(e.leaf===leaf)paintHinge(g,e,sample,px);
  for(const e of edges)if(e.tab)paintHinge(g,e,sample,px)
 }
 for(const f of faces){
   const img=texture(f,sample,key?Math.min(px,4):px);
   g.save();path(g,f.flat);g.clip();if(key)g.globalAlpha=.49;
   g.transform(...f.t,...f.flat[0]);g.drawImage(img,f.x0,f.y0,f.w,f.h);g.restore()
 }
 if(key)for(const f of faces)traceBrace(g,f);
 g.lineCap="butt";g.lineJoin='round';
 const fold=(p,q)=>key?line(g,...p,...q,INK,.25,[1.2,.72]):showFold()&&crease(g,p,q,app.fold==='faint');
 for(const e of app.net.joined)if(e.leaf===leaf)fold(e.p,e.q);
 for(const e of edges){
   if(e.tab){
    const {poly,ends,snip}=e.tab;
    fold(poly[0],snip?snip[1]:poly[3]);
    if(key||showCut()){path(g,[ends[0],...poly,ends[1]],false);g.strokeStyle=INK;g.lineWidth=key?.25:.16;g.stroke()}
    if(snip)drawSnip(g,e,key)
   }else if(key||showCut())line(g,...e.p,...e.q,INK,key?.25:.16);
   if(key){
    const focus=activeRegion();
    const on=!focus||within(focus,e.id);
    if(!on)g.globalAlpha=.15;
    matchMark(g,e);g.globalAlpha=1
   }else marks(g,e)
 }
 if(key){
  for(const f of faces)if(f.badge)drawBadge(g,f);
  // Two tabs that hook into each other, and at the end a tab that is only pushed in behind an edge without one.
  const fz=tiny?2.36:is2?2.75:3.5,y=H-T,dot=(x,col,square)=>{
   g.fillStyle=col;badge(g,x,y,fz*.72,square);g.fill();label(g,'1',x,y,fz*.8,'#fff',700,'center')};
  const half=(R-L)/2,pair=(x,square,text)=>{dot(x+fz*.8,GREEN,0);line(g,x+fz*1.9,y,x+fz*3.7,y,INK,.3);dot(x+fz*4.8,square?RED:GREEN,square);label(g,text,x+fz*6.1,y,fz,INK,600,'left',half-fz*6.6)};
  pair(L,0,t('sheet.insert'));pair(L+half,1,t('close.name'))
 }else{
  const fz=tiny?2.28:is2?2.55:3.2;
  const x=legend(g,L,H-T,fz);
  label(g,t('sheet.insert'),R,H-T,fz,INK,500,'right',R-x-3)
 }
}
// Samples of the two lines, each with one word. Returns where the text ends.
export function legend(g,x,y,size){
 const item=(text,dashes)=>{
  line(g,x,y,x+size*3,y,INK,.3,dashes);x+=size*3.5;
  g.save();g.font='600 '+size+'px '+font();const w=g.measureText(text).width;g.restore();
  label(g,text,x,y,size,INK,600);x+=w+size*1.5
 };
 if(showCut())item(t('cut'),[]);
 if(showFold())item(t('fold'),[size*.55,size*.38]);
 return x
}
export function sheet(px,n=0,key=app.printKeys,reinforcement=app.printBraces){
 const [w,h]=reinforcement?[app.brace.W,app.brace.H]:dims(app.format),c=canvas(w*px,h*px),g=context(c);
 g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.scale(px,px);
 if(reinforcement){bracePage(g,app.brace,n);return c}
 if(key&&isPoly()&&n===leaves()){instructionPage(g,w,h,sampler(app.smallSource,app.offset));return c}
 const sample=sampler(px>=9?app.source:app.smallSource,app.offset);
 const duplex=!key&&backOn(),leaf=duplex?Math.floor(n/2):n,reverse=duplex&&n%2===1;
 if(app.mode==='ball')drawBallPage(g,sample,px,app.ball,leaf,reverse,key);
 else paperPage(g,sample,px,leaf,reverse,key);
 return c
}
function drawBadge(g,f){
 if(!f.badge.startsWith('P')&&support()!=='cross')return;
 const [x,y]=mean(f.flat),tri=f.flat.length===3;
 const r=Math.min(5.35,app.net.S*(tri?.075:f.flat.length===4?.134:.18));
 const part=f.badge[0]==='P',word=part?f.badge:t('core.'+f.badge),col=part?(f.group===1?'#195474':'#935313'):'#46336e';
 g.save();g.fillStyle=col;g.strokeStyle='#fff';g.lineWidth=r*.135;
 if(part){path(g,[[x-r*1.15,y-r*.86],[x+r*1.15,y-r*.86],[x+r*1.15,y+r*.86],[x-r*1.15,y+r*.86]])}
 else {g.beginPath();g.arc(x,y,r,0,TAU)}
 g.fill();g.stroke();label(g,word,x,y,r*(part?1.23:1.42),'#fff',700,'center',r*1.7);g.restore()
}
function traceBrace(g,f){
 if(support()!=='cross')return;
 for(const axis of [2,0]){
  const pts=[];
  for(let i=0;i<f.space.length;i++){
    const j=(i+1)%f.space.length,a=f.space[i][axis],b=f.space[j][axis];
    if(Math.abs(a)<1e-7)pts.push(f.flat[i]);
    else if(a*b<0&&Math.abs(b)>1e-7){
     const t=a/(a-b);pts.push(f.flat[i].map((v,k)=>v+t*(f.flat[j][k]-v)))
    }
  }
  if(pts.length!==2)continue;
  const c=axis===2?'#177c79':'#c27224';
  line(g,...pts[0],...pts[1],'rgba(255,255,255,.84)',.83);
  line(g,...pts[0],...pts[1],c,.44,[.9,.55])
 }
}
