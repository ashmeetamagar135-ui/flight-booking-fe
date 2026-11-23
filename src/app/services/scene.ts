/** Picks a picture for a flight from its departure hour (UTC):
 *  morning/evening sky at dawn and dusk, day sky in the middle, night sky otherwise. */
export function sceneFor(iso: string): string {
  const hour = new Date(iso).getUTCHours();
  if (Number.isNaN(hour)) {
    return 'images/scene-day.svg';
  }
  if (hour >= 5 && hour < 9) {
    return 'images/scene-sunset.svg'; // sunrise
  }
  if (hour >= 9 && hour < 17) {
    return 'images/scene-day.svg';
  }
  if (hour >= 17 && hour < 21) {
    return 'images/scene-sunset.svg'; // sunset
  }
  return 'images/scene-night.svg';
}
