/* What is on each page. The notebook has 200 pages; any page not listed here is plain white paper.

   Page 1 is the first page on the right after the cover opens, page 2 is its back, and so on.
   Even pages are on the left, odd pages on the right, so 2 and 3 face each other.

   To add a page, put a picture in notebook/pages/ (tall, 1536 x 2062 fills it exactly), a smaller copy
   with the same name in notebook/pages/small/ (960 x 1289, for phones), and add a line here:

     14: { image: 'notebook/pages/14.webp' },
     15: { text: 'Some words.\nA second line.' },                 // written by hand
     16: { text: 'Words on blue lines.', ruled: true },

   sheer: a see-through picture, for a sheet of tracing paper. That sheet shows it while it is turning;
   `image` is how the page looks lying flat, with the next page showing through. */
const p = (n) => `notebook/pages/v4-${String(n).padStart(2, '0')}.webp`;
export const PAGES = {
  1: { image: p(1) },                               // hi
  2: { image: p(2) }, 3: { image: p(3) },           // the ash
  4: { image: p(4) }, 5: { image: p(5) },           // snowman, candle
  6: { image: p(6) }, 7: { image: p(7) },           // one percent
  8: { image: p(8) }, 9: { image: p(9) },           // the bear on the wrapper, the bear in the wrapper
  10: { image: p(10) }, 11: { image: p(11) },       // counting down
  12: { image: p(12) }, 13: { image: p(13) },       // lamp
  14: { image: p(14) }, 15: { image: p(15) },       // best day ever
  16: { image: p(16) }, 17: { image: p(17) },       // nine
  18: { image: p(18) }, 19: { image: p(19) },       // a to z
  20: { image: p(20) }, 21: { image: p(21) },       // donut
  22: { image: p(22) }, 23: { image: p(23) },       // caution
  24: { image: p(24) }, 25: { image: p(25) },       // hi, later
};
