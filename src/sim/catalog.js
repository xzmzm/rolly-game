import { INFO as courses, make } from './levels.js';

// Pages embeds these six short rows at build time. The course picker can
// show the real collectible counts without downloading or building tracks.
export const INFO = courses.map((course, i) => {
  const level = make(i);
  return { ...course, wedges: level.cheese.length, gold: level.gold.length };
});
