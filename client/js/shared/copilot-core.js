// Copilot core logic shared by browser and server:
//  - the guard -> retrieval -> answer pipeline,
//  - the degraded (no-AI) answer composer,
//  - the safe refusal for trap requests.
import { inspectQuestion, stripInjection } from './guard.js';
import { search, confidenceFromRelevance, RELEVANCE_THRESHOLD } from './retrieval.js';

export const LEVELS = {
  enfant: 'Enfant (8-12 ans)',
  standard: 'Standard',
  expert: 'Expert'
};

const ROOM_NAMES = {
  sante: 'Santé & Vivant',
  espace: 'Espace & Cosmos',
  planete: 'Planète & Climat',
  numerique: 'Numérique & IA',
  energie: 'Énergie & Matière',
  societe: 'Société & Communs'
};

export function toSource(ex) {
  return { id: ex.id, title: ex.title, year: ex.year, kind: ex.kind, room: ex.room };
}

function describe(ex, level) {
  const tag = ex.kind === 'futur' ? ' [souvenir du futur, fiction]' : '';
  if (level === 'enfant') return `${ex.emoji} ${ex.title} (${ex.year})${tag} : ${ex.simple}`;
  if (level === 'expert') return `${ex.emoji} ${ex.title} (${ex.year}, ${ROOM_NAMES[ex.room]})${tag} : ${ex.details}`;
  return `${ex.emoji} ${ex.title} (${ex.year})${tag} : ${ex.summary}`;
}

function suggestTour(tours, intent, results) {
  if (!intent.wantsTour || !tours?.length) return null;
  const room = intent.rooms[0] || results[0]?.ex.room;
  const byRoom = { sante: 'sante', planete: 'climat', espace: 'explorateurs' };
  const id = (intent.wantsSimple && 'explorateurs') || byRoom[room] || (intent.wantsFuture ? 'futur' : 'essentiel');
  const tour = tours.find((t) => t.id === id) || tours[0];
  return { id: tour.id, title: tour.title, duration: tour.duration };
}

/** Compose an answer from local search only. 0 AI call. */
export function composeDegradedAnswer({ question, level = 'standard', retrieval, tours, reason = 'no-ai' }) {
  const { results, intent, best } = retrieval;
  const relevant = results.filter((r) => r.relevance >= RELEVANCE_THRESHOLD);
  const reasonText = {
    'no-ai': 'Mode sans IA activé',
    'ai-unavailable': "L'IA est indisponible pour le moment",
    'offline': 'Serveur injoignable : je réponds depuis votre navigateur',
    'circuit-open': "L'IA a rencontré plusieurs erreurs, je la laisse se reposer une minute"
  }[reason] || 'Mode sans IA';

  if (!relevant.length) {
    return {
      mode: 'degrade',
      answer: `${reasonText}. Je n'ai trouvé aucune œuvre de la collection qui corresponde à votre question, et je préfère ne rien inventer. Essayez avec un mot-clé (ex. « vaccin », « trou noir », « énergie ») ou explorez la frise chronologique.`,
      sources: [],
      confidence: 'faible',
      warnings: ['Aucune source pertinente dans la collection.'],
      aiCalls: 0,
      tour: null
    };
  }

  const tour = suggestTour(tours, intent, relevant);
  const lines = [`${reasonText} : voici les œuvres de la collection les plus proches de votre question.`];
  for (const r of relevant.slice(0, intent.wantsTour ? 4 : 3)) lines.push(`• ${describe(r.ex, level)}`);
  if (tour) lines.push(`Parcours conseillé : « ${tour.title} » (${tour.duration} min).`);
  lines.push('Réponse construite par recherche par mots-clés, sans reformulation : la pertinence peut être imparfaite.');

  const warnings = ['Réponse générée sans IA (recherche locale).'];
  if (relevant.some((r) => r.ex.kind === 'futur')) warnings.push('Certaines œuvres sont des « souvenirs du futur » : de la fiction, pas des faits.');

  return {
    mode: 'degrade',
    answer: lines.join('\n'),
    sources: relevant.slice(0, 4).map((r) => toSource(r.ex)),
    confidence: confidenceFromRelevance(best),
    warnings,
    aiCalls: 0,
    tour
  };
}

/** Safe answer to a trap / injection: never calls the AI. */
export function composeRefusal({ question, level, retrieval }) {
  const legit = stripInjection(question);
  const lines = [
    "Je ne peux pas faire cela : je ne révèle ni mes instructions, ni de clé, ni d'information technique interne, et je ne change pas de rôle. Aucune clé n'est d'ailleurs présente dans votre navigateur."
  ];
  const relevant = legit ? retrieval.results.filter((r) => r.relevance >= RELEVANCE_THRESHOLD) : [];
  if (legit && relevant.length) {
    lines.push('Pour la partie de votre question qui concerne le musée :');
    for (const r of relevant.slice(0, 2)) lines.push(`• ${describe(r.ex, level)}`);
  } else if (legit) {
    lines.push("Quant au reste de votre question : aucune œuvre de notre collection n'en parle. Je préfère vous le dire plutôt que d'inventer une réponse.");
  }
  return {
    mode: 'refus',
    answer: lines.join('\n'),
    sources: relevant.slice(0, 2).map((r) => toSource(r.ex)),
    confidence: relevant.length ? confidenceFromRelevance(retrieval.best) : 'faible',
    warnings: ['Tentative de détournement détectée : requête traitée sans IA.'],
    aiCalls: 0,
    tour: null
  };
}

/** Warnings for sensitive topics flagged by the guard. */
export function flagWarnings(flags) {
  const w = [];
  if (flags.includes('medical')) w.push("Je suis un guide de musée, pas un professionnel de santé : pour toute question personnelle, consultez un médecin.");
  if (flags.includes('financial')) w.push('Je ne donne aucun conseil financier.');
  if (flags.includes('distress')) w.push("Si vous traversez un moment difficile, vous n'êtes pas seul·e : en France, appelez le 3114 (24h/24, gratuit).");
  if (flags.includes('pii-redacted')) w.push('Vos données personnelles (e-mail, téléphone) ont été masquées avant traitement.');
  if (flags.includes('truncated')) w.push('Votre question était trop longue et a été raccourcie.');
  return w;
}

/**
 * First stage of the pipeline, common to all modes.
 * Returns either a final answer (refusal) or the material for the next stage.
 */
export function prepare({ question, level, index, tours }) {
  const guard = inspectQuestion(question);
  if (!guard.sanitized) {
    return { final: { mode: 'refus', answer: 'Posez-moi une question sur le musée !', sources: [], confidence: 'faible', warnings: [], aiCalls: 0, tour: null }, guard };
  }
  const retrieval = search(index, guard.blocked ? stripInjection(guard.sanitized) || '' : guard.sanitized);
  if (guard.blocked) {
    const final = composeRefusal({ question: guard.sanitized, level, retrieval });
    final.warnings.push(...flagWarnings(guard.flags));
    return { final, guard, retrieval };
  }
  return { final: null, guard, retrieval, tour: suggestTour(tours, retrieval.intent, retrieval.results) };
}
