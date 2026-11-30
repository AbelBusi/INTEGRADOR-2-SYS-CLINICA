import { DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { DerivacionCita } from '../../interface/derivacion.interface';
import { DerivacionService } from '../../services/derivacion.service';
import { ahoraPeru } from '../../../../../core/utils/fecha.util';

import { ESTADO_DERIVACION, mensajeBloqueoDerivacion } from '../../utils/derivacion.util';
import {
  Observable,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';

import { HorarioDia } from '../../../horarios/interface/horario.interface';
import {
  DIAS_SEMANA,
  MESES,
  aFechaISO,
  aHHmm,
  aISO,
  aMinutos,
  fechaDesdeISO,
  formatearDiaLargo,
  inicioSemana,
  sumarDias,
} from '../../../horarios/utils/calendario.util';
import {
  Cita,
  CitaDTO,
  CitaFila,
  DURACIONES,
  EspecialidadResumen,
  MedicoResumen,
  EspecialidadBusqueda,
  MensajeResponse,
  PacienteBusqueda,
} from '../../interface/cita.interface';
import {
  huecosDisponibles,
  minutosAHHmm,
  minutosAhora,
  normalizarCita,
  ocupadosDelDia,
  rotuloRango,
  seCruzan,
  tramosDelDia,
} from '../../utils/disponibilidad.util';
import { ocupadosPacienteDelDia, unirRangos } from '../../utils/conflictos-agenda.util';
import { CitaService } from '../../services/cita.service';
import { AuthService } from '../../../../auth/services/auth.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { PacienteRespuesta } from '../../../pacientes/interface/paciente.interface';

export type EstadoDia = 'pasado' | 'cerrado' | 'completo' | 'sin_horas' | 'disponible';

export interface DiaAgenda {
  iso: string;
  numero: number;
  etiquetaMes: string | null;
  estado: EstadoDia;
  libres: number;
  esHoy: boolean;
}

export const DIAS_POR_PAGINA = 28;
export const MAXIMO_PAGINAS = 12;

export abstract class CitaFormularioBase {
  protected readonly citaService = inject(CitaService);
  protected readonly authService = inject(AuthService);
  protected readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly busqueda$ = new Subject<string>();
  protected readonly derivacionService = inject(DerivacionService);
  protected abstract readonly mensajeExito: string;
  private readonly busquedaEspecialidad$ = new Subject<string>();
  protected abstract idCitaExcluida(): number | null;
  protected abstract enviar(dto: CitaDTO): Observable<MensajeResponse<Cita>>;
  protected abstract alGuardar(cita: Cita): void;
  abstract onClose(): void;
  protected alCargarDatos(): void {}

  readonly duraciones = DURACIONES;
  readonly dias = DIAS_SEMANA;
  readonly hoy = ahoraPeru();
  readonly hoyISO = aISO(this.hoy);
  readonly MIN_BUSQUEDA = 3;

  especialidades = signal<EspecialidadResumen[]>([]);
  medicos = signal<MedicoResumen[]>([]);
  horarios = signal<HorarioDia[]>([]);
  programadas = signal<CitaFila[]>([]);

  paciente = signal<PacienteBusqueda | null>(null);
  documentoMedico = signal<string | null>(null);
  textoBusqueda = signal('');
  resultados = signal<PacienteBusqueda[]>([]);
  buscando = signal(false);
  busquedaCompleta = signal(false);
  errorBusqueda = signal(false);

  crearPacienteAbierto = signal(false);
  documentoPrefill = signal('');
  cargandoNuevoPaciente = signal(false);

  idEspecialidad = signal<number | null>(null);
  idMedico = signal<number | null>(null);
  fecha = signal('');
  duracion = signal(30);
  horaInicio = signal('');
  horaSalida = signal('');
  motivo = signal('');
  idUsuario = signal<number | null>(null);
  paginaAgenda = signal(0);

  cargandoInicial = signal(false);
  cargandoMedicos = signal(false);
  cargandoHorario = signal(false);
  guardando = signal(false);

  especialidadSeleccionada = signal<EspecialidadBusqueda | null>(null);
  textoBusquedaEspecialidad = signal('');
  resultadosEspecialidad = signal<EspecialidadBusqueda[]>([]);
  buscandoEspecialidad = signal(false);
  busquedaEspecialidadCompleta = signal(false);
  errorBusquedaEspecialidad = signal(false);

  codigoDerivacion = signal('');
  derivacion = signal<DerivacionCita | null>(null);
  buscandoDerivacion = signal(false);
  errorDerivacion = signal<string | null>(null);

  readonly modoEdicion = signal(false);
  readonly motivoSoloLectura = signal(false);

  readonly bloqueadoPorDerivacion = computed(() => this.derivacion() !== null);

  readonly motivoBloqueado = computed(
    () => this.bloqueadoPorDerivacion() || this.motivoSoloLectura(),
  );

  readonly permiteCambiarDatos = computed(
    () => !this.modoEdicion() && !this.bloqueadoPorDerivacion(),
  );

  readonly especialidadMostrada = computed(() => {
    const derivacion = this.derivacion();

    if (derivacion) {
      return { nombre: derivacion.especialidadNombre, detalle: 'Definida por la derivación' };
    }

    const especialidad = this.especialidadSeleccionada();

    return especialidad
      ? { nombre: especialidad.nombre, detalle: `${especialidad.cantidadMedicos} médicos activos` }
      : null;
  });

  inicioAgenda = computed(() =>
    sumarDias(inicioSemana(this.hoy), this.paginaAgenda() * DIAS_POR_PAGINA),
  );

  rotuloAgenda = computed(() =>
    rotuloRango(this.inicioAgenda(), sumarDias(this.inicioAgenda(), DIAS_POR_PAGINA - 1)),
  );

  patronSemanal = computed(() =>
    DIAS_SEMANA.map((dia) => {
      const tramos = this.horarios()
        .filter((h) => h.diaSemana === dia.numero && aFechaISO(h.fechaFin) >= this.hoyISO)
        .map((h) => `${aHHmm(h.horaEntrada)}-${aHHmm(h.horaSalida)}`);

      return { corto: dia.corto, largo: dia.largo, tramos: [...new Set(tramos)].sort() };
    }),
  );

  diasAgenda = computed<DiaAgenda[]>(() => {
    const idMedico = this.idMedico();
    const idPaciente = this.paciente()?.idPaciente ?? null;
    const horarios = this.horarios();
    const programadas = this.programadas();
    const excluirId = this.idCitaExcluida();
    const duracion = this.duracion();
    const inicio = this.inicioAgenda();

    return Array.from({ length: DIAS_POR_PAGINA }, (_, i) => {
      const fecha = sumarDias(inicio, i);
      const iso = aISO(fecha);

      let estado: EstadoDia = 'pasado';
      let libres = 0;

      if (iso >= this.hoyISO && idMedico !== null) {
        const tramos = tramosDelDia(horarios, iso);

        if (tramos.length === 0) {
          estado = 'cerrado';
        } else {
          const bloqueados = unirRangos(
            ocupadosDelDia(programadas, idMedico, iso, excluirId),
            ocupadosPacienteDelDia(programadas, idPaciente, iso, excluirId),
          );
          const minimo = iso === this.hoyISO ? minutosAhora() : 0;

          libres = huecosDisponibles(tramos, bloqueados, duracion, minimo).length;

          // El día se habilita si queda tiempo para una hora personalizada
          const hayTiempoLibre = huecosDisponibles(tramos, bloqueados, 1, minimo).length > 0;
          const horaAgotada = huecosDisponibles(tramos, [], 1, minimo).length === 0;

          estado = hayTiempoLibre ? 'disponible' : horaAgotada ? 'sin_horas' : 'completo';
        }
      }

      return {
        iso,
        numero: fecha.getDate(),
        etiquetaMes:
          i === 0 || fecha.getDate() === 1 ? MESES[fecha.getMonth()].substring(0, 3) : null,
        estado,
        libres,
        esHoy: iso === this.hoyISO,
      };
    });
  });

  fechaTexto = computed(() => {
    const fecha = this.fecha();
    return fecha ? formatearDiaLargo(fechaDesdeISO(fecha)) : '';
  });

  tramos = computed(() =>
    this.idMedico() !== null ? tramosDelDia(this.horarios(), this.fecha()) : [],
  );

  ocupados = computed(() =>
    ocupadosDelDia(this.programadas(), this.idMedico(), this.fecha(), this.idCitaExcluida()),
  );

  ocupadosPaciente = computed(() =>
    ocupadosPacienteDelDia(
      this.programadas(),
      this.paciente()?.idPaciente ?? null,
      this.fecha(),
      this.idCitaExcluida(),
    ),
  );

  slots = computed(() => {
    const minimo = this.fecha() === this.hoyISO ? minutosAhora() : 0;
    const bloqueados = unirRangos(this.ocupados(), this.ocupadosPaciente());
    return huecosDisponibles(this.tramos(), bloqueados, this.duracion(), minimo);
  });

  errorFecha = computed(() => {
    const fecha = this.fecha();

    if (fecha && fecha < this.hoyISO) {
      return 'La fecha no puede ser anterior a hoy.';
    }

    return null;
  });

  mensajeDisponibilidad = computed(() => {
    if (!this.fecha() || this.errorFecha()) {
      return null;
    }

    if (this.tramos().length === 0) {
      return 'El médico no atiende en la fecha seleccionada.';
    }

    return null;
  });

  errorHorario = computed(() => {
    const inicioTexto = this.horaInicio();
    const salidaTexto = this.horaSalida();

    if (!inicioTexto || !salidaTexto) {
      return null;
    }

    const inicio = aMinutos(inicioTexto);
    const salida = aMinutos(salidaTexto);

    if (inicio >= salida) {
      return 'La hora de salida debe ser posterior a la de inicio.';
    }

    if (this.fecha() === this.hoyISO && inicio < minutosAhora()) {
      return 'La hora de inicio de hoy ya pasó.';
    }

    if (
      this.tramos().length > 0 &&
      !this.tramos().some((t) => inicio >= t.inicio && salida <= t.fin)
    ) {
      return 'El horario elegido está fuera de la jornada del médico.';
    }

    const cruceMedico = this.ocupados().find((o) => seCruzan({ inicio, fin: salida }, o));

    if (cruceMedico) {
      return `El médico ya tiene otra cita programada (${minutosAHHmm(cruceMedico.inicio)} - ${minutosAHHmm(cruceMedico.fin)}).`;
    }

    const crucePaciente = this.ocupadosPaciente().find((o) => seCruzan({ inicio, fin: salida }, o));

    if (crucePaciente) {
      return `El paciente ya tiene otra cita programada en ese horario (${minutosAHHmm(crucePaciente.inicio)} - ${minutosAHHmm(crucePaciente.fin)}).`;
    }

    return null;
  });

  mismaPersona = computed(() => {
    const documentoMedico = this.documentoMedico();
    const documentoPaciente = this.paciente()?.numeroDocumento;

    return !!documentoMedico && !!documentoPaciente && documentoMedico === documentoPaciente;
  });

  formularioValido = computed(
    () =>
      this.idUsuario() !== null &&
      this.paciente() !== null &&
      this.idMedico() !== null &&
      !this.mismaPersona() &&
      this.fecha() !== '' &&
      this.errorFecha() === null &&
      !this.cargandoHorario() &&
      this.tramos().length > 0 &&
      this.horaInicio() !== '' &&
      this.horaSalida() !== '' &&
      this.errorHorario() === null &&
      this.motivo().trim().length > 0 &&
      this.motivo().length <= 200,
  );

  iniciar(): void {
    const idUsuario = Number(this.authService.getUserId());

    if (Number.isFinite(idUsuario) && idUsuario > 0) {
      this.idUsuario.set(idUsuario);
    } else {
      this.toastService.error(
        'No se pudo identificar al usuario de la sesión. Inicia sesión de nuevo.',
      );
    }

    this.busqueda$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((termino) =>
          termino.length < this.MIN_BUSQUEDA
            ? of(null)
            : this.citaService.buscarPacientes(termino).pipe(
              map((response) => ({ ok: true, lista: response.object || [] })),
              catchError(() => of({ ok: false, lista: [] as PacienteBusqueda[] })),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resultado) => {
        if (resultado === null) {
          this.resultados.set([]);
          this.buscando.set(false);
          return;
        }

        this.resultados.set(resultado.lista);
        this.errorBusqueda.set(!resultado.ok);
        this.busquedaCompleta.set(true);
        this.buscando.set(false);
      });

    this.busquedaEspecialidad$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((termino) =>
          termino.length < this.MIN_BUSQUEDA
            ? of(null)
            : this.citaService.buscarEspecialidades(termino).pipe(
              map((response) => ({
                ok: true,
                lista: response.object || [],
              })),
              catchError(() =>
                of({
                  ok: false,
                  lista: [] as EspecialidadBusqueda[],
                }),
              ),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resultado) => {
        if (resultado === null) {
          this.resultadosEspecialidad.set([]);
          this.buscandoEspecialidad.set(false);
          return;
        }

        this.resultadosEspecialidad.set(resultado.lista);
        this.errorBusquedaEspecialidad.set(!resultado.ok);
        this.busquedaEspecialidadCompleta.set(true);
        this.buscandoEspecialidad.set(false);
      });

    this.cargarInicial();
  }

  hora(minutos: number): string {
    return minutosAHHmm(minutos);
  }

  slotSeleccionado(minutos: number): boolean {
    return (
      this.horaInicio() === minutosAHHmm(minutos) &&
      this.horaSalida() === minutosAHHmm(minutos + this.duracion())
    );
  }

  claseDia(dia: DiaAgenda): string {
    if (dia.iso === this.fecha()) {
      return 'border-[#D9182A] bg-[#D9182A] text-white';
    }

    const marcaHoy = dia.esHoy ? ' ring-1 ring-[#58595B]' : '';

    switch (dia.estado) {
      case 'disponible':
        return `border-[#0d6b68]/40 bg-[#0d6b68]/10 text-[#0d6b68] hover:bg-[#0d6b68]/20${marcaHoy}`;
      case 'completo':
        return `cursor-not-allowed border-[#D9182A]/30 bg-[#D9182A]/5 text-[#D9182A]${marcaHoy}`;
      case 'cerrado':
      case 'sin_horas':
        return `cursor-not-allowed border-neutral-200 bg-neutral-50 text-neutral-400${marcaHoy}`;
      default:
        return 'cursor-not-allowed border-transparent bg-transparent text-neutral-300';
    }
  }

  textoDia(dia: DiaAgenda): string {
    switch (dia.estado) {
      case 'disponible':
        return dia.libres > 0 ? `${dia.libres} libres` : 'Ajustar';
      case 'completo':
        return 'Completo';
      case 'sin_horas':
        return 'Sin horas';
      case 'cerrado':
        return 'No atiende';
      default:
        return '';
    }
  }

  onBusquedaEspecialidadInput(valor: string): void {
    const termino = valor.trim();

    this.textoBusquedaEspecialidad.set(valor);
    this.busquedaEspecialidadCompleta.set(false);
    this.errorBusquedaEspecialidad.set(false);

    if (termino.length < this.MIN_BUSQUEDA) {
      this.resultadosEspecialidad.set([]);
      this.buscandoEspecialidad.set(false);
    } else {
      this.buscandoEspecialidad.set(true);
    }

    this.busquedaEspecialidad$.next(termino);
  }

  seleccionarEspecialidad(especialidad: EspecialidadBusqueda): void {
    if (this.bloqueadoPorDerivacion()) {
      return;
    }

    this.especialidadSeleccionada.set(especialidad);
    this.textoBusquedaEspecialidad.set('');
    this.resultadosEspecialidad.set([]);
    this.busquedaEspecialidadCompleta.set(false);
    this.buscandoEspecialidad.set(false);

    this.onEspecialidadChange(especialidad.id);
  }

  quitarEspecialidad(): void {
    if (this.bloqueadoPorDerivacion()) {
      return;
    }

    this.especialidadSeleccionada.set(null);
    this.textoBusquedaEspecialidad.set('');
    this.resultadosEspecialidad.set([]);
    this.busquedaEspecialidadCompleta.set(false);
    this.errorBusquedaEspecialidad.set(false);

    this.onEspecialidadChange(null);
  }

  onBusquedaInput(valor: string): void {
    const termino = valor.trim();

    this.textoBusqueda.set(valor);
    this.busquedaCompleta.set(false);
    this.errorBusqueda.set(false);

    if (termino.length < this.MIN_BUSQUEDA) {
      this.resultados.set([]);
      this.buscando.set(false);
    } else {
      this.buscando.set(true);
    }

    this.busqueda$.next(termino);
  }

  seleccionarPaciente(paciente: PacienteBusqueda): void {
    if (this.bloqueadoPorDerivacion()) {
      return;
    }

    this.asignarPaciente(paciente);
  }

  quitarPaciente(): void {
    if (this.bloqueadoPorDerivacion()) {
      return;
    }

    this.paciente.set(null);
    this.textoBusqueda.set('');
    this.resultados.set([]);
    this.busquedaCompleta.set(false);
  }

  onMotivoInput(valor: string): void {
    if (this.motivoBloqueado()) {
      return;
    }

    this.motivo.set(valor);
  }

  abrirCrearPaciente(): void {
    const texto = this.textoBusqueda().trim();
    this.documentoPrefill.set(/^\d{8}$/.test(texto) ? texto : '');
    this.crearPacienteAbierto.set(true);
  }

  onCodigoDerivacionInput(valor: string): void {
    this.codigoDerivacion.set(valor);
    this.errorDerivacion.set(null);
  }

  buscarDerivacion(): void {
    const codigo = this.codigoDerivacion().trim();

    if (!codigo || this.buscandoDerivacion()) {
      return;
    }

    this.buscandoDerivacion.set(true);
    this.errorDerivacion.set(null);

    this.derivacionService.buscarPorCodigo(codigo).subscribe({
      next: (response) => {
        this.buscandoDerivacion.set(false);
        this.aplicarDerivacion(response.object);
      },
      error: (error: HttpErrorResponse) => {
        this.buscandoDerivacion.set(false);
        this.errorDerivacion.set(
          error.error?.mensaje || error.error?.message || 'No se pudo buscar la derivación.',
        );
      },
    });
  }

  quitarDerivacion(): void {
    this.derivacion.set(null); // primero: libera los bloqueos
    this.codigoDerivacion.set('');
    this.errorDerivacion.set(null);
    this.cargandoNuevoPaciente.set(false);
    this.quitarPaciente();
    this.quitarEspecialidad();
    this.motivo.set('');
  }

  private aplicarDerivacion(derivacion: DerivacionCita): void {
    if (derivacion.estado !== ESTADO_DERIVACION.PENDIENTE) {
      this.errorDerivacion.set(mensajeBloqueoDerivacion(derivacion.estado));
      return;
    }

    // Limpia la selección manual antes de activar el bloqueo
    this.quitarPaciente();
    this.quitarEspecialidad();
    this.crearPacienteAbierto.set(false);

    this.derivacion.set(derivacion);
    this.motivo.set(derivacion.motivo);
    this.onEspecialidadChange(derivacion.idEspecialidad); // solo médicos de esa especialidad
    this.cargarPacienteDerivado(derivacion);
  }

  private asignarPaciente(paciente: PacienteBusqueda): void {
    this.paciente.set(paciente);
    this.textoBusqueda.set('');
    this.resultados.set([]);
    this.busquedaCompleta.set(false);
    this.buscando.set(false);
  }

  private cargarPacienteDerivado(derivacion: DerivacionCita): void {
    this.cargandoNuevoPaciente.set(true);

    this.citaService.obtenerPaciente(derivacion.idPaciente).subscribe({
      next: (response) => {
        if (this.derivacion() !== derivacion) {
          return; // respuesta obsoleta
        }

        const p = response.object;

        this.asignarPaciente({
          idPaciente: p.id,
          nombre: `${p.nombre} ${p.apellidos}`.trim(),
          tipoDocumento: p.codigoTipoDocumento,
          numeroDocumento: p.numeroDocumento,
          genero: p.genero,
        });
        this.cargandoNuevoPaciente.set(false);
      },
      error: (error) => {
        if (this.derivacion() !== derivacion) {
          return;
        }

        console.error(error);
        this.toastService.error('No se pudieron cargar los datos del paciente de la derivación.');
        this.quitarDerivacion();
      },
    });
  }

  onPacienteCreado(creado: PacienteRespuesta): void {
    this.cargandoNuevoPaciente.set(true);

    this.citaService.obtenerPaciente(creado.id).subscribe({
      next: (response) => {
        if (this.bloqueadoPorDerivacion()) {
          return;
        }

        const p = response.object;

        this.seleccionarPaciente({
          idPaciente: p.id,
          nombre: `${p.nombre} ${p.apellidos}`.trim(),
          tipoDocumento: p.codigoTipoDocumento,
          numeroDocumento: p.numeroDocumento,
          genero: p.genero,
        });
        this.cargandoNuevoPaciente.set(false);
      },
      error: (error) => {
        if (this.bloqueadoPorDerivacion()) {
          return;
        }

        console.error(error);
        this.toastService.warning(
          'El paciente fue creado, pero no se pudo cargar. Búscalo por su documento.',
        );
        this.cargandoNuevoPaciente.set(false);
      },
    });
  }

  private cargarInicial(): void {
    this.cargandoInicial.set(true);

    forkJoin({
      especialidades: this.citaService.listarEspecialidadesResumen(),
      programadas: this.citaService.listar(1),
    }).subscribe({
      next: ({ especialidades, programadas }) => {
        this.especialidades.set(especialidades.object || []);
        this.programadas.set((programadas.object || []).map(normalizarCita));
        this.cargandoInicial.set(false);
        this.alCargarDatos();
      },
      error: (error) => {
        console.error(error);
        this.toastService.error('No se pudieron cargar los datos del formulario.');
        this.cargandoInicial.set(false);
        this.onClose();
      },
    });
  }

  protected cargarMedicos(idEspecialidad: number, respaldo?: MedicoResumen): void {
    this.cargandoMedicos.set(true);

    this.citaService.listarMedicosPorEspecialidad(idEspecialidad).subscribe({
      next: (response) => {
        if (this.idEspecialidad() !== idEspecialidad) {
          return;
        }

        const lista = response.object || [];

        this.medicos.set(
          respaldo && !lista.some((m) => m.idMedico === respaldo.idMedico)
            ? [respaldo, ...lista]
            : lista,
        );
        this.cargandoMedicos.set(false);
      },
      error: (error) => {
        console.error(error);
        this.toastService.error('No se pudieron cargar los médicos de la especialidad.');
        this.cargandoMedicos.set(false);
      },
    });
  }

  protected cargarEspecialidadSeleccionada(
    idEspecialidad: number,
    nombreEspecialidad: string,
  ): void {
    const nombre = nombreEspecialidad?.trim();

    if (!nombre || nombre.length < this.MIN_BUSQUEDA) {
      return;
    }

    this.citaService.buscarEspecialidades(nombre).subscribe({
      next: (response) => {
        const especialidad = response.object?.find((item) => item.id === idEspecialidad);

        if (especialidad) {
          this.especialidadSeleccionada.set(especialidad);
          this.textoBusquedaEspecialidad.set('');
          this.resultadosEspecialidad.set([]);
          this.busquedaEspecialidadCompleta.set(false);
        }
      },
      error: (error) => console.error(error),
    });
  }

  protected cargarHorarios(idMedico: number, idEmpleadoConocido?: number): void {
    this.cargandoHorario.set(true);

    const idEmpleado$ =
      idEmpleadoConocido !== undefined
        ? of(idEmpleadoConocido)
        : this.citaService.obtenerMedico(idMedico).pipe(
          tap((r) => {
            if (this.idMedico() === idMedico) {
              this.documentoMedico.set(r.object.numeroDocumento);
            }
          }),
          map((r) => r.object.idEmpleado),
        );

    idEmpleado$.pipe(switchMap((id) => this.citaService.obtenerHorarios(id))).subscribe({
      next: (response) => {
        if (this.idMedico() === idMedico) {
          this.horarios.set(response.object?.horarios ?? []);
          this.cargandoHorario.set(false);
        }
      },
      error: (error) => {
        console.error(error);
        this.toastService.error('No se pudo cargar el horario del médico.');
        this.cargandoHorario.set(false);
      },
    });
  }

  private recargarProgramadas(): void {
    this.citaService.listar(1).subscribe({
      next: (response) => this.programadas.set((response.object || []).map(normalizarCita)),
      error: (error) => console.error(error),
    });
  }

  private limpiarHoras(): void {
    this.horaInicio.set('');
    this.horaSalida.set('');
  }

  onEspecialidadChange(id: number | null): void {
    this.idEspecialidad.set(id);
    this.idMedico.set(null);
    this.documentoMedico.set(null);
    this.medicos.set([]);
    this.horarios.set([]);
    this.fecha.set('');
    this.limpiarHoras();

    if (id !== null) {
      this.cargarMedicos(id);
    }
  }

  onMedicoChange(id: number | null): void {
    this.idMedico.set(id);
    this.documentoMedico.set(null);
    this.horarios.set([]);
    this.fecha.set('');
    this.paginaAgenda.set(0);
    this.limpiarHoras();

    if (id !== null) {
      this.cargarHorarios(id);
    }
  }

  paginaAnterior(): void {
    this.paginaAgenda.update((pagina) => Math.max(pagina - 1, 0));
  }

  paginaSiguiente(): void {
    this.paginaAgenda.update((pagina) => Math.min(pagina + 1, MAXIMO_PAGINAS));
  }

  seleccionarDia(dia: DiaAgenda): void {
    if (dia.estado !== 'disponible') {
      return;
    }

    this.fecha.set(dia.iso);
    this.limpiarHoras();
  }

  onDuracionChange(valor: number): void {
    this.duracion.set(valor);

    const inicio = this.horaInicio();
    if (inicio) {
      this.horaSalida.set(minutosAHHmm(aMinutos(inicio) + valor));
    }
  }

  seleccionarSlot(minutos: number): void {
    this.horaInicio.set(minutosAHHmm(minutos));
    this.horaSalida.set(minutosAHHmm(minutos + this.duracion()));
  }

  guardar(): void {
    const idUsuario = this.idUsuario();
    const paciente = this.paciente();
    const idMedico = this.idMedico();

    if (
      !this.formularioValido() ||
      this.guardando() ||
      idUsuario === null ||
      paciente === null ||
      idMedico === null
    ) {
      return;
    }

    const dto: CitaDTO = {
      idPaciente: paciente.idPaciente,
      idMedico,
      idUsuario,
      fechaCita: this.fecha(),
      horaInicio: this.horaInicio(),
      horaSalida: this.horaSalida(),
      motivo: this.motivo().trim(),
    };

    this.guardando.set(true);

    this.enviar(dto).subscribe({
      next: (response) => {
        this.toastService.success(response?.mensaje || this.mensajeExito);
        this.guardando.set(false);
        this.alGuardar(response.object);
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
        this.toastService.error(error.error?.mensaje || 'No se pudo guardar la cita.');
        this.guardando.set(false);

        if (error.status === 409) {
          this.recargarProgramadas();
        }
      },
    });
  }
}
