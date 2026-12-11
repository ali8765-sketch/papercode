# PaperCode

Write your first program with paper cards.

Learners lay printed command cards on a table. One shared phone or laptop camera reads the cards in order, shows the same program as Python, and runs it on a robot in a grid world, one step at a time. There is no keyboard, account, server or internet connection to set up, and no paid kit.

**Try it online:** https://ali8765-sketch.github.io/papercode/

**Or offline:** download `dist/papercode.html` and open it in a current Chrome, Edge, Firefox or Safari.

**Cards:** use **Print cards** in the app, or print [`cards/PaperCode-cards-A4.pdf`](cards/PaperCode-cards-A4.pdf).

## Who it is for

Beginner coding clubs and classrooms where a group shares one device, and where learners who are about 8–13 years old cannot yet type comfortably. The paper cards let the whole group build and change the program together on the table, and the screen shows what the cards mean.

## What a learner does

1. **Print** the cards (30 cards on 3 pages, plain paper, black and white is fine).
2. **Lay out** the cards in rows, top to bottom and left to right, like reading a book.
3. **Scan** with the camera, or take a photo. Each recognised card gets a number on screen, and the program appears as card chips and as Python.
4. **Run** or **Step**. The robot follows the cards. The current card and the matching Python line light up, and a written trace lists every move, turn, loop round and condition check.
5. **Debug**. If the robot hits a wall, the app names the card that failed. The learner changes cards on the table and scans again.

There is no camera required: **Tap cards** mode builds the same programs with buttons and is designed for keyboard and screen-reader use.

## Cards and concepts

| Card | Python | Concept |
|---|---|---|
| Forward, Turn left, Turn right | `robot.forward()`, `robot.turn_left()`, `robot.turn_right()` | sequence |
| Pick up gem | `robot.pick_up()` | actions with preconditions |
| Repeat 2× / 3× / 4× … End | `for i in range(n):` | loops, nesting |
| If wall ahead … End | `if robot.wall_ahead():` | conditionals |
| Repeat until goal … End | `while not robot.at_goal():` | while-loops |

Six levels build up from sequence to turns, loops, debugging a given buggy program, nested loops and a maze solved by a six-card wall-following loop. Each level has a star for a short solution. **Predict first** asks the learner to tap where the robot will stop before running.

## Accessibility and inclusion

- No cost, no login, no install, works offline as a single 115 KB HTML file.
- English, Spanish and German interface; the cards' markers are language-independent.
- Tap mode for learners without a camera or who prefer buttons; full keyboard operation.
- Screen-reader support: board description (walls, gems, goal, robot), step announcements in a live region, labelled controls. Optional read-aloud uses the device's speech engine.
- High-contrast colours, text labels on every colour, 44 px touch targets, responsive layout for phones, reduced motion respected.

## How it works

- **Marker detection:** each card carries an ArUco marker (ARUCO_MIP_36h12 dictionary), detected in the browser with [js-aruco2](https://github.com/damianofalcioni/js-aruco2) (MIT). The tolerance is set to at most 5 wrong bits, within the dictionary's guaranteed correction range, to avoid confusing cards.
- **Reading order:** detected markers are de-duplicated and grouped into rows by their centres (`orderMarkers` in `src/engine.js`).
- **Parser:** cards become a syntax tree; problems such as a missing End or an empty block are reported against the card number.
- **Python view:** the tree is printed as equivalent Python.
- **Simulator:** a deterministic step simulator produces events (move, turn, loop round, condition check, crash), capped at 400 events so an endless loop stops with an explanation.
- **Camera stability:** a program is accepted only after five identical readings in a row.

## Project layout

```
src/            app source (index.html, style.css, engine.js, i18n.js, app.js)
vendor/         js-aruco2 (MIT)
dist/           built single-file app: papercode.html
index.html      copy of dist/papercode.html for the online version
cards/          printable card sheet (A4 PDF)
test/           unit tests (engine) and end-to-end browser tests, simulated card photos
tools/          photo generator for tests, demo recorder
build.mjs       inlines everything into dist/papercode.html
```

## Build and test

Node 20 or newer.

```bash
node build.mjs                         # writes dist/papercode.html
node --test test/engine.test.mjs       # 16 unit tests
PW_DIR=<folder with playwright-core> node test/e2e.mjs   # 49 browser checks, needs Google Chrome
python3 tools/make_photos.py           # regenerates the simulated card photos (needs OpenCV)
```

The end-to-end tests read cards from simulated photos with perspective, blur, noise and uneven light; through a simulated live camera stream; and from the real print PDF rendered to an image.

## Status and limits

- This is a prototype. It has not yet been tested with learners or teachers.
- Screen-reader support is built in (labels, live announcements, board description) but has not yet been checked with a real screen reader.
- Card reading has been tested on simulated photos and on the rendered print sheet, not yet on a wide range of real phone cameras and lighting.
- Cards must be flat and fully visible; overlapping or folded cards are not read.
- The marker reading is classical computer vision, not a trained model.

## License

MIT for PaperCode's own code (see `LICENSE`). js-aruco2 is MIT licensed (see `vendor/LICENSE-js-aruco2.txt`).
