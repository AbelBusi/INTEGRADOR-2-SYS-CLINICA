export const ZONA_HORARIA = 'America/Lima';

export interface FechaSimple {
  anio: number;
  mes: number;
  dia: number;
}

export function obtenerHoyLima(): FechaSimple {
  const partes = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone: ZONA_HORARIA,
  }).formatToParts(new Date());

  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return { anio: valor('year'), mes: valor('month') - 1, dia: valor('day') };
}
