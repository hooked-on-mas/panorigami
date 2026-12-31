import {ballMax, ballPlan} from './ball.js';
import {planBrace} from './brace.js';
import {buildRoute} from './route.js';
import {cmpScore, emptyRisk, placementKey, seamLines, seamSearch} from './seams.js';
import {counts, faceCount, makeEdges, patternFaces, planPaper} from './solids.js';
import {app, currentView} from './state.js';
import {paperStats} from './stats.js';

// Every solid has three nets (A, B, C). The net and the turn of the globe are
// chosen together so that cuts stay away from the areas marked on the photo.
const topologyCache=new Map();
function topology(m,n,v){
 if(m==='ball')return {gores:[12,8,16][v]};
 const id=m+'-'+n+'-'+v;
 if(!topologyCache.has(id)){
  const {seams,joined}=makeEdges(patternFaces(m,n,v));
  topologyCache.set(id,{shape:m,count:n,pattern:v,seams,joined})
 }
 return topologyCache.get(id)
}
const NEARBY=10; // degrees that a cut line may push the held front in one go
const netKey=(m,n)=>m+'-'+(m==='ball'?0:n);
// Holds the front where it is now. Another shape or number of sheets has other cuts and searches freely.
export const holdFront=angle=>({angle,net:netKey(app.mode,app.nSheets)});
function makeSearch(areas=app.protectedAreas,limit=app.allowedTurn,view=currentView()){
 const memo=new Map();
 const {anchor,p,r,held}=view;
 return (m,n,v)=>{
  if(!areas.length)return emptyRisk(anchor);
  const net=netKey(m,n),key=net+'-'+v,stay=limit>0&&held?.net===net;
  if(!memo.has(key))memo.set(key,stay?seamSearch(topology(m,n,v),areas,held.angle,NEARBY,p,r,true):seamSearch(topology(m,n,v),areas,anchor,limit,p,r));
  return memo.get(key)
 }
}
// Among nets that avoid the marked areas equally well, prefer the one that is
// easier to build. Counts are physical seams, including joins between sheets.
function buildCandidate(m,n,fmt,v,d,search){
 let metrics,effort,ballData,layoutTie=0;
 if(m==='ball'){
  if(d>ballMax(fmt)||d<40)return null;
  ballData=ballPlan(fmt,d,app.tabWidth,v);
  n=ballData.count;
  metrics={height:d,seams:ballData.gores};
  effort=12+ballData.gores*1.35+5*(n-1)+(ballData.split?1:0);
  layoutTie=Math.abs(ballData.gores-12)
 }else{
  const s=metrics=paperStats(m,n,fmt,v);
  if(!s)return null;
  effort=s.seams+.22*s.folds+.5*s.cross+6*(n-1)+
   6*Math.max(0,3-s.minDepth)+.8*Math.max(0,5-s.minDepth)+1.2*Math.max(0,10-s.minEdge)+1.5*Math.max(0,8-s.half)
 }
 const risk=search(m,n,v);
 return {m,n,fmt,v,d,metrics,risk,ballData,key:[...placementKey(risk),layoutTie,effort,-metrics.height,v]}
}
// Returns nothing if the paper is too small for the tabs.
function bestNet(m,n,fmt,d,search){
 let best=null;
 for(let v=0;v<(m==='cube'&&n===6?1:3);v++){
  const item=buildCandidate(m,n,fmt,v,d,search);
  if(item&&(!best||cmpScore(item.key,best.key)<0))best=item
 }
 return best
}
const planFor=(m,n)=>bestNet(m,n,app.format,app.diameter,makeSearch());
// The numbers of sheets that a solid can be made from. On small paper, the tabs need more of them, or have no room at all.
const plansFor=m=>[1,2,counts[m]].map(n=>planFor(m,n)).filter(Boolean);
// As many sheets as now, or else the next larger number.
const like=(plans,n)=>plans.find(p=>p.n>=n)||plans.at(-1);
// Whether a front further away than the held one would keep more cut lines off the marked areas.
const betterTurn=(risk,areas,limit,view)=>!!risk.close&&risk.cut>0&&
 bestNet(app.mode,app.nSheets,app.format,app.diameter,makeSearch(areas,limit,{...view,held:null})).risk.cut<risk.cut;
export const netFor=c=>c.ballData||planPaper(c.m,c.n,c.fmt,c.v);

// How tall this solid gets on about as many sheets as now. Nothing if the paper is too small for it.
export function heightOf(m){
 const plan=m==='ball'?planFor(m,1):like(plansFor(m),app.nSheets>2?counts[m]:app.nSheets);
 return plan?.metrics.height||0
}

// Recompute the template from the current settings. Returns the available sizes.
export function rebuild(){
 let plans=[];
 // Also for the other solids: the ball stands beside them in the list of shapes.
 app.diameter=Math.min(app.requestD,ballMax(app.format));
 if(app.mode==='ball'){
  app.chosen=planFor('ball',1);app.ball=app.chosen.ballData
 }else{
  plans=plansFor(app.mode);
  // This paper is too small for the solid, so the most similar one takes its place.
  if(!plans.length){
   const faces=faceCount[app.mode];
   for(const m of Object.keys(counts).sort((a,b)=>Math.abs(faceCount[a]-faces)-Math.abs(faceCount[b]-faces)))if((plans=plansFor(m)).length){app.mode=m;break}
  }
  app.chosen=like(plans,app.nSheets);app.nSheets=app.chosen.n;
  app.net=netFor(app.chosen);app.net.route=buildRoute(app.net)
 }
 if(app.offset!==app.chosen.risk.angle)app.sourceRevision++;
 app.offset=app.chosen.risk.angle;app.canTurn=betterTurn(app.chosen.risk,app.protectedAreas,app.allowedTurn,currentView());
 app.brace=planBrace();
 return plans
}
// What the seams would do to a draft set of areas, next to the plan without them.
export function previewSeams(areas,limit,view){
 const {anchor,p,r:roll}=view,pick=(a,l)=>bestNet(app.mode,app.nSheets,app.format,app.diameter,makeSearch(a,l,view));
 const now=pick(areas,limit),r=now.risk;
 const lines=seamLines(topology(now.m,now.n,now.v),areas,r.angle,p,roll);
 if(!areas.length)return {lines,now:r,plan:now};
 const first=pick([],0),base=topology(first.m,first.n,first.v);
 return {lines,now:r,plan:now,canTurn:betterTurn(r,areas,limit,view),before:seamSearch(base,areas,anchor,0,p,roll),
  linesBefore:seamLines(base,areas,anchor,p,roll)}
}
