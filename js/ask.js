import {t} from './i18n.js';
import {el} from './util.js';

// One Escape can close this question and the dialog under it. That dialog then opens again without asking.
let left=-Infinity;
export const justAsked=()=>performance.now()-left<300;
// Shows a question with one button per answer. Escape gives the last answer.
function ask(title,answers){
 const box=el('ask');
 return new Promise(done=>{
  let answer=answers.at(-1)[1];
  el('askTitle').textContent=t(title);
  box.replaceChildren(el('askTitle'),...answers.map(([key,value],i)=>{
   const b=document.createElement('button');b.textContent=t(key);b.classList.toggle('main',!i);b.onclick=()=>{answer=value;box.close()};return b
  }));
  box.onclose=()=>{left=performance.now();done(answer)};
  box.showModal();box.querySelector('button').focus()
 })
}
export const askToSave=()=>ask('ask.title',[['ask.save','save'],['ask.discard','discard'],['ask.stay','stay']]);
export const askToReplace=()=>ask('ask.replace',[['ask.change',true],['cancel',false]]);
