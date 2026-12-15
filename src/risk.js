// Compara o rendimento com a média ponderada da consulta.
export function getRisk(km, liters, trips, average) {
  if (!Number.isFinite(km) || !Number.isFinite(liters) || liters <= 0 || trips < 3 || !Number.isFinite(average) || average <= 0) return 'unknown';
  const ratio = (km / liters) / average;
  if (ratio < 0.8) return 'high';
  if (ratio < 1) return 'medium';
  return 'low';
}
