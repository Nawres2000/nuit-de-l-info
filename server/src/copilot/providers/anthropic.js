// Claude provider, via the official Anthropic SDK (loaded lazily so the
// server still starts, in degraded mode, if the optional dependency is absent).
import { config } from '../../config.js';

let clientPromise = null;

async function getClient() {
  if (!clientPromise) {
    clientPromise = import('@anthropic-ai/sdk').then(({ default: Anthropic }) => ({
      Anthropic,
      client: new Anthropic({
        apiKey: config.secrets.anthropicKey,
        timeout: config.copilot.timeoutMs,
        maxRetries: 1
      })
    }));
  }
  return clientPromise;
}

export const anthropicProvider = {
  name: 'anthropic',
  isConfigured: () => Boolean(config.secrets.anthropicKey),
  async complete({ system, user, signal }) {
    const { client } = await getClient();
    const params = {
      model: config.copilot.model,
      max_tokens: 4000,
      system,
      output_config: { effort: config.copilot.effort },
      messages: [{ role: 'user', content: user }]
    };
    if (config.copilot.fallbacks) {
      // Server-side fallback: if the model declines, the API retries on a suitable model.
      params.betas = ['server-side-fallback-2026-07-01'];
      params.fallbacks = 'default';
    }
    const response = await client.beta.messages.create(params, { signal });
    if (response.stop_reason === 'refusal') {
      const err = new Error('Le modèle a refusé de répondre.');
      err.code = 'refusal';
      throw err;
    }
    const text = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('');
    return { text, model: response.model, usage: response.usage };
  }
};
