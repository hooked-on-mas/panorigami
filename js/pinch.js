import {clamp} from './util.js';

// Pinching or scrolling over the picture zooms and moves the picture.
// Left alone, the browser would zoom the whole page instead.
// With `scrolls`, every kind of scrolling zooms for as long as it returns true.
export function pinchZoom(dialog,surface,{scale,zoom,pan,cancel,scrolls}){
 const at=(x,y)=>{const b=surface.getBoundingClientRect();return {x:(x-b.left)/b.width,y:(y-b.top)/b.height}};
 let last=-Infinity,touchpad=false,pinch=null,from=1;
 // Browsers report a touchpad pinch as a wheel event with Ctrl held.
 dialog.addEventListener('wheel',e=>{
  const over=surface.contains(e.target);
  if(e.ctrlKey){
   e.preventDefault();
   if(over)zoom(scale()*Math.exp(clamp(-e.deltaY*.01,-.4,.4)),at(e.clientX,e.clientY));
   return
  }
  if(!over)return;
  if(scrolls){
   if(scrolls()){e.preventDefault();zoom(scale()*Math.exp(clamp(-e.deltaY*(e.deltaMode?33:1)*.002,-.25,.25)),at(e.clientX,e.clientY))}
   return
  }
  // A mouse wheel turns in large steps. Two fingers send small ones, sideways too.
  if(e.timeStamp-last>250)touchpad=e.deltaMode===0&&(e.deltaX!==0||Math.abs(e.deltaY)<50);
  last=e.timeStamp;
  if(!touchpad){e.preventDefault();zoom(scale()*(e.deltaY<0?1.22:1/1.22),at(e.clientX,e.clientY));return}
  if(scale()>1||Math.abs(e.deltaX)>Math.abs(e.deltaY)){
   const b=surface.getBoundingClientRect();
   e.preventDefault();pan(e.deltaX/b.width,e.deltaY/b.height)
  }
 },{passive:false});
 // Safari on a Mac has its own pinch events.
 dialog.addEventListener('gesturestart',e=>{e.preventDefault();from=scale()});
 dialog.addEventListener('gesturechange',e=>{
  e.preventDefault();if(!pinch&&surface.contains(e.target))zoom(from*e.scale,at(e.clientX,e.clientY))
 });
 dialog.addEventListener('gestureend',e=>e.preventDefault());
 // Two fingers on a touch screen.
 const fingers=({touches:[a,b]})=>({d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,p:at((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)});
 surface.addEventListener('touchstart',e=>{
  if(e.touches.length!==2)return;
  e.preventDefault();cancel();pinch={...fingers(e),z:scale()}
 },{passive:false});
 surface.addEventListener('touchmove',e=>{
  if(!pinch||e.touches.length!==2)return;
  e.preventDefault();const {d,p}=fingers(e);
  pan(pinch.p.x-p.x,pinch.p.y-p.y);zoom(pinch.z*d/pinch.d,p);pinch.p=p
 },{passive:false});
 for(const k of ['touchend','touchcancel'])surface.addEventListener(k,e=>{if(e.touches.length<2)pinch=null})
}
