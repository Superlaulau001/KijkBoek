// Bij privacy.html, voorwaarden.html en spelregels.html: Nederlands of Engels tonen. Een eigen bestand, want de beveiligingsregels van de website laten geen script in de pagina zelf toe.
var root=document.documentElement;
function zet(l){
  root.lang=l;
  document.title=document.querySelector('[data-lang="'+l+'"] h1').textContent+' – Fillem';
  document.querySelectorAll('[data-zet]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.zet===l?'true':'false')});
  try{history.replaceState(null,'',l==='en'?'?lang=en':location.pathname)}catch(e){}
}
var q=new URLSearchParams(location.search).get('lang');
var start=q==='en'||q==='nl'?q:((navigator.language||'nl').toLowerCase().indexOf('nl')===0?'nl':'en');
zet(start);
document.querySelectorAll('[data-zet]').forEach(function(b){b.addEventListener('click',function(){zet(b.dataset.zet)})});
if(!document.querySelector('.vul'))document.getElementById('concept').remove();
// binnen het inlogscherm staat deze pagina in een kader: daar hoort de naam geen link te zijn, anders opent de hele app in dat kader
// (en het kader begint al onder de statusbalk: die ruimte dus niet nog een keer)
if(window.top!==window){document.querySelector('.merk').removeAttribute('href');document.querySelector('main').style.paddingTop='28px'}
