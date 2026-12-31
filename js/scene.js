import {language} from './i18n.js';
import {inches, matSquare} from './region.js';
import {eraser, lettering, LYING, mug, paint, scissors, scissorsAt, shade} from './things.js';
import {canvas, cc, clamp, context, DEG, el, path, PI, ss, TAU} from './util.js';

// The room behind the model, and the film that shows how a chosen photo is printed there and laid on
// the desk. ROOM in main.js switches all of it off.
// Lengths are in millimetres: x to the right, y up, z toward the reader. The model stands at 0,0,0.
const box=el('scene'),g=context(box),front=el('front');
const LENS=3.4,BACK=-480,FRONT=430,SLOT=-235,SIDE=1500,FLOOR=-720;
export const LOWEST=8*DEG;
const lerp=(a,b,k)=>a+(b-a)*k,smooth=k=>k*k*(3-2*k),part=(k,a,b)=>smooth(clamp((k-a)/(b-a),0,1));
let W=1,H=1,eye;

// ---------- Camera

function clear(){
 const r=Math.min(2,devicePixelRatio||1);W=box.clientWidth;H=box.clientHeight;
 if(box.width!==Math.round(W*r)||box.height!==Math.round(H*r)){box.width=Math.round(W*r);box.height=Math.round(H*r)}
 g.setTransform(box.width/W,0,0,box.height/H,0,0);g.clearRect(0,0,W,H)
}
// at: the point in the middle of the picture, which is at cx,cy on the page. scale: pixels per millimetre there.
// pitch and turn: how far the camera is above that point and to its right. home: the pitch it starts from.
// zoom enlarges the picture and leaves the camera where it is.
function look({at,pitch,turn=0,home=pitch,scale,cx,cy,zoom=1}){
 const D=LENS*H/scale,s=ss(pitch),c=cc(pitch),a=ss(turn),b=cc(turn),out=[a*c,s,b*c],[x,y,z]=out.map((v,i)=>at[i]+D*v);
 eye={at,pitch,turn,scale:scale*zoom,cx,cy,D,out,right:[b,0,-a],up:[-a*s,c,-b*s],x,y,z,first:[at[0],at[1]+D*ss(home),at[2]+D*cc(home)]}
}
const between=(a,b,k)=>({
 at:a.at.map((v,i)=>lerp(v,b.at[i],k)),pitch:lerp(a.pitch,b.pitch,k),scale:a.scale*(b.scale/a.scale)**k,cx:lerp(a.cx,b.cx,k),cy:lerp(a.cy,b.cy,k)
});
const along=([x,y,z],[a,b,c])=>(x-eye.at[0])*a+(y-eye.at[1])*b+(z-eye.at[2])*c,away=p=>eye.D-along(p,eye.out);
function see(p){const k=eye.scale*eye.D/away(p);return [eye.cx+along(p,eye.right)*k,eye.cy-along(p,eye.up)*k]}
// The part of a shape in front of the camera, on the page.
function seen(points){
 const near=eye.D*.05,out=[];
 points.forEach((p,i)=>{
  const q=points[(i+1)%points.length],a=away(p)-near,b=away(q)-near;
  if(a>=0)out.push(see(p));
  if(a<0!==b<0){const k=a/(a-b);out.push(see(p.map((v,j)=>lerp(v,q[j],k))))}
 });
 return out
}
function shape(points,color){const p=seen(points);if(p.length<3)return;path(g,p);g.fillStyle=color;g.fill()}
const floor=(x0,x1,z0,z1,y=0)=>[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
const upright=(x0,x1,y0,y1,z)=>[[x0,y1,z],[x1,y1,z],[x1,y0,z],[x0,y0,z]];
function block(x0,x1,y0,y1,z0,z1,front,top,side){
 if(eye.x<x0)shape([[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1]],side);
 if(eye.x>x1)shape([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],side);
 if(eye.y>y1)shape(floor(x0,x1,z0,z1,y1),top);
 if(eye.z>z1)shape(upright(x0,x1,y0,y1,z1),front)
}
// Part of a picture (from,to: 0 top … 1 bottom) between a far and a near edge, for a camera that is not turned: its rows stay level.
function picture(img,x0,x1,far,near,from=0,to=1){
 const a=see([x0,...far])[1],b=see([x0,...near])[1],n=clamp(Math.ceil(Math.abs(b-a)/2),1,400),row=img.height*(to-from)/n;
 for(let i=0;i<n;i++){
  const at=k=>[lerp(far[0],near[0],k),lerp(far[1],near[1],k)],p=at(i/n),q=at((i+1)/n);
  if(away([0,...q])<eye.D*.05)break;
  const [x,y]=see([x0,...p]),y2=see([x0,...q])[1],m=at((i+.5)/n),l=see([x0,...m])[0],r=see([x1,...m])[0];
  if(y2>y&&y<H&&y2>0)g.drawImage(img,0,img.height*from+row*i,img.width,row,l,y,r-l,y2-y+.7)
 }
}

// A whole picture for a camera that is turned. at(u,v): where a point of it is, 0 … 1 across and down.
function pictureAside(img,at,across,down){
 const w=img.width/across,h=img.height/down,near=eye.D*.05,on=[];
 for(let j=0;j<=down;j++)for(let i=0;i<=across;i++){const p=at(i/across,j/down);on.push(away(p)<near?null:see(p))}
 for(let j=0;j<down;j++)for(let i=0;i<across;i++){
  const k=j*(across+1)+i,all=[on[k],on[k+1],on[k+across+1],on[k+across+2]],[a,b,c]=all;
  if(all.includes(null)||all.every(p=>p[0]<0)||all.every(p=>p[0]>W)||all.every(p=>p[1]<0)||all.every(p=>p[1]>H))continue;
  // Each piece reaches a little under the next one, so that no seam shows.
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.01||t<.01)continue;
  g.save();g.transform((b[0]-a[0])/w,(b[1]-a[1])/w,(c[0]-a[0])/h,(c[1]-a[1])/h,...a);
  g.drawImage(img,w*i,h*j,w,h,0,0,w*(1+.8/l),h*(1+.8/t));g.restore()
 }
}

// ---------- Room

let town=null;
// What the window shows, 1040 × 740 mm of it.
function outside(){
 if(town)return town;
 const w=1040,h=740,fine=2,c=town=canvas(w*fine,h*fine),sharp=canvas(w*fine,h*fine),q=context(sharp),sky=q.createLinearGradient(0,0,0,h);
 q.scale(fine,fine);
 [[0,'#5f8ea6'],[.5,'#a9c3bd'],[.8,'#f3dcae'],[1,'#f3b27c']].forEach(([k,v])=>sky.addColorStop(k,v));
 q.fillStyle=sky;q.fillRect(0,0,w,h);
 let seed=11;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
 q.fillStyle='#fff3d6b0';
 for(const [x,y,r] of [[190,210,120],[640,130,150],[850,330,90],[420,400,80]]){q.beginPath();q.ellipse(x,y,r,r*.07,0,0,TAU);q.ellipse(x+r*.5,y+r*.11,r*.6,r*.05,0,0,TAU);q.fill()}
 for(const [color,roof,base,tall] of [['#a8a69c','#97968f',46,30],['#6f7f80','#5b6b6f',26,28],['#43595d','#344a50',8,26]]){
  for(let x=-30;x<w;){
   const kind=rand(),flat=kind>.8,wide=flat?26+rand()*16:30+rand()*48,y=h-base-tall*rand()*.7-tall*.3-(flat?14:0),up=8+rand()*9;
   q.fillStyle=color;q.fillRect(x,y,wide,h-y);q.fillStyle=roof;
   // Hip roof, gable seen from the end, lean-to, or a small block of flats
   path(q,flat?[[x-1,y+1],[x-1,y-2],[x+wide+1,y-2],[x+wide+1,y+1]]:kind<.35?[[x-4,y+1],[x+wide*.22,y-up],[x+wide*.78,y-up],[x+wide+4,y+1]]:kind<.65?[[x-4,y+2],[x+wide*.5,y-up*1.15],[x+wide+4,y+2]]:[[x-4,y+1],[x-2,y-up],[x+wide+2,y-up],[x+wide+4,y+1]]);q.fill();
   if(flat)q.fillRect(x+wide*.6,y-7,7,6);
   if(base<30)for(let j=0;j<(flat?3:1+(tall-base>5&&rand()<.35));j++)for(let i=0,n=flat?3:2+(wide>58);i<n;i++)if(rand()<.38){
    q.fillStyle=rand()<.75?'#ffd98a':'#e4ead2';const s=flat?4:3+rand()*5;const at=x+wide*(i+.5)/n-s/2+rand()*3-1.5,tall=flat?5:4+rand()*3;if(y+6+j*9+tall<h-16)q.fillRect(at,y+6+j*9,s,tall)
   }
   x+=wide+rand()*9
  }
  // A line of poles along the street, with its wires
  if(base===26)for(const [a,b] of [[120,372],[372,640],[640,905],[905,1160],[-140,120]]){
   q.fillStyle=q.strokeStyle='#4b5b5f';q.fillRect(a-.8,h-92,1.6,92);q.fillRect(a-7,h-88,14,1.2);q.fillRect(a-5.5,h-83,11,1.2);q.lineWidth=.5;
   for(const [d,z] of [[-6,88],[6,88],[-4.5,83]]){q.beginPath();q.moveTo(a+d,h-z);q.quadraticCurveTo((a+b)/2+d,h-z+9,b+d,h-z);q.stroke()}
  }
 }
 // Below the houses only garden walls, in the colour that scenery() goes on with
 q.fillStyle='#43595d';q.fillRect(0,h-12,w,12);
 // Out of focus: the average of the picture moved around a small circle.
 const o=context(c);
 for(let i=0;i<9;i++){const r=i&&1.1*fine,a=i*TAU/8;o.globalAlpha=1/(i+1);o.drawImage(sharp,r*cc(a),r*ss(a))}
 // Edges that the moved copies leave thin
 o.globalAlpha=1;o.globalCompositeOperation='destination-over';o.drawImage(sharp,0,0);
 return c
}
// The town is far behind the window: seen from the side, other parts of it come into view. It is as large
// as if it were painted on the pane for a reader who sits right in front.
function scenery(back){
 if(!eye.turn&&eye.y===eye.first[1]){picture(outside(),-520,520,[760,back],[20,back]);return}
 const pane=seen(upright(-520,520,20,760,back));if(pane.length<3)return;
 const [x,y,z]=eye.first,far=1500,k=(z-back+far)/(z-back),now=(eye.z-back+far)/(eye.z-back);
 // From higher up it moves only a little, as there is nothing below its roofs.
 const at=(a,b)=>[x+(a-x)*k,lerp(eye.y+(b-eye.y)*now,y+(b-y)*k,.15),back-far];
 g.save();path(g,pane);g.clip();
 shape([at(-6000,4000),at(6000,4000),at(6000,400),at(-6000,400)],'#5f8ea6');shape([at(-6000,24),at(6000,24),at(6000,-4000),at(-6000,-4000)],'#43595d');
 // Its neighbours are the same town the other way round.
 for(let i=-3;i<=3;i++)pictureAside(outside(),(u,v)=>at(i*1040+(i%2?.5-u:u-.5)*1040,760-740*v),26,10);
 g.restore()
}
function wall(back){
 shape(upright(-SIDE,SIDE,FLOOR,4000,back),'#cfc6b2');
 for(const [x,color] of [[-SIDE,'#c3b9a4'],[SIDE,'#c3b9a4']])if(x<0?eye.x>x:eye.x<x)shape([[x,FLOOR,back],[x,4000,back],[x,4000,6000],[x,FLOOR,6000]],color);
 shape(floor(-SIDE,SIDE,back,6000,FLOOR),'#5b4a3c');
 scenery(back);
 for(const x of [-520,-181,169,508])shape(upright(x,x+12,20,760,back+4),'#f4efe2');
 for(const y of [748,330])shape(upright(-520,520,y,y+12,back+4),'#f4efe2')
}
function desk(back,sheets){
 block(-860,860,FLOOR,-34,back,FRONT-60,'#4d3e32','#4d3e32','#46382d');
 block(-900,900,-34,0,back,FRONT,'#94693f','#b98b61','#8a6139');
 for(let i=0;i<9;i++)shape(floor(-900,900,back+i*100+34,back+i*100+36.5),'#a67a52');
 block(-545,545,0,20,back,back+24,'#e6dfcd','#f4efe2','#d8d0bc');
 // The last light of the day comes in through the panes.
 for(const [a,b] of [[-508,-181],[-169,169],[181,508]])
  shape([[a+30,0,back+60],[b+30,0,back+60],[b+240,0,back+610],[a+240,0,back+610]],'#ffe6ae2e');
 shape(floor(-314,314,-229,232),'#0002');shape(floor(-310,310,-225,225),'#2f5d52');
 const {mm,bold:every}=matSquare();
 for(const bold of [false,true]){
  g.beginPath();
  for(let i=-Math.floor(300/mm);i*mm<=300;i++)if((i%every===0)===bold)seen([[i*mm,0,-220],[i*mm,0,220]]).slice(0,2).forEach((p,j)=>j?g.lineTo(...p):g.moveTo(...p));
  for(let i=-Math.floor(220/mm);i*mm<=220;i++)if((i%every===0)===bold)seen([[-305,0,i*mm],[305,0,i*mm]]).slice(0,2).forEach((p,j)=>j?g.lineTo(...p):g.moveTo(...p));
  g.strokeStyle=bold?'#ffffff40':'#ffffff1f';g.lineWidth=1;g.stroke()
 }
}
const SCREEN={x0:-446,x1:-154,far:[186,-452],near:[36,-428]},LAPTOP={x0:-460,x1:-140,front:-212};
// dx: how far it has been moved aside for the mug.
function laptop(photo,dz,dx){
 const {far,near}=SCREEN,x0=SCREEN.x0+dx,x1=SCREEN.x1+dx,shift=([y,z])=>[y,z+dz],a=LAPTOP.x0+dx,b=LAPTOP.x1+dx;
 shape(floor(a-6,b+14,-440+dz,-200+dz),'#0003');
 block(a,b,0,11,-430+dz,LAPTOP.front+dz,'#a9adaa','#cfd2cf','#b9bdba');
 shape(floor(a+20,b-20,-400+dz,-310+dz,11.2),'#33383a');shape(floor(a+120,b-120,-292+dz,-232+dz,11.2),'#bcc0bd');
 shape([[a,214,-458+dz],[b,214,-458+dz],[b,11,-424+dz],[a,11,-424+dz]],'#1d1d1b');
 if(photo&&eye.turn){
  g.save();path(g,seen([[x0,...shift(far)],[x1,...shift(far)],[x1,...shift(near)],[x0,...shift(near)]]));g.clip();
  pictureAside(photo,(u,v)=>[lerp(x0,x1,u),...shift(far.map((a,i)=>lerp(a,near[i],v)))],10,6);g.restore()
 }
 else if(photo)picture(photo,x0,x1,shift(far),shift(near));
 else shape([[x0,...shift(far)],[x1,...shift(far)],[x1,...shift(near)],[x0,...shift(near)]],'#2c3335')
}
function printer(wide,dz,on){
 const a=150,b=a+wide,f=SLOT+dz,k=(a+b)/2;
 shape(floor(a-6,b+14,-470+dz,f+16),'#0003');
 block(a,b,0,150,-470+dz,f,'#e9e6dd','#f7f5ef','#cbc7bc');
 shape(floor(a+24,b-24,-450+dz,f-70,150.3),'#dcd8cd');
 shape(upright(a+30,b-30,12,52,f+.3),'#2b2f30');
 shape(upright(b-92,b-22,92,128,f+.3),'#2b2f30');shape(upright(b-84,b-58,100,120,f+.5),on?'#ffd21f':'#5e6a68');
 shape(upright(a,b,72,73.5,f+.3),'#c4c0b4');
 shape([[k-wide*.37,10,f],[k+wide*.37,10,f],[k+wide*.37,5,f+64],[k-wide*.37,5,f+64]],'#d3cfc3')
}
function outline(points){
 const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),half=list=>{
  const out=[];
  for(const q of list){while(out.length>1&&(out.at(-1)[0]-out.at(-2)[0])*(q[1]-out.at(-2)[1])<=(out.at(-1)[1]-out.at(-2)[1])*(q[0]-out.at(-2)[0]))out.pop();out.push(q)}
  out.pop();return out
 };
 return [...half(p),...half(p.reverse())]
}
// The window is behind the model, so its shadow falls toward the reader.
function shadow(points,strength){
 if(strength<=0)return;
 g.save();
 // As dark as that of the scissors and the mug
 g.globalAlpha=strength*.3;shape(outline(points.map(([x,y,z])=>[x+y*.24,z+y*.62])).map(([x,z])=>[x,.3,z]),'#04140f');
 const low=outline(points.filter(p=>p[1]<8).map(p=>[p[0],p[2]]));
 // It fades as soon as the model is in the air.
 g.globalAlpha=strength*.4*clamp(1-Math.min(...points.map(p=>p[1]))/5,0,1);if(low.length>2)shape(low.map(([x,z])=>[x*1.05,.4,z*1.05]),'#04140f');
 g.restore()
}
// How much room the model has to leave at its side for the eraser, and how many millimetres are seen on either side of
// the middle, and from top to bottom, at least: next to a very small model there is still room for the mug.
export const BESIDE=23,LEAST=[46,70];
// Scissors and a mug on the left and an eraser on the right. They are drawn on a sheet of their own, which is kept for
// as long as they and the camera stay the same.
// reach: how many millimetres of the desk can be seen on either side of the middle. sized: whether the eraser and the mug,
// which tell the size, are there.
const layer=canvas(1);let layerOf='';
// Whether one of them is nearer to the reader than the model: the reader is on its side of the gap between the two.
function before(x,z,own,radius){const far=Math.hypot(x,z);return eye.turn!==0&&(eye.x*x+eye.z*z)/far>(radius+far-own)/2}
function places({flat,radius,sheets,reach}){
 // Next to flat sheets they lie halfway to the edge of the picture.
 const small=eraser(),large=mug(),edge=sheets.width/2,gap=(reach-edge)/2,tight=clamp((radius+58-reach)/34,0,1);
 // apart: 0 next to a model of the usual size … 1 next to a very small one. There the mug goes towards the window and to
 // the edge of the picture, which may cut it, with its lettering towards the model, so that it does not tower over it.
 // The eraser moves away a little too.
 const apart=clamp((46-radius)/24,0,1),deep=back=>1+back*W/2/(LENS*H*reach);
 // The handles of the scissors reach 32 mm to the right and end before the model begins, the more so next to a small one,
 // which is seen from close by. The scissors are only there for the look: the edge of the picture may cut them.
 const cut=[-lerp(radius+32+lerp(5,11,apart),edge+clamp(gap,29,60),flat),lerp(-30-22*tight,0,flat)];
 const aside=lerp(-14,50,apart),r=deep(aside),near=clamp(reach*r-lerp(small.wide+6,9,apart),radius+small.wide+3,radius+small.wide+15+15*apart);
 const right=[lerp(near,edge+clamp(gap,small.wide+3,small.wide+40),flat),-lerp(aside,0,flat)];
 // The mug stands farther back, behind the scissors, as close to the model as its lettering can be read. In a low picture,
 // on a phone, it does not go back as far: the buttons at the top would cover its lettering.
 const tall=clamp((H-260)/200,0,1),back=lerp(150,lerp(150,340,tall),apart),k=deep(back),left=[-lerp(clamp(reach*k-lerp(50,lerp(3,14,tall),apart),radius*k+14,radius*k+50+100*apart),edge+clamp(gap,large.wide+3,60),flat),-lerp(back,140,flat)];
 return {small,large,apart,cut,right,left}
}
// Next to a very small model, the mug would stand in the computer: how far the computer moves aside for it.
function makeWay({large,left:[x,z]},dz){
 const near=Math.max(0,z-LAPTOP.front-dz),r=large.wide+4;
 // Once the mug has passed the computer's front edge, the computer comes back little by little.
 return Math.min(0,x-Math.sqrt(Math.max(0,r*r-near*near))-LAPTOP.x1)*clamp((r+30-near)/30,0,1)
}
// snip: where the scissors are while they cut out the net, as cuttingOut() in opening.js tells it.
function things({flat,radius,sized,snip},{small,large,apart,cut,right,left}){
 const all=[{parts:scissors,at:cut,own:24}];
 if(snip){
  const {x,z,turn,open,home,under}=snip,parts=scissorsAt(lerp(turn,LYING.turn,home),lerp(open,LYING.open,home)),at=[lerp(x,cut[0],home),lerp(z,cut[1],home)];
  // They are above the paper, and the lower blade is below it for as long as they cut.
  all.splice(0,1,...under?[{parts:parts.slice(0,1),at,own:24}]:[],{parts:parts.slice(under?1:0),at,own:24,above:true})
 }
 if(sized)all.push({parts:small.parts,at:right,own:small.wide,thing:small},{parts:large.parts,at:left,own:large.wide,thing:{...large,turn:-.42*apart*(1-flat)}});
 for(const one of all)one.near=one.above||before(...one.at,one.own,radius);
 const key=JSON.stringify([W,H,box.width,eye,all.map(({at,near,thing})=>[at,near,thing?.turn]),snip,inches(),language]);
 if(key!==layerOf){
  layerOf=key;front.hidden=!all.some(one=>one.near);
  const view={see,away,eye:[eye.x,eye.y,eye.z]},[l,f]=[layer,front].map(c=>{
   if(c.hidden)return null;
   c.width=box.width;c.height=box.height;const q=context(c);q.setTransform(box.width/W,0,0,box.height/H,0,0);return q
  });
  for(const {parts,at,above} of all)shade(above?f:l,see,parts,...at);
  // The one farther away comes first.
  for(const {parts,at,near,thing} of all.sort((a,b)=>away([b.at[0],0,b.at[1]])-away([a.at[0],0,a.at[1]]))){
   const q=near?f:l;paint(q,view,parts,...at);if(thing)lettering(q,view,thing,...at)
  }
 }
 g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(layer,0,0);g.restore()
}
// How far the computer moves out of the picture when only a strip of its edge would be seen, which looks like a fault.
function hide(reach){
 const strip=LAPTOP.x1+reach*(1+430*W/2/(LENS*H*reach));
 return -Math.max(0,strip+24)*clamp((200-strip)/110,0,1)
}
// flat: 0 with the model standing on the mat … 1 with its sheets lying there, for which things move aside.
function room({flat=0,radius=45,sheets,photo=null,on=false,points=[],lights=1,reach=Infinity,sized=false,snip=null,tidy=false}){
 const dz=-flat*Math.max(0,sheets.depth/2-215),wide=Math.max(400,sheets.W+110),stand=places({flat,radius,sheets,reach}),dx=(sized?makeWay(stand,dz):0)+(tidy?hide(reach)*(1-flat):0);
 wall(BACK+dz);desk(BACK+dz);
 // The printer is on the right and the computer on the left: the one on the reader's side comes last.
 if(eye.turn>0){laptop(photo,dz,dx);printer(wide,dz,on)}else{printer(wide,dz,on);laptop(photo,dz,dx)}
 shadow(points,lights*(1-part(flat,0,.45)));
 things({flat,radius,sized,snip},stand)
}
// The room as it is behind the model. `at` tells where on the page the model is and how it stands.
export function drawRoom(at,rest){
 clear();
 look({at:[0,at.height*(1-rest.flat),0],pitch:lerp(at.pitch,PI/2,rest.flat),turn:at.turn*(1-rest.flat),home:at.home,scale:at.scale,cx:at.cx,cy:at.cy,zoom:at.zoom});
 room({...rest,tidy:true})
}

// ---------- Film

const fit=(wide,high)=>Math.min(W/wide,H/high);
const whole=()=>({at:[52,200,-150],pitch:15*DEG,scale:fit(1120,640),cx:W/2,cy:H*.5});
const atPrinter=wide=>({at:[120+wide/2,60,-160],pitch:27*DEG,scale:fit(wide*1.5,380),cx:W/2,cy:H*.5});
const framed=()=>{const w=Math.min(W*.8,H*1.3);return {x:(W-w)/2,y:(H-w/2)/2,w,h:w/2}};
const mix=(a,b,k)=>({x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),w:lerp(a.w,b.w,k),h:lerp(a.h,b.h,k)});
function print(photo,to,border){
 g.fillStyle='#0004';g.fillRect(to.x-border+3,to.y-border+6,to.w+2*border,to.h+2*border);
 g.fillStyle='#fff';g.fillRect(to.x-border,to.y-border,to.w+2*border,to.h+2*border);g.drawImage(photo,to.x,to.y,to.w,to.h)
}
// Each act is a time in milliseconds and a function that draws it at 0…1.
// The photo goes into the computer, the printer prints the template, and the sheets are laid on the mat.
// small: the photo for the screen. sheets: their size, how much room they take and where each of them lies. end: the camera above them.
export function printing(photo,small,sheets,images,end,sized){
 const wide=Math.max(400,sheets.W+110),slotX=150+wide/2,base={flat:1,sheets,sized,reach:box.clientWidth/2/end().scale};
 const lay=(img,x,y,z,dark=.25)=>{
  shape(floor(x-sheets.W/2+3+y*.2,x+sheets.W/2+3+y*.2,z-sheets.H/2+3+y*.4,z+sheets.H/2+3+y*.4,.3),'rgba(0,20,15,'+dark+')');
  picture(img,x-sheets.W/2,x+sheets.W/2,[y,z-sheets.H/2],[y,z+sheets.H/2])
 };
 const home=arrived=>{
  clear();look(whole());room({...base,flat:0,radius:84,photo:arrived?small:null});
  const a=see([SCREEN.x0,...SCREEN.far]),b=see([SCREEN.x1,...SCREEN.near]);return {x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1]}
 };
 return [
  [300,()=>{home();print(photo,framed(),W*.012)}],
  [500,k=>{const screen=home(k>.985),q=smooth(k);if(k<=.985)print(photo,mix(framed(),screen,q),W*.012*(1-q))}],
  [1300,k=>{
   clear();look(between(whole(),atPrinter(wide),part(k,0,.42)));room({...base,flat:0,radius:84,photo:small,on:k*7%1<.6});
   // The paper comes out line by line.
   const q=clamp((k-.24)/.7,0,1)*10,out=Math.min(1,(Math.floor(q)+smooth(q%1))/10),z=SLOT+sheets.H*out;
   if(out>0){
    shape(floor(slotX-sheets.W/2+4,slotX+sheets.W/2+6,SLOT+8,z+5,.4),'rgba(0,20,15,.3)');
    picture(images[0],slotX-sheets.W/2,slotX+sheets.W/2,[12,SLOT],[5,z],1-out,1)
   }
  }],
  [950,k=>{
   clear();look(between(atPrinter(wide),end(),smooth(k)));
   room({...base,flat:part(k,0,.7),radius:84,photo:small,lights:0});
   for(let i=images.length-1;i>=0;i--){
    const q=part(k,.3*i/images.length,.7+.3*(i+1)/images.length),[x,y]=sheets.places[i];
    lay(images[i],lerp(slotX,x,q),lerp(8,.6,q)+36*ss(PI*q),lerp(SLOT+sheets.H/2,-y,q))
   }
  }]
 ]
}
