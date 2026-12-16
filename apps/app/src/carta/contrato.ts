import {
  CANALES_DE_VENTA,
  NOMBRE_DEL_ALERGENO,
  TIPOS_PARA_HACIENDA,
  type Alergeno,
  type CanalDeVenta,
  type CategoriaFiscal,
  type ColorDeLaBotonera,
  type IconoDeLaSeccion,
  comoSeVeLaSeccion,
  hastaCuandoSeDice,
  type LoQueCambia,
  type PlatoLeido,
} from '@estook/dominio';
import { comoDinero } from '../almacen/contrato.ts';

/**
 * Lo que devuelve el servidor de la carta (M9 · 1, decisión 0086): `mi_carta` y
 * `un_plato`. Las mismas formas que `servidor/aplicacion/consultas/mi-carta.ts`.
 */

export type { CanalDeVenta } from '@estook/dominio';

export interface UnCanal {
  readonly canal: CanalDeVenta;
  readonly nombre: string;
  readonly tipo: 'propio' | 'plataforma';
  readonly disponible: boolean;
  readonly activo: boolean;
  readonly comisionPorcentaje: number | null;
  readonly envaseCentimos: number | null;
  readonly comisionHabitual: number | null;
}

export interface UnaSeccion {
  readonly id: string;
  readonly nombre: string;
  readonly orden: number;
  /**
   * **Cómo se ve, la misma en Estook y en Estook TPV** (0143): lo elegido, y si no, lo que
   * propone su nombre. El color puede ser nulo: el gris de lo que no se reconoce.
   *
   * **Opcionales**: una API de antes no los manda (entre fusionar y desplegar la API), y
   * entonces se ven los que propone su nombre (`comoSeVeLaSeccion`).
   */
  readonly color?: ColorDeLaBotonera | null;
  readonly icono?: IconoDeLaSeccion;
  /** Lo que eligió el local; nulos, «el que propone su nombre». */
  readonly colorElegido?: ColorDeLaBotonera | null;
  readonly iconoElegido?: IconoDeLaSeccion | null;
  /**
   * **Su tipo de bebida** (0190, la parte 2): qué es para Hacienda, que heredan sus bebidas (nulo:
   * nadie lo ha dicho), y si sale al final. Una API de antes no los manda.
   */
  readonly paraHacienda?: CategoriaFiscal | null;
  readonly saleAlFinal?: boolean;
}

/** Cómo se ve una sección, también con una API de antes que no lo manda (0143). */
export function comoSeVeLaSeccionDeLaCarta(seccion: UnaSeccion): {
  readonly color: ColorDeLaBotonera | null;
  readonly icono: IconoDeLaSeccion;
} {
  return comoSeVeLaSeccion({
    nombre: seccion.nombre,
    color: seccion.color ?? null,
    icono: seccion.icono ?? null,
  });
}

export interface UnPlato {
  readonly id: string;
  readonly seccionId: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precioCentimos: number | null;
  readonly precios: Readonly<Partial<Record<CanalDeVenta, number>>>;
  readonly foto: string | null;
  readonly miniatura: string | null;
  /** La foto es la del producto del almacén: el plato no tiene una suya (0153). Una API de antes no lo dice. */
  readonly fotoDelAlmacen?: boolean;
  readonly orden: number;
  readonly activo: boolean;
  readonly version: number;
  /** Lo que la carta le dice al cliente (0087). */
  readonly unidadesPorRacion: number | null;
  readonly alergenos: readonly Alergeno[];
  readonly alergenosDeLaReceta: readonly Alergeno[];
  readonly picante: number;
  readonly distintivos: readonly string[];
  /** Lo que se vende tal cual, y la ración si no es una unidad («300 g»). */
  readonly vinculadoA: {
    readonly id: string;
    readonly nombre: string;
    readonly racion: string | null;
  } | null;
  readonly tieneFicha: boolean;
  /** Si está agotado ahora (M10 · 1, 0102): hasta cuándo (nulo, sin fecha) y quién. */
  readonly agotado: ElAgotado | null;
  /**
   * Falso si nació en un menú y no sale en la carta (M10 · 2, 0104). Una API de antes no
   * lo manda: entonces todo está en la carta.
   */
  readonly enLaCarta?: boolean;
  /** De los recomendados de la casa (0120). Opcional: la API se despliega después de la web. */
  readonly recomendado?: boolean;
  /**
   * **Qué es para Hacienda** (0185): lo elegido o lo que propone Estook, y si está por revisar.
   * Opcional: una API de antes no lo manda, y entonces no se enseña.
   */
  readonly paraHacienda?: LoQueEsElPlato;
}

/** Lo que es un plato para Hacienda (0185), como lo manda `mi_carta`. */
export interface LoQueEsElPlato {
  readonly categoria: CategoriaFiscal;
  /** Lo eligió alguien: ya no se pregunta. */
  readonly elegida: boolean;
  /** La otra opción si Estook no lo sabe seguro y nadie lo ha mirado: está «Por revisar». */
  readonly dudaCon: CategoriaFiscal | null;
  /** Por qué lo propone Estook. Nulo si lo eligió alguien. */
  readonly porque: string | null;
}

/** Lo que paga cada tipo en el local y para llevar, del motor fiscal (0185). Nulo, sin regla. */
export type LosTiposParaHacienda = Readonly<
  Record<CategoriaFiscal, { readonly enElLocal: number | null; readonly paraLlevar: number | null }>
>;

export interface ElAgotado {
  readonly hasta: string | null;
  readonly quien: string | null;
  readonly marcadoEn: string;
}

/** «Hasta mañana · Sara» o «Sin fecha · Marcos». */
export function comoSigueAgotado(agotado: ElAgotado): string {
  const hasta = hastaCuandoSeDice(agotado.hasta === null ? null : new Date(agotado.hasta));
  return agotado.quien === null ? hasta : `${hasta} · ${agotado.quien}`;
}

/** `los_agotados`: los platos para marcar agotados, sin un precio (0102). */
export interface LosAgotados {
  readonly platos: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly seccion: string | null;
    readonly agotado: ElAgotado | null;
  }[];
  readonly recordatorio: string;
}

/** `el_equilibrio_de_la_carta` (0102), lo que calcula `equilibrioDeLaCarta`. */
export type { EquilibrioDeLaCarta, PlatoLeido, LoQueCambia } from '@estook/dominio';

/** `leer_la_carta` (0102). */
export interface LaCartaLeida {
  readonly leidos: readonly PlatoLeido[];
  readonly cambia: LoQueCambia;
  readonly resumen: string;
  readonly sinEntender: readonly string[];
}

/** Los alérgenos que lleva un plato: los de su receta y los puestos a mano. */
export function losAlergenosDe(plato: UnPlato): readonly Alergeno[] {
  return [...new Set([...plato.alergenosDeLaReceta, ...plato.alergenos])];
}

export interface MiCarta {
  readonly puedeEditar: boolean;
  readonly canales: readonly UnCanal[];
  readonly secciones: readonly UnaSeccion[];
  readonly platos: readonly UnPlato[];
  /** Opcional: una API de antes no lo manda (0185). */
  readonly tiposParaHacienda?: LosTiposParaHacienda;
}

/**
 * La carta sin lo que nació en un menú (0104): las lentejas del martes salen en Carta ›
 * Menús, no en la carta. Escritas en la carta, pasan a ella.
 */
export function soloLoDeLaCarta(carta: MiCarta): MiCarta {
  return { ...carta, platos: carta.platos.filter((p) => p.enLaCarta !== false) };
}

export interface UnCambio {
  readonly cuando: string;
  readonly quien: string | null;
  readonly que: string;
  readonly antes: Readonly<Record<string, unknown>> | null;
  readonly despues: Readonly<Record<string, unknown>> | null;
}

export interface ElPlato {
  readonly plato: UnPlato;
  readonly puedeEditar: boolean;
  readonly historial: readonly UnCambio[];
}

/** Los canales que llevan precio propio: los activos que no son Sala. */
export function canalesConPrecio(canales: readonly UnCanal[]): readonly UnCanal[] {
  return canales.filter((c) => c.activo && c.canal !== 'sala');
}

function nombreDelCanal(canal: string): string {
  return CANALES_DE_VENTA.find((c) => c.canal === canal)?.nombre ?? canal;
}

function dinero(valor: unknown): string {
  return typeof valor === 'number' ? comoDinero(valor) : 'igual que sala';
}

/**
 * Una línea del historial, en cristiano: «Precio: 9,50 € → 9,90 €». La auditoría
 * guarda el antes y el después de lo que cambió; aquí se dice qué fue.
 */
export function queCambio(
  cambio: UnCambio,
  nombreDeLaSeccion: (id: string | null) => string,
): readonly string[] {
  if (cambio.que === 'crear') return ['Lo añadió a la carta'];
  if (cambio.que === 'archivar') return ['Lo archivó'];
  if (cambio.que === 'recuperar') return ['Lo recuperó'];
  // Los agotados (0102).
  if (cambio.que === 'agotar') {
    return [
      cambio.despues?.['hasta'] === 'sin_fecha'
        ? 'Lo marcó agotado, sin fecha'
        : 'Lo marcó agotado',
    ];
  }
  if (cambio.que === 'ya_hay') return ['Dijo que ya hay'];

  const antes = cambio.antes ?? {};
  const despues = cambio.despues ?? {};
  return Object.keys(despues).map((clave) => {
    const de = antes[clave];
    const a = despues[clave];
    if (clave === 'precio') return `Precio de sala: ${dinero(de)} → ${dinero(a)}`;
    if (clave.startsWith('precio_')) {
      return `${nombreDelCanal(clave.slice('precio_'.length))}: ${dinero(de)} → ${dinero(a)}`;
    }
    if (clave === 'nombre') return `Nombre: «${String(de)}» → «${String(a)}»`;
    if (clave === 'seccion') {
      return `Sección: ${nombreDeLaSeccion(typeof de === 'string' ? de : null)} → ${nombreDeLaSeccion(typeof a === 'string' ? a : null)}`;
    }
    if (clave === 'descripcion') return 'Cambió la descripción';
    if (clave === 'unidades') {
      return typeof a === 'number' ? `Ración: ${String(a)} ud` : 'Quitó las unidades de la ración';
    }
    if (clave === 'picante') {
      return Number(a) === 0 ? 'Ya no pica' : `Picante: ${String(a)} de 3`;
    }
    if (clave === 'alergenos') {
      const lista = Array.isArray(a) ? (a as Alergeno[]) : [];
      return lista.length === 0
        ? 'Quitó los alérgenos puestos a mano'
        : `Alérgenos: ${lista.map((x) => NOMBRE_DEL_ALERGENO[x]).join(', ')}`;
    }
    if (clave === 'distintivos') {
      const lista = Array.isArray(a) ? (a as string[]) : [];
      return lista.length === 0
        ? 'Ni vegetariano ni vegano'
        : lista.includes('vegano')
          ? 'Vegano'
          : 'Vegetariano';
    }
    if (clave === 'vinculo') {
      return typeof a === 'string' ? `Lo vinculó a ${a}` : 'Lo desvinculó del Almacén';
    }
    if (clave === 'foto') return a === 'quitada' ? 'Quitó la foto' : 'Puso la foto';
    // Qué es para Hacienda (0185): de lo propuesto por Estook (nulo) a lo elegido.
    if (clave === 'para_hacienda') {
      const nombre = (v: unknown) =>
        TIPOS_PARA_HACIENDA.find((t) => t.categoria === v)?.nombre ?? 'Lo que propone Estook';
      return `Para Hacienda: ${nombre(de)} → ${nombre(a)}`;
    }
    return `Cambió ${clave}`;
  });
}

const CUANDO = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function comoSeLeeElCuando(iso: string): string {
  return CUANDO.format(new Date(iso));
}
