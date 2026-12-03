// Shared text utilities (browser + Node). No dependencies.

const STOPWORDS = new Set(
  (
    'a au aux avec ce ces cet cette dans de des du elle elles en et est etre eu il ils je la le les leur leurs lui ma mais me meme mes moi mon ne nos notre nous on ou par pas pour qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous y ' +
    'c d j l m n s t qu est sont ete ai as avons avez ont fait faire quel quelle quels quelles comment pourquoi quand combien donne donner moi peux peut pouvez dis dire explique expliquer parle parler sais savoir veux voudrais aimerais suis propose proposer proposez parcours visite minute minutes fait passe ' +
    'the of and to in is what who how why when'
  ).split(/\s+/)
);

/** Lowercase, strip accents and punctuation. */
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Very light French stemmer: enough to match plurals and common suffixes. */
export function stem(word) {
  let w = word;
  if (w.length > 5) w = w.replace(/(ements|ement|ations|ation|ments|ment)$/, '');
  if (w.length > 4) w = w.replace(/(aux)$/, 'al');
  if (w.length > 3) w = w.replace(/(es|s|x)$/, '');
  if (w.length > 4) w = w.replace(/e$/, '');
  return w;
}

/** Tokenize into stemmed, stopword-free terms. */
export function tokenize(text) {
  return normalize(text)
    .split(/[\s-]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem)
    .filter((t) => t.length > 1);
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
