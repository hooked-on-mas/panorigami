import {closeEarth, openEarth, showSpoken} from './earth.js';
import {LANGUAGES, language} from './i18n.js';
import {el, narrow} from './util.js';

// The list of languages. While it is open, the globe on the mat shows where the marked one is spoken.
const list=el('languages'),opener=el('lang');
let host=null,marked='';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Marks a language in the list and on the globe.
function mark(code){
 marked=code;
 for(const b of list.children){const on=b.dataset.code===code;b.classList.toggle('on',on);b.tabIndex=on?0:-1}
 return showSpoken(code)
}

export const isChoosing=()=>!list.hidden;
export function showCurrent(){
 el('langName').textContent=LANGUAGES[language];opener.setAttribute('aria-label','Language: '+LANGUAGES[language]);
 for(const b of list.children)b.setAttribute('aria-selected',String(b.dataset.code===language))
}
async function open(){
 list.hidden=el('spoken').hidden=false;document.body.classList.add('choosing');opener.setAttribute('aria-expanded','true');
 if(narrow())scrollTo({top:0});
 mark(language);list.querySelector('[aria-selected=true]').focus({preventScroll:true});
 const view=await host.foldUp();
 if(isChoosing())openEarth(view,marked)
}
// `now` skips the way back from the map to the photo.
export function closeLanguages(now=false){
 if(!isChoosing())return;
 const inside=list.contains(document.activeElement);
 list.hidden=el('spoken').hidden=true;document.body.classList.remove('choosing');opener.setAttribute('aria-expanded','false');
 closeEarth(now||host.isFlat());if(inside)opener.focus();
 host.closed()
}
async function pick(code){
 const turned=mark(code);
 await host.change(code);
 // Let the globe arrive before it goes away.
 await turned;await wait(420);
 if(language===code)closeLanguages()
}
// `host` is the page: change(code), foldUp() for the finished shape and its view, isFlat() and closed().
export function setupLanguages(page){
 host=page;
 list.replaceChildren(...Object.entries(LANGUAGES).map(([code,name])=>{
  const b=document.createElement('button');b.setAttribute('role','option');b.dataset.code=b.lang=code;b.textContent=name;b.tabIndex=-1;
  b.onpointerenter=e=>{if(e.pointerType==='mouse'){b.focus({preventScroll:true});mark(code)}};
  b.onfocus=()=>mark(code);b.onclick=()=>pick(code);return b
 }));
 opener.onclick=()=>isChoosing()?closeLanguages():open();
 list.onkeydown=e=>{
  const all=[...list.children],i=all.indexOf(document.activeElement),columns=getComputedStyle(list).gridTemplateColumns.split(' ').length;
  const side=document.documentElement.dir==='rtl'?-1:1;
  const to={ArrowDown:i+columns,ArrowUp:i-columns,ArrowRight:i+side,ArrowLeft:i-side,Home:0,End:all.length-1}[e.key];
  if(to===undefined)return;
  e.preventDefault();all[to]?.focus()
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isChoosing()){e.preventDefault();closeLanguages();opener.focus()}})
}
