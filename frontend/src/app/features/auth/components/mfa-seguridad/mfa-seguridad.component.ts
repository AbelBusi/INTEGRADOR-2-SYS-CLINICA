import { Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MfaConfiguracion, MfaEstado, MfaService } from '../../services/mfa.service';
import { ToastService } from '../../../../core/services/toast.service';

type Modal = 'activar' | 'desactivar' | 'regenerar' | null;
type Paso = 'qr' | 'codigo' | 'codigos';

/**
 * Sección "Verificación en dos pasos" para la configuración de seguridad de la cuenta.
 * Se coloca con <app-mfa-seguridad />.
 */
@Component({
  selector: 'app-mfa-seguridad',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mfa-seguridad.component.html',
})
export class MfaSeguridadComponent implements OnInit {
  /** true = sin marco ni encabezado propio (para usarlo dentro de una pestaña). */
  embebido = input<boolean>(false);
  /** Avisa si hay un modal propio abierto, para que el contenedor no se cierre debajo (ej. Escape). */
  modalAbierto = output<boolean>();
  /** Avisa el estado actual de la verificación cada vez que se consulta (al iniciar y tras activar/desactivar). */
  habilitadoCambio = output<boolean>();
  private readonly mfaService = inject(MfaService);
  private readonly toastService = inject(ToastService);

  estado = signal<MfaEstado | null>(null);
  cargandoEstado = signal(true);
  errorEstado = signal<string | null>(null);

  modal = signal<Modal>(null);
  paso = signal<Paso>('qr');
  procesando = signal(false);
  error = signal<string | null>(null);

  configuracion = signal<MfaConfiguracion | null>(null);
  codigosRecuperacion = signal<string[]>([]);
  guardeCodigos = signal(false);

  codigo = signal('');
  clave = signal('');
  verClave = signal(false);

  titulo = computed(() => {
    if (this.paso() === 'codigos') return 'Códigos de recuperación';
    return this.modal() === 'activar'
      ? 'Activar verificación en dos pasos'
      : this.modal() === 'desactivar'
        ? 'Desactivar verificación en dos pasos'
        : 'Regenerar códigos de recuperación';
  });

  puedeCerrar = computed(
    () => !this.procesando() && !(this.paso() === 'codigos' && !this.guardeCodigos()),
  );

  codigoTotpValido = computed(() => /^\d{6}$/.test(this.codigo()));
  confirmacionValida = computed(
    () => this.clave().length > 0 && this.codigo().replace(/-/g, '').length >= 6,
  );

  constructor() {
    effect(() => this.modalAbierto.emit(this.modal() !== null));
  }

  ngOnInit(): void {
    this.cargarEstado();
  }

  cargarEstado(): void {
    this.cargandoEstado.set(true);
    this.errorEstado.set(null);

    this.mfaService.estado().subscribe({
      next: (estado) => {
        this.estado.set(estado);
        this.cargandoEstado.set(false);
        this.habilitadoCambio.emit(estado.habilitado);
      },
      error: (e) => {
        this.errorEstado.set(
          e.error?.mensaje || 'No se pudo consultar el estado de la verificación.',
        );
        this.cargandoEstado.set(false);
      },
    });
  }

  /* ---------------------------- Activar ---------------------------- */

  abrirActivar(): void {
    if (this.procesando()) return;

    this.reiniciar();
    this.procesando.set(true);

    this.mfaService.iniciarConfiguracion().subscribe({
      next: (config) => {
        this.configuracion.set(config);
        this.paso.set('qr');
        this.modal.set('activar');
        this.procesando.set(false);
      },
      error: (e) => {
        this.toastService.error(e.error?.mensaje || 'No se pudo iniciar la configuración.');
        this.procesando.set(false);
      },
    });
  }

  irACodigo(): void {
    this.codigo.set('');
    this.error.set(null);
    this.paso.set('codigo');
  }

  activar(): void {
    if (!this.codigoTotpValido() || this.procesando()) return;

    this.procesando.set(true);
    this.error.set(null);

    this.mfaService.activar(this.codigo()).subscribe({
      next: (res) => {
        this.codigosRecuperacion.set(res.codigosRecuperacion);
        // El secreto ya no debe quedar en memoria ni mostrarse.
        this.configuracion.set(null);
        this.guardeCodigos.set(false);
        this.paso.set('codigos');
        this.procesando.set(false);
        this.toastService.success('Verificación en dos pasos activada');
        this.cargarEstado();
      },
      error: (e) => {
        this.error.set(e.error?.mensaje || 'No se pudo activar la verificación.');
        this.codigo.set('');
        this.procesando.set(false);
      },
    });
  }

  /* ----------------- Desactivar / regenerar códigos ---------------- */

  abrirConfirmacion(tipo: 'desactivar' | 'regenerar'): void {
    this.reiniciar();
    this.paso.set('codigo');
    this.modal.set(tipo);
  }

  confirmar(): void {
    if (!this.confirmacionValida() || this.procesando()) return;

    const dto = { claveAcceso: this.clave(), codigo: this.codigo().trim() };

    this.procesando.set(true);
    this.error.set(null);

    if (this.modal() === 'desactivar') {
      this.mfaService.desactivar(dto).subscribe({
        next: (res) => {
          this.toastService.success(res?.mensaje || 'Verificación en dos pasos desactivada');
          this.cerrarForzado();
          this.cargarEstado();
        },
        error: (e) => this.falloConfirmacion(e, 'No se pudo desactivar la verificación.'),
      });
      return;
    }

    this.mfaService.regenerarCodigos(dto).subscribe({
      next: (res) => {
        this.codigosRecuperacion.set(res.codigosRecuperacion);
        this.guardeCodigos.set(false);
        this.clave.set('');
        this.codigo.set('');
        this.paso.set('codigos');
        this.procesando.set(false);
        this.cargarEstado();
      },
      error: (e) => this.falloConfirmacion(e, 'No se pudieron regenerar los códigos.'),
    });
  }

  private falloConfirmacion(e: any, porDefecto: string): void {
    this.error.set(e.error?.mensaje || porDefecto);
    this.codigo.set('');
    this.procesando.set(false);
  }

  /* ----------------------------- Común ----------------------------- */

  onCodigoTotp(valor: string): void {
    this.error.set(null);
    this.codigo.set(valor.replace(/\D/g, '').slice(0, 6));
  }

  onCodigoConfirmacion(valor: string): void {
    this.error.set(null);
    this.codigo.set(
      valor
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 11),
    );
  }

  async copiar(texto: string, mensaje: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.toastService.success(mensaje);
    } catch {
      this.toastService.error('No se pudo copiar. Selecciónalo manualmente.');
    }
  }

  copiarCodigos(): void {
    this.copiar(this.codigosRecuperacion().join('\n'), 'Códigos copiados');
  }

  cerrar(): void {
    if (!this.puedeCerrar()) return;
    this.cerrarForzado();
  }

  private cerrarForzado(): void {
    this.modal.set(null);
    this.reiniciar();
  }

  private reiniciar(): void {
    this.error.set(null);
    this.procesando.set(false);
    this.codigo.set('');
    this.clave.set('');
    this.verClave.set(false);
    this.configuracion.set(null);
    this.codigosRecuperacion.set([]);
    this.guardeCodigos.set(false);
  }
}
