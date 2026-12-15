const MAX_GAP = 10 * 60000;
const RISE_LIMIT = 5;
export function tankCapacity(device) {
  const value = device?.fuelTankCapacity;
  const volume = typeof value === 'number' ? value : value?.volume;
  return Number.isFinite(volume) && volume > 0 ? volume : null;
}
export function prepareLevels(records) {
  return (records || []).map(r => ({ time: Date.parse(r.dateTime), percent: r.data }))
    .filter(r => Number.isFinite(r.time) && Number.isFinite(r.percent) && r.percent >= 0 && r.percent <= 100)
    .sort((a, b) => a.time - b.time);
}
function lowerBound(points, time) {
  let lo = 0, hi = points.length;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (points[mid].time < time) lo = mid + 1; else hi = mid; }
  return lo;
}
function at(points, time) {
  const i = lowerBound(points, time);
  if (points[i]?.time === time) return points[i].percent;
  if (!i || i >= points.length) return null;
  const a = points[i - 1], b = points[i];
  if (time - a.time > MAX_GAP || b.time - time > MAX_GAP || b.percent - a.percent > RISE_LIMIT) return null;
  return a.percent + (b.percent - a.percent) * (time - a.time) / (b.time - a.time);
}
// Estima apenas quedas com leituras próximas dos dois limites da viagem.
export function estimateTripFuel(points, capacity, start, stop) {
  if (!capacity || !Number.isFinite(start) || !Number.isFinite(stop) || stop <= start) return null;
  const first = at(points, start), last = at(points, stop);
  if (first === null || last === null || first <= last) return null;
  let minimum = first, previousTime = start;
  for (let i = lowerBound(points, start); i < points.length && points[i].time < stop; i++) {
    const point = points[i];
    if (point.time <= start) continue;
    if (point.time - previousTime > 2 * MAX_GAP || point.percent - minimum > RISE_LIMIT) return null;
    minimum = Math.min(minimum, point.percent); previousTime = point.time;
  }
  if (stop - previousTime > 2 * MAX_GAP || last - minimum > RISE_LIMIT) return null;
  return { liters: capacity * (first - last) / 100, startPercent: first, endPercent: last };
}
