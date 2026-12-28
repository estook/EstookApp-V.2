import { alCentimo } from './lo-que-se-vende.ts';

/**
 * **Lo que se lleva el personal en cada servicio** (0240, Negocio › Personal): de cada 100 € vendidos, cuánto
 * se va en personal en las comidas y en las cenas de cada día, y lo que dicen esos números. Las comidas y las
 * cenas se parten a las 17:00. **Reglas fijas y nada más**: no lo escribe ninguna inteligencia artificial.
 */
export const LA_HORA_DE_LAS_CENAS = 17;
/** De cada 100 €, a partir de cuántos se marca en rojo. */
export const MUCHO_PERSONAL = 40;
/** Con menos veces, un servicio no dice nada: puede ser un festivo. */
export const VECES_PARA_DECIRLO = 3;

export type ComidasOCenas = 'comidas' | 'cenas';

export interface UnServicioDelPersonal {
  /** De 1, el lunes, a 7. */
  readonly dia: number;
  readonly cual: ComidasOCenas;
  /** Cuántos se han dado en el periodo. */
  readonly veces: number;
  /** Sin IVA, en céntimos. */
  readonly vendido: number;
  readonly coste: number;
  /** Lo que tarda la cocina, de media. */
  readonly tarda: number | null;
}

export interface UnDicho {
  readonly titulo: string;
  readonly debajo: string;
}

const LOS_DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** De cada 100 € vendidos, cuántos se lleva el personal. Nulo si no se vendió. */
export function deCadaCien(s: { readonly vendido: number; readonly coste: number }): number | null {
  return s.vendido > 0 ? (100 * s.coste) / s.vendido : null;
}

/** La jornada de una hora: lo de después de medianoche sigue siendo la cena. */
export function comidasOCenas(hora: number, horaDeCorte: number): ComidasOCenas {
  return hora >= LA_HORA_DE_LAS_CENAS || hora < horaDeCorte ? 'cenas' : 'comidas';
}

function enLista(cosas: readonly string[]): string {
  return cosas.length < 2
    ? (cosas[0] ?? '')
    : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1) ?? ''}`;
}

/** «las cenas de lunes, miércoles y domingo y las comidas de martes». */
function losServicios(cuales: readonly UnServicioDelPersonal[]): string {
  return (['comidas', 'cenas'] as const)
    .map((cual) => ({ cual, dias: cuales.filter((s) => s.cual === cual) }))
    .filter((g) => g.dias.length > 0)
    .map((g) => `las ${g.cual} de ${enLista(g.dias.map((s) => LOS_DIAS[s.dia - 1] ?? ''))}`)
    .join(' y en ');
}

const junta = (cuales: readonly UnServicioDelPersonal[]) =>
  deCadaCien({
    vendido: cuales.reduce((s, x) => s + x.vendido, 0),
    coste: cuales.reduce((s, x) => s + x.coste, 0),
  });

const euros = (n: number) => `${String(alCentimo(n))} €`;

/** Quién vende, para decir quién vende más por hora. */
export interface QuienVende {
  readonly nombre: string;
  readonly porHora: number | null;
  readonly minutos: number;
}

export function loQueDicenLosNumeros(
  servicios: readonly UnServicioDelPersonal[],
  personas: readonly QuienVende[],
): readonly UnDicho[] {
  const dichos: UnDicho[] = [];
  const conDatos = servicios
    .filter((s) => s.veces >= VECES_PARA_DECIRLO && s.vendido > 0)
    .sort((a, b) => a.dia - b.dia);
  const muchos = conDatos.filter((s) => (deCadaCien(s) ?? 0) > MUCHO_PERSONAL);
  const losDemas = conDatos.filter((s) => !muchos.includes(s));
  if (muchos.length > 0) {
    const demas = junta(losDemas);
    dichos.push({
      titulo: `Sobra gente en ${losServicios(muchos)}`,
      debajo: `Pasan de ${euros(MUCHO_PERSONAL)} de cada 100.${demas === null ? '' : ` En los demás servicios, ${euros(demas)}.`}`,
    });
  }
  // Muy justo: el que menos personal lleva, si además es donde más tarda la cocina.
  const barato = conDatos.reduce<UnServicioDelPersonal | null>(
    (m, s) => (m === null || (deCadaCien(s) ?? 0) < (deCadaCien(m) ?? 0) ? s : m),
    null,
  );
  const lento = conDatos.reduce<UnServicioDelPersonal | null>(
    (m, s) => (s.tarda !== null && (m?.tarda ?? -1) < s.tarda ? s : m),
    null,
  );
  if (barato !== null && barato === lento && conDatos.length > 2) {
    dichos.push({
      titulo: `Se va muy justo en ${losServicios([barato])}`,
      debajo: 'Es el servicio con menos personal para lo que vende, y donde más tarda la cocina.',
    });
  }
  // Con diez horas al menos: de una tarde suelta no se saca nada.
  const conHoras = personas.filter(
    (p): p is QuienVende & { porHora: number } => p.porHora !== null && p.minutos >= 600,
  );
  if (conHoras.length > 2) {
    const [mejor, ...resto] = [...conHoras].sort((a, b) => b.porHora - a.porHora);
    const horas = resto.reduce((s, p) => s + p.minutos, 0);
    const media = resto.reduce((s, p) => s + p.porHora * p.minutos, 0) / horas;
    if (mejor !== undefined && mejor.porHora > media * 1.05) {
      dichos.push({
        titulo: `${mejor.nombre.split(' ')[0] ?? mejor.nombre} vende más por hora que nadie`,
        debajo: `${euros(mejor.porHora / 100)} a la hora; los demás, ${euros(media / 100)} de media.`,
      });
    }
  }
  return dichos;
}
