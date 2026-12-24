import {toCanvas} from './draw.js';
import {isolate, language, t} from './i18n.js';
import {number} from './region.js';
import {sheet} from './sheet.js';
import {app} from './state.js';
import {canvas, context, el} from './util.js';

// "See what was sent": the records that js/count.js noted, in plain words, next to what never leaves the device.
const box=el('sent'),records=window.sentRecords||[],has=(...names)=>names.find(n=>new RegExp(n).test(navigator.userAgent));
const list=parts=>parts.filter(Boolean).join({ja:'、','zh-Hans':'、','zh-Hant':'、',ar:'، '}[language]||', ');
const host=url=>{try{return new URL(url).host}catch{return url}};
const tongue=code=>{try{return new Intl.DisplayNames(language,{type:'language'}).of(code)}catch{return code}};
const EVENTS=['page_view','scroll','click','user_engagement'];
function rows(first){
 const system=has('iPhone','iPad','Android','Windows','Mac','CrOS','Linux'),known={CrOS:'ChromeOS'},browser={Edg:'Edge',FxiOS:'Firefox',CriOS:'Chrome'},name=has('Edg','Firefox','FxiOS','Chrome','CriOS','Safari');
 return [
  ['sent.page',first.dt],
  ['sent.did',list([...new Set(records.map(r=>EVENTS.includes(r.en)?t('did.'+r.en):r.en))])],
  ['sent.from',first.dr?host(first.dr):t('sent.direct')],
  ['sent.device',list([(known[system]||system||'')+(first.uam?' ('+first.uam+')':''),browser[name]||name])],
  ['sent.screen',list([isolate((first.sr||'').replace('x','×')),first.ul&&tongue(first.ul)])],
  ['sent.place',t('sent.city')],
  ['sent.cookie',first.cid]
 ]
}
function picture(id,from,w){
 const c=el(id),g=(c.width=w,c.height=Math.round(w*from.height/from.width),context(c));
 g.imageSmoothingQuality='high';g.drawImage(from,0,0,c.width,c.height)
}
function draw(){
 const first=records[0];
 el('sentNone').hidden=!!first;el('sentList').hidden=!first;
 el('sentList').replaceChildren(...first?rows(first).flatMap(([key,value])=>{
  const [dt,dd,own]=['dt','dd','bdi'].map(tag=>document.createElement(tag));
  // The long cookie number may break at its point.
  own.append(...(value||'–').split(key==='sent.cookie'?/(?<=\.)/:/$^/).flatMap((part,i)=>i?[document.createElement('wbr'),part]:[part]));
  dt.textContent=t(key);dd.append(own);
  return [dt,dd]
 }):[]);
 // The bars compare what was sent with the photo that was not.
 const sizes=[records.reduce((sum,r)=>sum+r.bytes,0),app.demo?0:app.photoBytes],most=Math.max(...sizes);
 el('sentSizes').hidden=!first||!sizes[1];
 ['sentAmount','photoAmount'].forEach((id,i)=>{
  const kb=sizes[i]/1024;
  el(id).querySelector('i').style.width=Math.max(.4,sizes[i]/most*100)+'%';
  el(id).querySelector('b').textContent=isolate(number(kb,kb<10?1:0)+' KB')
 })
}
export function setupSent(){
 el('sentOpen').onclick=()=>{
  el('keptPictures').hidden=app.demo;
  for(const e of box.querySelectorAll('.unseen'))e.hidden=!app.demo;
  if(!app.demo){picture('keptPhoto',toCanvas(app.smallSource),480);picture('keptSheet',sheet(3,0,false,false),480)}
  draw();box.showModal()
 };
 el('sentClose').onclick=()=>box.close();
 addEventListener('sent',()=>{if(box.open)draw()})
}
