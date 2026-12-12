import { reducedMotion } from './motion';

/**
 * Spec 0.8c §03. The notes of the hero follow the scroll. `--q` goes from 0 to 1 while a note rises
 * through the lowest third of the window: the note comes in, its line grows, and the dot stops on
 * the edge of the phone. `hit` starts the pulse of the dot. With reduced motion the notes stay at 1.
 */
const notes = Array.from(document.querySelectorAll<HTMLElement>('[data-note]'));

if (notes.length > 0 && !reducedMotion) {
  let queued = false;

  const update = () => {
    queued = false;
    const from = innerHeight * 0.96;
    const span = innerHeight * 0.34;
    for (const note of notes) {
      const linear = Math.min(1, Math.max(0, (from - note.getBoundingClientRect().top) / span));
      const eased = 1 - (1 - linear) ** 3;
      note.style.setProperty('--q', eased.toFixed(3));
      note.classList.toggle('hit', linear === 1);
    }
  };
  const ask = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  update();
}
