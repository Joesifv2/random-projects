# Sleep Cycle Calculator

A small web app that suggests bedtimes and wake-up times that line up with
~90-minute sleep cycles, so the user wakes between cycles instead of in the
middle of one.

## Working rules

1. **Plan before building.** Describe what will change and get the user's
   go-ahead before writing or changing app code. No surprise features.
2. **Keep it simple.** Plain HTML, CSS and JavaScript. No frameworks, no build
   step, no npm packages, no external CDNs. The app must work by opening
   `index.html` directly in a browser, offline.
3. **Get the math right.** Sleep math is the core of the app. Every time
   calculation must:
   - use a 90-minute cycle and a 15-minute fall-asleep buffer (defaults,
     defined once as named constants, never hard-coded inline);
   - wrap correctly past midnight (e.g. 11:30 PM + 7.5 h = 7:00 AM next day);
   - be covered by the tests in `tests.html` before it ships.
4. **Test before saying it's done.** Open the app in the browser and check it
   works, run `tests.html` and confirm all tests pass. Report failures plainly;
   never claim something works without checking.
5. **Accessible and mobile-friendly.** Works on phone and desktop widths, has
   labelled inputs, keyboard support, and readable contrast in light and dark
   mode.
6. **No medical claims.** The app gives general guidance only. Include a short
   note that it is not medical advice.
7. **Small, readable code.** Clear names, short functions, comments only where
   the reason isn't obvious. Keep logic (math) separate from UI code.
8. **Don't touch what wasn't asked for.** Only change files related to the
   current request.

## Files

- `index.html` — page structure
- `styles.css` — styling (light + dark mode)
- `sleep.js` — pure calculation functions (no DOM access)
- `app.js` — UI wiring: reads inputs, calls `sleep.js`, renders results
- `tests.html` — opens in a browser and runs tests against `sleep.js`

## Defaults

| Setting            | Value      |
|--------------------|------------|
| Cycle length       | 90 minutes |
| Time to fall asleep| 15 minutes |
| Cycles suggested   | 3 to 6 (4.5 h to 9 h of sleep) |
| Recommended        | 5 to 6 cycles (highlighted) |
