// Less motion. The menu's setting (stage.calm) starts from what the machine asks for and can be changed at any time, so ask every time. Without a menu, the machine's own setting is used.
const q = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const calm = (api) => api.stage?.calm ?? !!q?.matches;
