/**
 * Chez Margaux — receives booking inquiries from the website.
 *
 * For each request:
 *  1. adds a row to the "Demandes" sheet,
 *  2. prepares a reply you validate yourself:
 *     - "email": a Gmail DRAFT addressed to the guest (nothing is sent),
 *     - "whatsapp": a wa.me link that opens WhatsApp with the reply pre-written
 *       (you just press send from your own WhatsApp),
 *  3. sends YOU a short notification email.
 *
 * Install: Extensions > Apps Script in the Google Sheet, paste this file,
 * then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 */

const OWNER_EMAIL = 'margaux.cabybaer@gmail.com';
const SHEET_NAME = 'Demandes';
// Price grid: read from the site's repository at each request, so a visitor cannot change it.
const GRID_URL = 'https://gomib.github.io/chez-margaux/data/apartments.json';
const HEADERS = ['Reçue le', 'Statut', 'Appartement', 'Arrivée', 'Départ', 'Nuits', 'Voyageurs',
  'Estimation (€)', 'Nom', 'Email', 'WhatsApp', 'Répondre par', 'Message', 'Langue',
  'Lien WhatsApp (réponse prête)', 'Brouillon Gmail', 'Notes', 'Détail du prix'];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return out({ ok: true }); // honeypot
    if (!d.name || !d.checkin || !d.checkout) return out({ ok: false, error: 'missing fields' });

    // The price is always recomputed here from the grid; the amount sent by the browser is ignored.
    const q = quote_(d);
    const shown = d.estimate;
    d.estimate = q ? q.total : '';
    d.nights = q ? q.nights : d.nights;
    d.priceDetail = q ? q.detail : 'Prix non calculé (grille indisponible) : à fixer à la main';
    if (q && String(shown) !== String(q.total)) d.priceDetail += ' ; le site affichait ' + shown + ' €';

    const sh = sheet_();
    const fr = String(d.lang || '').toLowerCase().startsWith('fr');
    const reply = replyText_(d, fr);

    let waLink = '';
    const digits = String(d.phone || '').replace(/[^\d]/g, '');
    if (digits.length >= 8) {
      waLink = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(reply);
    }

    let draftNote = '';
    if (d.email && /\S+@\S+\.\S+/.test(d.email) && (d.contact === 'email' || !waLink)) {
      const subject = (fr ? 'Votre demande – ' : 'Your request – ') + d.apartmentName +
        ' (' + d.checkin + ' → ' + d.checkout + ')';
      GmailApp.createDraft(d.email, subject, reply, { name: 'Margaux' });
      draftNote = 'Brouillon créé dans Gmail';
    }

    // The phone number is written afterwards as plain text: a value starting with "+" would be read as a formula.
    sh.appendRow([new Date(), 'À traiter', d.apartmentName || d.apartment, d.checkin, d.checkout,
      d.nights, d.guests, d.estimate, d.name, d.email || '', '', d.contact,
      d.message || '', d.lang || '', waLink, draftNote, '', d.priceDetail || '']);
    if (d.phone) sh.getRange(sh.getLastRow(), 11).setNumberFormat('@').setValue(String(d.phone));

    notifyOwner_(d, waLink, draftNote);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function doGet() { return out({ ok: true, service: 'chez-margaux-inquiries' }); }

function replyText_(d, fr) {
  const first = String(d.name).trim().split(/\s+/)[0];
  // Price computed by the site from the price grid; left as a placeholder when missing.
  const n = Number(d.estimate);
  const prix = n > 0 ? String(n) : '[PRIX]';
  const price = n > 0 ? String(n) : '[PRICE]';
  if (fr) {
    return 'Bonjour ' + first + ',\n\n' +
      'Merci pour votre demande pour l\'appartement ' + d.apartmentName + ', du ' + d.checkin +
      ' au ' + d.checkout + ' (' + d.nights + ' nuits, ' + d.guests + ' voyageur(s)).\n\n' +
      'Bonne nouvelle, les dates sont disponibles. Le tarif est de ' + prix + ' € au total, ménage inclus.\n\n' +
      'Pour confirmer, il suffit de me répondre ici et je vous envoie les détails de réservation.\n\n' +
      'À bientôt,\nMargaux';
  }
  return 'Hi ' + first + ',\n\n' +
    'Thanks for your request for the ' + d.apartmentName + ', from ' + d.checkin + ' to ' + d.checkout +
    ' (' + d.nights + ' nights, ' + d.guests + ' guest(s)).\n\n' +
    'Good news, the dates are available. The total price would be €' + price + ', cleaning included.\n\n' +
    'To confirm, just reply here and I\'ll send you the booking details.\n\n' +
    'Best,\nMargaux';
}

/** Total for the stay, from the grid in the repository: nightly rate by season, extra guests, same-day fee. */
function quote_(d) {
  try {
    const data = JSON.parse(UrlFetchApp.fetch(GRID_URL, { muteHttpExceptions: true }).getContentText());
    const a = data.apartments.filter(function (x) { return x.id === d.apartment; })[0];
    const p = a && a.pricing;
    if (!p) return null;
    const day = function (s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
    const from = day(d.checkin), to = day(d.checkout);
    const nights = Math.round((to - from) / 864e5);
    if (!(nights >= 1 && nights <= 365)) return null;
    const guests = Math.min(Math.max(parseInt(d.guests, 10) || 1, 1), a.guests || 20);
    const extra = Math.max(0, guests - p.includedGuests);
    const inSeason = function (k, r) { return r[0] <= r[1] ? (k >= r[0] && k <= r[1]) : (k >= r[0] || k <= r[1]); };
    // Four rates: low/high season x weeknight/weekend night (weekend = Friday and Saturday nights).
    const count = {}, order = ['low|0', 'low|1', 'high|0', 'high|1'];
    for (let t = from; t < to; t += 864e5) {
      const dt = new Date(t), k = dt.toISOString().slice(5, 10), wd = dt.getUTCDay();
      const se = (p.highSeasons || []).some(function (r) { return inSeason(k, r); }) ? 'high' : 'low';
      const key = se + '|' + ((wd === 5 || wd === 6) ? 1 : 0);
      count[key] = (count[key] || 0) + 1;
    }
    const today = Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
    const sameDay = String(d.checkin) === today ? (p.sameDayFee || 0) : 0;
    const cleaning = p.cleaningFee || 0;
    let total = sameDay + cleaning;
    const parts = [];
    order.forEach(function (key) {
      const c = count[key];
      if (!c) return;
      const se = key.split('|')[0], we = key.split('|')[1] === '1';
      const rate = we ? (p[se].weekend || p[se].nightly) : p[se].nightly;
      total += c * (rate + extra * p[se].extraGuest);
      parts.push(c + ' nuit(s) ' + (se === 'high' ? 'haute' : 'basse') + ' saison ' + (we ? 'week-end' : 'semaine') +
        ' x ' + rate + ' €' + (extra ? ' + ' + extra + ' pers. x ' + p[se].extraGuest + ' €' : ''));
    });
    if (cleaning) parts.push('ménage ' + cleaning + ' €');
    if (sameDay) parts.push('arrivée le jour même ' + sameDay + ' €');
    return { total: total, nights: nights, detail: parts.join(' ; ') };
  } catch (err) {
    return null;
  }
}

function notifyOwner_(d, waLink, draftNote) {
  const body = 'Nouvelle demande sur le site\n\n' +
    d.apartmentName + ' : ' + d.checkin + ' → ' + d.checkout + ' (' + d.nights + ' nuits, ' + d.guests + ' pers.)\n' +
    'Estimation : ' + d.estimate + ' €' + (d.priceDetail ? ' (' + d.priceDetail + ')' : '') + '\n' +
    'Nom : ' + d.name + '\nEmail : ' + (d.email || '-') + '\nWhatsApp : ' + (d.phone || '-') +
    '\nRépondre par : ' + d.contact + '\nMessage : ' + (d.message || '-') + '\n\n' +
    (waLink ? 'Répondre sur WhatsApp (message prêt, à relire puis envoyer) :\n' + waLink + '\n\n' : '') +
    (draftNote ? draftNote + ' (dossier Brouillons).\n\n' : '') +
    'Tableau : ' + SpreadsheetApp.getActiveSpreadsheet().getUrl();
  MailApp.sendEmail(OWNER_EMAIL, 'Nouvelle demande – ' + d.name + ' – ' + d.checkin, body);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  // Keeps the header row in step with HEADERS when a column is added.
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  return sh;
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to authorize Gmail/Sheets/price-grid access and create the header row. */
function setup() { sheet_(); UrlFetchApp.fetch(GRID_URL, { muteHttpExceptions: true }); }
