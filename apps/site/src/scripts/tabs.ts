/**
 * Spec 0.8c §05. A tab group is `[data-tabs]`: buttons with `data-tab`, and panes with `data-pane`
 * (a group can have no panes). One button is on. With `data-auto` the group plays by itself: the
 * bar of the tab that is on is a CSS animation, and the end of the animation shows the next tab.
 * So each pause is a paused animation, and the stylesheet owns them: the group is out of view
 * (`idle`), the pointer is on the list, the keyboard focus is in the group, or the visitor picked a
 * tab (`picked`). With reduced motion the bar is not drawn, so nothing plays.
 */
for (const group of document.querySelectorAll<HTMLElement>('[data-tabs]')) {
  const own = <T extends HTMLElement>(selector: string) =>
    Array.from(group.querySelectorAll<T>(selector)).filter(
      (item) => item.closest('[data-tabs]') === group,
    );
  const tabs = own<HTMLButtonElement>('[data-tab]');
  const panes = own('[data-pane]');

  const select = (key: string | undefined) => {
    for (const tab of tabs) {
      const on = tab.dataset.tab === key;
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-pressed', String(on));
    }
    for (const pane of panes) pane.classList.toggle('on', pane.dataset.pane === key);
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      select(tab.dataset.tab);
      // The visitor chose a screen: it stays until the group leaves the window.
      group.classList.add('picked');
    });
    tab.addEventListener('keydown', (event) => {
      const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (by === 0) return;
      event.preventDefault();
      tabs[(index + by + tabs.length) % tabs.length]?.focus();
    });
  });

  if (group.dataset.auto === undefined) continue;
  group.addEventListener('animationend', (event) => {
    if (event.animationName !== 'tab-time') return;
    const index = tabs.findIndex((tab) => tab.classList.contains('on'));
    select(tabs[(index + 1) % tabs.length]?.dataset.tab);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          group.classList.toggle('idle', !entry.isIntersecting);
          if (!entry.isIntersecting) group.classList.remove('picked');
        }
      },
      { threshold: 0.4 },
    ).observe(group);
  } else {
    group.classList.remove('idle');
  }
}
