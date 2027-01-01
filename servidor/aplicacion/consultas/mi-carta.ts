import { z } from 'zod';
import {
  alergenosDeLaReceta,
  comoSeVeLaSeccion,
  fechaEnElLocal,
  type CanalDeVenta,
  type CategoriaFiscal,
  type ColorDeLaBotonera,
  type IconoDeLaSeccion,
  type LaReglaDelPrecio,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { hayCartaEnUberEnLaBase, laCartaEnUberGuardada } from '../la-carta-en-uber-guardada.ts';
import { losCanalesDelLocal, type UnCanal } from '../canales-del-local.ts';
import { elLibroDelLocal, elVinculado, laRacionDelVinculo, type ElLibro } from '../escandallos.ts';
import { losAgotadosDelLocal, type ElAgotado } from '../agotados.ts';
import { comoLista } from '../listas.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elRelojYElFisco, losTiposParaHacienda } from '../desviacion.ts';
import { esUnTipoDeBebida, loQueEsElPlato, type LoQueEsElPlato } from '../que-es-cada-plato.ts';

export { losCanalesDelLocal };
export type { UnCanal };

/**
 * Tu carta (M9 · 1, decisión 0086): las secciones, los platos y los canales.
 *
 * El plato es uno solo y **la Carta es la dueña de lo que se vende y a cuánto**: su
 * sección, su descripción, su foto, su precio de sala y su precio en cada canal.
 * La lee quien tiene Carta (el camarero también: la necesita para contestar en
 * sala); **las comisiones y los envases, solo quien la edita**, que es quien los pone.
 */

export interface UnaSeccion {
  readonly id: string;
  readonly nombre: string;
  readonly orden: number;
  /**
   * **Cómo se ve, la misma en Estook y en Estook TPV** (0143): lo elegido, y si no, lo que
   * propone su nombre. El color puede ser nulo: el gris de lo que no se reconoce.
   */
  readonly color: ColorDeLaBotonera | null;
  readonly icono: IconoDeLaSeccion;
  /** Lo que eligió el local; nulos, «el que propone su nombre». */
  readonly colorElegido: ColorDeLaBotonera | null;
  readonly iconoElegido: IconoDeLaSeccion | null;
  /**
   * **Su tipo de bebida** (0190, la parte 2; migración 0166): qué es para Hacienda, que heredan sus
   * bebidas (nulo: nadie lo ha dicho), y si sale al final. Sin la migración, nulo y con la comida.
   */
  readonly paraHacienda: CategoriaFiscal | null;
  readonly saleAlFinal: boolean;
}

export interface UnPlato {
  readonly id: string;
  readonly seccionId: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  /** El de sala, con IVA. */
  readonly precioCentimos: number | null;
  /** Los que tiene puestos a mano en otros canales; sin uno, vale el de sala. */
  readonly precios: Readonly<Partial<Record<CanalDeVenta, number>>>;
  readonly foto: string | null;
  readonly miniatura: string | null;
  /** La foto es la del producto del almacén, porque el plato no tiene una suya (0153). */
  readonly fotoDelAlmacen?: boolean;
  readonly orden: number;
  readonly activo: boolean;
  readonly version: number;
  /** Cuántas lleva la ración, para el cliente («8 croquetas»), si se dice (0087). */
  readonly unidadesPorRacion: number | null;
  /** Los puestos a mano en la carta. */
  readonly alergenos: readonly string[];
  /** Los que trae su receta, sumados de sus ingredientes: no se pueden quitar desde aquí. */
  readonly alergenosDeLaReceta: readonly string[];
  /** Alguien ha dicho que no lleva ninguno (0275). Falso y sin ninguno: nadie lo ha mirado. */
  readonly sinAlergenos: boolean;
  /** De 0 (nada) a 3 guindillas. */
  readonly picante: number;
  /** Vegetariano, vegano. */
  readonly distintivos: readonly string[];
  /**
   * Si se vende tal cual un producto del Almacén (la lata, el entrecot): cuál, y lo que
   * lleva la ración cuando no es una unidad («300 g»).
   */
  readonly vinculadoA: {
    readonly id: string;
    readonly nombre: string;
    readonly racion: string | null;
  } | null;
  /** Si ya está desgranado en Escandallos. */
  readonly tieneFicha: boolean;
  /** Si está agotado ahora, hasta cuándo y quién lo marcó (M10 · 1, 0102). */
  readonly agotado: ElAgotado | null;
  /** Falso si nació en un menú y no sale en la carta (M10 · 2, 0104). */
  readonly enLaCarta: boolean;
  /** De los recomendados de la casa (0120): sale en «Recomendados» del TPV y en el Panel de la sala. */
  readonly recomendado: boolean;
  /**
   * **Qué es para Hacienda** (0185): lo elegido o lo que propone Estook. Decide el IVA de lo que se
   * vende para llevar.
   */
  readonly paraHacienda: LoQueEsElPlato;
}

/** «Entrecot de ternera · 300 g», o solo el nombre si es una unidad. */
export function comoSeLeeElVinculo(vinculo: UnPlato['vinculadoA']): string | null {
  if (vinculo === null) return null;
  return vinculo.racion === null ? vinculo.nombre : `${vinculo.nombre} · ${vinculo.racion}`;
}

export interface MiCarta {
  readonly puedeEditar: boolean;
  readonly canales: readonly UnCanal[];
  readonly secciones: readonly UnaSeccion[];
  /** Todos, también los archivados (`activo: false`), que se ven aparte. */
  readonly platos: readonly UnPlato[];
  /**
   * **Lo que paga cada tipo para Hacienda en este local** (0185): en el local y para llevar, con el
   * motor fiscal y su territorio. Nulo donde no hay regla.
   */
  readonly tiposParaHacienda: Readonly<
    Record<
      CategoriaFiscal,
      { readonly enElLocal: number | null; readonly paraLlevar: number | null }
    >
  >;
  /**
   * **La regla del precio de Uber** (Carta online › Uber Eats, la 0192): el plato sin precio propio va
   * a Uber con ella. La leía la ficha del plato hasta la 0199 (su precio de Uber pasó a Carta online): se
   * sigue mandando a las apps abiertas con la versión de antes. Nula si el local no vende en Uber o la base no tiene la 0168.
   */
  readonly reglaDeUber: LaReglaDelPrecio | null;
}

export async function puedeEditarLaCarta(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_editar('app.carta', ${localId}::uuid) as puede
  `;
  return filas[0]?.puede === true;
}

export function elLocalDeLaCarta(contexto: Contexto): string {
  const localId = contexto.sesion?.localId ?? null;
  if (localId === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'La carta es de un local: elige uno primero.',
    });
  }
  return localId;
}

interface FilaDePlato {
  id: string;
  seccion_id: string | null;
  nombre: string;
  descripcion: string | null;
  precio_centimos: number | null;
  foto_clave: string | null;
  miniatura_clave: string | null;
  orden: number;
  activo: boolean;
  version: number;
  precios: Record<string, number> | null;
  unidades_por_racion: number | null;
  alergenos: string[];
  sin_alergenos: boolean;
  picante: number;
  distintivos: string[];
  en_la_carta: boolean;
  recomendado: boolean;
  /** Nula sin elegir, o si la API corre antes que la migración 0163 (lección 225). */
  categoria_fiscal: string | null;
  seccion: string | null;
  /** Lo que dice su tipo de bebida (0166). Nulo sin decir, o antes de la migración. */
  del_tipo: string | null;
}

/**
 * **La foto del producto del almacén** (la Ampliación, 0153, arreglo 1): un plato que se vende tal
 * cual (una Coca-Cola, una cerveza) y no tiene foto propia enseña la del producto, en la carta y en
 * Estook TPV. Si se le pone una, manda la suya. Se lee como el sistema porque solo son las fotos, y
 * quien toma nota no lleva Almacén.
 */
export async function lasFotosDelAlmacen(
  contexto: Contexto,
  localId: string,
  platos: readonly string[],
): Promise<ReadonlyMap<string, { foto_clave: string; miniatura_clave: string | null }>> {
  if (platos.length === 0) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ plato_id: string; foto_clave: string; miniatura_clave: string | null }[]>`
      select distinct on (r.plato_id)
             r.plato_id::text as plato_id, pr.foto_clave, pr.miniatura_clave
        from estook.receta r
        join estook.plato pl on pl.id = r.plato_id and pl.local_id = ${localId}::uuid
        join estook.linea_de_receta l on l.receta_id = r.id
        join estook.producto pr on pr.id = l.producto_id and pr.local_id = ${localId}::uuid
       where r.tal_cual
         and pr.foto_clave is not null
         and r.plato_id = any (${comoLista(platos)}::text::uuid[])
       order by r.plato_id
    `,
  );
  return new Map(filas.map((f) => [f.plato_id, f]));
}

/**
 * Los platos del local, con lo que su receta dice de ellos: si está desgranado, si se
 * vende tal cual un producto y los alérgenos que trae (0087). `libro` se pasa si ya se
 * ha leído (Escandallos lo lee con costes); si no, se lee aquí, sin ellos.
 */
export async function losPlatos(
  contexto: Contexto,
  localId: string,
  soloEste: string | null = null,
  libro?: ElLibro,
): Promise<readonly UnPlato[]> {
  const [filas, elLibro, agotados] = await Promise.all([
    contexto.sql<FilaDePlato[]>`
      select p.id, p.seccion_id, p.nombre, p.descripcion, p.precio_centimos,
             p.foto_clave, p.miniatura_clave, p.orden, p.activo, p.version,
             p.unidades_por_racion, p.alergenos, p.picante, p.distintivos, p.en_la_carta,
             p.recomendado, to_jsonb(p) ->> 'categoria_fiscal' as categoria_fiscal,
             coalesce((to_jsonb(p) ->> 'sin_alergenos')::boolean, false) as sin_alergenos,
             (select s.nombre from estook.seccion_de_carta s where s.id = p.seccion_id) as seccion,
             (select to_jsonb(s) ->> 'categoria_fiscal'
                from estook.seccion_de_carta s where s.id = p.seccion_id) as del_tipo,
             (select jsonb_object_agg(pp.canal::text, pp.precio_centimos)
                from estook.precio_de_plato pp where pp.plato_id = p.id) as precios
        from estook.plato p
       where p.local_id = ${localId}::uuid
         and (${soloEste}::uuid is null or p.id = ${soloEste}::uuid)
       order by p.orden, p.nombre
    `,
    libro === undefined ? elLibroDelLocal(contexto, localId, false) : Promise.resolve(libro),
    losAgotadosDelLocal(contexto, localId),
  ]);
  const delAlmacen = await lasFotosDelAlmacen(
    contexto,
    localId,
    filas.filter((f) => f.foto_clave === null).map((f) => f.id),
  );
  const firmadas = await firmarLasFotos(contexto, [
    ...filas.flatMap((f) => [f.foto_clave, f.miniatura_clave]),
    ...[...delAlmacen.values()].flatMap((d) => [d.foto_clave, d.miniatura_clave]),
  ]);
  return filas.map((f) => {
    const receta = elLibro.recetaDelPlato.get(f.id);
    const vinculado = elVinculado(receta);
    // **Sin foto propia, la del producto del almacén** que se vende tal cual (0153, arreglo 1).
    const delProducto = f.foto_clave === null ? delAlmacen.get(f.id) : undefined;
    return {
      id: f.id,
      seccionId: f.seccion_id,
      nombre: f.nombre,
      descripcion: f.descripcion,
      precioCentimos: f.precio_centimos,
      precios: f.precios ?? {},
      foto: laFirmada(firmadas, f.foto_clave ?? delProducto?.foto_clave ?? null),
      miniatura: laFirmada(firmadas, f.miniatura_clave ?? delProducto?.miniatura_clave ?? null),
      ...(delProducto === undefined ? {} : { fotoDelAlmacen: true }),
      orden: f.orden,
      activo: f.activo,
      version: f.version,
      unidadesPorRacion: f.unidades_por_racion,
      alergenos: f.alergenos,
      alergenosDeLaReceta: [...alergenosDeLaReceta(receta?.lineas ?? [], elLibro.libro)],
      sinAlergenos: f.sin_alergenos,
      picante: f.picante,
      distintivos: f.distintivos,
      vinculadoA:
        vinculado === null
          ? null
          : {
              id: vinculado.productoId,
              nombre: elLibro.productos.get(vinculado.productoId)?.nombre ?? 'Producto',
              racion: laRacionDelVinculo(vinculado),
            },
      tieneFicha: (receta?.lineas.length ?? 0) > 0,
      agotado: agotados.get(f.id) ?? null,
      enLaCarta: f.en_la_carta,
      recomendado: f.recomendado,
      paraHacienda: loQueEsElPlato({
        categoriaFiscal: f.categoria_fiscal,
        nombre: f.nombre,
        seccion: f.seccion,
        delTipo: f.del_tipo,
        platoId: f.id,
        libro: elLibro,
      }),
    };
  });
}

export const miCarta = consulta<Record<string, never>, MiCarta>({
  nombre: 'mi_carta',
  entrada: z.object({}).strict(),
  exige: 'app.carta',
  // También en la caja, para Ajustes del TPV › Productos › Bebidas: la misma pantalla que Carta ›
  // Bebidas (0190, la parte 3). Solo la lee quien la ve en Estook.
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    const puedeEditar = await puedeEditarLaCarta(contexto, localId);
    const fisco = await elRelojYElFisco(contexto, localId);
    const [canales, secciones, platos, tiposParaHacienda] = await Promise.all([
      losCanalesDelLocal(contexto, localId, puedeEditar),
      contexto.sql<
        {
          id: string;
          nombre: string;
          orden: number;
          color: ColorDeLaBotonera | null;
          icono: IconoDeLaSeccion | null;
          para_hacienda: string | null;
          sale_al_final: string | null;
        }[]
      >`
        select id, nombre, orden, color, icono,
               to_jsonb(s) ->> 'categoria_fiscal' as para_hacienda,
               to_jsonb(s) ->> 'sale_al_final' as sale_al_final
          from estook.seccion_de_carta s
         where local_id = ${localId}::uuid
         order by orden, nombre
      `,
      losPlatos(contexto, localId),
      losTiposParaHacienda(contexto, fisco, fechaEnElLocal(contexto.ahora, fisco.zonaHoraria)),
    ]);
    return {
      puedeEditar,
      canales,
      secciones: secciones.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        orden: s.orden,
        ...comoSeVeLaSeccion(s),
        colorElegido: s.color,
        iconoElegido: s.icono,
        paraHacienda: esUnTipoDeBebida(s.para_hacienda) ? s.para_hacienda : null,
        saleAlFinal: s.sale_al_final === 'true',
      })),
      platos,
      tiposParaHacienda,
      reglaDeUber: await laReglaDeUber(contexto, localId, canales),
    };
  },
});

async function laReglaDeUber(
  contexto: Contexto,
  localId: string,
  canales: readonly UnCanal[],
): Promise<LaReglaDelPrecio | null> {
  if (!canales.some((c) => c.activo && c.canal === 'uber_eats')) return null;
  if (!(await hayCartaEnUberEnLaBase(contexto))) return null;
  return (await laCartaEnUberGuardada(contexto, localId)).regla;
}

// ── Un plato, con su historial ───────────────────────────────────────────────

export interface UnCambio {
  readonly cuando: string;
  readonly quien: string | null;
  readonly que: string;
  readonly antes: Record<string, unknown> | null;
  readonly despues: Record<string, unknown> | null;
}

export interface ElPlato {
  readonly plato: UnPlato;
  readonly puedeEditar: boolean;
  /** Lo último que se le ha cambiado, de lo más nuevo a lo más viejo (la auditoría). */
  readonly historial: readonly UnCambio[];
}

/** Las líneas del historial que se enseñan: las del plato, las treinta últimas. */
const LINEAS_DEL_HISTORIAL = 30;

export const unPlato = consulta<{ plato_id: string }, ElPlato>({
  nombre: 'un_plato',
  entrada: z.object({ plato_id: z.guid() }).strict(),
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaCarta(contexto);
    const [plato] = await losPlatos(contexto, localId, entrada.plato_id);
    if (plato === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese plato no está en la carta de este local.',
      });
    }
    const puedeEditar = await puedeEditarLaCarta(contexto, localId);
    const historial = await contexto.sql<
      {
        cuando: string;
        quien: string | null;
        accion: string;
        antes: Record<string, unknown> | null;
        despues: Record<string, unknown> | null;
      }[]
    >`
      select to_char(a.ocurrido_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cuando,
             p.nombre as quien, a.accion, a.antes, a.despues
        from estook.auditoria a
        left join estook.persona p on p.id = a.persona_id
       where a.entidad = 'plato' and a.entidad_id = ${entrada.plato_id}
         and a.local_id = ${localId}::uuid
       order by a.ocurrido_en desc, a.id desc
       limit ${LINEAS_DEL_HISTORIAL}
    `;
    return {
      plato,
      puedeEditar,
      historial: historial.map((h) => ({
        cuando: h.cuando,
        quien: h.quien,
        que: h.accion,
        antes: h.antes,
        despues: h.despues,
      })),
    };
  },
});
