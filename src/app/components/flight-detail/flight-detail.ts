import { CurrencyPipe, DatePipe, NgClass } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Flight, PaymentMethod, Seat } from '../../models/models';
import { errorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { FlightService } from '../../services/flight.service';
import { DurationPipe } from '../../pipes/duration.pipe';
import { Reviews } from '../reviews/reviews';
import { cardNeedsLast4 } from '../../services/form-validators';
import { pictureFor } from '../../services/scene';

/** One line of the seat map. */
interface SeatRow {
  label: string;
  seats: Seat[];
  section: string;
}

/** View & book page: flight info, seat map, payment and reviews. */
@Component({
  selector: 'app-flight-detail',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, CurrencyPipe, NgClass, Reviews, DurationPipe],
  templateUrl: './flight-detail.html',
  styleUrl: './flight-detail.css',
})
export class FlightDetail implements OnInit {
  /** Reads the flight id from the address. */
  private route = inject(ActivatedRoute);
  /** Used to move to another page. */
  private router = inject(Router);
  /** Loads the flight. */
  private flightService = inject(FlightService);
  /** Books and pays. */
  private bookings = inject(BookingService);
  /** Builds the payment form. */
  private fb = inject(NonNullableFormBuilder);
  /** Login state used by the template. */
  auth = inject(AuthService);

  /** The flight being shown. */
  flight = signal<Flight | null>(null);
  /** True while the flight loads. */
  loading = signal(true);
  /** Error text for the page. */
  error = signal('');

  /** Booking happens in 3 steps: choose a seat, pay, done. */
  step = signal<'select' | 'pay' | 'done'>('select');
  /** Seat the user has picked. */
  selected = signal<string | null>(null);
  /** Id of the new reservation. */
  reservationId = signal<string | null>(null);
  /** Price of the new reservation. */
  amount = signal(0);
  /** True while a request is running. */
  busy = signal(false);
  /** Error text for the booking steps. */
  bookError = signal('');

  /** Payment method and card digits. */
  payForm = this.fb.group(
    { method: 'card' as PaymentMethod, card_last4: '' },
    { validators: cardNeedsLast4 },
  );

  /** The seats split into rows of 6 for the seat map. Each row knows its row
   *  number and, for the first row of a cabin, the cabin name ("business"). */
  rows = computed<SeatRow[]>(() => {
    const seats = this.flight()?.seats ?? [];
    const rows: SeatRow[] = [];
    let lastClass = '';
    for (let i = 0; i < seats.length; i += 6) {
      const chunk = seats.slice(i, i + 6);
      const cabin = chunk[0].class;
      rows.push({
        label: chunk[0].seat_number.replace(/[A-Za-z]+$/, ''),
        seats: chunk,
        section: cabin !== lastClass ? cabin : '',
      });
      lastClass = cabin;
    }
    return rows;
  });

  /** Why this flight cannot be booked (empty text = it can be booked). */
  blockReason = computed(() => {
    const f = this.flight();
    if (!f) {
      return '';
    }
    if (f.status === 'cancelled') {
      return 'This flight has been cancelled.';
    }
    if (Date.parse(f.departure_time) <= Date.now()) {
      return 'This flight has already departed.';
    }
    if (f.available_seats === 0) {
      return 'This flight is sold out.';
    }
    return '';
  });

  /** Picture for the page header. */
  scene(departure: string): string {
    return pictureFor(departure);
  }

  /** Load the flight when the page opens. */
  ngOnInit(): void {
    this.loadFlight();
  }

  /** GET /flights/<id>. */
  loadFlight(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('No flight selected.');
      this.loading.set(false);
      return;
    }
    this.flightService.getFlight(id).subscribe({
      next: (f) => {
        this.flight.set(f);
        this.loading.set(false);
        this.error.set('');
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Remember the chosen seat. */
  selectSeat(seatNumber: string): void {
    this.selected.set(this.selected() === seatNumber ? null : seatNumber);
    this.bookError.set('');
  }

  /** POST /reservations */
  book(): void {
    const f = this.flight();
    const seat = this.selected();
    if (!f || !seat) {
      return;
    }
    this.busy.set(true);
    this.bookError.set('');
    this.bookings.create(f._id, seat).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.reservationId.set(res.reservation_id);
        this.amount.set(res.amount);
        this.step.set('pay');
        this.loadFlight(); // seat map now shows the seat as booked
      },
      error: (err) => {
        this.busy.set(false);
        this.bookError.set(errorMessage(err));
        this.selected.set(null);
        this.loadFlight(); // someone else may have taken it: refresh the map
      },
    });
  }

  /** POST /payments */
  pay(): void {
    const id = this.reservationId();
    if (!id) {
      return;
    }
    if (this.payForm.invalid) {
      this.payForm.markAllAsTouched();
      return;
    }
    const { method, card_last4 } = this.payForm.getRawValue();
    this.busy.set(true);
    this.bookError.set('');
    this.bookings.pay(id, method, card_last4).subscribe({
      next: () => {
        this.busy.set(false);
        this.step.set('done');
      },
      error: (err) => {
        this.busy.set(false);
        this.bookError.set(errorMessage(err));
      },
    });
  }

  /** Skip payment; the booking stays unpaid. */
  payLater(): void {
    this.router.navigate(['/bookings']);
  }
}
