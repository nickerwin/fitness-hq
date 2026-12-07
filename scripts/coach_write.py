#!/usr/bin/env python3
"""Write coach changes into Nick's Fitness HQ app (they sync to his phone).

  # Next session's weight for one exercise (applies once, then auto progression resumes)
  python3 scripts/coach_write.py override --exercise "Smith Machine Back Squat" --weight 185 --reps 5 --note "Reset to 185 for clean 5s"

  # Post-workout note, shown on the finished workout and on Summary
  python3 scripts/coach_write.py summary --session <uid> --title "Lower A: solid start" --body-file note.md

  # Morning recap of yesterday, shown on today's Summary until today's workout gets its own note
  python3 scripts/coach_write.py daily --for 2026-11-30 --title "Monday: on plan" --body-file recap.md

  # New daily targets (applied on his next sync, unless he changed targets by hand since)
  python3 scripts/coach_write.py targets --kcal 2400 --protein 180 --carbs 251 --fat 75 --note "2-week rule: -150 kcal"

  # Change this week's meal plan (starts from the week as Nick has it; needs fhq_coach_write_week)
  python3 scripts/coach_write.py week --start 2026-11-30 --set Thu.meal2=turkey-meatballs-gf-pasta --set Fri.meal2=beef-taco-bowl
  python3 scripts/coach_write.py week --start 2026-12-07 --days-file week.json   # 7 x {meal1,snack1,meal2,snack2}

  # Remove an override
  python3 scripts/coach_write.py clear --key "override:Smith Machine Back Squat"

Credentials come from --creds (default /mnt/project-files/coach/access.json), as in coach_pull.py.
The coach key can only write coach records (fhq_coach_write) and week meal plans (fhq_coach_write_week);
it cannot touch workouts, food or measurements.
"""
import argparse
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coach_pull import fetch_all, latest_by_key, load_creds  # noqa: E402

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
SLOTS = ["meal1", "snack1", "meal2", "snack2"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def recipe_ids():
    """Recipe ids (current and retired) from src/data/recipes.ts."""
    import re
    with open(os.path.join(ROOT, "src/data/recipes.ts")) as f:
        src = f.read()
    ids = set(re.findall(r"\br\('([a-z0-9-]+)'", src))
    ids |= set(re.findall(r"^\s+'([a-z0-9-]+)': '[a-z0-9-]+',", src, re.M))
    return ids


def write_week(url, key, tok, start, days):
    req = urllib.request.Request(
        f"{url}/rest/v1/rpc/fhq_coach_write_week",
        data=json.dumps({"token": tok, "week_start": start, "days": days}).encode(),
        headers={"apikey": key, "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:300]}")
    print(f"wrote week {start}")
    for name, d in zip(DAYS, days):
        print(f"  {name}: " + " | ".join(d[s] for s in SLOTS))


def write(url, key, tok, rec_key, data):
    req = urllib.request.Request(
        f"{url}/rest/v1/rpc/fhq_coach_write",
        data=json.dumps({"token": tok, "key": rec_key, "data": data}).encode(),
        headers={"apikey": key, "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:300]}")
    print(f"wrote {rec_key}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--creds", default="/mnt/project-files/coach/access.json")
    sub = ap.add_subparsers(dest="cmd", required=True)
    o = sub.add_parser("override")
    o.add_argument("--exercise", required=True)
    o.add_argument("--weight", type=float, required=True)
    o.add_argument("--reps", type=int)
    o.add_argument("--note", required=True)
    s = sub.add_parser("summary")
    s.add_argument("--session", required=True, help="session uid")
    s.add_argument("--title", required=True)
    s.add_argument("--body-file", required=True, help="markdown: paragraphs, '- ' bullets, **bold**")
    y = sub.add_parser("daily")
    y.add_argument("--for", dest="for_date", required=True, help="the day being recapped (YYYY-MM-DD); shows the day after")
    y.add_argument("--title", required=True)
    y.add_argument("--body-file", required=True)
    t = sub.add_parser("targets")
    for k in ("kcal", "protein", "carbs", "fat"):
        t.add_argument(f"--{k}", type=int, required=k == "kcal")
    t.add_argument("--note", default="")
    w = sub.add_parser("week")
    w.add_argument("--start", required=True, help="Monday of the week (YYYY-MM-DD)")
    w.add_argument("--set", action="append", default=[], help="Day.slot=recipe-id, e.g. Thu.meal2=beef-taco-bowl")
    w.add_argument("--days-file", help="JSON list of 7 {meal1,snack1,meal2,snack2}; otherwise starts from Nick's saved week")
    c = sub.add_parser("clear")
    c.add_argument("--key", required=True)
    a = ap.parse_args()

    url, key, tok = load_creds(a.creds if os.path.exists(a.creds) else None)
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    if a.cmd == "override":
        w = int(a.weight) if a.weight.is_integer() else a.weight
        write(url, key, tok, f"override:{a.exercise}", {"setAt": now, "exercise": a.exercise, "weight": w, "reps": a.reps, "note": a.note})
    elif a.cmd == "summary":
        with open(a.body_file) as f:
            body = f.read().strip()
        write(url, key, tok, f"summary:{a.session}", {"setAt": now, "sessionUid": a.session, "title": a.title, "body": body})
    elif a.cmd == "daily":
        with open(a.body_file) as f:
            body = f.read().strip()
        show = (dt.date.fromisoformat(a.for_date) + dt.timedelta(days=1)).isoformat()
        write(url, key, tok, f"daily:{show}", {"setAt": now, "forDate": a.for_date, "title": a.title, "body": body})
    elif a.cmd == "targets":
        data = {"setAt": now, "note": a.note}
        for k in ("kcal", "protein", "carbs", "fat"):
            if getattr(a, k) is not None:
                data[k] = getattr(a, k)
        write(url, key, tok, "targets", data)
    elif a.cmd == "week":
        if dt.date.fromisoformat(a.start).isoweekday() != 1:
            sys.exit("--start must be a Monday")
        if a.days_file:
            with open(a.days_file) as f:
                days = json.load(f)
        else:
            weeks = latest_by_key(fetch_all(url, key, tok)).get("weeks", [])
            cur = next((w for w in weeks if w.get("weekStart") == a.start), None)
            if not cur:
                sys.exit(f"Nick has no saved plan for {a.start} (it shows the base rotation). Pass --days-file with all 7 days.")
            days = [{s: x[s] for s in SLOTS} for x in cur["days"]]
        for item in a.set:
            where, rid = item.split("=", 1)
            day, slot = where.split(".")
            days[DAYS.index(day[:3].title())][slot] = rid
        known = recipe_ids()
        bad = sorted({d[s] for d in days for s in SLOTS} - known)
        if len(days) != 7 or bad:
            sys.exit(f"bad week: {len(days)} days; unknown recipes {bad}")
        write_week(url, key, tok, a.start, days)
    else:
        write(url, key, tok, a.key, None)


if __name__ == "__main__":
    main()
