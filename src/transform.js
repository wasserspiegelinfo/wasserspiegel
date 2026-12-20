function run(input) {
  const waterLevel = input && input.water_level;
  const observations =
    waterLevel && Array.isArray(waterLevel.observations)
      ? waterLevel.observations
      : null;

  if (!observations || observations.length <= 240) {
    return input;
  }

  const byHour = new Map();
  for (const observation of observations) {
    if (!observation || !observation.timestamp) continue;
    const timestamp = Date.parse(observation.timestamp);
    if (!Number.isFinite(timestamp)) continue;
    byHour.set(Math.floor(timestamp / 3600000), observation);
  }

  waterLevel.observations = Array.from(byHour.values()).sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)
  );
  return input;
}
