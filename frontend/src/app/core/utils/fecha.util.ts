export const ZONA_HORARIA_PERU = 'America/Lima';

const formatoPartesPeru = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA_HORARIA_PERU,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
});

const dos = (valor: number): string => String(valor).padStart(2, '0');

/**
 * Fecha y hora actual de Perú como "reloj local": getFullYear(), getHours(), etc. devuelven
 * los valores de Lima, sin importar la zona del navegador o del servidor.
 * Sirve para mostrar y para comparar con fechas y horas de la API.
 * No usar para medir tiempo transcurrido (para eso, Date.now()).
 */
export function ahoraPeru(instante: Date = new Date()): Date {
  const partes: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};

  for (const parte of formatoPartesPeru.formatToParts(instante)) {
    partes[parte.type] = Number(parte.value);
  }

  return new Date(
    partes.year!,
    partes.month! - 1,
    partes.day!,
    partes.hour!,
    partes.minute!,
    partes.second!,
  );
}

/** Date -> 'YYYY-MM-DD' usando sus valores locales (sin pasar por UTC). */
export function aFechaIso(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

/** Fecha de hoy en Perú como 'YYYY-MM-DD'. */
export function hoyPeru(): string {
  return aFechaIso(ahoraPeru());
}

/** Texto de un instante real (por defecto, ahora) en hora de Perú. */
export function formatearInstantePeru(instante: Date = new Date()): string {
  return instante.toLocaleString('es-PE', { timeZone: ZONA_HORARIA_PERU });
}
