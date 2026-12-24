// A button that is switched off or taken away while the keyboard is on it would leave the keyboard nowhere. The keyboard
// waits on the group around the button then: another press does nothing there, Tab goes on from the same place, and the
// button gets the keyboard back when it can be used again.
const shown=e=>e.checkVisibility?.({visibilityProperty:true})!==false&&e.getClientRects().length>0;
const usable=e=>!e.disabled&&e.tabIndex>=0&&shown(e);
// ring: whether the button showed the ring of the keyboard. Whoever clicks needs none of this.
let on=null,ring=false,group=null;
const nowhere=()=>[document.body,group].includes(document.activeElement);
addEventListener('focusin',e=>{if(e.target!==group){on=e.target;ring=on.matches(':focus-visible')}});
addEventListener('focusout',e=>{
 const left=e.target,here=left===group?shown(left):usable(left);
 if(left===group){group.removeAttribute('tabindex');group=null}
 // Leaving on purpose, by a click beside the controls, is no loss.
 if(!e.relatedTarget&&document.hasFocus()&&here)on=null
});
addEventListener('pointerdown',()=>{if(nowhere())on=null},true);
function stay(){
 if(!ring||!on?.isConnected||document.activeElement!==on&&!nowhere())return;
 if(usable(on)){if(document.activeElement!==on)on.focus({preventScroll:true});return}
 if(group)return;
 let box=on.parentElement;while(box!==document.body&&!shown(box))box=box.parentElement;
 if(box===document.body||box.hasAttribute('tabindex'))return;
 group=box;box.tabIndex=-1;box.focus({preventScroll:true})
}
new MutationObserver(stay).observe(document.body,{subtree:true,attributes:true,attributeFilter:['disabled','hidden']});

// Puts new controls in the place of old ones, and the keyboard where it was.
export function renew(box,items){
 const at=[...box.children].findIndex(e=>e.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'));
 box.replaceChildren(...items);
 const same=box.children[at];(same?.querySelector('input')||same)?.focus({preventScroll:true})
}

// A finger that wants to scroll often comes down on a slider, which jumps there at once. Nobody hears of that until the
// finger moves sideways or taps. If the browser takes the finger for scrolling, the slider goes back, and also if the
// finger only stopped the page from gliding, which makes no click.
let touch=null;
const undo=()=>{if(touch)touch.input.value=touch.value;touch=null};
addEventListener('pointerdown',e=>{undo();touch=e.pointerType!=='mouse'&&e.target.type==='range'?{input:e.target,value:e.target.value,x:e.clientX,y:e.clientY}:null},true);
for(const type of ['input','change'])addEventListener(type,e=>{if(touch?.input===e.target)e.stopImmediatePropagation()},true);
const meant=()=>{const {input,value}=touch;touch=null;if(input.value!==value)input.dispatchEvent(new Event('input',{bubbles:true}))};
addEventListener('pointermove',e=>{if(touch&&Math.abs(e.clientX-touch.x)>Math.max(6,Math.abs(e.clientY-touch.y)))meant()},true);
addEventListener('click',e=>{if(touch?.input===e.target)meant()},true);
addEventListener('pointerup',()=>{const now=touch;if(now)setTimeout(()=>{if(touch===now)undo()},400)},true);
addEventListener('pointercancel',undo,true);
