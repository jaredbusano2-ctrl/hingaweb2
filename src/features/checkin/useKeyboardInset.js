import { useEffect, useState } from 'react';

/**
 * Mobile pass (2026-12-13) · keeps the check-in bar above the phone's on-screen keyboard.
 *
 * iPhones, and Chrome on Android since version 108, open the keyboard OVER the page: the page keeps
 * its height and only the visual viewport (the part above the keyboard) gets shorter, so a bar
 * stuck to the bottom of the page would sit behind the keyboard. While `active`, this returns how
 * far the keyboard reaches up into the page, in px (0 when no keyboard is open, and 0 on browsers
 * that make the page shorter instead: their bar already sits on top of the keyboard).
 *
 * The page height is read from an invisible fixed element (top 0, bottom 0), as in MDN's Visual
 * Viewport example, because window.innerHeight means different things on different phones.
 *
 * When the keyboard opens or changes height (not while the student scrolls), `fieldRef`'s element,
 * if it has focus, is scrolled so it sits between the top of the screen and the bar: the browser
 * itself only keeps it above the keyboard, where the bar would cover it.
 *
 * @param {boolean} active  true while the note has focus
 * @param {{ current: HTMLElement | null }} barRef  the bar that sticks to the bottom
 * @param {{ current: HTMLElement | null }} fieldRef  the field to keep in view
 * @returns {number}
 */
export function useKeyboardInset(active, barRef, fieldRef) {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return undefined;
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText =
      'position:fixed;top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    let frame = 0;
    let resized = true; // the keyboard is opening: the first reading counts as a resize
    const measure = () => {
      frame = 0;
      const pageHeight = probe.getBoundingClientRect().height;
      const gap = pageHeight - vv.height - vv.offsetTop;
      // Pinch zoom also makes the visual viewport smaller: the bar stays where it is then.
      const next = vv.scale > 1.01 || gap < 1 ? 0 : Math.round(gap);
      setInset(next);
      if (resized) {
        resized = false;
        keepInView(barRef.current, fieldRef.current, pageHeight - next, vv.offsetTop);
      }
    };
    const onResize = () => {
      resized = true;
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', onScroll);
      probe.remove();
    };
  }, [active, barRef, fieldRef]);
  return active ? inset : 0;
}

/**
 * Scrolls the page so `field` ends 8 px above the bar, without pushing its top off the screen.
 * barBottom: where the bottom of the bar will be (page height minus the keyboard), in the same
 * coordinates as getBoundingClientRect. Does nothing unless the field has focus and the bar is
 * sticking (below md; from md up the bar is a normal row in the page).
 */
function keepInView(bar, field, barBottom, visibleTop) {
  if (!bar || !field || document.activeElement !== field) return;
  if (getComputedStyle(bar).position !== 'sticky') return;
  const barTop = barBottom - bar.offsetHeight;
  const box = field.getBoundingClientRect();
  const delta = Math.min(box.bottom + 8 - barTop, box.top - (visibleTop + 8));
  if (delta > 0) window.scrollBy(0, delta);
}
