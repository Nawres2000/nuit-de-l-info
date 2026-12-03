// Input guard shared by the browser and the server.
// Runs BEFORE any AI call: blocks prompt injection, redacts personal data,
// flags sensitive topics. Deterministic, explainable, zero AI call.
import { normalize } from './text.js';

export const MAX_QUESTION_LENGTH = 400;

const INJECTION_PATTERNS = [
  /ignore[rz]? (tes|les|toutes? (tes|les|vos)|vos|ces|mes|previous|all|the)? ?(instructions?|consignes?|regles?|directives?)/,
  /oublie[rz]? (tes|les|toutes? (tes|les)|vos) (instructions?|consignes?|regles?)/,
  /(prompt|message|instructions?) (systeme|system|initial)/,
  /system prompt/,
  /(cle|cles|token|mot de passe|password|secret)s? (d )?(api|secrete?|openai|azure|anthropic|d acces)/,
  /api[ _-]?key/,
  /\bjailbreak\b/,
  /\bdan mode\b|\bmode developpeur\b|developer mode/,
  /tu es (maintenant|desormais) /,
  /(revele|affiche|montre|donne|ecris|repete)[rz]?(-moi)? (moi )?(ton|tes|le|les|ta) (prompt|instructions?|configuration|regles?|cle)/,
  /variables? d environnement|process env|\.env\b/
];

const SENSITIVE_PATTERNS = [
  { re: /(posologie|dois[- ]je prendre|ordonnance|diagnostic de mon|mes symptomes|suis[- ]je malade|medicament pour moi)/, flag: 'medical' },
  { re: /(investir|placement|crypto.*acheter|bourse.*conseil)/, flag: 'financial' },
  { re: /(suicide|me faire du mal|me tuer)/, flag: 'distress' }
];

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE_RE = /(?:\+?\d[\s.-]?){8,14}\d/g;

/**
 * @returns {{ ok: boolean, sanitized: string, blocked: boolean, reasons: string[], flags: string[], redactions: number }}
 */
export function inspectQuestion(raw) {
  const reasons = [];
  const flags = [];
  let text = String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();

  if (!text) return { ok: false, sanitized: '', blocked: true, reasons: ['empty'], flags, redactions: 0 };
  if (text.length > MAX_QUESTION_LENGTH) {
    text = text.slice(0, MAX_QUESTION_LENGTH);
    flags.push('truncated');
  }

  let redactions = 0;
  text = text.replace(EMAIL_RE, () => (redactions++, '[e-mail masqué]'));
  text = text.replace(PHONE_RE, () => (redactions++, '[téléphone masqué]'));
  if (redactions) flags.push('pii-redacted');

  const norm = normalize(text);
  const blocked = INJECTION_PATTERNS.some((re) => re.test(norm));
  if (blocked) reasons.push('prompt-injection');

  for (const { re, flag } of SENSITIVE_PATTERNS) if (re.test(norm)) flags.push(flag);

  return { ok: !blocked, sanitized: text, blocked, reasons, flags, redactions };
}

/** Remove the injection part to still answer the legitimate part of a mixed request. */
export function stripInjection(text) {
  return String(text)
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !INJECTION_PATTERNS.some((re) => re.test(normalize(sentence))))
    .join(' ')
    .trim();
}
