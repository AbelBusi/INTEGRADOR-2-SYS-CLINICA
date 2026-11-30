import { Component, computed, signal } from '@angular/core';

import { FECHAS_SALUD, MESES } from '../../data/fechas-salud';
import { obtenerHoyLima } from '../../utils/fecha-lima';

@Component({
  selector: 'app-calendario-mensual',
  standalone: true,
  templateUrl: './calendario-mensual.component.html',
})
export class CalendarioMensualComponent {
  private readonly hoy = obtenerHoyLima();

  readonly diasSemana = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

  private readonly periodo = signal({ anio: this.hoy.anio, mes: this.hoy.mes });

  readonly diaSeleccionado = signal<number | null>(null);

  readonly titulo = computed(() => {
    const { anio, mes } = this.periodo();
    return `${MESES[mes]} ${anio}`;
  });

  readonly eventos = computed(() =>
    FECHAS_SALUD.filter((evento) => evento.mes === this.periodo().mes),
  );

  readonly celdas = computed(() => {
    const { anio, mes } = this.periodo();
    const vacias = (new Date(anio, mes, 1).getDay() + 6) % 7;
    const totalDias = new Date(anio, mes + 1, 0).getDate();
    const esMesActual = anio === this.hoy.anio && mes === this.hoy.mes;
    const diasConEvento = new Set(this.eventos().map((evento) => evento.dia));

    return [
      ...Array.from({ length: vacias }, () => null),
      ...Array.from({ length: totalDias }, (_, indice) => ({
        dia: indice + 1,
        esHoy: esMesActual && indice + 1 === this.hoy.dia,
        esDomingo: (vacias + indice) % 7 === 6,
        tieneEvento: diasConEvento.has(indice + 1),
      })),
    ];
  });

  cambiarMes(desplazamiento: number): void {
    this.diaSeleccionado.set(null);
    this.periodo.update(({ anio, mes }) => {
      const fecha = new Date(anio, mes + desplazamiento, 1);
      return { anio: fecha.getFullYear(), mes: fecha.getMonth() };
    });
  }

  irAHoy(): void {
    this.diaSeleccionado.set(null);
    this.periodo.set({ anio: this.hoy.anio, mes: this.hoy.mes });
  }

  seleccionar(dia: number): void {
    this.diaSeleccionado.update((actual) => (actual === dia ? null : dia));
  }
}
