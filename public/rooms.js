(() => {
  'use strict';

  const paths = {
    lamp: '<path d="M8 13.5a6 6 0 1 1 8 0c-1.2 1-1.7 2.3-1.7 3.5H9.7c0-1.2-.5-2.5-1.7-3.5Z"/><path d="M10 20h4m-3 2h2"/>',
    bookshelf: '<path d="M3 5h4v14H3zm6 2h4v12H9zm5-2 3.5-1 3.7 13.9-3.5 1zM2 21h20"/>',
    notebook:
      '<path d="M5 4h12a2 2 0 0 1 2 2v15H6a2 2 0 0 1-2-2V6a2 2 0 0 1 1-2Z"/><path d="M8 4v17m3-12h5m-5 4h4"/>',
    palette:
      '<path d="M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.6-3.2c-.9-1.2-.3-3.3 1.6-3.3H18c2 0 3-1.5 3-3.3C21 6.6 16.8 3 12 3Z"/><circle cx="7.2" cy="11.7" r=".8"/><circle cx="9.2" cy="7.8" r=".8"/><circle cx="14" cy="7.2" r=".8"/>',
    model: '<path d="m3 10 9-7 9 7M5 9v11h14V9m-9 11v-6h4v6"/>',
    record:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M6 12a6 6 0 0 1 6-6m6 6a6 6 0 0 1-6 6"/>',
    cup: '<path d="M3 10h13v5a6.5 6.5 0 0 1-13 0v-5Zm13 0h2a3 3 0 0 1 0 6h-2M7 3c-2 2 2 2 0 4m5-4c-2 2 2 2 0 4M2 22h17"/>',
    arrow: '<path d="m9 5 7 7-7 7"/>',
  };

  const rooms = {
    library: {
      title: '图书馆',
      description: '在书架上挑一篇文章，或在阅览桌前记下读到的句子。',
      alt: '暖色灯光下的海岛图书馆，书架与木质阅览桌分列两侧。',
      lamp: [83, 49],
      objects: [
        { name: '书架', icon: 'bookshelf', at: [13, 40], href: './library/' },
        { name: '阅览桌', icon: 'notebook', at: [75, 68], action: 'note' },
      ],
    },
    studio: {
      title: '设计工坊',
      description: '翻看制图台上的配色样本，再看看模型用了哪些材料。',
      alt: '岛上设计工坊的木质制图台、工具和建筑模型。',
      lamp: [15, 31],
      objects: [
        { name: '制图台', icon: 'palette', at: [22, 56], action: 'palette' },
        { name: '模型台', icon: 'model', at: [84, 57], action: 'model' },
      ],
    },
    cottage: {
      title: '生活小屋',
      description: '落座，放一张唱片。茶桌上有三种茶可以慢慢泡。',
      alt: '海边小屋中的唱片机、休闲座椅和窗前的茶桌。',
      lamp: [31, 40],
      objects: [
        { name: '唱片机', icon: 'record', at: [16, 45], action: 'record' },
        { name: '茶桌', icon: 'cup', at: [72, 65], action: 'tea' },
      ],
    },
  };

  const find = (selector) => document.querySelector(selector);
  const icon = (name) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[name] +
    '</svg>';
  const place = new URLSearchParams(location.search).get('place');
  const key = Object.hasOwn(rooms, place) ? place : 'library';
  const room = rooms[key];
  const scene = find('#scene');
  const photo = find('#room-image');
  const dialog = find('#object-dialog');
  const dialogBody = find('#dialog-body');
  const pins = [];
  const lightKey = 'isle:room:' + key + ':light';
  let modelScene;
  let light;
  let currentAction;
  let lightPin;

  function read(keyName) {
    try {
      return localStorage.getItem(keyName);
    } catch {
      return null;
    }
  }

  function write(keyName, value) {
    try {
      localStorage.setItem(keyName, value);
      return true;
    } catch {
      return false;
    }
  }

  function setLight(on) {
    light = on;
    document.body.dataset.lit = String(on);
    find('#light-control').setAttribute('aria-pressed', String(on));
    find('#light-label').textContent = on ? '灯光已开' : '灯光已关';
    lightPin.setAttribute('aria-pressed', String(on));
    lightPin.title = on ? '关灯' : '开灯';
    modelScene?.setLight(on);
  }

  function toggleLight() {
    setLight(!light);
    write(lightKey, light ? 'on' : 'off');
  }

  function addControl(item, pin) {
    const control = document.createElement(item.href ? 'a' : 'button');
    control.className = pin ? 'hotspot' : 'object-item';
    if (item.href) {
      control.href = item.href;
      control.setAttribute('aria-label', '书架，前往文章目录');
    } else {
      control.type = 'button';
      if (item.action === 'light') {
        lightPin = control;
        control.setAttribute('aria-label', '室内灯光');
        control.addEventListener('click', toggleLight);
      } else {
        control.setAttribute('aria-haspopup', 'dialog');
        control.addEventListener('click', () => openObject(item));
      }
    }
    const symbolClass = pin ? 'hotspot-symbol' : 'object-symbol';
    control.innerHTML =
      '<span class="' + symbolClass + '">' + icon(item.icon) + '</span><span>' + item.name + '</span>';
    if (!pin)
      control.insertAdjacentHTML('beforeend', '<span class="object-arrow">' + icon('arrow') + '</span>');
    find(pin ? '#hotspots' : '#object-list').append(control);
    if (pin) pins.push({ control, at: item.at, action: item.action || 'bookshelf' });
  }

  // Hotspots follow the source image when object-fit crops it on wide screens.
  function positionPins() {
    if (modelScene) return;
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    const scale = Math.max(width / (photo.naturalWidth || width), height / (photo.naturalHeight || height));
    const shownWidth = (photo.naturalWidth || width) * scale;
    const shownHeight = (photo.naturalHeight || height) * scale;
    for (const { control, at } of pins) {
      const x = (width - shownWidth) / 2 + (shownWidth * at[0]) / 100;
      const y = (height - shownHeight) / 2 + (shownHeight * at[1]) / 100;
      const horizontal = control.offsetWidth / 2 + 5;
      const vertical = control.offsetHeight / 2 + 5;
      control.style.left = Math.max(horizontal, Math.min(width - horizontal, x)) + 'px';
      control.style.top = Math.max(vertical, Math.min(height - vertical, y)) + 'px';
    }
  }

  const menu = find('#furniture-menu');
  const menuButton = find('#menu-toggle');
  function toggleMenu(show) {
    menu.hidden = !show;
    menuButton.setAttribute('aria-expanded', String(show));
  }
  menuButton.addEventListener('click', () => toggleMenu(menu.hidden));
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !event.target.closest('.furniture-dock')) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden && !dialog.open) {
      toggleMenu(false);
      menuButton.focus();
    }
  });

  function openObject(item) {
    currentAction = item.action;
    find('#dialog-title').textContent = item.name;
    find('#dialog-place').textContent = room.title;
    showObject[item.action]();
    dialog.showModal();
  }

  function showNote() {
    dialogBody.innerHTML =
      '<form class="dialog-form"><label for="reading-note">我的阅读手记</label><textarea id="reading-note" maxlength="16000" placeholder="写下书名、摘句，或一个还没有答案的问题……"></textarea><div class="dialog-footer"><button class="action" type="submit">保存手记</button><span class="feedback" role="status">保存在当前浏览器</span></div></form>';
    const field = find('#reading-note');
    field.value = read('isle:reading-note') || '';
    find('.dialog-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const saved = write('isle:reading-note', field.value);
      find('.feedback').textContent = saved ? '手记已保存' : '当前浏览器无法保存，请复制留存。';
    });
    field.addEventListener('input', () => {
      find('.feedback').textContent = '有尚未保存的修改';
    });
  }

  const palettes = [
    { name: '深海', colors: ['#172D3B', '#376472', '#9AB8AF', '#E3C791'] },
    { name: '灯塔', colors: ['#483E3C', '#A85E48', '#CF9B69', '#EFDEBB'] },
    { name: '雨林', colors: ['#243830', '#4B6756', '#899B78', '#DDCE9F'] },
  ];
  let paletteIndex = 0;
  const buttons = (names, active) =>
    names
      .map(
        (name, index) =>
          '<button type="button" class="option" data-choice="' +
          index +
          '" aria-pressed="' +
          (index === active) +
          '">' +
          name +
          '</button>',
      )
      .join('');
  function listenChoices(callback) {
    dialogBody
      .querySelectorAll('[data-choice]')
      .forEach((button) => button.addEventListener('click', () => callback(Number(button.dataset.choice))));
  }
  function updateChoice(index) {
    dialogBody
      .querySelectorAll('[data-choice]')
      .forEach((button) =>
        button.setAttribute('aria-pressed', String(Number(button.dataset.choice) === index)),
      );
  }

  function showPalette() {
    dialogBody.innerHTML =
      '<p class="dialog-copy">制图台上收着三组从小岛取样的颜色。点选色块可复制色值。</p><div class="tabset" role="group" aria-label="配色样本">' +
      buttons(
        palettes.map((palette) => palette.name),
        paletteIndex,
      ) +
      '</div><div class="palette-swatches"></div><p class="feedback palette-status" role="status"></p>';
    function paint(index) {
      paletteIndex = index;
      updateChoice(index);
      find('.palette-status').textContent = '';
      const strip = find('.palette-swatches');
      strip.replaceChildren();
      palettes[index].colors.forEach((hex) => {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'swatch';
        swatch.style.setProperty('--swatch', hex);
        swatch.setAttribute('aria-label', '复制色值 ' + hex);
        swatch.innerHTML = '<i aria-hidden="true"></i><code>' + hex + '</code>';
        swatch.addEventListener('click', async () => {
          let copied = false;
          try {
            await navigator.clipboard.writeText(hex);
            copied = true;
          } catch {
            const range = document.createRange();
            range.selectNodeContents(swatch.querySelector('code'));
            const selection = getSelection();
            if (selection) {
              selection.removeAllRanges();
              selection.addRange(range);
            }
            try {
              copied = document.execCommand('copy');
            } catch {
              /* Keep the selected text available. */
            }
          }
          const status = find('.palette-status');
          if (status)
            status.textContent = copied ? '已复制 ' + hex : '已选中 ' + hex + '，可使用系统复制功能。';
        });
        strip.append(swatch);
      });
    }
    listenChoices(paint);
    paint(paletteIndex);
  }

  const materials = [
    {
      name: '屋顶',
      text: '用深灰卡纸折出两片坡面，屋脊下留一条细缝。侧光照过来，折线就成了屋顶上最清楚的一笔。',
    },
    { name: '窗框', text: '窄窗框由细木条搭成。把四周的木条退进墙面一些，窗边便能留住一小圈柔软的阴影。' },
    { name: '基座', text: '软木底板留出了屋前的空地。粗糙的切边像一圈裸露的海岸，轻托着上面的建筑。' },
  ];
  function showModel() {
    dialogBody.innerHTML =
      '<div class="model-figure" role="img" aria-label="模型工作台局部"></div><div class="tabset" role="group" aria-label="查看模型构件">' +
      buttons(
        materials.map((part) => part.name),
        0,
      ) +
      '</div><p class="dialog-copy model-detail" aria-live="polite"></p>';
    function showPart(index) {
      updateChoice(index);
      find('.model-detail').textContent = materials[index].text;
    }
    listenChoices(showPart);
    showPart(0);
  }

  let recordContext;
  let recordInterval;
  function stopRecord() {
    clearInterval(recordInterval);
    modelScene?.setRecordPlaying(false);
    if (recordContext) recordContext.close().catch(() => {});
    recordContext = null;
  }
  async function startRecord() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw new Error('Audio unavailable');
    const context = new Context();
    recordContext = context;
    await context.resume();
    if (context !== recordContext) return;
    const notes = [62, 69, 74, 76, 74, 69, 67, 64, 62, 66, 69, 73, 71, 67, 64, 57];
    const roots = [50, 43, 47, 45];
    let beat = 0;
    function tone(note, duration, level) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(level, start + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    }
    function playBeat() {
      if (context.state !== 'running') return;
      tone(notes[beat % notes.length], 0.9, 0.12);
      if (beat % 4 === 0) tone(roots[Math.floor(beat / 4) % roots.length], 1.8, 0.08);
      beat++;
    }
    playBeat();
    modelScene?.setRecordPlaying(true);
    recordInterval = setInterval(playBeat, 515);
  }
  function showRecord() {
    dialogBody.innerHTML =
      '<div class="record-display"><div class="record-disc" aria-hidden="true"></div><div><h3>向晚的海</h3><p class="quiet">浮光岛 · 无词器乐小品</p></div></div><div class="dialog-footer"><button type="button" class="action" id="play-record"></button><span class="feedback" role="status"></span></div>';
    const play = find('#play-record');
    function update() {
      play.textContent = recordContext ? '停止播放' : '播放唱片';
      find('.record-disc').classList.toggle('playing', Boolean(recordContext));
    }
    update();
    play.addEventListener('click', async () => {
      if (recordContext) stopRecord();
      else {
        play.disabled = true;
        try {
          await startRecord();
        } catch {
          stopRecord();
          if (currentAction === 'record') find('.feedback').textContent = '当前设备未能播放音频。';
        }
        play.disabled = false;
      }
      if (currentAction === 'record') update();
    });
  }

  const teas = [
    { name: '绿茶', duration: 90 },
    { name: '乌龙', duration: 120 },
    { name: '红茶', duration: 180 },
  ];
  let teaIndex = 0;
  let teaDeadline = 0;
  let teaInterval;
  function showTea() {
    dialogBody.innerHTML =
      '<p class="dialog-copy">选一种茶，给杯中的茶叶留一点舒展的时间。</p><div class="tabset" role="group" aria-label="选择茶叶">' +
      buttons(
        teas.map((tea) => tea.name),
        teaIndex,
      ) +
      '</div><p class="tea-clock" role="timer"></p><div class="dialog-footer"><button type="button" class="action" id="start-tea"></button><span class="feedback" role="status"></span></div>';
    const start = find('#start-tea');
    function tick() {
      const left = teaDeadline
        ? Math.max(0, Math.ceil((teaDeadline - Date.now()) / 1000))
        : teas[teaIndex].duration;
      const running = teaDeadline && left > 0;
      find('.tea-clock').textContent =
        String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
      start.textContent = running ? '取消计时' : teaDeadline ? '再泡一杯' : '开始泡茶';
      const message = !teaDeadline ? '' : running ? '正在冲泡' : '茶已泡好，可以斟茶了。';
      const status = find('.feedback');
      if (status.textContent !== message) status.textContent = message;
      dialogBody.querySelectorAll('[data-choice]').forEach((button) => {
        button.disabled = Boolean(running);
      });
    }
    listenChoices((index) => {
      teaIndex = index;
      teaDeadline = 0;
      updateChoice(index);
      tick();
    });
    start.addEventListener('click', () => {
      teaDeadline = teaDeadline > Date.now() ? 0 : Date.now() + teas[teaIndex].duration * 1000;
      tick();
    });
    tick();
    teaInterval = setInterval(tick, 350);
  }

  const showObject = {
    note: showNote,
    palette: showPalette,
    model: showModel,
    record: showRecord,
    tea: showTea,
  };
  dialog.addEventListener('close', () => {
    clearInterval(teaInterval);
    currentAction = null;
  });
  find('#dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    const rect = dialog.getBoundingClientRect();
    if (
      event.target === dialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    )
      dialog.close();
  });
  window.addEventListener('pagehide', stopRecord);

  document.title = room.title + ' · 浮光岛';
  find('#room-title').textContent = room.title;
  find('#room-description').textContent = room.description;
  find('#light-icon').innerHTML = icon('lamp');
  find('#light-control').addEventListener('click', toggleLight);
  for (const object of room.objects) {
    addControl(object, true);
    addControl(object, false);
  }
  addControl({ name: '灯', icon: 'lamp', at: room.lamp, action: 'light' }, true);
  setLight(read(lightKey) !== 'off');
  photo.alt = room.alt;
  photo.addEventListener('load', positionPins);
  photo.src = './assets/room-' + key + '.webp';
  new ResizeObserver(positionPins).observe(scene);
  positionPins();
  const tools = find('#scene-tools');
  const byAction = new Map(pins.map((pin) => [pin.action, pin.control]));
  function project(name, x, y, visible) {
    const control = byAction.get(name);
    if (!control) return;
    control.hidden = !visible || x < 0.03 || x > 0.97 || y < 0.035 || y > 0.965;
    control.style.left = x * 100 + '%';
    control.style.top = y * 100 + '%';
  }
  function showIllustration() {
    modelScene = null;
    scene.querySelector('.room-canvas')?.remove();
    scene.classList.remove('is-3d');
    tools.hidden = true;
    find('#fallback-notice').hidden = false;
    pins.forEach((pin) => {
      pin.control.hidden = false;
    });
    positionPins();
  }
  import('./room-scene.js')
    .then(({ createRoomScene }) => {
      modelScene = createRoomScene({
        host: scene,
        place: key,
        lit: light,
        project,
        onLost: showIllustration,
        activate(action) {
          byAction.get(action)?.click();
        },
      });
      scene.classList.add('is-3d');
      tools.hidden = false;
      find('#reset-view').addEventListener('click', () => modelScene?.reset());
    })
    .catch(showIllustration);
})();
