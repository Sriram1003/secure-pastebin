export type TimeUnit = 1 | 60 | 3600 | 86400;

export function toTtlSeconds(amount: string, unit: TimeUnit): number | undefined {
  if (amount === '') return undefined;
  if (!/^\d+$/.test(amount)) throw new Error('Enter a whole-number expiry duration.');
  const seconds = Number(amount) * unit;
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 2_147_483_647) {
    throw new Error('Expiry must be between 1 second and 2,147,483,647 seconds.');
  }
  return seconds;
}
