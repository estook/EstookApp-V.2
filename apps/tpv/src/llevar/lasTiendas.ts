import { elEstadoDeLaTienda, type PausaDeUber } from '@estook/dominio';
import type { LoDeLlevar } from '../datos/tipos.ts';
import { laHora } from '../logica/texto.ts';

/**
 * **Tus tiendas** (0265): la online, Uber Eats y Glovo, dichas igual. Cada una se pausa por su lado —falla el
 * repartidor, hay demasiado trabajo— con su hora o hasta que el local la abra, y en la online se puede quitar
 * solo el domicilio y seguir vendiendo para recoger.
 */

export type Canal = 'online' | 'uber_eats' | 'glovo';

/** Una pausa puesta. Nula la hora: hasta que la abra el local. */
export interface LaPausa {
  readonly hastaMs: number | null;
}

export interface UnaTienda {
  readonly id: Canal;
  readonly nombre: string;
  readonly pausa: LaPausa | null;
  /** Cerrada por otra cosa que no es una pausa (la caja, la hora), dicho en corto. */
  readonly cerrada: string | null;
  /** Lo que se dice cuando está abierta. */
  readonly abierta: string;
  /** Uber: el retraso de ahora. */
  readonly retraso: { readonly minutos: number; readonly hastaMs: number } | null;
  /** La online que reparte y además se recoge: el domicilio va por separado. */
  readonly domicilio: { readonly pausa: LaPausa | null } | null;
  /** Si la API sabe pausarla hasta que la abra el local. Una de antes, no. */
  readonly conAMano: boolean;
}

const NOMBRES: Readonly<Record<Canal, string>> = {
  online: 'Tu tienda online',
  uber_eats: 'Uber Eats',
  glovo: 'Glovo',
};

function laPausaDeLaOnline(
  pausa: { readonly hasta: string | null } | null,
  ahora: number,
): LaPausa | null {
  if (pausa === null) return null;
  if (pausa.hasta === null) return { hastaMs: null };
  const hastaMs = Date.parse(pausa.hasta);
  return hastaMs > ahora ? { hastaMs } : null;
}

type LaOnline = NonNullable<NonNullable<LoDeLlevar['online']>['tienda']>;

function porQueEstaCerrada(t: LaOnline): string | null {
  // Vencida la pausa, el servidor aún no lo ha dicho: ya se puede pedir.
  if (t.abierta || t.porque === 'pausada') return null;
  switch (t.porque) {
    case 'fuera_de_hora':
      return t.abreALas === null ? 'Fuera de tu horario' : `Abre a las ${t.abreALas}`;
    case 'sin_senal':
      return 'Tu caja está sin conexión';
    case 'sin_quien_vende':
      return 'Falta decir quién vende: se pone en Estook';
    case 'sin_entrega':
      return 'Sin recoger ni domicilio: se pone en Estook';
    default:
      return 'Se abre al abrir la caja';
  }
}

export function lasTiendasDe(lo: LoDeLlevar, ahora: number): readonly UnaTienda[] {
  const tiendas: UnaTienda[] = [];
  const online = lo.online?.tienda ?? null;
  if (online !== null) {
    const soloDomicilio = online.aDomicilio && !online.recoger;
    const delDomicilio = laPausaDeLaOnline(online.pausaDelDomicilio, ahora);
    tiendas.push({
      id: 'online',
      nombre: NOMBRES.online,
      // Si solo reparte, su domicilio en pausa es la tienda en pausa.
      pausa: laPausaDeLaOnline(online.pausa, ahora) ?? (soloDomicilio ? delDomicilio : null),
      cerrada: porQueEstaCerrada(online),
      abierta: `Listo en ${String(lo.minutosDePreparacion)} min`,
      retraso: null,
      domicilio: online.aDomicilio && online.recoger ? { pausa: delDomicilio } : null,
      conAMano: true,
    });
  }
  const uber = lo.uber?.tienda ?? null;
  if (uber !== null) {
    const estado = elEstadoDeLaTienda(uber, ahora);
    tiendas.push({
      id: 'uber_eats',
      nombre: NOMBRES.uber_eats,
      pausa:
        estado.es === 'pausada'
          ? { hastaMs: uber.pausadaSinFin === true ? null : estado.hastaMs }
          : null,
      cerrada: null,
      abierta: `Listo en ${String(lo.minutosDePreparacion)} min`,
      retraso:
        estado.es === 'con_retraso' ? { minutos: estado.minutos, hastaMs: estado.hastaMs } : null,
      domicilio: null,
      conAMano: uber.pausadaSinFin !== undefined,
    });
  }
  const glovo = lo.glovo?.tienda ?? null;
  if (glovo !== null) {
    const hastaMs = glovo.cerradaHasta === null ? 0 : Date.parse(glovo.cerradaHasta);
    tiendas.push({
      id: 'glovo',
      nombre: NOMBRES.glovo,
      pausa: hastaMs > ahora ? { hastaMs: glovo.cerradaSinFin === true ? null : hastaMs } : null,
      cerrada: null,
      abierta: 'Con su horario',
      retraso: null,
      domicilio: null,
      conAMano: glovo.cerradaSinFin !== undefined,
    });
  }
  return tiendas;
}

const enHora = (ms: number) => laHora(new Date(ms).toISOString());
const elDia = (ms: number) => new Date(ms).toDateString();

/** «hasta las 21:30», «hasta mañana» o «hasta que la abras». */
export function hastaCuando({ hastaMs }: LaPausa, ahora: number): string {
  if (hastaMs === null) return 'hasta que la abras';
  return elDia(hastaMs) === elDia(ahora) ? `hasta las ${enHora(hastaMs)}` : 'hasta mañana';
}

/** Lo que se dice debajo del nombre, en pausa: cuándo se abre sola, o que la abre el local. */
export function cuandoSeAbre({ hastaMs }: LaPausa, ahora: number): string {
  if (hastaMs === null) return 'En pausa hasta que la abras';
  return elDia(hastaMs) === elDia(ahora)
    ? `En pausa · se abre sola a las ${enHora(hastaMs)}`
    : 'En pausa · se abre sola mañana';
}

export interface ElResumenDeLasTiendas {
  readonly titulo: string;
  readonly debajo: string;
  readonly tono: 'bien' | 'atencion' | 'mal';
}

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** **El botón de arriba**: lo que no está como siempre se dice primero; es fácil olvidarse de abrirla. */
export function elResumenDeLasTiendas(
  tiendas: readonly UnaTienda[],
  ahora: number,
): ElResumenDeLasTiendas {
  const enPausa = tiendas.filter((t) => t.pausa !== null);
  const [parada] = enPausa;
  const [sola] = tiendas;
  if (parada?.pausa != null) {
    if (enPausa.length === 1) {
      return {
        titulo: `${parada.id === 'online' ? 'Tu tienda' : parada.nombre}, en pausa`,
        debajo: conMayuscula(hastaCuando(parada.pausa, ahora)),
        tono: 'mal',
      };
    }
    return {
      titulo:
        enPausa.length === tiendas.length ? 'Todas en pausa' : `${String(enPausa.length)} en pausa`,
      debajo: 'Tus tiendas',
      tono: 'mal',
    };
  }
  const sinDomicilio = tiendas.find((t) => t.domicilio?.pausa != null)?.domicilio?.pausa;
  if (sinDomicilio != null) {
    return {
      titulo: 'Sin domicilio',
      debajo: conMayuscula(hastaCuando(sinDomicilio, ahora)),
      tono: 'mal',
    };
  }
  const conRetraso = tiendas.find((t) => t.retraso !== null)?.retraso;
  if (conRetraso != null) {
    return {
      titulo: 'Con retraso',
      debajo: `Uber Eats · +${String(conRetraso.minutos)} min`,
      tono: 'atencion',
    };
  }
  const cerrada = tiendas.find((t) => t.cerrada !== null);
  const abiertas = tiendas.filter((t) => t.cerrada === null);
  if (cerrada !== undefined) {
    return abiertas.length === 0
      ? { titulo: 'Tienda cerrada', debajo: cerrada.cerrada ?? '', tono: 'mal' }
      : {
          titulo: abiertas.length === 1 ? '1 abierta' : `${String(abiertas.length)} abiertas`,
          debajo: 'Tu tienda, cerrada',
          tono: 'mal',
        };
  }
  return tiendas.length === 1
    ? { titulo: 'Abierta', debajo: sola?.nombre ?? '', tono: 'bien' }
    : { titulo: `${String(tiendas.length)} abiertas`, debajo: 'Tus tiendas', tono: 'bien' };
}

/** Los pedidos online que aún no han salido por la puerta: por aceptar, en la cocina o esperando. */
export function losOnlineAMedias(lo: Pick<LoDeLlevar, 'online' | 'enMarcha' | 'listos'>): number {
  const aceptados = [...lo.enMarcha, ...lo.listos].filter((p) => p.puerta != null);
  return (lo.online?.nuevos.length ?? 0) + aceptados.length;
}

/** Lo que se manda para pausar y para abrir cada una. */
export function comoSePausa(
  que: Canal | 'domicilio',
  pausa: PausaDeUber,
): { readonly nombre: string; readonly entrada: Readonly<Record<string, unknown>> } {
  switch (que) {
    case 'uber_eats':
      return { nombre: 'pausar_la_tienda_de_uber', entrada: { pausa } };
    case 'glovo':
      return { nombre: 'cerrar_la_tienda_de_glovo', entrada: { pausa } };
    case 'domicilio':
      return { nombre: 'pausar_la_tienda_online', entrada: { que: 'domicilio', pausa } };
    default:
      return { nombre: 'pausar_la_tienda_online', entrada: { pausa } };
  }
}

export function comoSeAbre(que: Canal | 'domicilio'): {
  readonly nombre: string;
  readonly entrada: Readonly<Record<string, unknown>>;
} {
  switch (que) {
    case 'uber_eats':
      return { nombre: 'abrir_la_tienda_de_uber', entrada: {} };
    case 'glovo':
      return { nombre: 'abrir_la_tienda_de_glovo', entrada: {} };
    case 'domicilio':
      return { nombre: 'abrir_la_tienda_online', entrada: { que: 'domicilio' } };
    default:
      return { nombre: 'abrir_la_tienda_online', entrada: {} };
  }
}
