import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ahoraPeru, hoyPeru } from '../../../../../core/utils/fecha.util';

import { formatearFechaCorta, normalizar } from '../../../horarios/utils/calendario.util';
import { CitaFila, OPCIONES_ESTADO, infoEstado } from '../../interface/cita.interface';
import { normalizarCita } from '../../utils/disponibilidad.util';
import { CitaService } from '../../services/cita.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { VerDetalleCitaModalComponent } from '../../components/ver-detalle-cita-modal/ver-detalle-cita-modal.component';
import { HistorialCitaModalComponent } from '../../components/historial-cita-modal/historial-cita-modal.component';
import { ObservacionCitaModalComponent } from '../../components/observacion-cita-modal/observacion-cita-modal.component';
import { RegularizarCitaModalComponent } from '../../components/regularizar-cita-modal/regularizar-cita-modal.component';
import { ResolucionRegularizacion } from '../../interface/cita.interface';
import { AtencionClinicaModalComponent } from '../../components/atencion-clinica-modal/atencion-clinica-modal.component';
import { CustomTableComponent } from '../../../../../shared/components/custom-table/custom-table.component';
import { TableColumn } from '../../../../../shared/components/custom-table/table-column.interface';
import { citaVencida, puedeAtenderCita, enAtencion as enAtencionCita, } from '../../utils/atencion-cita.util';
import { puedeCancelarCita, motivoNoCancelableCita } from '../../utils/ventana-cita.util';
import { ReportesPortalMedicoComponent } from '../../components/reportes-portal-medico/reportes-portal-medico.component';
import {
  VerHistoriaClinicaModalComponent
} from '../../../historias-clinicas/components/ver-historia-clinica-modal/ver-historia-clinica-modal.component';

@Component({
  selector: 'app-mis-citas-medico',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CustomTableComponent,
    VerDetalleCitaModalComponent,
    HistorialCitaModalComponent,
    AtencionClinicaModalComponent,
    ReportesPortalMedicoComponent,
    RegularizarCitaModalComponent,
    VerHistoriaClinicaModalComponent,
  ],
  templateUrl: './mis-citas-medico.component.html',
})
export class MisCitasMedicoComponent implements OnInit, OnDestroy {
  readonly hoyISO = hoyPeru();
  readonly opcionesEstado = OPCIONES_ESTADO;

  citas = signal<CitaFila[]>([]);
  cargando = signal(false);
  procesando = signal(false);
  error = signal<string | null>(null);
  reportesAbierto = signal(false);
  busqueda = signal('');
  filtroEstado = signal<number | 'todos'>('todos');
  filtroFecha = signal('');
  sortField = signal('');
  idsSinActividad = signal<Set<number>>(new Set());
  citaHistoriaClinica = signal<CitaFila | null>(null);

  enAtencion(cita: CitaFila): boolean {
    return enAtencionCita(cita);
  }
  motivoNoCancelable(cita: CitaFila): string {
    return motivoNoCancelableCita(cita);
  }

  citaVer = signal<CitaFila | null>(null);
  citaHistorial = signal<CitaFila | null>(null);
  citaCancelar = signal<CitaFila | null>(null);
  idsPendientes = signal<Set<number>>(new Set());
  soloPendientes = signal(false);
  citaRegularizar = signal<CitaFila | null>(null);
  citaAtencionClinica = signal<{ cita: CitaFila; justificacion: string | null } | null>(null);
  ahora = signal(ahoraPeru());
  private temporizador: ReturnType<typeof setInterval> | null = null;
  totalPendientes = computed(() => this.citas().filter((c) => this.estaPendiente(c)).length);

  estaPendiente(cita: CitaFila): boolean {
    return this.idsPendientes().has(cita.id) || citaVencida(cita, this.ahora());
  }

  puedeCancelar(cita: CitaFila): boolean {
    return puedeCancelarCita(cita);
  }

  cerrarRegularizar(): void {
    if (!this.procesando()) {
      this.citaRegularizar.set(null);
    }
  }

  private cargarSinActividad(): void {
    this.citaService.listarMisAtencionesSinActividadMedico().subscribe({
      next: (r) => this.idsSinActividad.set(new Set((r.object || []).map((c) => c.id))),
      error: (e) => console.error('No se pudieron cargar las atenciones sin actividad:', e),
    });
  }

  confirmarRegularizacion(datos: {
    resolucion: ResolucionRegularizacion;
    observacion: string;
  }): void {
    const cita = this.citaRegularizar();

    if (!cita || this.procesando()) {
      return;
    }

    if (datos.resolucion === 'ATENDIDA') {
      this.procesando.set(true);

      this.citaService.iniciarRegularizacion(cita.id, datos.observacion).subscribe({
        next: () => {
          this.procesando.set(false);
          this.citaRegularizar.set(null);
          this.citaAtencionClinica.set({ cita, justificacion: datos.observacion });
        },
        error: (error) => this.alFallar(error, 'No se pudo iniciar la regularización'),
      });
      return;
    }

    this.procesando.set(true);

    this.citaService.regularizar(cita.id, datos.resolucion, datos.observacion).subscribe({
      next: (response) => {
        this.toastService.success(response?.mensaje || 'Cita regularizada con éxito');
        this.procesando.set(false);
        this.citaRegularizar.set(null);
        this.cargar(true);
      },
      error: (error) => {
        console.error(error);
        this.alFallar(error, '...');
        this.toastService.error(error.error?.mensaje || 'No se pudo regularizar la cita');
        this.procesando.set(false);
      },
    });
  }

  private cargarPendientes(): void {
    this.citaService.listarMisPendientesRegularizacionMedico().subscribe({
      next: (response) => this.idsPendientes.set(new Set((response.object || []).map((c) => c.id))),
      error: (error) => console.error('No se pudieron cargar las citas pendientes:', error),
    });
  }

  columns: TableColumn<CitaFila>[] = [
    { header: 'Paciente', field: 'paciente', type: 'custom' },
    { header: 'Fecha', field: 'fecha', sortable: true, type: 'custom' },
    { header: 'Horario', field: 'inicio', type: 'custom' },
    { header: 'Motivo', field: 'motivo', type: 'custom' },
    { header: 'Estado', field: 'estado', type: 'custom' },
    { header: 'Acciones', field: 'id', type: 'custom' },
  ];

  totalHoy = computed(
    () => this.citas().filter((c) => c.estado === 1 && c.fecha === this.hoyISO).length,
  );
  totalProgramadas = computed(() => this.citas().filter((c) => c.estado === 1).length);
  totalAtendidas = computed(() => this.citas().filter((c) => c.estado === 3).length);
  totalCanceladas = computed(() => this.citas().filter((c) => c.estado === 2).length);

  hayFiltros = computed(
    () =>
      this.busqueda().trim() !== '' ||
      this.filtroEstado() !== 'todos' ||
      this.filtroFecha() !== '' ||
      this.soloPendientes(),
  );

  filas = computed(() => {
    const termino = normalizar(this.busqueda().trim());
    const estado = this.filtroEstado();
    const fecha = this.filtroFecha();

    const lista = this.citas().filter((c) => {
      if (estado !== 'todos' && c.estado !== estado) {
        return false;
      }
      if (fecha && c.fecha !== fecha) {
        return false;
      }
      if (termino && !normalizar(`${c.paciente} ${c.motivo}`).includes(termino)) {
        return false;
      }
      if (this.soloPendientes() && !this.estaPendiente(c)) {
        return false;
      }
      return true;
    });

    const clave = (c: CitaFila): string => `${c.fecha} ${c.inicio}`;
    const ascendente = [...lista].sort((a, b) => clave(a).localeCompare(clave(b)));

    return this.sortField() === 'fecha' ? ascendente : ascendente.reverse();
  });

  constructor(
    private readonly citaService: CitaService,
    private readonly toastService: ToastService,
  ) {}

  ngOnInit(): void {
    this.cargar(false);
    this.temporizador = setInterval(() => this.ahora.set(ahoraPeru()), 30000);  }

  ngOnDestroy(): void {
    if (this.temporizador !== null) {
      clearInterval(this.temporizador);
    }
  }

  cargar(silencioso: boolean): void {
    if (!silencioso) {
      this.cargando.set(true);
    }
    this.error.set(null);

    this.citaService.listarMisCitasMedico().subscribe({
      next: (response) => {
        this.cargarSinActividad();
        this.cargarPendientes();
        this.citas.set((response.object || []).map(normalizarCita));
        this.cargando.set(false);
      },
      error: (error) => {
        console.error('Error al cargar mis citas (médico):', error);
        this.error.set(
          error.status === 403
            ? error.error?.mensaje || 'Tu usuario no tiene un perfil de médico activo.'
            : 'No se pudieron cargar tus citas. Inténtalo de nuevo.',
        );
        this.cargando.set(false);
      },
    });
  }

  alCerrarAtencion(): void {
    this.citaAtencionClinica.set(null);
    this.cargar(true);
  }

  estadoInfo(estado: number) {
    return infoEstado(estado);
  }

  fechaCorta(iso: string): string {
    return formatearFechaCorta(iso);
  }

  puedeGestionar(cita: CitaFila): boolean {
    return cita.estado === 1;
  }

  puedeAtender(cita: CitaFila): boolean {
    return puedeAtenderCita(cita, this.ahora());
  }

  verAtencion(cita: CitaFila): void {
    this.citaAtencionClinica.set({ cita, justificacion: null });
  }

  atenderCita(cita: CitaFila): void {
    if (this.procesando()) {
      return;
    }

    this.procesando.set(true);

    this.citaService.iniciarAtencion(cita.id).subscribe({
      next: () => {
        this.procesando.set(false);
        this.citaAtencionClinica.set({ cita, justificacion: null });
      },
      error: (error) => {
        console.error(error);
        this.toastService.error(error.error?.mensaje || 'No se pudo iniciar la atención');
        this.procesando.set(false);
        this.cargar(true);
      },
    });
  }

  private alFallar(error: any, mensaje: string): void {
    console.error(error);
    this.toastService.error(error.error?.mensaje || mensaje);
    this.procesando.set(false);

    if (error.status === 409) {
      this.citaRegularizar.set(null);
      this.cargar(true);
    }
  }

  alFinalizarAtencion(): void {
    this.cargar(true);
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroEstado.set('todos');
    this.filtroFecha.set('');
    this.soloPendientes.set(false);
  }

  handleSort(field: string): void {
    this.sortField.set(this.sortField() === field ? '' : field);
  }

  abrirCancelar(cita: CitaFila): void {
    this.citaCancelar.set(cita);
  }

  cerrarCancelar(): void {
    if (!this.procesando()) {
      this.citaCancelar.set(null);
    }
  }

  confirmarCancelacion(observacion: string): void {
    const cita = this.citaCancelar();
    if (!cita || this.procesando()) {
      return;
    }

    this.procesando.set(true);

    this.citaService.cancelar(cita.id, observacion).subscribe({
      next: (response) => {
        this.toastService.success(response?.mensaje || 'Cita cancelada con éxito');
        this.procesando.set(false);
        this.citaCancelar.set(null);
        this.cargar(true);
      },
      error: (error) => {
        console.error(error);
        this.alFallar(error, '...');
        this.toastService.error(error.error?.mensaje || 'Hubo un error al cancelar la cita');
        this.procesando.set(false);
      },
    });
  }
}
