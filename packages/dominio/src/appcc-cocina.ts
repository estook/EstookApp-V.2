import { NOMBRE_CORTO_DEL_ALERGENO, type Alergeno } from './referencia.ts';
import type { LibroDeRecetas, LineaDelEscandallo } from './escandallo.ts';
import { enGrados, type DeDondeSale } from './appcc.ts';
import { enumerar } from './textos.ts';
import {
  diaDeLaSemana,
  fechaEnElLocal,
  horaEnElLocal,
  instanteEnElLocal,
  masDias,
  type FechaOperativa,
} from './tiempo.ts';

/**
 * El APPCC de la cocina (0236 y 0238, entrega 2): lo que lleva su tiempo, el aceite, las etiquetas y los
 * alérgenos revisados.
 *
 * **Los límites son los de la ley, con su artículo** (`docs/legal/lo-investigado.md`, G). Cuánto dura una
 * salsa **no lo dice la ley ni lo dice Estook**: lo pone el local la primera vez, y se le propone lo mismo.
 */

// ── Lo que lleva su tiempo ───────────────────────────────────────────────────

export const PROCESOS_DEL_APPCC = ['enfriar', 'recalentar', 'descongelar', 'anisakis'] as const;
export type ProcesoDelAppcc = (typeof PROCESOS_DEL_APPCC)[number];

export interface ComoEsElProceso {
  readonly nombre: string;
  /** Lo que se lee mientras está en marcha: «Enfriando». */
  readonly enMarcha: string;
  readonly guia: string;
  /** Los grados a los que tiene que llegar el centro. Nulo: no se mide. */
  readonly limite: number | null;
  /** Si tiene que bajar de ese número o llegar a él. */
  readonly tieneQue: 'bajar' | 'subir' | null;
  /** Lo que dura como mucho (o, contra el anisakis, como poco). Nulo: lo pone quien lo empieza. */
  readonly minutos: number | null;
  readonly sale: DeDondeSale;
  readonly norma: string;
  readonly enCorto: string;
  readonly porque: string;
}

const COMIDAS = 'Real Decreto 1086/2020, artículo 30';

export const COMO_ES_EL_PROCESO: Readonly<Record<ProcesoDelAppcc, ComoEsElProceso>> = {
  enfriar: {
    nombre: 'Enfriar',
    enMarcha: 'Enfriando',
    guia: 'Lo que se guarda para otro día.',
    limite: 10,
    tieneQue: 'bajar',
    minutos: 120,
    sale: 'ley',
    norma: COMIDAS,
    enCorto: 'De 60 a 10 °C en menos de 2 horas',
    porque:
      'Entre 60 y 10 °C es donde más crecen las bacterias. En recipientes bajos y sin tapar del todo, enfría antes.',
  },
  recalentar: {
    nombre: 'Recalentar',
    enMarcha: 'Recalentando',
    guia: 'Lo que sale de la nevera para servirse caliente.',
    limite: 74,
    tieneQue: 'subir',
    minutos: 60,
    sale: 'ley',
    norma: COMIDAS,
    enCorto: 'A 74 °C en el centro, en menos de 1 hora',
    porque:
      'El centro tiene que estar a 74 °C durante 15 segundos, dentro de la hora desde que sale de la nevera. Lo que sobre se tira: no se vuelve a guardar ni a calentar.',
  },
  descongelar: {
    nombre: 'Descongelar',
    enMarcha: 'Descongelando',
    guia: 'Siempre en la nevera, con algo debajo que recoja el agua.',
    limite: null,
    tieneQue: null,
    minutos: null,
    sale: 'ley',
    norma: 'Real Decreto 1021/2022, artículo 5',
    enCorto: 'En la nevera, no en la mesa',
    porque:
      'Se descongela en frío y sin que el agua toque otra comida. En el microondas o con agua fría solo si se cocina al momento.',
  },
  anisakis: {
    nombre: 'Congelar contra el anisakis',
    enMarcha: 'Congelando contra el anisakis',
    guia: 'El pescado que se sirve crudo, en vinagre o poco hecho.',
    limite: null,
    tieneQue: null,
    minutos: 24 * 60,
    sale: 'ley',
    norma: 'Real Decreto 1021/2022, artículo 8',
    enCorto: '24 horas a –20 °C, o 15 horas a –35 °C',
    porque:
      'Todo el pescado tiene que estar a esa temperatura el tiempo entero. Hay que decírselo al cliente, en la carta o en un cartel.',
  },
};

/** Lo que admite la ley contra el anisakis: el congelador que tiene el local decide cuánto. */
export const CONTRA_EL_ANISAKIS = [
  { grados: -20, horas: 24 },
  { grados: -35, horas: 15 },
] as const;

/** Con cuánto margen se avisa antes de que se pase. Consejo nuestro. */
export const MINUTOS_DE_AVISO_DEL_PROCESO = 15;

/**
 * Cómo está lo que se acaba de medir. **`sigue`**: aún no ha llegado y queda tiempo, así que no se acaba.
 * **`mal`**: no llegó, o llegó tarde: se abre un problema y se dice qué se hace con ello.
 */
export function comoAcabaElProceso(
  proceso: {
    readonly que: ProcesoDelAppcc;
    readonly limite: number | null;
    readonly hasta: Date;
  },
  grados: number | null,
  cuando: Date,
): 'bien' | 'mal' | 'sigue' {
  const como = COMO_ES_EL_PROCESO[proceso.que];
  if (proceso.que === 'anisakis') return cuando >= proceso.hasta ? 'bien' : 'sigue';
  if (como.tieneQue === null || proceso.limite === null) return 'bien';
  const aTiempo = cuando <= proceso.hasta;
  const llega =
    grados !== null &&
    (como.tieneQue === 'bajar' ? grados <= proceso.limite : grados >= proceso.limite);
  if (llega) return aTiempo ? 'bien' : 'mal';
  return aTiempo ? 'sigue' : 'mal';
}

const COMO_SE_DICE_QUE_FUE_MAL: Readonly<Record<ProcesoDelAppcc, string>> = {
  enfriar: 'no se enfrió a tiempo',
  recalentar: 'no llegó a 74 °C a tiempo',
  descongelar: 'no se descongeló bien',
  anisakis: 'no cumplió su tiempo en el congelador',
};

/** Cómo se llama el problema de lo que no salió bien: «Fondo: no se enfrió a tiempo (14 °C)». */
export const elProblemaDelProceso = (que: ProcesoDelAppcc, nombre: string, grados: number | null) =>
  `${nombre}: ${COMO_SE_DICE_QUE_FUE_MAL[que]}${grados === null ? '' : ` (${enGrados(grados)})`}`;

/** «1 h 21 min», «47 min». */
export function cuantoTiempo(minutos: number): string {
  const m = Math.max(0, Math.trunc(minutos));
  const h = Math.trunc(m / 60);
  if (h === 0) return `${String(m)} min`;
  return m % 60 === 0 ? `${String(h)} h` : `${String(h)} h ${String(m % 60)} min`;
}

/** «0:47», como un reloj. */
export function comoReloj(minutos: number): string {
  const m = Math.max(0, Math.trunc(minutos));
  return `${String(Math.trunc(m / 60))}:${String(m % 60).padStart(2, '0')}`;
}

// ── El aceite ────────────────────────────────────────────────────────────────

export const QUE_SE_HACE_CON_EL_ACEITE = ['cambiado', 'medido', 'sigue_bien'] as const;
export type QueSeHaceConElAceite = (typeof QUE_SE_HACE_CON_EL_ACEITE)[number];

/** Los compuestos polares que admite la ley en el aceite de freír. */
export const POLARES_COMO_MUCHO = 25;
export const LA_NORMA_DEL_ACEITE = 'Orden de 26 de enero de 1989';

export const elAceiteEstaBien = (polares: number) => polares <= POLARES_COMO_MUCHO;

/** «Freidora: aceite al 27 %». */
export const elProblemaDelAceite = (freidora: string, polares: number) =>
  `${freidora}: aceite al ${String(polares).replace('.', ',')} %`;

// ── Las etiquetas ────────────────────────────────────────────────────────────

export const TIPOS_DE_ETIQUETA = [
  'elaborado',
  'abierto',
  'congelado',
  'descongelado',
  'muestra',
] as const;
export type TipoDeEtiqueta = (typeof TIPOS_DE_ETIQUETA)[number];

export const NOMBRE_DE_LA_ETIQUETA: Readonly<Record<TipoDeEtiqueta, string>> = {
  elaborado: 'Elaborado',
  abierto: 'Abierto',
  congelado: 'Congelado',
  descongelado: 'Descongelado',
  muestra: 'Muestra',
};

/** La muestra de lo que se sirve a más de 40: 100 g, siete días (Real Decreto 1086/2020, artículo 30). */
export const DIAS_DE_LA_MUESTRA = 7;
/** Lo hecho con huevo crudo o poco hecho: 24 horas y 8 °C (Real Decreto 1021/2022, artículo 9). */
export const HORAS_CON_HUEVO_CRUDO = 24;
export const GRADOS_CON_HUEVO_CRUDO = 8;

/** Lo que suele llevar huevo crudo o poco hecho, por su nombre. **Solo se propone**: se quita con un toque. */
export function pareceConHuevoCrudo(nombre: string): boolean {
  const llano = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return /mayonesa|mahonesa|alioli|ali oli|holandesa|bearnesa|tartara|tiramisu|mousse|merengue/.test(
    llano,
  );
}

/** Lo que dura una etiqueta: días enteros, u horas contadas desde que se hace. */
export type LoQueDura = { readonly dias: number } | { readonly horas: number };

/** Hasta cuándo vale. Por días, hasta que acaba el último; por horas, a esa hora. */
export function cuandoCaduca(hechoEn: Date, dura: LoQueDura, zonaHoraria: string): Date {
  if ('horas' in dura) return new Date(hechoEn.getTime() + dura.horas * 3_600_000);
  const dia = masDias(fechaEnElLocal(hechoEn, zonaHoraria), dura.dias);
  return new Date(instanteEnElLocal(dia, '23:59', zonaHoraria).getTime() + 59_000);
}

/**
 * El código de lo que se elabora: dos letras y el día, «CR-2712». **Se puede leer y escribir a mano**. Si ese
 * código ya es hoy de otra cosa (croquetas y crema), se le añade un número.
 */
export function elCodigoDeLoElaborado(
  nombre: string,
  dia: FechaOperativa,
  losDeHoy: readonly { readonly codigo: string; readonly nombre: string }[] = [],
): string {
  const letras = nombre
    .normalize('NFD')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 2)
    .padEnd(2, 'X');
  const base = `${letras}-${dia.slice(8, 10)}${dia.slice(5, 7)}`;
  for (let n = 1; ; n += 1) {
    const codigo = n === 1 ? base : `${base}-${String(n)}`;
    const suyo = losDeHoy.find((e) => e.codigo === codigo);
    if (suyo === undefined || suyo.nombre === nombre) return codigo;
  }
}

export interface LoQueDiceLaEtiqueta {
  readonly tipo: TipoDeEtiqueta;
  readonly nombre: string;
  readonly local: string;
  readonly hechoEn: Date;
  readonly caducaEn: Date;
  readonly conHora: boolean;
  readonly llegoEl: FechaOperativa | null;
  readonly quien: string;
  readonly alergenos: readonly string[];
  readonly codigo: string;
  readonly limite: number | null;
}

export interface EtiquetaEscrita {
  readonly tipo: string;
  readonly local: string;
  readonly nombre: string;
  readonly filas: readonly {
    readonly que: string;
    readonly valor: string;
    /** La caducidad: se lee desde lejos. */
    readonly grande: boolean;
  }[];
  readonly pie: readonly string[];
}

const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'] as const;
const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

/** «mié 30 dic», como va en la pegatina. */
export function diaDeLaPegatina(dia: FechaOperativa): string {
  const [, mes, d] = dia.split('-').map(Number) as [number, number, number];
  return `${DIAS_CORTOS[diaDeLaSemana(dia) - 1] ?? ''} ${String(d)} ${MESES_CORTOS[mes - 1] ?? ''}`;
}

const LO_QUE_SE_HIZO: Readonly<Record<TipoDeEtiqueta, readonly [string, string]>> = {
  elaborado: ['Hecho', 'Lo hizo'],
  abierto: ['Abierto', 'Lo abrió'],
  congelado: ['Congelado', 'Lo congeló'],
  descongelado: ['Sacado', 'Lo sacó'],
  muestra: ['Servido', 'La guardó'],
};

/** Lo que lleva escrito, **igual en la pantalla, en la pegatina y en el papel** (lámina 5). */
export function laEtiquetaEscrita(e: LoQueDiceLaEtiqueta, zonaHoraria: string): EtiquetaEscrita {
  const conHora = (cuando: Date) =>
    `${diaDeLaPegatina(fechaEnElLocal(cuando, zonaHoraria))} · ${horaEnElLocal(cuando, zonaHoraria)}`;
  const [hecho, quien] = LO_QUE_SE_HIZO[e.tipo];
  const alergenos = e.alergenos.map((a) => NOMBRE_CORTO_DEL_ALERGENO[a as Alergeno]).join(' · ');
  return {
    tipo: NOMBRE_DE_LA_ETIQUETA[e.tipo],
    local: e.local,
    nombre: e.nombre,
    filas: [
      ...(e.llegoEl === null
        ? []
        : [{ que: 'Llegó', valor: diaDeLaPegatina(e.llegoEl), grande: false }]),
      { que: hecho, valor: conHora(e.hechoEn), grande: false },
      {
        que: e.tipo === 'muestra' ? 'Se guarda hasta' : 'Caduca',
        valor: e.conHora
          ? conHora(e.caducaEn)
          : diaDeLaPegatina(fechaEnElLocal(e.caducaEn, zonaHoraria)),
        grande: true,
      },
      // La de congelado lleva ya tres fechas: quién lo hizo queda en el registro.
      ...(e.tipo === 'congelado' ? [] : [{ que: quien, valor: e.quien, grande: false }]),
    ],
    pie: [
      ...(alergenos === '' ? [] : [alergenos]),
      ...(e.limite === null ? [] : [`${String(e.limite).replace('-', '–')} °C o menos`]),
      `Lote ${e.codigo}`,
    ],
  };
}

// ── Los tamaños de la pegatina ───────────────────────────────────────────────

export interface TamanoDePegatina {
  readonly anchoMm: number;
  readonly altoMm: number;
}
export const TAMANOS_DE_PEGATINA: readonly TamanoDePegatina[] = [
  { anchoMm: 62, altoMm: 40 },
  { anchoMm: 62, altoMm: 29 },
  { anchoMm: 50, altoMm: 30 },
];
/** Lo más pequeño en lo que se lee, y lo más grande que admiten estas impresoras. */
export const MEDIDAS_DE_LA_PEGATINA = {
  ancho: { de: 40, a: 104 },
  alto: { de: 25, a: 150 },
} as const;

export function valeEseTamano(t: TamanoDePegatina): boolean {
  const { ancho, alto } = MEDIDAS_DE_LA_PEGATINA;
  return (
    Number.isInteger(t.anchoMm) &&
    Number.isInteger(t.altoMm) &&
    t.anchoMm >= ancho.de &&
    t.anchoMm <= ancho.a &&
    t.altoMm >= alto.de &&
    t.altoMm <= alto.a
  );
}

// ── Los alérgenos revisados ──────────────────────────────────────────────────

export interface LoQueEntraEnElPlato {
  readonly id: string;
  readonly nombre: string;
  readonly alergenos: readonly string[];
}

/** Los productos de una receta, también los de sus elaboraciones, sin repetir. */
export function losProductosDeLaReceta(
  lineas: readonly LineaDelEscandallo[],
  libro: LibroDeRecetas,
  camino: readonly string[] = [],
): readonly LoQueEntraEnElPlato[] {
  const todos = new Map<string, LoQueEntraEnElPlato>();
  for (const linea of lineas) {
    if (linea.productoId !== null) {
      const p = libro.productos.get(linea.productoId);
      if (p !== undefined) {
        todos.set(p.id, { id: p.id, nombre: p.nombre, alergenos: p.alergenos });
      }
      continue;
    }
    const id = linea.elaboracionId;
    if (id === null || camino.includes(id)) continue;
    const suya = libro.elaboraciones.get(id);
    if (suya === undefined) continue;
    for (const p of losProductosDeLaReceta(suya.lineas, libro, [...camino, id])) todos.set(p.id, p);
  }
  return [...todos.values()].sort((a, b) => a.id.localeCompare(b.id));
}

const losMismos = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/**
 * Qué ha cambiado en un plato desde que se revisaron sus alérgenos. Vacío: sigue valiendo. **Un producto
 * nuevo o distinto pide mirarlo aunque diga que lleva lo mismo**: la etiqueta de otra marca puede traer trazas.
 */
export function loQueHaCambiadoEnElPlato(
  revisado: {
    readonly alergenos: readonly string[];
    readonly lleva: readonly LoQueEntraEnElPlato[];
  },
  ahora: { readonly alergenos: readonly string[]; readonly lleva: readonly LoQueEntraEnElPlato[] },
): readonly string[] {
  const antes = new Map(revisado.lleva.map((p) => [p.id, p]));
  const siguen = new Set(ahora.lleva.map((p) => p.id));
  const entran = ahora.lleva.filter((p) => !antes.has(p.id)).map((p) => p.nombre);
  const salen = revisado.lleva.filter((p) => !siguen.has(p.id)).map((p) => p.nombre);
  const cambian = ahora.lleva
    .filter((p) => {
      const era = antes.get(p.id);
      return era !== undefined && !losMismos(era.alergenos, p.alergenos);
    })
    .map((p) => p.nombre);
  const dicho = [
    ...(cambian.length === 0 ? [] : [`Han cambiado los alérgenos de ${enumerar(cambian)}`]),
    ...(entran.length === 0 ? [] : [`Ahora lleva ${enumerar(entran)}`]),
    ...(salen.length === 0 ? [] : [`Ya no lleva ${enumerar(salen)}`]),
  ];
  if (dicho.length === 0 && !losMismos(revisado.alergenos, ahora.alergenos)) {
    return ['Han cambiado los alérgenos de su ficha'];
  }
  return dicho;
}

// ── Lo que se suele hacer ────────────────────────────────────────────────────

/**
 * «Se hace los domingos», «Ayer, a las 12:20», «El jueves» o «El 12 dic»: de lo etiquetado o enfriado
 * otras veces. `toca`: suele ser hoy, y sale lo primero.
 */
export function cuandoSeHace(
  veces: readonly { readonly dia: FechaOperativa; readonly hora: string }[],
  hoy: FechaOperativa,
): { readonly texto: string; readonly toca: boolean } | null {
  const ultima = [...veces].sort((a, b) => (a.dia < b.dia ? 1 : -1))[0];
  if (ultima === undefined) return null;
  const suDia = diaDeLaSemana(hoy);
  // Dos de los cuatro últimos domingos: ya es costumbre.
  const igual = new Set(
    veces
      .filter((v) => v.dia < hoy && v.dia >= masDias(hoy, -28) && diaDeLaSemana(v.dia) === suDia)
      .map((v) => v.dia),
  );
  const toca = igual.size >= 2;
  if (toca && ultima.dia !== hoy)
    return { texto: `Se hace los ${DIAS_EN_PLURAL[suDia - 1]}`, toca };
  if (ultima.dia === hoy) return { texto: `Hoy, a las ${ultima.hora}`, toca };
  if (ultima.dia === masDias(hoy, -1)) return { texto: `Ayer, a las ${ultima.hora}`, toca };
  if (ultima.dia > masDias(hoy, -7)) {
    return { texto: `El ${DIAS_EN_SINGULAR[diaDeLaSemana(ultima.dia) - 1]}`, toca };
  }
  return { texto: `El ${diaDeLaPegatina(ultima.dia).split(' ').slice(1).join(' de ')}`, toca };
}

const DIAS_EN_SINGULAR = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;
const DIAS_EN_PLURAL = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábados',
  'domingos',
] as const;

/** La de probar la impresora: se ve que es una prueba, y no vale para una caja. */
export function laEtiquetaDePrueba(
  local: string,
  ahora: Date,
  zonaHoraria: string,
): EtiquetaEscrita {
  return laEtiquetaEscrita(
    {
      tipo: 'elaborado',
      nombre: 'Etiqueta de prueba',
      local,
      hechoEn: ahora,
      caducaEn: cuandoCaduca(ahora, { dias: 3 }, zonaHoraria),
      conHora: false,
      llegoEl: null,
      quien: 'Prueba',
      alergenos: ['gluten', 'huevos', 'lacteos'],
      codigo: 'PRUEBA',
      limite: null,
    },
    zonaHoraria,
  );
}

// ── La tablet de cocina ──────────────────────────────────────────────────────

/** Lo único que se puede hacer en la tablet, a nombre de quien toca su cara. Es una lista cerrada. */
export const OPERACIONES_DE_LA_TABLET = [
  'apuntar_en_el_appcc',
  'lo_que_se_hizo_en_el_appcc',
  'medir_de_nuevo',
  'resolver_el_problema',
  'revisar_el_genero',
  'cerrar_el_appcc',
  'poner_foto_del_appcc',
  'empezar_un_proceso_del_appcc',
  'acabar_el_proceso_del_appcc',
  'etiquetar_en_el_appcc',
  'volver_a_imprimir_la_etiqueta',
] as const;

export const CONSULTAS_DE_LA_TABLET = [
  'appcc_lo_de_dentro',
  'appcc_para_la_cocina',
  'appcc_los_alergenos',
  'appcc_del_pedido',
] as const;
