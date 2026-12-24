import {clamp} from './util.js';

// All adjustments operate on an immutable, unrotated equirectangular texture.
export function tonePhoto(texture,s={}){
 const {w,h,d}=texture,amount=k=>clamp((+s[k]||0)*.01,-1,1);
 const light=amount('light'),contrast=amount('contrast'),low=amount('shadows'),high=amount('highlights');
 const warm=amount('warmth'),sat=amount('saturation'),sharp=Math.max(0,amount('sharpness'));
 if(!(light||contrast||low||high||warm||sat||sharp))return texture;
 const out=new Uint8ClampedArray(d.length);
 // Smooth monotone curves in log-odds space. Retain pure black and paper white.
 // A quarter-level LUT avoids evaluating exponentials at each pixel.
 const delta=new Float32Array(1021),chroma=new Float32Array(1021),tint=new Float32Array(1021);
 const slope=Math.exp(.49*contrast);
 for(let j=0;j<=1020;j++){
   const v=j/1020,u=1-v;
   let t=v;
   if(j&&j<1020&&(light||contrast||low||high)){
     const a=Math.log(v/u)+2*(low*u*u*u+high*v*v*v);
     t=1/(1+Math.exp(-slope*a-1.22*light))
   }
   delta[j]=255*(t-v);
   chroma[j]=(1+sat)*(v?1+.32*(Math.min(1.8,t/v)-1):1);
   tint[j]=4*t*(1-t)*warm;
 }
 // Separable 3x3 unsharp mask. Only three blurred luma rows are held.
 // The panorama wraps east-west while the two poles stay independent.
 function row(buf,start){
   let y0=d[start+4*(w-1)]*54+d[start+4*(w-1)+1]*183+d[start+4*(w-1)+2]*19;
   let y1=d[start]*54+d[start+1]*183+d[start+2]*19;
   for(let x=0;x<w;x++){
     const p=x===w-1?start:start+(x+1)*4,y2=d[p]*54+d[p+1]*183+d[p+2]*19;
     buf[x]=(y0+2*y1+y2)/1024;y0=y1;y1=y2
   }
 }
 let above,here,below;
 if(sharp){
   above=new Float32Array(w);here=new Float32Array(w);below=new Float32Array(w);
   row(here,0);above.set(here)
 }
 for(let y=0,i=0;y<h;y++){
   if(sharp)row(below,Math.min(y+1,h-1)*w*4);
   for(let x=0;x<w;x++,i+=4){
     const r=d[i],g=d[i+1],b=d[i+2],luma=54*r+183*g+19*b,L=luma/256,j=(luma+32)>>6;
     let target=L+delta[j];
     if(sharp){
       const detail=L-.25*(above[x]+2*here[x]+below[x]),a=Math.abs(detail);
       target+=sharp*detail*(a/(a+1.6))*(1.5/(1+a/20))
     }
     target=clamp(target,0,255);
     // Shift colour at approximately constant luma. Fit chroma to the
     // printable RGB range uniformly so saturated edges retain their hue.
     const t=tint[j],red=r-L+32*t,green=g-L-(968/183)*t,blue=b-L-40*t;
     let gain=chroma[j];
     const min=Math.min(red,green,blue),max=Math.max(red,green,blue);
     if(target+min*gain<0)gain=-target/min;
     if(target+max*gain>255)gain=(255-target)/max;
     out[i]=target+red*gain;out[i+1]=target+green*gain;out[i+2]=target+blue*gain;out[i+3]=d[i+3]
   }
   if(sharp){const spare=above;above=here;here=below;below=spare}
 }
 return {w,h,d:out}
}
export function autoPhoto(texture){
 const {w,h,d}=texture,hist=new Float64Array(256),step=Math.max(1,Math.floor(w/900));
 let weight=0,total=0,colour=0;
 // Solid-angle weighting keeps stretched pole pixels from dominating the metering.
 for(let y=Math.floor(step/2);y<h;y+=step){
   const area=Math.sin(Math.PI*(y+.5)/h);
   for(let x=Math.floor(step/2);x<w;x+=step){
     const i=4*(y*w+x),r=d[i],g=d[i+1],b=d[i+2],q=area*d[i+3]/255;
     const v=(54*r+183*g+19*b+128)>>8;
     hist[v]+=q;weight+=q;total+=v*q;colour+=(Math.max(r,g,b)-Math.min(r,g,b))*q
   }
 }
 if(!weight)return {light:0,contrast:0,shadows:0,highlights:0,warmth:0,saturation:0,sharpness:0};
 function percentile(p){
   let s=0;
   for(let i=0;i<256;i++){s+=hist[i];if(s>=p*weight)return i}
   return 255
 }
 const lo=percentile(.05),hi=percentile(.95),mid=.55*percentile(.5)+.45*total/weight;
 const bounded=(n,min,max)=>Math.round(clamp(n,min,max));
 const contrastLimit=clamp(1-Math.abs(mid-128)/95,0,1);
 return {
  light:bounded((126-mid)*.62,-39,44),
  contrast:bounded((190-hi+lo)*.18,-7,24*contrastLimit),
  shadows:bounded(.37*(66-percentile(.2))+.23*(36-lo),0,30),
  highlights:bounded(.39*(198-percentile(.8))+.25*(224-hi),-30,0),
  warmth:0,
  saturation:colour?bounded((76-colour/weight)*.16,0,10):0,
  sharpness:hi-lo<25?0:mid<60?7:14
 }
}
// Work in the source panorama, before yaw/pitch/roll and paper projection.
// Coordinates are normalized. A box straddling the seam is one continuous region.
export function maskPhoto(texture,masks,owned=false){
 if(!masks||!masks.length)return texture;
 const {w,h}=texture;
 const rects=[];
 for(const m of masks){
  if(!(m.w>0&&m.h>0))continue;
  const x0=Math.floor(m.x*w+1e-7),y=clamp(Math.floor(m.y*h+1e-7),0,h);
  const W=Math.min(w,Math.max(1,Math.ceil((m.x+m.w)*w-1e-7)-x0));
  const H=Math.min(h,Math.max(y+1,Math.ceil((m.y+m.h)*h-1e-7)))-y;
  if(!(W>0&&H>0))continue;
  const skip=new Int32Array(H);
  if(m.shape==='ellipse'){
   for(let j=0;j<H;j++){
    const dy=(2*j+1)/H-1;
    skip[j]=Math.min((W-1)>>1,Math.ceil((W-1-W*Math.sqrt(1-dy*dy))/2))
   }
  }
  const step=Math.min(Math.sqrt(m.w*w*m.h*h),2*Math.min(m.w*w,m.h*h));
  rects.push({x:(x0%w+w)%w,y,W,H,skip,step,kind:m.kind,level:clamp(Math.round(+m.level||7),1,10)-1})
 }
 if(!rects.length)return texture;
 const d=owned?texture.d:new Uint8ClampedArray(texture.d);
 // The area is at most one panorama wide, so a scan line wraps at most once.
 function paint(box,x0,y0,x1,y1,r,g,b){
  const {x,y,W,skip}=box;
  for(let j=y0;j<y1;j++){
   const left=Math.max(x0,skip[j]),right=Math.min(x1,W-skip[j]);
   const row=(y+j)*w*4;
   let col=(x+left)%w;
   for(let i=left;i<right;i++){
    const k=row+col*4;
    d[k]=r;d[k+1]=g;d[k+2]=b;d[k+3]=255;
    if(++col===w)col=0
   }
  }
 }
 function mosaic(box){
  const {x,y,W,H,level,step}=box;
  // Evenly distribute rounding over the selection. No thin unprocessed last block.
  const size=step/[36,27,20,15,11,8,5,4,3,2][level];
  const cols=Math.max(1,Math.min(Math.floor(W/3),Math.round(W/size)));
  const rows=Math.max(1,Math.min(Math.floor(H/3),Math.round(H/size)));
  for(let j=0;j<rows;j++){
   const top=Math.round(j*H/rows),bottom=Math.round((j+1)*H/rows);
   for(let i=0;i<cols;i++){
    const left=Math.round(i*W/cols),right=Math.round((i+1)*W/cols);
    let r=0,g=0,b=0;
    for(let v=top;v<bottom;v++){
     const row=(y+v)*w*4;
     let col=(x+left)%w;
     for(let u=left;u<right;u++){
      const k=row+col*4;
      r+=d[k];g+=d[k+1];b+=d[k+2];
      if(++col===w)col=0
     }
    }
    const n=(right-left)*(bottom-top);
    paint(box,left,top,right,bottom,r/n,g/n,b/n)
   }
  }
 }
 function blur(box){
  const {x,y,W,H,level,step,skip}=box;
  const r=Math.max(1,Math.round(step*[.022,.034,.048,.067,.094,.125,.172,.227,.29,.4][level]));
  const circular=W===w,rx=Math.min(r,circular?W>>1:W-1),ry=Math.min(r,H-1);
  // Separable running sums. Only the rows we still need for subtraction are saved.
  const sums=new Int32Array(W*3),saved=new Uint8Array((ry+1)*W*4);
  const split=Math.min(W,w-x);
  function add(j){
   const row=(y+j)*w*4;
   let col=x;
   for(let i=0;i<W*3;i+=3){
    const p=row+col*4;
    sums[i]+=d[p];sums[i+1]+=d[p+1];sums[i+2]+=d[p+2];
    if(++col===w)col=0
   }
  }
  for(let pass=0;pass<3;pass++){
   sums.fill(0);
   for(let j=0;j<ry;j++)add(j);
   for(let j=0;j<H;j++){
    const pos=(j%(ry+1))*W*4;
    if(j>ry){
     for(let i=0,p=pos;i<W*3;i+=3,p+=4){
      sums[i]-=saved[p];sums[i+1]-=saved[p+1];sums[i+2]-=saved[p+2]
     }
    }
    if(j+ry<H)add(j+ry);
    const row=(y+j)*w*4;
    if(j+ry+1<H){
     saved.set(d.subarray(row+4*x,row+4*(x+split)),pos);
     if(split<W)saved.set(d.subarray(row,row+4*(W-split)),pos+4*split)
    }
    const height=Math.min(H,j+ry+1)-Math.max(0,j-ry);
    const start=skip[j],end=W-start;
    let lo=circular?start-rx:Math.max(0,start-rx),hi=circular?start+rx+1:Math.min(W,start+rx+1);
    let red=0,green=0,blue=0;
    for(let i=lo;i<hi;i++){
     const k=((i+W)%W)*3;red+=sums[k];green+=sums[k+1];blue+=sums[k+2]
    }
    let col=(x+start)%w;
    for(let i=start;i<end;i++){
     const p=row+col*4,n=(hi-lo)*height;
     d[p]=red/n;d[p+1]=green/n;d[p+2]=blue/n;
     if(++col===w)col=0;
     if(circular||i>=rx){
      const k=(lo<0?lo+W:lo)*3;
      red-=sums[k];green-=sums[k+1];blue-=sums[k+2];lo++
     }
     if(circular||hi<W){
      const k=(hi>=W?hi-W:hi)*3;
      red+=sums[k];green+=sums[k+1];blue+=sums[k+2];hi++
     }
    }
   }
  }
 }
 // Cover first to exclude the hidden region from adjacent averages, and last
 // so that intersecting mosaic and blur selections never overwrite the cover.
 const covers=rects.filter(b=>b.kind==='cover');
 const cover=()=>{for(const b of covers)paint(b,0,0,b.W,b.H,38,57,54)};
 cover();
 for(const b of rects){
  if(b.kind==='cover')continue;
  if(b.W*b.H===1){paint(b,0,0,1,1,38,57,54);continue}
  if(b.kind==='blur')blur(b);else mosaic(b)
 }
 cover();
 return {w,h,d}
}
