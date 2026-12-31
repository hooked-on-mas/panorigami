// How the tabs of each edge hook into each other without glue: which end is snipped, and how long the loose end is.
// A longer end does not hold more firmly. It only lets the edge slip further along its neighbour before the two come
// apart. So each one is as long as its edge slips, and a little more. How far that is was computed beforehand, with a model of
// the whole net: faces that bend a little, folds, one-sided contacts and friction, for copy paper that is squeezed, pulled
// and twisted by hand, both when it is finished and at every step on the way there. Nobody has measured it on real paper.
// If the ends are snipped on alternate sides, some nets can still shift out of several hooks at once, so some are turned.

// In millimetres. SPARE: for edges that slide into each other freely, where a longer end costs nothing. LID: how deep the
// tabs of the last edge are, and how long their loose ends. They hook in through a narrow gap, and the smaller they are,
// the easier that is. The nearly level lid of the largest shape slips up to 4 mm all the same.
const MARGIN=2,SPARE=1,LEAST=3,MOST=16;
export const LID={deep:3,long:3,level:5};
// For each order of joining the edges: how long they were in the model, the numbers whose snip is turned, how far each
// edge slips when the model is finished and while it is built (in fifths of a millimetre, base 36; a dot: 1 mm at most),
// and the numbers that cannot slide into each other.
const ORDERS={
'cube 79u6':[50,'','','','2 4 7'],
'cube 2zu2':[85.3,'1 2 3 4 7','','...l....',''],
'cube i2g8':[85.3,'1 2 3 4 10','....6.....','',''],
'cube 6q75':[150,'','','',''],
'cube 3ix8':[50,'1 2 4 7','','','2 3 4'],
'cube 1dbh':[75,'1','','',''],
'cube 925k':[56.3,'2 3 5 8','','','5'],
'dodeca 66c5':[30.5,'1 3 6 7 8 9 12 20','','..........a.........','1 2 3 4 5 10 13 14 16'],
'dodeca hetx':[38.7,'1 2 4 11 12 15 16 20','','','1 2 3 4 5 10 13 14'],
'dodeca 9xht':[87,'16 18 19 24','','..............o.........',''],
'dodeca hxfx':[29.8,'1 2 7','','......7.............','1 2 3 4 5 8 9 10 11 16'],
'dodeca h6s1':[87,'16 19 24','','..............n....e....',''],
'dodeca 1f05':[30.5,'5 20','','','1 3 5 9 10 14 15 16'],
'dodeca 7sep':[87,'5 8 19 20 24','','7..z6..9.8.....7........',''],
'ico b5jn':[48.7,'','.....8.....','','2 3 4 5 7 8 9 11'],
'ico a7ph':[62.3,'2 3 7','','','3 5 6 8 9 12'],
'ico ktiz':[64.8,'2 4 5 11 13','','','4 7 9 11'],
'ico 5te5':[81,'3 5 6 7 8 11 14','','','7 10'],
'ico 14kb':[103.1,'1 2 6 7 13','','',''],
'ico gb11':[46.7,'1 2 3 4 5 6 7 8 9 10 11','..6.........','...e........','1'],
'ico h8ws':[108,'4 5 6 10 11 12 13','','',''],
'ico 85cz':[38.9,'1 2 3 4 11','.....7776.....','','4'],
'ico 3zqb':[54,'11 14','..7...89......','','4'],
'ico 4p5l':[86.6,'1 2 3 4 5 6 10 11 13 15','','','1'],
'paper ggpa':[30.1,'4 6 9 14 17 18 20','','','2 3 4 5 6 7 8 13 14 15 16 17 18 19 20'],
'paper 7fnl':[47,'2 3 4 5 11 14 15 18 21','..........6...............','..........b.c....b........','3 4 5 7 8 9 15 16 17 18 19 20 21 22'],
'paper b7h5':[50,'12 13 20','','','4 5 7 8 10 11 15 16 17 18 19 20 21'],
'paper 16dm':[51.2,'','','...........6..............','5 7 8 9 11 12 16 17 18 20 21 22'],
'paper dxqg':[30,'','','...................d......','1 2 3 4 18 21 22 24 26'],
'paper djns':[22.8,'2 5 6 11 20 21 26','','........z76...............','1 2 3 4 7 8 11 12 18 21'],
'paper bqmo':[27,'1 3 5 6 8 10 11 12 15 16 19 20 23 26 30','','..9....9......................','11 16 23 26'],
'soccer 9318':[14.3,'1 2 5 8 15 22 28 31 34 39 44 51','','.......6.............6........................................','all'],
'soccer ko2k':[17.4,'1 2 5 8 15 22 28 31 34 39 44 45 51','','','all'],
'soccer 37mc':[13.7,'22 25 28 30 31 34 35 40 41 48 58','','j...7.........................................................','all'],
'soccer 9mok':[18.7,'3 22 25 28 30 31 34 35 40 41 48 58','','j7.66.........................................................','all'],
'soccer lwcg':[14.3,'3 10 11 18 24 33 36 37 42 43 49 51','','.l............................................................','all'],
'soccer 444g':[18.7,'3 10 11 18 24 33 36 37 42 43 49 51','','.t............................................................','all'],
'geo g9dx':[19,'2 4 8 13 18 23 24 28 29 30 39 44','67.6687..9..c..776788.767678..7a.....6a.....','..................9a6...........7...........','5 11'],
'geo oud':[25,'3 4 8 21 23 24 28 29 30 41 44','77b77ab6.c..h.7a.986b789999a679d68...ab.....','8...........d...................8...........','5 11 41'],
'geo cosl':[40.3,'4 5 13 14 18 28 29 31 32 33 38 44','8.887km..i..jbdecd8.6.f.6.m.bkpz.hjkreajoj..','.c..........................7.9.............',''],
'geo dmf9':[25.9,'2 7 10 13 27 28 29 32 33 34 38 40 41','99796d7.6h.7i..b899ac7a7.7d.789h.7eb67aaa8..','9..................e8.............8.........',''],
'geo e925':[21,'3 5 6 8 9 19 25 26 31 37 38 44','6.a...a7.78..8..9686a6.6da7....76..9.6..a...','kcg..8.7....9.77...6..6a..9a6...99..........','5 15 31'],
'geo 76hp':[27.6,'3 5 6 8 9 19 23 26 31 38 44','6.e..6db.ba6.c.ac8bad998dca.6..a6..b.a..da..','9..............6...........96...79..........',''],
'geo a2ap':[17.2,'8 13 16 19 40 41','..6...7...................6....7.6..6.......','6.....................6.....................','5 17 19 20 27 30 34 35 38 39'],
'geo 27j5':[23.4,'8 13 16 19 40 41','..8666b.................766.6..8697.9.7.....','','5 19 27 30 34 35 38 39']};
const keyOf=(shape,pairs)=>{let h=5381;for(const c of pairs.map(p=>p.join('-')).join())h=(h*33+c.charCodeAt(0))%1048576;return shape+' '+h.toString(36)};
// pairs: the numbers of the two faces at each edge, in the order in which the edges are joined.
export function planHooks(shape,pairs){
 const level=shape==='geo',found=ORDERS[keyOf(shape,pairs)],last=pairs.length-1,lid=level?LID.level:LID.long;
 // A net that was changed has to be computed again. Until then, its ends are rather too long than too short.
 if(!found)return {known:false,left:i=>i%2===1,arm:(i,edge)=>i===last?lid:Math.min(MOST,level?MARGIN+.2*edge:6)};
 const [length,turned,finished,building,stuck]=found,numbers=s=>new Set(s.split(' ').map(Number)),turn=numbers(turned),tight=numbers(stuck);
 const slip=(s,i)=>s&&s[i]!=='.'?parseInt(s[i],36)/5:1;
 // edge: how long the edge is on the paper. The nearly level faces of the largest shape slip further, the larger they are.
 return {known:true,left:i=>(i%2===1)!==turn.has(i+1),arm(i,edge){
  if(i===last)return lid;
  const grown=level?(edge/length)**(edge>length?1.3:.8):1;
  return Math.min(MOST,Math.max(LEAST,MARGIN+Math.max(slip(finished,i)*grown,slip(building,i)))+(stuck==='all'||tight.has(i+1)?0:SPARE))
 }}
}
