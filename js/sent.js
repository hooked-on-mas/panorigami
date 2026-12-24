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
const EVENTS=['page_view','click','user_engagement'];
const event=r=>(EVENTS.includes(r.en)?t('did.'+r.en):r.en)+(r['ep.link_url']?' '+isolate('('+host(r['ep.link_url'])+')'):'');
// "Google Chrome;143.0.7499.110|Chromium;143.0.7499.110|Not A Brand;24": the browser and its full version, where it tells them.
const brand=(list='')=>decodeURIComponent(list).split('|').map(b=>b.split(';')).find(([n])=>n&&!/^Chromium$|Not.*Brand/i.test(n))?.join(' ').replace(/^(Google|Microsoft) /,'');
function rows(first){
 const agent=navigator.userAgent,system=has('iPhone','iPad','Android','Windows','Mac','CrOS','Linux'),known={CrOS:'ChromeOS'};
 const browser={Edg:'Edge',OPR:'Opera',SamsungBrowser:'Samsung Internet',FxiOS:'Firefox',CriOS:'Chrome'},tag=has('Edg','OPR','SamsungBrowser','Firefox','FxiOS','Chrome','CriOS','Safari');
 const name=brand(first.uafvl)||[browser[tag]||tag,agent.match(new RegExp((tag==='Safari'?'Version':tag)+'\\/([\\d.]+)'))?.[1]].filter(Boolean).join(' ');
 // Windows 11 calls itself 13 or higher here. Phones also tell their version in the name of the browser.
 const release=first.uap==='Windows'&&first.uapv?parseInt(first.uapv)>=13?'11':'10':first.uapv||agent.match(/(?:Android|iPhone OS|CPU OS) ([\d._]+)/)?.[1].replaceAll('_','.');
 const more=[first.uam,[first.uaa,first.uab].filter(Boolean).join(' ')].filter(Boolean).join(', ');
 return [
  ['sent.page',[first.dt,first.dl?.replace(/^https?:\/\//,'')].filter(Boolean).join('\n')],
  ['sent.did',list([...new Set(records.map(event))])],
  ['sent.from',first.dr?host(first.dr):t('sent.direct')],
  ['sent.device',list([[known[system]||system,release,more&&'('+more+')'].filter(Boolean).join(' '),name].map(v=>v&&isolate(v)))],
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
  el(id).querySelector('b').textContent=isolate(number(kb,kb<10?1:0)+' '+({fr:'Ko',ru:'КБ'}[language]||'KB'))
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
