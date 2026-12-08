export const NOVA_LOCAL_SELECTIONS = [
  'AUTO',
  'OLLAMA'
] as const;

export type NovaLocalSelection =
  typeof NOVA_LOCAL_SELECTIONS[number];

export function novaChatStatus(
  available: boolean,
  history: boolean
) {
  return {
    available,
    history,
    providers: [
      {
        id: 'AUTO',
        model: null,
        available
      },
      {
        id: 'OLLAMA',
        model: 'qwen3:8b',
        available
      },
      {
        id: 'GROQ',
        model: null,
        available: false
      },
      {
        id: 'GEMINI',
        model: null,
        available: false
      },
      {
        id: 'CLOUDFLARE',
        model: null,
        available: false
      }
    ]
  };
}

export function novaChatMetadata(
  selection: NovaLocalSelection
) {
  return Object.freeze({
    selection,
    provider: 'OLLAMA' as const,
    model: 'qwen3:8b'
  });
}