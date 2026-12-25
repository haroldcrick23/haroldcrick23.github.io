/* What is on each page. The notebook has 200 pages; any page not listed here is plain white paper.

   Page 1 is the first page on the right after the cover opens, page 2 is its back, and so on.
   Even pages are on the left, odd pages on the right, so 2 and 3 face each other.

   To add a page, put a picture in notebook/pages/ (tall, 1536 x 2062 fills it exactly), a smaller copy
   with the same name in notebook/pages/small/ (960 x 1289, for phones), and add a line here:

     14: { image: 'notebook/pages/14.webp' },
     15: { text: 'Some words.\nA second line.' },                 // written by hand
     16: { text: 'Words on blue lines.', ruled: true },

   sheer: a see-through picture, for a sheet of tracing paper. That sheet shows it while it is turning;
   `image` is how the page looks lying flat, with the next page showing through.
   film: a sheet of see-through red plastic.   cut: a page with a hole in it (the hole is see-through in `sheer`). */
const p = (n) => `notebook/pages/v6-${n}.webp`;
export const PAGES = {
  // one percent
  2: { image: p('one-l') }, 3: { image: p('one-r') },
  // 4.1 s
  4: { image: p('01-l') }, 5: { image: p('01-r') },
  // every evening this year
  6: { image: p('04-l') }, 7: { image: p('04-r') },
  // two people
  8: { image: p('02-l') }, 9: { image: p('02-r') },
  // counting down
  10: { image: p('count-l') }, 11: { image: p('count-r') },
  // warm
  12: { image: p('05-l') }, 13: { image: p('05-r') },
  // commas
  14: { image: p('03-l') }, 15: { image: p('03-r') },
  // everyone in red
  16: { image: p('06a-l') }, 17: { image: p('06a-r'), film: true }, 18: { image: p('06b-l'), film: true }, 19: { image: p('06b-r') },
  // brb
  20: { image: p('07-l') }, 21: { image: p('07-r') },
  // a day
  22: { image: p('10-l') }, 23: { image: p('10-r') },
  // 1 saved message
  24: { image: p('09-l') }, 25: { image: p('09-r') },
  // low tide
  26: { image: p('11-l') }, 27: { image: p('11-r') },
  // best before
  28: { image: p('08-l') }, 29: { image: p('08-r') },
};
