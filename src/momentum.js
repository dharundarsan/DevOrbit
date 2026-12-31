import { frames, launchDuration, layers } from '../shared/momentum.js';

// The static MUI layout is also the reduced-motion and no-WAAPI fallback.
export function animateMomentum(root, finished) {
  const mark = root.querySelector('svg');
  const word = root.querySelector('[data-wordmark]');
  const stacked = getComputedStyle(root).flexDirection === 'column';
  const bounds = mark.getBoundingClientRect();
  const dx = innerWidth / 2 - (bounds.left + bounds.width / 2);
  const dy = innerHeight / 2 - (bounds.top + bounds.height / 2);
  const animations = [];
  function animate(element, style) {
    animations.push(element.animate(frames.map(f => ({ offset: f.offset, ...style(f) })),
      { duration: launchDuration, easing: 'linear' }));
  }
  layers.forEach(({ name }, index) => {
    animate(mark.children[index], f => {
      const { x, y, scale = 1, opacity = 1 } = f[name];
      return { opacity, transform: `translate(${x}px,${y}px) scale(${scale})` };
    });
  });
  animate(mark, ({ shift }) => ({
    transform: `translate(${dx * (1 - shift)}px,${dy * (1 - shift)}px)`,
  }));
  animate(word, ({ title, reveal, shift }) => ({
    opacity: title,
    transform: `translate(${dx * (1 - shift)}px,${(1 - title) * (stacked ? .32 : .12)}em)`,
    clipPath: stacked ? 'none' : `inset(-10% ${100 * (1 - reveal) - 3}% -10% -5%)`,
  }));
  const last = animations.at(-1);
  // Hidden tabs and suspended display clocks may never deliver a finish event.
  const timeout = window.setTimeout(finished, launchDuration + 100);
  last.onfinish = finished;
  return () => {
    window.clearTimeout(timeout);
    last.onfinish = null;
    animations.forEach(animation => animation.cancel());
  };
}
