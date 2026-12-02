import { CITIES } from '../data/cities';
import { CALC_METHODS, type Settings } from '../data/Settings';
import { formatTime, type PrayerSchedule } from '../game/PrayerSchedule';
import type { Panel } from './Panel';

/** Aktionen, die über reine Einstellungen hinausgehen (vom Spiel bereitgestellt). */
export interface SettingsActions {
  setPin(): Promise<void>;
  removePin(): Promise<void>;
  exportData(): void;
  importData(file: File): Promise<void>;
  resetData(): void;
}

/**
 * Einstellungen: Standort (GPS oder Stadt), Berechnungsmethode, Asr-Rechtsschule,
 * Gebete erst ab ihrer Zeit, Musik/Geräusche, PIN-Sperre, Sicherung und Zurücksetzen.
 */
export class SettingsPanel {
  constructor(
    private panel: Panel,
    private getSettings: () => Settings,
    private apply: (s: Settings) => void,
    private schedule: PrayerSchedule,
    private toast: (t: string) => void,
    private actions: SettingsActions,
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
        </div>
        <div class="setting-group">
          <label class="setting-row toggle">🎵 Musik
            <input type="checkbox" data-field="music" ${s.music ? 'checked' : ''}>
          </label>
          <label class="setting-row toggle">🐦 Geräusche &amp; Effekte
            <input type="checkbox" data-field="sound" ${s.sound ? 'checked' : ''}>
          </label>
        </div>
        <div class="setting-group">
          <div class="setting-label">🔒 App-Sperre: <b>${s.pinHash ? 'PIN aktiv' : 'aus'}</b></div>
          <div class="btn-row">
            <button class="pbtn ghost" data-act="pin">${s.pinHash ? 'PIN ändern' : 'PIN festlegen'}</button>
            ${s.pinHash ? '<button class="pbtn ghost" data-act="nopin">PIN entfernen</button>' : ''}
          </div>
        </div>
        <div class="setting-group">
          <div class="setting-label">💾 Daten (bleiben nur auf diesem Gerät)</div>
          <div class="btn-row">
            <button class="pbtn ghost" data-act="export">Sichern</button>
            <label class="pbtn ghost file-btn">Wiederherstellen<input type="file" accept="application/json" data-act="import" hidden></label>
          </div>
          <button class="pbtn danger wide" data-act="reset">Alle Daten zurücksetzen</button>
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
    body.querySelector<HTMLInputElement>('[data-field="music"]')!.addEventListener('change', (e) => {
      this.update({ music: (e.target as HTMLInputElement).checked });
    });
    body.querySelector<HTMLInputElement>('[data-field="sound"]')!.addEventListener('change', (e) => {
      this.update({ sound: (e.target as HTMLInputElement).checked });
    });
    body.querySelector('[data-act="pin"]')!.addEventListener('click', async () => {
      await this.actions.setPin();
      this.open();
    });
    body.querySelector('[data-act="nopin"]')?.addEventListener('click', async () => {
      await this.actions.removePin();
      this.open();
    });
    body.querySelector('[data-act="export"]')!.addEventListener('click', () => this.actions.exportData());
    body.querySelector<HTMLInputElement>('[data-act="import"]')!.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) await this.actions.importData(file);
    });
    body.querySelector('[data-act="reset"]')!.addEventListener('click', () => this.confirmReset());
  }

  private confirmReset(): void {
    this.panel.open({
      title: 'Wirklich alles zurücksetzen?',
      html: `<p>Alle Serien, Rekorde, XP und Belohnungen werden gelöscht. Das kann nicht rückgängig gemacht werden.</p>
        <p class="soft">Tipp: Vorher unter „Sichern“ eine Kopie speichern.</p>`,
      buttons: [
        { label: 'Ja, alles löschen', kind: 'danger', onClick: () => this.actions.resetData() },
        { label: 'Abbrechen', kind: 'ghost', onClick: () => this.open() },
      ],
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
