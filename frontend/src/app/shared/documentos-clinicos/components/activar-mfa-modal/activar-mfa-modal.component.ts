import { Component, EventEmitter, Input, Output, signal } from '@angular/core';

import { MfaSeguridadComponent } from '../../../../features/auth/components/mfa-seguridad/mfa-seguridad.component';

/**
 * Aviso para activar la verificación en dos pasos reutilizando el flujo existente (QR, código y códigos de recuperación).
 * Emite `activado` solo cuando la verificación quedó activa Y el modal de códigos de recuperación ya se cerró.
 */
@Component({
  selector: 'app-activar-mfa-modal',
  standalone: true,
  imports: [MfaSeguridadComponent],
  templateUrl: './activar-mfa-modal.component.html',
})
export class ActivarMfaModalComponent {
  @Input() mensaje =
    'Para generar o cancelar descansos médicos necesitas activar la verificación en dos pasos.';
  @Output() activado = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  private readonly habilitado = signal(false);
  readonly mfaAbierto = signal(false);

  alCambiarHabilitado(valor: boolean): void {
    this.habilitado.set(valor);
    this.evaluar();
  }

  alCambiarModal(abierto: boolean): void {
    this.mfaAbierto.set(abierto);
    this.evaluar();
  }

  cerrar(): void {
    if (!this.mfaAbierto()) {
      this.close.emit();
    }
  }

  private evaluar(): void {
    if (this.habilitado() && !this.mfaAbierto()) {
      this.activado.emit();
    }
  }
}
