const renamed = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
};

function offsetOf(tz, now) {
  const name = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(now)
    .find((p) => p.type === 'timeZoneName').value;
  const m = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  return { label: m ? name : 'GMT+00:00', minutes: m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0 };
}

export function timezoneOptions(current) {
  const now = new Date();
  const names = new Set(['UTC', ...Intl.supportedValuesOf('timeZone').map((tz) => renamed[tz] || tz)]);
  if (current) names.add(current);
  return [...names]
    .map((tz) => {
      const { label, minutes } = offsetOf(tz, now);
      return { value: tz, label: `(${label}) ${tz.replaceAll('_', ' ')}`, minutes };
    })
    .sort((a, b) => a.minutes - b.minutes || a.value.localeCompare(b.value))
    .map(({ value, label }) => ({ value, label }));
}
