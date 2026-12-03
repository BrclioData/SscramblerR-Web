(() => {
  const lamp = document.querySelector('[data-lamp]');
  const applyLamp = (on) => {
    document.documentElement.dataset.readingLamp = on ? 'on' : 'off';
    lamp.setAttribute('aria-pressed', String(on));
    const label = on ? '关闭阅读灯' : '打开阅读灯';
    lamp.setAttribute('aria-label', label);
    lamp.title = label;
  };
  if (lamp) {
    let initial = false;
    try {
      initial = localStorage.getItem('isle-library-lamp') === 'on';
    } catch {}
    applyLamp(initial);
    lamp.addEventListener('click', () => {
      const on = lamp.getAttribute('aria-pressed') !== 'true';
      applyLamp(on);
      try {
        localStorage.setItem('isle-library-lamp', on ? 'on' : 'off');
      } catch {}
    });
  }

  const input = document.querySelector('.search input');
  if (input) {
    const filters = [...document.querySelectorAll('[data-filter]')];
    const entries = [...document.querySelectorAll('[data-entry]')];
    const total = document.querySelector('[data-total]');
    const empty = document.querySelector('[data-empty]');
    let category = '*';
    function filter() {
      const query = input.value.trim().toLocaleLowerCase('zh-CN');
      let count = 0;
      for (const entry of entries) {
        const shelf = entry.dataset.category;
        const matches =
          category === '*' || shelf === category || (category && shelf.startsWith(category + '/'));
        entry.hidden = !matches || !entry.dataset.search.toLocaleLowerCase('zh-CN').includes(query);
        if (!entry.hidden) count++;
      }
      for (const button of filters)
        button.setAttribute('aria-pressed', String(button.dataset.filter === category));
      total.textContent = String(count);
      empty.hidden = count > 0;
    }
    function readLocation() {
      const params = new URL(location.href).searchParams;
      const requested = params.get('category');
      category = filters.some((button) => button.dataset.filter === requested) ? requested : '*';
      input.value = params.get('q') || '';
      filter();
    }
    function saveLocation(method) {
      const url = new URL(location.href);
      if (category === '*') url.searchParams.delete('category');
      else url.searchParams.set('category', category);
      if (input.value.trim()) url.searchParams.set('q', input.value);
      else url.searchParams.delete('q');
      history[method](null, '', url);
      filter();
    }
    for (const button of filters)
      button.addEventListener('click', () => {
        if (category === button.dataset.filter) return;
        category = button.dataset.filter;
        saveLocation('pushState');
      });
    input.addEventListener('input', () => saveLocation('replaceState'));
    window.addEventListener('popstate', readLocation);
    readLocation();
  }

  const dialog = document.querySelector('[data-lightbox]');
  if (!dialog) return;
  const gallery = [];
  let active = 0;
  let opener = null;
  const full = dialog.querySelector('[data-full]');
  const caption = dialog.querySelector('[data-caption]');
  const close = dialog.querySelector('[data-close]');
  const prev = dialog.querySelector('[data-prev]');
  const next = dialog.querySelector('[data-next]');
  for (const image of document.querySelectorAll('.prose img')) {
    const anchor = image.closest('a');
    if (anchor && !/\.(?:avif|jpe?g|png|webp|gif|svg|bmp)(?:$|[?#])/i.test(anchor.href)) continue;
    let trigger = anchor;
    if (!trigger) {
      trigger = document.createElement('button');
      trigger.type = 'button';
      image.replaceWith(trigger);
      trigger.append(image);
    }
    trigger.classList.add('zoom-image');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-label', '放大图片' + (image.alt ? '，' + image.alt : ''));
    const index = gallery.length;
    gallery.push({ trigger, image, source: anchor?.href || image.src });
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      opener = trigger;
      show(index);
      dialog.showModal();
      close.focus();
    });
  }
  function show(index) {
    active = (index + gallery.length) % gallery.length;
    const item = gallery[active];
    full.src = item.source;
    full.alt = item.image.alt;
    caption.textContent =
      (gallery.length > 1 ? active + 1 + ' / ' + gallery.length + '　' : '') + item.image.alt;
  }
  prev.hidden = next.hidden = gallery.length < 2;
  prev.addEventListener('click', () => show(active - 1));
  next.addEventListener('click', () => show(active + 1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.classList.contains('lightbox-inner')) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (gallery.length < 2) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(active + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  dialog.addEventListener('close', () => opener?.focus());
})();
