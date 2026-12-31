# EPOCH 3

A horror game about the history of computing. Open `index.html` in a browser, turn the sound on, and play in the dark.

- Space, Enter, a click or a tap moves on. Number keys pick an answer.
- Your place is kept on this device at the start of each level, in the browser's local storage. Each level also gives a restore code, which works on any device.

## Change it

You need Node and Google Chrome.

```
npm install
npm run build                      # packs src/ into index.html
node dev/ends.mjs                  # how often each ending comes up in random play
node dev/playthrough.mjs 0         # a robot plays level 0 (0 to 10)
```

`src/story/` is the script, `src/games/` the mini games, `src/endings/` the endings. `dev/CONTRACT.md` says how it fits together. It gives the story away. `CREDITS.md` lists the open source parts.
