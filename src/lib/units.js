// Distance units for trips. Old trips have no unit saved, so they count as km.
export function unitOf(trip) {
  return trip?.distanceUnit === "mi" ? "mi" : "km";
}

export function unitLabel(unit) {
  return unit === "mi" ? "miles" : "km";
}
