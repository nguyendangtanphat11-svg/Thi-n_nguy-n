// Seven UTC calendar days including today. End is exclusive, capped at snapshot time.
export function dashboardWindows(now: Date) {
  const end = new Date(now.getTime());
  if (!Number.isFinite(end.getTime())) throw new RangeError('Invalid dashboard date');
  const today = new Date(end); today.setUTCHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const from = new Date(today); from.setUTCDate(from.getUTCDate() - 6 + index);
    const to = new Date(from); to.setUTCDate(to.getUTCDate() + 1);
    return { day: from.toISOString().slice(0, 10), from, to: to > end ? end : to };
  });
}
