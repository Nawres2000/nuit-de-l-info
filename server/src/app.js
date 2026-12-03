// HTTP application: API routes + static front-end.
import path from 'node:path';
import { config, CLIENT_DIR, ROOT, publicCopilotConfig } from './config.js';
import { exhibits, rooms, tours } from './data.js';
import { createCopilotService } from './copilot/service.js';
import { SYSTEM_PROMPT } from './copilot/prompt.js';
import { MAX_QUESTION_LENGTH } from '../../client/js/shared/guard.js';
import { sendJson, readJsonBody, createRateLimiter, createStaticHandler, clientIp } from './http.js';

export function createApp({ copilot = createCopilotService(), rateLimit = config.copilot.rateLimitPerMin } = {}) {
  const serveStatic = createStaticHandler(CLIENT_DIR);
  // Side projects served alongside the museum (same layout as the static build).
  const mounts = [
    ['/litha/', createStaticHandler(path.join(ROOT, 'packages', 'litha-coffee-loader'))],
    ['/pitch/', createStaticHandler(path.join(ROOT, 'pitch'))]
  ];
  const limiter = createRateLimiter({ limit: rateLimit });

  const routes = {
    'GET /api/health': (req, res) => sendJson(res, 200, { ok: true, copilot: copilot.status(), exhibits: exhibits.length }),

    'GET /api/exhibits': (req, res) => sendJson(res, 200, { exhibits, rooms, tours }, { 'Cache-Control': 'public, max-age=300' }),

    'GET /api/copilot/info': (req, res) =>
      sendJson(res, 200, {
        name: 'Mnémo',
        status: copilot.status(),
        config: publicCopilotConfig(),
        aiCallsPerQuestion: { max: 1, refusal: 0, degraded: 0, cached: 0, outOfScope: 0 },
        dataSent: [
          'Votre question, après masquage automatique des e-mails et numéros de téléphone',
          'Le niveau choisi (enfant, standard ou expert)',
          `Au plus ${config.copilot.maxSources} fiches d'œuvres du musée sélectionnées par recherche locale`,
          'Les consignes fixes du copilote (prompt système, visible ci-dessous)'
        ],
        dataNeverSent: ['Votre adresse IP ou identité', "L'historique de vos questions", 'Vos jetons, avatar ou préférences', 'Aucun cookie, aucun traceur'],
        limits: [
          'Mnémo ne connaît que les ~40 œuvres de la collection : il ne répond pas aux questions hors musée.',
          'Les « souvenirs du futur » (2027-2046) sont de la fiction, signalée comme telle.',
          "Une IA peut se tromper : la confiance affichée combine l'avis du modèle et la pertinence de la recherche, en retenant le plus prudent.",
          "Pas de mémoire de conversation : chaque question est traitée seule (sobriété et vie privée).",
          `Questions limitées à ${MAX_QUESTION_LENGTH} caractères et ${config.copilot.rateLimitPerMin} questions par minute.`,
          'Pas de conseil médical, juridique ou financier.'
        ],
        systemPrompt: SYSTEM_PROMPT,
        stats: copilot.getStats()
      }),

    'POST /api/copilot': async (req, res) => {
      const rl = limiter(clientIp(req));
      if (!rl.allowed) {
        return sendJson(res, 429, { error: 'Trop de questions, patientez un instant.', retryAfter: rl.retryAfter }, { 'Retry-After': String(rl.retryAfter) });
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
      if (typeof body.question !== 'string') return sendJson(res, 400, { error: 'Le champ "question" est requis.' });
      const answer = await copilot.ask({
        question: body.question,
        level: typeof body.level === 'string' ? body.level : 'standard',
        forceDegraded: body.forceDegraded === true
      });
      return sendJson(res, 200, answer);
    }
  };

  return async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const route = routes[`${req.method} ${url.pathname}`];
    try {
      if (route) return await route(req, res);
      if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'Route inconnue' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Méthode non autorisée' });
      for (const [prefix, handler] of mounts) {
        if (url.pathname.startsWith(prefix)) return await handler(req, res, url.pathname.slice(prefix.length - 1));
      }
      if (url.pathname === '/litha' || url.pathname === '/pitch') {
        res.writeHead(301, { Location: `${url.pathname}/` });
        return res.end();
      }
      return await serveStatic(req, res, url.pathname);
    } catch (err) {
      console.error('[server] unexpected error', err);
      if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne' });
      else res.end();
    }
  };
}
