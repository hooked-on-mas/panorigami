import {INK} from './draw.js';
import {DEG, calm, cc, clamp, context, el, path, ss} from './util.js';

// How the model is shut. The tabs of the lid are folded inwards and go in through the gap, like those of a
// box of sweets. The last edge stays open a little, so that something thin can bend the loose end of each of its two tabs
// out of the way. When the lid is pressed down, both spring back behind the fold of the other tab and hold.
// It moves on the screen. The printed guide shows one moment of each part.
const DEPTH=.7,WALL=.46,TAB=.21,LOOSE=.17,YAW=26*DEG,PITCH=27*DEG,OPEN=58,AJAR=16.5;
const PAPER='#fff6cc',SIDE='#f0e2a6',INNER='#d8cb95',UNDER='#fffdf4',GREEN='#5fb287',RIM='#1f6b3f',MOVE='#c5402a',WOOD='#c99a5b';
// The width and height that a picture takes up, for a box one unit wide.
export const CLOSING={w:1.42,h:1.42};
// The seconds at which each part begins, and the length of the whole.
const PARTS=[0,2.4,5.2],LENGTH=11.2;
const ease=(t,from,to)=>{const x=clamp((t-from)/(to-from),0,1);return x*x*(3-2*x)};
const during=(t,from,to)=>Math.min(ease(t,from,from+.3),1-ease(t,to-.3,to));
// The angle of the lid, that of its tabs (0: straight on from the lid, 90: along the wall), how far the walls can be seen
// through, and how plain the outline of the hidden tabs and the arrow of each part are. The tabs are folded a little too
// far while they go in, because otherwise they would touch the wall. bent: how far the loose end of the lid's last tab and
// that of the wall's tab are bent. stick: how far the stick has come in at each of them.
const moment=t=>({lid:OPEN-(OPEN-AJAR)*ease(t,2.8,4.7)-AJAR*ease(t,8.6,9.4),turn:106.5*ease(t,.6,1.9)-16.5*ease(t,8.6,9.4),
 bent:[[5.6,6.4],[6.9,7.7]].map(([a,b])=>80*(ease(t,a,b)-ease(t,9.2,9.6))),stick:[[5.2,6.4,6.8],[6.6,7.7,8.1]].map(([a,b,c])=>ease(t,a,b)-ease(t,b,c)),
 clear:.62*(ease(t,2.8,3.6)-ease(t,9.6,10.1)),hidden:ease(t,9.6,10.1),arrows:[during(t,.2,2),during(t,2.5,4.7),during(t,8.3,9.5)]});
const STILLS=[{...moment(1.25),arrows:[1,0,0]},{...moment(3.9),arrows:[0,1,0]},moment(6.4)];
export const drawStill=(g,i,x,y,scale)=>draw(g,STILLS[i],x,y,scale);
function draw(g,{lid,turn,bent,stick,clear,hidden,arrows},x0,y0,scale){
 const a=lid*DEG,b=turn*DEG,px=scale/120;
 const flat=([x,y,z])=>{const near=x*ss(YAW)+z*cc(YAW);return [x0+scale*(.03+x*cc(YAW)-z*ss(YAW)),y0+scale*(.78-y*cc(PITCH)+near*ss(PITCH))]};
 // A point of the lid: how far along the hinge, how far from it, and how far below the lid.
 const lidAt=(x,r,down=0)=>[x,r*ss(a)-down*cc(a),r*cc(a)+down*ss(a)-DEPTH];
 const out=TAB*cc(b),down=TAB*ss(b),slant=.35*TAB;
 // Half of each front tab is folded over. The other end is loose, short, and gets shorter towards the rim of the tab. It
 // bends at the crossing: that of the lid's tab inwards, that of the wall's tab downwards.
 const lidLoose=k=>{const u=bent[0]*DEG,l=LOOSE*(1-k),[x,y,z]=lidAt(.5,DEPTH+k*out,k*down);return [x+l*cc(u),y,z-l*ss(u)]};
 const wallLoose=k=>{const u=bent[1]*DEG,l=LOOSE*(1-k);return [.5-l*cc(u),-l*ss(u),-k*TAB]};
 const front=[lidAt(.08,DEPTH),lidAt(.08+slant,DEPTH+out,down),lidAt(.5,DEPTH+out,down),lidAt(.5,DEPTH)],back=[[.92,0,0],[.92-slant,0,-TAB],[.5,0,-TAB],[.5,0,0]];
 const loose=[[lidAt(.5,DEPTH),lidLoose(0),lidAt(.5,DEPTH+out,down)],[[.5,0,0],wallLoose(0),[.5,0,-TAB]]];
 const side=s=>[[.06,0],[.06+slant,1],[DEPTH-.06-slant,1],[DEPTH-.06,0]].map(([r,k])=>lidAt(s?1+k*out:-k*out,r,k*down));
 const sides=[side(0),side(1)],B=-DEPTH;
 const shape=(points,fill,rim=INK,width=1.5)=>{path(g,points.map(flat));g.fillStyle=fill;g.fill();if(rim){g.strokeStyle=rim;g.lineWidth=width*px;g.stroke()}};
 const top=()=>shape([lidAt(0,0),lidAt(1,0),lidAt(1,DEPTH),lidAt(0,DEPTH)],over?PAPER:UNDER);
 // Whether the lid is seen from above.
 const over=cc(a)*ss(PITCH)>ss(a)*cc(YAW)*cc(PITCH);
 function arrow(points,strength){
  if(!strength)return;
  const P=points.map(flat),[p,q]=[P.at(-1),P.at(-2)],l=Math.hypot(p[0]-q[0],p[1]-q[1]),u=[(p[0]-q[0])/l,(p[1]-q[1])/l],s=7.5*px;
  const head=(m,n)=>[p[0]+s*(m*u[0]-n*u[1]),p[1]+s*(m*u[1]+n*u[0])];
  g.globalAlpha=strength;path(g,P,false);g.strokeStyle=MOVE;g.lineWidth=3*px;g.stroke();path(g,[head(1,0),head(-.3,.8),head(-.3,-.8)]);g.fillStyle=MOVE;g.fill();g.globalAlpha=1
 }
 const arc=(from,to,at)=>Array.from({length:11},(_,i)=>at((from+(to-from)*i/10)*DEG));
 g.save();g.lineJoin=g.lineCap='round';
 shape([[0,0,B],[1,0,B],[1,0,0],[1,-WALL,0],[0,-WALL,0],[0,0,0]],INNER,null);
 shape([[0,-WALL,B],[1,-WALL,B],[1,-WALL,0],[0,-WALL,0]],INNER,null);
 shape([[0,0,B],[1,0,B],[1,-WALL,B],[0,-WALL,B]],SIDE,INK,.9);
 if(!over)top();
 for(const tab of [...sides,...loose,back,front])shape(tab,GREEN,RIM,1.4);
 if(over)top();
 g.globalAlpha=1-clear;
 for(const [wall,fill] of [[[[1,0,0],[1,0,B],[1,-WALL,B],[1,-WALL,0]],SIDE],[[[0,0,0],[1,0,0],[1,-WALL,0],[0,-WALL,0]],PAPER]]){
  shape(wall,fill,null);g.save();g.globalAlpha=1;path(g,wall.map(flat));g.strokeStyle=INK;g.lineWidth=1.5*px;g.stroke();g.restore()
 }
 g.globalAlpha=1;
 // Shut, the tabs are out of sight, so they show through.
 if(hidden)for(const tab of [sides[1],...loose,back,front]){
  g.globalAlpha=.4*hidden;shape(tab,GREEN,null);g.globalAlpha=hidden;
  g.setLineDash([3*px,2.5*px]);path(g,tab.map(flat));g.strokeStyle=RIM;g.lineWidth=1.3*px;g.stroke();g.setLineDash([]);g.globalAlpha=1
 }
 arrow(arc(-10,85,k=>lidAt(.5,DEPTH+1.45*TAB*cc(k),1.45*TAB*ss(k))),arrows[0]);
 // The stick comes in from the front between lid and wall, and its tip pushes the loose end.
 for(const [i,k] of stick.entries())if(k){
  const [x,y,z]=[lidLoose,wallLoose][i](.25),p=flat([x,y,z]),q=flat(i?[x+.1,y+.9,z+.6]:[x+.3,y+.25,z+1.25]),l=Math.hypot(q[0]-p[0],q[1]-p[1]),u=[(q[0]-p[0])/l,(q[1]-p[1])/l],out=(1-k)*24*px;
  const at=(along,side)=>[p[0]+u[0]*(out+along*px)-u[1]*side*px,p[1]+u[1]*(out+along*px)+u[0]*side*px];
  g.globalAlpha=Math.min(1,3*k);path(g,[at(-2,-.6),at(12,-2.4),at(62,-2.4),at(62,2.4),at(12,2.4),at(-2,.6)]);g.fillStyle=WOOD;g.fill();g.strokeStyle=INK;g.lineWidth=1.2*px;g.stroke();g.globalAlpha=1
 }
 arrow(arc(46,20,k=>[.5,(DEPTH+.3)*ss(k),(DEPTH+.3)*cc(k)-DEPTH]),arrows[1]);
 arrow([[.5,.36,-.1],[.5,.1,-.1]],arrows[2]);
 g.restore()
}
// The film in the panel. It runs while it is in sight, and a press stops it or lets it go on.
let time=0,last=0,frame=0,seen=false,running=!calm();
function show(){
 const c=el('closeFilm'),g=context(c),part=PARTS.findLastIndex(s=>time>=s);
 g.clearRect(0,0,c.width,c.height);draw(g,moment(time),0,0,c.width/CLOSING.w);
 [...el('closeSteps').children].forEach((e,i)=>e.classList.toggle('now',i===part))
}
function tick(now){
 frame=0;if(last)time=(time+Math.min(now-last,100)/1000)%LENGTH;
 last=now;show();play()
}
function play(){
 if(!seen||!running){last=0;cancelAnimationFrame(frame);frame=0}
 else if(!frame)frame=requestAnimationFrame(tick)
}
export function setupClosing(){
 const button=el('closing'),mark=()=>el('closeIcon').setAttribute('d',running?'M7 5h4v14H7ZM13 5h4v14h-4Z':'M8 5v14l11-7Z');
 button.onclick=()=>{running=!running;mark();play()};
 new IntersectionObserver(list=>{seen=list.at(-1).isIntersecting;if(seen&&running)time=0;play()}).observe(button);
 mark();show()
}
