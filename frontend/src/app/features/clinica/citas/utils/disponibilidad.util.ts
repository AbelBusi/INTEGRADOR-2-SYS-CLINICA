import { HorarioDia } from '../../horarios/interface/horario.interface';
import { ahoraPeru } from '../../../../core/utils/fecha.util';
import {
  MESES,
  aFechaISO,
  aHHmm,
  aMinutos,
  diaSemanaDeFecha,
  fechaDesdeISO,
} from '../../horarios/utils/calendario.util';
import { Cita, CitaFila } from '../interface/cita.interface';

export interface Tramo {
  inicio: number;
  fin: number;
}

export function normalizarCita(cita: Cita): CitaFila {
  return {
    ...cita,
    fecha: aFechaISO(cita.fechaCita),
    inicio: aHHmm(cita.horaInicio),
    salida: aHHmm(cita.horaSalida),
  };
}

export function minutosAHHmm(minutos: number): string {
  const horas = String(Math.floor(minutos / 60)).padStart(2, '0');
  const resto = String(minutos % 60).padStart(2, '0');
  return `${horas}:${resto}`;
}

export function minutosAhora(): number {
  const ahora = ahoraPeru();
  return ahora.getHours() * 60 + ahora.getMinutes();
}

export function seCruzan(a: Tramo, b: Tramo): boolean {
  return a.inicio < b.fin && a.fin > b.inicio;
}

export function tramosDelDia(horarios: HorarioDia[], fechaISO: string): Tramo[] {
  if (!fechaISO) {
    return [];
  }

  const dia = diaSemanaDeFecha(fechaDesdeISO(fechaISO));

  return horarios
    .filter(
      (h) =>
        h.diaSemana === dia &&
        aFechaISO(h.fechaInicio) <= fechaISO &&
        aFechaISO(h.fechaFin) >= fechaISO,
    )
    .map((h) => ({ inicio: aMinutos(h.horaEntrada), fin: aMinutos(h.horaSalida) }))
    .filter((tramo) => tramo.fin > tramo.inicio)
    .sort((a, b) => a.inicio - b.inicio);
}

export function ocupadosDelDia(
  citas: CitaFila[],
  idMedico: number | null,
  fechaISO: string,
  excluirId: number | null,
): Tramo[] {
  if (idMedico === null || !fechaISO) {
    return [];
  }

  return citas
    .filter(
      (c) =>
        c.estado === 1 && c.idMedico === idMedico && c.fecha === fechaISO && c.id !== excluirId,
    )
    .map((c) => ({ inicio: aMinutos(c.inicio), fin: aMinutos(c.salida) }))
    .sort((a, b) => a.inicio - b.inicio);
}

export function huecosDisponibles(
  tramos: Tramo[],
  ocupados: Tramo[],
  duracion: number,
  minimoInicio: number,
): number[] {
  const huecos: number[] = [];
  // Hoy se empieza desde el siguiente múltiplo de 5 minutos
  const desde = Math.ceil(minimoInicio / 5) * 5;

  for (const tramo of tramos) {
    let inicio = Math.max(tramo.inicio, desde);

    while (inicio + duracion <= tramo.fin) {
      const candidato = { inicio, fin: inicio + duracion };
      const cruce = ocupados.find((o) => seCruzan(candidato, o));

      if (cruce) {
        inicio = cruce.fin; // continúa donde termina la cita ocupada
        continue;
      }

      huecos.push(inicio);
      inicio += duracion;
    }
  }

  return huecos;
}

export function rotuloRango(inicio: Date, fin: Date): string {
  const mes = (fecha: Date): string => MESES[fecha.getMonth()].substring(0, 3);
  return `${inicio.getDate()} ${mes(inicio)} - ${fin.getDate()} ${mes(fin)} ${fin.getFullYear()}`;
}
