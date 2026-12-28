import { NOMBRE_DE_LA_PARTE, PARTES_DEL_DINERO, type ParteDelDinero } from '@estook/dominio';
import type { ElDinero, ElResumen, UnTramoDeVentas } from './contratoDelDinero.ts';
import { elDiaEntero, elDiaDeLaSemana, elMesCorto } from './elPeriodo.ts';
import type { UnaColumna, UnPasoDeLaSuma } from './graficas.tsx';

/** Cómo se dicen las cifras del dinero de Negocio (0242). */

const CON_MILES = { useGrouping: 'always' } as const;
export const enNumero = (n: number) =>
  n.toLocaleString('es-ES', { ...CON_MILES, maximumFractionDigits: 0 });
/** «31,4 %». */
export const enCiento = (n: number) =>
  `${n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`;
/** «32 %», «1,5 %»: sin el decimal que no dice nada. */
export const enCientoCorto = (n: number) =>
  `${n.toLocaleString('es-ES', { maximumFractionDigits: 1 })}\u00a0%`;

export const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** De cada 100 € vendidos. Nulo si no se ha vendido nada. */
export const deLoVendido = (d: ElDinero, cuanto: number | null): number | null =>
  cuanto === null || d.vendido <= 0 ? null : (100 * cuanto) / d.vendido;

export interface UnaLineaDelDinero {
  readonly id: ParteDelDinero | 'queda';
  readonly nombre: string;
  readonly valor: number;
  /** Lo que se llevaba antes, en tanto por ciento de lo vendido. */
  readonly antes: number | null;
}

/** Las partes que quien mira puede ver, y lo que queda al final. Sin los sueldos, tampoco lo que queda. */
export function lasLineas(d: ElResumen): readonly UnaLineaDelDinero[] {
  const deAntes = (cuanto: number | null) =>
    d.antes === null ? null : deLoVendido(d.antes, cuanto);
  const partes = PARTES_DEL_DINERO.flatMap((id): UnaLineaDelDinero[] => {
    const valor = d.ahora[id];
    if (valor === null) return [];
    return [{ id, nombre: NOMBRE_DE_LA_PARTE[id], valor, antes: deAntes(d.antes?.[id] ?? null) }];
  });
  return d.queda.ahora === null
    ? partes
    : [
        ...partes,
        {
          id: 'queda',
          nombre: d.queda.ahora < 0 ? 'Por cubrir' : 'Te queda',
          valor: d.queda.ahora,
          antes: deAntes(d.queda.antes),
        },
      ];
}

/** «Uno, dos y tres». */
export function enLista(cosas: readonly string[], ultima: 'y' | 'ni' = 'y'): string {
  return cosas.length < 2
    ? (cosas[0] ?? '')
    : `${cosas.slice(0, -1).join(', ')} ${ultima} ${cosas.at(-1) ?? ''}`;
}

const COMO_SE_NOMBRA: Readonly<Record<ParteDelDinero, string>> = {
  genero: 'el género',
  merma: 'las mermas',
  personal: 'el personal',
  plataformas: 'las plataformas',
  fijos: 'tus gastos fijos',
};

/** Lo que cuenta y lo que falta, sin adornos: una cifra a la que le falta el género no es lo que queda. */
export function queCuenta(d: ElResumen): {
  readonly cuenta: string;
  readonly falta: string | null;
} {
  // Sin ventas no falta nada todavía: a primera hora no se dice que los platos no tienen escandallo.
  const hayVentas = d.ahora.vendido > 0;
  const conAlgo = PARTES_DEL_DINERO.filter(
    (p) =>
      d.ahora[p] !== null &&
      !(hayVentas && (p === 'genero' || p === 'personal') && d.ahora[p] === 0),
  );
  const falta = [
    ...(hayVentas && d.ahora.genero === 0 ? ['el género: tus platos no tienen escandallo'] : []),
    ...(hayVentas && d.ahora.personal === 0
      ? ['el personal: no hay horas fichadas con su sueldo']
      : []),
    ...(d.ahora.genero !== 0 && d.sinEscandallo > 0
      ? [
          d.sinEscandallo === 1
            ? 'el género de un plato sin escandallo'
            : `el género de ${String(d.sinEscandallo)} platos sin escandallo`,
        ]
      : []),
    ...(d.fijos.puestos || d.ahora.fijos !== null ? [] : ['los gastos fijos: no los has puesto']),
  ];
  return {
    cuenta: `Antes de impuestos. Cuenta ${enLista(conAlgo.map((p) => COMO_SE_NOMBRA[p]))}.`,
    falta: falta.length === 0 ? null : `No cuenta ${enLista(falta, 'ni')}.`,
  };
}

/** Si hay algo que dibujar: una rejilla con cuatro ceros no dice nada. */
export const hayVentasQueDibujar = (d: ElResumen) =>
  d.tramos.some((t) => (t.ventas ?? 0) > 0 || (t.marca ?? 0) > 0);

export const CANALES = [
  { id: 'caja', nombre: 'Sala y barra', color: 'var(--caja)' },
  { id: 'glovo', nombre: 'Glovo', color: 'var(--glovo)' },
  { id: 'uber', nombre: 'Uber Eats', color: 'var(--uber)' },
] as const;

/** «L», «M»… en la semana; el 1, el 7, el 14… en el mes; «ene» en el año. */
function elPie(d: ElResumen, tramo: UnTramoDeVentas): string {
  if (d.periodo === 'anio') return elMesCorto(tramo.desde);
  if (d.periodo === 'semana') return conMayuscula(elDiaDeLaSemana(tramo.desde).slice(0, 3));
  const n = Number(tramo.desde.slice(8));
  return n === 1 || n % 7 === 0 ? String(n) : '';
}

const elLargo = (d: ElResumen, tramo: UnTramoDeVentas) =>
  d.periodo === 'anio'
    ? conMayuscula(
        new Date(`${tramo.desde}T12:00:00Z`).toLocaleDateString('es-ES', {
          timeZone: 'UTC',
          month: 'long',
          year: 'numeric',
        }),
      )
    : elDiaEntero(tramo.desde);

export function lasColumnasDe(d: ElResumen): readonly UnaColumna[] {
  const conPlataformas = d.tramos.some((t) => t.uber > 0 || t.glovo > 0);
  return d.tramos.map((t) => ({
    id: t.desde,
    pie: elPie(d, t),
    largo: elLargo(d, t),
    vendido: t.ventas,
    // Lo normal de un día que no se abrió no dice nada: estaba cerrado.
    marca: d.periodo !== 'anio' && t.ventas === null ? null : t.marca,
    sinNada: t.porLlegar ? 'Aún no ha llegado' : d.periodo === 'anio' ? 'Sin ventas' : 'Cerrado',
    ...(conPlataformas
      ? {
          canales: CANALES.filter((c) => c.id === 'caja' || d.tramos.some((x) => x[c.id] > 0)).map(
            (c) => ({ nombre: c.nombre, color: c.color, valor: t[c.id] }),
          ),
        }
      : {}),
  }));
}

export const losPasosDe = (d: ElResumen): readonly UnPasoDeLaSuma[] =>
  d.tramos.map((t) => ({
    id: t.desde,
    pie: elPie(d, t),
    largo:
      d.periodo === 'anio'
        ? `Hasta ${elLargo(d, t).toLowerCase()}`
        : `Hasta el ${elLargo(d, t).toLowerCase()}`,
    ahora: t.porLlegar ? null : (t.ventas ?? 0),
    antes: t.antes,
  }));
