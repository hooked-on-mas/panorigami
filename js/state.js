import {dims, paperName} from './paper.js';
export {dims};

// Everything that more than one module reads or changes. Lengths are in millimetres, angles in degrees.
export const app={
 source:null,smallSource:null,offset:0,sourceRevision:0,vertical:0,tilt:0,
 protectedAreas:[],allowedTurn:180,anchorAngle:0,held:null,canTurn:false,
 mode:'paper',format:'a4',nSheets:1,diameter:75,requestD:75,tabWidth:5,chosen:null,
 hideCut:false,fold:'normal',backInk:false,core:false,withGuide:true,stage:0,
 flat:false,keyView:false,braceView:false,page:0,printKeys:false,printBraces:false,
 demo:true,photoBytes:0,busy:false,loading:false,cutaway:false,progress:0,
 ball:null,net:null,brace:null
};

export const formatName=()=>paperName(app.format);
export const pageSize=()=>app.printBraces?[app.brace.W,app.brace.H]:dims(app.format);
export const showCut=()=>!app.hideCut;
export const showFold=()=>app.fold!=='none';
export const isPoly=()=>app.mode!=='ball';
export const backOn=()=>!app.printKeys&&!app.printBraces&&app.backInk;
export const leaves=()=>app.mode==='ball'?app.ball.count:app.net.count;
export const keyCount=()=>leaves()+(isPoly()?1:0);
export const pages=()=>app.printBraces?app.brace.count:app.printKeys?keyCount():leaves()*(backOn()?2:1);
// Where the photo is turned to: the front, then the two tilts. `held` is the front that cut lines
// may only push a little, so that a small change of the tilt can't send it to the other side.
export const currentView=()=>({anchor:app.anchorAngle,p:app.vertical,r:app.tilt,held:app.held});
// A cardboard cross inside a paper solid, or a second band inside the stand of a ball.
export const support=()=>!app.core?'none':app.mode==='ball'?'ring':'cross';
