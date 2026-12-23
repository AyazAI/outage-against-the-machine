# Outage Against the Machine

**Type when your power goes off. It plans your day around the cuts.**

![A cutaway house going through a day with three power cuts, with the washing machine, laptop and oven each running while the power is on](demo.gif)

Load-shedding means doing the same puzzle every morning: when can the washing machine finish, when do I run the water motor, will the power bank be full by eight? This page does the puzzle.

**[Try it](https://ayazai.github.io/outage-against-the-machine/)**, or download `index.html` and open it. It is one small file with nothing to install, no account and no API key. What you type stays in your browser.

> **Don't use it for medical equipment or medicine.** Cuts come early, run long and change without warning, and the plan can be wrong. The page also doesn't know your real schedule. It only knows the times someone typed in.

## What it does

- **Reads times the way people write them.** `10-12, 2-4pm`, `8pm for 2 hours`, `1 hour every 4 hours from 7am`, or the whole message from the power company. It shows what it understood so you can check. You can also drag on the bar.
- **Knows a wash from a charge.** A washing machine needs one unbroken run. A laptop can stop in a cut and carry on. Ironing needs you standing there, so it never overlaps with baking.
- **Leaves room.** It keeps 15 minutes clear next to each cut, because cuts are rarely on time, and doesn't run more at once than your wiring can take. You can change both.
- **Copes when the cut comes early.** Press "Power just went" and it plans the rest of the day again. A half-done wash goes back in the queue. A charging phone just carries on later.
- **Says why something doesn't fit**, such as "Needs 1 h 15 min in one go. The longest stretch with power is 1 h".
- **Checks your UPS**: whether the battery lasts through every cut, when it would run flat, and how many watts would last.
- **Gets the plan off the page**: calendar reminders, plain text for the family group, or print.
- **Saves the typing.** It remembers your times, and "Copy link for neighbours" makes a link with only the cut times in it, so one person types and the street doesn't have to.

## How it works

There is no AI in this one. `src/plan.js` is a search. It tries every start time in 5-minute steps, scores each one (sooner is safer, tight gaps and expensive hours are worse), and drops a branch as soon as it can't beat the best plan so far. On a very crowded day it stops after 150,000 tries and uses the best plan it has found.

`src/times.js` reads the cut times and `src/house.js` draws the house. The planner's day runs from 5 am to 5 am, so a cut at 1 am belongs to the night before.

## What has been checked

- 23 ways of writing cut times, including a pasted notice with dates and phone numbers in it.
- 400 random days: nothing runs in a cut, goes over the watt limit or misses its deadline.
- 150 small random days, compared with trying every combination: the plan was always as good as the best one.
- The page itself, driven in Chrome at desktop and phone sizes. It hasn't been tried in other browsers, or by a household living with it for a week. If you do that, please open an issue.

The watts and minutes it starts with are typical guesses. Your machine's label knows better. The UPS result is an estimate for a healthy lead-acid battery used down to half, with 15% lost in the inverter, and 75 W per fan and 12 W per light.

## Change it

```
node build.js             # packs src/ and font/ into index.html
node test/times.js        # reading times
node test/plan.js         # the planner
node test/exhaustive.js   # the planner against every combination
node test/page.js         # the page (needs playwright)
```

To add an appliance, put a line in `THINGS` in `src/app.js` and draw it in `src/house.js`.

## Others worth knowing

Planning around cuts is not a new idea. [KajChole](https://github.com/perashanid/kajchole) schedules jobs around power cuts in English and Bangla and counts generator minutes. [Svitlo Planner](https://github.com/kolesnichenko575-boop/svitlo-planner) works out battery life through outages in Ukraine. [VoltWatchAI](https://github.com/muhammadessadev/VoltWatchAI) covers Pakistani cities and uses Google's AI.

## Credits

Fonts: [Baloo 2](https://github.com/EkType/Baloo2) and [Mukta](https://github.com/EkType/Mukta) by Ek Type, SIL Open Font License. The name is a pun and has nothing to do with the band.

The rest is MIT.
