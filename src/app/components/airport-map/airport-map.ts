import {
  Component,
  afterNextRender,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';
import { Airport } from '../../models/models';
import { AirportService } from '../../services/airport.service';

/**
 * A map with one pin for every airport (Leaflet + OpenStreetMap, no API key).
 * Leaflet is loaded only when this component is first shown.
 */
@Component({
  selector: 'app-airport-map',
  template: `
    <div #box class="airport-map" role="region" aria-label="Map with a pin on every airport"></div>
    @if (message()) {
      <p class="hint" role="status">{{ message() }}</p>
    }
  `,
  styles: `
    .airport-map {
      height: 420px;
      border-radius: 12px;
      border: 1px solid var(--border);
      margin-top: 0.8rem;
      z-index: 0;
    }
    .pin span {
      display: block;
      width: 22px;
      height: 22px;
      background: #ff6b5e;
      border: 3px solid #fff;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.4);
    }
    .pin.active span {
      background: #0b4f55;
      width: 28px;
      height: 28px;
    }
  `,
  encapsulation: ViewEncapsulation.None,
})
export class AirportMap implements OnDestroy {
  /** Loads all airports for the pins. */
  private airportService = inject(AirportService);
  /** The div element Leaflet draws into. */
  private box = viewChild.required<ElementRef<HTMLDivElement>>('box');

  /** The airport to zoom to (chosen from the lists). */
  selected = input<Airport | null>(null);
  /** Fires when the user clicks a pin. */
  picked = output<Airport>();

  /** Status text shown over the map. */
  message = signal('Loading map...');

  /** The Leaflet library, loaded on demand. */
  private L: typeof Leaflet | undefined;
  /** The Leaflet map object. */
  private map: Leaflet.Map | undefined;
  /** Pins by airport id. */
  private markers = new Map<string, Leaflet.Marker>();
  /** Id of the highlighted pin. */
  private active: string | undefined;

  /** Build the map after the page exists and follow the selected airport. */
  constructor() {
    // Build the map once the page element exists.
    afterNextRender(() => void this.build());
    effect(() => this.focusOn(this.selected()));
  }

  /** Load Leaflet, create the map and add the pins. */
  private async build(): Promise<void> {
    try {
      const mod = await import('leaflet');
      this.L = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as typeof Leaflet);
      const L = this.L;
      this.map = L.map(this.box().nativeElement, { scrollWheelZoom: false }).setView([50, 8], 4);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(this.map);
      setTimeout(() => this.map?.invalidateSize(), 0);
    } catch {
      this.message.set('The map could not be loaded.');
      return;
    }

    this.airportService.list('', '', 1, 100).subscribe({
      next: (res) => {
        this.addPins(res.results);
        this.message.set('');
        this.focusOn(this.selected());
      },
      error: () => this.message.set('Could not load the airports for the map.'),
    });
  }

  /** Put one pin on the map per airport. */
  private addPins(airports: Airport[]): void {
    const L = this.L;
    const map = this.map;
    if (!L || !map) {
      return;
    }
    const points: Leaflet.LatLngExpression[] = [];
    for (const a of airports) {
      const c = a.location?.coordinates;
      if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
        continue;
      }
      const latLng: Leaflet.LatLngTuple = [c[1], c[0]]; // GeoJSON is [lng, lat]
      points.push(latLng);

      const marker = L.marker(latLng, { icon: this.icon(false), title: a.iata_code });
      const text = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = `${a.iata_code} ${a.name}`;
      text.append(name, document.createElement('br'), `${a.city}, ${a.country}`);
      marker.bindPopup(text);
      marker.on('click', () => this.picked.emit(a));
      marker.addTo(map);
      this.markers.set(a._id, marker);
    }
    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points).pad(0.2));
    }
  }

  /** Pin picture (bigger when active). */
  private icon(active: boolean): Leaflet.DivIcon {
    return this.L!.divIcon({
      className: active ? 'pin active' : 'pin',
      html: '<span></span>',
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -26],
    });
  }

  /** Zoom to an airport and highlight its pin. */
  private focusOn(a: Airport | null): void {
    if (!this.map) {
      return;
    }
    if (this.active) {
      this.markers.get(this.active)?.setIcon(this.icon(false));
      this.active = undefined;
    }
    const marker = a ? this.markers.get(a._id) : undefined;
    if (a && marker) {
      marker.setIcon(this.icon(true));
      this.active = a._id;
      this.map.flyTo(marker.getLatLng(), 8);
      marker.openPopup();
    }
  }

  /** Remove the map when the page closes. */
  ngOnDestroy(): void {
    this.map?.remove();
  }
}
