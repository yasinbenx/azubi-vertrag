/** Städte für die manuelle Standortwahl (Fallback, wenn kein GPS). Leicht erweiterbar. */
export interface City {
  name: string;
  lat: number;
  lng: number;
  /** Zeitzone (zur Vorauswahl passend zum Gerät). */
  tz: string;
}

export const CITIES: City[] = [
  { name: 'Berlin', lat: 52.52, lng: 13.405, tz: 'Europe/Berlin' },
  { name: 'Hamburg', lat: 53.551, lng: 9.993, tz: 'Europe/Berlin' },
  { name: 'München', lat: 48.137, lng: 11.575, tz: 'Europe/Berlin' },
  { name: 'Köln', lat: 50.938, lng: 6.96, tz: 'Europe/Berlin' },
  { name: 'Frankfurt am Main', lat: 50.11, lng: 8.682, tz: 'Europe/Berlin' },
  { name: 'Stuttgart', lat: 48.776, lng: 9.183, tz: 'Europe/Berlin' },
  { name: 'Düsseldorf', lat: 51.227, lng: 6.774, tz: 'Europe/Berlin' },
  { name: 'Dortmund', lat: 51.514, lng: 7.468, tz: 'Europe/Berlin' },
  { name: 'Essen', lat: 51.456, lng: 7.012, tz: 'Europe/Berlin' },
  { name: 'Duisburg', lat: 51.435, lng: 6.763, tz: 'Europe/Berlin' },
  { name: 'Bremen', lat: 53.079, lng: 8.802, tz: 'Europe/Berlin' },
  { name: 'Hannover', lat: 52.375, lng: 9.732, tz: 'Europe/Berlin' },
  { name: 'Leipzig', lat: 51.34, lng: 12.375, tz: 'Europe/Berlin' },
  { name: 'Dresden', lat: 51.05, lng: 13.738, tz: 'Europe/Berlin' },
  { name: 'Nürnberg', lat: 49.452, lng: 11.077, tz: 'Europe/Berlin' },
  { name: 'Mannheim', lat: 49.487, lng: 8.466, tz: 'Europe/Berlin' },
  { name: 'Bielefeld', lat: 52.03, lng: 8.532, tz: 'Europe/Berlin' },
  { name: 'Bonn', lat: 50.737, lng: 7.098, tz: 'Europe/Berlin' },
  { name: 'Wien', lat: 48.208, lng: 16.373, tz: 'Europe/Vienna' },
  { name: 'Zürich', lat: 47.377, lng: 8.541, tz: 'Europe/Zurich' },
  { name: 'Amsterdam', lat: 52.368, lng: 4.904, tz: 'Europe/Amsterdam' },
  { name: 'Brüssel', lat: 50.85, lng: 4.352, tz: 'Europe/Brussels' },
  { name: 'Paris', lat: 48.857, lng: 2.352, tz: 'Europe/Paris' },
  { name: 'London', lat: 51.507, lng: -0.128, tz: 'Europe/London' },
  { name: 'Istanbul', lat: 41.008, lng: 28.978, tz: 'Europe/Istanbul' },
  { name: 'Ankara', lat: 39.933, lng: 32.86, tz: 'Europe/Istanbul' },
  { name: 'Sarajevo', lat: 43.856, lng: 18.413, tz: 'Europe/Sarajevo' },
  { name: 'Mekka', lat: 21.389, lng: 39.858, tz: 'Asia/Riyadh' },
  { name: 'Medina', lat: 24.468, lng: 39.611, tz: 'Asia/Riyadh' },
  { name: 'Kairo', lat: 30.044, lng: 31.236, tz: 'Africa/Cairo' },
  { name: 'Casablanca', lat: 33.573, lng: -7.59, tz: 'Africa/Casablanca' },
  { name: 'Algier', lat: 36.754, lng: 3.059, tz: 'Africa/Algiers' },
  { name: 'Tunis', lat: 36.806, lng: 10.181, tz: 'Africa/Tunis' },
  { name: 'Dubai', lat: 25.205, lng: 55.271, tz: 'Asia/Dubai' },
  { name: 'Beirut', lat: 33.894, lng: 35.502, tz: 'Asia/Beirut' },
  { name: 'Amman', lat: 31.954, lng: 35.911, tz: 'Asia/Amman' },
];

/** Stadt, die zur Zeitzone des Geräts passt (sonst Berlin). */
export function guessCity(): City {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* egal */
  }
  return CITIES.find((c) => c.tz === tz) ?? CITIES[0];
}
