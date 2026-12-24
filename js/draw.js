import {isolate} from './i18n.js';
import {app} from './state.js';
import {DEG, PI, TAU, canvas, cc, clamp, context, line, ss} from './util.js';

export function makeTexture(c){
 const w=c.width,h=c.height,d=context(c).getImageData(0,0,w,h).data;
 return {w,h,d}
}
// The way back from makeTexture().
export function toCanvas(t,c){
 c??=canvas(t.w,t.h);context(c).putImageData(new ImageData(t.d,t.w,t.h),0,0);return c
}
export function sampler(texture,angle,tilt=app.tilt,vertical=app.vertical){
 const {d,w,h}=texture,dx=(.5+angle/360)*w-.5;
 const cr=cc(tilt*DEG),sr=ss(tilt*DEG),cp=cc(vertical*DEG),sp=ss(vertical*DEG);
 const rotate=Math.abs(tilt)+Math.abs(vertical)>.00001;
 return (out,at,longitude,latitude,brightness=1)=>{
   if(rotate){
    const co=cc(latitude),x=ss(longitude)*co,y=ss(latitude),z=cc(longitude)*co;
    const xx=cr*x-sr*y,yr=sr*x+cr*y,yy=cp*yr+sp*z,zz=cp*z-sp*yr;
    longitude=Math.atan2(xx,zz);latitude=Math.asin(clamp(yy,-1,1))
   }
   let u=dx+longitude*w/TAU;u-=Math.floor(u/w)*w;
   const v=clamp((.5-latitude/PI)*h-.5,0,h-1),x=Math.floor(u),y=Math.floor(v),s=u-x,t=v-y;
   let l=(y*w+x)*4,r=x===w-1?l-4*x:l+4,b=y===h-1?0:4*w;
   const aa=(1-s)*(1-t)*brightness,ab=s*(1-t)*brightness,ba=(1-s)*t*brightness,bb=s*t*brightness;
   for(let c=0;c<3;c++,l++,r++)out[at+c]=d[l]*aa+d[r]*ab+d[l+b]*ba+d[r+b]*bb;
   out[at+3]=255
 }
}
export const INK='#1d1d1b',TAB='#dbe9e5',TERRA='#aa422d';
// Glue tab and the edge it goes behind.
export const GREEN='#0c5e56',RED='#a7381a';
// The two differ in shape as well, for black and white prints and for eyes that see both colours alike:
// a circle for the tab, a square for the edge. In between (0 … 1) one turns into the other.
export function badge(g,x,y,r,square=0){
 const h=r*(1-.1*square);g.beginPath();g.roundRect(x-h,y-h,2*h,2*h,h*(1-.75*square))
}
// Page and printed sheets share the font stack that style.css sets for the language.
let stack='',stackFor=null;
export function font(){
 const lang=document.documentElement.lang;
 if(lang!==stackFor){stackFor=lang;stack=getComputedStyle(document.body).fontFamily}
 return stack
}
// Text never runs past `limit`: long translations are set smaller instead.
export function label(g,t,x,y,size=3.1,col=INK,weight=500,align='left',limit=Infinity){
 g.save();g.direction=/[\u0590-\u08ff]/.test(t)?'rtl':'ltr';t=String(t).split('　').map(isolate).join('　');g.fillStyle=col;g.textAlign=align;g.textBaseline='middle';
 const family=font();g.font=weight+' '+size+'px '+family;
 const w=limit<Infinity?g.measureText(t).width:0;
 if(w>limit)g.font=weight+' '+size*limit/w+'px '+family;
 g.fillText(t,x,y);g.restore();
}
export function crease(g,p,q,fade){
 g.save();g.globalCompositeOperation='difference';
 line(g,...p,...q,fade?'rgba(185,185,185,.49)':'rgba(190,190,190,.86)',fade?.12:.17,[1.32,.86]);g.restore()
}
export function texture(f,sample,px){
 const c=canvas(f.w*px,f.h*px),ctx=context(c),b=ctx.createImageData(c.width,c.height),a=f.space[0],dx=f.w/c.width;
 const [kx,ky,kz]=f.u.map(v=>v*dx);
 for(let j=0,i=0;j<c.height;j++){
  const u=f.x0+.5*dx,t=f.y0+(j+.5)*f.h/c.height;
  let x=a[0]+f.u[0]*u+f.v[0]*t,y=a[1]+f.u[1]*u+f.v[1]*t,z=a[2]+f.u[2]*u+f.v[2]*t;
  for(let k=0;k<c.width;k++,x+=kx,y+=ky,z+=kz,i+=4)sample(b.data,i,Math.atan2(x,z),Math.atan2(y,Math.sqrt(x*x+z*z)))
 }
 ctx.putImageData(b,0,0);return c
}
