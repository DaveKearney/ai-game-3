// Embedded type: one family, three weights (400 and 500 for reading, 500 and 700 for her face). fontsReady resolves before the ASCII atlas is drawn. Licence: src/fonts/OFL-IBMPlexMono.txt
import m400 from './fonts/mono-400.woff2'; import m500 from './fonts/mono-500.woff2'; import m700 from './fonts/mono-700.woff2';
export const fontsReady = Promise.all([['400', m400], ['500', m500], ['700', m700]].map(([weight, url]) => { const f = new FontFace('Epoch Mono', `url(${url})`, { weight }); document.fonts.add(f); return f.load(); }));
