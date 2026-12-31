import {planPaper} from './solids.js';

// The key figures of a template, for comparing nets before one is chosen, or nothing if the paper is too small for it. Laying a net out takes
// about a millisecond, so each result is kept.
const known=new Map();
export function paperStats(m,n,fmt,v=0){
 const id=[m,n,fmt,v].join();
 if(!known.has(id)){
  const net=planPaper(m,n,fmt,v);
  // half: the length of the shortest folded half of a tab.
  known.set(id,net&&{height:net.height,half:Math.min(...net.edges.filter(e=>e.tab?.arm).map(e=>e.tab.half)),minDepth:net.minDepth,seams:net.seams.length,
   cross:net.seams.filter(([a,b])=>a.leaf!==b.leaf).length,folds:net.joined.length,minEdge:Math.min(...net.edges.map(e=>e.len))})
 }
 return known.get(id)
}
