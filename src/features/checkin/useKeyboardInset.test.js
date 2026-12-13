// Mobile pass (2026-12-13): the check-in bar sits on top of the phone keyboard while the note has
// focus. jsdom has no visual viewport and no layout, so both are faked here.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useKeyboardInset } from './useKeyboardInset.js';

const PAGE = 600; // the page (layout viewport) height the fixed probe reports

class FakeViewport extends EventTarget {
  height = PAGE;
  offsetTop = 0;
  scale = 1;
}

let vv;
let bar;
let field;
let scrollBy;

function rect(top, bottom) {
  return { top, bottom, left: 0, right: 320, width: 320, height: bottom - top, x: 0, y: top };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (cb) => setTimeout(cb, 0));
  vi.stubGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
  vv = new FakeViewport();
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv });
  bar = document.createElement('div');
  bar.style.position = 'sticky';
  Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: 80 });
  field = document.createElement('textarea');
  document.body.append(bar, field);
  field.focus();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function box() {
    if (this.style.position === 'fixed') return rect(0, PAGE); // the probe
    if (this === field) return rect(300, 420);
    return rect(0, 0);
  });
  scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
});

afterEach(() => {
  bar.remove();
  field.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete window.visualViewport;
  vi.useRealTimers();
});

const frame = () => act(() => vi.advanceTimersByTime(1));
const probes = () => [...document.body.children].filter((el) => el.style.position === 'fixed');

function setup(active = true) {
  const barRef = { current: bar };
  const fieldRef = { current: field };
  return renderHook(({ on }) => useKeyboardInset(on, barRef, fieldRef), {
    initialProps: { on: active },
  });
}

describe('useKeyboardInset', () => {
  it('does nothing while the note does not have focus', () => {
    const { result } = setup(false);
    frame();
    expect(result.current).toBe(0);
    expect(probes()).toHaveLength(0);
  });

  it('is 0 while no keyboard is open', () => {
    const { result } = setup();
    frame();
    expect(result.current).toBe(0);
    expect(scrollBy).not.toHaveBeenCalled(); // the note (bottom 420) is above the bar (top 520)
  });

  it('lifts the bar by the keyboard height and scrolls the note above the bar', () => {
    const { result } = setup();
    frame();
    vv.height = 300; // the keyboard covers the bottom 300 px
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(result.current).toBe(300);
    // The bar will span 220 to 300. The note (300 to 420) moves up so it ends 8 px above it.
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(scrollBy).toHaveBeenCalledWith(0, 208);
  });

  it('never pushes the top of the note off the screen', () => {
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function box() {
      if (this.style.position === 'fixed') return rect(0, PAGE);
      if (this === field) return rect(100, 420);
      return rect(0, 0);
    });
    setup();
    frame();
    vv.height = 300;
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(scrollBy).toHaveBeenCalledWith(0, 92); // the top stops 8 px below the top of the screen
  });

  it('follows the visible area when it moves, without scrolling the page', () => {
    const { result } = setup();
    frame();
    vv.height = 300;
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    scrollBy.mockClear();
    vv.offsetTop = 100;
    act(() => vv.dispatchEvent(new Event('scroll')));
    frame();
    expect(result.current).toBe(200);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('leaves the bar alone while the page is zoomed in', () => {
    const { result } = setup();
    vv.height = 300;
    vv.scale = 2;
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(result.current).toBe(0);
  });

  it('does not scroll when the note has lost focus or the bar is a normal row (md up)', () => {
    field.blur();
    setup();
    vv.height = 300;
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(scrollBy).not.toHaveBeenCalled();

    field.focus();
    bar.style.position = 'static';
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('stops and removes its probe when the note loses focus', () => {
    const { result, rerender } = setup();
    vv.height = 300;
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(result.current).toBe(300);
    expect(probes()).toHaveLength(1);
    rerender({ on: false });
    expect(result.current).toBe(0);
    expect(probes()).toHaveLength(0);
    vv.height = 200;
    act(() => vv.dispatchEvent(new Event('resize')));
    frame();
    expect(result.current).toBe(0);
  });

  it('is 0 where there is no visual viewport', () => {
    delete window.visualViewport;
    const { result } = setup();
    frame();
    expect(result.current).toBe(0);
    expect(probes()).toHaveLength(0);
  });
});
