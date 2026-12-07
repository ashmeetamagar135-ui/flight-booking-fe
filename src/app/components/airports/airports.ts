import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Airport } from '../../models/models';
import { AirportMap } from '../airport-map/airport-map';
import { AirportService } from '../../services/airport.service';
import { errorMessage } from '../../services/api-error';

/** Airports page: list, near-me search and map. */
@Component({
  selector: 'app-airports',
  imports: [ReactiveFormsModule, RouterLink, AirportMap],
  templateUrl: './airports.html',
  styleUrl: './airports.css',
})
export class Airports implements OnInit {
  /** Calls the airport endpoints. */
  private airportService = inject(AirportService);
  /** Builds the forms. */
  private fb = inject(NonNullableFormBuilder);

  /** Country / city filter form. */
  filter = this.fb.group({ country: '', city: '' });
  /** Airports on the current page. */
  airports = signal<Airport[]>([]);
  /** Total number of matching airports. */
  total = signal(0);
  /** Current page number. */
  page = signal(1);
  /** Rows per page. */
  pageSize = 8;
  /** True while airports load. */
  loading = signal(false);
  /** Error text. */
  error = signal('');
  /** Number of pages (at least 1). */
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  /** Latitude, longitude and radius for the near-me search. */
  near = this.fb.group({
    lat: [51.47, [Validators.required, Validators.min(-90), Validators.max(90)]],
    lng: [-0.45, [Validators.required, Validators.min(-180), Validators.max(180)]],
    max_km: [500, [Validators.required, Validators.min(1), Validators.max(5000)]],
  });
  /** Airports found near the point (null before a search). */
  nearby = signal<Airport[] | null>(null);
  /** Error text for the near-me search. */
  nearError = signal('');
  /** True while the browser looks up the position. */
  locating = signal(false);

  /** Airport chosen for the map. */
  selected = signal<Airport | null>(null);

  /** The airport's [lat, lng], or null if the API sent no usable coordinates. */
  private latLng(a: Airport | null): [number, number] | null {
    const c = a?.location?.coordinates;
    if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
      return null;
    }
    return [c[1], c[0]];
  }

  /** Link to the same place on the full OpenStreetMap site. */
  bigMapLink = computed(() => {
    const point = this.latLng(this.selected());
    return point
      ? `https://www.openstreetmap.org/?mlat=${point[0]}&mlon=${point[1]}#map=13/${point[0]}/${point[1]}`
      : 'https://www.openstreetmap.org/';
  });

  /** Select an airport and scroll to the map. */
  showOnMap(a: Airport): void {
    this.selected.set(a);
    document.getElementById('airport-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Load the first page. */
  ngOnInit(): void {
    this.load();
  }

  /** GET /airports for the current page and filter. */
  load(): void {
    this.loading.set(true);
    this.error.set('');
    const { country, city } = this.filter.getRawValue();
    this.airportService.list(country.trim(), city.trim(), this.page(), this.pageSize).subscribe({
      next: (res) => {
        this.airports.set(res.results);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Search button: go back to page 1. */
  search(): void {
    this.page.set(1);
    this.load();
  }

  /** Move to another page if it exists. */
  goTo(page: number): void {
    if (page < 1 || page > this.totalPages()) {
      return;
    }
    this.page.set(page);
    this.load();
  }

  /** Ask the browser for the user's position, then search around it. */
  useMyLocation(): void {
    if (!('geolocation' in navigator)) {
      this.nearError.set('Your browser cannot share its location. Type the coordinates instead.');
      return;
    }
    this.locating.set(true);
    this.nearError.set('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        this.near.patchValue({
          lat: Math.round(pos.coords.latitude * 10000) / 10000,
          lng: Math.round(pos.coords.longitude * 10000) / 10000,
        });
        this.findNear();
      },
      () => {
        this.locating.set(false);
        this.nearError.set('Could not get your location. Type the coordinates instead.');
      },
    );
  }

  /** GET /airports/near for the typed coordinates. */
  findNear(): void {
    if (this.near.invalid) {
      this.near.markAllAsTouched();
      return;
    }
    const { lat, lng, max_km } = this.near.getRawValue();
    this.nearError.set('');
    this.airportService.near(Number(lat), Number(lng), Number(max_km)).subscribe({
      next: (res) => this.nearby.set(res.results),
      error: (err) => {
        this.nearby.set(null);
        this.nearError.set(errorMessage(err));
      },
    });
  }
}
