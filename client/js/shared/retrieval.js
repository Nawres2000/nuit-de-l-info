// BM25 retrieval over the museum collection, shared by the browser (offline /
// degraded mode) and the Node server (RAG context for the LLM).
import { normalize, tokenize, stem } from './text.js';

// Query expansion: everyday words -> words used in the exhibit sheets.
const SYNONYMS = {
  medecine: ['sante', 'soin', 'maladie'],
  soigner: ['sante', 'traitement', 'maladie'],
  sante: ['maladie', 'vaccin', 'soin'],
  docteur: ['sante', 'medecine'],
  virus: ['vaccin', 'pandemie', 'covid'],
  covid: ['vaccin', 'arn', 'pandemie'],
  gene: ['adn', 'genetique', 'crispr'],
  adn: ['genetique', 'crispr', 'gene'],
  cosmos: ['espace', 'galaxie', 'telescope'],
  univers: ['espace', 'galaxie', 'telescope', 'trou'],
  etoile: ['espace', 'galaxie', 'telescope'],
  planete: ['mars', 'climat', 'terre'],
  photo: ['image', 'telescope'],
  photographie: ['image', 'photo', 'telescope'],
  photographier: ['image', 'photo', 'telescope'],
  robot: ['sonde', 'helicoptere', 'atterrisseur'],
  ia: ['intelligence', 'artificielle', 'modele'],
  intelligence: ['ia', 'artificielle'],
  ordinateur: ['numerique', 'programmation', 'informatique'],
  informatique: ['numerique', 'ordinateur', 'programmation'],
  climat: ['rechauffement', 'carbone', 'planete'],
  ecologie: ['climat', 'environnement', 'biodiversite', 'recyclage'],
  pollution: ['plastique', 'carbone', 'ocean'],
  energie: ['electricite', 'solaire', 'fusion', 'batterie'],
  electricite: ['energie', 'solaire', 'batterie'],
  handicap: ['accessibilite', 'paralysie', 'sourd', 'inclusion'],
  sourd: ['langue', 'signe', 'accessibilite'],
  enfant: ['ecole', 'education'],
  ecole: ['education', 'eleve', 'apprendre'],
  futur: ['2046', 'souvenir'],
  lune: ['lunaire', 'base'],
  dechet: ['recyclage', 'plastique', 'reparation']
};

// Index synonyms by stemmed key so they match tokenized queries.
const SYN = Object.fromEntries(Object.entries(SYNONYMS).map(([k, v]) => [stem(k), v]));

const ROOM_HINTS = {
  sante: ['sante', 'medecin', 'medical', 'maladie', 'soin', 'vaccin', 'soigner', 'hopital'],
  espace: ['espace', 'cosmo', 'astro', 'planet', 'spatial', 'univer', 'galax', 'etoile'],
  planete: ['climat', 'ecolog', 'environnement', 'planete', 'biodiversit', 'ocean', 'nature'],
  numerique: ['numerique', 'informatique', 'ordinateur', 'ia', 'intelligence', 'internet', 'code'],
  energie: ['energie', 'electricit', 'matiere', 'physique', 'nucleaire'],
  societe: ['societe', 'commun', 'inclusion', 'citoyen', 'loi', 'cooperation', 'social']
};

const FIELD_WEIGHTS = { title: 3, tags: 2.5, summary: 1.5, simple: 1, details: 1, impact: 0.6, who: 0.8 };

export function buildIndex(exhibits, rooms = []) {
  const roomNames = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const docs = exhibits.map((ex) => {
    const tf = new Map();
    let length = 0;
    for (const [field, weight] of Object.entries(FIELD_WEIGHTS)) {
      const value = Array.isArray(ex[field]) ? ex[field].join(' ') : ex[field];
      for (const term of tokenize(value)) {
        tf.set(term, (tf.get(term) || 0) + weight);
        length += weight;
      }
    }
    for (const term of tokenize(`${roomNames[ex.room] || ''} ${ex.year} ${ex.kind === 'futur' ? 'futur souvenir fiction' : 'histoire reel'}`)) {
      tf.set(term, (tf.get(term) || 0) + 0.5);
      length += 0.5;
    }
    return { ex, tf, length };
  });
  const df = new Map();
  for (const d of docs) for (const term of d.tf.keys()) df.set(term, (df.get(term) || 0) + 1);
  const avgLength = docs.reduce((s, d) => s + d.length, 0) / Math.max(docs.length, 1);
  return { docs, df, avgLength, n: docs.length };
}

export function expandQuery(question) {
  // Years are handled by detectIntent, not as plain words.
  const terms = tokenize(question).filter((t) => !/^\d+$/.test(t));
  const expanded = new Map(terms.map((t) => [t, 1]));
  for (const t of terms) {
    for (const syn of SYN[t] || []) {
      for (const s of tokenize(syn)) if (!expanded.has(s)) expanded.set(s, 0.5);
    }
  }
  return expanded;
}

/** Detect explicit signals in the question: year, room, fiction/reality. */
export function detectIntent(question) {
  const norm = normalize(question);
  const yearMatch = norm.match(/\b(20[0-4]\d)\b/);
  const rooms = Object.entries(ROOM_HINTS)
    .filter(([, hints]) => hints.some((h) => new RegExp(`\\b${h}`).test(norm)))
    .map(([id]) => id);
  return {
    year: yearMatch ? Number(yearMatch[1]) : null,
    rooms,
    wantsFuture: /\b(futur|2046|souvenir|fiction|demain|avenir)\b/.test(norm),
    wantsTour: /\b(parcours|visite|itineraire|programme|minutes?)\b/.test(norm),
    wantsSimple: /\b(simple|simplement|enfant|facile|petit)\b/.test(norm)
  };
}

const K1 = 1.4;
const B = 0.75;

/**
 * Search the collection.
 * @returns {{ results: Array<{ex, score, relevance}>, intent, best: number }}
 * relevance is a 0..1 confidence-like score derived from the BM25 score.
 */
export function search(index, question, { limit = 4 } = {}) {
  const query = expandQuery(question);
  const intent = detectIntent(question);
  const originalTerms = tokenize(question).filter((t) => !/^\d+$/.test(t));
  const scored = index.docs.map((d) => {
    let score = 0;
    const matched = new Set();
    for (const [term, qWeight] of query) {
      const f = d.tf.get(term);
      if (!f) continue;
      matched.add(term);
      const df = index.df.get(term) || 0;
      const idf = Math.log(1 + (index.n - df + 0.5) / (df + 0.5));
      score += qWeight * idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.length) / index.avgLength)));
    }
    // Coverage: share of the visitor's own words (or their synonyms) found in the sheet.
    const covered = originalTerms.filter((t) => matched.has(t) || (SYN[t] || []).some((s) => tokenize(s).some((x) => matched.has(x)))).length;
    const coverage = originalTerms.length ? covered / originalTerms.length : 1;
    // A year alone is strong evidence only if the question has no other content.
    if (intent.year && d.ex.year === intent.year) score += !originalTerms.length ? 6 : score > 0 ? 3 : 0.8;
    if (intent.rooms.includes(d.ex.room)) score += 1.2;
    if (intent.wantsFuture && d.ex.kind === 'futur') score += 0.6;
    return { ex: d.ex, score, coverage };
  });
  scored.sort((a, b) => b.score - a.score || a.ex.year - b.ex.year);
  const top = scored[0]?.score || 0;
  const results = scored
    .filter((r) => r.score > 0 && r.score >= top * 0.45)
    .slice(0, limit)
    .map((r) => {
      const base = r.score / (r.score + 6);
      const relevance = base * Math.sqrt(Math.max(r.coverage, intent.year || intent.rooms.length ? 0.5 : 0));
      return { ex: r.ex, score: r.score, relevance: Number(relevance.toFixed(2)) };
    })
    .sort((a, b) => b.relevance - a.relevance);
  return { results, intent, best: results[0]?.relevance ?? 0 };
}

/** Map a relevance score to a human confidence level. */
export function confidenceFromRelevance(relevance) {
  if (relevance >= 0.55) return 'haute';
  if (relevance >= 0.35) return 'moyenne';
  return 'faible';
}

export const RELEVANCE_THRESHOLD = 0.25;
