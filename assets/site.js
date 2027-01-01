// Shared by both pages. All content comes from data/apartments.json; the brand name lives there too
// (site.name), so renaming the collection is a one-line change. ?nom=2 previews the 2nd idea in site.nameIdeas.
const $=s=>document.querySelector(s);
const $$=s=>document.querySelectorAll(s);

function loadSite(){
  return fetch('data/apartments.json').then(r=>r.json()).then(d=>{
    const n=+new URLSearchParams(location.search).get('nom');
    if(n&&d.site.nameIdeas&&d.site.nameIdeas[n-1]) d.site.name=d.site.nameIdeas[n-1];
    $$('[data-brand]').forEach(e=>e.textContent=d.site.name);
    $('#y').textContent=new Date().getFullYear();
    d.open=d.apartments.filter(a=>a.status!=='soon');
    return d;
  });
}

// One card for an apartment, used on the home page and under each apartment ("other apartments").
function card(a){
  if(a.status==='soon') return `<div class="card soon"><div class="ph"><span>Opening soon</span></div>
    <div class="bd"><div class="meta">${a.district}</div><h3>${a.name}</h3><div class="meta">Photos and dates are on their way.</div></div></div>`;
  return `<a class="card" href="apartment.html?id=${a.id}"><div class="ph"><img loading="lazy" src="${a.photos[0].src}" alt="${a.photos[0].alt}"></div>
    <div class="bd"><div class="meta">${a.district} · ${a.type}</div><h3>${a.name}</h3>
    <div class="meta">${a.guests} guests · ${a.bedrooms} bedroom · ${a.size}</div>
    <div class="price">From €${a.priceFrom} <small>/ night</small><span class="go">View →</span></div></div></a>`;
}
