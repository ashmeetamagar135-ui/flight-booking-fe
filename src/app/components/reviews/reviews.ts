import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Review } from '../../models/models';
import { errorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { ReviewService } from '../../services/review.service';

/** Reviews of one flight: list, filter, add, edit and delete. */
@Component({
  selector: 'app-reviews',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './reviews.html',
  styleUrl: './reviews.css',
})
export class Reviews implements OnInit {
  /** The flight whose reviews are shown (given by the parent page). */
  flightId = input.required<string>();

  /** Calls the review endpoints. */
  private reviewService = inject(ReviewService);
  /** Builds the review form. */
  private fb = inject(NonNullableFormBuilder);
  /** Login state used by the template. */
  auth = inject(AuthService);

  /** Reviews on screen. */
  reviews = signal<Review[]>([]);
  /** Average star rating. */
  average = signal<number | null>(null);
  /** Minimum-stars filter. */
  minRating = signal('');
  /** True while reviews load. */
  loading = signal(false);
  /** True while a save or delete runs. */
  busy = signal(false);
  /** Error text. */
  error = signal('');
  /** Success message. */
  notice = signal('');

  /** Id of the review being edited. */
  editingId = signal<string | null>(null);
  /** Id of the review waiting for delete confirmation. */
  deleteId = signal<string | null>(null);

  /** Rating and comment fields. */
  form = this.fb.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.required, Validators.maxLength(500)]],
  });

  /** One review per user per flight: hide the add form once you have one.
   *  (Also hidden while a rating filter is on, because your review may be filtered out.) */
  canAdd = computed(
    () =>
      this.auth.isLoggedIn() &&
      this.minRating() === '' &&
      !this.reviews().some((r) => r.user_id === this.auth.userId()),
  );

  /** Load the reviews when the component starts. */
  ngOnInit(): void {
    this.load();
  }

  /** GET the reviews of the flight. */
  load(): void {
    this.loading.set(true);
    this.reviewService.list(this.flightId(), this.minRating()).subscribe({
      next: (res) => {
        this.reviews.set(res.reviews);
        this.average.set(res.average_rating);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Change the filter and reload. */
  setMinRating(value: string): void {
    this.minRating.set(value);
    this.editingId.set(null);
    this.load();
  }

  /** True if the logged-in user wrote the review (or is admin). */
  canManage(r: Review): boolean {
    return r.user_id === this.auth.userId() || this.auth.isAdmin();
  }

  /** Turns a rating into star characters. */
  stars(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  /** Put a review into the form for editing. */
  startEdit(r: Review): void {
    this.deleteId.set(null);
    this.notice.set('');
    this.form.setValue({ rating: r.rating, comment: r.comment });
    this.editingId.set(r.review_id);
  }

  /** Leave edit mode. */
  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({ rating: 5, comment: '' });
  }

  /** POST a new review, or PUT when a review is being edited. */
  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { rating, comment } = this.form.getRawValue();
    const editing = this.editingId();
    this.busy.set(true);
    this.error.set('');

    const request = editing
      ? this.reviewService.update(this.flightId(), editing, rating, comment)
      : this.reviewService.add(this.flightId(), rating, comment);

    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.notice.set(editing ? 'Review updated.' : 'Thank you for your review!');
        this.cancelEdit();
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  /** DELETE (after an "are you sure" click) */
  confirmDelete(r: Review): void {
    this.busy.set(true);
    this.error.set('');
    this.reviewService.remove(this.flightId(), r.review_id).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleteId.set(null);
        this.notice.set('Review deleted.');
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
