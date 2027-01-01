# Paris apartments collection (working name: see `site.name`)

Static site (GitHub Pages). Guests pick dates on a live availability calendar and send an inquiry; inquiries go to a private Google Sheet (Apps Script in `apps-script/Code.gs`), which prepares a Gmail draft or a pre-written WhatsApp reply for the owner to validate.

- `data/apartments.json`: the only place for content.
  - `site.name` is the brand shown everywhere. `site.nameIdeas` lists candidates; add `?nom=2` to any page address to preview the 2nd one.
  - One object per apartment, photos in `assets/img/<id>/`. An apartment with `"status": "soon"` shows an "Opening soon" card and cannot be requested; remove the status and fill the same fields as `palais-royal` to open it.
- `data/availability-<id>.json`: busy nights, rebuilt every 3 h by `.github/workflows/availability.yml` from private iCal feeds stored in repo secrets (`ICAL_<ID>`), never committed.
- `assets/style.css`: four Pantone pastels (Jet Stream, 9100 U, Quietude, Ice Flow) plus powder blue, Paris rooftops theme, set once at the top of the file.
