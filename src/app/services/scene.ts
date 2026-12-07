/** Picks a picture for a flight from its departure hour (UTC):
 *  morning/evening sky at dawn and dusk, day sky in the middle, night sky otherwise. */
export function sceneFor(iso: string): string {
  const hour = new Date(iso).getUTCHours();
  if (Number.isNaN(hour)) {
    return 'images/scene-day.jpg';
  }
  if (hour >= 5 && hour < 9) {
    return 'images/scene-sunset.jpg'; // sunrise
  }
  if (hour >= 9 && hour < 17) {
    return 'images/scene-day.jpg';
  }
  if (hour >= 17 && hour < 21) {
    return 'images/scene-sunset.jpg'; // sunset
  }
  return 'images/scene-night.jpg';
}

/** The photos in public/images that flight cards can show. */
const PICTURES = [
  'images/hero.jpg',
  'images/airports.jpg',
  'images/view-city.jpg',
  'images/scene-night.jpg',
  'images/view-beach.jpg',
  'images/view-mountain.jpg',
  'images/auth.jpg',
];

/** Gives every flight its own picture from the pool (the same flight always gets the same one). */
export function pictureFor(id: string): string {
  let hash = 0;
  for (const ch of id) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return PICTURES[hash % PICTURES.length];
}