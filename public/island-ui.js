(() => {
  const hero = document.querySelector('.hero');
  const guide = document.querySelector('#guide');
  const guideButton = document.querySelector('#guide-button');
  const soundButton = document.querySelector('.sound');
  const immersive = document.querySelector('.hud-toggle');
  const full = document.querySelector('.fullscreen');

  function setQuietView(quiet) {
    hero.classList.toggle('quiet-view',quiet);
    hero.querySelector('.map-header').inert = quiet;
    hero.querySelector('#pins').inert = quiet;
    hero.querySelector('.zoom-group').inert = quiet;
    immersive.setAttribute('aria-pressed',String(quiet));
    immersive.setAttribute('aria-label',quiet ? '显示地图界面':'隐藏界面，欣赏风景');
    immersive.title = quiet ? '显示地图界面 (H)' : '隐藏界面 (H)';
    immersive.querySelector('use').setAttribute('href',quiet ? '#i-eyeoff':'#i-eye');
  }
  immersive.addEventListener('click',()=>setQuietView(!hero.classList.contains('quiet-view')));
  guideButton.addEventListener('click',()=>guide.showModal());
  guide.querySelector('.dialog-close').addEventListener('click',()=>guide.close());
  guide.addEventListener('click',event=>{
    if(event.target!==guide)return;
    const rect=guide.getBoundingClientRect();
    if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)guide.close();
  });
  document.addEventListener('keydown',event=>{
    if(guide.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat)return;
    if(event.key.toLowerCase()==='h')setQuietView(!hero.classList.contains('quiet-view'));
    if(event.key==='Escape' && hero.classList.contains('quiet-view'))setQuietView(false);
  });
  if(!document.fullscreenEnabled)full.hidden=true;
  else {
    full.addEventListener('click',async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
      catch{full.title='当前窗口已铺满视口';}
    });
    document.addEventListener('fullscreenchange',()=>{
      const active=Boolean(document.fullscreenElement);
      full.setAttribute('aria-label',active?'退出浏览器全屏':'进入浏览器全屏');
      full.title=full.getAttribute('aria-label');
      full.querySelector('use').setAttribute('href',active?'#i-compress':'#i-expand');
    });
  }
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
