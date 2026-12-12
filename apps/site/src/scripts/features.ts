/**
 * Spec 0.8c §04. On a wide page the fragments of the features share one place that stays in view.
 * The feature nearest the middle of the window is on, and its fragment shows. On a narrow page the
 * stylesheet puts each fragment under its feature, and the classes do nothing.
 */
const root = document.querySelector<HTMLElement>('[data-features]');

if (root) {
  const steps = Array.from(root.querySelectorAll<HTMLElement>('[data-step]'));
  const pins = Array.from(root.querySelectorAll<HTMLElement>('[data-pin]'));
  let current = '';
  let queued = false;

  const update = () => {
    queued = false;
    const middle = innerHeight / 2;
    let best: HTMLElement | undefined;
    let distance = Number.POSITIVE_INFINITY;
    for (const step of steps) {
      const box = step.getBoundingClientRect();
      const away = Math.abs(box.top + box.height / 2 - middle);
      if (away < distance) {
        distance = away;
        best = step;
      }
    }
    const key = best?.dataset.step ?? '';
    if (key === current) return;
    current = key;
    for (const step of steps) step.classList.toggle('on', step.dataset.step === key);
    for (const pin of pins) pin.classList.toggle('on', pin.dataset.pin === key);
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
