export function crossingOdometerError(crossings, start, end) {
  const outsideTrip = crossings.find(({ odometer }) =>
    odometer != null && odometer !== "" &&
    ((start !== "" && Number(odometer) < Number(start)) ||
      (end !== "" && Number(odometer) > Number(end))));
  return outsideTrip
    ? `Border crossing odometer (${outsideTrip.odometer}) must be within the trip’s odometer readings.`
    : "";
}

export function summarizeJurisdictions(crossings, startingJurisdiction, start, end) {
  const recorded = crossings.filter(({ odometer }) => odometer != null)
    .sort((a, b) => a.odometer - b.odometer);
  if (start === "" || recorded.length === 0) return [];

  let previousOdometer = Number(start);
  let previousJurisdiction = startingJurisdiction;
  const summary = recorded.map(({ odometer, jurisdiction }) => {
    const segment = { jurisdiction: previousJurisdiction, miles: (odometer - previousOdometer).toFixed(1) };
    previousOdometer = odometer;
    previousJurisdiction = jurisdiction;
    return segment;
  });
  if (end !== "") {
    summary.push({ jurisdiction: previousJurisdiction, miles: (Number(end) - previousOdometer).toFixed(1) });
  }
  return summary;
}
