export type NovaMessage = { role: 'user' | 'assistant'; content: string };
type NovaHistoryRow = { id: string; title: string };
export type NovaChat = NovaHistoryRow & { messages: NovaMessage[] };

export function mergeNovaHistory(
  current: readonly NovaChat[],
  loaded: readonly NovaHistoryRow[],
  removed: ReadonlySet<string>,
): NovaChat[] {
  const currentIds = new Set(current.map(chat => chat.id));
  return [
    ...current.filter(chat => !removed.has(chat.id)),
    ...loaded
      .filter(chat => !currentIds.has(chat.id) && !removed.has(chat.id))
      .map(chat => ({ ...chat, messages: [] })),
  ];
}
