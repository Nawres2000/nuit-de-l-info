// "Bandit manchot" recommender — a multi-armed bandit with Thompson sampling.
// The casino slot machine ("one-armed bandit") gave its name to this classic
// reinforcement-learning algorithm: we use it for real to personalise the
// Wheel of Time. Each room is an arm; a "J'aime" is a success, a "Bof" a failure.
// Runs 100% in the browser; learning stays on the visitor's device.

/** Standard normal via Box-Muller. */
function randn(rng) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Gamma(k, 1) sampler (Marsaglia & Tsang), k > 0. */
export function sampleGamma(k, rng = Math.random) {
  if (k < 1) return sampleGamma(k + 1, rng) * Math.pow(rng(), 1 / k);
  const d = k - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x;
    let v;
    do {
      x = randn(rng);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

export function sampleBeta(a, b, rng = Math.random) {
  const x = sampleGamma(a, rng);
  const y = sampleGamma(b, rng);
  return x / (x + y);
}

export function params(bandit, arm) {
  return bandit[arm] || { a: 1, b: 1 }; // uniform prior
}

/** Expected probability that the visitor enjoys this arm. */
export function expectation(bandit, arm) {
  const { a, b } = params(bandit, arm);
  return a / (a + b);
}

/**
 * Thompson sampling: draw one sample per arm from its Beta posterior and pick
 * the best. Balances exploration (uncertain rooms) and exploitation (liked rooms).
 */
export function choose(bandit, arms, rng = Math.random) {
  let best = null;
  const draws = {};
  for (const arm of arms) {
    const { a, b } = params(bandit, arm);
    draws[arm] = sampleBeta(a, b, rng);
    if (!best || draws[arm] > draws[best]) best = arm;
  }
  return { arm: best, draws };
}

/** Bayesian update after feedback. Returns a new bandit object. */
export function update(bandit, arm, success) {
  const { a, b } = params(bandit, arm);
  return { ...bandit, [arm]: success ? { a: a + 1, b } : { a, b: b + 1 } };
}
