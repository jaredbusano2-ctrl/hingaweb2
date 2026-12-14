// Short reads (14 December 2026): the picture of the "Managing exam pressure" guide, animated. A
// student studies on a laptop, sitting on a pile of books (public/animations/landing-hero.lottie:
// "Girl studying on laptop" from LottieFiles, without its white background layer, so it sits on
// the card's tint).
// sections.jsx loads this module only once the page is idle, so neither the player nor the
// animation is part of the first load. Until the first frame is on the canvas, and whenever the
// animation cannot load (offline, no WebAssembly), the still drawing (`still`) shows, with no error.
// Everything comes from this site: the .lottie from public/animations and the player's WebAssembly
// from our own build (as in BreathAnimation.jsx), so the browser contacts no other site.
// Battery: the player draws nothing while the picture is off-screen (freezeOnOffscreen), at most
// the animation's own 60 frames a second, and at most 2 device pixels per CSS pixel.
import { Component, useCallback, useState } from 'react';
import { DotLottieReact, setWasmUrl } from '@lottiefiles/dotlottie-react';
// The .wasm is not in the package's exports map, so it is imported by path; Vite copies it into
// dist/assets once (BreathAnimation.jsx imports the same file).
import wasmUrl from '../../../../node_modules/@lottiefiles/dotlottie-web/dist/dotlottie-player.wasm?url';

setWasmUrl(wasmUrl);

const RENDER_CONFIG = {
  freezeOnOffscreen: true,
  devicePixelRatio: Math.min(globalThis.devicePixelRatio || 1, 2),
};

/** Keeps the still drawing if the player throws while it starts. */
class StillOnError extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * @param {{ still: import('react').ReactNode }} props  the still drawing: shown until the first
 *   frame is on the canvas, and for good if the animation cannot load
 */
export function ExamPressureArt({ still }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // Reduced motion: the first frame, still. The player draws it on load, on screen or off.
  const [reduce] = useState(
    () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  );
  // The first frame is on the canvas when 'load' fires, with or without autoplay (tested with
  // dotlottie-web 0.81), so the still drawing can go then.
  const onPlayer = useCallback((player) => {
    player?.addEventListener('load', () => setLoaded(true));
    player?.addEventListener('loadError', () => setFailed(true));
  }, []);

  if (failed) return still;
  return (
    <>
      {!loaded && still}
      <StillOnError>
        <DotLottieReact
          src="/animations/landing-hero.lottie"
          autoplay={!reduce}
          loop={!reduce}
          useFrameInterpolation={false}
          renderConfig={RENDER_CONFIG}
          dotLottieRefCallback={onPlayer}
          className={loaded ? 'absolute inset-0' : 'absolute inset-0 opacity-0'}
        />
      </StillOnError>
    </>
  );
}
