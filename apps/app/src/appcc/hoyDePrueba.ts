import type { FechaOperativa } from '@estook/dominio';
import type { AppccDeHoy, Problema } from './contrato.ts';

/** Un día de ejemplo para las pruebas: dos neveras, el vistazo y una zona de limpieza, sin hacer nada. */
export const hoyConDosNeveras: AppccDeHoy = {
  listo: true,
  puede: { apunta: true, lleva: true, configura: true },
  plan: {
    forma: 'sencillo',
    apuntaTemperaturas: true,
    abreA: '08:40',
    cierraA: '23:30',
    zonaHoraria: 'Europe/Madrid',
    corte: '05:00',
  },
  dia: '2026-12-27',
  hora: '08:41',
  equipos: [
    { id: 'n1', nombre: 'Nevera', sitio: 'cocina', guarda: ['carne'], limite: 4, motivo: null },
    {
      id: 'n2',
      nombre: 'Congelador',
      sitio: 'cocina',
      guarda: ['congelado'],
      limite: -18,
      motivo: null,
    },
  ],
  zonas: [
    {
      id: 'z1',
      nombre: 'Suelo',
      conQue: null,
      cada: 'dia',
      diaDeLaSemana: null,
      diaDelMes: null,
      pasos: [],
      personaId: null,
    },
  ],
  tareas: [
    {
      tipo: 'temperaturas',
      clave: 'temperaturas:cocina',
      sitio: 'cocina',
      equipos: ['n1', 'n2'],
      hecha: false,
      hizo: null,
      bien: true,
    },
    { tipo: 'vistazo', clave: 'vistazo', hecha: false, hizo: null, bien: true },
    {
      tipo: 'limpieza',
      clave: 'limpieza:z1',
      zonaId: 'z1',
      tocaba: '2026-12-27' as FechaOperativa,
      hecha: false,
      hizo: null,
      bien: true,
    },
  ],
  pedidos: [],
  problemas: [],
  ayer: [],
  noSeAbre: false,
  cierre: null,
};

export const unProblema: Problema = {
  id: 'p1',
  dia: '2026-12-27',
  deQue: 'equipo',
  titulo: 'Nevera a 9 °C',
  equipoId: 'n1',
  albaranId: null,
  grados: 9,
  limite: 4,
  personaId: 'marcos',
  quien: 'Marcos',
  hora: '08:41',
  abiertoEn: '2026-12-27T07:41:00.000Z',
  pasos: [],
  resuelto: null,
  medirEn: null,
  fotos: [],
};
