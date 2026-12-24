export const PI=Math.PI,TAU=2*PI,DEG=PI/180,ss=Math.sin,cc=Math.cos;
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
export const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// The page in one column, as on a phone held upright. The style sheet has the same condition.
export const narrow=()=>matchMedia('(max-width:559px),(max-width:900px) and (min-height:501px)').matches;
export const el=id=>document.getElementById(id);
export function canvas(w,h=w){let c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c}
export function context(c){return c.getContext('2d')}
// Calls done() when a slider comes to rest: once per drag, and not at every repeat of a held key.
export function onRest(input,done){
 let held=false;
 input.addEventListener('keydown',e=>{held=e.repeat});
 input.addEventListener('keyup',()=>{if(held){held=false;done()}});
 input.onchange=()=>{if(!held)done()}
}
// Tells the style sheet which part of a slider's track to fill: from zero to the handle.
export function fill(input){
 const lo=+input.min,at=v=>(clamp(v,lo,+input.max)-lo)/(input.max-lo),a=at(0),b=at(+input.value);
 input.style.setProperty('--from',Math.min(a,b));input.style.setProperty('--to',Math.max(a,b))
}
// A button that shows something else for as long as it is held, or until the next click after a short one.
export function peek(button,isOn,set){
 let was=false,since=0;
 button.onpointerdown=e=>{if(e.button)return;button.setPointerCapture(e.pointerId);was=isOn();since=e.timeStamp;set(true)};
 button.onpointerup=e=>{if(since&&(was||e.timeStamp-since>400))set(false);since=0};
 button.onpointercancel=()=>{if(since)set(false);since=0};
 // A click without a pointer comes from the keyboard or a screen reader.
 button.onclick=e=>{if(!e.detail)set(!isOn())}
}
export function vec(p,a,k=1){return [p[0]+a[0]*k,p[1]+a[1]*k,p[2]+a[2]*k]}
export function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
export function path(c,points,close=true){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath();
}
export function line(c,x1,y1,x2,y2,color,width,dashes=[]){
 c.save();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dashes);path(c,[[x1,y1],[x2,y2]],false);c.stroke();c.restore()
}
