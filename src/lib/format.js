export const num = (n) => (n == null ? '–' : n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : n.toLocaleString('en-US'));

export function duration(s) {
  if (s == null) return '–';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function ago(date) {
  if (!date) return 'never';
  const s = Math.round((Date.now() - new Date(date)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} days ago`;
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export function countryName(code) {
  if (!code || code === 'Unknown') return 'Unknown';
  try {
    return regionNames.of(code) || code;
  } catch {
    return code;
  }
}
