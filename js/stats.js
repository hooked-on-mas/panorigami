import {planPaper} from './solids.js';

// The key figures of a template, for comparing nets before one is chosen. Laying a net out takes
// about a millisecond, so each result is kept.
const known=new Map();
export function paperStats(m,n,fmt,mm=5,v=0){
 const id=[m,n,fmt,mm,v].join();
 if(!known.has(id)){
  const {height,minDepth,seams,joined,edges}=planPaper(m,n,fmt,mm,v);
  known.set(id,{height,minDepth,seams:seams.length,cross:seams.filter(([a,b])=>a.leaf!==b.leaf).length,folds:joined.length,minEdge:Math.min(...edges.map(e=>e.len))})
 }
 return known.get(id)
}
