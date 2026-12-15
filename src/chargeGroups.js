export function groupCharges(charges, deviceName) {
  const groups = new Map();
  for (const charge of charges) {
    const deviceId = charge.device?.id;
    const key = deviceId || 'unknown';
    if (!groups.has(key)) groups.set(key, {
      id: 'asset:' + key, asset: deviceId ? deviceName(deviceId) : 'Ativo não identificado',
      children: [], count: 0, energy: null, latest: null
    });
    const group = groups.get(key);
    const time = Date.parse(charge.startTime);
    group.children.push({ ...charge, id: 'charge:' + (charge.id || group.count + ':' + charge.startTime), session: true });
    group.count++;
    if (Number.isFinite(charge.energyConsumedKwh) && charge.energyConsumedKwh >= 0)
      group.energy = (group.energy ?? 0) + charge.energyConsumedKwh;
    if (Number.isFinite(time) && (group.latest === null || time > group.latest)) group.latest = time;
  }
  for (const group of groups.values())
    group.children.sort((a, b) => (Date.parse(b.startTime) || 0) - (Date.parse(a.startTime) || 0));
  return [...groups.values()];
}