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
const p = (n) => `notebook/pages/v5-${String(n).padStart(2, '0')}.webp`;
export const PAGES = {
  2: { image: p(2) }, 3: { image: p(3) },           // one percent
  4: { image: p(4) }, 5: { image: p(5) },           // counting down
};
