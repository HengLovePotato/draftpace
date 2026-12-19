# Tutorial: pace your first project

This walk-through takes about ten minutes. You will create an account, set up a project with a
deadline, log a few sessions and see how Draftpace adapts the daily target. It assumes the app is
running (see the [README quick start](../README.md#quick-start)) at <http://localhost:8080>
(Docker) or <http://localhost:5173> (local development).

## 1. Create an account

Open the app and choose **Create an account**. Enter a name, an email and a password of at least
eight characters. Draftpace reads your browser's time zone and shows it on the form: it decides
when your day starts, so a session logged at 11 pm counts for that day, not the next.

You land on **New project**.

## 2. Plan a project

Fill in:

- **Title** — "Lighthouse Diaries"
- **Kind** — Novel
- **Target words** — 30000
- **Already written** — 2000 (words you had before you started tracking; they count)
- **Start date** — today
- **Deadline** — six weeks from today
- **Writing days** — click **Sat** and **Sun** to turn the weekend off

Choose **Create project**. The project page shows:

- the burn-up chart: a dashed plan line from 2,000 words today to 30,000 on the deadline, rising
  only on writing days;
- **Today's target** and **Daily pace needed** — 28,000 words spread over the weekdays left;
- the status **Planning** and a **Start drafting** button.

## 3. Log your first session

In **Sessions**, type `900` in **Words**, `45` in **Minutes**, a note if you like, and choose
**Log**. Three things happen:

1. The session appears in the table.
2. The project moves from **Planning** to **Drafting** on its own — the first words start the draft.
3. **Today's target** shows how much of it you have written. It does not shrink: today's target is
   fixed when the day starts.

## 4. Add a milestone

In **Milestones**, add "End of part one" at `10000` words with a due date three weeks out. It
shows as upcoming with its due date. When your running total passes 10,000 words, it is marked
reached with the date it happened — and if you later delete the session that crossed it, the
date is recalculated.

## 5. Use the Today screen

Choose **Today** in the navigation. Each active project has a card with today's words against
today's target, how far ahead of or behind the plan you are, and a quick-log field. Switch the
field to **New total** and type the word count your editor shows (for example `3,400`); Draftpace
works out the difference for you.

The **Streak** card counts days in a row on which you wrote at least your streak minimum (100
words unless you change it in Settings). Until you have written today it says the streak is at
risk; it never breaks before the day is over.

## 6. Take a day off

Open **Settings → Days off** and add tomorrow with the reason "Dentist". Go back to the project:
there is one writing day fewer, so the daily pace needed goes up a little. Days off apply to every
project and never break your streak.

## 7. Fall behind, then catch up

Skip logging for a couple of writing days (or log small sessions with past dates). The verdict
moves from **On track** to **Behind** once you are more than one planned day's words below the
plan line, and the daily pace rises to make up the gap. Log a big day and it swings back to
**On track** or **Ahead**. The **Projected finish** uses your average over the last 14 days and
turns red when it lands after the deadline.

## 8. Finish

When the draft is done, choose **Mark complete**. The project leaves the Today screen and logging
is closed; **Reopen** moves it to Revising if you want to keep working. **Stats** shows the year:
a heatmap of every writing day, monthly totals, your best day and the longest streak.

## Where next

- [How-to guides](HOW-TO.md) for specific tasks.
- [Architecture → Pace rules](ARCHITECTURE.md#pace-rules) for exactly how the numbers are worked out.
