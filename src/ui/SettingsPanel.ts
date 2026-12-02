import { CITIES } from '../data/cities';
import { CALC_METHODS, type Settings } from '../data/Settings';
import { formatTime, type PrayerSchedule } from '../game/PrayerSchedule';
import type { Panel } from './Panel';

/**
 * Einstellungen: Standort (GPS oder Stadt), Berechnungsmethode, Asr-Rechtsschule,
 * Gebete erst ab ihrer Zeit. (Musik, PIN und Zurücksetzen folgen in Meilenstein 6.)
 */
export class SettingsPanel {
  constructor(
    private panel: Panel,
    private getSettings: () => Settings,
    private apply: (s: Settings) => void,
    private schedule: PrayerSchedule,
    private toast: (t: string) => void,
  ) {}

  open(): void {
    const s = this.getSettings();
    const t = this.schedule.timesFor(new Date());
    const cityOptions = CITIES.map((c) => `<option value="${c.name}" ${c.name === s.location.name ? 'selected' : ''}>${c.name}</option>`).join('');
    const methodOptions = CALC_METHODS.map((m) => `<option value="${m.id}" ${m.id === s.method ? 'selected' : ''}>${m.label}</option>`).join('');
    const row = (label: string, d: Date) => `<div><span>${label}</span><b>${formatTime(d)}</b></div>`;
    this.panel.open({
      title: 'Einstellungen',
      html: `
        <div class="setting-group">
          <div class="setting-label">📍 Standort: <b>${esc(s.location.name)}</b></div>
          <button class="pbtn ghost wide" data-act="gps">Meinen Standort verwenden</button>
          <label class="setting-row">Oder Stadt wählen
            <select data-field="city"><option value="">–</option>${cityOptions}</select>
          </label>
        </div>
        <div class="setting-group">
          <label class="setting-row">Berechnung
            <select data-field="method">${methodOptions}</select>
          </label>
          <label class="setting-row toggle">Asr nach Hanafi (später)
            <input type="checkbox" data-field="hanafi" ${s.hanafi ? 'checked' : ''}>
          </label>
          <label class="setting-row toggle">Gebete erst ab ihrer Zeit abhaken
            <input type="checkbox" data-field="gate" ${s.prayerTimeGate ? 'checked' : ''}>
          </label>
        </div>
        <div class="times">
          ${row('Fajr', t.fajr)}${row('Sonnenaufgang', t.sunrise)}${row('Dhuhr', t.dhuhr)}
          ${row('Asr', t.asr)}${row('Maghrib', t.maghrib)}${row('Isha', t.isha)}
        </div>`,
      buttons: [{ label: 'Fertig', kind: 'primary', onClick: () => this.panel.close() }],
    });

    const body = this.panel.body;
    body.querySelector('[data-act="gps"]')!.addEventListener('click', () => this.useGps(() => this.open()));
    body.querySelector<HTMLSelectElement>('[data-field="city"]')!.addEventListener('change', (e) => {
      const c = CITIES.find((x) => x.name === (e.target as HTMLSelectElement).value);
      if (!c) return;
      this.update({ location: { name: c.name, lat: c.lat, lng: c.lng, source: 'city' } });
      this.open();
    });
    body.querySelector<HTMLSelectElement>('[data-field="method"]')!.addEventListener('change', (e) => {
      this.update({ method: (e.target as HTMLSelectElement).value as Settings['method'] });
      this.open();
    });
    body.querySelector<HTMLInputElement>('[data-field="hanafi"]')!.addEventListener('change', (e) => {
      this.update({ hanafi: (e.target as HTMLInputElement).checked });
      this.open();
    });
    body.querySelector<HTMLInputElement>('[data-field="gate"]')!.addEventListener('change', (e) => {
      this.update({ prayerTimeGate: (e.target as HTMLInputElement).checked });
    });
  }

  /** Begrüßung beim ersten Start: Standort für die Gebetszeiten festlegen. */
  openWelcome(): void {
    const s = this.getSettings();
    this.panel.open({
      title: 'Assalamu alaikum! 🌙',
      html: `<p>Willkommen in deinem Dorf. Für die Gebetszeiten und den Tag-Nacht-Zyklus brauche ich deinen Ort.</p>
        <p class="soft">Der Standort bleibt nur auf deinem Gerät (gerundet auf ca. 1 km).</p>
        <p class="soft">Vorschlag: <b>${esc(s.location.name)}</b></p>`,
      buttons: [
        { label: '📍 Standort verwenden', kind: 'primary', onClick: () => this.useGps(() => this.panel.close()) },
        { label: 'Stadt wählen', kind: 'ghost', onClick: () => { this.update({ onboarded: true }); this.open(); } },
        {
          label: `${s.location.name} passt`,
          kind: 'ghost',
          onClick: () => {
            this.update({ onboarded: true, location: { ...s.location, source: 'city' } });
            this.panel.close();
          },
        },
      ],
    });
  }

  private useGps(done: () => void): void {
    if (!('geolocation' in navigator)) {
      this.toast('Standort wird hier nicht unterstützt – bitte Stadt wählen');
      return;
    }
    this.toast('Standort wird ermittelt …');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const round = (v: number) => Math.round(v * 100) / 100;
        this.update({
          onboarded: true,
          location: { name: 'Mein Standort', lat: round(pos.coords.latitude), lng: round(pos.coords.longitude), source: 'gps' },
        });
        this.toast('Standort übernommen ✓');
        done();
      },
      () => this.toast('Kein Standort verfügbar – bitte Stadt wählen'),
      { timeout: 12000, maximumAge: 6 * 3600_000 },
    );
  }

  private update(patch: Partial<Settings>): void {
    this.apply({ ...this.getSettings(), ...patch });
  }
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
