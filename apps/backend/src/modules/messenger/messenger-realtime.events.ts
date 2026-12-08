// In-process notifications only. No message body, token or profile crosses this bus.
export type MessengerSignal = Readonly<{ conversationId: string; kind: 'changed' | 'typing'; typing?: boolean }>;
type Listener = (signal: MessengerSignal) => void;
const subscribers = new Map<string, Set<Listener>>();
export function subscribeMessengerUser(userId: string, listener: Listener): (() => void) | null {
  const set = subscribers.get(userId) ?? new Set<Listener>();
  if (set.size >= 4) return null;
  set.add(listener); subscribers.set(userId,set);
  return () => { set.delete(listener); if (!set.size && subscribers.get(userId)===set) subscribers.delete(userId); };
}
export function publishMessengerSignal(userIds: readonly string[], signal: MessengerSignal): void {
  for (const uid of new Set(userIds)) for (const listener of subscribers.get(uid) ?? []) {
    // Notification delivery is best effort; it must never turn a committed send into a failure.
    try { listener(signal); } catch { /* REST recovery remains authoritative. */ }
  }
}
