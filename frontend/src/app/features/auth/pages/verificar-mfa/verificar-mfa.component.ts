import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { LoginResponse } from '../../models/auth.models';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-verificar-mfa',
  standalone: true,
  templateUrl: './verificar-mfa.component.html',
})
export class VerificarMfaComponent {
  usuario = input.required<string>();
  tokenMfa = input.required<string>();

  /** Segundo factor correcto: el login continúa con la respuesta (sesión o selección de perfil). */
  verificado = output<LoginResponse>();
  /** El token temporal venció o es inválido: hay que volver a ingresar las credenciales. */
  expirado = output<string>();
  volver = output<void>();

  private readonly authService = inject(AuthService);

  readonly codigo = signal<string>('');
  readonly recuperacion = signal<boolean>(false);
  readonly cargando = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly codigoValido = computed(() =>
    this.recuperacion()
      ? /^[A-Z0-9]{10}$/.test(this.codigo().replace(/-/g, ''))
      : /^\d{6}$/.test(this.codigo()),
  );

  onCodigoInput(valor: string): void {
    this.error.set(null);

    if (this.recuperacion()) {
      this.codigo.set(
        valor
          .toUpperCase()
          .replace(/[^A-Z0-9-]/g, '')
          .slice(0, 11),
      );
    } else {
      this.codigo.set(valor.replace(/\D/g, '').slice(0, 6));
    }
  }

  alternarModo(): void {
    this.recuperacion.update((v) => !v);
    this.codigo.set('');
    this.error.set(null);
  }

  enviar(event: Event): void {
    event.preventDefault();

    if (!this.codigoValido() || this.cargando()) return;

    this.cargando.set(true);
    this.error.set(null);

    this.authService
      .verificarMfa(this.tokenMfa(), this.codigo(), this.recuperacion())
      .pipe(finalize(() => this.cargando.set(false)))
      .subscribe({
        next: (respuesta) => this.verificado.emit(respuesta),
        error: (err: HttpErrorResponse) => {
          if (err.status === 401) {
            this.expirado.emit('La verificación expiró. Inicia sesión nuevamente.');
            return;
          }

          this.codigo.set('');
          this.error.set(this.mensaje(err));
        },
      });
  }

  private mensaje(err: HttpErrorResponse): string {
    if (err.error?.mensaje) return err.error.mensaje;
    if (err.status === 0) return 'No hay conexión con el servidor del backend.';
    return 'No se pudo verificar el código. Inténtalo nuevamente.';
  }
}
