import {
  COMO_ES_EL_PROCESO,
  comoReloj,
  cuantoTiempo,
  DIAS_DE_LA_SEMANA,
  diasEntre,
  enGrados,
  fechaOperativa,
  type CadaCuanto,
  type LoQueSeGuarda,
  type ProcesoDelAppcc,
  type QueSeApunta,
} from '@estook/dominio';
import type { TipoDeControl } from './piezas.tsx';
import type {
  AppccDeHoy,
  ElProblemaDeAhora,
  EquipoDeFrio,
  PedidoDeHoy,
  Problema,
  TareaDeHoy,
  UnaFreidora,
  UnProceso,
  ZonaDeLimpieza,
} from './contrato.ts';

/** Las cuentas y las frases de «Hoy» (0236): lo que se dice de cada control, sin pintar nada. */

const EN_LETRA = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

/** «Te toca una cosa», «Te tocan dos cosas». */
export function cuantasTocan(cuantas: number): string {
  const letra = EN_LETRA[cuantas] ?? String(cuantas);
  return cuantas === 1 ? 'Te toca una cosa' : `Te tocan ${letra} cosas`;
}

export function elSaludo(hora: string): string {
  const h = Number(hora.slice(0, 2));
  return h >= 5 && h < 13 ? 'Buenos días' : h >= 13 && h < 21 ? 'Buenas tardes' : 'Buenas noches';
}

const esCongelador = (e: Pick<EquipoDeFrio, 'guarda' | 'limite'>) =>
  e.guarda.includes('congelado') && e.limite < 0;

/** «Neveras y congelador», según lo que hay. */
export function losEquiposSeLlaman(
  equipos: readonly Pick<EquipoDeFrio, 'guarda' | 'limite'>[],
): string {
  const congeladores = equipos.filter(esCongelador).length;
  const neveras = equipos.length - congeladores;
  const unas = neveras === 1 ? 'Nevera' : 'Neveras';
  const otros = congeladores === 1 ? 'congelador' : 'congeladores';
  if (congeladores === 0) return unas;
  if (neveras === 0) return otros.charAt(0).toUpperCase() + otros.slice(1);
  return `${unas} y ${otros}`;
}

export function tipoDelEquipo(e: Pick<EquipoDeFrio, 'guarda' | 'limite'>): TipoDeControl {
  return esCongelador(e) ? 'helado' : 'frio';
}

/** «4 °C o menos». */
export const oMenos = (limite: number) => `${enGrados(limite)} o menos`;

/** Lo que guarda un equipo, en una línea: «Carne, pescado y comida hecha». */
export const LO_QUE_GUARDA_EN_CORTO: Readonly<Record<LoQueSeGuarda, string>> = {
  comida_hecha: 'comida hecha',
  se_sirve_hoy: 'lo que se sirve en 24 horas',
  carne: 'carne',
  aves: 'pollo y preparados',
  picada: 'carne picada',
  despojos: 'casquería',
  pescado: 'pescado',
  congelado: 'congelados',
  envasado: 'envasados',
};

export function losEquiposDe(datos: AppccDeHoy, ids: readonly string[]): readonly EquipoDeFrio[] {
  return datos.equipos.filter((e) => ids.includes(e.id));
}

export function cadaCuantoEnCorto(cada: CadaCuanto): string {
  return cada === 'dia' ? 'Cada día' : cada === 'semana' ? 'Cada semana' : 'Cada mes';
}

/** «Cada día», «Los domingos», «Cada mes, el día 1». */
export function cadaCuantoSeLimpia(z: {
  readonly cada: CadaCuanto;
  readonly diaDeLaSemana: number | null;
  readonly diaDelMes: number | null;
}): string {
  if (z.cada === 'dia') return 'Cada día';
  if (z.cada === 'mes') return `Cada mes, el día ${String(z.diaDelMes ?? 1)}`;
  const dia = (DIAS_DE_LA_SEMANA[(z.diaDeLaSemana ?? 1) - 1] ?? '').toLocaleLowerCase('es');
  return `Los ${dia.endsWith('s') ? dia : `${dia}s`}`;
}

/** Los minutos desde la hora de corte: las 00:30 son después de las 23:00. */
function desdeElCorte(hora: string, corte: string): number {
  const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  return (minutos(hora) - minutos(corte) + 1440) % 1440;
}

/** Desde una hora antes de cerrar, lo que manda es cerrar la cocina. Sin hora de cierre, nunca. */
export function tocaCerrar(hora: string, cierraA: string | null, corte: string): boolean {
  if (cierraA === null || hora === '') return false;
  return desdeElCorte(hora, corte) >= desdeElCorte(cierraA, corte) - 60;
}

export const deAbrir = (t: TareaDeHoy) => t.tipo === 'temperaturas' || t.tipo === 'vistazo';

export const elPedidoEsta = (p: PedidoDeHoy) =>
  p.estado === 'revisado' || p.estado === 'sin_revisar' || p.estado === 'no_hace_falta';

/** Cuántos van y de cuántos: los controles y los pedidos que ya han llegado. */
export function comoVaElDia(datos: AppccDeHoy): {
  readonly hechos: number;
  readonly de: number;
} {
  const llegados = datos.pedidos.filter(
    (p) => p.estado !== 'por_llegar' && p.estado !== 'no_hace_falta',
  );
  return {
    hechos: datos.tareas.filter((t) => t.hecha).length + llegados.filter(elPedidoEsta).length,
    de: datos.tareas.length + llegados.length,
  };
}

export const losAbiertos = (datos: AppccDeHoy) =>
  datos.problemas.filter((p) => p.resuelto === null);

export function enMinutos(minutos: number): string {
  if (minutos < 1) return 'menos de un minuto';
  if (minutos < 60) return `${String(minutos)} ${minutos === 1 ? 'minuto' : 'minutos'}`;
  const horas = Math.trunc(minutos / 60);
  if (horas < 24) return `${String(horas)} ${horas === 1 ? 'hora' : 'horas'}`;
  const dias = Math.trunc(horas / 24);
  return `${String(dias)} ${dias === 1 ? 'día' : 'días'}`;
}

/** El nombre del equipo, o el título del problema si no es de una nevera. */
export function deQuienEs(problema: Problema, datos: Pick<AppccDeHoy, 'equipos'>): string {
  return datos.equipos.find((e) => e.id === problema.equipoId)?.nombre ?? problema.titulo;
}

/** Lo que falta en un problema abierto. */
export function loQueLeFalta(p: Problema): string {
  if (p.deQue !== 'equipo') return 'Falta decir cómo se ha resuelto';
  return p.medirEn === null ? 'Falta volver a medir' : `Se mide otra vez a las ${p.medirEn.hora}`;
}

export const TIPO_DE_LO_APUNTADO: Readonly<Record<QueSeApunta, TipoDeControl>> = {
  temperatura: 'frio',
  vistazo: 'limpio',
  limpieza: 'limpio',
  genero: 'genero',
  sin_revisar: 'genero',
  no_se_abre: 'papel',
  cierre: 'sanidad',
  aceite: 'aceite',
};

/** Por qué se deja para mañana cada problema abierto. */
export type Motivos = Readonly<Record<string, string>>;

/** Si ya se puede cerrar: cada problema abierto, con por qué se queda. */
export const conSusMotivos = (datos: AppccDeHoy, motivos: Motivos) =>
  losAbiertos(datos).every((p) => (motivos[p.id] ?? '').trim() !== '');

/** Lo que se manda al cerrar. */
export const loQueSeManda = (datos: AppccDeHoy, motivos: Motivos) => ({
  problemas: losAbiertos(datos).map((p) => ({
    problema_id: p.id,
    motivo: (motivos[p.id] ?? '').trim(),
  })),
});

export type TareaDeLimpieza = Extract<TareaDeHoy, { tipo: 'limpieza' }>;

const nombreDelDia = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

/** «Cada día · Desengrasante», y si viene de antes, cuándo tocaba. */
export function deLaZona(z: ZonaDeLimpieza, tarea: TareaDeLimpieza, hoy: string): string {
  return [
    cadaCuantoSeLimpia(z),
    ...(tarea.tocaba < hoy && !tarea.hecha ? [`tocaba el ${nombreDelDia(tarea.tocaba)}`] : []),
    ...(z.conQue === null ? [] : [z.conQue.toLocaleLowerCase('es')]),
  ].join(' · ');
}

// ── Lo que lleva su tiempo y el aceite (0238) ────────────────────────────────

export type TareaDelAceite = Extract<TareaDeHoy, { tipo: 'aceite' }>;

/** Los que siguen en marcha, el que antes se pasa primero. */
export const losEnMarcha = (datos: AppccDeHoy): readonly UnProceso[] =>
  (datos.cocina?.procesos ?? [])
    .filter((p) => p.fin === null)
    .sort((a, b) => Date.parse(a.hasta) - Date.parse(b.hasta));

/** Se cuenta por horas, y no por días: enfriar y recalentar. */
export const vaPorHoras = (que: ProcesoDelAppcc) => COMO_ES_EL_PROCESO[que].tieneQue !== null;

export const TIPO_DEL_PROCESO: Readonly<Record<ProcesoDelAppcc, TipoDeControl>> = {
  enfriar: 'calor',
  recalentar: 'calor',
  descongelar: 'helado',
  anisakis: 'pescado',
};

/** Lo que queda, en minutos. Bajo cero, lo que se ha pasado. */
export const loQueQueda = (p: UnProceso, ahora: number) =>
  Math.trunc((Date.parse(p.hasta) - ahora) / 60_000);

/** «Recalentar fabada», «Merluza descongelando». */
export function elProcesoSeLlama(p: Pick<UnProceso, 'que' | 'nombre'>): string {
  const bajo = p.nombre.charAt(0).toLocaleLowerCase('es') + p.nombre.slice(1);
  return p.que === 'enfriar'
    ? `Enfriar ${bajo}`
    : p.que === 'recalentar'
      ? `Recalentar ${bajo}`
      : p.que === 'descongelar'
        ? `${p.nombre} descongelando`
        : `${p.nombre} contra el anisakis`;
}

/** Lo que falta para que esté, en una línea. */
export function loQueLeFaltaAlProceso(p: UnProceso, ahora: number): string {
  const queda = loQueQueda(p, ahora);
  if (p.que === 'enfriar' || p.que === 'recalentar') {
    const como = p.que === 'enfriar' ? '10 °C o menos' : '74 °C o más';
    return `${como} · ${queda < 0 ? `se ha pasado ${cuantoTiempo(-queda)}` : `quedan ${cuantoTiempo(queda)}`}`;
  }
  if (p.que === 'anisakis') {
    return queda <= 0
      ? 'Ya ha cumplido su tiempo'
      : `${enGrados(p.limite ?? -20)} · quedan ${cuantoTiempo(queda)}`;
  }
  return p.donde === null ? 'En la nevera' : `En ${conSuArticulo(p.donde)}`;
}

/** «la cámara de pescado». Lo que no se sabe si es él o ella, entre comillas y sin artículo. */
function conSuArticulo(nombre: string): string {
  const bajo = nombre.charAt(0).toLocaleLowerCase('es') + nombre.slice(1);
  return /^(nevera|c[aá]mara|mesa|vitrina|cubeta)\b/.test(bajo)
    ? `la ${bajo}`
    : /^(frigor[ií]fico|botellero|congelador|arc[oó]n|armario|bajo mostrador|timbre)\b/.test(bajo)
      ? `el ${bajo}`
      : `«${nombre}»`;
}

/** Lo que va en la pastilla: «0:38», «Mañana», «Hoy», «Ya está». */
export function laPastillaDelProceso(p: UnProceso, hoy: string, ahora: number): string {
  if (vaPorHoras(p.que)) {
    const queda = loQueQueda(p, ahora);
    return queda < 0 ? 'Se ha pasado' : comoReloj(queda);
  }
  if (p.que === 'anisakis') {
    const queda = loQueQueda(p, ahora);
    return queda <= 0 ? 'Ya está' : comoReloj(queda);
  }
  return cuandoToca(p.hasta.slice(0, 10), hoy);
}

/** «Hoy», «Mañana», «El martes». */
export function cuandoToca(dia: string, hoy: string): string {
  const dias = diasEntre(fechaOperativa(hoy), fechaOperativa(dia));
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return `El ${new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' })}`;
}

/** «Cambiado hoy», «Lleva 6 días». Nunca se inventa: si no se ha apuntado, se dice. */
export function loDelAceite(f: Pick<UnaFreidora, 'cambiadoEl'>, hoy: string): string {
  if (f.cambiadoEl === null) return 'Sin apuntar cuándo se cambió';
  const dias = diasEntre(fechaOperativa(f.cambiadoEl), fechaOperativa(hoy));
  if (dias <= 0) return 'Cambiado hoy';
  return `Lleva ${String(dias)} ${dias === 1 ? 'día' : 'días'}`;
}

/** Las pegatinas que han salido hoy. */
export const lasEtiquetasDeHoy = (datos: AppccDeHoy) => {
  const suyas = datos.cocina?.etiquetas ?? [];
  return {
    cuantas: suyas.length,
    nombres: [...new Set(suyas.map((e) => e.nombre))],
    ultima: suyas.at(-1) ?? null,
  };
};

/** Lo que se puede empezar desde «Apuntar». El anisakis, solo a quien sirve pescado crudo. */
const QUE_SE_EMPIEZA: readonly {
  readonly que: ProcesoDelAppcc;
  readonly titulo: string;
  readonly debajo: string;
  readonly si: readonly string[] | null;
}[] = [
  { que: 'enfriar', titulo: 'Enfriar', debajo: 'Lo que se guarda para otro día', si: null },
  { que: 'recalentar', titulo: 'Recalentar', debajo: 'Lo que sale de la nevera', si: null },
  { que: 'descongelar', titulo: 'Descongelar', debajo: 'En la nevera, para mañana', si: null },
  {
    que: 'anisakis',
    titulo: 'Congelar contra el anisakis',
    debajo: 'El pescado que se sirve crudo',
    si: ['pescado_crudo'],
  },
];

export const loQueSeEmpieza = (hace: readonly string[]) =>
  QUE_SE_EMPIEZA.filter((q) => q.si === null || hace.some((h) => q.si?.includes(h) === true));

/** El problema, como lo piden sus pantallas. */
export const elDeAhora = (p: Problema, datos: AppccDeHoy): ElProblemaDeAhora => ({
  id: p.id,
  deQue: p.deQue,
  nombre: deQuienEs(p, datos),
  hora: p.hora,
  grados: p.grados,
  limite: p.limite,
  equipoId: p.equipoId,
});
