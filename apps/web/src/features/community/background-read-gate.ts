import { ApiError } from '../../services/api-error';

// No successful response cache; only concurrent requests and 429 cooldowns.
// A session change invalidates all entries, including pending flights.
export function retryDelayMs(seconds: number | null): number {
  if (seconds === null || !Number.isSafeInteger(seconds) || seconds < 0) return 60_000;
  return Math.max(1_000, Math.min(Number.MAX_SAFE_INTEGER / 2, seconds * 1000));
}
export function isBackgroundRead(path: string): boolean {
  return path === '/me/profile' || path === '/me/notifications/unread-count';
}
type Entry = { flight?: Promise<unknown>; until?: number };
export class BackgroundReadGate {
  private scope: string | null = null;
  private entries = new Map<string, Entry>();
  constructor(private readonly now: () => number = Date.now) {}
  reset(): void { this.scope = null; this.entries.clear(); }
  async run(scope: string, path: string, load: () => Promise<unknown>): Promise<unknown> {
    if (!isBackgroundRead(path)) return load();
    if (this.scope !== scope) { this.reset(); this.scope = scope; }
    const current = this.entries.get(path);
    if (current?.flight) return current.flight;
    const now = this.now();
    if (current?.until !== undefined && current.until > now) {
      const remaining = Math.ceil((current.until - now) / 1000);
      throw new ApiError({status:429, code:'RATE_LIMIT_EXCEEDED', message:`Quá nhiều yêu cầu. Vui lòng thử lại sau ${remaining} giây.`, retryAfter:remaining});
    }
    const entry: Entry = {};
    this.entries.set(path, entry);
    const flight = Promise.resolve().then(load).then(value => {
      if (this.entries.get(path) === entry) this.entries.delete(path);
      return value;
    }, (error: unknown) => {
      if (this.entries.get(path) === entry) {
        if (error instanceof ApiError && error.status === 429) {
          delete entry.flight;
          entry.until = this.now() + retryDelayMs(error.retryAfter);
        } else this.entries.delete(path);
      }
      throw error;
    });
    entry.flight = flight;
    return flight;
  }
}
