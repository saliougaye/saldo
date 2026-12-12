/** Spec 0.8c §08: a part of a section rises once, when it comes into view. `--i` staggers it. */
const parts = Array.from(document.querySelectorAll<HTMLElement>('[data-rv]'));

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  for (const part of parts) observer.observe(part);
} else {
  for (const part of parts) part.classList.add('in');
}
