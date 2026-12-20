// 1.67.0 redesign: which of the two navigation treatments to render. Runs before paint (not deferred), like
// colour-vision.js and appearance.js, so the bar is laid out from the first frame with no flash.
//   ?nav=a  Stepline  (default): a two-tier top bar with a horizontal numbered stepper.
//   ?nav=b  Segment           : one compact command row with a segmented step control.
// The choice is kept on this computer so it sticks between visits; a ?nav= in the address always wins and is saved.
(function () {
  'use strict';
  var KEY = 'save-garage-nav';
  var pick = 'a';
  try {
    var q = new URLSearchParams(location.search).get('nav');
    if (q === 'a' || q === 'b') { pick = q; try { localStorage.setItem(KEY, q); } catch (e) {} }
    else { var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {} if (saved === 'a' || saved === 'b') pick = saved; }
  } catch (e) { pick = 'a'; }
  document.documentElement.setAttribute('data-nav', pick);
})();
