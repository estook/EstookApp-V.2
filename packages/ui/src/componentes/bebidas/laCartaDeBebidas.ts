import {
  PARA_HACIENDA_DEL_TIPO,
  centimos,
  comoSeVeLaSeccion,
  conSimbolo,
  elTipoParaHacienda,
  sinIva,
  type CategoriaFiscal,
  type ColorDeLaBotonera,
  type IconoDeLaSeccion,
  type ParaHaciendaDelTipo,
  type TipoParaHacienda,
} from '@estook/dominio';

/**
 * **Carta › Bebidas, por tipos, la misma en Estook y en Estook TPV** (0190, las partes 2 y 3).
 *
 * Desde la parte 3, «Monta tus bebidas» del TPV es esta misma pantalla (Richi, 16-dic: «comparten la
 * misma pantalla y los datos»): por eso las cuentas viven aquí y no en la app. **Un tipo de bebida es
 * una sección de Bebidas**; cada tipo dice qué es para Hacienda y cuándo sale, y sus bebidas lo
 * heredan (la distinta, como el carajillo, se cambia en ella).
 *
 * Los tipos de aquí son **lo que se lee de `mi_carta`**, sin más: la app y el TPV pasan los suyos, que
 * llevan esto y más.
 */

export interface SeccionDeLaCarta {
  readonly id: string;
  readonly nombre: string;
  readonly color?: ColorDeLaBotonera | null;
  readonly icono?: IconoDeLaSeccion;
  /** Su tipo de bebida (0190, la parte 2). Una API de antes no los manda. */
  readonly paraHacienda?: CategoriaFiscal | null;
  readonly saleAlFinal?: boolean;
}

export interface BebidaDeLaCarta {
  readonly id: string;
  readonly seccionId: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precioCentimos: number | null;
  readonly orden: number;
  readonly activo: boolean;
  readonly version: number;
  readonly vinculadoA: {
    readonly nombre: string;
    readonly racion: string | null;
  } | null;
  readonly agotado: unknown;
  readonly enLaCarta?: boolean;
  readonly paraHacienda?: { readonly categoria: CategoriaFiscal };
}

export interface CartaDeBebidas<
  S extends SeccionDeLaCarta = SeccionDeLaCarta,
  P extends BebidaDeLaCarta = BebidaDeLaCarta,
> {
  readonly puedeEditar: boolean;
  readonly secciones: readonly S[];
  readonly platos: readonly P[];
  readonly tiposParaHacienda?: Readonly<
    Record<CategoriaFiscal, { readonly enElLocal: number | null }>
  >;
}

/** Lo que cuesta un plato, de Escandallos (`mis_fichas`): solo a quien ve costes. */
export interface CosteDeLaBebida {
  readonly costeCentimos: number | null;
}

/** Cómo se ve una sección, también con una API de antes que no lo manda (0143). */
export function comoSeVeLaSeccionDeLaCarta(seccion: SeccionDeLaCarta): {
  readonly color: ColorDeLaBotonera | null;
  readonly icono: IconoDeLaSeccion;
} {
  return comoSeVeLaSeccion({
    nombre: seccion.nombre,
    color: seccion.color ?? null,
    icono: seccion.icono ?? null,
  });
}

/** «2,20 €»; «—» si no hay. */
export function comoEuros(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—';
  return conSimbolo(centimos(Math.trunc(valor)));
}

// ── Comida y Bebidas (0190): la misma carta, repartida por secciones ──────────

export type ParteDeLaCarta = 'comida' | 'bebidas';

const ICONOS_DE_BEBER: ReadonlySet<IconoDeLaSeccion> = new Set<IconoDeLaSeccion>([
  'beer',
  'wine',
  'martini',
  'cup-soda',
  'glass-water',
  'coffee',
  'milk',
]);

/** Si un plato es una bebida, por lo que es para Hacienda. Una API de antes no lo dice: comida. */
export function esUnaBebida(plato: Pick<BebidaDeLaCarta, 'paraHacienda'>): boolean {
  return plato.paraHacienda?.categoria.startsWith('bebida_') === true;
}

/**
 * **Las secciones que van en Bebidas.** Una sección no se parte en dos pantallas: es de bebidas si
 * la mayoría de sus platos lo son; vacía, lo dice su icono (la cerveza, la copa, el café…).
 */
export function lasSeccionesDeBebidas(carta: CartaDeBebidas): ReadonlySet<string> {
  const cuentas = new Map<string, { bebidas: number; todos: number }>();
  for (const plato of carta.platos) {
    if (plato.seccionId === null) continue;
    const cuenta = cuentas.get(plato.seccionId) ?? { bebidas: 0, todos: 0 };
    cuentas.set(plato.seccionId, {
      bebidas: cuenta.bebidas + (esUnaBebida(plato) ? 1 : 0),
      todos: cuenta.todos + 1,
    });
  }
  const deBebidas = new Set<string>();
  for (const seccion of carta.secciones) {
    const cuenta = cuentas.get(seccion.id);
    const esDeBeber =
      cuenta === undefined
        ? ICONOS_DE_BEBER.has(comoSeVeLaSeccionDeLaCarta(seccion).icono)
        : cuenta.bebidas * 2 > cuenta.todos;
    if (esDeBeber) deBebidas.add(seccion.id);
  }
  return deBebidas;
}

/** A qué parte va un plato: la de su sección, o la suya si no tiene. */
export function laParteDelPlato(
  plato: Pick<BebidaDeLaCarta, 'seccionId' | 'paraHacienda'>,
  secciones: readonly Pick<SeccionDeLaCarta, 'id'>[],
  deBebidas: ReadonlySet<string>,
): ParteDeLaCarta {
  const seccionId = plato.seccionId;
  if (seccionId !== null && secciones.some((s) => s.id === seccionId)) {
    return deBebidas.has(seccionId) ? 'bebidas' : 'comida';
  }
  return esUnaBebida(plato) ? 'bebidas' : 'comida';
}

/** La carta de una parte: sus secciones y sus platos. */
export function laParteDeLaCarta<C extends CartaDeBebidas>(carta: C, parte: ParteDeLaCarta): C {
  const deBebidas = lasSeccionesDeBebidas(carta);
  return {
    ...carta,
    secciones: carta.secciones.filter(
      (s) => (deBebidas.has(s.id) ? 'bebidas' : 'comida') === parte,
    ),
    platos: carta.platos.filter((p) => laParteDelPlato(p, carta.secciones, deBebidas) === parte),
  };
}

/**
 * La carta sin lo que nació en un menú (0104): las lentejas del martes salen en Carta › Menús, no en
 * la carta. Escritas en la carta, pasan a ella.
 */
export function soloLoDeLaCarta<C extends CartaDeBebidas>(carta: C): C {
  return { ...carta, platos: carta.platos.filter((p) => p.enLaCarta !== false) };
}

// ── Los tipos de bebida (0185, 5.2; 0190, la parte 2) ─────────────────────────

/** Cómo se dice en la tarjeta de cada tipo (la maqueta: «Con alcohol», «Con azúcar o edulcorante»). */
export const ETIQUETA_PARA_HACIENDA: Readonly<Record<ParaHaciendaDelTipo, string>> = {
  bebida_refrescante: 'Sin alcohol',
  bebida_refrescante_azucarada: 'Con azúcar o edulcorante',
  bebida_alcoholica: 'Con alcohol',
};

/** Lo mismo, corto, para elegirlo («Tipos de bebida»: Sin alcohol · Con azúcar · Con alcohol). */
export const ETIQUETA_CORTA_PARA_HACIENDA: Readonly<Record<ParaHaciendaDelTipo, string>> = {
  bebida_refrescante: 'Sin alcohol',
  bebida_refrescante_azucarada: 'Con azúcar',
  bebida_alcoholica: 'Con alcohol',
};

/** El color de cada tipo para Hacienda (0185), con los de la app: así se ven en claro y en oscuro. */
export const EL_COLOR_DEL_TIPO: Readonly<Record<TipoParaHacienda['color'], string>> = {
  ambar: 'var(--color-app-almacen)',
  // El trigo, del ámbar de aviso hacia el texto: en oscuro no se confunde con la comida.
  trigo: 'color-mix(in srgb, var(--color-atencion) 72%, var(--color-texto))',
  turquesa: 'var(--color-app-servicio)',
  rojo: 'var(--color-mal)',
  morado: 'var(--color-app-equipo)',
  pizarra: 'var(--color-texto-suave)',
};

export function elColorDelTipo(categoria: CategoriaFiscal): string {
  return EL_COLOR_DEL_TIPO[elTipoParaHacienda(categoria).color];
}

export function esParaHaciendaDeUnTipo(
  valor: CategoriaFiscal | null | undefined,
): valor is ParaHaciendaDelTipo {
  return (PARA_HACIENDA_DEL_TIPO as readonly (string | null | undefined)[]).includes(valor);
}

/**
 * **Qué es un tipo para Hacienda**: lo que dijo el dueño en «Tipos de bebida»; sin decir, lo que son
 * la mayoría de sus bebidas (como hoy, cada una por su nombre); vacío y sin decir, nada.
 */
export function elParaHaciendaDelTipo(
  seccion: Pick<SeccionDeLaCarta, 'paraHacienda'>,
  bebidas: readonly Pick<BebidaDeLaCarta, 'paraHacienda'>[],
): ParaHaciendaDelTipo | null {
  if (esParaHaciendaDeUnTipo(seccion.paraHacienda)) return seccion.paraHacienda;
  const cuentas = new Map<ParaHaciendaDelTipo, number>();
  for (const b of bebidas) {
    const categoria = b.paraHacienda?.categoria;
    if (esParaHaciendaDeUnTipo(categoria))
      cuentas.set(categoria, (cuentas.get(categoria) ?? 0) + 1);
  }
  let elMas: ParaHaciendaDelTipo | null = null;
  for (const tipo of PARA_HACIENDA_DEL_TIPO) {
    if ((cuentas.get(tipo) ?? 0) > (elMas === null ? 0 : (cuentas.get(elMas) ?? 0))) elMas = tipo;
  }
  return elMas;
}

/**
 * **Lo que te deja una bebida, en euros y sin IVA** (la maqueta: «Te deja»; 0153): su precio sin el
 * IVA de tu local, menos lo que cuesta. Nulo si falta el precio, el coste o el tipo de IVA: no se
 * inventa. `tipoEnElLocal` es una fracción (0,10 es el 10 %), como la da el motor fiscal.
 */
export function loQueDejaEnCentimos(
  precioConIvaCentimos: number | null,
  tipoEnElLocal: number | null,
  costeCentimos: number | null,
): number | null {
  if (precioConIvaCentimos === null || tipoEnElLocal === null || costeCentimos === null)
    return null;
  return sinIva(centimos(precioConIvaCentimos), tipoEnElLocal) - costeCentimos;
}

/** Un tipo con sus bebidas, para pintarlo. */
export interface UnTipoConSusBebidas<
  S extends SeccionDeLaCarta = SeccionDeLaCarta,
  P extends BebidaDeLaCarta = BebidaDeLaCarta,
> {
  readonly seccion: S;
  readonly bebidas: readonly P[];
  readonly paraHacienda: ParaHaciendaDelTipo | null;
}

/**
 * **Las bebidas, por tipos**: cada sección de Bebidas con sus bebidas activas, en su orden. Lo que no
 * tiene sección va aparte, «Sin tipo», para colocarlo con un toque.
 */
export function lasBebidasPorTipos<S extends SeccionDeLaCarta, P extends BebidaDeLaCarta>(
  bebidas: CartaDeBebidas<S, P>,
): {
  readonly tipos: readonly UnTipoConSusBebidas<S, P>[];
  readonly sinTipo: readonly P[];
} {
  const activas = bebidas.platos
    .filter((p) => p.activo)
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
  const tipos = bebidas.secciones.map((seccion) => {
    const suyas = activas.filter((p) => p.seccionId === seccion.id);
    return { seccion, bebidas: suyas, paraHacienda: elParaHaciendaDelTipo(seccion, suyas) };
  });
  const ids = new Set(bebidas.secciones.map((s) => s.id));
  return {
    tipos,
    sinTipo: activas.filter((p) => p.seccionId === null || !ids.has(p.seccionId)),
  };
}

/**
 * **Si una bebida es distinta de su tipo** para Hacienda (el carajillo, con alcohol, entre los cafés):
 * se marca en su fila. Lo que no es bebida no se marca: es comida.
 */
export function esDistintaDeSuTipo(
  bebida: Pick<BebidaDeLaCarta, 'paraHacienda'>,
  delTipo: ParaHaciendaDelTipo | null,
): ParaHaciendaDelTipo | null {
  const suya = bebida.paraHacienda?.categoria;
  if (delTipo === null || !esUnaBebida(bebida) || !esParaHaciendaDeUnTipo(suya)) return null;
  return suya === delTipo ? null : suya;
}
