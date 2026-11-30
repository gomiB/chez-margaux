"""Build data/availability-<id>.json from private iCal feeds.

Feeds come from environment variables (GitHub Actions secrets), never from the repo:
  ICAL_<ID_UPPER> = one or more iCal URLs separated by spaces or new lines
  e.g. ICAL_PALAIS_ROYAL
Only the list of busy nights is published, never the feed URLs or guest names.
"""
import os, re, json, sys, urllib.request
from datetime import date, datetime, timedelta, timezone

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (availability-sync)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")

def parse_date(v):
    v = v.strip()
    if re.fullmatch(r"\d{8}", v):
        return date(int(v[:4]), int(v[4:6]), int(v[6:8]))
    m = re.match(r"(\d{8})T", v)
    return date(int(m.group(1)[:4]), int(m.group(1)[4:6]), int(m.group(1)[6:8])) if m else None

def busy_nights(ics):
    ics = re.sub(r"\r?\n[ \t]", "", ics)  # unfold lines
    nights = set()
    for ev in re.findall(r"BEGIN:VEVENT(.*?)END:VEVENT", ics, re.S):
        s = re.search(r"^DTSTART[^:]*:(.+)$", ev, re.M)
        e = re.search(r"^DTEND[^:]*:(.+)$", ev, re.M)
        if not s:
            continue
        d0 = parse_date(s.group(1)); d1 = parse_date(e.group(1)) if e else d0 + timedelta(days=1)
        if not d0 or not d1:
            continue
        d = d0
        while d < d1:
            nights.add(d); d += timedelta(days=1)
    return nights

def main():
    apts = json.load(open("data/apartments.json"))["apartments"]
    today = date.today(); horizon = today + timedelta(days=550)
    for a in apts:
        key = "ICAL_" + re.sub(r"[^A-Z0-9]", "_", a["id"].upper())
        urls = [u for u in re.split(r"\s+", os.environ.get(key, "")) if u]
        if not urls:
            print(f"{a['id']}: no feed ({key} not set), skipped"); continue
        nights, ok = set(), 0
        for u in urls:
            try:
                nights |= busy_nights(fetch(u)); ok += 1
            except Exception as ex:
                print(f"{a['id']}: a feed failed: {type(ex).__name__}", file=sys.stderr)
        if ok == 0:
            print(f"{a['id']}: all feeds failed, keeping previous file"); continue
        busy = sorted(d.isoformat() for d in nights if today <= d <= horizon)
        out = {"updated": datetime.now(timezone.utc).isoformat(timespec="minutes"), "busy": busy}
        json.dump(out, open(a["availabilityFile"], "w"), indent=0)
        print(f"{a['id']}: {len(busy)} busy nights from {ok} feed(s)")

if __name__ == "__main__":
    main()
