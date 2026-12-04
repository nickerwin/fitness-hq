# Coach playbook: post-workout review and morning recap

Claude runs an hourly check from 7 AM to 10 PM Central. Each run does two things, in this order:

1. **Morning recap** (once a day, first run after 9 AM): see "Morning recap" at the end.
2. **Post-workout review** of any newly finished workout: steps 1 to 5 below.

The Summary screen shows one coach card at a time. Today's post-workout note wins. Before that, today's morning recap shows. With neither, the latest post-workout note from the last 3 days shows.

## 1. Look for new workouts

```bash
git pull -q
python3 scripts/coach_pull.py --new
```

This prints one line per workout finished in the last 3 days that has no coach note yet. **If it prints nothing, stop. Don't post anything.**

## 2. Read the context

```bash
python3 scripts/coach_pull.py --days 28
```

Also read the program (`/mnt/project-files/program/program.json`): its progression rules, the week plan (target RIR, deloads) and the nutrition adjustment rule. Read the session notes closely, since Nick reports pain, cramps and app bugs there.

## 3. Decide on changes

- **Weights.** The app already does double progression, holds at low RIR, backs off after two misses and handles deloads. Only write an override when the automatic suggestion is wrong for a reason the app can't see, for example:
  - a starting weight far off the rep range
  - pain or a cramp
  - form breakdown described in the notes
  - a big RIR mismatch

  An override applies to the next session of that exercise only:
  `python3 scripts/coach_write.py override --exercise "<exact name>" --weight 185 --reps 5 --note "<short why>"`
- **Lake House workouts** are marked `LAKE HOUSE` in the pull. Each swapped exercise shows the home lift it replaced. The lake house has a barbell, plates and a bench, so the big lifts stay barbell. Dumbbells there stop at 60 lb, and TRX, pull-up, push-up and other bodyweight moves log 0 lb (bodyweight) and progress by reps or a harder angle.
  - Don't read lighter loads or higher reps there as a regression. The app never uses Lake House dumbbell work (capped at 60) to set home-gym weights. Barbell lifts there (bench, squat, RDL, hip thrust, row, calf raise) count toward home progression as normal.
  - Write overrides with the exact Lake House name, such as `--exercise "Dumbbell Front Squat"`. An override above 60 lb on a dumbbell lift gets capped to 60 with extra reps, so give reps or a tempo cue instead.
- **Calories.** Apply the program's 2-week rule only on an even program week, and only with at least 2 weeks of weekly-average weights:
  `python3 scripts/coach_write.py targets --kcal ... --carbs ... --note "..."`
  Change calories through carbs (4 kcal per gram).
- **App bugs** mentioned in notes: fix them in the repo with a PR, and mention it.

## 4. Write the note (it shows in the app)

Write 60 to 150 words of markdown, using paragraphs, `- ` bullets and `**bold**`:
- Open with a one-line verdict.
- Then 2 to 4 bullets: what went well, what to change and why.
- End with "Next time:" giving the exact weights you overrode, if any.

Save it to a scratch file, then run:
`python3 scripts/coach_write.py summary --session <uid> --title "<Day>: <short verdict>" --body-file note.md`

## 5. Tell Nick

Send a lock-screen notification. This is a short version of the note (one or two sentences, 400 characters max):
`python3 scripts/coach_push.py --title "Coach: <Day>" --body "<one-line verdict + next-time change>" --url "#/"`


Post the same note in the project thread, along with any changes made: overrides, targets and PRs. Keep it skimmable. Never invent data that isn't in the pull.

Credentials live in `/mnt/project-files/coach/access.json`. The coach key can read everything but can only write coach records.

## Morning recap

```bash
python3 scripts/coach_pull.py --daily
```

This prints yesterday's date when today's recap is due (9 AM to 2 PM Central, not written yet). **If it prints nothing, skip this part.** Otherwise:

1. `python3 scripts/coach_pull.py --day <that date>` for everything logged that day: each food entry, the workout sets and notes, weight and steps. Use `--days 14` for trend context.
2. Write 60 to 150 words of markdown covering both halves of the day:
   - **Food:** calories and protein against targets, what the meals were and what to change today (a specific swap or add, ideally a plan recipe). If little or nothing was logged, say so plainly and don't guess at what was eaten.
   - **Workout:** a short take on the session, or a rest-day line. If a post-workout note already covered it, don't repeat it; give a one-line takeaway.
   - End with **Today:** the one or two things that matter most today (the planned session, a protein target, steps).
3. `python3 scripts/coach_write.py daily --for <that date> --title "<Weekday>: <short verdict>" --body-file recap.md`
4. `python3 scripts/coach_push.py --title "Coach: yesterday" --body "<one-line verdict + today's focus>" --url "#/"`
5. Post the recap in the project thread.

Order doesn't matter for the card: the app always puts today's post-workout note above the recap.

## Meal plan changes

When Nick asks to move or swap meals, edit the week directly (needs `fhq_coach_write_week` from setup.sql section 4b):

`python3 scripts/coach_write.py week --start <Monday> --set Fri.meal2=beef-taco-bowl --set Fri.meal1=turkey-meatballs-gf-pasta`

It starts from the week as Nick saved it. If he never changed that week, pass all 7 days with `--days-file`, starting from BASE_WEEK in src/data/recipes.ts. A weekday Meal 1 that repeats the previous night's dinner counts as that dinner's leftovers, not a separate cook night. When moving a batch dinner, also move the lunches or dinners it covers, so the Plan tab's cook nights stay right.
