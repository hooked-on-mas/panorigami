// A button that is switched off or taken away while the keyboard is on it would leave the keyboard nowhere. The nearest
// control in the same group takes over, or the button itself again when it is back.
const CONTROLS='button,input,select,summary,a[href],[tabindex]';
const usable=e=>!e.disabled&&e.tabIndex>=0&&e.checkVisibility?.({visibilityProperty:true})!==false&&e.getClientRects().length>0;
const away=()=>document.activeElement===document.body;
let on=null;
addEventListener('focusin',e=>{on=e.target});
// Leaving on purpose, by a click beside the controls, is no loss.
addEventListener('focusout',e=>{if(!e.relatedTarget&&document.hasFocus()&&usable(e.target))on=null});
addEventListener('pointerdown',()=>{if(away())on=null},true);
function stay(){
 if(!on?.isConnected||document.activeElement!==on&&!away())return;
 if(usable(on)){if(away())on.focus({preventScroll:true});return}
 const limit=on.closest('dialog')||document.body;
 for(let box=on.parentElement;box&&limit.contains(box);box=box.parentElement){
  const all=[...box.querySelectorAll(CONTROLS)].filter(e=>e===on||usable(e)),at=all.indexOf(on),next=all[at+1]||all[at-1];
  if(next){next.focus({preventScroll:true});return}
  if(box===limit)return
 }
}
new MutationObserver(stay).observe(document.body,{subtree:true,attributes:true,attributeFilter:['disabled','hidden']});

// Puts new controls in the place of old ones, and the keyboard where it was.
export function renew(box,items){
 const at=[...box.children].findIndex(e=>e.contains(document.activeElement));
 box.replaceChildren(...items);
 const same=box.children[at];(same?.querySelector('input')||same)?.focus({preventScroll:true})
}

// A finger that wants to scroll often comes down on a slider, which jumps there at once. As soon as the browser takes the
// finger for scrolling, the slider goes back.
let slid=null;
addEventListener('pointerdown',e=>{slid=e.pointerType!=='mouse'&&e.target.type==='range'?{input:e.target,value:e.target.value}:null},true);
addEventListener('pointercancel',()=>{
 const was=slid;slid=null;
 if(!was||was.input.value===was.value)return;
 was.input.value=was.value;for(const type of ['input','change'])was.input.dispatchEvent(new Event(type,{bubbles:true}))
},true);
