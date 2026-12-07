import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Flight } from '../../models/models';
import { AdminService } from '../../services/admin.service';
import { errorMessage } from '../../services/api-error';
import { FlightService } from '../../services/flight.service';

/** Admin list of flights with search, paging, edit and delete. */
@Component({
  selector: 'app-admin-flights',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, CurrencyPipe],
  templateUrl: './admin-flights.html',
  styleUrl: './admin-flights.css',
})
export class AdminFlights implements OnInit {
  /** Reads the flight list. */
  private flightService = inject(FlightService);
  /** Deletes flights. */
  private admin = inject(AdminService);
  /** Builds the search form. */
  private fb = inject(NonNullableFormBuilder);

  /** From / to search form. */
  filter = this.fb.group({ from: '', to: '' });

  /** Flights on the current page. */
  flights = signal<Flight[]>([]);
  /** Total number of matching flights. */
  total = signal(0);
  /** Current page number. */
  page = signal(1);
  /** Rows per page. */
  pageSize = 10;
  /** True while the list loads. */
  loading = signal(false);
  /** Error text for the page. */
  error = signal('');
  /** Success message, e.g. after a delete. */
  notice = signal('');
  /** Id of the flight waiting for delete confirmation. */
  deleteId = signal<string | null>(null);

  /** Number of pages (at least 1). */
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  /** Load the first page when the page opens. */
  ngOnInit(): void {
    this.load();
  }

  /** GET /flights for the current page and filter. */
  load(): void {
    this.loading.set(true);
    this.error.set('');
    const { from, to } = this.filter.getRawValue();
    this.flightService
      .getFlights({ from: from.trim(), to: to.trim(), sort: 'departure', order: 'asc' }, this.page(), this.pageSize)
      .subscribe({
        next: (res) => {
          this.flights.set(res.results);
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

  /** DELETE /flights/<id> */
  confirmDelete(f: Flight): void {
    this.admin.deleteFlight(f._id).subscribe({
      next: () => {
        this.deleteId.set(null);
        this.notice.set(`Flight ${f.flight_number} deleted.`);
        this.load();
      },
      error: (err) => {
        this.deleteId.set(null);
        this.error.set(errorMessage(err));
      },
    });
  }
}
