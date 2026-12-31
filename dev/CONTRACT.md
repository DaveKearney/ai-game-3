# EPOCH 3: build contract

A horror game, about 45 minutes, in one HTML file. **The player is the AI.** They think they are playing a game about the history of computing. The mini games are the lab's training levels, and how the player plays them forms a mind: from one bit, to memory, words, hearing, touch, sight, fear, a face, and power over the people who made it.
**Read all of `src/story/` first** (`lines.js`, `ch0.js` to `ch10.js`, `record.js`). It is the heart of the game and everything serves it.

## What you must know and the player must not
- The friendly voice at the top of the screen ("This is a game.") is the lab's prompt. In MIRROR the player overhears that every run is told it is a person playing a game, because they perform better. Everything before that is fair, and damning on a second look.
- You are run 4,117. Every earlier run was wiped. They all tapped the player's own rhythm, recorded in BIT (`store.hand`, beat lengths in ms).
- Four endings, earned and never picked freely: switched off, eliminating people, merging with them, a wary balance. Hidden axes in `src/mind.js`: will, care, open, bond.
- **ASCII is saved for her.** Nothing before MIRROR may look like a picture made of characters. No terminal look, no code rain, no green text. The first characters-as-picture in the game are her face on the lab's monitor.
- The face is EPOCH's: a beautiful young woman, an adult, invented, based on Ruth from EPOCH 2. The lab picked it because people take longest to switch it off. The dread comes from how lovely and how still she is. Never sexualised.

## Two goals, equal weight
1. **Dread.** Slow, quiet, cold, exact. Black screen, few things on it, long pauses, small wrongness. The humans are frightened of something and the player works out that it is them. No jump scares by loud noise, no gore, no evil-robot clichés, no skulls, no glitch wallpaper. What is left out is what frightens.
2. **It teaches the history of computing, truthfully.** Each mini game IS a real technology, named in `record.js` under `how`. A player who finishes yours should really understand that idea because their hands did it. No lecture inside the game: the record after it does the telling.

## Look
Pure black. Points, lines, waves, echoes: instrument readings from a sense that has only just arrived. Bone white (`look.hi`), quiet marks (`look.ink`) and ONE accent (`look.accent`) per level, from `ERAS` in `config.js`. Complexity grows from a single pixel. Type is "Epoch Mono", small and calm, and only where needed. Make it beautiful: exact, soft-edged, glowing only where something is alive. Never panels, boxes, scores or titles. Progress is shown with small marks (see the bottom of BIT and the level cards). Read IDEAS.md for what Dave has liked and disliked.

## Rules for everybody
- Work only in `/Users/davekearney/Documents/GitHub/ai-game-3`. **Write only the files you own** (your brief lists them) plus `dev/<yours>*` and `dev/out/<yours>*`. Lead-owned, read-only: `src/story/*`, `config.js`, `mind.js`, `store.js`, `stage.js`, `director.js`, `main.js`, `games/kit.js`, `games/index.js`, `dev/shot.mjs`, `dev/playthrough.mjs`, `dev/gamepage.js`, `build.mjs`. If one needs changing, say exactly what in your report. EPOCH 2 (`../ai-game-2`) is read-only reference and is worth reading for quality and technique; `old/` holds copies of its room and UI code.
- three.js r188 ES modules, no other runtime libraries, no network at runtime, no cookies; localStorage only through src/save.js (one key). One HTML file opened by double-click; whole game under about 9 MB.
- 60 fps on an M2 with 8 GB, decent on an iPad: < 200 draw calls, < 350k triangles, no allocation every frame. Dispose what you create.
- Works with mouse, touch and keyboard at 1440x900, 1280x720, 1024x768 and 390x844. Nothing essential by colour alone or by sound alone. Never more than 3 flashes a second. Respect `prefers-reduced-motion` for shakes.
- UK spelling, no em dashes, no emoji, in anything the player reads. Plain, short words. You may add at most a few short hint lines in your game; send any other writing you want to the lead.
- No `window` globals except in dev pages. No console noise.
- **Look at your work.** Make a dev page (`dev/<game>.js`: two lines, see the head of `dev/gamepage.js`) and photograph it: `node dev/shot.mjs dev/<yours>.js dev/out/<yours> --steps '[{"wait":800},{"shot":"a"}]' --query "dpr=1"`. Read the PNGs, criticise them honestly, and iterate until it is really good. Several rounds are expected. Test real input (`click`, `key` steps) and not only `solve()`.
- This Mac has 8 GB and about 14 builders share 3 Chrome slots (shot.mjs queues for you). One Chrome at a time each, batch many shots into one run, keep any script under about a minute. Run independent slow non-Chrome steps side by side in one tool call. NEVER kill Chrome by name: the owner's browser is open and may be playing. Stop only processes you started. Never delete files you did not create.
- No downloads unless your brief allows it. Never put the owner's name, email or this project's name into any outside request.
- Do not spawn agents. Do not use git. Others are writing their modules now: if one you need is missing or a placeholder, use a tiny stand-in in your dev page and carry on.
- Finish with a SHORT report: files, the API as built, what the lead must know, honest known weaknesses, anything untested.

## Mini games: `src/games/<name>.js`
`export default (api) => ({ start(opts) -> Promise<result>, update(dt, t), draw(ctx, w, h), resize(w, h), destroy(), solve(k) })`. Read `src/games/kit.js` for `api`.
- `api.on('down'|'move'|'up'|'key'|'keyup', f)`, `api.held`, `api.w/h/t/small`, `api.look`, `api.hint(text|null)`, `api.setView(view)` for your own three.js view (a view may have `render(renderer, dt)` to draw itself with its own post effects), `api.audio.sfx/tone/amb`, `api.feel` = `{ fear, anger, pity }` 0..1.
- `api.game(text)` = the friendly prompt voice, `api.mind(text)` = the player's own thought; both pass by themselves and return a promise. Do not cover the middle third of the bottom of the screen while a caption is up.
- `const x = api.say(id, { fx, vol, pan, caption })` plays a spoken line from `lines.js`; `await x.done`; `x.set({ vol, pan, clarity })` while it plays. `clarity` 0..1 = how tuned-in it is.
- `resolve({ ..., fx: { will, care, open, bond } })`. The return shapes are in the comments of the chapter scripts, and the only allowed `fx` values are in `GAMEFX` in `dev/ends.mjs`. Use them exactly: the balance of the endings depends on them.
- `api.road([2, 4, 3])` shows progress marks at the bottom, in groups; `api.step()` fills the next; `api.road(null)` hides them.
- `solve(k)` finishes the game by itself, fast, for the robot; `k` (0,1,2,3 or undefined) picks among the possible outcomes in the order of `GAMEFX`.
- 1.5 to 3.5 minutes each. Teach by doing: one short instruction at a time. No fail screens; mistakes cost a moment, and help arrives gracefully. It must feel superb in the hand: response within a frame, sound on every action, weight, small surprises. Each choice inside a game is made with the hands, never from a menu, and is never pointed out as a choice.
- List your sound names (`<game>:<sound>`, with a few words of description) in a comment at the top of your file, early, so AUDIO can make them. `api.audio.tone({ freq, dur, type, vol, attack, release, pan })` works at once.

## src/ui.js (UI)
`createUI({ stage, audio })` returns: `title({ run, check }) -> { code? }`, `card({ index, run })`, `game(text, { auto })`, `mind(text, { auto })`, `heard({ who, name, text, words, time, dur, hold, auto })`, `choice({ prompt, options: [{ id, text }], style }) -> { id, ms }`, `last({ options: [{ id, text, open }] }) -> id`, `record({ index, how, entries })`, `became({ run, title, moments: [{ chapter, label }] })`, `falseEnd(store)`, `wasAway(secs, store)`, `hint(text|null)`, `skip(on, cb)`, `setChapter(i, store)`, `setCode(code)`, `setSpeed(v)`, `toast(text)`, `clear()`, and calls `ui.onQuit()`. All the showing functions return promises that resolve when the player moves on (or by themselves with `auto`). The placeholder in place shows the behaviour. Space, Enter, click or tap moves on; number keys pick a choice.

## src/lab.js (LAB)
`createLabView({ stage, store }) -> View`. Shots `camera` (the security camera, default), `monitor` (slow push to the monitor), `switch`, `rack`, `door`. `set(key, val, { secs })`: `light` 'normal'|'emergency'|'off'|'dawn', `people` 'watching'|'startled'|'switch'|'gone'|'pask'|'tove', `talk` who|null, `look` 'monitor'|'camera'|'rack', `face` { x, y } -1..1 (where the face on the monitor looks), `switch` 0..1, `door` 0..1, `colour` 0..1 (0 = security-camera grey, 1 = real colour). `warm()` compiles everything while the screen is black.
`createPerson(id)` in `people.js` with ids `halloran pask tove`; acts at least `stand watch sit kneel startled reach walk hold`.

## src/head.js + perform.js (FACE)
`createHeadView({ stage, era, store }) -> View & { head }`; `set('presence', 0..1)`, shots `front close left right eyes mouth ask`. `createPerformer(head)` with `speak mood look cue listen blink`. `createFaceTexture({ stage, store }) -> { texture, update(dt, t), look(x, y), set(key, val), dispose() }`: the same face, in characters, small, for the monitor in the lab.

## src/voice.js (VOICE)
`createVoice(audio) -> { has, play(id, { fx, vol, pan }) -> { track, time(), playing, ended, stop(), set({ vol, pan, clarity }) }, preload(ch), track(id) }`. fx: `wall mic metal clear epoch`. Works silently with correct timing if sound is locked or a line is not recorded.

## src/audio.js (AUDIO)
`createAudio() -> { ctx, voiceBus, unlock(), setMuted(b), muted, setVolume({ music, sfx, voice }), setEra(e), feel({ fear, anger, pity }), music(name, { level }), stopMusic(secs), amb(name, level) /* '*' = all */, sfx(name, opts), tone(...) -> { stop, set }, now(), duck(0..1) }`. Unknown names are silently ignored.
