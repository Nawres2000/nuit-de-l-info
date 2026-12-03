// Local-only visitor state (localStorage). Nothing is sent to any server.
const KEY = 'musee2046:v1';

const DEFAULT_STATE = {
  visited: [], // exhibit ids already opened
  liked: [], // exhibit ids marked "J'aime"
  tokens: 10, // "Jetons de Curiosité" (no real value, cannot be bought)
  avatar: '🎩',
  secretUnlocked: false,
  toursDone: [],
  bandit: {}, // room -> { a, b } Beta parameters
  ada: { calls: 0, correct: 0, sumConfidence: 0 }, // calibration of the croupier
  prefs: { fontScale: 1, contrast: false, dyslexia: false, reduceMotion: false, theme: 'auto', level: 'standard', noAI: false }
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULT_STATE, ...raw, prefs: { ...DEFAULT_STATE.prefs, ...(raw.prefs || {}) }, ada: { ...DEFAULT_STATE.ada, ...(raw.ada || {}) } };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

const state = load();
const listeners = new Set();

export const store = {
  get: () => state,
  update(mutator) {
    mutator(state);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* private mode: keep in memory */
    }
    for (const l of listeners) l(state);
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  reset() {
    localStorage.removeItem(KEY);
    location.reload();
  }
};

/** Mark an exhibit as visited; first visit earns a token. Returns true if new. */
export function visit(id) {
  if (state.visited.includes(id)) return false;
  store.update((s) => {
    s.visited.push(id);
    s.tokens += 1;
  });
  return true;
}
