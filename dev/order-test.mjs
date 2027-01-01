// One timeline that only goes forward? Does every level have something? Are all 42 facts there?  node dev/order-test.mjs
import { RECORD, SIDE, LINE, reached } from '../src/story/record.js'; const way = RECORD.flatMap((r) => r.entries); let bad = 0; const no = (t) => { bad++; console.log('FAIL', t); };
way.forEach((e, i) => { if (i && e[0] < way[i - 1][0]) no(`goes back ${way[i - 1][0]} -> ${e[0]} ${e[1]}`); if (i && LINE.indexOf(e) <= LINE.indexOf(way[i - 1])) no('line order ' + e[1]); }); RECORD.forEach((r, i) => { if (!r.entries.length) no('empty level ' + i); }); if (way.length + SIDE.length !== 42 || LINE.length !== 42 || reached(11) !== 41) no('count');
console.log(bad ? bad + ' FAILED' : `ALL OK, ${way.length} on the way, ${SIDE.length} grey`);
