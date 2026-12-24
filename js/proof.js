import {font, label} from './draw.js';
import {isolate, t} from './i18n.js';
import {checkLine} from './region.js';
import {maskPhoto, tonePhoto} from './tone.js';
import {canvas, clamp, context, line} from './util.js';

// Contact-sheet candidates. All are absolute settings derived from one frozen baseline.
const proofKeys=['light','contrast','shadows','highlights','saturation','warmth','sharpness'];
// The position of a topic is part of the printed code, so new ones go to the end.
export const proofTopics=['skin','light','warmth','scenery','mixed'],proofSteps=['small','medium','large'];
export function proofOptions({base,topic,step}){
 const series=[
  [['lighter',{light:13}],['softShadows',{shadows:27,contrast:-8}],['cooler',{warmth:-18}],['warmer',{warmth:18}],['natural',{light:11,shadows:18,saturation:-6}]],
  [['dark',{light:-30}],['darkBit',{light:-15}],['lightBit',{light:12}],['lighter',{light:24}],['lightMore',{light:36}]],
  [['cooler',{warmth:-34}],['coolBit',{warmth:-17}],['warmBit',{warmth:15}],['warmer',{warmth:30}],['warmMore',{warmth:45}]],
  [['paler',{saturation:-22}],['vivid',{saturation:22}],['brightShadows',{shadows:30}],['calmSky',{highlights:-32}],['crisp',{contrast:18,saturation:12}]],
  [['lighter',{light:20}],['dark',{light:-18}],['vivid',{saturation:24}],['cooler',{warmth:-20}],['warmer',{warmth:20}]]
 ][topic];
 const variants=[{title:t('proof.now'),detail:'±0',tone:{...base}}],scale=[.5,1,1.55][step];
 for(const [hint,deltas] of series){
   const tone={...base};let title=t('proof.'+hint),clipped=false;
   for(const [k,v] of Object.entries(deltas)){
     const val=base[k]+Math.round(v*scale);
     tone[k]=clamp(val,-100,100);clipped=clipped||tone[k]!==val
   }
   const unique=()=>!variants.some(q=>proofKeys.every(k=>q.tone[k]===tone[k]));
   if(!unique()){
    const k=Object.keys(deltas)[0],unit=base[k]>0?-1:1;
    for(let j=1;j<=10&&!unique();j++)tone[k]=clamp(base[k]+unit*j*Math.round(10*scale),-100,100);
    clipped=true
   }
   const text=Object.keys(deltas).filter(k=>tone[k]!==base[k]).map(k=>t('tone.'+k)+' '+isolate((tone[k]>base[k]?'+':'−')+Math.abs(tone[k]-base[k])));
   if(clipped)title=text[0];
   variants.push({title,detail:text.join('　'),tone})
 }
 return variants
}
// A human-readable notation for the seven slider positions, group and spacing.
// No photographs, region positions, filenames or masks are stored in this code.
const proofAlphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function proofCode({base,topic,step}){
 let bits=BigInt(topic*3+step);
 for(const k of proofKeys)bits=k==='sharpness'?bits*101n+BigInt(base[k]):bits*201n+BigInt(base[k]+100);
 bits=bits*11n+bits%11n;
 let word='';
 for(let i=0;i<12;i++){word=proofAlphabet[Number(bits%32n)]+word;bits/=32n}
 return word.match(/.{4}/g).join('-')
}
export function readProofCode(word){
 const key=word.normalize('NFKC').toUpperCase().replace(/[\s‐ー−-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
 if(key.length!==12)return null;
 let value=0n;
 for(const ch of key){
  const j=proofAlphabet.indexOf(ch);if(j<0)return null;
  value=value*32n+BigInt(j)
 }
 let bits=value/11n;if(bits%11n!==value%11n)return null;
 const base={};
 for(const k of [...proofKeys].reverse()){
  const sharp=k==='sharpness',m=sharp?101n:201n;
  base[k]=Number(bits%m)-(sharp?0:100);bits/=m
 }
 if(bits>=BigInt(proofTopics.length*proofSteps.length))return null;
 return {base,topic:Math.floor(Number(bits)/3),step:Number(bits%3n)}
}
// Apply masks before cropping so an object outside the crop cannot be uncovered by it.
function proofCrop(t,area,limitW,limitH){
 const w0=t.w,h0=t.h,sw=area.w*w0,sh=area.h*h0;
 const scale=Math.min(1,limitW/sw,limitH/sh);
 const c=canvas(Math.max(1,sw*scale),Math.max(1,sh*scale)),w=c.width,h=c.height,g=context(c);
 const im=g.createImageData(w,h),d=im.data;
 const X=area.x*w0,Y=area.y*h0,iw=sw/w,ih=sh/h;
 // Sample a grid when shrinking, with periodic horizontal coordinates.
 const sampleCount=clamp(Math.ceil(iw),1,4),factor=1/(sampleCount*sampleCount);
 for(let y=0,p=0;y<h;y++){
   for(let x=0;x<w;x++){
    let red=0,green=0,blue=0;
    for(let j=0;j<sampleCount;j++){
     const iy=clamp(Math.floor(Y+(y+(j+.5)/sampleCount)*ih),0,h0-1);
     for(let k=0;k<sampleCount;k++){
      const ix=Math.floor(X+(x+(k+.5)/sampleCount)*iw);
      const i=(iy*w0+(ix%w0+w0)%w0)*4;
      red+=t.d[i];green+=t.d[i+1];blue+=t.d[i+2]
     }
    }
    d[p++]=red*factor;d[p++]=green*factor;d[p++]=blue*factor;d[p++]=255
   }
 }
 g.putImageData(im,0,0);return c
}
export function fitProofPreview(c,im){
 const g=context(c),scale=Math.min(c.width/im.width,c.height/im.height),w=im.width*scale,h=im.height*scale;
 g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
 g.imageSmoothingQuality='high';g.drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h)
}
// For local comparisons keep a one-pixel halo for the 3×3 sharpness kernel.
// The left and right borders meet on the sphere. Masks can depend on pixels
// far outside the window, so keep them in the complete panorama's coordinates.
export function proofWindow(texture,masks,area,maxW,maxH){
 const {w,h,d}=texture;
 let source=texture,box=area;
 if(!masks.length&&area.w*area.h<.42){
  const xf=area.x*w,yf=area.y*h;
  const left=Math.floor(xf)-1,top=Math.max(0,Math.floor(yf)-1);
  const W=Math.ceil(xf+w*area.w)-left+1,H=Math.min(h,Math.ceil(yf+h*area.h)+1)-top;
  const pixels=new Uint8ClampedArray(4*W*H);
  for(let j=0;j<H;j++){
   for(let i=0;i<W;){
    const start=(left+i+w)%w,n=Math.min(w-start,W-i),from=4*((top+j)*w+start);
    pixels.set(d.subarray(from,from+4*n),4*(j*W+i));i+=n
   }
  }
  source={w:W,h:H,d:pixels};
  box={x:(xf-left)/W,y:(yf-top)/H,w:area.w*w/W,h:area.h*h/H}
 }
 return tone=>{
   const toned=tonePhoto(source,tone);
   const colored=maskPhoto(toned,masks,toned!==source);
   return proofCrop(colored,box,maxW,maxH)
 }
}
// A neutral contact sheet. Dimensions stay in millimetres until they reach the canvas.
// Do not stretch a selection to fill a cell, even on square paper.
export function drawProofPage({W,H,px,items,stamp,topic,area}){
 const sheet=canvas(W*px,H*px),g=context(sheet);
 const ink='#1d1d1b';
 const k=clamp(Math.pow(W/178,.72),.81,1.68),side=8*k,gutter=4.8*k;
 const right=W-side,available=W-2*side;
 g.fillStyle='#fff';g.fillRect(0,0,sheet.width,sheet.height);
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 function width(s,size,weight=400,family=font()){
   g.font=weight+' '+(size*px)+'px '+family;
   return g.measureText(s).width/px
 }
 function display(s,x,y,size,col,align='left'){
   g.direction=document.documentElement.dir||'ltr';   g.font='700 '+(size*px)+'px '+font();g.textBaseline='middle';g.textAlign=align;
   g.fillStyle=col;g.fillText(s,x*px,y*px)
 }
 function text(s,x,y,size,col=ink,weight=400,align='left',limit=Infinity){
   const fit=Math.min(1,limit/Math.max(.01,width(s,size,weight)));
   label(g,s,x*px,y*px,size*fit*px,col,weight,align)
 }
 const head=t('proof.title'),headSize=5*k,headerY=9.35*k;
 const key=String(stamp||''),keySize=4.15*k,codeStart=right-width(key,keySize,700);
 const tag=t('proof.code'),tagSize=2.72*k,tagX=codeStart-1.95*k;
 display(head,side,headerY,headSize,ink);
 const topicX=side+width(head,headSize,700)+4.1*k;
 text(topic,topicX,headerY+.5*k,3.34*k,ink,400,'left',tagX-width(tag,tagSize)-topicX-3*k);
 text(tag,tagX,headerY+.38*k,tagSize,ink,400,'right');
 text(key,right,headerY+.24*k,keySize,ink,700,'right');

 const cell=(available-2*gutter)/3,top=17*k,bottom=H-15.4*k,caption=10.55*k;
 const gap=3.7*k,maxH=(bottom-top-gap)/2-caption;
 const aspect=area&&area.w>0&&area.h>0?2*area.w/area.h:items[0].image.width/items[0].image.height;
 const iw=Math.min(cell,maxH*aspect),ih=Math.min(maxH,cell/aspect);
 const rowH=ih+caption,space=bottom-top-2*rowH-gap;
 const titleSize=3.46*k,detailSize=2.78*k,labelGap=6.9*k,room=cell-labelGap;
 const titleW=Math.max(...items.map(item=>width(item.title,titleSize,700)));
 const detailW=Math.max(...items.map(item=>width(item.detail,detailSize)));
 const labelW=labelGap+Math.min(room,Math.max(titleW,detailW));
 const titleScale=Math.min(1,room/Math.max(.01,titleW)),detailScale=Math.min(1,room/Math.max(.01,detailW));
 for(const [i,item] of items.entries()){
   const mid=side+(i%3)*(cell+gutter)+cell/2;
   const cy=top+space*.315+Math.floor(i/3)*(rowH+gap+.37*space)+ih/2;
   const image=item.image,ratio=Math.min(iw/image.width,ih/image.height);
   const dw=Math.max(1,Math.round(px*ratio*image.width)),dh=Math.max(1,Math.round(px*ratio*image.height));
   g.drawImage(image,Math.round(mid*px-dw/2),Math.round(cy*px-dh/2),dw,dh);
   const y=cy+ih/2;
   if(iw<.84*labelW){
     // Keep the number attached to a narrow portrait, even with three adjustments.
     const left=mid-(width(item.title,titleSize*titleScale,700)+4.55*k)/2;
     display(String(i+1),left+1.4*k,y+3.3*k,4.76*k,ink,'center');
     text(item.title,left+4.55*k,y+3.55*k,titleSize*titleScale,ink,700);
     text(item.detail,mid,y+7.72*k,detailSize*detailScale,ink,400,'center')
   }else{
     const left=mid-Math.max(iw,labelW)/2;
     display(String(i+1),left+2.1*k,y+5.35*k,7.18*k,ink,'center');
     text(item.title,left+labelGap,y+3.55*k,titleSize*titleScale,ink,700);
     text(item.detail,left+labelGap,y+7.72*k,detailSize*detailScale,ink)
   }
 }
 // The physical distance between the end ticks is invariant, including on L and A3.
 const check=checkLine(),scaleStart=right-check.mm,stripY=H-11.16*k,stripH=3.36*k;
 const guideY=stripY+stripH;
 for(let i=0;i<=10;i++){
   const v=Math.round(255*i/10),x0=Math.round((scaleStart+check.mm*i/11)*px),x1=Math.round((scaleStart+check.mm*(i+1)/11)*px);
   g.fillStyle='rgb('+v+','+v+','+v+')';g.fillRect(x0,stripY*px,x1-x0,stripH*px)
 }
 g.lineWidth=.11*px;g.strokeStyle='#9ba1a6';g.strokeRect(scaleStart*px,stripY*px,check.mm*px,stripH*px);
 line(g,scaleStart*px,guideY*px,right*px,guideY*px,'#34383e',.14*px);
 for(let j=0,n=2*check.parts;j<=n;j++){
   const x=(scaleStart+check.mm*j/n)*px;
   line(g,x,guideY*px,x,(guideY+(j===0||j===n?1.65:j%2?.65:1.17)*k)*px,'#34383e',.14*px)
 }
 const footY=stripY+2.1*k;
 text(check.label,scaleStart-2*k,footY,2.72*k,ink,400,'right');
 const note=t('proof.note');
 text(note,side,footY,2.92*k,ink,400,'left',scaleStart-side-15*k);
 return sheet
}
