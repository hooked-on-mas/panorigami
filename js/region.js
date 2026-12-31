import {language, spellBritish, t} from './i18n.js';

// The country decides which paper sizes are offered, what they are called and whether lengths are in
// inches. It is read from the device's clock and nothing is sent anywhere to find it out. The browser's
// language would be the poorer sign: many people outside the US leave it at en-US.
const COUNTRIES={US:'US PR GU VI AS MP UM',CA:'CA',MX:'MX',LA:'CO CL VE BO GT SV HN NI CR PA DO BZ',BR:'BR',JP:'JP',KR:'KR KP',CN:'CN',TW:'TW',PH:'PH',ID:'ID',TH:'TH'};
const ZONES={
 US:/^(America\/(Adak|Anchorage|Atka|Boise|Chicago|Denver|Detroit|Fort_Wayne|Indiana\/.+|Indianapolis|Juneau|Kentucky\/.+|Knox_IN|Los_Angeles|Louisville|Menominee|Metlakatla|New_York|Nome|North_Dakota\/.+|Phoenix|Puerto_Rico|Shiprock|Sitka|St_Thomas|Virgin|Yakutat)|Pacific\/(Guam|Honolulu|Johnston|Midway|Pago_Pago|Saipan|Samoa|Wake)|US\/.+)$/,
 CA:/^(America\/(Atikokan|Blanc-Sablon|Cambridge_Bay|Coral_Harbour|Creston|Dawson|Dawson_Creek|Edmonton|Fort_Nelson|Glace_Bay|Goose_Bay|Halifax|Inuvik|Iqaluit|Moncton|Montreal|Nipigon|Pangnirtung|Rainy_River|Rankin_Inlet|Regina|Resolute|St_Johns|Swift_Current|Thunder_Bay|Toronto|Vancouver|Whitehorse|Winnipeg|Yellowknife)|Canada\/.+)$/,
 MX:/^(America\/(Bahia_Banderas|Cancun|Chihuahua|Ciudad_Juarez|Ensenada|Hermosillo|Matamoros|Mazatlan|Merida|Mexico_City|Monterrey|Ojinaga|Santa_Isabel|Tijuana)|Mexico\/.+)$/,
 LA:/^(America\/(Belize|Bogota|Caracas|Costa_Rica|Coyhaique|El_Salvador|Guatemala|La_Paz|Managua|Panama|Punta_Arenas|Santiago|Santo_Domingo|Tegucigalpa)|Pacific\/Easter|Chile\/.+)$/,
 BR:/^(America\/(Araguaina|Bahia|Belem|Boa_Vista|Campo_Grande|Cuiaba|Eirunepe|Fortaleza|Maceio|Manaus|Noronha|Porto_Acre|Porto_Velho|Recife|Rio_Branco|Santarem|Sao_Paulo)|Brazil\/.+)$/,
 JP:/^(Asia\/Tokyo|Japan)$/,KR:/^(Asia\/(Seoul|Pyongyang)|ROK)$/,CN:/^(Asia\/(Shanghai|Urumqi|Chongqing|Chungking|Harbin|Kashgar)|PRC)$/,TW:/^(Asia\/Taipei|ROC)$/,
 PH:/^Asia\/Manila$/,ID:/^Asia\/(Jakarta|Pontianak|Makassar|Ujung_Pandang|Jayapura)$/,TH:/^Asia\/Bangkok$/
};
const HOME={ja:'JP',ko:'KR','zh-Hans':'CN','zh-Hant':'TW','pt-BR':'BR',id:'ID',th:'TH'};
const group=country=>Object.keys(COUNTRIES).find(k=>COUNTRIES[k].split(' ').includes(country))||'';
// '' stands for every country that is not in the list by itself.
export let region='';
export function findRegion(){
 const asked=new URLSearchParams(location.search).get('region'),zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
 // Some browsers hide the time zone and say UTC.
 const hidden=!zone||/^(UTC|GMT|Etc\/.*)$/.test(zone),tag=((navigator.languages||[])[0]||'').match(/-([A-Z]{2})\b/i)?.[1].toUpperCase();
 region=asked?asked.toUpperCase()in COUNTRIES?asked.toUpperCase():group(asked.toUpperCase()):
  Object.keys(ZONES).find(k=>ZONES[k].test(zone))??(hidden?tag?group(tag):HOME[language]||'':'');
 spellBritish(/^(CA)?$/.test(region))
}
export function regionName(code){
 if(code)try{return new Intl.DisplayNames([language],{type:'region'}).of(code==='LA'?'419':code)}catch{return code}
 return t('region.most')
}

// ---------- Numbers and lengths

const locale=()=>language==='es'&&/US|MX/.test(region)?'es-MX':language;
export const number=(v,most=0,least=0)=>new Intl.NumberFormat(locale(),{minimumFractionDigits:least,maximumFractionDigits:most,numberingSystem:'latn',useGrouping:false}).format(v);
export const percent=v=>new Intl.NumberFormat(locale(),{style:'percent',numberingSystem:'latn'}).format(v);
export const degrees=v=>(v>0?'+':'')+number(v,1)+'°';
// Where the page is read from decides, until somebody picks a unit by hand.
let picked=null;try{picked=localStorage.getItem('unit')}catch{}
export const inches=()=>picked?picked==='inch':region==='US';
export function pickUnit(unit){picked=unit;try{localStorage.setItem('unit',unit)}catch{}}
export const unitNames=()=>language==='ru'?['см','дюймы']:['cm','inch'];
// Units are not translated, except in Russian, which writes them in its own letters.
export const mm=()=>language==='ru'?'мм':'mm';
const inch=()=>language==='ru'?'дюйм.':'in';
// "77 mm", or "3.0 in" in the US. `both` adds the millimetres there.
export function length(v,{both=false,digits=0,fine=1}={}){
 const metric=number(v,digits,digits)+' '+mm();
 return inches()?number(v/25.4,fine,fine)+' '+inch()+(both?' ('+metric+')':''):metric
}
// The line on every sheet that shows whether it was printed at its true size, and the squares of the mat.
export const checkLine=()=>inches()?{mm:50.8,parts:8,label:'2 '+inch()}:{mm:50,parts:5,label:'50 '+mm()};
// How far the lid of a model without glue stays open at first.
export const ajar=()=>inches()?'1/8\u00a0'+inch():'3\u00a0'+mm();
export const matSquare=()=>inches()?{mm:12.7,bold:2}:{mm:10,bold:5};
// The longest round length that is not wider than `most` pixels, for the mark that tells how large things are shown.
export function scaleMark(pxPerMm,most){
 const steps=inches()?[[1/8,'1/8'],[1/4,'1/4'],[1/2,'1/2'],[1,'1'],[2,'2'],[5,'5']].map(([n,s])=>[n*25.4,s+' '+inch()]):
  [[1,1],[2,2],[5,5]].map(([n,s])=>[n,s+' '+mm()]).concat([1,2,5,10].map(n=>[n*10,n+(language==='ru'?' см':' cm')]));
 const fits=steps.filter(([n])=>n*pxPerMm<=most);return fits.at(-1)||steps[0]
}

// Paper that is firm enough for the shapes. In North America it is sold by the pound.
export const firmPaper=()=>(/US|CA/.test(region)?'65 lb / ':'')+t('paper.weight');

// ---------- Foam balls as shops sell them

// Some countries sell them in inches or centimetres, whatever their other lengths are in.
const ballInches=()=>/US|CA|PH/.test(region);
export const ballSizes=()=>ballInches()?[51,76,102]:({JP:[50,60,75,100],BR:[50,75,100]}[region]||[50,60,70,80,100]);
export const usualBall=()=>ballInches()?76:/JP|BR/.test(region)?75:80;
export const ballSize=v=>picked?length(v):ballInches()?t('unit.in',{n:number(v/25.4)}):/TW|ID|LA/.test(region)||language==='vi'?t('unit.cm',{n:number(v/10,1)}):length(v);
