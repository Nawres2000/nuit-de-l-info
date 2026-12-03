// Providers speaking the OpenAI Chat Completions protocol:
// Azure OpenAI, OpenAI-compatible APIs (OpenAI, Mistral, Groq...) and local
// models through Ollama. Plain fetch, no dependency.
import { config } from '../../config.js';

function endpointFor(kind) {
  const s = config.secrets;
  if (kind === 'azure') {
    return {
      url: `${s.azureEndpoint}/openai/deployments/${encodeURIComponent(s.azureDeployment)}/chat/completions?api-version=${s.azureApiVersion}`,
      headers: { 'api-key': s.azureKey },
      configured: Boolean(s.azureEndpoint && s.azureKey && s.azureDeployment)
    };
  }
  if (kind === 'ollama') {
    return { url: `${s.ollamaBaseUrl}/chat/completions`, headers: {}, configured: true };
  }
  return {
    url: `${s.openaiBaseUrl}/chat/completions`,
    headers: { Authorization: `Bearer ${s.openaiKey}` },
    configured: Boolean(s.openaiKey)
  };
}

export function makeOpenAICompatibleProvider(kind) {
  return {
    name: kind,
    isConfigured: () => endpointFor(kind).configured,
    async complete({ system, user, signal }) {
      const { url, headers } = endpointFor(kind);
      const body = {
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        max_tokens: 600,
        temperature: 0.2
      };
      if (kind !== 'azure') body.model = config.copilot.model;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} from ${kind}`);
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      return { text: data?.choices?.[0]?.message?.content ?? '', model: data?.model || config.copilot.model, usage: data?.usage };
    }
  };
}
