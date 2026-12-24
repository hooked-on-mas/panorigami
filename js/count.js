// Counts visits with Google Analytics. Only on the published page: copies and local trials stay out of the numbers.
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments)}
if(location.hostname==='hooked-on-mas.github.io'){
 gtag('js',new Date());
 const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtm.js?id=GTM-WXTLQQTJ';
 document.head.append(tag)
}
