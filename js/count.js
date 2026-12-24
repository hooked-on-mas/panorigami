// Counts visits with Google Analytics. Only on the published page: copies and local trials stay out of the numbers.
// In Europe such cookies need the visitor's consent. Rather than ask, nothing is loaded from Google there. The time
// zone tells; it also names the parts of France, Spain and Cyprus elsewhere. Where it is hidden, nothing is loaded either.
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments)}
{
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
 const counted=/^(Africa|America|Antarctica|Asia|Australia|Indian|Pacific)\//.test(zone)
  &&!/\/(Ceuta|Cayenne|Guadeloupe|Marigot|Martinique|Miquelon|St_Barthelemy|Famagusta|Nicosia|Mayotte|Reunion)$/.test(zone);
 document.getElementById('countNote').hidden=!counted;
 if(counted&&location.hostname==='hooked-on-mas.github.io'){
  gtag('js',new Date());
  const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtm.js?id=GTM-WXTLQQTJ';
  document.head.append(tag)
 }
}
