(() => {
  'use strict';

  const listeners = new Map();
  const on = (event, handler) => {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(handler);
  };
  const off = (event, handler) => {
    const set = listeners.get(event);
    if (!set) return;
    if (handler) set.delete(handler);
    else set.clear();
  };
  const emit = (event, payload) => {
    const set = listeners.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      try { handler(payload); } catch { /* keep the rest of the game running */ }
    }
  };

  const memory = new Map();
  const read = (key) => {
    if (memory.has(key)) return memory.get(key);
    try {
      const value = localStorage.getItem(key);
      memory.set(key, value);
      return value;
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    const text = value == null ? '' : String(value);
    memory.set(key, text);
    try { localStorage.setItem(key, text); } catch { /* private mode still keeps the session map */ }
  };

  const advertisement = {
    isBannerSupported: false,
    isInterstitialSupported: false,
    isRewardedSupported: true,
    on,
    off,
    addEventListener: on,
    removeEventListener: off,
    showBanner() {},
    hideBanner() {},
    showInterstitial() {
      queueMicrotask(() => {
        emit('interstitial_state_changed', 'closed');
      });
      return Promise.resolve();
    },
    showRewarded() {
      queueMicrotask(() => {
        emit('rewarded_state_changed', 'opened');
        emit('rewarded_state_changed', 'rewarded');
        emit('rewarded_state_changed', 'closed');
      });
      return Promise.resolve();
    }
  };

  window.bridge = {
    EVENT_NAME: {
      INTERSTITIAL_STATE_CHANGED: 'interstitial_state_changed',
      REWARDED_STATE_CHANGED: 'rewarded_state_changed',
      BANNER_STATE_CHANGED: 'banner_state_changed',
      PAUSE_STATE_CHANGED: 'pause_state_changed',
      AUDIO_STATE_CHANGED: 'audio_state_changed',
      VISIBILITY_STATE_CHANGED: 'visibility_state_changed'
    },
    initialize() { return Promise.resolve(); },
    isInitialized: true,
    platform: {
      id: 'meta-games',
      language: (navigator.language || 'en').slice(0, 2).toLowerCase(),
      payload: '',
      isAudioEnabled: true,
      sendMessage() { return Promise.resolve(); },
      on,
      off,
      getServerTime() { return Promise.resolve(Date.now()); }
    },
    player: {
      id: 'local',
      name: 'Player',
      isAuthorizationSupported: false,
      isAuthorized: false,
      authorizePlayer() { return Promise.resolve(); }
    },
    storage: {
      defaultType: 'local_storage',
      isSupported: true,
      isAvailable: true,
      get(keys) {
        const list = Array.isArray(keys) ? keys : [keys];
        return Promise.resolve(list.map((key) => read(String(key))));
      },
      set(keys, values) {
        const keyList = Array.isArray(keys) ? keys : [keys];
        const valueList = Array.isArray(values) ? values : [values];
        keyList.forEach((key, index) => write(String(key), valueList[index]));
        return Promise.resolve();
      },
      delete(keys) {
        const list = Array.isArray(keys) ? keys : [keys];
        list.forEach((key) => {
          memory.delete(String(key));
          try { localStorage.removeItem(String(key)); } catch { /* ignore */ }
        });
        return Promise.resolve();
      }
    },
    advertisement,
    game: {
      on,
      off,
      visibilityState: 'visible'
    },
    device: { type: 'desktop' },
    social: { isInviteFriendsSupported: false },
    leaderboards: {},
    payments: { isSupported: false },
    remoteConfig: { isSupported: false, get() { return Promise.resolve(null); } }
  };
})();
