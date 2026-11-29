const pad = (n: number): string => String(n).padStart(2, '0');

export const LIMITE_DIAS_DESCANSO = 30;
export const MINUTOS_PARA_CANCELAR = 20;

export function hoyIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Días del periodo contando inicio y fin (del 1 al 3 = 3 días). */
export function calcularDias(inicio: string, fin: string): number | null {
  if (!inicio || !fin || fin < inicio) {
    return null;
  }

  const [ai, mi, di] = inicio.split('-').map(Number);
  const [af, mf, df] = fin.split('-').map(Number);
  const ms = Date.UTC(af, mf - 1, df) - Date.UTC(ai, mi - 1, di);

  return Math.round(ms / 86_400_000) + 1;
}

/** 'YYYY-MM-DD...' -> 'dd/MM/yyyy' sin pasar por Date (evita desfases de zona horaria). */
export function formatearFecha(iso: string | null | undefined): string {
  if (!iso || iso.length < 10) {
    return '—';
  }

  const [a, m, d] = iso.substring(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** 'YYYY-MM-DDTHH:mm:ss' -> 'dd/MM/yyyy HH:mm:ss' */
export function formatearFechaHora(iso: string | null | undefined): string {
  if (!iso || iso.length < 19) {
    return '—';
  }

  return `${formatearFecha(iso)} ${iso.substring(11, 19)}`;
}

export function textoDias(dias: number | null | undefined): string {
  if (!dias) {
    return '—';
  }

  return `${dias} ${dias === 1 ? 'día' : 'días'}`;
}

export function etiquetaMetodo(metodo: string): string {
  switch (metodo) {
    case 'TOTP':
      return 'Verificación en dos pasos (TOTP)';
    case 'CODIGO_TEMPORAL':
      return 'Código de verificación temporal';
    default:
      return metodo;
  }
}

export function mensajeError(error: any, porDefecto: string): string {
  return error?.error?.mensaje || error?.error?.message || porDefecto;
}

/** 'A3F9C2E1…' -> 'A3F9C2E1 · 7B04D8E2' (primeros y últimos 8 caracteres). */
export function hashCorto(hash: string | null | undefined): string {
  if (!hash) {
    return '—';
  }

  return `${hash.substring(0, 8)} · ${hash.substring(hash.length - 8)}`.toUpperCase();
}

/** '2026-11-04T12:42:10' -> '04 nov 2026 · 12:42 a. m.' */
export function formatearFechaEvento(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }

  const fecha = new Date(iso);

  if (Number.isNaN(fecha.getTime())) {
    return '—';
  }

  const dia = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(fecha);
  const hora = new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(fecha);

  return `${dia} · ${hora}`;
}

/** Suma días a una fecha 'YYYY-MM-DD' sin pasar por zonas horarias. */
export function sumarDias(iso: string, dias: number): string {
  if (!iso) {
    return '';
  }

  const [a, m, d] = iso.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d + dias));

  return `${fecha.getUTCFullYear()}-${pad(fecha.getUTCMonth() + 1)}-${pad(fecha.getUTCDate())}`;
}

/** 872 -> '14:32' */
export function formatearCuenta(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** URL pública que se imprime en el QR del documento. */
export function urlVerificacion(codigoDocumento: string): string {
  return `${window.location.origin}/verificar/${codigoDocumento}`;
}
