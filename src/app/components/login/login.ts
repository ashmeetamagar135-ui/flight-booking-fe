import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { errorMessage } from '../../services/api-error';
import { Autofocus } from '../../directives/autofocus.directive';

/** Login page (reactive form, returns to the page the user wanted). */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Autofocus],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  /** Builds the form. */
  private fb = inject(NonNullableFormBuilder);
  /** Handles the login call. */
  private auth = inject(AuthService);
  /** Used to move to another page. */
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  /** Email and password fields with validators. */
  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  /** True while the request is running. */
  loading = signal(false);
  /** Error text shown above the form. */
  error = signal('');
  /** True when the session ended and the user was sent back here. */
  expired = this.route.snapshot.queryParamMap.get('expired') === '1';

  /** Check the form, then call POST /login. */
  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        const back = this.route.snapshot.queryParamMap.get('returnUrl');
        this.router.navigateByUrl(back || '/flights');
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
