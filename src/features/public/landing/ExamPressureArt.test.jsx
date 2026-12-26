// The "Managing exam pressure" animation on the landing page (14 December 2026). The real player
// needs WebAssembly and a canvas (e2e/mobile/short-reads-animation.spec.js runs it); here a stand-in
// player shows what the page does around it: the still drawing first, the swap on the first frame,
// reduced motion, and the still drawing for good when anything fails.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const fake = vi.hoisted(() => ({ props: null, player: null, broken: false, wasm: [] }));
vi.mock('@lottiefiles/dotlottie-react', async () => {
  const { createElement, useEffect } = await import('react');
  return {
    setWasmUrl: (url) => fake.wasm.push(url),
    DotLottieReact(props) {
      if (fake.broken) throw new Error('This browser has no WebAssembly');
      fake.props = props;
      useEffect(() => props.dotLottieRefCallback?.(fake.player), [props]);
      return createElement('canvas', { 'data-player': props.src, className: props.className });
    },
  };
});

const { ExamPressureArt } = await import('./ExamPressureArt.jsx');
const { ShortReads } = await import('./sections.jsx');
const { RESOURCE_LIBRARY } = await import('../../../content/resource-library.js');

/** A stand-in for the player: it only keeps listeners, and the test fires its events. */
function fakePlayer() {
  const listeners = new Map();
  return {
    addEventListener: (type, fn) => listeners.set(type, [...(listeners.get(type) ?? []), fn]),
    removeEventListener: () => {},
    listens: (type) => (listeners.get(type) ?? []).length > 0,
    emit: (type) => act(() => (listeners.get(type) ?? []).forEach((fn) => fn({ type }))),
  };
}

const STILL = <svg data-testid="still" />;
const canvas = (root = document) => root.querySelector('canvas[data-player]');

/** jsdom has no matchMedia: answers prefers-reduced-motion with `reduce`. */
function prefersReducedMotion(reduce) {
  window.matchMedia = (query) => ({
    matches: reduce && query.includes('prefers-reduced-motion: reduce'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

beforeEach(() => {
  fake.player = fakePlayer();
  fake.props = null;
  fake.broken = false;
  prefersReducedMotion(false);
});
afterEach(() => {
  delete window.matchMedia;
});

describe('ExamPressureArt', () => {
  it('shows the still drawing until the first frame is drawn, then only the animation', () => {
    render(<ExamPressureArt still={STILL} />);
    expect(screen.getByTestId('still')).toBeInTheDocument();
    expect(canvas()).toHaveClass('opacity-0');

    fake.player.emit('load');
    expect(screen.queryByTestId('still')).not.toBeInTheDocument();
    expect(canvas()).toHaveClass('absolute', 'inset-0');
    expect(canvas()).not.toHaveClass('opacity-0');
  });

  it('plays our own copy of the animation in a loop, and stops drawing it off-screen', () => {
    render(<ExamPressureArt still={STILL} />);
    expect(fake.props.src).toBe('/animations/landing-hero.lottie');
    expect(fake.props.autoplay).toBe(true);
    expect(fake.props.loop).toBe(true);
    expect(fake.props.renderConfig.freezeOnOffscreen).toBe(true);
    expect(fake.props.renderConfig.devicePixelRatio).toBeLessThanOrEqual(2);
  });

  it('points the player at the WebAssembly file this site serves', () => {
    expect(fake.wasm).toHaveLength(1);
    expect(fake.wasm[0]).toMatch(/dotlottie-player\.wasm$/);
    expect(fake.wasm[0]).not.toMatch(/^(https?:)?\/\//);
  });

  it('with reduced motion, shows one still frame and does not play', () => {
    prefersReducedMotion(true);
    render(<ExamPressureArt still={STILL} />);
    expect(fake.props.autoplay).toBe(false);
    expect(fake.props.loop).toBe(false);
  });

  it('keeps the still drawing, with no error, when the animation cannot load', () => {
    render(<ExamPressureArt still={STILL} />);
    fake.player.emit('loadError');
    expect(screen.getByTestId('still')).toBeInTheDocument();
    expect(canvas()).toBeNull();
  });

  it('keeps the still drawing when the player cannot start at all', () => {
    fake.broken = true;
    // React reports the error it caught to the console; the page itself shows no error.
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ExamPressureArt still={STILL} />);
    quiet.mockRestore();
    expect(screen.getByTestId('still')).toBeInTheDocument();
    expect(canvas()).toBeNull();
  });
});

describe('Short reads: the exam guide card', () => {
  const EXAM = {
    id: 'r1',
    title: 'Managing exam pressure',
    url: 'https://www.youngminds.org.uk/young-person/coping-with-life/exam-stress/',
    attributes: { school_work: 5, home_family: 1, future: 1, managing: 2 },
  };
  const SLEEP = {
    id: 'r2',
    title: 'Sleep problems',
    url: 'https://www.youngminds.org.uk/young-person/my-feelings/sleep-problems/',
    attributes: { school_work: 1, home_family: 1, future: 1, managing: 5 },
  };
  const renderReads = (resources) =>
    render(
      <MemoryRouter>
        <ShortReads status="ready" resources={resources} reload={() => {}} />
      </MemoryRouter>,
    );

  beforeEach(() => {
    // jsdom has no requestIdleCallback: an idle browser, at once.
    window.requestIdleCallback = (cb) => setTimeout(cb, 0);
  });
  afterEach(() => {
    delete window.requestIdleCallback;
  });

  it('on the large card: the still drawing first, then the animation, hidden and tap-through', async () => {
    renderReads([EXAM]);
    const card = screen.getByRole('link', { name: /Managing exam pressure/ });
    const art = within(card).getByTestId('exam-art');
    expect(art).toHaveAttribute('aria-hidden', 'true');
    expect(art).toHaveClass('pointer-events-none');
    // Before the page is idle: the books drawing, no player.
    expect(art.querySelector('svg')).not.toBeNull();
    expect(canvas(art)).toBeNull();

    await waitFor(() => expect(canvas(art)).not.toBeNull());
    expect(art.querySelector('svg')).not.toBeNull(); // still there until the first frame
    // The canvas can be on the page a moment before the player's listeners are attached (an
    // effect that runs after the render; on a busy machine, later). Fire 'load' only once the
    // page listens for it, as the real player can fire it only after it has started.
    await waitFor(() => expect(fake.player.listens('load')).toBe(true));
    fake.player.emit('load');
    expect(art.querySelector('svg')).toBeNull();
    expect(canvas(art)).not.toHaveClass('opacity-0');
  });

  it('on a small card, the drawing stays still', () => {
    renderReads([SLEEP, EXAM]);
    const card = screen.getByRole('link', { name: /Managing exam pressure/ });
    expect(within(card).queryByTestId('exam-art')).toBeNull();
    expect(card.querySelector('svg')).not.toBeNull();
  });

  // 26 December 2026: the library's exam guide links to UNICEF, whose address does not end in
  // "exam-stress". It is known by its title, so it still leads and gets the animation.
  const libraryGuide = (key, id) => {
    const g = RESOURCE_LIBRARY.find((x) => x.key === key);
    return {
      id,
      title: g.title,
      url: g.url,
      attributes: { school_work: 1, home_family: 1, future: 1, managing: 1 },
    };
  };

  it('puts the library exam guide on the large card with the animation, wherever it is listed', async () => {
    const exam = libraryGuide('exam-stress', 'l2');
    expect(exam.url).not.toMatch(/exam-stress/);
    renderReads([libraryGuide('study-planning', 'l1'), libraryGuide('breathing', 'l3'), exam]);
    const links = screen.getAllByRole('link', { name: /Read/ });
    expect(links[0]).toHaveAccessibleName(/Exam stress: staying steady before tests/);
    const art = within(links[0]).getByTestId('exam-art');
    await waitFor(() => expect(canvas(art)).not.toBeNull());
  });

  it('gives other library guides the plain drawing', () => {
    renderReads([libraryGuide('study-planning', 'l1')]);
    const card = screen.getByRole('link', { name: /Plan your study week/ });
    expect(within(card).queryByTestId('exam-art')).toBeNull();
    expect(card.querySelector('svg')).not.toBeNull();
  });
});
