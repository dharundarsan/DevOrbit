// All distances in the mark use a 100 × 72 viewBox.
export const momentum = {
  light: { background: '#FCFAFF', ink: '#141219', mark: '#6735D8' },
  dark: { background: '#100E17', ink: '#FCFAFF', mark: '#CEB9FF' },
};
export const logoPath = 'M34 0H64A36 36 0 0 1 64 72H34V62H51L79 32L86 39V17H64L71 24L51 44H0V33H51V27H16V16H51V11H34ZM16 50H45L34 62H16Z';
export const layers = [
  { name: 'bowl', path: 'M34 0H64A36 36 0 0 1 64 72H34V62H51V11H34Z' },
  { name: 'top', path: 'M16 16H52V27H16Z' },
  { name: 'middle', path: 'M0 33H51V44H0Z' },
  { name: 'bottom', path: 'M16 50H51V62H16Z' },
  { name: 'arrow', path: 'M34 62H51L79 32L86 39V17H64L71 24L51 44V50H45Z' },
];
export const launchDuration = 1050;
const clamp = value => Math.min(1, Math.max(0, value));
const ease = t => 1 - (1 - clamp(t)) ** 3;
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));

// Sample once. The browser and native animation driver can both interpolate
// the same curves without running the app's render function every frame.
function sample(ms) {
  const bowl = ease((ms - 120) / 380);
  const cut = smooth((ms - 310) / 300);
  const line = (delay, x, y) => {
    const remaining = 1 - ease((ms - delay) / 340);
    return { x: x * remaining, y: y * remaining, opacity: smooth((ms - delay + 28) / 130) };
  };
  return {
    offset: ms / launchDuration,
    bowl: { x: 1 - bowl, y: 0, scale: bowl, opacity: smooth((ms - 120) / 225) },
    top: line(45, -31, -7), middle: line(0, -40, 0), bottom: line(90, -34, 7),
    arrow: { x: -56 * (1 - cut), y: 60 * (1 - cut) },
    shift: smooth((ms - 460) / 500),
    title: ease((ms - 565) / 445),
    reveal: ease((ms - 555) / 425),
  };
}
export const frames = Array.from({ length: 64 }, (_, i) => sample(i * launchDuration / 63));
