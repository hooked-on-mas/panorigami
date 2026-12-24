import {language, t} from './i18n.js';
import {mm, number, region} from './region.js';

// Paper that people can buy, lying on its long side, in millimetres. B4 and B5 are the Japanese (JIS) sizes,
// which are also the ones sold in Taiwan, Korea and China.
const PLAIN={
 a4:[297,210],a3:[420,297],a5:[210,148],b4:[364,257],b5:[257,182],letter:[279.4,215.9],legal:[355.6,215.9],tabloid:[431.8,279.4],
 oficio:[330.2,215.9],oficio340:[340,215.9],f4:[330,215],'16k':[270,195]
};
// The same photo paper goes by its inches, its centimetres, a Japanese or Chinese name or a number with an R.
const PHOTO={
 l:{mm:[127,89],inch:[3.5,5],cm:[9,13],r:'3R',cun:5,jp:['L判','L']},
 '4x6':{mm:[152.4,101.6],inch:[4,6],cm:[10,15],r:'4R',cun:6,jp:['KG','KG']},
 '2l':{mm:[178,127],inch:[5,7],cm:[13,18],r:'5R',cun:7,jp:['2L判','2L']},
 '6x8':{mm:[203.2,152.4],inch:[6,8],cm:[15,20],r:'6R',cun:8},
 '8x10':{mm:[254,203.2],inch:[8,10],cm:[20,25],r:'8R',cun:10,jp:['六切']},
 sq:{mm:[127,127],inch:[5,5],cm:[13,13]},
 post:{mm:[148,100],jp:['はがき']}
};
// What people in each country mostly print on, the usual one first: plain paper, photo paper, and after
// that what is sold there as well. The empty name is for all others.
const SOLD={
 US:['letter legal tabloid','4x6 2l 8x10','sq'],CA:['letter legal tabloid','4x6 2l 8x10','sq'],
 MX:['letter oficio340 tabloid','4x6 2l','6x8 8x10'],LA:['letter oficio tabloid','4x6 2l','legal 8x10'],BR:['a4 a3','4x6 2l','a5 oficio 8x10 sq'],
 JP:['a4 a3 b5 b4','l 2l 4x6 post','a5 sq 8x10'],KR:['a4 a3','4x6 2l l','b5 b4'],CN:['a4 a3','4x6 l 2l','16k b5 6x8'],TW:['a4 a3 b4 b5','4x6 l 2l','6x8'],
 PH:['letter a4 oficio','4x6 2l l','a3 6x8 8x10'],ID:['a4 f4 a3','4x6 l 2l','a5'],TH:['a4 a3','4x6 2l','legal l'],
 '':['a4 a3','4x6 2l','a5 l 6x8 8x10 sq']
};
// For people whose paper comes from somewhere else, such as Japanese people who live abroad.
const ABROAD={'':'a4 a3 a5 4x6 2l l 6x8 8x10 sq',US:'letter legal tabloid',JP:'b5 b4 l 2l 4x6 post sq 8x10',MX:'oficio340',LA:'oficio',CN:'16k',ID:'f4'};
// How the photo sizes are written there: first the name, then what stands behind it in brackets.
const WRITTEN={US:['inch'],CA:['inch'],MX:['inch','cm'],KR:['inch','cm'],TW:['inch','r'],TH:['inch','r'],PH:['r','inch'],ID:['r','cm'],CN:['cun','r']};
const listed=text=>text.split(' ');

export const dims=id=>PLAIN[id]||PHOTO[id].mm;
export const isPhotoPaper=id=>id in PHOTO;
export const usualPaper=()=>listed(SOLD[region][0])[0];
// Names like 2L and はがき mean nothing outside Japanese, so in Japan the other languages get the
// international names, and the postcard moves to the other sizes.
export function papers(){
 const [plain,photo]=SOLD[region].map(listed);
 return [['paper.plain',plain],['paper.photo',photo.filter(id=>id!=='post'||language==='ja')]]
}
// The other sizes, country by country, each size once. Only Japan's list repeats the photo sizes, because
// people look there for the names they know. In Japan it comes first for those who read another language.
export function otherPapers(){
 const seen=new Set(papers().flatMap(([,ids])=>ids)),japanese=region==='JP'&&language==='ja',groups=[];
 const add=(where,ids,again=()=>false)=>{
  ids=ids.filter(id=>again(id)||!seen.has(id));
  ids.forEach(id=>seen.add(id));
  if(ids.length)groups.push([where,ids])
 };
 if(region==='JP'&&!japanese)add('JP',['a5',...listed(ABROAD.JP)],isPhotoPaper);
 else add(region,listed(SOLD[region][2]));
 for(const where in ABROAD)if(where!==region)add(where,listed(ABROAD[where]),()=>where==='JP');
 return groups
}
// The size picked from the other sizes with the country it was listed under. It is kept for the next visit.
export let other=null;
const isOther=(id,where)=>otherPapers().some(([w,ids])=>w===where&&ids.includes(id)),isUsual=id=>papers().some(([,ids])=>ids.includes(id));
export function pickPaper(id,where=null){
 other=where===null?null:{id,where};
 try{if(other)localStorage.setItem('paper',where+':'+id);else localStorage.removeItem('paper')}catch{}
}
export function savedPaper(){
 let saved=null;try{saved=localStorage.getItem('paper')}catch{}
 const [where,id]=(saved||'').split(':');
 if(id&&isOther(id,where))other={id,where};
 return other?.id||usualPaper()
}
// After a change of language the same paper may stand in the other list.
export function placePaper(id){
 if(other?isOther(id,other.where):isUsual(id))return;
 const where=isUsual(id)?null:otherPapers().find(([,ids])=>ids.includes(id))?.[0]??null;
 other=where===null?null:{id,where}
}

const pair=([a,b])=>number(a,1)+' × '+number(b,1);
const metric=id=>{const [w,h]=dims(id);return Math.round(h)+' × '+Math.round(w)+' '+mm()};
const from=id=>other?.id===id?other.where:region;
// Whether the photo paper goes by the names that people use there among themselves.
const local=(where,picked)=>where==='JP'?picked||language==='ja':where==='CN'&&language.startsWith('zh');
function plainName(id,where){
 // Where it is the usual paper, it needs no "US".
 const here=name=>region==='CA'?name.replace(/^US | US$/,''):name;
 if(id==='letter')return where==='PH'?'Short (Letter)':here(t('paper.letter'));
 if(id==='legal')return where==='TH'?'F14':here(t('paper.legal'));
 if(id==='tabloid')return t('paper.tabloid');
 if(id.startsWith('oficio'))return where==='PH'?'Long':where==='BR'?'Ofício 2':'Oficio';
 if(id==='16k')return {'zh-Hans':'16开','zh-Hant':'16開'}[language]||'16K';
 return id.toUpperCase()+(id[0]==='b'&&!/JP|TW/.test(where)?' (JIS)':'')
}
function photoName(id,where,own){
 const p=PHOTO[id];
 if(own&&where==='JP'&&(p.jp||id==='sq'))return [id==='sq'?t('paper.sq'):id==='post'?t('paper.post'):p.jp[language==='ja'?0:1]||t('unit.in',{n:pair(p.inch)})];
 if(own&&id==='sq')return [t('paper.sq')];
 const as={
  inch:()=>t('unit.in',{n:pair(id==='l'&&/KR|TW/.test(where)?[3,5]:p.inch)}),cm:()=>t('unit.cm',{n:pair(p.cm)}),
  r:()=>p.r,cun:()=>p.cun&&p.cun+'寸'
 };
 const written=where==='CN'&&!own?null:WRITTEN[where];
 const [first,second]=written||(/en|hi/.test(language)?['inch','cm']:language==='zh-Hant'?['inch','r']:['cm']);
 if(id==='sq')return [t('paper.sq')+' '+as[first==='cm'?'cm':'inch']()];
 return [as[first](),second&&(as[second]()||as.cm())]
}
// The short name stands on the sheets, the long one in the menu.
export function paperName(id){
 const where=from(id);return PLAIN[id]?plainName(id,where):photoName(id,where,local(where,other?.id===id))[0]
}
export function paperLabel(id,where=region,picked=false){
 if(PLAIN[id]){
  const inch=/letter|legal|tabloid/.test(id)&&/US|CA/.test(region)||where==='PH'&&/letter|oficio/.test(id);
  return [plainName(id,where),inch?t('unit.in',{n:pair([...dims(id)].reverse().map(v=>v/25.4))}):metric(id)]
 }
 const own=local(where,picked),[name,more]=photoName(id,where,own);
 return [name+(more?' ('+more+')':''),own&&!/ × /.test(name)?metric(id):'']
}
// For file names, which keep to plain letters.
export function paperCode(id){
 const japanese=from(id)==='JP'&&local('JP',other?.id===id);
 return (japanese?{'4x6':'KG'}[id]:{l:'3.5X5','2l':'5X7'}[id])||id.replace(/\d{3}$/,'').toUpperCase()
}
