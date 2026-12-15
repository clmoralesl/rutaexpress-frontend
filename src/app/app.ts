import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { validarUrlRetorno } from './core/auth/url-retorno.util';
import { ToastComponent } from './shared/feedback/toast.component';
import { NavbarComponent } from './shared/components/navbar/navbar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastComponent, NavbarComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {

  private readonly router = inject(Router);

  ngOnInit(): void {
    if (typeof window === 'undefined') {
      return;
    }

    const loginCompletado =
      sessionStorage.getItem('rutaexpress_login_completado');

    if (loginCompletado === 'true') {
      sessionStorage.removeItem('rutaexpress_login_completado');

      const urlRetorno = sessionStorage.getItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_url_retorno');

      if (urlRetorno && validarUrlRetorno(urlRetorno)) {
        this.router.navigateByUrl(urlRetorno);
      } else {
        this.router.navigate(['/dashboard']);
      }
    }
  }
}
