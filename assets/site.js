// Shared by both pages. All content comes from data/apartments.json; the brand name lives there too
// (site.name), so renaming the collection is a one-line change. ?nom=2 previews the 2nd idea in site.nameIdeas.
//
// Two languages. English is written in the page; the French sits next to it:
//   - in the HTML, as a data-fr attribute on the same element;
//   - in scripts, as L('English', 'Français');
//   - in apartments.json, as {"en": "...", "fr": "..."}, read with tx().
const $=s=>document.querySelector(s);
const $$=s=>document.querySelectorAll(s);
const QS=new URLSearchParams(location.search);

let lang=(()=>{
  const asked=QS.get('lang'); if(asked==='fr'||asked==='en') return asked;
  try{const saved=localStorage.getItem('lang'); if(saved==='fr'||saved==='en') return saved;}catch(_){}
  return (navigator.language||'en').toLowerCase().startsWith('fr')?'fr':'en';
})();
const L=(en,fr)=>lang==='fr'?fr:en;
const tx=v=>v&&typeof v==='object'&&!Array.isArray(v)?(v[lang]??v.en):v;
const locale=()=>lang==='fr'?'fr-FR':'en-GB';

function applyLang(){
  document.documentElement.lang=lang;
  $$('[data-fr]').forEach(e=>{
    if(e.dataset.en===undefined) e.dataset.en=e.innerHTML;
    e.innerHTML=lang==='fr'?e.dataset.fr:e.dataset.en;
  });
  $$('[data-fr-placeholder]').forEach(e=>{
    if(e.dataset.enPlaceholder===undefined) e.dataset.enPlaceholder=e.placeholder;
    e.placeholder=lang==='fr'?e.dataset.frPlaceholder:e.dataset.enPlaceholder;
  });
  const b=$('#lang'); if(b){b.textContent=lang==='fr'?'EN':'FR'; b.setAttribute('aria-label',lang==='fr'?'Switch to English':'Passer en français');}
}
// Each page sets window.render: it redraws whatever the page builds from data.
function setLang(l){
  lang=l; try{localStorage.setItem('lang',l)}catch(_){}
  applyLang(); if(window.render) window.render();
}
document.addEventListener('click',e=>{if(e.target.id==='lang') setLang(lang==='fr'?'en':'fr')});
applyLang();

function loadSite(){
  return fetch('data/apartments.json').then(r=>r.json()).then(d=>{
    const n=+QS.get('nom');
    if(n&&d.site.nameIdeas&&d.site.nameIdeas[n-1]) d.site.name=d.site.nameIdeas[n-1];
    $$('[data-brand]').forEach(e=>e.textContent=d.site.name);
    // the logo: a calligraphic initial, the rest of the first word in italic, the other words in small capitals
    const [w,...rest]=d.site.name.split(' ');
    $$('.logo[data-brand]').forEach(e=>{e.setAttribute('aria-label',d.site.name);
      e.innerHTML=`<span class="lt">${w[0]}</span><span class="lr">${w.slice(1)}</span>${rest.length?`<small>${rest.join(' ')}</small>`:''}`;});
    $('#y').textContent=new Date().getFullYear();
    d.open=d.apartments.filter(a=>a.status!=='soon');
    return d;
  });
}

const eur=n=>L('€'+n,n+' €');
const plural=(n,en,fr)=>n+' '+L(en,fr)+(n>1?'s':'');
const guestsTxt=a=>plural(a.guests,'guest','voyageur');
const bedroomsTxt=a=>plural(a.bedrooms,'bedroom','chambre');

// One card for an apartment, used on the home page and under each apartment ("other apartments").
function card(a){
  const near=a.near?`<ul class="near">${a.near.map(n=>`<li>${tx(n)}</li>`).join('')}</ul>`:'';
  if(a.status==='soon'){
    const soon=L('Opening soon','Bientôt disponible'), p=a.photos&&a.photos[0];
    const tag=a.headline?'a':'div';
    return `<${tag} class="card soon"${a.headline?` href="apartment.html?id=${a.id}"`:''}><div class="ph">${p?`<img loading="lazy" src="${p.src}" alt="${tx(p.alt)}"><em>${soon}</em>`:`<span>${soon}</span>`}</div>
    <div class="bd"><div class="meta">${a.district}${a.type?' · '+tx(a.type):''}</div><h3>${a.name}</h3>
    <div class="meta">${a.size?bedroomsTxt(a)+' · '+a.size+' · ':''}${L('Dates are on their way.','Dates à venir.')}</div>${near}${a.headline?`<div class="price"><span class="go">${L('View','Voir')} →</span></div>`:''}</div></${tag}>`;
  }
  return `<a class="card" href="apartment.html?id=${a.id}"><div class="ph"><img loading="lazy" src="${a.photos[0].src}" alt="${tx(a.photos[0].alt)}"></div>
    <div class="bd"><div class="meta">${a.district} · ${tx(a.type)}</div><h3>${a.name}</h3>
    <div class="meta">${guestsTxt(a)} · ${bedroomsTxt(a)} · ${a.size}</div>${near}
    <div class="price">${L('From','Dès')} ${eur(a.priceFrom)} <small>/ ${L('night','nuit')}</small><span class="go">${L('View','Voir')} →</span></div></div></a>`;
}
