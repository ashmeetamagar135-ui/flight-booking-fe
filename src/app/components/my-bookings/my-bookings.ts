import { CurrencyPipe, DatePipe, NgClass } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PaymentMethod, Reservation } from '../../models/models';
import { errorMessage } from '../../services/api-error';
import { BookingService } from '../../services/booking.service';
import { cardNeedsLast4 } from '../../services/form-validators';

/** My bookings page: list, pay, change seat and cancel. */
@Component({
  selector: 'app-my-bookings',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, CurrencyPipe, NgClass],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.css',
})
export class MyBookings implements OnInit {
  /** Calls the booking endpoints. */
  private bookings = inject(BookingService);
  /** Builds the forms. */
  private fb = inject(NonNullableFormBuilder);

  /** Bookings on the current page. */
  items = signal<Reservation[]>([]);
  /** Total number of bookings. */
  total = signal(0);
  /** Current page number. */
  page = signal(1);
  /** Bookings per page. */
  pageSize = signal(6);
  /** Status filter (empty = all). */
  status = signal('');
  /** True while bookings load. */
  loading = signal(false);
  /** Error text. */
  error = signal('');
  /** Success message. */
  notice = signal('');
  /** True while a request runs. */
  busy = signal(false);

  /** Booking whose payment form is open. */
  payingId = signal<string | null>(null);
  /** Booking whose seat-change form is open. */
  changingId = signal<string | null>(null);
  /** Booking waiting for cancel confirmation. */
  cancelId = signal<string | null>(null);

  /** Payment method and card digits. */
  payForm = this.fb.group(
    { method: 'card' as PaymentMethod, card_last4: '' },
    { validators: cardNeedsLast4 },
  );
  /** New seat, e.g. "4C": 1-3 digits then a letter A-F. */
  seatControl = this.fb.control('', [
    Validators.required,
    Validators.pattern(/^[0-9]{1,3}[A-Fa-f]$/),
  ]);

  /** Number of pages (at least 1). */
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));

  /** Load the bookings when the page opens. */
  ngOnInit(): void {
    this.load();
  }

  /** GET /reservations for the current page and filter. */
  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.bookings.list(this.page(), this.pageSize(), this.status()).subscribe({
      next: (res) => {
        this.items.set(res.results);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: (err) => {
        this.items.set([]);
        this.total.set(0);
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Change the status filter and go to page 1. */
  setStatus(value: string): void {
    this.status.set(value);
    this.page.set(1);
    this.closeForms();
    this.load();
  }

  /** Move to another page if it exists. */
  goTo(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.page()) {
      return;
    }
    this.page.set(page);
    this.closeForms();
    this.load();
  }

  /** True if the booking has been paid. */
  isPaid(r: Reservation): boolean {
    return r.payment?.payment_status === 'paid';
  }

  /** Short text describing the payment. */
  paymentLabel(r: Reservation): string {
    const s = r.payment?.payment_status;
    return s === 'paid' ? 'Paid' : s === 'refunded' ? 'Refunded' : 'Unpaid';
  }

  /** Close every open form so only one is open. */
  private closeForms(): void {
    this.payingId.set(null);
    this.changingId.set(null);
    this.cancelId.set(null);
  }

  /** Open the payment form. */
  startPay(r: Reservation): void {
    this.closeForms();
    this.notice.set('');
    this.payForm.reset({ method: 'card', card_last4: '' });
    this.payingId.set(r._id);
  }

  /** POST /payments. */
  submitPay(r: Reservation): void {
    if (this.payForm.invalid) {
      this.payForm.markAllAsTouched();
      return;
    }
    const { method, card_last4 } = this.payForm.getRawValue();
    this.busy.set(true);
    this.bookings.pay(r._id, method, card_last4).subscribe({
      next: () => {
        this.busy.set(false);
        this.notice.set(`Payment received for ${r.flight?.flight_number ?? 'your flight'}.`);
        this.closeForms();
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  /** Open the change-seat form. */
  startChange(r: Reservation): void {
    this.closeForms();
    this.notice.set('');
    this.seatControl.reset('');
    this.changingId.set(r._id);
  }

  /** PUT /reservations/<id> with the new seat. */
  submitChange(r: Reservation, event: Event): void {
    event.preventDefault(); // this form has no FormGroup, so stop the page reloading
    if (this.seatControl.invalid) {
      this.seatControl.markAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.bookings.changeSeat(r._id, this.seatControl.value.trim().toUpperCase()).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.notice.set(`Seat changed to ${res.seat_number}.`);
        this.closeForms();
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  /** Ask "are you sure?" before cancelling. */
  askCancel(r: Reservation): void {
    this.closeForms();
    this.notice.set('');
    this.cancelId.set(r._id);
  }

  /** PUT /reservations/<id>/cancel. */
  confirmCancel(r: Reservation): void {
    this.busy.set(true);
    this.error.set('');
    this.bookings.cancel(r._id).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.notice.set(
          res.refunded ? 'Booking cancelled and your payment was refunded.' : 'Booking cancelled.',
        );
        this.closeForms();
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
