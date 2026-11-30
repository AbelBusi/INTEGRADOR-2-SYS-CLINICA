import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-higiene-manos',
  standalone: true,
  templateUrl: './higiene-manos.component.html',
})
export class HigieneManosComponent {
  readonly momentos = [
    {
      titulo: 'Antes de tocar al paciente',
      motivo: 'Protege al paciente de los gérmenes que se llevan en las manos.',
    },
    {
      titulo: 'Antes de una tarea limpia o aséptica',
      motivo: 'Evita que ingresen gérmenes al organismo del paciente.',
    },
    {
      titulo: 'Después del riesgo de exposición a fluidos corporales',
      motivo: 'Protege al personal y al entorno de atención.',
    },
    {
      titulo: 'Después de tocar al paciente',
      motivo: 'Evita la propagación de gérmenes al salir del contacto.',
    },
    {
      titulo: 'Después del contacto con el entorno del paciente',
      motivo: 'Aplica aunque no se haya tocado al paciente.',
    },
  ];

  readonly activo = signal(0);
  readonly momento = computed(() => this.momentos[this.activo()]);
}
