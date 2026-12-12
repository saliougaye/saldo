import { reducedMotion } from './motion';

/**
 * Spec 0.8c §04. The pace demo of «Budgets». The slider sets the day of the period. The spending
 * does not change: the ticks move, each daily figure is the amount left divided by the days left,
 * and a budget is over the pace when its spent part is larger than the elapsed part of the period.
 * The sentences come from the app catalog, written into `data-texts` at build time.
 */
const demo = document.querySelector<HTMLElement>('[data-pace]');
const range = demo?.querySelector<HTMLInputElement>('input[type="range"]');

if (demo && range) {
  const length = Number(demo.dataset.length);
  const today = Number(demo.dataset.today);
  const left = Number(demo.dataset.left);
  const texts = JSON.parse(demo.dataset.texts ?? '{}') as {
    dayOf: string[];
    daysLeft: string[];
    overPace: string[];
    perDay: string;
  };
  const money = new Intl.NumberFormat(demo.dataset.locale ?? 'en', {
    style: 'currency',
    currency: demo.dataset.currency ?? 'EUR',
  });
  // Display only: cents are integers in the data, and the figure is rounded by the formatter.
  const perDay = (cents: number, days: number) =>
    texts.perDay.replace('{{amount}}', money.format(Math.max(0, cents) / 100 / days));
  const rows = Array.from(demo.querySelectorAll<HTMLElement>('[data-pace-row]'));
  const tracks = Array.from(demo.querySelectorAll<HTMLElement>('.track'));
  const out = (name: string) => demo.querySelector<HTMLElement>(`[data-pace-out="${name}"]`);
  const write = (name: string, text: string | undefined) => {
    const element = out(name);
    if (element && text !== undefined) element.textContent = text;
  };

  const set = (day: number) => {
    const ratio = day / length;
    const daysLeft = length - day;
    let over = 0;
    for (const track of tracks) track.style.setProperty('--t', ratio.toFixed(4));
    for (const row of rows) {
      const ahead = Number(row.dataset.ratio) > ratio;
      if (ahead) over += 1;
      row.classList.toggle('ahead', ahead);
      row.querySelector('.fill')?.classList.toggle('over', ahead);
      const note = row.querySelector<HTMLElement>('[data-pace-note]');
      if (note) note.textContent = perDay(Number(row.dataset.left), daysLeft);
    }
    write('dayOf', texts.dayOf[day]);
    write('daysLeft', texts.daysLeft[daysLeft]);
    write('overPace', texts.overPace[over]);
    write('perDay', perDay(left, daysLeft));
    out('overPace')?.classList.toggle('attn', over > 0);
    range.setAttribute('aria-valuetext', texts.dayOf[day] ?? String(day));
    range.style.setProperty('--v', ((day - 1) / (length - 2)).toFixed(4));
  };

  let touched = false;
  range.addEventListener('input', () => {
    touched = true;
    set(Number(range.value));
  });
  set(today);

  // The entrance, once: the period runs from its first day to today when the demo comes into view.
  // A touch of the slider stops it.
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const RUN_MS = 900;
    let started = 0;
    const frame = (now: number) => {
      if (touched) return;
      const progress = Math.min(1, Math.max(0, (now - started) / RUN_MS));
      const day = Math.max(1, Math.round(1 + (today - 1) * (1 - (1 - progress) ** 3)));
      range.value = String(day);
      set(day);
      if (progress < 1) requestAnimationFrame(frame);
    };
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        range.value = '1';
        set(1);
        started = performance.now() + 250;
        requestAnimationFrame(frame);
      },
      { threshold: 0.5 },
    );
    seen.observe(demo);
  }
}
