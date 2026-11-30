# Chez Margaux — Paris apartments

Static site (GitHub Pages). Guests pick dates on a live availability calendar and send an inquiry; inquiries go to a private Google Sheet (Apps Script in `apps-script/Code.gs`), which prepares a Gmail draft or a pre-written WhatsApp reply for the owner to validate.

- `data/apartments.json` — apartments (add a new object + photos in `assets/img/<id>/` to add one).
- `data/availability-<id>.json` — busy nights, rebuilt every 3 h by `.github/workflows/availability.yml` from private iCal feeds stored in repo secrets (`ICAL_<ID>`), never committed.
