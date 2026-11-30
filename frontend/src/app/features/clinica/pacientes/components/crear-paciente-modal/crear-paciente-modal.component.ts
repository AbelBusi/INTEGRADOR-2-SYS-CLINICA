import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ENTIDAD_ASEGURADORA,
  GENEROS,
  PacienteForm,
  PacienteRespuesta,
  TipoDocumentoResumen,
  fechaMaximaNacimiento,
  formularioACrearDto,
  NACIONALIDADES,
  formularioVacio,
  generarCodigoAsegurado,
  esperar,
} from '../../interface/paciente.interface';
import { PacienteService } from '../../services/paciente.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { ReniecService } from '../../../../../core/services/reniec.service';

@Component({
  selector: 'app-crear-paciente-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './crear-paciente-modal.component.html',
})
export class CrearPacienteModalComponent implements OnInit {
  @Input() isOpen = false;
  @Input() numeroDocumentoInicial = '';
  @Output() onClose = new EventEmitter<void>();
  @Output() onPacienteCreado = new EventEmitter<PacienteRespuesta>();

  pacienteForm: PacienteForm = formularioVacio();
  tiposDocumento: TipoDocumentoResumen[] = [];
  generos = GENEROS;
  fechaMaxima = fechaMaximaNacimiento();
  nacionalidades = NACIONALIDADES;

  bloqueoNombre = false;
  bloqueoFecha = false;
  bloqueoDireccion = false;

  cargandoCatalogos = false;
  guardando = false;
  consultandoReniec = false;
  consultandoSeguro = false;

  private readonly reniecService = inject(ReniecService);

  constructor(
    private readonly pacienteService: PacienteService,
    private readonly toastService: ToastService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  get datosReniecCargados(): boolean {
    return this.bloqueoNombre;
  }

  ngOnInit(): void {
    this.cargandoCatalogos = true;

    this.pacienteService.listarTiposDocumentoResumen().subscribe({
      next: (response) => {
        this.tiposDocumento = response.object || [];
        this.aplicarDocumentoInicial();
        this.cargandoCatalogos = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error(error);
        this.toastService.error('No se pudieron cargar los tipos de documento.');
        this.cargandoCatalogos = false;
        this.cdr.detectChanges();
      },
    });
  }

  private aplicarDocumentoInicial(): void {
    const documento = this.numeroDocumentoInicial.trim();

    if (!/^\d{8}$/.test(documento)) {
      return;
    }

    const dni = this.tiposDocumento.find((t) => t.codigo.toUpperCase() === 'DNI');

    if (!dni) {
      return;
    }

    this.pacienteForm.idTipoDocumento = dni.idTipoDocumento;
    this.pacienteForm.numeroDocumento = documento;
  }

  get longitudDocumento(): number | null {
    const tipo = this.tiposDocumento.find(
      (t) => t.idTipoDocumento === this.pacienteForm.idTipoDocumento,
    );
    return tipo ? tipo.longitud : null;
  }

  get esDni(): boolean {
    const tipo = this.tiposDocumento.find(
      (t) => t.idTipoDocumento === this.pacienteForm.idTipoDocumento,
    );
    return tipo?.codigo.toUpperCase() === 'DNI';
  }

  get documentoCompleto(): boolean {
    const longitud = this.longitudDocumento;
    return longitud !== null && this.pacienteForm.numeroDocumento.trim().length === longitud;
  }

  /** El botón de consulta manual solo aparece con documentos distintos de DNI. */
  get mostrarBotonSeguro(): boolean {
    return !!this.pacienteForm.idTipoDocumento && !this.esDni;
  }

  get puedeConsultarSeguro(): boolean {
    return (
      this.documentoCompleto &&
      !this.consultandoSeguro &&
      !this.consultandoReniec &&
      !this.guardando
    );
  }

  onTipoDocumentoChange(): void {
    this.limpiarSeguro();

    if (this.datosReniecCargados) {
      this.desbloquearReniec();
    }
    const longitud = this.longitudDocumento;
    if (longitud !== null) {
      this.pacienteForm.numeroDocumento = this.pacienteForm.numeroDocumento.slice(0, longitud);
    }
  }

  onNumeroDocumentoChange(): void {
    this.limpiarSeguro();
  }

  consultarReniec(): void {
    const dni = this.pacienteForm.numeroDocumento.trim();

    if (!this.esDni || dni.length !== 8) {
      this.toastService.warning('Ingrese un DNI válido de 8 dígitos para consultar.');
      return;
    }

    this.consultandoReniec = true;

    this.reniecService.consultarDni(dni).subscribe({
      next: (datos) => {
        this.consultandoReniec = false;

        // Si cambió el documento o se cerró el modal mientras se consultaba, se descarta
        if (!this.esDni || this.pacienteForm.numeroDocumento.trim() !== dni) {
          this.cdr.detectChanges();
          return;
        }

        if (datos) {
          this.pacienteForm.nombre = datos.nombre;
          this.pacienteForm.apellidos = datos.apellidos;
          this.bloqueoNombre = !!(datos.nombre && datos.apellidos);

          if (datos.fechaNacimiento) {
            this.pacienteForm.fechaNacimiento = datos.fechaNacimiento;
            this.bloqueoFecha = true;
          }

          if (datos.direccion) {
            this.pacienteForm.direccion = datos.direccion;
            this.bloqueoDireccion = true;
          }

          this.toastService.success('Datos de RENIEC cargados correctamente.');
        } else {
          this.toastService.warning('No se encontraron datos para el DNI ingresado.');
        }

        // Con DNI, la entidad y el código se generan automáticamente
        void this.consultarSeguro();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(err);
        this.consultandoReniec = false;
        this.toastService.error('Ocurrió un error al consultar la RENIEC.');

        // Aunque RENIEC falle, se carga el seguro para poder completar el registro a mano
        if (this.esDni && this.pacienteForm.numeroDocumento.trim() === dni) {
          void this.consultarSeguro();
        }
        this.cdr.detectChanges();
      },
    });
  }

  desbloquearReniec(): void {
    this.pacienteForm.numeroDocumento = '';
    this.pacienteForm.nombre = '';
    this.pacienteForm.apellidos = '';
    if (this.bloqueoFecha) this.pacienteForm.fechaNacimiento = '' as any;
    if (this.bloqueoDireccion) this.pacienteForm.direccion = '';
    this.bloqueoNombre = this.bloqueoFecha = this.bloqueoDireccion = false;
    this.limpiarSeguro();
    this.cdr.detectChanges();
  }

  async consultarSeguro(): Promise<void> {
    if (!this.puedeConsultarSeguro) {
      this.toastService.warning('Ingrese primero un número de documento válido.');
      return;
    }

    const tipo = this.pacienteForm.idTipoDocumento;
    const documento = this.pacienteForm.numeroDocumento.trim();

    this.consultandoSeguro = true;
    this.cdr.detectChanges();

    await esperar(1400);

    this.consultandoSeguro = false;

    // Si cambió el documento o se cerró el modal mientras se esperaba, se descarta
    if (
      this.pacienteForm.idTipoDocumento !== tipo ||
      this.pacienteForm.numeroDocumento.trim() !== documento
    ) {
      this.cdr.detectChanges();
      return;
    }

    this.pacienteForm.entidadAsegurado = ENTIDAD_ASEGURADORA;
    this.pacienteForm.codigoAsegurado = generarCodigoAsegurado();

    this.toastService.success('Datos del seguro cargados.');
    this.cdr.detectChanges();
  }

  private limpiarSeguro(): void {
    const vacio = formularioVacio();
    this.pacienteForm.entidadAsegurado = vacio.entidadAsegurado;
    this.pacienteForm.codigoAsegurado = vacio.codigoAsegurado;
  }

  soloNumeros(event: KeyboardEvent): void {
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !/\d/.test(event.key)) {
      event.preventDefault();
    }
  }

  soloLetras(event: KeyboardEvent): void {
    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]$/.test(event.key)
    ) {
      event.preventDefault();
    }
  }

  limpiarNombre(): void {
    this.pacienteForm.nombre = this.pacienteForm.nombre.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, '');
  }

  limpiarApellidos(): void {
    this.pacienteForm.apellidos = this.pacienteForm.apellidos.replace(
      /[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g,
      '',
    );
  }

  handleClose(): void {
    this.pacienteForm = formularioVacio();
    this.bloqueoNombre = this.bloqueoFecha = this.bloqueoDireccion = false;
    this.onClose.emit();
    this.cdr.detectChanges();
  }

  onSubmit(): void {
    const f = this.pacienteForm;

    if (this.guardando || this.consultandoSeguro) {
      return;
    }

    if (
      !f.idTipoDocumento ||
      !f.numeroDocumento.trim() ||
      !f.nombre.trim() ||
      !f.apellidos.trim() ||
      !f.nacionalidad.trim() ||
      !f.entidadAsegurado.trim() ||
      !f.codigoAsegurado.trim()
    ) {
      this.toastService.warning('Por favor, complete todos los campos requeridos.');
      return;
    }

    this.guardando = true;

    this.pacienteService.crear(formularioACrearDto(f)).subscribe({
      next: (response) => {
        this.toastService.success(response?.mensaje || 'Paciente agregado con éxito');
        this.guardando = false;

        if (response?.object) {
          this.onPacienteCreado.emit(response.object);
        }

        this.handleClose();
      },
      error: (err) => {
        console.error('Error al guardar el paciente:', err);
        this.toastService.error(err.error?.mensaje || 'No se pudo registrar el paciente.');
        this.guardando = false;
        this.cdr.detectChanges();
      },
    });
  }
}
