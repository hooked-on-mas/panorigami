import {gape} from './things.js';
import {canvas, cc, clamp, context, path, ss} from './util.js';

// The page opens with the last few snips around a printed sheet: the scissors go up along the left side of the net,
// and the paper around it comes off. Lengths are in millimetres on the sheet, from its top left corner.
const SNIPS=3,SNIP=44,PACE=430,CLOSING=.58,NEAR=6,PAPER='#fffefa',EDGE='#c5cfc9';
const lerp=(a,b,k)=>a+(b-a)*k,smooth=k=>k*k*(3-2*k);

// From the bottom of the sheet to its top, along the left side of the net where that is steep, and straight on from there.
function leftSide(net){
 const points=[...net.faces.map(f=>f.flat),...net.edges.filter(e=>e.tab).map(e=>e.tab.poly)].flat().sort((a,b)=>b[1]-a[1]||a[0]-b[0]),line=[];
 for(const p of points){
  while(line.length>1){
   const [a,b]=line.slice(-2);if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>0)break;
   line.pop()
  }
  line.push(p)
 }
 const steep=(a,b)=>Math.abs(b[0]-a[0])<Math.abs(b[1]-a[1]);
 while(line.length>1&&!steep(line[0],line[1]))line.shift();
 while(line.length>1&&!steep(line.at(-2),line.at(-1)))line.pop();
 return [[line[0][0],net.H],...line,[line.at(-1)[0],0]]
}
// at(s): the point after s millimetres. way(s): the direction there, which changes little by little at a corner.
function route(points){
 const far=[0];for(let i=1;i<points.length;i++)far.push(far[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 const length=far.at(-1),at=s=>{
  s=clamp(s,0,length);const i=Math.max(1,far.findIndex(f=>f>=s)),k=(s-far[i-1])/(far[i]-far[i-1]||1);return points[i].map((v,j)=>lerp(points[i-1][j],v,k))
 };
 return {length,at,way(s){const a=at(s-30),b=at(s+30);return Math.atan2(b[1]-a[1],b[0]-a[0])},upTo:s=>[...points.filter((_,i)=>far[i]<s),at(s)]}
}
// Two acts, each a time in milliseconds and a function that draws it at 0…1 and tells where the scissors are then: the
// place of their screw from the middle of the sheet, the direction, how wide open they are and how far they are on
// their way back (home, 0…1). under: whether one blade is below the paper.
// model: a canvas with the flat net alone in its middle. scale: its pixels per millimetre.
export function cuttingOut(model,net,scale){
 const {W,H}=net,g=context(model),size=model.width,cut=route(leftSide(net)),all=cut.upTo(cut.length);
 const pieces=canvas(size),paper=canvas(size);context(pieces).drawImage(model,0,0);
 const left=size/2-W/2*scale,top=size/2-H/2*scale,on=([x,y])=>[left+x*scale,top+y*scale];
 {
  const q=context(paper);q.fillStyle=PAPER;q.fillRect(left,top,W*scale,H*scale);q.strokeStyle=EDGE;q.strokeRect(left-.5,top-.5,W*scale+1,H*scale+1);
  q.globalCompositeOperation='destination-out';q.drawImage(pieces,0,0)
 }
 // line: the cut from the bottom of the sheet up to the height y. strip: what it has cut off on the left, which leans aside.
 const strip=(line,y,lean=0)=>[[0,y],[0,H],...line].map(([a,b])=>on([a-lean*(b-y),b]));
 // The sheet without that strip
 function sheet(line,y){
  g.save();g.beginPath();g.rect(0,0,size,size);
  // What is left out is a little wider than the strip, so that no edge of the sheet stays there, and begins a little
  // lower, so that no seam shows between the two.
  const p=[on([-2,y+.5]),on([-2,H+2]),on([line[0][0],H+2]),...line.map(on),on([line.at(-1)[0],y+.5])];p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();
  g.clip('evenodd');g.drawImage(paper,0,0);g.restore()
 }
 function off(p){path(g,p);g.fillStyle=PAPER;g.fill();path(g,p,false);g.strokeStyle=EDGE;g.stroke()}
 const start=cut.length-Math.min(.7*cut.length,SNIPS*SNIP),stroke=(cut.length-start)/SNIPS,rounds=SNIPS-1+CLOSING;
 // Closing, the blades cut the paper from the screw to the points. Then they open while the scissors move up.
 const scissors=(s,reach,more)=>{const way=cut.way(s),[x,y]=cut.at(s);return {x:x-W/2-reach*cc(way),z:y-H/2-reach*ss(way),turn:way,open:gape(reach),home:0,...more}};
 return [
  [rounds*PACE,k=>{
   const t=Math.min(k*rounds,rounds-1e-6),i=Math.floor(t),u=t-i,closing=smooth(Math.min(1,u/CLOSING)),opening=smooth(clamp((u-CLOSING)/(1-CLOSING),0,1));
   const s=start+stroke*(i+closing),line=cut.upTo(s),y=line.at(-1)[1];
   g.clearRect(0,0,size,size);sheet(line,y);off(strip(line,y,.05));g.drawImage(pieces,0,0);
   return scissors(s,NEAR+stroke*(closing-opening),{under:true})
  }],
  [520,k=>{
   const q=smooth(k),away=k*k,fade=1-smooth(clamp((k-.15)/.75,0,1));
   g.clearRect(0,0,size,size);
   g.save();g.globalAlpha=fade;g.save();g.translate(26*away*scale,5*away*scale);sheet(all,0);g.restore();
   const [x,y]=on([0,H]);g.translate(x-30*away*scale,y+6*away*scale);g.rotate(-.16*away);g.translate(-x,-y);off(strip(all,0,.05));g.restore();
   g.drawImage(pieces,0,0);
   return scissors(cut.length,NEAR+stroke,{home:q})
  }]
 ]
}
