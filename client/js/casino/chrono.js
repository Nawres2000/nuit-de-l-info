// "Pari Chrono": a probability game with a calibrated bluffing croupier.
// Ada, the AI croupier, announces a hint with a confidence p and is right
// with probability p exactly. Over time the visitor discovers that a
// well-calibrated "70 % sure" means "wrong 3 times out of 10" — the very
// lesson our copilot applies when it shows its uncertainty.

export const QUESTIONS = [
  {
    id: 'reality',
    ask: (ex) => `« ${ex.title} » : réalité déjà advenue, ou souvenir du futur ?`,
    options: [
      { value: 'histoire', label: 'Réalité (avant 2027)' },
      { value: 'futur', label: 'Souvenir du futur' }
    ],
    truth: (ex) => ex.kind
  },
  {
    id: 'before2016',
    ask: (ex) => `« ${ex.title} » : avant ou après 2016 ?`,
    options: [
      { value: 'avant', label: 'Avant 2016' },
      { value: 'apres', label: '2016 ou après' }
    ],
    truth: (ex) => (ex.year < 2016 ? 'avant' : 'apres')
  }
];

/** Build a round. rng is injectable for tests. */
export function makeRound(exhibits, rng = Math.random) {
  const ex = exhibits[Math.floor(rng() * exhibits.length)];
  const question = QUESTIONS[Math.floor(rng() * QUESTIONS.length)];
  const truth = question.truth(ex);
  // Ada picks a confidence between 55 % and 95 %, then is right with that probability.
  const confidence = Math.round((0.55 + rng() * 0.4) * 20) / 20;
  const honest = rng() < confidence;
  const wrong = question.options.find((o) => o.value !== truth).value;
  const hint = honest ? truth : wrong;
  return { ex, question, truth, hint, confidence, honest };
}

export function resolveBet(round, choice, stake) {
  const won = choice === round.truth;
  return { won, delta: won ? stake : -stake };
}

/** Calibration report for Ada: announced vs observed accuracy. */
export function calibration(ada) {
  if (!ada.calls) return null;
  return {
    announced: Math.round((ada.sumConfidence / ada.calls) * 100),
    observed: Math.round((ada.correct / ada.calls) * 100),
    calls: ada.calls
  };
}

export const ADA_LINES = {
  high: ['Je mettrais ma cravate en jeu.', 'Mes circuits sont formels.', 'Faites-moi confiance… ou pas.'],
  mid: ['J’ai un pressentiment.', 'Mes données penchent par là.', 'Je ne suis pas certaine, mais…'],
  low: ['Honnêtement, c’est presque pile ou face.', 'Je bluffe peut-être.', 'Mon intuition est fragile.']
};

export function adaLine(confidence, rng = Math.random) {
  const pool = confidence >= 0.85 ? ADA_LINES.high : confidence >= 0.7 ? ADA_LINES.mid : ADA_LINES.low;
  return pool[Math.floor(rng() * pool.length)];
}
