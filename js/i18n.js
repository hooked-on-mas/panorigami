import en from './i18n/en.js';

export const LANGUAGES={en:'English',ja:'日本語','zh-Hans':'简体中文','zh-Hant':'繁體中文',ko:'한국어',es:'Español','pt-BR':'Português (Brasil)',fr:'Français',de:'Deutsch',it:'Italiano',ru:'Русский',ar:'العربية',hi:'हिन्दी',id:'Bahasa Indonesia',th:'ไทย',vi:'Tiếng Việt'};
let words=en;
export let language='en';

// The English words are written the American way. Most other countries write "colour".
let british=false;
export const spellBritish=on=>{british=on};

// {name} in a string is replaced by vars.name. A missing string falls back to English.
// "{n} sheet|{n} sheets": the forms for one and for more, in Russian for 1, 2 and 5.
export function t(key,vars){
 let s=words[key]??en[key]??key;
 if(s.includes('|')){const forms=s.split('|');s=forms[{one:0,few:1,many:2}[new Intl.PluralRules(language).select(vars.n)]]??forms.at(-1)}
 if(british&&language==='en')s=s.replace(/(c)olor/gi,'$1olour');
 return vars?s.replace(/\{(\w+)\}/g,(_,k)=>vars[k]):s
}
// *Words* between asterisks come out in bold.
function write(e,text){
 e.replaceChildren(...text.split('*').map((s,i)=>{if(i%2===0)return s;const b=document.createElement('b');b.textContent=s;return b}))
}
// Keeps "77 mm" or "1 / 2" in one piece inside a line that runs right to left.
export const isolate=s=>document.documentElement.dir==='rtl'?'\u2068'+s+'\u2069':String(s);
// What the visitor is holding or sitting at. A finger as the main pointer tells a phone or tablet from
// a computer, whose window may be just as small. The screen's short side tells a phone from a tablet.
const device=()=>!matchMedia('(pointer:coarse)').matches?'computer':Math.min(screen.width,screen.height)<600?'phone':'tablet';
function match(tag){
 const s=tag.toLowerCase();
 if(s.startsWith('zh'))return !/hans/.test(s)&&/hant|tw|hk|mo/.test(s)?'zh-Hant':'zh-Hans';
 if(/^pt\b/.test(s))return 'pt-BR';
 return Object.keys(LANGUAGES).find(k=>s===k||s.startsWith(k+'-'))
}
// The country the device's clock is set to, as a language. Nothing is sent anywhere to find it out.
const ZONES={
 ja:/^(Asia\/Tokyo|Japan)$/,ko:/^(Asia\/(Seoul|Pyongyang)|ROK)$/,
 'zh-Hans':/^(Asia\/(Shanghai|Urumqi|Chongqing|Harbin|Kashgar)|PRC)$/,'zh-Hant':/^(Asia\/(Taipei|Hong_Kong|Macau|Macao)|ROC|Hongkong)$/,
 hi:/^Asia\/(Kolkata|Calcutta)$/,id:/^Asia\/(Jakarta|Pontianak|Makassar|Ujung_Pandang|Jayapura)$/,th:/^Asia\/Bangkok$/,vi:/^Asia\/(Ho_Chi_Minh|Saigon|Hanoi)$/,
 ar:/^(Asia\/(Riyadh|Dubai|Qatar|Bahrain|Kuwait|Muscat|Aden|Baghdad|Damascus|Amman|Beirut|Gaza|Hebron)|Africa\/(Cairo|Khartoum|Tripoli|Tunis|Algiers|Casablanca|El_Aaiun|Nouakchott)|Egypt|Libya)$/,
 de:/^Europe\/(Berlin|Busingen|Vienna|Zurich|Vaduz)$/,fr:/^(Europe\/(Paris|Monaco|Brussels|Luxembourg)|Africa\/(Abidjan|Dakar|Kinshasa|Lubumbashi|Brazzaville|Libreville|Douala|Bangui|Ndjamena|Niamey|Ouagadougou|Bamako|Conakry|Lome|Porto-Novo|Djibouti)|Indian\/(Antananarivo|Reunion|Mayotte)|America\/(Port-au-Prince|Martinique|Guadeloupe|Cayenne|Miquelon)|Pacific\/(Noumea|Tahiti))$/,
 it:/^Europe\/(Rome|San_Marino|Vatican)$/,
 ru:/^(Europe\/(Moscow|Kaliningrad|Samara|Volgograd|Saratov|Astrakhan|Ulyanovsk|Kirov|Minsk)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Novokuznetsk|Barnaul|Tomsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr|Almaty|Qyzylorda|Qostanay|Aqtobe|Aqtau|Atyrau|Oral|Bishkek))$/,
 'pt-BR':/^(America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Araguaina|Belem|Santarem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Eirunepe|Noronha)|Europe\/Lisbon|Atlantic\/(Azores|Madeira|Cape_Verde)|Africa\/(Luanda|Maputo|Bissau|Sao_Tome))$/,
 es:/^(Europe\/Madrid|Atlantic\/Canary|Africa\/(Ceuta|Malabo)|America\/(Argentina\/.+|Buenos_Aires|Catamarca|Cordoba|Jujuy|Mendoza|Mexico_City|Monterrey|Merida|Cancun|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana|Matamoros|Guatemala|El_Salvador|Tegucigalpa|Managua|Costa_Rica|Panama|Havana|Santo_Domingo|Puerto_Rico|Bogota|Caracas|Guayaquil|Lima|La_Paz|Asuncion|Montevideo|Santiago|Punta_Arenas|Coyhaique)|Pacific\/(Easter|Galapagos))$/
};
function localLanguage(){
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
 return Object.keys(ZONES).find(k=>ZONES[k].test(zone))
}
// ?lang= wins, then the last choice made here, then the browser's own list, then the country.
export function preferredLanguage(){
 let saved=null;try{saved=localStorage.getItem('lang')}catch{}
 for(const tag of [new URLSearchParams(location.search).get('lang'),saved,...navigator.languages||[]]){
  const found=tag&&match(tag);if(found)return found
 }
 return localLanguage()||'en'
}
// index.html starts this file ahead of main.js, so that the texts arrive together with the rest of the code.
const load=code=>import('./i18n/'+code+'.js');
{const code=preferredLanguage();if(code!=='en')load(code).catch(()=>{})}
let requests=0;
export async function setLanguage(code,remember=false){
 const mine=++requests;let next=en;
 // If the file does not arrive, the page stays in the language it has.
 if(code!=='en')try{next=(await load(code)).default}catch(e){console.error(e);next=words;code=language;remember=false}
 if(mine!==requests)return;
 words=next;language=code;
 const url=new URL(location.href),named=url.searchParams.has('lang');
 if(remember){
  try{localStorage.setItem('lang',code)}catch{}
  if(named){url.searchParams.set('lang',code);history.replaceState(null,'',url)}
 }
 // Every ?lang= address names itself, so that search engines keep the languages apart.
 let own=document.querySelector('link[rel=canonical]');
 if(!own){own=document.createElement('link');own.rel='canonical';document.head.append(own)}
 own.href=document.querySelector(`link[hreflang="${named?code:'x-default'}"]`).href;
 document.documentElement.lang=code;document.documentElement.dir=code==='ar'?'rtl':'ltr';document.title=t('title')+' Panorigami';
 document.querySelector('meta[name=description]').content=t('description');
 document.getElementById('googleUse').href='https://policies.google.com/technologies/partner-sites?hl='+({'zh-Hans':'zh-CN','zh-Hant':'zh-TW'}[code]||code);
 const vars={device:t('device.'+device())};
 for(const e of document.querySelectorAll('[data-t]'))write(e,t(e.dataset.t,vars));
 for(const e of document.querySelectorAll('[data-label]')){
  const s=t(e.dataset.label);e.setAttribute('aria-label',s);if(e.tagName==='BUTTON')e.title=s
 }
}

