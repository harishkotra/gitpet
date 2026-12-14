// Bottom-sheet controller with tabs.
export function createSheet({ sheetEl, bodyEl, tabsEl, closeEl, render }) {
  let active = 'events';
  let open = false;

  const setActive = (tab) => {
    active = tab;
    for (const button of tabsEl.querySelectorAll('[data-tab]')) {
      button.classList.toggle('active', button.dataset.tab === tab);
      button.setAttribute('aria-selected', String(button.dataset.tab === tab));
    }
  };

  const paint = () => {
    bodyEl.replaceChildren(render(active));
  };

  const show = (tab = active) => {
    open = true;
    sheetEl.hidden = false;
    setActive(tab);
    paint();
  };

  const close = () => {
    open = false;
    sheetEl.hidden = true;
  };

  tabsEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-tab]');
    if (!button) return;
    open = true;
    sheetEl.hidden = false;
    setActive(button.dataset.tab);
    paint();
  });

  closeEl.addEventListener('click', close);

  return {
    show,
    close,
    refresh: () => {
      if (open) paint();
    },
    get active() {
      return active;
    },
    get open() {
      return open;
    },
  };
}
