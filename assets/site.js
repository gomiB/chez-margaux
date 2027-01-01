// Shared by both pages: footer year and the single source of content (data/apartments.json).
document.getElementById('y').textContent=new Date().getFullYear();
function loadSite(){return fetch('data/apartments.json').then(r=>r.json())}
