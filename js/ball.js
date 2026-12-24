import {dims} from './state.js';
import {PI, cc, clamp} from './util.js';

// Sphere pages. All positions and tabs are in millimetres, including staggered 2L strips.
// The largest is a ball of 4 inches.
export function ballMax(format){
 return format==='2l'||format==='a4'?102:Math.min(102,Math.floor((dims(format)[0]-22)*2/PI))
}
// A whole gore must fit between the margins. Try the two orientations and
// the two positions of the stand. Only the stand may be divided between sheets.
function fitBall(format,d,N=12){
 const [w,h]=dims(format),span=PI*d/N,len=PI*d/2,standH=d*.19;
 const photo=format==='2l',mx=photo?8.1:w<160?9:12,my=photo?12.7:w<160?12.5:16;
 const bottom=photo?8.3:my,roomW=w-2*mx,roomH=h-my-bottom;
 const gap=photo?1.41:2.1;
 // Alternating tips allow a wider strip in the same space, but the
 // edges at half the offset must still have clear cutting margins.
 function spacing(width,n){
   if(n===1)return {step:span,shift:0};
   const step=Math.min(span+(photo?2:gap),(width-span)/(n-1));
   const shift=step>=span+gap?0:d*Math.acos(clamp((step-gap)/span,0,1));
   return {step,shift}
 }
 let best;
 for(const rotate of [false,true]){
   const capacity=(a,b)=>{
     const width=rotate?b:a,along=rotate?a:b;
     if(along<len||width<span)return 0;
     const shift=photo?Math.min(.47*d,along-len):0;
     return 1+Math.floor((width-span)/(span*cc(shift/d)+gap))
   };
   const plain=capacity(roomW,roomH);
   if(!plain)continue;
   for(const split of [false,true])for(const side of [false,true]){
     const standW=PI*d*.56/(split?2:1)+8;
     if(standW>(side?roomH:roomW))continue;
     const a=roomW-(side?standH+4:0),b=roomH-(side?0:standH+4);
     const withBand=capacity(a,b),bands=split?2:1;
     if(!withBand)continue;
     const count=bands+Math.max(0,Math.ceil((N-bands*withBand)/plain));
     const score=100*count+10*Number(split)+2*Number(rotate)+Number(side);
     if(!best||score<best.score)best={score,rotate,split,standW,side,a,b,withBand,plain,count,bands}
   }
 }
 const {rotate,split,standW,side,a,b,withBand,plain,count,bands}=best;
 const sheets=[];
 let idx=0;
 for(let p=0;p<count;p++){
   const hasStand=p<bands,aw=hasStand?a:roomW,ah=hasStand?b:roomH;
   const n=Math.min(hasStand?withBand:plain,Math.ceil((N-idx)/(count-p)));
   const gores=[],stands=[];
   if(hasStand)stands.push(side?{x:w-mx,y:my+(roomH-standW)/2,turn:true}:{x:(w-standW)/2,y:h-bottom-standH,turn:false});
   const {step,shift}=spacing(rotate?ah:aw,n);
   const sideLabel=shift>0||(rotate?aw:ah)<len+11;
   for(let k=0;k<n;k++){
     const u=(k-(n-1)/2)*step,v=shift*(k%2?-.5:.5);
     gores.push({x:mx+aw/2+(rotate?v:u),y:my+ah/2+(rotate?u:v),idx:idx++,turn:rotate,sideLabel})
   }
   sheets.push({gores,stands})
 }
 return {format,w,h,d,small:w<160,count,split,rotate,span,len,standW,standH,sheets}
}
// The width of a gore at latitude phi is (pi*d/N)*cos(phi). Staggering the tips by s
// reduces the minimum centre spacing to (pi*d/N)*cos(s/d) plus the cutting gap.
export function ballPlan(format,d,tab=8,pattern=0){
 const gores=[12,8,16][pattern]||12;
 const p=gores===12?fullBallPlan(format,d):fitBall(format,clamp(d,40,ballMax(format)),gores);
 p.gores=gores;
 p.front=String(gores/2).padStart(2,'0');
 p.tab=clamp(tab,1,8);p.standW-=8-p.tab;
 return p
}
function fullBallPlan(format,d){
 d=clamp(d,40,ballMax(format));
 if(format!=='2l'&&format!=='a4')return fitBall(format,d);
 const small=format==='2l',w=small?178:297,h=small?127:210;
 const count=small?(d<=50?1:d<=70?2:d<=80?3:4):(d<=80?1:2),per=12/count;
 const split=small&&(count===2||count===4),rotate=small&&count>1;
 const span=PI*d/12,len=PI*d/2,standW=PI*d*.56/(split?2:1)+8,standH=d*.19;
 const sheets=[];
 for(let p=0;p<count;p++){
  const gores=[],stands=[];
  let step,across,along,shift=0;
  if(!small){
   step=span+(count===1?1.6:3.2);across=count===1?148.5:102;along=count===1?97:107;
   if(!p)stands.push(count===1?{x:16,y:168,turn:false}:{x:281,y:(h-standW)/2,turn:true});
  }else if(count===1){
   shift=d>45?16:0;step=Math.min(span+1.8,(161.95-span)/11);across=89;along=60;
   stands.push({x:8.6,y:114-standH/2,turn:false})
  }else if(count===2){
   shift=d>65?26.4:0;step=Math.min(span+2,(110-span)/5);across=63.5;along=77.5;
   stands.push({x:163.2,y:8.6,turn:true})
  }else if(count===3){
   step=span+1.65;across=57.25;along=87;
   if(!p)stands.push({x:(w-standW)/2,y:111-standH/2,turn:false})
  }else{
   step=span+1.8;across=55.25;along=86.8;
   if(p<2)stands.push({x:8.8,y:108.8-standH/2,turn:false})
  }
  for(let k=0;k<per;k++){
   const u=across+(k-(per-1)/2)*step,v=along+shift*(k%2?-.5:.5);
   gores.push({x:rotate?v:u,y:rotate?u:v,idx:p*per+k,turn:rotate,sideLabel:shift>0});
  }
  sheets.push({gores,stands});
 }
 return {format,w,h,d,small,count,split,rotate,span,len,standW,standH,sheets}
}
