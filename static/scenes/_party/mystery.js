/**
 * SOFAZ party games — shared "mystery portrait" engine.
 * Used by "Kimdir bu aristokrat?" (scenes/aristocrat).
 *
 * Each game folder has:
 *   people.json   the people, their clues and photo file names (edit this)
 *   photos/       the photos: <photo>.jpg (or .jpeg / .png / .webp)
 *
 * Flow per person: empty golden frame → Clue → Clue → … → Reveal! → Next mystery → … → Done.
 * Presenter keys: → / Space / Enter / PageDown = next step,  ← / PageUp = step back.
 */
import api from '../../src/scene/api.js';

const $ = (sel) => document.querySelector(sel);
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EXTS = ['jpg', 'jpeg', 'png', 'webp', 'JPG', 'JPEG', 'PNG'];

/* ------------------------------------------------------------------ sound (Santa Tracker library) */

export const sfx = {
  clue: () => api.play('generic_button_click'),
  drumroll: () => api.play('trivia_countdown_start'),
  drumEnd: () => api.play('trivia_countdown_end'),
  fanfare: () => {
    api.play('computer_success');
    api.play('latlong_success');
  },
  back: () => api.play('generic_button_over'),
};

/* ------------------------------------------------------------------ snow + confetti */

export function snow() {
  const canvas = $('#snow');
  const c = canvas.getContext('2d');
  let flakes = [];
  function resize() {
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    const n = Math.round((innerWidth * innerHeight) / 16000);
    flakes = Array.from({length: n}, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: (Math.random() * 2.2 + 0.8) * devicePixelRatio,
      s: Math.random() * 0.6 + 0.3,
      w: Math.random() * Math.PI * 2,
    }));
  }
  function frame() {
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = 'rgba(255,255,255,.9)';
    for (const f of flakes) {
      f.y += f.s * devicePixelRatio;
      f.w += 0.01;
      f.x += Math.sin(f.w) * 0.3 * devicePixelRatio;
      if (f.y > canvas.height) {
        f.y = -5;
        f.x = Math.random() * canvas.width;
      }
      c.beginPath();
      c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      c.fill();
    }
    requestAnimationFrame(frame);
  }
  addEventListener('resize', resize);
  resize();
  frame();
}

export function makeConfetti(colors) {
  const canvas = $('#confetti');
  const c = canvas.getContext('2d');
  let parts = [];
  let running = false;
  const size = () => {
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
  };
  addEventListener('resize', size);
  size();

  function frame() {
    c.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter((p) => p.y < canvas.height + 40);
    for (const p of parts) {
      p.vy += 0.12 * devicePixelRatio;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.emoji) {
        c.font = `${p.size * 2.4}px serif`;
        c.fillText(p.emoji, 0, 0);
      } else {
        c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * (0.4 + Math.abs(Math.sin(p.rot * 2))));
      }
      c.restore();
    }
    if (parts.length) {
      requestAnimationFrame(frame);
    } else {
      running = false;
      c.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  return function burst(n = 160, {x = 0.5, y = 0.4, spread = 1, emoji = null} = {}) {
    const d = devicePixelRatio;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * spread;
      const v = (Math.random() * 9 + 5) * d;
      parts.push({
        x: canvas.width * x, y: canvas.height * y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        size: (Math.random() * 8 + 6) * d,
        color: rand(colors),
        emoji: emoji && Math.random() < 0.3 ? rand(emoji) : null,
      });
    }
    if (!running) {
      running = true;
      requestAnimationFrame(frame);
    }
  };
}

/* ------------------------------------------------------------------ photos */

/**
 * Finds photos/<name>.<ext> for the first extension that exists. Resolves to a URL or null.
 * `base` is the game folder holding the photos ('' = this game's own folder).
 */
function findPhoto(name, base = '') {
  return new Promise((resolve) => {
    if (/\.\w{3,4}$/.test(name)) {  // exact file name given, e.g. "nazira.png"
      const img = new Image();
      img.onload = () => resolve(`${base}photos/${encodeURIComponent(name)}`);
      img.onerror = () => resolve(null);
      img.src = `${base}photos/${encodeURIComponent(name)}`;
      return;
    }
    let i = 0;
    const tryNext = () => {
      if (i >= EXTS.length) {
        resolve(null);
        return;
      }
      const url = `${base}photos/${encodeURIComponent(name)}.${EXTS[i++]}`;
      const img = new Image();
      img.onload = () => resolve(url);
      img.onerror = tryNext;
      img.src = url;
    };
    tryNext();
  });
}

/* ------------------------------------------------------------------ music */

const MUSIC_EXTS = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'MP3'];

/** Finds music.<ext> in the game folder (`base`, '' = this one). Resolves to a URL or null. */
export async function findMusic(base = '') {
  for (const ext of MUSIC_EXTS) {
    try {
      const r = await fetch(`${base}music.${ext}`, {method: 'HEAD', cache: 'no-store'});
      if (r.ok) return `${base}music.${ext}`;
    } catch (e) {
      // try the next one
    }
  }
  return null;
}

/**
 * The game's song: plays on repeat from `startAt` seconds, follows the site's sound button and
 * pauses while the tab is hidden. Listens to the site straight away (it announces "sound on/off"
 * early), and starts playing once load() is given the song.
 */
export function makeMusic() {
  let audio = null;
  let startAt = 0;
  let muted = true;    // until the site says otherwise
  let paused = false;
  let started = false;

  const fromStart = () => {
    try {
      audio.currentTime = Math.min(startAt, Math.max(0, (audio.duration || Infinity) - 1));
    } catch (e) {
      // metadata not ready yet; retried on loadedmetadata
    }
  };

  function update() {
    if (!audio) return;
    if (muted || paused) {
      audio.pause();
      return;
    }
    if (!started) {
      fromStart();
      started = true;
    }
    audio.play().catch(() => {});  // blocked until the next click/tap in this page; retried then
  }

  api.addEventListener('muted', () => { muted = true; update(); });
  api.addEventListener('unmuted', () => { muted = false; update(); });
  api.addEventListener('pause', () => { paused = true; update(); });
  api.addEventListener('resume', () => { paused = false; update(); });
  // Browsers only allow sound after a click or key press inside the page: retry then.
  ['pointerdown', 'keydown', 'touchend'].forEach((type) => {
    document.addEventListener(type, () => audio && audio.paused && update(), true);
  });

  return {
    get muted() { return muted || paused; },
    load(url, at) {
      startAt = at;
      audio = new Audio(url);
      audio.preload = 'auto';
      audio.volume = 0.7;
      audio.addEventListener('loadedmetadata', () => {
        if (!audio.played.length) fromStart();
      });
      audio.addEventListener('ended', () => {  // repeat from the chosen start point
        fromStart();
        update();
      });
      update();
    },
  };
}

/* ------------------------------------------------------------------ game */

/**
 * @param {{confettiEmoji: !Array<string>, colors: !Array<string>}} theme
 */
export async function start(theme) {
  // Must be set right away: the site reads it ~0.1s after the page starts. The game plays its own
  // song (below), so the site's music is switched off here.
  api.config({});
  const music = makeMusic();
  snow();
  const burst = makeConfetti(theme.colors);

  ['generic_load_sounds', 'computer_load_sounds', 'latlong_load_sounds', 'translations_load_sounds',
    'citylights_load_sounds'].forEach((g) => api.preload.sounds(g));

  // theme.base: use another game's folder (people.json, photos, music), e.g. '../aristocrat/'
  const base = theme.base || '';
  const data = await (await fetch(`${base}people.json`, {cache: 'no-store'})).json();

  // Own song (music.mp3 in the game folder) if there is one, else the Santa Tracker lounge music.
  const musicUrl = await findMusic(base);
  if (musicUrl) {
    music.load(musicUrl, Number(data.musicStart) || 0);
  } else {
    api.play('music_start_scene');  // no song file: use the Santa Tracker lounge music
  }
  const people = data.people || [];
  const photoFirst = Boolean(data.photoFirst);
  $('#title').textContent = data.title || '';
  document.title = data.title || '';

  const photos = await Promise.all(people.map((p) => findPhoto(p.photo, base)));

  const els = {
    counter: $('#counter'),
    frame: $('#frame'),
    portrait: $('#portrait'),
    photo: $('#photo'),
    mystery: $('#mystery'),
    missing: $('#missing'),
    plaque: $('#plaque-text'),
    clueList: $('#clue-list'),
    clueEmpty: $('#clue-empty'),
    action: $('#action'),
    back: $('#back'),
  };

  if (data.mode === 'unveil') {
    unveil({data, people, photos, els, music, burst, theme});
    return;
  }

  // Mosaic of tiles covering the photo: each clue knocks some off (edges first, face last).
  const COLS = 5;
  const ROWS = 6;
  const tilesEl = document.createElement('div');
  tilesEl.className = 'tiles';
  els.photo.after(tilesEl);
  let tileOrder = [];
  let tilesFor = -1;

  function buildTiles() {
    tilesEl.classList.add('instant');
    tilesEl.innerHTML = '';
    const tiles = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = document.createElement('div');
        t.className = 'tile';
        t.style.setProperty('--c', c);
        t.style.setProperty('--r', r);
        t.style.setProperty('--d', `${Math.round(Math.random() * 380)}ms`);
        t.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 140)}px`);
        t.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 200)}deg`);
        // distance from where a face usually is (upper middle), plus some randomness
        const dx = (c + 0.5) / COLS - 0.5;
        const dy = (r + 0.5) / ROWS - 0.38;
        t._score = Math.hypot(dx, dy * 0.9) + Math.random() * 0.22;
        tiles.push(t);
        tilesEl.append(t);
      }
    }
    tileOrder = tiles.sort((a, b) => b._score - a._score);  // far from the face first
    void tilesEl.offsetWidth;
    requestAnimationFrame(() => tilesEl.classList.remove('instant'));
  }

  let index = 0;   // which person
  let step = 0;    // 0..clues.length = clues shown; clues.length + 1 = revealed
  let busy = false;

  const person = () => people[index];
  const revealed = () => step > person().clues.length;

  function render() {
    const p = person();
    const shown = Math.min(step, p.clues.length);
    els.counter.textContent = `Mystery ${index + 1} of ${people.length}`;

    // clues
    els.clueList.innerHTML = '';
    p.clues.slice(0, shown).forEach((text, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="num">${i + 1}</span><span class="text"></span>`;
      li.querySelector('.text').textContent = text;
      if (i === shown - 1 && !revealed()) li.classList.add('new');
      els.clueList.append(li);
    });
    els.clueEmpty.hidden = shown > 0;

    // portrait
    const url = photos[index];
    const showPhoto = revealed() || photoFirst;
    const n = p.clues.length || 1;
    const peek = Boolean(url) && !photoFirst && !revealed() && shown > 0;
    if (tilesFor !== index) {
      buildTiles();
      tilesFor = index;
    }
    tilesEl.hidden = !url || photoFirst;
    const removed = revealed() ? tileOrder.length :
      (peek ? Math.round(tileOrder.length * (0.3 + 0.45 * shown / n)) : 0);
    tileOrder.forEach((t, i) => t.classList.toggle('gone', i < removed));
    els.portrait.style.setProperty('--blur', `${(4 + 14 * (1 - shown / n)).toFixed(1)}px`);
    els.portrait.classList.toggle('peek', peek);
    els.portrait.classList.toggle('revealed', revealed());
    els.portrait.classList.toggle('has-photo', Boolean(url) && showPhoto);
    els.photo.src = url || '';
    els.photo.alt = revealed() ? p.name : 'Mystery portrait';
    els.missing.hidden = !(showPhoto && !url);
    els.missing.textContent = `Photo not found: add photos/${/\.\w{3,4}$/.test(p.photo) ? p.photo : p.photo + '.jpg'}`;
    els.plaque.textContent = revealed() ? p.name : (data.plaque || '? ? ?');
    els.plaque.parentElement.classList.toggle('named', revealed());

    // button
    const last = index === people.length - 1;
    let label;
    if (revealed()) {
      label = last ? '🎉 Done' : 'Next mystery →';
    } else if (step < p.clues.length) {
      label = step === 0 ? '🔍 First clue' : '🔍 Next clue';
    } else {
      label = '✨ Reveal!';
    }
    els.action.textContent = label;
    els.action.classList.toggle('gold', !revealed() && step === p.clues.length);
    els.back.hidden = index === 0 && step === 0;
  }

  async function reveal() {
    busy = true;
    els.action.disabled = true;
    els.frame.classList.add('drumroll');
    sfx.drumroll();
    await sleep(2400);
    sfx.drumEnd();
    els.frame.classList.remove('drumroll');
    els.frame.classList.add('flash');
    step++;
    render();
    sfx.fanfare();
    burst(200, {y: 0.45, emoji: theme.confettiEmoji});
    setTimeout(() => burst(120, {x: 0.2, y: 0.6, emoji: theme.confettiEmoji}), 350);
    setTimeout(() => burst(120, {x: 0.8, y: 0.6, emoji: theme.confettiEmoji}), 650);
    await sleep(900);
    els.frame.classList.remove('flash');
    els.action.disabled = false;
    busy = false;
  }

  function next() {
    if (busy || !people.length) return;
    const p = person();
    if (revealed()) {
      if (index === people.length - 1) {
        api.go('');  // back to the homepage
        return;
      }
      index++;
      step = 0;
      sfx.clue();
      els.frame.classList.remove('enter');
      void els.frame.offsetWidth;
      els.frame.classList.add('enter');
      render();
    } else if (step < p.clues.length) {
      step++;
      sfx.clue();
      render();
      if (photos[index] && !photoFirst) {  // a little sparkle where the tiles fall
        const r = els.portrait.getBoundingClientRect();
        burst(36, {x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight,
          spread: 1.6, emoji: ['✨', '⭐']});
      }
    } else {
      reveal();
    }
  }

  function back() {
    if (busy) return;
    if (step > 0) {
      step--;
    } else if (index > 0) {
      index--;
      step = people[index].clues.length + 1;
    } else {
      return;
    }
    sfx.back();
    render();
  }

  els.action.addEventListener('click', next);
  els.back.addEventListener('click', back);
  document.addEventListener('keydown', (ev) => {
    if ((ev.key === ' ' || ev.key === 'Enter') && ev.target.localName === 'button') {
      return;  // the focused button's own click handles these
    }
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(ev.key)) {
      ev.preventDefault();
      next();
    } else if (['ArrowLeft', 'PageUp'].includes(ev.key)) {
      ev.preventDefault();
      back();
    }
  });

  if (!people.length) {
    els.clueEmpty.textContent = 'No people yet: add them to people.json';
    els.action.disabled = true;
  } else {
    render();
  }
  api.ready(() => els.action.focus({preventScroll: true}));
}

/* ------------------------------------------------------------------ "unveil" mode (aristocrat) */

/** A short bell chime for the name reveal (no voices), made on the fly. */
function chime() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx;
    const t = ctx.currentTime;
    // a bright major arpeggio, each note a soft bell
    [[1046.5, 0], [1318.5, 0.09], [1568, 0.18], [2093, 0.3]].forEach(([f, at]) => {
      [1, 2.76].forEach((mult, k) => {  // fundamental + bell partial
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * mult;
        const peak = k ? 0.05 : 0.22;
        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(peak, t + at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + (k ? 0.5 : 1.6));
        o.connect(g).connect(ctx.destination);
        o.start(t + at);
        o.stop(t + at + 1.7);
      });
    });
  } catch (e) {
    // no Web Audio: silent
  }
}

/** A soft whoosh, made on the fly (no sound file needed). */
let audioCtx = null;
function whoosh() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx;
    const len = ctx.sampleRate * 1.1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    const t = ctx.currentTime;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
    bp.frequency.exponentialRampToValueAtTime(500, t + 1.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(t);
  } catch (e) {
    // no Web Audio: silent
  }
}

/**
 * Per person: pixel-mosaic portrait → famous phrase → sharp mouth → sharp eyes → whole portrait
 * (room guesses) → name. "mouth": [x, y, width] and "eyes": [[x, y, width], [x, y, width]] are
 * fractions of the photo (measured with face detection). Each people.json entry: {name, photo, phrase}.
 * "phrase" may be a list, shown one press at a time, e.g. ["True…", "True… True", "True… True… Amma"].
 */
function unveil({data, people, photos, els, music, burst, theme}) {
  // step: 0 hidden, 1..K phrase parts, K+1..K+N the reveal steps (the last one, "all", shows the
  // whole portrait), K+N+1 name.  K = number of phrase parts (0 with theme.phrase === false),
  // N = number of reveal steps (theme.reveal, e.g. ['outline', 'eye', 'eyes', 'nose', 'all']).
  const SHOW_PHRASE = theme.phrase !== false;
  const parts = (p) => (Array.isArray(p.phrase) ? p.phrase : [p.phrase || '']);
  const K = () => (SHOW_PHRASE ? parts(people[index]).length : 0);
  const COLS = Number(data.pixels) || 14;  // mosaic squares across the hidden portrait
  // how the portrait is hidden (theme.hide):
  //   'mosaic' (default) big pixel squares, then sharp mouth, sharp eyes, whole portrait
  //   'blur'   the same, with a blur instead of squares
  //   'steps'  only a blur, a little lighter at every press (no mouth/eyes)
  const HIDE = theme.hide || data.hide || 'mosaic';
  const STEPS_MODE = HIDE === 'steps';
  const BLUR_MODE = HIDE === 'blur' || STEPS_MODE;
  const BLUR = Number(data.blur) || 42;  // px, 'blur' version
  // 'steps' version: blur at the start, from the phrase on, then one value per press (last = sharp)
  const LEVELS = Array.isArray(data.blurSteps) && data.blurSteps.length > 2
    ? data.blurSteps.map(Number) : [24, 16, 10, 6, 3, 0];
  document.body.classList.add(BLUR_MODE ? 'hide-blur' : 'hide-mosaic');
  if (STEPS_MODE) document.body.classList.add('hide-steps');
  const ZOOM = Number(data.faceZoom) || 2.4;  // how close the camera goes for face features
  // What each press after the phrase shows. 'all' (always last) = the whole portrait.
  const REVEAL = STEPS_MODE
    ? [...Array(LEVELS.length - 3).fill('sharper'), 'all']  // one blur level per press
    : [...(Array.isArray(theme.reveal) ? theme.reveal : ['mouth', 'eyes'])
        .filter((id) => id !== 'all'), 'all'];
  const N = REVEAL.length;
  const FACE_STEPS = ['mouth', 'eyes', 'eye', 'nose'];  // the camera moves in close for these
  let curBlur = BLUR;
  const SHARP = () => K() + N;
  /** 0 blurred, 1 phrase, 2 sharpening, 3 name: the stage for the progress strip and the button. */
  const stage = () => (step === 0 ? 0 : step <= K() ? 1 : step <= SHARP() ? 2 : 3);
  const ui = {
    steps: [...document.querySelectorAll('#steps li')],
    quote: $('#quote'),
    quoteText: $('#quote-text'),
    guess: $('#guess'),
  };
  const pips = document.createElement('div');
  pips.className = 'blur-pips';
  pips.setAttribute('aria-hidden', 'true');
  pips.innerHTML = '<i></i>'.repeat(N);
  // Two sharp copies of the photo above the hidden one. Each shows only the areas revealed so far
  // (a mask drawn on a canvas, see drawMask). They take turns, so a new area fades in smoothly.
  const layers = [0, 1].map(() => {
    const img = document.createElement('img');
    img.className = 'sharp';
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    els.photo.after(img);
    return img;
  });
  let front = 0;      // the layer currently shown
  let shownMask = 0;  // the reveal level the shown layer has (0 = nothing)
  layers[0].after(pips);
  // the hidden portrait: a tiny copy of the photo, stretched with hard edges = big mosaic squares
  const mosaic = document.createElement('canvas');
  mosaic.className = 'mosaic';
  mosaic.setAttribute('aria-hidden', 'true');
  els.photo.after(mosaic);  // above the photo, below the sharp mouth and eyes
  const grid = document.createElement('div');  // thin lines between the squares
  grid.className = 'mosaic-grid';
  grid.setAttribute('aria-hidden', 'true');
  mosaic.after(grid);
  let melt = 0;
  /** Draws the mosaic with `cols` squares across (rows follow the photo's shape). */
  function drawMosaic(cols) {
    if (BLUR_MODE) return;
    const img = els.photo;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (!iw || !img.complete) return;
    const rows = Math.max(1, Math.round(cols * ih / iw));
    mosaic.width = cols;
    mosaic.height = rows;
    const ctx = mosaic.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';  // each square = the average colour of its area
    ctx.drawImage(img, 0, 0, cols, rows);
    grid.style.backgroundSize = `${100 / cols}% ${100 / rows}%`;
  }
  /** Full portrait: the squares quickly get smaller (14 → 28 → 56 → …), then the photo is sharp. */
  function meltMosaic() {
    clearTimeout(melt);
    if (BLUR_MODE) {  // the blur simply fades out (CSS transition)
      els.portrait.classList.add('melted');
      return;
    }
    let cols = COLS;
    const tick = () => {
      cols *= 2;
      if (cols > 220) {
        els.portrait.classList.add('melted');
        return;
      }
      drawMosaic(cols);
      melt = setTimeout(tick, 170);
    };
    melt = setTimeout(tick, 120);
  }
  document.body.classList.add('mode-unveil');

  let index = 0;
  let step = 0;
  let busy = false;
  let typer = 0;
  const L = Object.assign({
    phrase: '💬 Show the phrase',
    more: '💬 More…',
    sharper: '🔍 Clearer',
    outline: '👤',
    eye: '👁️',
    nose: '👃',
    mouth: '👄 Show the mouth',
    eyes: '👀 Show the eyes',
    all: '🖼️ Whole portrait',
    name: '✨ Reveal the name!',
    next: 'Next →',
    done: '🎉 Done',
    missing: 'Photo not found:',
  }, data.labels || {});

  // Versions without the phrase: a vertical list of the steps (icons) in the panel instead.
  const ICONS = {hidden: '🧩', outline: '👤', eye: '👁️', eyes: '👀', nose: '👃', mouth: '👄',
    sharper: '🔍', all: '🖼️', name: '👑'};
  let list = null;
  if (!SHOW_PHRASE) {
    document.body.classList.add('no-phrase');
    list = document.createElement('ol');
    list.className = 'reveal-list';
    list.setAttribute('aria-hidden', 'true');
    list.innerHTML = ['hidden', ...REVEAL, 'name'].map((id) => `<li>${ICONS[id] || '•'}</li>`).join('');
    ui.guess.before(list);
  }

  /** Largest font size (up to the CSS maximum) at which every word of the phrase fits. */
  function fitQuote(text) {
    const el = ui.quoteText;
    el.style.fontSize = '';
    const shown = el.textContent;
    el.textContent = text;
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (size > 22 && el.scrollWidth > el.clientWidth + 1) {
      size -= 2;
      el.style.fontSize = `${size}px`;
    }
    el.textContent = shown;
  }

  function typeQuote(text, animate) {
    clearInterval(typer);
    const list = parts(people[index]);
    fitQuote(list[list.length - 1]);  // size for the longest (final) form, so it never jumps
    ui.quote.classList.toggle('typing', animate);
    if (!animate) {
      ui.quoteText.textContent = text;
      return;
    }
    // keep what is already shown when the new part continues it ("True…" → "True… True")
    const before = ui.quoteText.textContent;
    const keep = before && text.startsWith(before) ? before : '';
    const chars = [...text.slice(keep.length)];
    let i = 0;
    ui.quoteText.textContent = keep;
    typer = setInterval(() => {
      ui.quoteText.textContent += chars[i++] || '';
      if (i >= chars.length) {
        clearInterval(typer);
        setTimeout(() => ui.quote.classList.remove('typing'), 900);
      }
    }, Math.max(35, Math.min(90, 1400 / chars.length)));
  }

  let shownIndex = -1;

  /**
   * The areas (in photo fractions) that are sharp after `level` reveal steps, for one person.
   * Shapes: {e: [cx, cy, rx, ry]} ellipse, {ring: [outer, inner]} ellipse with a hole,
   * {bar: [x1, y1, x2, y2, width]} rounded bar, {box: [cx, top, bottom, width]} rounded box.
   */
  function areas(p, level) {
    const r = p.reveal || {};
    const eyes = r.eyes || p.eyes || [];
    const eye = ([x, y, w]) => ({e: [x, y, w * 0.95, w * 0.62]});
    const shapes = [];
    for (const id of REVEAL.slice(0, level)) {
      if (id === 'outline' && r.head && r.face) {
        shapes.push({ring: [r.head, r.face]});
        (r.arms || []).forEach((bar) => shapes.push({bar}));
      } else if (id === 'eye' && eyes[0]) {
        shapes.push(eye(eyes[0]));
      } else if (id === 'eyes') {
        eyes.forEach((e) => shapes.push(eye(e)));
      } else if (id === 'nose' && r.nose) {
        shapes.push({box: r.nose});
      } else if (id === 'mouth' && p.mouth) {
        const [x, y, w] = p.mouth;
        shapes.push({e: [x, y, w * 0.8, w * 0.42]});
      }
    }
    return shapes;
  }

  /** Draws the sharp areas as a soft-edged mask image the size of the photo (a data: URL). */
  function drawMask(shapes) {
    const iw = els.photo.naturalWidth || 3;
    const ih = els.photo.naturalHeight || 4;
    const W = 480;
    const H = Math.round(W * ih / iw);
    const OFF = W * 4;  // shapes are drawn off-canvas; only their blurred shadow lands on it
    const canvas = () => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      // Soft edges in every browser (Safari has no canvas filter): a blurred shadow of the shape.
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetX = OFF;
      ctx.fillStyle = ctx.strokeStyle = '#000';
      return [c, ctx];
    };
    const ellipse = (ctx, [cx, cy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx * W - OFF, cy * H, rx * W, ry * H, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const [c, ctx] = canvas();
    for (const s of shapes) {
      if (s.e) {
        ellipse(ctx, s.e);
      } else if (s.ring) {  // the head with the face cut out of it
        const [ring, rc] = canvas();
        ellipse(rc, s.ring[0]);
        rc.globalCompositeOperation = 'destination-out';
        ellipse(rc, s.ring[1]);
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.drawImage(ring, 0, 0);
        ctx.restore();
      } else if (s.bar) {
        const [x1, y1, x2, y2, w] = s.bar;
        ctx.lineCap = 'round';
        ctx.lineWidth = w * W;
        ctx.beginPath();
        ctx.moveTo(x1 * W - OFF, y1 * H);
        ctx.lineTo(x2 * W - OFF, y2 * H);
        ctx.stroke();
      } else if (s.box) {
        const [cx, top, bottom, w] = s.box;
        const x = (cx - w / 2) * W - OFF;
        const rr = Math.min(w * W, (bottom - top) * H) * 0.3;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, top * H, w * W, (bottom - top) * H, rr);
        else ctx.rect(x, top * H, w * W, (bottom - top) * H);
        ctx.fill();
      }
    }
    return c.toDataURL('image/png');
  }

  /**
   * Shows the sharp areas for `level` (fading the new ones in) and moves the camera: the whole
   * portrait, or close on the face while face features are being revealed.
   */
  function placeFeatures(p, level, redraw = false) {
    const id = REVEAL[level - 1];  // the step just shown (undefined before the first)
    const showSharp = !STEPS_MODE && level > 0 && id !== 'all';
    if (!showSharp) {
      layers.forEach((l) => l.classList.remove('on'));
      shownMask = 0;
    } else if (level !== shownMask || redraw) {
      const url = `url("${drawMask(areas(p, level))}")`;
      const growing = level > shownMask && !redraw;
      const next = layers[1 - front];
      const prev = layers[front];
      next.style.maskImage = next.style.webkitMaskImage = url;
      if (growing) {  // new layer fades in on top; the old one goes once it is covered
        next.style.zIndex = '2';
        prev.style.zIndex = '1';
        next.classList.add('on');
        setTimeout(() => {
          if (layers[front] === next) prev.classList.remove('on');
        }, 600);
      } else {  // fewer areas (back): the old layer fades out on top of the new one
        next.style.zIndex = '1';
        prev.style.zIndex = '2';
        next.classList.add('on');
        prev.classList.remove('on');
      }
      front = 1 - front;
      shownMask = level;
    }

    // camera, in % of the frame (the photo fills it like object-fit: cover)
    const W = els.portrait.clientWidth || 1;
    const H = els.portrait.clientHeight || 1;
    const iw = els.photo.naturalWidth || 3;
    const ih = els.photo.naturalHeight || 4;
    const k = Math.max(W / iw, H / ih);
    const X = (u) => (((W - iw * k) / 2 + u * iw * k) / W) * 100;
    const Y = (v) => (((H - ih * k) / 2 + v * ih * k) / H) * 100;
    const r = p.reveal || {};
    const feats = [...(r.eyes || p.eyes || [])];
    if (r.nose) feats.push([r.nose[0], (r.nose[1] + r.nose[2]) / 2]);
    else if (p.mouth) feats.push(p.mouth);
    let z = BLUR_MODE ? 1 + curBlur / 300 : 1;  // blur: a touch bigger to hide its soft edges
    let cx = 50;
    let cy = 50;
    if (!STEPS_MODE && FACE_STEPS.includes(id) && feats.length) {
      z = ZOOM;
      cx = feats.reduce((a, f) => a + X(f[0]), 0) / feats.length;
      cy = feats.reduce((a, f) => a + Y(f[1]), 0) / feats.length;
    } else if (level === N) {
      z = 1;
    }
    // move the face to the middle of the frame, but never past the photo's edges
    const clamp = (v) => Math.min(0, Math.max(100 - 100 * z, v));
    const tx = clamp(50 - z * cx);
    const ty = clamp(50 - z * cy);
    els.portrait.style.setProperty('--cam', `translate(${tx}%, ${ty}%) scale(${z})`);
  }

  // re-place the cut-outs when the frame size or the photo changes (no full re-render)
  let placed = null;
  const replace = () => placed && placeFeatures(placed[0], placed[1], true);
  addEventListener('resize', replace);
  els.photo.addEventListener('load', () => {
    replace();
    if (!els.portrait.classList.contains('clear')) drawMosaic(COLS);
  });

  function render(animate = false) {
    const p = people[index];
    if (shownIndex !== index) {  // new person: hide instantly (no peek at the face)
      mosaic.width = mosaic.width;  // wipe the previous person's mosaic until the new photo loads
      layers.forEach((l) => l.classList.remove('on'));
      shownMask = 0;
      els.portrait.classList.add('instant');
      requestAnimationFrame(() => requestAnimationFrame(() => els.portrait.classList.remove('instant')));
      shownIndex = index;
    }
    const url = photos[index];
    const st = stage();
    const revealed = st === 3;
    els.counter.textContent = `${index + 1} / ${people.length}`;

    // how many reveal steps are shown (N = whole portrait)
    const level = Math.min(Math.max(step - K(), 0), N);
    const clear = level === N;
    const wasClear = els.portrait.classList.contains('clear');
    curBlur = clear ? 0 : STEPS_MODE ? LEVELS[step === 0 ? 0 : 1 + level] : BLUR;
    els.portrait.style.setProperty('--blur', `${curBlur}px`);
    placed = [p, level];
    placeFeatures(p, level);
    els.portrait.classList.toggle('clear', clear);
    [...pips.children].forEach((pip, i) => pip.classList.toggle('on', i < level));
    els.portrait.classList.toggle('has-photo', Boolean(url));
    els.portrait.classList.toggle('revealed', revealed);
    els.photo.src = url || '';
    layers.forEach((l) => {
      if (l.getAttribute('src') !== (url || '')) l.src = url || '';
    });
    if (clear && !wasClear && animate !== 'instant') {
      meltMosaic();  // the squares shrink away
    } else if (!clear) {
      clearTimeout(melt);
      els.portrait.classList.remove('melted');
      drawMosaic(COLS);
    } else {
      els.portrait.classList.add('melted');
    }
    els.photo.alt = revealed ? p.name : 'Mystery portrait';
    els.missing.hidden = Boolean(url);
    els.missing.textContent = `${L.missing} photos/${p.photo}`;

    ui.steps.forEach((li, i) => {
      li.classList.toggle('done', i < st);
      li.classList.toggle('current', i === st);
    });
    if (list) {  // the step list (versions without the phrase): one row per press
      const at = step <= K() ? 0 : Math.min(step - K(), N + 1);
      [...list.children].forEach((li, i) => {
        li.classList.toggle('done', i < at);
        li.classList.toggle('current', i === at);
      });
    }
    ui.quote.classList.toggle('shown', SHOW_PHRASE && st >= 1);
    els.clueEmpty.hidden = !SHOW_PHRASE || st >= 1;
    if (SHOW_PHRASE && st >= 1) {
      const list = parts(p);
      typeQuote(list[Math.min(step, list.length) - 1], animate && st === 1);
    } else {
      clearInterval(typer);
      ui.quoteText.textContent = '';
    }
    ui.guess.hidden = st !== 2 || (!SHOW_PHRASE && !clear);  // "Kimdir?"

    els.plaque.textContent = revealed ? p.name : (data.plaque || '? ? ?');
    els.plaque.parentElement.classList.toggle('named', revealed);

    const last = index === people.length - 1;
    // the button says what the next press shows
    els.action.textContent = step < K() ? (step === 0 ? L.phrase : L.more)
      : step < SHARP() ? (L[REVEAL[step - K()]] || L.all)
      : step === SHARP() ? L.name
      : last ? L.done : L.next;
    els.action.classList.toggle('gold', st === 2 && step === SHARP());
    // a label that is just an emoji (e.g. "👄") gets a bigger, round-ish button
    els.action.classList.toggle('icon-only', !/[\p{L}\p{N}]/u.test(els.action.textContent));
    els.back.hidden = index === 0 && step === 0;
  }

  const portraitCenter = () => {
    const r = els.portrait.getBoundingClientRect();
    return {x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight};
  };

  async function revealName() {  // straight away: no countdown, a bell chime (no voices)
    busy = true;
    els.frame.classList.add('flash');
    step = SHARP() + 1;
    render();
    if (!music.muted) chime();
    burst(200, {y: 0.45, emoji: theme.confettiEmoji});
    setTimeout(() => burst(120, {x: 0.2, y: 0.6, emoji: theme.confettiEmoji}), 350);
    setTimeout(() => burst(120, {x: 0.8, y: 0.6, emoji: theme.confettiEmoji}), 650);
    await sleep(300);
    busy = false;
    await sleep(600);
    els.frame.classList.remove('flash');
  }

  // R pressed twice quickly: back to the first person (blurred portrait).
  const resetMark = document.createElement('div');
  resetMark.className = 'reset-mark';
  resetMark.textContent = '↺';
  document.body.append(resetMark);
  let lastR = 0;
  function reset() {
    clearInterval(typer);
    busy = false;
    index = 0;
    step = 0;
    ui.quoteText.textContent = '';
    els.frame.classList.remove('flash', 'enter');
    void els.frame.offsetWidth;
    els.frame.classList.add('enter');
    render();
    sfx.back();
    resetMark.classList.remove('show');
    void resetMark.offsetWidth;
    resetMark.classList.add('show');
  }

  function next() {
    if (busy || !people.length) return;
    const st = stage();
    if (step < K()) {  // next part of the phrase
      step++;
      sfx.clue();
      render(true);
    } else if (step < SHARP()) {  // the next reveal step
      step++;
      if (!music.muted) whoosh();
      render();
      if (step === SHARP()) {
        setTimeout(() => burst(50, {...portraitCenter(), spread: 1.8, emoji: ['✨', '⭐']}), 700);
      }
    } else if (st === 2) {
      revealName();
    } else if (index === people.length - 1) {
      api.go('');  // back to the homepage
    } else {
      index++;
      step = 0;
      sfx.clue();
      els.frame.classList.remove('enter');
      void els.frame.offsetWidth;
      els.frame.classList.add('enter');
      render();
    }
  }

  function back() {
    if (busy) return;
    if (step > 0) {
      step--;
    } else if (index > 0) {
      index--;
      step = SHARP() + 1;
    } else {
      return;
    }
    sfx.back();
    render();
  }

  // Hold the clicker's back button for 7 seconds (people.json "holdResetSeconds") to restart.
  // A held key repeats, so each repeat checks how long it has been held; a ring fills up meanwhile.
  const BACK_KEYS = ['ArrowLeft', 'PageUp'];
  const HOLD_MS = (Number(data.holdResetSeconds) || 7) * 1000;
  const ring = document.createElement('div');
  ring.className = 'hold-ring';
  ring.innerHTML = '<span>↺</span>';
  document.body.append(ring);
  let holdStart = 0;
  let ringTimer = 0;
  const hideRing = () => ring.classList.remove('show');
  function holdBack() {
    if (!holdStart) return;
    const held = Date.now() - holdStart;
    clearTimeout(ringTimer);
    ringTimer = setTimeout(hideRing, 500);  // in case the key-up never arrives
    if (held >= HOLD_MS) {
      holdStart = 0;
      hideRing();
      reset();
      return;
    }
    if (held > 800) {  // a normal tap never shows the ring
      ring.style.setProperty('--p', String(held / HOLD_MS));
      ring.querySelector('span').textContent = String(Math.ceil((HOLD_MS - held) / 1000));
      ring.classList.add('show');
    }
  }
  document.addEventListener('keyup', (ev) => {
    if (BACK_KEYS.includes(ev.key)) {
      holdStart = 0;
      hideRing();
    }
  });

  els.action.addEventListener('click', next);
  els.back.addEventListener('click', back);
  document.addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if ((ev.key === ' ' || ev.key === 'Enter') && ev.target.localName === 'button') return;
    if (ev.key === 'F5') {  // clicker "start slideshow": never reload mid-game
      ev.preventDefault();
      return;
    }
    if (BACK_KEYS.includes(ev.key)) {  // tap = one step back; hold = restart (see holdBack)
      ev.preventDefault();
      if (ev.repeat) {
        holdBack();
      } else {
        holdStart = Date.now();
        back();
      }
      return;
    }
    if (ev.repeat) return;  // a held clicker button must not skip steps
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(ev.key)) {
      ev.preventDefault();
      next();
    } else if (ev.key === 'r' || ev.key === 'R') {
      const now = Date.now();
      if (now - lastR < 800) {
        lastR = 0;
        reset();
      } else {
        lastR = now;
      }
    }
  });

  if (!people.length) {
    els.clueEmpty.textContent = 'No people yet: add them to people.json';
    els.action.disabled = true;
    return;
  }
  render();
  api.ready(() => els.action.focus({preventScroll: true}));
}
