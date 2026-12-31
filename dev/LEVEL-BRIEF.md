# Bring a level up to Dave's standard

Read, in this order: `IDEAS.md` (Dave's verdicts and rules: this is what you are judged on), `dev/CONTRACT.md`, `src/games/kit.js`, your levels' chapter files in `src/story/`, then `src/games/bit.js` and pictures of it, which is the worked example Dave asked for (`node dev/bit-play.mjs good`).

**First, play your levels as somebody who knows nothing**, with real input and screenshots, and write down for every part: What am I meant to do? Could I see it coming? How do I know I did it right or wrong? When does it end, and how far am I through? What word or thing on screen is unexplained? Dave is a sharp, impatient player who said of level 0's old parts "impossible to predict", "doesn't make any sense", "no sense of progress", "totally unexplained and unplayable". Expect to find the same faults.

**Then fix what fails**, smallest change that really solves it; redesign a part if it is unplayable. Keep what already works.

- One plain instruction at a time, like "Press when the light comes on." or "Tap the dots. Hold the lines." It says what to do, never what it means. At most one short line, on screen while it is needed.
- The goal can be seen: show the empty slots, the place it should go, the thing coming. The end can be seen too.
- Right and wrong are both clear at once, by shape or movement or sound as well as colour. A mistake costs a moment, and that small part comes round again more gently. Nobody gets stuck, nobody has to hammer or repeat an input many times.
- Progress: levels 0 to 7 belong to the lab, so use `api.road([..])` and `api.step()`, hidden (`api.road(null)`) for moments of story or dread. After level 7 the lab's marks would break the story: there, make progress visible inside the picture itself (things lit, doors done, distance left).
- A stray click never skips or starts anything.
- Show, don't tell. Add no story text, no thoughts, no explanations. Hints only.
- Do not change what the level teaches, the story, the choices, the result shapes, the `fx` values (`GAMEFX` in `dev/ends.mjs`), `solve()`, spoken lines, or the dread.

**Rules:** edit only the game files named in your task, plus `dev/<yours>*` and `dev/out/<yours>*`. Never edit `src/story/*`, `kit.js`, `director.js`, `ui*`, `index.html`, `IDEAS.md`: report what you need there. Do not run `node build.mjs` without a file name (it replaces the real game while Dave is playing it). No git, no agents, no outside requests. Dave's own browser is open: never kill Chrome by name, stop only what you started. The Mac has 8 GB and 3 shared Chrome slots: one Chrome at a time each, scripts of about a minute at most.

**Before you finish**, play it again with real input at 1280x720 and 390x844: a good player, a clumsy one, and one who does nothing for a while. Look at the pictures. No console errors.

**Report, under 350 words:** what you found (worst first), what you changed, what you tested and how, what is untested or still weak, and anything needed in files you may not edit.
