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
 // One view of the page is all it takes to count a visit. Google's tag also reports "scrolled to the end" where there is
 // nothing to scroll, and another view when the language is changed. Those do not leave.
 let viewed=false;
 const wanted=name=>name!=='scroll'&&!(name==='page_view'&&viewed);
 // The events in one request: each line of its body is one, and without a body the address holds it. null: no record.
 const events=(url,body)=>{
  const {pathname,searchParams}=new URL(url,location.href);if(!pathname.endsWith('/g/collect'))return null;
  const shared=Object.fromEntries(searchParams);
  return (typeof body==='string'?body.trim():'').split(/\r?\n/).map(line=>({line,event:{...shared,...Object.fromEntries(new URLSearchParams(line))}}))
 };
 // What is left of a request without them: its body, or false if nothing is.
 const sift=(url,body)=>{
  const all=events(url,body),left=all?.filter(e=>wanted(e.event.en));
  return !all||left.length===all.length?body:left.length>0&&left.map(e=>e.line).join('\r\n')
 };
 // js/sent.js shows the visitor what has left for Google, so every record is noted here on its way out.
 // One that a blocker stops is not.
 const note=(url,body)=>{
  const all=events(url,body),{search}=new URL(url,location.href);if(!all)return;
  all.forEach(({line,event},i)=>{viewed||=event.en==='page_view';sentRecords.push({...event,bytes:line.length+(i?0:search.length)})});
  dispatchEvent(new Event('sent'))
 };
 if(counted){
  const {fetch}=window,beacon=navigator.sendBeacon;
  window.fetch=function(input,options){
   const url=input?.url||input,body=sift(url,options?.body);
   if(body===false)return Promise.resolve(new Response(null,{status:204}));
   const answer=fetch.call(this,input,options&&{...options,body});
   answer.then(()=>note(url,body),()=>{});
   return answer
  };
  if(beacon)navigator.sendBeacon=function(url,data){
   const body=sift(url,data);if(body===false)return true;
   const gone=beacon.call(navigator,url,body);if(gone)note(url,body);
   return gone
  };
  // main.js calls this once the page stands in the visitor's language: the record carries its title.
  window.countVisit=()=>{
   // Without what may stand behind the address of the page, such as ?lang=en.
   gtag('set',{page_location:location.origin+location.pathname});gtag('js',new Date());
   const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtm.js?id=GTM-WXTLQQTJ';
   document.head.append(tag)
  }
 }
}
