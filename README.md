# Taskcade

A static task arcade built with HTML, CSS, and vanilla JavaScript, using the native Canvas and Web Audio APIs. No libraries, frameworks, build steps, accounts, or remote assets.

Open `index.html` in a modern browser. The game selector switches between three games, while My Tasks and Prize Shop remain separate page tabs.

## Games

- **Claw machine:** Hold left/right arrow keys, A/D, or the on-screen controls to aim. Press Space or DROP to grab a capsule. Captures depend on your aim; missed grabs are free.
- **Balloon darts:** Aim with the pointer and click or tap to throw. Arrow keys or W/A/S/D also move the crosshair; Space or THROW DART fires. Balloons move while the dart is in flight. A hit opens its task, while a miss leaves the queue unchanged. Hit/throw statistics last for the current page session.
- **Prize wheel:** Hold the spin button or Space to charge, then release to spin. The wheel slows to a stop and the fixed top pointer determines the selected task. Pressing Enter on the spin button uses the default spin strength.

The claw displays up to 30 queued tasks, while darts and the wheel display up to 12. Darts draws a random subset when the queue changes; the wheel draws a fresh random subset before each spin. Games pause while another main tab or a dialog is open. A grab, throw, or spin must finish before you switch games or change queued tasks. A charge is cancelled when you leave the view or window.

## Tasks and rewards

All games use the same saved queue and allow one active task at a time. Completing a task awards 10 tokens and 20 tickets once. Returning an active task to the queue costs 5 tokens. Tickets unlock cabinet themes, and trophies unlock at 1, 5, and 15 completed tasks. Playing a game itself does not award tokens or tickets.

Progress is saved in localStorage and existing Taskcade progress is preserved. Data stays in the current browser and does not sync between devices. A fresh browser starts with six removable example tasks. Sound is optional and initially off. Reduced-motion settings disable balloon drift and particle bursts and shorten wheel animation.

## GitHub Pages

Push `index.html`, `style.css`, `app.js`, `games.js`, and the `fonts/` folder to your repository. In **Settings → Pages**, choose **Deploy from a branch**, your branch, and **/ (root)**. Asset paths are relative, so repository project pages work without configuration.

## Verification

Run `node tests/game-state.test.js` to check queue consistency, misses, captures, single-task and empty states, charge cancellation, and reward accounting using the Node standard library.

The bundled Google Fonts families Jersey 10 and Oxanium are distributed with their SIL Open Font Licenses in `fonts/`.

## Daily streaks

The first completion on each local calendar day counts toward the current streak. Select the flame to see the Monday–Sunday calendar, personal best, and animation setting. First-time streaks of 3, 7, 14, and 30 days add 15, 35, 70, and 150 bonus tickets respectively. Earlier versions did not record completion dates, so streak history begins with the first completion after this update.

A streak freeze costs 20 tickets in the Prize Shop. Up to two can be stored. Each automatically covers one missed local calendar day from the purchase date onward. Protected days appear as snowflakes and preserve the count without adding a day or earning rewards. The first daily win after this update explains the rewards once per browser profile.
