import {drawProofPage} from './proof.js';
import {sheet} from './sheet.js';
import {app, backOn, keyCount, pageSize, pages} from './state.js';

// One rendered page at a time. Both output formats use the same lossily compressed image.
export const {exportPDF,exportPhotos}=(()=>{
 const encoder=new TextEncoder();
 async function jpegPage(index,proof=null,guide=app.printKeys){
   const px=(proof?proof.W:pageSize()[0])>350?10:12,canvas=proof?drawProofPage({...proof,px}):sheet(px,index,guide),width=canvas.width,height=canvas.height;
   try{
     const blob=await new Promise((resolve,reject)=>canvas.toBlob(
       b=>b?resolve(b):reject(new Error('JPEG encoding failed')),'image/jpeg',.978));
     let bytes=new Uint8Array(await blob.arrayBuffer());
     if(bytes[0]!==255||bytes[1]!==216)throw new Error('JPEG output unavailable');
     // Pixel density in JFIF is integral. 120 dots/cm encodes 12 px/mm exactly.
     const density=[2,0,px*10,0,px*10];
     let found=false;
     for(let p=2;p+4<=bytes.length&&bytes[p]===255;){
       const marker=bytes[p+1],length=bytes[p+2]*256+bytes[p+3];
       if(marker===218||marker===217||length<2||p+length+2>bytes.length)break;
       if(marker===224&&length>=16&&[74,70,73,70,0].every((b,j)=>bytes[p+4+j]===b)){
         bytes.set(density,p+11);found=true;break;
       }
       p+=length+2;
     }
     if(!found){
       const out=new Uint8Array(bytes.length+18);
       out.set([255,216,255,224,0,16,74,70,73,70,0,1,2,...density,0,0]);
       out.set(bytes.subarray(2),20);bytes=out;
     }
     return {bytes,width,height};
   }finally{canvas.width=1;canvas.height=1}
 }
 async function exportPDF(proof=null){
   // The assembly guide goes last, on paper of its own.
   const front=proof?1:pages(),guide=!proof&&!app.printKeys&&!app.printBraces&&app.withGuide?keyCount():0;
   const n=front+guide,count=2+3*n,parts=[],offsets=[0],duplex=!proof&&backOn();
   const [w,h]=(proof?[proof.W,proof.H]:pageSize()).map(mm=>mm*72/25.4);
   let length=0;
   function emit(s){const b=typeof s==='string'?encoder.encode(s):s;parts.push(b);length+=b.byteLength}
   function start(i){offsets.push(length);emit(i+' 0 obj\n')}
   function finish(){emit('\nendobj\n')}
   emit('%PDF-1.7\n%');emit(new Uint8Array([201,202,200,203,10]));
   start(1);emit('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None /Duplex '+(duplex?'/DuplexFlipShortEdge':'/Simplex')+' >> >>');finish();
   start(2);emit('<< /Type /Pages /Count '+n+' /Kids ['+Array.from({length:n},(_,i)=>(i*3+3)+' 0 R').join(' ')+'] >>');finish();
   for(let i=0;i<n;i++){
     const id=3+3*i,{bytes,width,height}=await jpegPage(i<front?i:i-front,proof,app.printKeys||i>=front);
     start(id);emit('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Sheet '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');finish();
     start(id+1);emit('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n');emit(bytes);emit('\nendstream');finish();
     const draw='q '+w+' 0 0 '+h+' 0 0 cm /Sheet Do Q\n';
     start(id+2);emit('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream');finish();
   }
   const xref=length;
   emit('xref\n0 '+(count+1)+'\n0000000000 65535 f \n');
   for(let i=1;i<=count;i++)emit(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
   emit('trailer\n<< /Size '+(count+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
   return new Blob(parts,{type:'application/pdf'})
 }
 // Store JPEGs unchanged in a standard ZIP. All member names are short ASCII names.
 async function exportPhotos(proof=null){
   if(proof)return new Blob([(await jpegPage(0,proof)).bytes],{type:"image/jpeg"});
   const n=pages(),duplex=backOn();
   if(n===1)return new Blob([(await jpegPage(0)).bytes],{type:'image/jpeg'});
   const table=Uint32Array.from({length:256},(_,x)=>{
     for(let j=0;j<8;j++)x=(x>>>1)^((x&1)?0xedb88320:0);
     return x>>>0;
   });
   const u16=x=>[x&255,(x>>>8)&255],u32=x=>[...u16(x),...u16(x>>>16)];
   const now=new Date(),time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
   const date=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
   const data=[],directory=[];
   let offset=0,size=0;
   for(let i=0;i<n;i++){
     const {bytes}=await jpegPage(i);
     const leaf=duplex?Math.floor(i/2):i;
     const filename=encoder.encode(String(leaf+1).padStart(2,'0')+(duplex&&i%2?'-back.jpg':'-front.jpg'));
     let crc=0xffffffff;
     for(let j=0;j<bytes.length;j++)crc=table[(crc^bytes[j])&255]^(crc>>>8);
     const common=[...u16(20),...u16(0),...u16(0),...u16(time),...u16(date),
       ...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(filename.length),...u16(0)];
     const local=new Uint8Array([80,75,3,4,...common,...filename]);
     const entry=new Uint8Array([80,75,1,2,...u16(20),...common,...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...filename]);
     data.push(local,bytes);directory.push(entry);
     offset+=local.length+bytes.length;size+=entry.length;
   }
   const end=new Uint8Array([80,75,5,6,...u16(0),...u16(0),...u16(n),...u16(n),...u32(size),...u32(offset),...u16(0)]);
   return new Blob([...data,...directory,end],{type:'application/zip'})
 }
 return {exportPDF,exportPhotos};
})();
