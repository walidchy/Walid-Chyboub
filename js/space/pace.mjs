// How sharp the map is drawn on this screen. Pixels go first, in proportion to how far
// behind the screen is; then the glow; a screen that crawls even so may go down to half
// the pixels. What a slow moment took comes back once the frames are on time again: the
// glow, then the pixels, a step at a time. A step that the screen cannot keep is taken
// back at once, and the next one waits twice as long, so a screen at its limit is left alone.
// The homepage's sky and the desk in About use it too. They have no glow to give: `glow` is null.
const SLOW = 27, CRAWL = 40, EASY = 24, JUDGE = 700, TRIAL = 6000, PATIENCE = 2000, STEP = 1.2;

export function makePace({ top, ratio = top, glow = true }) {
  let pace = 16, slow = 0, easy = 0, crawl = 0, wait = PATIENCE, held = null, least = ratio < .7 ? .5 : .7;
  // Of the last five frames the middle one counts. A single long frame is a painting sent to
  // the GPU or another program at work, and says nothing about this screen.
  const recent = [16, 16, 16, 16, 16], settle = () => { recent.fill(16); pace = 20; slow = easy = crawl = 0; return true; };
  function down() {
    if (ratio > least) { ratio = Math.max(least, ratio * Math.min(.9, Math.max(.55, Math.sqrt(22 / pace)))); return settle(); }
    if (pace <= CRAWL || ++crawl < 2) return false;
    crawl = 0;
    if (glow) { glow = false; return true; }
    least = .5; return false;
  }
  function up() {
    held = { ratio, glow, left: TRIAL };
    if (glow !== false) { ratio *= STEP; if (ratio > top * .95) ratio = top; if (ratio >= .7) least = .7; } else glow = true;
    return settle();
  }
  function back() { ({ ratio, glow } = held); held = null; wait = Math.min(wait * 2, 96000); return settle(); }
  return {
    get ratio() { return ratio; }, get glow() { return glow; },
    // One frame interval in milliseconds. True when the picture has to change.
    frame(gap) {
      recent.push(gap); recent.shift(); const mid = [...recent].sort((a, b) => a - b)[2];
      pace += (mid - pace) * Math.min(1, mid / 400);
      if (held && (held.left -= gap) < 0) { held = null; wait = PATIENCE; }
      if (mid > SLOW) slow += gap; else slow = crawl = 0;
      easy = pace < EASY ? easy + gap : 0;
      if (slow > (held ? JUDGE / 2 : JUDGE)) { slow = 0; return held ? back() : down(); }
      return easy > wait && (glow === false || ratio < top) && up();
    }
  };
}
