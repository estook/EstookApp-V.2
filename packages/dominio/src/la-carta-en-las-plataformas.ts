import { comisionDe } from './canales.ts';
import { centimos, porFraccion } from './dinero.ts';
import type { TramoDelHorario } from './google.ts';
import { parecido, sinAcentos } from './parecido.ts';

/**
 * **La carta en Uber Eats (y después en Glovo)** (M29 · 2, decisión 0190, apartados 4 y 8; maquetas
 * `la-carta-en-su-sitio-y-a-domicilio.html` y `m29-2-el-horario-en-uber.html`). Lo que no depende de la
 * base ni de Uber: el precio con la regla, lo que te queda, el horario, juntar por el nombre y qué
 * cambia al subir. **Un solo sitio** para la API y la pantalla.
 */

// ── El precio en la plataforma ────────────────────────────────────────────────

/** Los redondeos que se ofrecen: a 10 céntimos (de serie, 0190), a 50 o al euro. */
export const REDONDEOS_EN_LA_PLATAFORMA = [10, 50, 100] as const;
export type RedondeoEnLaPlataforma = (typeof REDONDEOS_EN_LA_PLATAFORMA)[number];

/** **La regla para todos**: el de sala más un tanto por ciento, redondeado. De serie, + 0 % (0190). */
export interface LaReglaDelPrecio {
  readonly porcentaje: number;
  readonly redondeo: RedondeoEnLaPlataforma;
}

export const LA_REGLA_DE_SERIE: LaReglaDelPrecio = { porcentaje: 0, redondeo: 10 };

/**
 * **El precio de un plato en la plataforma**: el suyo, si se escribió a mano (queda fijo, en naranja);
 * si no, el de sala con la regla, redondeado al más cercano. **Con + 0 % es el de sala tal cual**: el
 * redondeo solo toca lo que la regla sube. Sin precio de sala ni a mano, no hay precio.
 */
export function precioEnLaPlataforma(
  precioDeSala: number | null,
  aMano: number | null | undefined,
  regla: LaReglaDelPrecio,
): { readonly centimos: number | null; readonly aMano: boolean } {
  if (aMano !== null && aMano !== undefined) return { centimos: aMano, aMano: true };
  if (precioDeSala === null) return { centimos: null, aMano: false };
  if (regla.porcentaje === 0) return { centimos: precioDeSala, aMano: false };
  // Un solo redondeo, con el motor del dinero: el de sala por (100 + %) / 100, en tramos del redondeo.
  const tramos = porFraccion(
    centimos(precioDeSala),
    (100 + regla.porcentaje) / 100 / regla.redondeo,
  );
  return { centimos: Math.max(0, tramos * regla.redondeo), aMano: false };
}

/**
 * **Lo que te queda** de un precio: lo que paga el cliente menos lo que se lleva la plataforma (su
 * comisión, la de Estook TPV › Integraciones) y menos el envase, que también paga el local. 10,90 €
 * con un 30 %: 7,63 €; con 0,10 € de envase, 7,53 €. **La misma cuenta en la ficha del plato y en
 * Carta online**: antes Carta online se olvidaba del envase (17-dic).
 */
export function loQueTeQueda(
  precio: number,
  comision: number | null,
  envase: number | null = null,
): number {
  return precio - comisionDe(precio, comision) - (envase ?? 0);
}

// ── El horario ─────────────────────────────────────────────────────────────────

/** Un turno de un día: de «13:00» a «16:00». Si cierra antes de abrir, pasa de medianoche. */
export interface Turno {
  readonly abre: string;
  readonly cierra: string;
}

/** Los siete días, del lunes (1) al domingo (7), como `isodow`. Sin turnos: cerrado. */
export type HorarioDeLaSemana = readonly (readonly Turno[])[];

export const DIAS_DEL_HORARIO = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;

const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

/** Como mucho dos turnos al día (la maqueta: el de mediodía y el de noche). */
export const TURNOS_POR_DIA = 2;

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function esUnaHora(texto: string): boolean {
  return HORA.test(texto);
}

function minutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

function aHora(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Un horario que se puede guardar: siete días, hasta dos turnos, horas de verdad y sin abrir y cerrar a la vez. */
export function elHorarioEsValido(horario: HorarioDeLaSemana): boolean {
  return (
    horario.length === 7 &&
    horario.every(
      (dia) =>
        dia.length <= TURNOS_POR_DIA &&
        dia.every((t) => esUnaHora(t.abre) && esUnaHora(t.cierra) && t.abre !== t.cierra),
    )
  );
}

/**
 * **El horario de Google, por días** (Places API, `regularOpeningHours.periods`: el domingo es el 0).
 * Cada tramo cuenta en el día que abre, aunque cierre al día siguiente (de 20:00 a 00:30 es del
 * viernes). Un tramo sin cierre es abierto las 24 horas, todos los días.
 */
export function elHorarioDeGoogle(tramos: readonly TramoDelHorario[]): HorarioDeLaSemana {
  const dias: Turno[][] = [[], [], [], [], [], [], []];
  for (const t of tramos) {
    const hora = (p: { readonly hora: number; readonly minuto: number }) =>
      aHora(p.hora * 60 + p.minuto);
    if (t.cierra === null) {
      return dias.map(() => [{ abre: '00:00', cierra: '23:59' }]);
    }
    const iso = t.abre.dia === 0 ? 7 : t.abre.dia;
    dias[iso - 1]?.push({ abre: hora(t.abre), cierra: hora(t.cierra) });
  }
  return dias.map((d) =>
    [...d].sort((a, b) => minutos(a.abre) - minutos(b.abre)).slice(0, TURNOS_POR_DIA),
  );
}

const DIAS_DE_UBER = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

/**
 * **El horario como lo pide Uber** (`service_availability` de la carta: cada día con sus
 * `time_periods`, «HH:MM» de 24 horas). Un turno de Uber no pasa de un día («finishes at 23:59»): el
 * de 20:00 a 00:30 del viernes es el viernes hasta las 23:59 y el sábado de 00:00 a 00:30. Los días
 * sin nada no se mandan.
 */
export function elHorarioParaUber(
  horario: HorarioDeLaSemana,
): { day_of_week: string; time_periods: { start_time: string; end_time: string }[] }[] {
  const dias: { start_time: string; end_time: string }[][] = [[], [], [], [], [], [], []];
  horario.forEach((turnos, i) => {
    for (const t of turnos) {
      if (minutos(t.cierra) > minutos(t.abre) || t.cierra === '23:59') {
        dias[i]?.push({ start_time: t.abre, end_time: t.cierra });
      } else {
        dias[i]?.push({ start_time: t.abre, end_time: '23:59' });
        if (t.cierra !== '00:00')
          dias[(i + 1) % 7]?.push({ start_time: '00:00', end_time: t.cierra });
      }
    }
  });
  return dias.flatMap((periodos, i) =>
    periodos.length === 0
      ? []
      : [
          {
            day_of_week: DIAS_DE_UBER[i] ?? 'monday',
            time_periods: [...periodos].sort((a, b) => a.start_time.localeCompare(b.start_time)),
          },
        ],
  );
}

function textoDelDia(turnos: readonly Turno[]): string {
  return turnos.length === 0 ? 'cerrado' : turnos.map((t) => `${t.abre}–${t.cierra}`).join(' · ');
}

/**
 * **El horario en corto** (la fila plegada de la maqueta): los días seguidos que abren igual, juntos
 * («Lun a jue 13:00–16:00 · 20:00–23:30»). El primero va en grande; los demás, debajo.
 */
export function elHorarioEnCorto(horario: HorarioDeLaSemana): readonly string[] {
  const grupos: { desde: number; hasta: number; texto: string }[] = [];
  horario.forEach((turnos, i) => {
    const texto = textoDelDia(turnos);
    const ultimo = grupos.at(-1);
    if (ultimo !== undefined && ultimo.texto === texto && ultimo.hasta === i - 1) ultimo.hasta = i;
    else grupos.push({ desde: i, hasta: i, texto });
  });
  const nombre = (g: { desde: number; hasta: number }) =>
    g.desde === g.hasta
      ? (DIAS_DEL_HORARIO[g.desde] ?? '')
      : `${DIAS_CORTOS[g.desde] ?? ''} a ${(DIAS_CORTOS[g.hasta] ?? '').toLowerCase()}`;
  if (grupos.length === 1 && grupos[0]?.texto === 'cerrado') return ['Sin horario'];
  return grupos.map((g) => `${nombre(g)} ${g.texto}`);
}

/** Si abre algún día: sin eso, Uber no abre la tienda nunca. */
export function abreAlgunDia(horario: HorarioDeLaSemana): boolean {
  return horario.some((d) => d.length > 0);
}

// ── Juntar por el nombre (la primera vez) ──────────────────────────────────────

/** Desde este parecido (el de `pg_trgm` de serie), un nombre se propone, en naranja, para mirar. */
export const PARECIDO_PARA_JUNTAR = 0.3;

export interface ParaJuntar {
  readonly id: string;
  readonly nombre: string;
}

export interface Juntado {
  readonly deFuera: string;
  /** El plato de Estook; nulo: se crea en Estook. */
  readonly platoId: string | null;
  /** «igual», junto solo; «dudoso», para mirar (en naranja); «nuevo», no hay ninguno parecido. */
  readonly como: 'igual' | 'dudoso' | 'nuevo';
}

const limpio = (t: string) => sinAcentos(t).replace(/\s+/g, ' ').trim();

/**
 * **Juntar la carta de fuera con la de Estook por el nombre** (0190, apartado 5, punto 4): primero el
 * nombre exacto (sin mayúsculas ni acentos), después el más parecido; cada plato de Estook se junta
 * con uno solo. Lo que no se parece a nada, nuevo.
 */
export function juntarPorElNombre(
  deFuera: readonly ParaJuntar[],
  deEstook: readonly ParaJuntar[],
): readonly Juntado[] {
  const usados = new Set<string>();
  const resultado = new Map<string, Juntado>();
  const porNombre = new Map<string, string>();
  for (const p of deEstook)
    if (!porNombre.has(limpio(p.nombre))) porNombre.set(limpio(p.nombre), p.id);
  for (const f of deFuera) {
    const id = porNombre.get(limpio(f.nombre));
    if (id !== undefined && !usados.has(id)) {
      usados.add(id);
      resultado.set(f.id, { deFuera: f.id, platoId: id, como: 'igual' });
    }
  }
  const candidatos = deFuera
    .filter((f) => !resultado.has(f.id))
    .flatMap((f) =>
      deEstook
        .filter((p) => !usados.has(p.id))
        .map((p) => ({ f: f.id, p: p.id, cuanto: parecido(f.nombre, p.nombre) })),
    )
    .filter((c) => c.cuanto >= PARECIDO_PARA_JUNTAR)
    .sort((a, b) => b.cuanto - a.cuanto);
  for (const c of candidatos) {
    if (resultado.has(c.f) || usados.has(c.p)) continue;
    usados.add(c.p);
    resultado.set(c.f, { deFuera: c.f, platoId: c.p, como: 'dudoso' });
  }
  return deFuera.map((f) => resultado.get(f.id) ?? { deFuera: f.id, platoId: null, como: 'nuevo' });
}

// ── Qué cambia al subir ──────────────────────────────────────────────────────

/** Lo que se sube de un plato y se guarda al subirlo: con eso se sabe qué cambia la vez siguiente. */
export interface PlatoSubido {
  readonly nombre: string;
  readonly precio: number;
  /** En fracción, como el motor del IVA: 0,1 es el 10 %. */
  readonly iva: number;
  /** El resto de lo que se manda (la foto, la descripción, los alérgenos, las opciones, la sección). */
  readonly huella: string;
}

export type CambioEnLaPlataforma =
  | {
      readonly tipo: 'nuevo';
      readonly platoId: string;
      readonly nombre: string;
      readonly precio: number;
      readonly iva: number;
    }
  | {
      readonly tipo: 'precio';
      readonly platoId: string;
      readonly nombre: string;
      readonly antes: number;
      readonly ahora: number;
    }
  | { readonly tipo: 'sale'; readonly platoId: string; readonly nombre: string }
  | { readonly tipo: 'otro'; readonly platoId: string; readonly nombre: string }
  | { readonly tipo: 'horario' };

/** Cada plato: lo que se subiría ahora (nulo si no va) y lo que se subió la última vez (nulo si nunca). */
export interface PlatoParaComparar {
  readonly platoId: string;
  readonly ahora: PlatoSubido | null;
  readonly subido: PlatoSubido | null;
}

/**
 * **Qué cambia** (la hoja «Subir a Uber Eats»: precio a precio y plato a plato). Un plato que no
 * estaba, nuevo; uno que ya no va, sale; un precio distinto, su precio; lo demás (el nombre, la foto,
 * el IVA, las opciones), «otro». Y el horario, si es otro.
 */
export function losCambios(
  platos: readonly PlatoParaComparar[],
  horarioCambia: boolean,
): readonly CambioEnLaPlataforma[] {
  const cambios: CambioEnLaPlataforma[] = [];
  for (const p of platos) {
    const { ahora, subido } = p;
    if (ahora === null && subido === null) continue;
    if (ahora === null && subido !== null) {
      cambios.push({ tipo: 'sale', platoId: p.platoId, nombre: subido.nombre });
    } else if (ahora !== null && subido === null) {
      cambios.push({
        tipo: 'nuevo',
        platoId: p.platoId,
        nombre: ahora.nombre,
        precio: ahora.precio,
        iva: ahora.iva,
      });
    } else if (ahora !== null && subido !== null) {
      if (ahora.precio !== subido.precio) {
        cambios.push({
          tipo: 'precio',
          platoId: p.platoId,
          nombre: ahora.nombre,
          antes: subido.precio,
          ahora: ahora.precio,
        });
      } else if (
        ahora.nombre !== subido.nombre ||
        ahora.iva !== subido.iva ||
        ahora.huella !== subido.huella
      ) {
        cambios.push({ tipo: 'otro', platoId: p.platoId, nombre: ahora.nombre });
      }
    }
  }
  if (horarioCambia) cambios.push({ tipo: 'horario' });
  return cambios;
}

/**
 * **El total de un pedido de una plataforma, repartido entre sus platos** (0193): en proporción a lo
 * que pesa cada uno (su precio en la plataforma por sus unidades), y el céntimo que sobra, al mayor
 * resto (a igual resto, al primero). Así lo vendido «Por producto» suma lo mismo que el pedido. Si
 * ninguno pesa nada (sin precios), a partes iguales.
 */
export function repartirElTotalDelPedido(total: number, pesos: readonly number[]): number[] {
  if (pesos.length === 0) return [];
  const limpio = pesos.map((p) => (Number.isFinite(p) && p > 0 ? p : 0));
  const suma = limpio.reduce((s, p) => s + p, 0);
  const usados = suma > 0 ? limpio : limpio.map(() => 1);
  const deTodos = suma > 0 ? suma : usados.length;
  const reparte = Math.max(0, Math.trunc(total));
  const exactos = usados.map((p) => (p * reparte) / deTodos);
  const enteros = exactos.map((e) => Math.floor(e));
  let sobra = reparte - enteros.reduce((s, e) => s + e, 0);
  const orden = exactos
    .map((e, i) => ({ i, resto: e - Math.floor(e) }))
    .filter(({ i }) => (usados[i] ?? 0) > 0)
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of orden) {
    if (sobra <= 0) break;
    enteros[i] = (enteros[i] ?? 0) + 1;
    sobra--;
  }
  return enteros;
}
