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
const p = (n) => `notebook/pages/v7-${n}.webp`;
export const PAGES = {
  // one percent
  0: { image: p('one-l') }, 1: { image: p('one-r') },
  // 4.1 s
  2: { image: p('01-l') }, 3: { image: p('01-r') },
  // every evening this year
  4: { image: p('04-l') }, 5: { image: p('04-r') },
  // how old the light is
  6: { image: p('12-l') }, 7: { image: p('12-r') },
  // turn the page
  8: { image: p('14a-l') }, 9: { image: p('14a-r'), sheer: p('14s1-s') }, 10: { image: p('14b-l'), sheer: p('14s2-s') }, 11: { image: p('14b-r') },
  // two weeks
  12: { image: p('16-l') }, 13: { image: p('16-r') },
  // counting down
  14: { image: p('count-l') }, 15: { image: p('count-r') },
  // warm
  16: { image: p('05-l') }, 17: { image: p('05-r') },
  // half, and half again
  18: { image: p('18-l') }, 19: { image: p('18-r') },
  // brb
  20: { image: p('07-l') }, 21: { image: p('07-r') },
  // 1990, 2009
  22: { image: p('13-l') }, 23: { image: p('13-r') },
  // two people
  24: { image: p('02-l') }, 25: { image: p('02-r') },
  // terms
  26: { image: p('23-l') }, 27: { image: p('23-r') },
  // a day
  28: { image: p('10-l') }, 29: { image: p('10-r') },
  // 140 bpm
  30: { image: p('20-l') }, 31: { image: p('20-r') },
  // typing
  32: { image: p('22-l') }, 33: { image: p('22-r') },
  // 1 saved message
  34: { image: p('09-l') }, 35: { image: p('09-r') },
  // a long exposure
  36: { image: p('21-l') }, 37: { image: p('21-r') },
  // a round hole
  38: { image: p('15a-l') }, 39: { image: p('15a-r'), sheer: p('15s1-s'), cut: true }, 40: { image: p('15b-l'), sheer: p('15s2-s'), cut: true }, 41: { image: p('15b-r') },
  // one, two, three
  42: { image: p('24-l') }, 43: { image: p('24-r') },
  // commas
  44: { image: p('03-l') }, 45: { image: p('03-r') },
  // everyone in red
  46: { image: p('06a-l') }, 47: { image: p('06a-r'), film: true }, 48: { image: p('06b-l'), film: true }, 49: { image: p('06b-r') },
  // contacts
  50: { image: p('27-l') }, 51: { image: p('27-r') },
  // low tide
  52: { image: p('11-l') }, 53: { image: p('11-r') },
  // a wave
  54: { image: p('25s-l') }, 55: { image: p('25s-r') },
  // 2:40 to 4:55
  56: { image: p('17-l') }, 57: { image: p('17-r') },
  // a day, again
  58: { image: p('19-l') }, 59: { image: p('19-r') },
  // after dinner
  60: { image: p('26-l') }, 61: { image: p('26-r') },
  // best before
  62: { image: p('08-l') }, 63: { image: p('08-r') },
  // to be
  64: { image: p('28-l') }, 65: { image: p('28-r') },
};
