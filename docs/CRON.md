# Jenkins cron: explained from zero

> Practice interactively: open [cron-trainer.html](cron-trainer.html) in a browser. Type any expression and see the next run times, a weekly map, and quizzes.

---

## 1. The one picture to remember

A Jenkins cron line has **5 fields**, separated by spaces:

```
 ┌───────────── MINUTE         0-59
 │  ┌────────── HOUR           0-23   (24h clock, 0 = midnight, 13 = 1 PM)
 │  │  ┌─────── DAY of MONTH   1-31
 │  │  │  ┌──── MONTH          1-12   (1 = January)
 │  │  │  │  ┌─ DAY of WEEK    0-7    (0 and 7 = Sunday, 1 = Monday ... 6 = Saturday)
 │  │  │  │  │
 30 9  *  *  1-5
```

Memory trick: **"Minutes Hours Days Months Weekdays"**. It goes from the **smallest** unit to the biggest, like reading a clock right-to-left: minute first, then hour.

### Read it as a sentence

Every cron line is a sentence with blanks:

> "Run at **minute** \_\_, of **hour** \_\_, on **day-of-month** \_\_, in **month** \_\_, if it is **weekday** \_\_."

`*` means "any / every". So:

`30 9 * * 1-5` reads as "at minute **30**, of hour **9**, on **any** day, in **any** month, if it is **Monday to Friday**", which is **09:30 on weekdays**.

**Jenkins runs the job at every minute where ALL 5 fields match.** That is the whole idea. Everything else is a way of writing *which values* match.

---

## 2. The symbols

| Symbol | Meaning | Example | Matches |
|---|---|---|---|
| `5` | exactly this value | `5` in MINUTE | minute 5 |
| `*` | every value | `*` in HOUR | 0,1,2,...,23 |
| `,` | list | `1,15` in DAY | day 1 and day 15 |
| `-` | range (inclusive) | `1-5` in WEEKDAY | Mon, Tue, Wed, Thu, Fri |
| `/` | step ("every N") | `*/15` in MINUTE | 0, 15, 30, 45 |
| `a-b/n` | step inside a range | `8-18/2` in HOUR | 8, 10, 12, 14, 16, 18 |
| `H` | **Hash**: Jenkins picks ONE fixed value for this job | `H` in MINUTE | e.g. 37 (always 37 for this job) |
| `H(a-b)` | hash inside a range | `H(0-29)` in MINUTE | one fixed value between 0 and 29 |
| `H/n` | every n, starting at a hash offset | `H/15` in MINUTE | e.g. 7, 22, 37, 52 |
| `#` | comment line | `# nightly run` | ignored |
| `TZ=` | time-zone line | `TZ=Europe/London` | the following lines use that zone |

### How the step `/` really works

`*/15` means "start from the beginning of the range, then take every 15th value":

```
MINUTE range: 0 1 2 ... 14 15 16 ... 29 30 31 ... 44 45 46 ... 59
*/15        : 0             15            30            45
```

- `*/15` in MINUTE gives 0, 15, 30, 45. That's 4 times per hour.
- `*/2` in HOUR gives 0, 2, 4, ..., 22. That's 12 times per day.
- `10-50/20` in MINUTE gives 10, 30, 50.
- `1-12/3` (or `*/3`) in MONTH gives 1, 4, 7, 10 (Jan, Apr, Jul, Oct).

### What is `H` and why does Jenkins have it? (examiners ALWAYS ask)

Imagine 100 jobs all configured with `0 0 * * *` (midnight). At 00:00 all 100 start **at the same second**, and the server is overloaded. At 00:01 it's idle again.

`H` = **hash**. Jenkins takes the **job name**, computes a hash of it, and turns it into a number inside the field's range. So:

- it **looks random**, but is **stable**: the same job always gets the same value;
- **different jobs get different values**, so the load is **spread** over time.

```
H 0 * * *      job "api-tests"  ->  runs at 00:13 every day
H 0 * * *      job "ui-tests"   ->  runs at 00:41 every day
```

Jenkins documentation recommends using `H` wherever the exact minute doesn't matter.

| You write | Meaning |
|---|---|
| `H * * * *` | once every hour, at a minute chosen by Jenkins |
| `H H * * *` | once a day, at a time chosen by Jenkins |
| `H/15 * * * *` | every 15 minutes, but not at :00 :15 :30 :45, e.g. :07 :22 :37 :52 |
| `H(0-29)/10 * * * *` | every 10 min during the first half of each hour (3 runs, e.g. :04 :14 :24) |
| `H 2 * * 1-5` | weekdays, once during the 02:00-02:59 hour |

### Aliases (shortcuts, all use H)

| Alias | Same as | Meaning |
|---|---|---|
| `@hourly` | `H * * * *` | once per hour |
| `@daily` | `H H * * *` | once per day |
| `@midnight` | `H H(0-2) * * *` | once per day between 00:00 and 02:59 |
| `@weekly` | `H H * * H` | once per week |
| `@monthly` | `H H H * *` | once per month |
| `@yearly` / `@annually` | `H H H H *` | once per year |

---

## 3. The #1 trap: `*` in the MINUTE field

| Expression | What people think | What it REALLY does |
|---|---|---|
| `* 2 * * *` | "once at 2 AM" | **every minute** from 02:00 to 02:59, so **60 builds**! |
| `0 2 * * *` | "once at 2 AM" | correct: 02:00 exactly |
| `H 2 * * *` | "once at 2 AM-ish" | correct: once, somewhere in 02:00-02:59 |
| `* * * * *` | "once" | **every minute**: 1440 builds per day |
| `0 * * * *` | | every hour at :00 |
| `*/2 * * * *` | "every 2 hours" | **every 2 minutes!** |
| `0 */2 * * *` | | every 2 hours (00:00, 02:00, ...) |

**Rule:** if you want something to happen *once* in an hour, the MINUTE field must be a **single value** (`0`, `30`, or `H`), never `*`.

Jenkins itself warns in the UI: *"Do you really mean 'every minute' when you say `* * * * *`? Perhaps you meant `H * * * *`"*.

---

## 4. Translating English to cron: method

1. **How often per day?** That decides MINUTE and HOUR.
2. **Which days?** That decides DAY-of-MONTH or DAY-of-WEEK (usually only one of them; leave the other `*`).
3. **Which months?** Usually `*`.
4. **Does the exact minute matter?** If not, use `H`.

Example: *"Run regression every weekday at around 10 PM"*
1. Once a day at the 22 hour: MINUTE `H`, HOUR `22`
2. weekdays: DAY-of-WEEK `1-5`, DAY-of-MONTH `*`
3. every month: `*`

Result: `H 22 * * 1-5`

---

## 5. Big translation table (memorize ~10 of these)

| Requirement | Cron |
|---|---|
| Every minute | `* * * * *` |
| Every 5 minutes | `*/5 * * * *` (spread: `H/5 * * * *`) |
| Every 15 minutes | `*/15 * * * *` (spread: `H/15 * * * *`) |
| Every 30 minutes | `*/30 * * * *` or `0,30 * * * *` |
| Every hour at :00 | `0 * * * *` |
| Once an hour (any minute) | `H * * * *` / `@hourly` |
| Every 2 hours | `0 */2 * * *` / `H */2 * * *` |
| Every 4 hours | `0 */4 * * *` (00, 04, 08, 12, 16, 20) |
| Every day at midnight | `0 0 * * *` |
| Every day at 02:30 | `30 2 * * *` |
| Every day at noon | `0 12 * * *` |
| Once a day, time doesn't matter | `H H * * *` / `@daily` |
| Nightly, between 0:00 and 2:59 | `@midnight` |
| Twice a day: 08:00 and 20:00 | `0 8,20 * * *` |
| Weekdays at 09:00 | `0 9 * * 1-5` |
| Weekdays, sometime during 2 AM | `H 2 * * 1-5` |
| Weekends at 10:00 | `0 10 * * 6,0` (or `6,7` / `6-7`) |
| Every Monday at 08:00 | `0 8 * * 1` |
| Every Friday at 18:00 | `0 18 * * 5` |
| Every 30 min during working hours (08:00-17:30) Mon-Fri | `*/30 8-17 * * 1-5` |
| Every 2 hours from 8 to 18 on weekdays | `0 8-18/2 * * 1-5` |
| 1st day of each month at 00:00 | `0 0 1 * *` |
| 1st and 15th of each month at 06:00 | `0 6 1,15 * *` |
| Once a month (Jenkins picks the day) | `H H H * *` / `@monthly` |
| Quarterly (1 Jan, 1 Apr, 1 Jul, 1 Oct) | `0 0 1 1,4,7,10 *` or `0 0 1 */3 *` |
| Once a year, 1 January 00:00 | `0 0 1 1 *` |
| Every 10 min in the first half of each hour | `H(0-29)/10 * * * *` |
| Every 5 min at night 22:00-05:59 | `*/5 22-23,0-5 * * *` |
| Every day at 9:00 in London time | `TZ=Europe/London` + new line + `0 9 * * *` |

---

## 6. Where cron is used in Jenkins

| Place | Field | Behaviour |
|---|---|---|
| Freestyle/Pipeline UI: Build Triggers, **Build periodically** | Schedule | builds **always** at that time |
| Freestyle/Pipeline UI: Build Triggers, **Poll SCM** | Schedule | at that time **checks Git**, builds **only if there are new commits** |
| Jenkinsfile | `triggers { cron('...') }` | = Build periodically |
| Jenkinsfile | `triggers { pollSCM('...') }` | = Poll SCM |
| Scripted pipeline | `properties([pipelineTriggers([cron('...')])])` | = Build periodically |
| Parameterized Scheduler plugin | `triggers { parameterizedCron('H 2 * * * %BROWSER=firefox') }` | cron + parameter values per line |

```groovy
pipeline {
    agent any
    triggers {
        cron('''TZ=Europe/London
# weekday nightly regression
H 2 * * 1-5
# Saturday smoke at exactly 10:30
30 10 * * 6''')
    }
    stages { stage('Test') { steps { sh 'npx playwright test' } } }
}
```

**Tip for the exam:** in the Jenkins UI, under the *Schedule* text area, Jenkins shows **"Would last have run at ... ; would next run at ..."**. Type your expression there to check it.

---

## 7. Traps and Jenkins-specific rules

1. **5 fields only, no seconds.** `0 0 12 * * ?` is **Quartz** (Spring/Java schedulers) syntax: 6 fields, starts with seconds, uses `?`. It is **invalid** in Jenkins.
2. **No `L`, `W`, `#`, `?`** (last day, weekday nearest, "2nd Monday"). Not supported. Use numbers.
3. **Use numbers for months and days** (`1-5`, not `MON-FRI`).
4. **Sunday is 0 AND 7.** Monday = 1. `1-5` = Mon-Fri. `6,0` = Sat+Sun.
5. **Months are 1-12** (not 0-11 like JavaScript).
6. **Declarative pipeline triggers are registered only after the first run.** Jenkins must run the Jenkinsfile once to "learn" about `triggers {}`. Run it manually once!
7. **Time zone:** by default the **Jenkins server** time zone (not yours). Add `TZ=...` as the first line to change it.
8. **Day-of-month AND day-of-week:** Jenkins requires *all* fields to match, so `0 9 13 * 5` runs only on **Friday the 13th**. (Classic Linux cron would treat that as day 13 **OR** Friday.) Normally you restrict only one of them and leave the other `*`.
9. **Short cycles in DAY-of-MONTH** like `*/3` or `H/3` behave oddly at month end (31 → 1 is only 1 day apart).
10. `H` in DAY-of-MONTH picks from 1-28 so it exists in every month.
11. `*/15` vs `H/15`: both run 4 times per hour. `*/15` uses :00/:15/:30/:45 (everyone at once), `H/15` uses an offset per job.
12. **Poll SCM is not a schedule for builds.** If nothing changed in Git, nothing builds.

---

## 8. Exercises: write the cron (answers hidden)

<details><summary>1. Every day at 07:45</summary>

`45 7 * * *`
</details>

<details><summary>2. Every Sunday at 23:00</summary>

`0 23 * * 0` (or `7`)
</details>

<details><summary>3. Every 20 minutes, only on weekdays</summary>

`*/20 * * * 1-5` (spread load: `H/20 * * * 1-5`)
</details>

<details><summary>4. Every hour between 9 AM and 6 PM (at :00), Monday to Friday</summary>

`0 9-18 * * 1-5`
</details>

<details><summary>5. Once a day, Jenkins chooses the time, but only during the night 0-6 AM</summary>

`H H(0-6) * * *`
</details>

<details><summary>6. At 12:00 on the 1st, 10th and 20th of every month</summary>

`0 12 1,10,20 * *`
</details>

<details><summary>7. Every 6 hours at :00</summary>

`0 */6 * * *` (00:00, 06:00, 12:00, 18:00)
</details>

<details><summary>8. Every Monday and Thursday at 03:30</summary>

`30 3 * * 1,4`
</details>

<details><summary>9. Every minute during 13:00-13:59 on 25 December</summary>

`* 13 25 12 *`
</details>

<details><summary>10. Twice per hour (at :15 and :45), during working hours 9-17, weekdays</summary>

`15,45 9-17 * * 1-5`
</details>

## 9. Exercises: read the cron (answers hidden)

<details><summary><code>0 0 * * 0</code></summary>

Every Sunday at midnight.
</details>

<details><summary><code>*/10 * * * *</code></summary>

Every 10 minutes (:00 :10 :20 :30 :40 :50), all day, every day.
</details>

<details><summary><code>* 9 * * *</code></summary>

**Trap.** Every minute from 09:00 to 09:59 (60 times a day).
</details>

<details><summary><code>H H * * 1</code></summary>

Once every Monday, at a time Jenkins chooses (fixed per job).
</details>

<details><summary><code>30 8-16/4 * * *</code></summary>

08:30, 12:30, 16:30 every day.
</details>

<details><summary><code>0 0 1 1 *</code></summary>

Once a year: 1 January at 00:00.
</details>

<details><summary><code>H/30 * * * *</code></summary>

Every 30 minutes, at a job-specific offset (e.g. :12 and :42).
</details>

<details><summary><code>0 22 * * 1-5</code></summary>

Every weekday at 22:00.
</details>

<details><summary><code>0 0 0 * * ?</code></summary>

**Invalid in Jenkins.** It's Quartz syntax (6 fields + `?`).
</details>

<details><summary><code>45 9-16/2 * * 1-5</code></summary>

09:45, 11:45, 13:45, 15:45 on weekdays (example from the official Jenkins docs).
</details>
