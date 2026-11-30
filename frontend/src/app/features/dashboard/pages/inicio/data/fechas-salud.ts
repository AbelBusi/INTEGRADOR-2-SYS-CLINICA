import { FechaSimple } from '../utils/fecha-lima';

export interface FechaSalud {
  mes: number;
  dia: number;
  nombre: string;
}

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const fecha = (mes: number, dia: number, nombre: string): FechaSalud => ({
  mes: mes - 1,
  dia,
  nombre,
});

export const FECHAS_SALUD: FechaSalud[] = [
  fecha(1, 30, 'Día Mundial de las Enfermedades Tropicales Desatendidas'),
  fecha(2, 4, 'Día Mundial contra el Cáncer'),
  fecha(2, 15, 'Día Internacional contra el Cáncer Infantil'),
  fecha(3, 3, 'Día Mundial de la Audición'),
  fecha(3, 4, 'Día Mundial de la Obesidad'),
  fecha(3, 22, 'Día Mundial del Agua'),
  fecha(3, 24, 'Día Mundial de la Tuberculosis'),
  fecha(4, 7, 'Día Mundial de la Salud'),
  fecha(4, 14, 'Día Mundial de la Enfermedad de Chagas'),
  fecha(4, 25, 'Día Mundial del Paludismo'),
  fecha(4, 28, 'Día Mundial de la Seguridad y la Salud en el Trabajo'),
  fecha(5, 5, 'Día Mundial de la Higiene de Manos'),
  fecha(5, 12, 'Día Internacional de la Enfermería'),
  fecha(5, 17, 'Día Mundial de la Hipertensión'),
  fecha(5, 31, 'Día Mundial sin Tabaco'),
  fecha(6, 14, 'Día Mundial del Donante de Sangre'),
  fecha(7, 28, 'Día Mundial contra la Hepatitis'),
  fecha(8, 14, 'Día Interamericano de la Calidad del Aire'),
  fecha(9, 10, 'Día Mundial para la Prevención del Suicidio'),
  fecha(9, 17, 'Día Mundial de la Seguridad del Paciente'),
  fecha(9, 21, 'Día Mundial del Alzheimer'),
  fecha(9, 28, 'Día Mundial contra la Rabia'),
  fecha(9, 29, 'Día Mundial del Corazón'),
  fecha(10, 1, 'Día Internacional de las Personas Mayores'),
  fecha(10, 10, 'Día Mundial de la Salud Mental'),
  fecha(10, 15, 'Día Mundial del Lavado de Manos'),
  fecha(10, 24, 'Día Mundial contra la Poliomielitis'),
  fecha(10, 29, 'Día Mundial del Accidente Cerebrovascular'),
  fecha(11, 14, 'Día Mundial de la Diabetes'),
  fecha(11, 17, 'Día Mundial del Prematuro'),
  fecha(11, 25, 'Día Internacional de la Eliminación de la Violencia contra la Mujer'),
  fecha(12, 1, 'Día Mundial del Sida'),
  fecha(12, 3, 'Día Internacional de las Personas con Discapacidad'),
  fecha(12, 12, 'Día de la Cobertura Sanitaria Universal'),
];

export function proximaFechaSalud(hoy: FechaSimple) {
  const inicio = Date.UTC(hoy.anio, hoy.mes, hoy.dia);

  return FECHAS_SALUD.map((evento) => {
    let destino = Date.UTC(hoy.anio, evento.mes, evento.dia);

    if (destino < inicio) {
      destino = Date.UTC(hoy.anio + 1, evento.mes, evento.dia);
    }

    return { ...evento, faltan: Math.round((destino - inicio) / 86_400_000) };
  }).reduce((cercana, actual) => (actual.faltan < cercana.faltan ? actual : cercana));
}
