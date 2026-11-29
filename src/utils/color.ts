const PALETTE = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#da77f2', '#ffa94d', '#3bc9db', '#f783ac'];
const cache: Record<string, string> = {};

export function colorFor(group: string): string {
  const g = group || 'その他';
  if (!cache[g]) cache[g] = PALETTE[Object.keys(cache).length % PALETTE.length];
  return cache[g];
}
