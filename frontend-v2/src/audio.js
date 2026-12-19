import { actionVoice, tileVoice } from './voice-map.js';

const asset = path => import.meta.env.BASE_URL + 'audio/' + path;
const musicFiles = { hall: 'bgm/hall.mp3', table: 'bgm/table.mp3' };
const effects = {
  DICE:'dice', SHUFFLE:'shuffle', STACK:'open', DEAL:'deal', DRAW:'draw', DRAW_BAO:'draw-bao',
  DISCARD:'discard', CHOW:'chow', PONG:'pong', EXPOSED_KONG:'exposed-kong', CONCEALED_KONG:'concealed-kong',
  ADDED_KONG:'added-kong', HU:'hu', FLY_BAO:'fly-bao', FOUR_BAO:'four-bao', DRAWN:'drawn',
};

export function connectAudio(preferences, router) {
  const tracks = new Map();
  const starting = new Set();
  const clips = new Map();
  const requests = new AbortController();
  const active = { effects: new Set(), voice: new Set() };
  const gains = {};
  const seen = new Set();
  let context;
  let gesture = false;
  let gestureTime = 0;
  let playing = '';
  let fade = 0;
  let generation = 0;
  const voiceQueue = [];
  let voiceGeneration = 0;
  let loadingVoice = false;
  const demoSeen = new Set();
  const demoEffects = [];
  let demoEffectGeneration = 0;
  let playingDemoEffect = false;
  let currentVoice = null;
  let turnGeneration = 0;
  let roundId;
  let latestTick = 0;
  let ended = false;
  let unavailable = false;
  let error = '';
  const samples = [];

  function init() {
    if (!context && !unavailable) {
      try {
        context = new AudioContext();
        for (const lane of ['effects','voice']) {
          gains[lane] = context.createGain();
          gains[lane].connect(context.destination);
        }
      } catch { unavailable = true; }
    }
    mix();
  }
  function stopLane(lane) {
    for (const source of active[lane]) {
      source.onended = null;
      try { source.stop(); } catch { /* Source already finished. */ }
      source.disconnect();
    }
    active[lane].clear();
    if (lane === 'voice') currentVoice = null;
  }
  function cancelClips() {
    generation++;
    clearVoice();
    clearEffects();
  }
  function clearEffects() {
    demoEffectGeneration++;
    demoEffects.length = 0;
    playingDemoEffect = false;
    stopLane('effects');
  }
  function resetDemo() {
    demoSeen.clear();
    cancelClips();
  }
  function clearVoice() {
    voiceGeneration++;
    turnGeneration++;
    voiceQueue.length = 0;
    loadingVoice = false;
    stopLane('voice');
  }
  function mix() {
    if (context && gains.effects) {
      for (const [lane, level] of [['effects', preferences.sound ? preferences.volume : 0],
        ['voice', preferences.voice ? preferences.voiceVolume : 0]]) {
        gains[lane].gain.setTargetAtTime(level / 100, context.currentTime, 0.025);
        if (!level) {
          if (lane === 'voice') clearVoice();
          else clearEffects();
        }
      }
    }
  }
  function buffer(path) {
    if (!clips.has(path)) {
      clips.set(path, fetch(asset(path), { signal: requests.signal }).then(response => {
        if (!response.ok || response.headers.get('content-type')?.includes('text/html')) return null;
        return response.arrayBuffer().then(bytes => context.decodeAudioData(bytes));
      }).catch(() => null));
    }
    return clips.get(path);
  }
  const available = () => !ended && gesture && context?.state === 'running' && !document.hidden;
  const voiceEnabled = () => available() && preferences.voice && preferences.voiceVolume;
  const effectsEnabled = () => available() && preferences.sound && preferences.volume;

  async function clip(lane, name) {
    if (!name || !effectsEnabled()) return;
    const token = generation;
    const started = performance.now();
    const sample = await buffer('effects/' + name + '.wav');
    if (!sample || !effectsEnabled() || token !== generation ||
        performance.now() - started > 600) return;
    const sources = active[lane];
    if (sources.size >= 4) {
      const first = sources.values().next().value;
      first.stop();
      first.disconnect();
      sources.delete(first);
    }
    playSample(lane, name, sample);
  }
  function playSample(lane, name, sample, finished) {
    const sources = active[lane];
    const source = context.createBufferSource();
    source.buffer = sample;
    source.connect(gains[lane]);
    sources.add(source);
    if (lane === 'voice') currentVoice = {name,source};
    source.onended = () => {
      source.disconnect();
      sources.delete(source);
      if (lane === 'voice') {
        if (currentVoice?.source === source) currentVoice = null;
        void drainVoice();
      }
      finished?.();
    };
    source.start();
    if (import.meta.env.DEV) {
      samples.push({ lane, name, duration: sample.duration, time: performance.now() });
      if (samples.length > 120) samples.shift();
    }
  }
  function speak(names, priority, lifetime = 1800, { ordered = false, valid = () => true } = {}) {
    if (!voiceEnabled() || !names.length) return;
    const expires = performance.now() + lifetime;
    voiceQueue.push(...names.map(name => ({ name, priority, expires, valid })));
    if (!ordered) voiceQueue.sort((a, b) => b.priority - a.priority);
    voiceQueue.length = Math.min(voiceQueue.length, ordered ? 32 : 8);
    void drainVoice();
  }

  async function drainDemoEffects() {
    if (playingDemoEffect || !effectsEnabled() || !demoEffects.length) return;
    const token = demoEffectGeneration;
    playingDemoEffect = true;
    while (demoEffects.length) {
      const name = demoEffects.shift();
      const sample = await buffer('effects/' + name + '.wav');
      if (token !== demoEffectGeneration || !effectsEnabled()) return;
      if (!sample) continue;
      playSample('effects', name, sample, () => {
        playingDemoEffect = false;
        void drainDemoEffects();
      });
      return;
    }
    playingDemoEffect = false;
  }

  function actionClip(item) {
    return actionVoice[item.type === 'HU' && item.selfDraw ? 'SELF_DRAW' : item.type];
  }
  function discardClip(item) {
    if (item.type === 'DISCARD' && (!item.demo || item.seat === 0)) return tileVoice[item.face];
  }
  function demoEvent(item) {
    if (!item.demo || !item.eventId || demoSeen.has(item.eventId)) return;
    demoSeen.add(item.eventId);
    const effect = effects[item.type];
    if (effect && effectsEnabled() && demoEffects.length < 48) {
      if (item.type === 'DEAL' && item.standalone) demoEffects.push(effects.SHUFFLE);
      demoEffects.push(effect);
      // Reduced-motion playback can deliver the entire sequence in one frame.
      void drainDemoEffects();
    }
    const voice = item.type === 'OPEN' ? 'system/game_start' : actionClip(item) || discardClip(item);
    if (voice) speak([voice], 0, 20000, { ordered: true });
  }
  async function drainVoice() {
    if (!voiceEnabled() || loadingVoice || active.voice.size) return;
    const token = voiceGeneration;
    loadingVoice = true;
    try {
      while (voiceQueue.length) {
        const { name, expires, valid } = voiceQueue.shift();
        if (!valid() || performance.now() >= expires) continue;
        const sample = await buffer('voice/' + name + '.mp3');
        if (token !== voiceGeneration || !voiceEnabled()) return;
        if (!sample || !valid() || performance.now() >= expires) continue;
        playSample('voice', name, sample);
        return;
      }
    } finally {
      if (token === voiceGeneration) loadingVoice = false;
    }
  }

  function music() {
    const next = !document.hidden && preferences.music && preferences.musicVolume
      ? (router.currentRoute.value.path === '/game' || router.currentRoute.value.path.startsWith('/online/')) ? 'table' : 'hall' : '';
    const target = preferences.musicVolume / 100;
    if (next && !tracks.has(next)) {
      const audio = new Audio(asset(musicFiles[next]));
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      tracks.set(next, audio);
    }
    const selected = tracks.get(next);
    if (selected?.paused && !starting.has(selected)) {
      selected.volume = 0;
      starting.add(selected);
      selected.play().then(() => {
        if (playing === next) error = '';
      }).catch(failure => {
        if (playing !== next || failure.name === 'AbortError') return;
        error = failure.name === 'NotAllowedError' ? '等待下次网页交互' : '音乐无法播放';
      }).finally(() => starting.delete(selected));
    }
    if (playing === next && !fade && (!next || selected.volume === target)) return;
    playing = next;
    cancelAnimationFrame(fade);
    fade = 0;
    if (document.hidden) {
      for (const audio of tracks.values()) { audio.pause(); audio.volume = 0; }
      return;
    }
    const start = performance.now();
    const volumes = Array.from(tracks, ([name,audio]) => [audio, audio.volume, name === next ? target : 0, name === next]);
    function apply(now) {
      const ratio = Math.max(0, Math.min(1, (now - start) / 360));
      for (const [audio, initial, end, wanted] of volumes) {
        audio.volume = initial + (end - initial) * ratio;
        if (ratio === 1 && !wanted) audio.pause();
      }
      fade = ratio < 1 ? requestAnimationFrame(apply) : 0;
    }
    fade = requestAnimationFrame(apply);
  }
  function activate(event) {
    if (!event.isTrusted || event.repeat) return;
    gesture = true;
    gestureTime = performance.now();
    if (preferences.sound || preferences.voice) {
      init();
      if (context?.state !== 'running') context?.resume().catch(() => {});
    }
    if (tracks.get(playing)?.paused || !playing) music();
  }
  function click(event) {
    if (event.isTrusted && event.target.closest?.('button:enabled, a[href], [role=switch]')) clip('effects','ui');
  }
  function visibility() {
    if (document.hidden) cancelClips();
    music();
  }
  function pageHidden() {
    cancelClips();
    cancelAnimationFrame(fade);
    fade = 0;
    playing = '';
    for (const audio of tracks.values()) { audio.pause(); audio.volume = 0; }
  }
  function begin(id, fresh) {
    roundId = id;
    seen.clear();
    cancelClips();
    if (fresh) speak(['system/game_start'], 3);
  }
  function cancelTurn() {
    turnGeneration++;
    for (let i=voiceQueue.length-1;i>=0;i--) if (voiceQueue[i].name === 'system/your_turn') voiceQueue.splice(i,1);
    if (currentVoice?.name === 'system/your_turn') {
      const {source}=currentVoice;
      source.onended=null;
      try { source.stop(); } catch { /* Already ended. */ }
      source.disconnect();active.voice.delete(source);currentVoice=null;
      void drainVoice();
    }
  }
  function turn(id, revision) {
    const key = id + ':turn:' + revision;
    if (id !== roundId || seen.has(key) || !voiceEnabled()) return;
    seen.add(key);
    const token=turnGeneration;
    speak(['system/your_turn'], 3, 1800, { valid: () => token === turnGeneration });
  }
  function event(item) {
    if (item.demo || item.roundId !== roundId || !item.eventId || seen.has(item.eventId)) return;
    seen.add(item.eventId);
    if (item.type === 'DISCARD' && item.seat === 0) cancelTurn();
    clip('effects', effects[item.type]);
    const action = actionClip(item);
    if (item.type === 'HU' || item.type === 'DRAWN') {
      const key = roundId + ':terminal-voice';
      if (seen.has(key)) return;
      seen.add(key);
      clearVoice();
      const winners = item.winners ?? [];
      const announcements = winners.length === 3 ? ['system/triple_hu']
        : winners.length > 1 ? [] : [action];
      if (winners.includes(0) && winners.length < 3) announcements.push('system/victory');
      speak([...announcements, 'system/game_over'], 3, 6000);
    } else if (action) {
      speak([action], action.startsWith('system/') ? 3 : 2);
    } else {
      const tile = discardClip(item);
      if (tile) speak([tile], 1, 4000);
    }
  }
  function select() {
    if (performance.now() - gestureTime > 1500 || performance.now() - latestTick < 75) return;
    latestTick = performance.now();
    clip('effects','ui');
  }
  function settle(review) {
    const id = review.roundId + ':outcome';
    if (review.roundId !== roundId || seen.has(id)) return;
    seen.add(id);
    if (review.kind !== 'draw') clip('effects', review.winners.includes(0) ? 'settle' : 'loss');
  }
  const unsubscribe = preferences.$subscribe(() => {
    if (gesture && (preferences.sound || preferences.voice)) {
      init();
      if (context?.state === 'suspended') context.resume().catch(() => {});
    } else mix();
    music();
  }, { detached:true, flush:'sync' });
  const unroute = router.afterEach((_to, _from, failure) => {
    if (!failure) { cancelClips(); music(); }
  });
  document.addEventListener('pointerdown', activate, true);
  document.addEventListener('pointerup', activate, true);
  document.addEventListener('keydown', activate, true);
  document.addEventListener('click', click, true);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', pageHidden);
  window.addEventListener('pageshow', visibility);
  return {
    begin, turn, cancelTurn, event, select, settle, cancelClips, demoEvent, resetDemo,
    inspect: () => ({ unlocked: gesture, context: context?.state, music: playing, error, seen: seen.size,
      tracks: Array.from(tracks, ([name,audio]) => ({ name, paused:audio.paused, time:audio.currentTime, volume:audio.volume })),
      active: Object.fromEntries(Object.entries(active).map(([name, sources]) => [name, sources.size])), cached: [...clips.keys()],
      samples: [...samples], currentVoice: currentVoice?.name ?? null, voiceQueue: voiceQueue.map(item=>item.name) }),
    dispose() {
      ended = true;
      requests.abort();
      unsubscribe();
      unroute();
      document.removeEventListener('pointerdown', activate, true);
      document.removeEventListener('pointerup', activate, true);
      document.removeEventListener('keydown', activate, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pageHidden);
      window.removeEventListener('pageshow', visibility);
      cancelAnimationFrame(fade);
      cancelClips();
      for (const audio of tracks.values()) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
      tracks.clear();
      clips.clear();
      context?.close().catch(() => {});
    },
  };
}
