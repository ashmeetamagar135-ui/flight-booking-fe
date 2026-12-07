import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

/** Top menu bar; links change with login state and role. */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  /** Login state used by the template. */
  auth = inject(AuthService);

  /** Log the user out. */
  logout(): void {
    this.auth.logout().subscribe();
  }
}
