import {PI, ss} from './util.js';

// The finished model closes in the air, drops onto the desk and bounces lower and lower until it stands still.
// Poses: up is the height above the desk, 1 where it closes. squash: how much of its height the impact takes.
const still={up:0,squash:0},FALL=135;
const hit=(time,squash)=>[time,u=>({...still,squash:squash*ss(PI*u)})];
// Thrown up, a thing comes back along a parabola, and the time that takes goes with the root of the height.
const bounce=high=>[2*FALL*Math.sqrt(high),u=>({...still,up:4*high*u*(1-u)})];
const acts=[[FALL,u=>({...still,up:1-u*u})],hit(70,.09),bounce(.36),hit(50,.045),bounce(.1),hit(30,.02),bounce(.025)];
export const LANDING=acts.reduce((sum,[time])=>sum+time,0);
// k: 0 … 1 from the highest point until it stands still
export function landing(k){
 let t=k*LANDING;
 for(const [time,pose] of acts){if(t<time)return pose(t/time);t-=time}
 return null
}
// While the last bit folds up, the model already rises. progress: 0 when it is closed.
export const rising=progress=>progress<.12?{...still,up:1-(progress/.12)**2}:null;
