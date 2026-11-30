export interface Politica {
  id: string;
  titulo: string;
  resumen: string;
  icon: string;
  base: string;
  puntos: { titulo: string; detalle: string }[];
}

export const POLITICAS: Politica[] = [
  {
    id: 'derechos',
    titulo: 'Derechos del paciente',
    resumen: 'Acceso, información y consentimiento',
    icon: 'gavel',
    base: 'Resumen basado en la Ley N° 29414 y su reglamento.',
    puntos: [
      {
        titulo: 'Acceso a los servicios',
        detalle:
          'La atención de emergencia no se condiciona a la presentación de documentos ni a garantías de pago.',
      },
      {
        titulo: 'Acceso a la información',
        detalle:
          'Recibir información comprensible sobre su estado de salud, tratamiento y el personal que lo atiende.',
      },
      {
        titulo: 'Atención digna',
        detalle:
          'Ser atendido por personal autorizado, con respeto a su intimidad y sin discriminación.',
      },
      {
        titulo: 'Consentimiento informado',
        detalle:
          'Aceptar o rechazar procedimientos de forma libre e informada, con las excepciones que fija la ley.',
      },
      {
        titulo: 'Reclamos e historia clínica',
        detalle: 'Presentar reclamos, recibir respuesta y acceder a su historia clínica.',
      },
    ],
  },
  {
    id: 'datos',
    titulo: 'Privacidad de datos',
    resumen: 'Confidencialidad de la información',
    icon: 'lock',
    base: 'Marco de referencia: Ley N° 29733, de Protección de Datos Personales.',
    puntos: [
      {
        titulo: 'Finalidad',
        detalle:
          'Los datos del paciente se utilizan solo para la atención y la gestión autorizada.',
      },
      {
        titulo: 'Acceso restringido',
        detalle: 'Cada usuario consulta únicamente la información que requiere para sus funciones.',
      },
      {
        titulo: 'Reserva',
        detalle: 'No se comentan ni comparten datos clínicos con personas no autorizadas.',
      },
      {
        titulo: 'Documentos',
        detalle: 'Los documentos impresos se resguardan y no se dejan a la vista.',
      },
    ],
  },
  {
    id: 'bioseguridad',
    titulo: 'Bioseguridad',
    resumen: 'Prevención de infecciones',
    icon: 'sanitizer',
    base: 'Pautas generales de prevención.',
    puntos: [
      {
        titulo: 'Higiene de manos',
        detalle: 'Cumplir los cinco momentos recomendados por la Organización Mundial de la Salud.',
      },
      {
        titulo: 'Protección personal',
        detalle: 'Usar el equipo de protección que corresponda al riesgo de cada procedimiento.',
      },
      {
        titulo: 'Residuos',
        detalle:
          'Segregar los residuos en el punto donde se generan y en el recipiente correspondiente.',
      },
      {
        titulo: 'Punzocortantes',
        detalle: 'Desechar agujas y material cortante en recipientes rígidos.',
      },
    ],
  },
  {
    id: 'sistema',
    titulo: 'Uso del sistema',
    resumen: 'Cuidado de la cuenta y la sesión',
    icon: 'computer',
    base: 'Pautas generales de seguridad de la información.',
    puntos: [
      {
        titulo: 'Cuenta personal',
        detalle: 'El usuario y la contraseña son personales y no se comparten.',
      },
      {
        titulo: 'Cierre de sesión',
        detalle: 'Cerrar sesión al terminar o al alejarse del equipo.',
      },
      {
        titulo: 'Registro oportuno',
        detalle: 'Registrar la información completa y veraz en el momento que corresponde.',
      },
      {
        titulo: 'Incidentes',
        detalle: 'Informar de inmediato cualquier acceso sospechoso o pérdida de información.',
      },
    ],
  },
];
