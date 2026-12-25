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
const p = (n) => `notebook/pages/${n}.webp`;
export const PAGES = {
  1: { image: p('01') },                               // seen again
  2: { image: p('02') }, 3: { image: p('03') },        // window seat
  4: { image: p('04') }, 5: { image: p('05') },        // cherry blossoms, kobe
  6: { image: p('06') }, 7: { image: p('07') },        // same route
  8: { image: p('08') }, 9: { image: p('09') },        // eyes
  10: { image: p('10') },                              // bangkok, and a receipt for the films
  11: { image: p('11'), sheer: p('11-sheer') },        // tracing paper, over the next page
  12: { image: p('12'), sheer: p('12-sheer') },
  13: { image: p('13') },                              // ha giang
};
