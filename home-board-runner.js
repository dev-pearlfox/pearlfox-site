/* Runs a home-page product board only while its product is the picked one AND the board is on screen.
   #products[data-product] is set by home-product-picker.js. Used by home-linkx-board.js (product 3) and home-eventx-board.js (product 2).
   Leaving halts the loop but keeps the picture as it is until the slide-out is over, so a board never blanks itself
   while it is still sliding away; the next visit starts again from the empty state.
   board = { frame, product, start(), halt(), reset(), startDelay }   (startDelay: ms to wait after picking, default 500)
     start: begin the loop         halt: cancel any step still waiting         reset: back to the empty start state */
window.pfBoardRunner = ({ frame, product, start, halt, reset, startDelay = 500 }) => {
  const section = document.getElementById('products');
  const SLIDE_OUT_MS = 900;                // a little longer than the picker's slide (.8s)
  let startTimer, settleTimer, onScreen = false;

  const sync = () => {
    halt();
    clearTimeout(startTimer);
    clearTimeout(settleTimer);
    if (onScreen && (!section || section.dataset.product === String(product))) {
      reset();
      startTimer = setTimeout(start, startDelay)    // let the slide-in land before the board starts building;
    } else {
      settleTimer = setTimeout(reset, SLIDE_OUT_MS);
    }
  };

  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { threshold: 0.3 }).observe(frame);
  if (section) new MutationObserver(sync).observe(section, { attributes: true, attributeFilter: ['data-product'] });
};
