// Counts visits with Google Analytics. Only on the published page: copies and local trials stay out of the numbers.
// In Europe such cookies need the visitor's consent. Rather than ask, nothing is loaded from Google there. The time
// zone tells; it also names the parts of France, Spain and Cyprus elsewhere, and the French islands in the Pacific, where
// the same French law applies. Where it is hidden, nothing is loaded either.
window.dataLayer=window.dataLayer||[];
window.sentRecords=[];
function gtag(){dataLayer.push(arguments)}
{
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'',published=location.hostname==='hooked-on-mas.github.io';
 const counted=published&&/^(Africa|America|Antarctica|Asia|Australia|Indian|Pacific)\//.test(zone)
  &&!/\/(Ceuta|Cayenne|Guadeloupe|Marigot|Martinique|Miquelon|St_Barthelemy|Famagusta|Nicosia|Mayotte|Reunion|Kerguelen|DumontDUrville|Noumea|Tahiti|Marquesas|Gambier|Wallis)$/.test(zone);
 document.getElementById('countNote').hidden=!counted;
 // Cookies from an earlier visit, made somewhere else.
 if(published&&!counted)for(const [name] of document.cookie.split('; ').map(c=>c.split('=')))if(name.startsWith('_ga'))
  for(const domain of ['','; domain='+location.hostname])document.cookie=name+'=; path=/; max-age=0'+domain;
 // Every record passes through here on its way out, and only what counting takes gets through: one view of the page, the
 // links clicked and the time spent. Google's tag also reports a scroll to the end where there is nothing to scroll, and
 // another view when the language is changed.
 const KEPT=['page_view','click','user_engagement'];let viewed=false;
 // The address of this page (dl) goes without what stands behind it, such as ?lang=en, and of the page before it (dr) only
 // the site is told.
 const plain=text=>text.replace(/(^|[?&])(dl|dr)=([^&]*)/g,(all,before,name,value)=>{
  let at='';try{at=decodeURIComponent(value)}catch(e){console.error(e)}
  return before+name+'='+encodeURIComponent(name==='dl'?at.split(/[?#]/)[0]:at.replace(/^([\w-]+:\/\/[^/?#]*).*$/,'$1/'))
 });
 // null: no record. Each line of a body is an event of its own, and without a body the address holds the event.
 const sift=(url,body)=>{
  if(!new URL(url,location.href).pathname.endsWith('/g/collect'))return null;
  url=plain(String(url));
  const {search,searchParams}=new URL(url,location.href),shared=Object.fromEntries(searchParams),lines=[],events=[];
  for(const line of (typeof body==='string'?plain(body.trim()):'').split(/\r?\n/)){
   const event={...shared,...Object.fromEntries(new URLSearchParams(line))},view=event.en==='page_view';
   if(!KEPT.includes(event.en)||view&&viewed)continue;
   viewed||=view;lines.push(line);events.push({...event,bytes:line.length+(events.length?0:search.length)})
  }
  return {url,body:typeof body==='string'?lines.join('\r\n'):body,events}
 };
 // js/sent.js shows the visitor what has left for Google, so every record is noted here. One that a blocker stops is not.
 const note=(events,gone)=>{
  if(!gone){if(events.some(e=>e.en==='page_view'))viewed=false;return}
  sentRecords.push(...events);dispatchEvent(new Event('sent'))
 };
 if(counted){
  const {fetch}=window,beacon=navigator.sendBeacon;
  window.fetch=function(input,options){
   const record=sift(input?.url||input,options?.body);
   if(!record)return fetch.apply(this,arguments);
   if(!record.events.length)return Promise.resolve(new Response(null,{status:204}));
   const answer=fetch.call(this,record.url,{...options,body:record.body});
   answer.then(()=>note(record.events,true),()=>note(record.events,false));
   return answer
  };
  if(beacon)navigator.sendBeacon=function(url,body){
   const record=sift(url,body);
   if(!record)return beacon.apply(navigator,arguments);
   if(!record.events.length)return true;
   const gone=beacon.call(navigator,record.url,record.body);note(record.events,gone);
   return gone
  };
  window.countVisit=()=>{
   gtag('js',new Date());
   const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtm.js?id=GTM-WXTLQQTJ';
   document.head.append(tag)
  }
 }
}
