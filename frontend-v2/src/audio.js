const asset = path => import.meta.env.BASE_URL + 'audio/' + path;
const effects = {
  DICE:'dice', SHUFFLE:'shuffle', STACK:'open', DEAL:'deal', DRAW:'draw', DRAW_BAO:'draw-bao',
  DISCARD:'discard', CHOW:'chow', PONG:'pong', EXPOSED_KONG:'exposed-kong', CONCEALED_KONG:'concealed-kong',
  ADDED_KONG:'added-kong', HU:'hu', FLY_BAO:'fly-bao', FOUR_BAO:'four-bao', DRAWN:'drawn',
};
const calls = { CHOW:'chi', PONG:'peng', EXPOSED_KONG:'gang', CONCEALED_KONG:'gang',
  ADDED_KONG:'gang', HU:'hu', SELF_DRAW:'zimo', FLY_BAO:'feibao', FOUR_BAO:'sibao', DRAWN:'liuju' };

export function connectAudio(preferences, router) {
  const tracks = new Map();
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
  let voiceTicket = 0;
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
  }
  function cancelClips() {
    generation++;
    voiceTicket++;
    stopLane('voice');
    stopLane('effects');
  }
  function mix() {
    if (context && gains.effects) {
      for (const [lane, level] of [['effects', preferences.sound ? preferences.volume : 0],
        ['voice', preferences.voice ? preferences.voiceVolume : 0]]) {
        gains[lane].gain.setTargetAtTime(level / 100, context.currentTime, 0.025);
        if (!level) stopLane(lane);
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
  async function clip(lane, name) {
    const enabled = () => lane === 'voice' ? preferences.voice && preferences.voiceVolume : preferences.sound && preferences.volume;
    if (!name || !gesture || context?.state !== 'running' || document.hidden || !enabled()) return;
    const token = generation;
    const ticket = lane === 'voice' ? ++voiceTicket : 0;
    const started = performance.now();
    const path = lane === 'voice' ? 'voice/zh-CN/' + name + '.wav' : 'effects/' + name + '.wav';
    const sample = await buffer(path);
    if (!sample || ended || token !== generation || !enabled() || document.hidden ||
        performance.now() - started > 600 || (ticket && ticket !== voiceTicket)) return;
    const sources = active[lane];
    if (lane === 'voice') stopLane(lane);
    else if (sources.size >= 4) {
      const first = sources.values().next().value;
      first.stop();
      first.disconnect();
      sources.delete(first);
    }
    const source = context.createBufferSource();
    source.buffer = sample;
    source.connect(gains[lane]);
    sources.add(source);
    source.onended = () => { source.disconnect(); sources.delete(source); };
    source.start();
    if (import.meta.env.DEV) {
      samples.push({ lane, name, duration: sample.duration });
      if (samples.length > 120) samples.shift();
    }
  }

  function music() {
    const next = gesture && !document.hidden && preferences.music && preferences.musicVolume
      ? router.currentRoute.value.path === '/game' ? 'table' : 'hall' : '';
    const target = preferences.musicVolume / 100;
    if (next && !tracks.has(next)) {
      const audio = new Audio(asset('music/' + next + '.ogg'));
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      tracks.set(next, audio);
    }
    const selected = tracks.get(next);
    if (selected?.paused) selected.play().then(() => {
      if (playing === next) error = '';
    }).catch(failure => {
      if (playing !== next || failure.name === 'AbortError') return;
      error = failure.name === 'NotAllowedError' ? '等待下次网页交互' : '音乐无法播放';
    });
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
  function begin(id) { roundId = id; seen.clear(); cancelClips(); }
  function event(item) {
    if (item.demo || item.roundId !== roundId || !item.eventId || seen.has(item.eventId)) return;
    seen.add(item.eventId);
    clip('effects', effects[item.type]);
    clip('voice', calls[item.type === 'HU' && item.selfDraw ? 'SELF_DRAW' : item.type]);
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
  const unroute = router.afterEach(() => { cancelClips(); music(); });
  document.addEventListener('pointerdown', activate, true);
  document.addEventListener('pointerup', activate, true);
  document.addEventListener('keydown', activate, true);
  document.addEventListener('click', click, true);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', pageHidden);
  window.addEventListener('pageshow', visibility);
  return {
    begin, event, select, settle, cancelClips,
    inspect: () => ({ unlocked: gesture, context: context?.state, music: playing, error, seen: seen.size,
      tracks: Array.from(tracks, ([name,audio]) => ({ name, paused:audio.paused, time:audio.currentTime, volume:audio.volume })),
      active: Object.fromEntries(Object.entries(active).map(([name, sources]) => [name, sources.size])), cached: [...clips.keys()],
      samples: [...samples] }),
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
