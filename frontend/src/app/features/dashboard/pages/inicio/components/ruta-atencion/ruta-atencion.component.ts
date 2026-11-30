import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-ruta-atencion',
  standalone: true,
  templateUrl: './ruta-atencion.component.html',
})
export class RutaAtencionComponent {
  readonly etapas = [
    {
      titulo: 'Admisión',
      icon: 'how_to_reg',
      tareas: [
        'Verificar la identidad del paciente.',
        'Registrar o actualizar sus datos personales.',
        'Confirmar el tipo de seguro.',
      ],
    },
    {
      titulo: 'Cita',
      icon: 'event_available',
      tareas: [
        'Elegir la especialidad y el profesional.',
        'Programar según el horario disponible.',
        'Informar al paciente la fecha y la hora.',
      ],
    },
    {
      titulo: 'Consulta',
      icon: 'medical_services',
      tareas: [
        'Revisar los antecedentes en la historia clínica.',
        'Registrar el diagnóstico.',
        'Explicar las indicaciones al paciente.',
      ],
    },
    {
      titulo: 'Seguimiento',
      icon: 'assignment_turned_in',
      tareas: [
        'Entregar los documentos de la atención.',
        'Coordinar controles o derivaciones.',
        'Verificar la continuidad del tratamiento.',
      ],
    },
  ];

  readonly activa = signal(0);
  readonly etapa = computed(() => this.etapas[this.activa()]);
}
