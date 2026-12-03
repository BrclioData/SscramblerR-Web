(() => {
  const hero = document.querySelector('.hero');
  const enter = document.querySelector('#explore');
  const leave = document.querySelector('.exit-explore');
  const about = document.querySelector('#about');
  const soundButton = document.querySelector('.sound');
  function explore(active) {
    hero.classList.toggle('exploring', active);
    leave.hidden = !active;
    enter.tabIndex = active ? -1 : 0;
    hero.dispatchEvent(new CustomEvent('explore-mode', { detail: active }));
    (active ? leave : enter).focus({ preventScroll: true });
  }
  enter.addEventListener('click', () => explore(true));
  leave.addEventListener('click', () => explore(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && hero.classList.contains('exploring') && !about.open) explore(false);
  });
  document.querySelector('#about-button').addEventListener('click', () => about.showModal());
  about.querySelector('.dialog-close').addEventListener('click', () => about.close());
  about.addEventListener('click', (e) => {
    if (e.target === about) about.close();
  });

  let audio, volume;
  let wantsSound = false;
  function createShoreSound() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    audio = new Audio();
    const noise = audio.createBuffer(2, audio.sampleRate * 8, audio.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = noise.getChannelData(channel);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = 0.965 * last + 0.035 * (Math.random() * 2 - 1);
        data[i] = last * 2.9;
      }
    }
    const surf = audio.createBufferSource();
    surf.buffer = noise;
    surf.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    const tide = audio.createOscillator();
    tide.frequency.value = 0.095;
    const swell = audio.createGain();
    swell.gain.value = 520;
    tide.connect(swell);
    swell.connect(filter.frequency);
    const wave = audio.createGain();
    wave.gain.value = 0.54;
    const breath = audio.createGain();
    breath.gain.value = 0.4;
    tide.connect(breath);
    breath.connect(wave.gain);
    volume = audio.createGain();
    volume.gain.value = 0;
    surf.connect(filter);
    filter.connect(wave);
    wave.connect(volume);
    volume.connect(audio.destination);
    tide.start();
    surf.start();
    return true;
  }
  function soundState(active) {
    wantsSound = active;
    soundButton.setAttribute('aria-pressed', String(active));
    soundButton.setAttribute('aria-label', active ? '关闭海岛环境音' : '开启海岛环境音');
    soundButton.title = active ? '关闭海岛环境音' : '开启海岛环境音';
  }
  soundButton.addEventListener('click', async () => {
    try {
      if (!audio && !createShoreSound()) throw new Error('Audio unavailable');
      soundState(!wantsSound);
      if (wantsSound) await audio.resume();
      volume.gain.setTargetAtTime(wantsSound ? 0.38 : 0, audio.currentTime, 0.22);
      if (!wantsSound)
        window.setTimeout(() => {
          if (!wantsSound) audio.suspend();
        }, 1000);
    } catch {
      soundState(false);
      soundButton.title = '当前浏览器无法播放环境音';
    }
  });
  window.addEventListener('pagehide', () => {
    if (audio) {
      audio.suspend();
      soundState(false);
    }
  });
})();
