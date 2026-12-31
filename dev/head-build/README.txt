How src/head-data.bin is made (nothing here ships in the game).
1. ICT-FaceKit (MIT) OBJ files, already in ../ai-game-2/dev/cache/ict: generic_neutral_mesh, the 53 expressions, identity000 to identity044.
2. python -I parse.py ../../../ai-game-2/dev/cache/ict ict.npz     (needs numpy; run from a venv outside the cache)
3. ./run.sh <venv python> <absolute path of ict.npz>                 (needs numpy scipy embreex trimesh; two minutes the first time, seconds after that)
identities.json holds the faces. epoch is hers: Ruth of EPOCH 2 made finer, and both halves exactly equal. declan54 is Halloran and noor is Pask (people-cast.js uses the same names); tove, ruth and bridie are for the merged ending.
hair.py bakes her hair as separate tapering locks, both sides, parted off centre; src/head-hair.js grows the strands. Her bones are exactly symmetrical, her hair is not.
identities.json is edited by hand.
