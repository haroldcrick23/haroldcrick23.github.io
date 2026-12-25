/* What is on each page. The book ends after the last page listed here, then closes itself.

   Page 0 is the inside of the front cover, page 1 faces it, page 2 is the back of page 1, and so on.
   Even pages are on the left, odd pages on the right, so 2 and 3 face each other.

   To add a page, put a picture in notebook/pages/ (tall, 1536 x 2062 fills it exactly), a smaller copy
   with the same name in notebook/pages/small/ (960 x 1289, for phones), and add a line here:

     14: { image: 'notebook/pages/14.webp' },
     15: { text: 'Some words.\nA second line.' },                 // written by hand
     16: { text: 'Words on blue lines.', ruled: true },

   sheer: a see-through picture, for a sheet of tracing paper. That sheet shows it while it is turning;
   `image` is how the page looks lying flat, with the next page showing through.
   film: a sheet of see-through red plastic.   cut: a page with a hole in it (the hole is see-through in `sheer`). */
const p = (n) => `notebook/pages/v8-${n}.webp`;
export const PAGES = {
  // he walks me
  0: { image: p('01-l') }, 1: { image: p('01-r') },
  // the phone
  2: { image: p('02-l') }, 3: { image: p('02-r') },
  // no running
  4: { image: p('03-l') }, 5: { image: p('03-r') },
  // for you
  6: { image: p('04-l') }, 7: { image: p('04-r') },
  // everybody going home
  8: { image: p('05-l') }, 9: { image: p('05-r') },
  // everybody is asleep
  10: { image: p('06-l') }, 11: { image: p('06-r') },
  // i am fine
  12: { image: p('07-l') }, 13: { image: p('07-r') },
  // it will pass
  14: { image: p('08-l') }, 15: { image: p('08-r') },
  // louder
  16: { image: p('09-l') }, 17: { image: p('09-r') },
  // good dog
  18: { image: p('10-l') }, 19: { image: p('10-r') },
};
