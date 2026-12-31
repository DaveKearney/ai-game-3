export const STORY = []; for (let i = 0; i < 11; i++) STORY.push((await import(`../src/story/ch${i}.js`)).default);
