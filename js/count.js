// Counts visits with Google Analytics. Only on the published page: copies and local trials stay out of the numbers.
// In Europe such cookies need the visitor's consent. Rather than ask, nothing is loaded from Google there. The time
// zone tells; it also names the parts of France, Spain and Cyprus elsewhere. Where it is hidden, nothing is loaded either.
window.dataLayer=window.dataLayer||[];
window.sentRecords=[];
function gtag(){dataLayer.push(arguments)}
{
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
 const counted=/^(Africa|America|Antarctica|Asia|Australia|Indian|Pacific)\//.test(zone)
  &&!/\/(Ceuta|Cayenne|Guadeloupe|Marigot|Martinique|Miquelon|St_Barthelemy|Famagusta|Nicosia|Mayotte|Reunion)$/.test(zone);
 document.getElementById('countNote').hidden=!counted;
 // js/sent.js shows the visitor what has left for Google, so every record is noted here on its way out.
 // One that a blocker stops is not. Each line of a body is an event of its own.
 const note=(url,body)=>{
  try{
   const {pathname,search,searchParams}=new URL(url,location.href),text=typeof body==='string'?body.trim():'';
   if(!pathname.endsWith('/g/collect'))return;
   text.split(/\r?\n/).forEach((line,i)=>sentRecords.push({
    ...Object.fromEntries(searchParams),...Object.fromEntries(new URLSearchParams(line)),bytes:line.length+(i?0:search.length)}));
   dispatchEvent(new Event('sent'))
  }catch(e){console.error(e)}
 };
 if(counted&&location.hostname==='hooked-on-mas.github.io'){
  const {fetch}=window,beacon=navigator.sendBeacon;
  window.fetch=function(input,options){
   const answer=fetch.apply(this,arguments);
   answer.then(()=>note(input?.url||input,options?.body),()=>{});
   return answer
  };
  if(beacon)navigator.sendBeacon=function(url,body){
   const gone=beacon.apply(navigator,arguments);if(gone)note(url,body);
   return gone
  };
  // main.js calls this once the page stands in the visitor's language: the record carries its title.
  window.countVisit=()=>{
   gtag('js',new Date());
   const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtm.js?id=GTM-WXTLQQTJ';
   document.head.append(tag)
  }
 }
}
