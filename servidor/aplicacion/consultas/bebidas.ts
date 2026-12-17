import { z } from 'zod';
import {
  CAFES_DE_SERIE,
  DOSIS_DE_FABRICA,
  aCentimos,
  costeDeLaReceta,
  elNombreDeLaRacion,
  elProductoDelCafe,
  elTipoDeLaBebida,
  elTipoDeSerieQueToca,
  laSeccionDelTipo,
  lasRacionesQueSeProponen,
  queEsLaBebida,
  sirveParaLasCopas,
  sinAcentos,
  type ComoSeAnade,
  type LibroDeRecetas,
  type LoQueLlevaUnCafe,
  type UnidadDeUso,
} from '@estook/dominio';
import { consulta, type Contexto } from '../contrato.ts';
import { losCanalesDelLocal } from '../canales-del-local.ts';
import { elLibroDelLocal, elVinculado, loDeLaCuenta, type ProductoLeido } from '../escandallos.ts';
import { elLocalDelServicio } from '../sala.ts';

/**
 * **«Añadir bebida», por tres caminos** (0190, la parte 3; 0185, 5.3; la maqueta «Las bebidas en su
 * sitio»): lo que hace falta para añadir una bebida **del almacén** (el producto y su ración), un
 * **combinado** (la botella, la dosis de la casa y los refrescos del «¿Con qué?») o una **elaborada**
 * (los cafés, sin escandallos: el kilo de café, el litro de leche y la dosis).
 *
 * **La misma en Estook y en Estook TPV** (Richi, 16-dic: «comparten la misma pantalla y los datos»):
 * Carta › Bebidas y Ajustes del TPV › Productos › Bebidas leen esto mismo. «Monta tus bebidas» deja
 * de ser otra cosa. Desde un aparato, solo en la caja y con los Ajustes del TPV, como antes.
 */

/** Lo que cuesta una unidad de algo del almacén, en milésimas: un mililitro, un gramo o una unidad. */
export interface CosteDeUno {
  readonly ml: number | null;
  readonly g: number | null;
  readonly ud: number | null;
}

/** Dónde va lo que se añade: la sección del local que hace de su tipo, o la que se creará. */
export interface TipoQueToca {
  readonly nombre: string;
  /** Nula: el tipo de serie aún no está en la carta, y se crea al guardar. */
  readonly seccionId: string | null;
  /** Cuándo sale lo de ese tipo (0166): «Barra · con la comida» o «al final». */
  readonly saleAlFinal: boolean;
}

export interface RacionParaAnadir {
  /** El nombre que se propone: «Caña», «Rioja crianza · copa», «Coca-Cola». */
  readonly nombre: string;
  /** La ración, corta: «Caña», «Copa», «Entera». */
  readonly racion: string;
  readonly cantidad: number;
  readonly unidad: UnidadDeUso;
  /** La bebida que ya se vende así: no se repite, se abre. */
  readonly platoId: string | null;
}

export interface SalidaLasBebidasParaAnadir {
  readonly dosis: {
    readonly copaMl: number;
    readonly copaDeVinoMl: number;
    readonly cafeG: number;
  };
  readonly puede: {
    /** Añadir escribe en la carta y en Escandallos: hacen falta los dos. */
    readonly anadir: boolean;
    /** El «¿Con qué?» del combinado es un grupo de opciones del TPV: los Ajustes del TPV. */
    readonly combinado: boolean;
    /** Dar de alta el café o la leche que faltan, en el almacén. */
    readonly altaEnElAlmacen: boolean;
    /** El coste y lo que deja, solo a quien ve los costes (Escandallos). */
    readonly verCostes: boolean;
  };
  /** El IVA de lo que se sirve en el local, en fracción (0,10): con él, el precio sin IVA. */
  readonly ivaEnElLocal: number | null;
  /** Los canales activos, para «Precio en cada canal». La sala no: es el precio de siempre. */
  readonly canales: readonly { readonly canal: string; readonly nombre: string }[];
  readonly delAlmacen: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly categoria: string | null;
    readonly unidad: UnidadDeUso;
    /** Lo que cuesta del almacén, para leerlo: «2,20 € el litro». Nulo sin precio. */
    readonly precio: {
      readonly centimos: number;
      readonly por: 'litro' | 'kilo' | 'unidad';
    } | null;
    readonly costeDeUno: CosteDeUno;
    readonly alergenos: readonly string[];
    readonly conAlcohol: boolean;
    readonly raciones: readonly RacionParaAnadir[];
    readonly tipo: TipoQueToca | null;
  }[];
  readonly botellas: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly categoria: string | null;
    readonly precio: {
      readonly centimos: number;
      readonly por: 'litro' | 'kilo' | 'unidad';
    } | null;
    readonly costeDeUno: CosteDeUno;
    /** Un destilado (ron, ginebra, whisky): va primero. Lo demás en mililitros, después (el vermut). */
    readonly destilado: boolean;
  }[];
  /** Los refrescos que se pueden poner en el «¿Con qué?», con lo que cuesta cada uno. */
  readonly refrescos: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly costeMilesimas: number | null;
  }[];
  /** Todo el almacén, para «Crea la tuya»: la fruta, el sirope, la leche, el hielo. */
  readonly ingredientes: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly unidad: UnidadDeUso;
    readonly costeDeUno: CosteDeUno;
  }[];
  readonly combinado: { readonly tipo: TipoQueToca | null };
  readonly cafes: {
    readonly tipo: TipoQueToca | null;
    /** El café y la leche del almacén, con su precio del kilo y del litro (nulo si no lo tienen). */
    readonly cafe: {
      readonly productoId: string;
      readonly nombre: string;
      readonly kiloCentimos: number | null;
    } | null;
    readonly leche: {
      readonly productoId: string;
      readonly nombre: string;
      readonly litroCentimos: number | null;
    } | null;
    readonly lista: readonly {
      readonly clave: string;
      readonly nombre: string;
      readonly puesto: boolean;
      readonly lleva: readonly {
        readonly que: LoQueLlevaUnCafe;
        readonly cantidad: number;
        readonly unidad: UnidadDeUso;
        /** El del almacén que hace de esto, y lo que cuesta una unidad suya; nulo si no está. */
        readonly productoId: string | null;
        readonly costeDeUnoMilesimas: number | null;
      }[];
      /** El café que ya se vende con ese nombre, y su precio. */
      readonly platoId: string | null;
      readonly precioCentimos: number | null;
    }[];
  };
}

/** Si quien pregunta puede añadir bebidas: escriben en la carta y en Escandallos. */
export async function puedeMontarLasBebidas(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_editar('app.carta', ${localId}::uuid)
       and estook.puede_editar('app.escandallos', ${localId}::uuid) as puede
  `;
  return filas[0]?.puede === true;
}

/** Las dosis de la casa. La del café, con la 0167: antes de migrar, la de fábrica (lección 225). */
export async function lasDosisDeLaCasa(
  contexto: Contexto,
  localId: string,
): Promise<SalidaLasBebidasParaAnadir['dosis']> {
  const filas = await contexto.sql<{ copa: number; vino: number; cafe: string | null }[]>`
    select l.dosis_de_la_copa_ml as copa, l.copa_de_vino_ml as vino,
           to_jsonb(l) ->> 'dosis_de_cafe_g' as cafe
      from estook.local l where l.id = ${localId}::uuid
  `;
  const fila = filas[0];
  return {
    copaMl: fila?.copa ?? DOSIS_DE_FABRICA.copaMl,
    copaDeVinoMl: fila?.vino ?? DOSIS_DE_FABRICA.copaDeVinoMl,
    cafeG:
      fila?.cafe === null || fila?.cafe === undefined ? DOSIS_DE_FABRICA.cafeG : Number(fila.cafe),
  };
}

function costeDe(
  libro: LibroDeRecetas,
  productoId: string,
  cantidad: number,
  unidad: UnidadDeUso,
): number | null {
  return costeDeLaReceta([{ productoId, elaboracionId: null, cantidad, unidad }], libro).milesimas;
}

function costeDeUno(libro: LibroDeRecetas, p: ProductoLeido): CosteDeUno {
  const enMl =
    p.unidad === 'ml' ||
    p.unidad === 'l' ||
    p.contenido?.unidad === 'ml' ||
    p.contenido?.unidad === 'l';
  const enG = p.unidad === 'g' || p.unidad === 'kg';
  return {
    ml: enMl ? costeDe(libro, p.id, 1, 'ml') : null,
    g: enG ? costeDe(libro, p.id, 1, 'g') : null,
    ud: p.unidad === 'ud' ? costeDe(libro, p.id, 1, 'ud') : null,
  };
}

/** Lo que cuesta del almacén, como se lee: el litro, el kilo o la unidad. */
function elPrecio(libro: LibroDeRecetas, p: ProductoLeido) {
  const uno = costeDeUno(libro, p);
  const como =
    p.unidad === 'ml' || p.unidad === 'l'
      ? { milesimas: uno.ml === null ? null : uno.ml * 1000, por: 'litro' as const }
      : p.unidad === 'g' || p.unidad === 'kg'
        ? { milesimas: uno.g === null ? null : uno.g * 1000, por: 'kilo' as const }
        : { milesimas: uno.ud, por: 'unidad' as const };
  return como.milesimas === null ? null : { centimos: aCentimos(como.milesimas), por: como.por };
}

/** La sección que hace de un tipo de serie en este local, o la que se creará con su nombre. */
function elTipoQueToca(
  como: ComoSeAnade | null,
  secciones: readonly { readonly id: string; readonly nombre: string; readonly alFinal: boolean }[],
): TipoQueToca | null {
  const tipo = elTipoDeSerieQueToca(como);
  if (tipo === null) return null;
  const suya = laSeccionDelTipo(tipo, secciones);
  return suya === null
    ? { nombre: tipo.nombre, seccionId: null, saleAlFinal: tipo.saleAlFinal }
    : { nombre: suya.nombre, seccionId: suya.id, saleAlFinal: suya.alFinal };
}

export async function leerLasBebidasParaAnadir(
  contexto: Contexto,
  localId: string,
): Promise<SalidaLasBebidasParaAnadir> {
  const [libro, dosis, platos, secciones, permisos, cuenta, canales] = await Promise.all([
    elLibroDelLocal(contexto, localId, true),
    lasDosisDeLaCasa(contexto, localId),
    contexto.sql<{ id: string; nombre: string; precio_centimos: number | null }[]>`
      select id::text as id, nombre, precio_centimos from estook.plato
       where local_id = ${localId}::uuid and activo
    `,
    // Cuándo sale, de la 0166; con `to_jsonb`, no falla sin migrar (lección 225).
    contexto.sql<{ id: string; nombre: string; alFinal: boolean }[]>`
      select s.id::text as id, s.nombre,
             coalesce((to_jsonb(s) ->> 'sale_al_final')::boolean, false) as "alFinal"
        from estook.seccion_de_carta s
       where s.local_id = ${localId}::uuid
       order by s.orden, s.nombre
    `,
    contexto.sql<{ anadir: boolean; combinado: boolean; almacen: boolean; costes: boolean }[]>`
      select estook.puede_editar('app.carta', ${localId}::uuid)
               and estook.puede_editar('app.escandallos', ${localId}::uuid) as anadir,
             estook.puede_editar('accion.ajustes_del_tpv', ${localId}::uuid) as combinado,
             estook.puede_editar('app.almacen', ${localId}::uuid) as almacen,
             estook.puede_ver('app.escandallos', ${localId}::uuid) as costes
    `,
    loDeLaCuenta(contexto, localId),
    losCanalesDelLocal(contexto, localId, false),
  ]);
  const puede = permisos[0] ?? { anadir: false, combinado: false, almacen: false, costes: false };
  const productos = [...libro.productos.values()].filter((p) => p.activo);
  const vinculos = platos.flatMap((p) => {
    const v = elVinculado(libro.recetaDelPlato.get(p.id));
    return v === null ? [] : [{ ...v, platoId: p.id }];
  });
  const elQueSeVende = (productoId: string, cantidad: number, unidad: UnidadDeUso) =>
    vinculos.find(
      (v) => v.productoId === productoId && v.cantidad === cantidad && v.unidad === unidad,
    )?.platoId ?? null;
  const porNombre = new Map(platos.map((p) => [sinAcentos(p.nombre), p]));
  const conCostes = (milesimas: number | null) => (puede.costes ? milesimas : null);
  const sinCostes: CosteDeUno = { ml: null, g: null, ud: null };

  const delAlmacen = productos
    .filter((p) => queEsLaBebida(p) === 'bebida' || queEsLaBebida(p) === 'botella_para_copas')
    .map((p) => {
      const raciones = lasRacionesQueSeProponen(p, dosis.copaDeVinoMl);
      const tipo = elTipoDeLaBebida(p);
      return {
        productoId: p.id,
        nombre: p.nombre,
        categoria: p.categoria,
        unidad: p.unidad,
        precio: puede.costes ? elPrecio(libro.libro, p) : null,
        costeDeUno: puede.costes ? costeDeUno(libro.libro, p) : sinCostes,
        alergenos: p.alergenos,
        conAlcohol: p.categoriaFiscal === 'bebida_alcoholica',
        raciones: raciones.map((r) => ({
          nombre: elNombreDeLaRacion(p.nombre, r, raciones.length),
          racion: r.nombre,
          cantidad: r.cantidad,
          unidad: r.unidad,
          platoId: elQueSeVende(p.id, r.cantidad, r.unidad),
        })),
        tipo: elTipoQueToca(tipo, secciones),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const botellas = productos
    .filter(
      (p) =>
        queEsLaBebida(p) === 'botella_para_copas' ||
        (queEsLaBebida(p) === 'bebida' && (p.unidad === 'ml' || p.unidad === 'l')),
    )
    .map((p) => ({
      productoId: p.id,
      nombre: p.nombre,
      categoria: p.categoria,
      precio: puede.costes ? elPrecio(libro.libro, p) : null,
      costeDeUno: puede.costes ? costeDeUno(libro.libro, p) : sinCostes,
      destilado: queEsLaBebida(p) === 'botella_para_copas',
    }))
    .sort(
      (a, b) => Number(b.destilado) - Number(a.destilado) || a.nombre.localeCompare(b.nombre, 'es'),
    );

  const refrescos = productos
    .filter(sirveParaLasCopas)
    .map((p) => ({
      productoId: p.id,
      nombre: p.nombre,
      costeMilesimas: conCostes(costeDe(libro.libro, p.id, 1, 'ud')),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const cafe = elProductoDelCafe('cafe', productos);
  const leche = elProductoDelCafe('leche', productos);
  const lista = CAFES_DE_SERIE.map((c) => {
    const ya = porNombre.get(sinAcentos(c.nombre));
    return {
      clave: c.clave,
      nombre: c.nombre,
      puesto: c.puesto,
      lleva: c.lleva.map((l) => {
        const suyo = elProductoDelCafe(l.que, productos);
        return {
          que: l.que,
          cantidad: l.que === 'cafe' || l.que === 'descafeinado' ? dosis.cafeG : l.cantidad,
          unidad: l.unidad,
          productoId: suyo?.id ?? null,
          costeDeUnoMilesimas:
            suyo === null ? null : conCostes(costeDe(libro.libro, suyo.id, 1, l.unidad)),
        };
      }),
      platoId: ya?.id ?? null,
      precioCentimos: ya?.precio_centimos ?? null,
    };
  });

  return {
    dosis,
    puede: {
      anadir: puede.anadir,
      combinado: puede.anadir && puede.combinado,
      altaEnElAlmacen: puede.almacen,
      verCostes: puede.costes,
    },
    ivaEnElLocal: cuenta.iva,
    canales: canales
      .filter((c) => c.activo && c.canal !== 'sala')
      .map((c) => ({ canal: c.canal, nombre: c.nombre })),
    delAlmacen,
    botellas,
    refrescos,
    ingredientes: productos
      .map((p) => ({
        productoId: p.id,
        nombre: p.nombre,
        unidad: p.unidad,
        costeDeUno: puede.costes ? costeDeUno(libro.libro, p) : sinCostes,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    combinado: { tipo: elTipoQueToca('combinado', secciones) },
    cafes: {
      tipo: elTipoQueToca('cafe', secciones),
      cafe:
        cafe === null
          ? null
          : {
              productoId: cafe.id,
              nombre: cafe.nombre,
              kiloCentimos: puede.costes ? (elPrecio(libro.libro, cafe)?.centimos ?? null) : null,
            },
      leche:
        leche === null
          ? null
          : {
              productoId: leche.id,
              nombre: leche.nombre,
              litroCentimos: puede.costes ? (elPrecio(libro.libro, leche)?.centimos ?? null) : null,
            },
      lista,
    },
  };
}

export const lasBebidasParaAnadir = consulta<Record<string, never>, SalidaLasBebidasParaAnadir>({
  nombre: 'las_bebidas_para_anadir',
  entrada: z.object({}).strict(),
  exige: 'app.carta',
  // En Estook y en la caja: la misma pantalla (0190). Desde un aparato, con los Ajustes del TPV.
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    return leerLasBebidasParaAnadir(contexto, localId);
  },
});

/**
 * **Las dosis de la casa**, solas (0190, la parte 3): el pie de «Tipos de bebida» dice «Dosis de las
 * copas · 50 ml» sin leer todo el almacén.
 */
export const lasDosisDeLaCasaConsulta = consulta<
  Record<string, never>,
  { copaMl: number; copaDeVinoMl: number; cafeG: number }
>({
  nombre: 'las_dosis_de_la_casa',
  entrada: z.object({}).strict(),
  exige: 'app.carta',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    return lasDosisDeLaCasa(contexto, elLocalDelServicio(contexto));
  },
});
