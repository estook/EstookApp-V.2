import { z } from 'zod';
import {
  CAFES_DE_SERIE,
  CANALES_DE_VENTA,
  TOPES_DE_LA_DOSIS,
  UNIDADES_DE_USO,
  elProductoDelCafe,
  elTipoDeLaBebida,
  elTipoDeSerieQueToca,
  laCategoriaQueSeProponeParaLaBebida,
  laSeccionDelTipo,
  loQueLlevaElCafe,
  sinAcentos,
  type ComoSeAnade,
  type UnidadDeUso,
} from '@estook/dominio';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { comoLista } from '../listas.ts';
import { elLibroDelLocal } from '../escandallos.ts';
import { elLocalDelServicio } from '../sala.ts';
import { lasDosisDeLaCasa, puedeMontarLasBebidas } from '../consultas/bebidas.ts';
import { soloEnLaCaja } from './aparatos.ts';
import { traerDeLaCarta } from './botonera.ts';
import { guardarLaReceta } from './fichas.ts';
import { crearPlatos, crearSeccion } from './la-carta.ts';
import { crearProducto } from './productos.ts';

/**
 * **«Añadir bebida», por tres caminos** (0190, la parte 3; 0185, 5.3; la maqueta «Las bebidas en su
 * sitio»). **Cada bebida es un plato de la carta** con su escandallo, en **su tipo** (la sección de
 * Bebidas que le toca), como todo lo demás: así el ticket, el almacén y los informes no cambian.
 *
 *   anadir_del_almacen   una botella, una lata o un barril, con su ración: «tal cual» (la caña,
 *                        200 ml del barril)
 *   anadir_combinado     la botella con la dosis de la casa, y el «¿Con qué?» con los refrescos
 *                        que se pueden pedir: el refresco elegido baja del almacén al venderla
 *   anadir_cafes         los cafés marcados, sin escandallos: con el café y la leche del almacén
 *                        (dados de alta aquí si faltan) y la dosis de la casa
 *   crear_tu_bebida      «Crea la tuya»: cualquier otra, con lo que lleva del almacén
 *   cambiar_las_dosis    la de la copa, la de la copa de vino y la del café, una vez para todo
 *
 * **Los mismos en Estook y en la caja** (Richi, 16-dic: «comparten la misma pantalla y los datos»):
 * desde un aparato, solo en la caja y con los Ajustes del TPV, como «Monta tus bebidas»; y lo que
 * se añade en la caja **entra en el TPV en ese momento**, en la página de su tipo. Lo que se añade en
 * Estook entra como cualquier plato nuevo de la carta («Lo nuevo entra solo» o «Nuevos en la carta»).
 *
 * Escriben en la carta y en Escandallos: piden los dos permisos.
 */

const id = z.string().uuid();
const centimos = z.number().int().min(0).max(100_000_000);
const nombreDeBebida = z.string().trim().min(1).max(120);
const dosisMl = z.number().int().min(TOPES_DE_LA_DOSIS.minimoMl).max(TOPES_DE_LA_DOSIS.maximoMl);
const dosisG = z.number().min(TOPES_DE_LA_DOSIS.minimoG).max(TOPES_DE_LA_DOSIS.maximoG);

/** Dónde va: la sección elegida («Añadir aquí»), ninguna («Sin tipo») o, sin decirlo, la de su tipo. */
const seccion = { seccion_id: id.nullable().optional() };

/** El precio a mano en cada canal (la maqueta: «Precio en cada canal»). Sin él, el de sala. */
const precios = { precios: z.record(z.string(), centimos).optional() };

const LAS_PUERTAS = {
  exige: 'app.carta',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],
} as const;

/**
 * **El local, si se puede añadir**: en Estook, con la carta y Escandallos; en un aparato, además,
 * solo en la caja y con los Ajustes del TPV, como «Monta tus bebidas» (0114).
 */
async function elLocalDeLasBebidas(contexto: Contexto): Promise<string> {
  const localId = elLocalDelServicio(contexto);
  if (contexto.sesion?.aparato !== null && contexto.sesion?.aparato !== undefined) {
    soloEnLaCaja(contexto);
    const filas = await contexto.sql<{ puede: boolean }[]>`
      select estook.puede_editar('accion.ajustes_del_tpv', ${localId}::uuid) as puede
    `;
    if (filas[0]?.puede !== true) throw new FalloDeAplicacion('sin_permiso');
  }
  if (!(await puedeMontarLasBebidas(contexto, localId))) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque:
        'Añadir una bebida la pone en tu carta y en Escandallos: lo hace quien puede cambiar las dos.',
    });
  }
  return localId;
}

const enUnAparato = (contexto: Contexto) =>
  contexto.sesion?.aparato !== null && contexto.sesion?.aparato !== undefined;

async function anotar(contexto: Contexto, accion: string, localId: string, despues: unknown) {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, ${accion}, 'local', ${localId},
      ${localId}::uuid, null, ${JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

/**
 * **La sección donde va**: la que se eligió; ninguna, si se dijo «Sin tipo»; o, sin decirlo, **la de
 * su tipo** (la caña, Cervezas). Si el local aún no tiene ese tipo, **se crea el de serie** con lo
 * suyo (qué es para Hacienda y cuándo sale): una caña sin sitio no se entiende. Si no se sabe qué es,
 * ninguna: sale en «Sin tipo», a la vista, para colocarla con un toque.
 */
async function laSeccionDondeVa(
  contexto: Contexto,
  localId: string,
  elegida: string | null | undefined,
  como: ComoSeAnade | null,
): Promise<string | null> {
  if (elegida === null) return null;
  if (elegida !== undefined) {
    const filas = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.seccion_de_carta
       where id = ${elegida}::uuid and local_id = ${localId}::uuid
    `;
    if (filas[0] === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese tipo de bebida no está en tu carta.',
      });
    }
    return filas[0].id;
  }
  const tipo = elTipoDeSerieQueToca(como);
  if (tipo === null) return null;
  const secciones = await contexto.sql<{ id: string; nombre: string }[]>`
    select id::text as id, nombre from estook.seccion_de_carta
     where local_id = ${localId}::uuid order by orden, nombre
  `;
  const suya = laSeccionDelTipo(tipo, secciones);
  if (suya !== null) return suya.id;
  const creada = await crearSeccion.ejecutar(contexto, {
    nombre: tipo.nombre,
    color: tipo.color,
    icono: tipo.icono,
    categoria_fiscal: tipo.paraHacienda,
    sale_al_final: tipo.saleAlFinal,
  });
  return creada.seccionId;
}

/**
 * **La bebida, en la carta**: un plato nuevo en su sección, y, si se dice, unido a su producto con su
 * ración. Lo que ya se llama así no se repite: se dice, para abrir la que ya está.
 */
async function crearLaBebida(
  contexto: Contexto,
  bebida: {
    readonly nombre: string;
    readonly precioCentimos: number;
    readonly seccionId: string | null;
    readonly producto?: {
      readonly id: string;
      readonly cantidad: number;
      readonly unidad: UnidadDeUso;
    };
    readonly precios?: Readonly<Record<string, number>> | undefined;
  },
): Promise<string> {
  const hecho = await crearPlatos.ejecutar(contexto, {
    seccion_id: bebida.seccionId,
    platos: [
      {
        nombre: bebida.nombre,
        precio_centimos: bebida.precioCentimos,
        ...(bebida.producto === undefined
          ? {}
          : {
              producto_id: bebida.producto.id,
              cantidad: bebida.producto.cantidad,
              unidad: bebida.producto.unidad,
            }),
      },
    ],
  });
  if (hecho.yaEstaban.length > 0) {
    throw new FalloDeAplicacion('ya_hecho', {
      campos: ['nombre'],
      porque: `Ya hay una bebida que se llama «${bebida.nombre}» en tu carta: ponle otro nombre o ábrela.`,
    });
  }
  const platoId = hecho.creados[0]?.platoId ?? hecho.recuperados[0]?.platoId;
  if (platoId === undefined) throw new FalloDeAplicacion('sin_permiso');
  await guardarLosPrecios(contexto, platoId, bebida.precios ?? {});
  return platoId;
}

/** El precio a mano de cada canal, solo de los que se pueden usar hoy (0086). */
async function guardarLosPrecios(
  contexto: Contexto,
  platoId: string,
  precios: Readonly<Record<string, number>>,
): Promise<void> {
  for (const [canal, precio] of Object.entries(precios)) {
    const como = CANALES_DE_VENTA.find((c) => c.canal === canal);
    if (como === undefined || canal === 'sala' || !como.disponible) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['precios'],
        porque: `«${canal}» no es un canal que se pueda usar todavía.`,
      });
    }
    await contexto.sql`
      insert into estook.precio_de_plato (plato_id, canal, precio_centimos, actualizado_por)
      values (${platoId}::uuid, ${canal}::estook.canal_de_venta, ${precio},
              ${contexto.personaId}::uuid)
      on conflict (plato_id, canal) do update
         set precio_centimos = excluded.precio_centimos,
             actualizado_por = excluded.actualizado_por,
             actualizado_en = now()
    `;
  }
}

/** En la caja, lo añadido entra en el TPV en ese momento, en la página de su tipo. */
async function enElTpvSiEsLaCaja(contexto: Contexto, localId: string, platoIds: readonly string[]) {
  if (enUnAparato(contexto) && platoIds.length > 0) {
    await traerDeLaCarta(contexto, localId, platoIds);
  }
}

/** El producto del almacén, si es de este local y está activo. */
async function elProducto(
  contexto: Contexto,
  localId: string,
  productoId: string,
): Promise<{ nombre: string; unidad: UnidadDeUso; categoria: string | null }> {
  const filas = await contexto.sql<
    { nombre: string; unidad: UnidadDeUso; categoria: string | null }[]
  >`
    select p.nombre, p.unidad_de_uso::text as unidad, c.nombre as categoria
      from estook.producto p
      left join estook.categoria_de_producto c on c.id = p.categoria_id
     where p.id = ${productoId}::uuid and p.local_id = ${localId}::uuid and p.activo
  `;
  const producto = filas[0];
  if (producto === undefined) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Ese producto no está en el almacén de este local.',
    });
  }
  return producto;
}

// ═══ 1 · Del almacén ═════════════════════════════════════════════════════════════

/**
 * **¿No está en el almacén?** Se da de alta en el mismo paso (la maqueta, «Añadir bebida»): su nombre,
 * cómo viene (un barril de 30 l, una botella de 70 cl, por unidades) y lo que cuesta cada uno. Desde
 * entonces se descuenta al vender, como lo demás.
 */
const productoNuevo = z
  .object({
    nombre: z.string().trim().min(1).max(160),
    /** Lo que trae cada envase, en mililitros; nulo, se cuenta por unidades (la lata, el botellín). */
    contenido_ml: z.number().int().min(1).max(100_000).nullable(),
    formato: z.string().trim().min(1).max(120),
    /** Lo que cuesta cada envase. */
    precio_centimos: centimos,
  })
  .strict();

const entradaAnadirDelAlmacen = z
  .object({
    /** El producto del almacén; o `nuevo`, que se da de alta en el mismo paso. */
    producto_id: id.optional(),
    nuevo: productoNuevo.optional(),
    /** La ración: la caña, 200 ml; la lata, 1 ud. */
    cantidad: z.number().positive().max(100_000),
    unidad: z.enum(UNIDADES_DE_USO),
    nombre: nombreDeBebida,
    precio_centimos: centimos,
    ...precios,
    ...seccion,
  })
  .strict()
  .refine((e) => (e.producto_id === undefined) !== (e.nuevo === undefined), {
    message: 'Elige un producto del almacén, o da de alta uno nuevo.',
    path: ['producto_id'],
  });

/** Da de alta la bebida que no estaba en el almacén, con su categoría si el nombre la dice. */
async function darDeAltaLaBebida(
  contexto: Contexto,
  localId: string,
  nuevo: z.infer<typeof productoNuevo>,
): Promise<string> {
  const puede = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_editar('app.almacen', ${localId}::uuid) as puede
  `;
  if (puede[0]?.puede !== true) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Dar de alta un producto es del almacén: lo hace quien puede cambiarlo.',
    });
  }
  const nombreDeLaCategoria = laCategoriaQueSeProponeParaLaBebida(nuevo.nombre);
  const categoria =
    nombreDeLaCategoria === null
      ? null
      : ((
          await contexto.sql<{ id: string }[]>`
            select id::text as id from estook.categoria_de_producto
             where local_id = ${localId}::uuid and activa
               and estook.sin_acentos(nombre) = estook.sin_acentos(${nombreDeLaCategoria})
             limit 1
          `
        )[0]?.id ?? null);
  const creado = await crearProducto.ejecutar(contexto, {
    nombre: nuevo.nombre,
    formato: nuevo.formato,
    ...(nuevo.contenido_ml === null
      ? { unidad_de_uso: 'ud' as const, factor: 1 }
      : { unidad_de_uso: 'ml' as const, factor: nuevo.contenido_ml }),
    categoria_id: categoria,
    zona: 'sala',
    precio_centimos: nuevo.precio_centimos,
  });
  return creado.productoId;
}

export const anadirDelAlmacen = comando<
  z.infer<typeof entradaAnadirDelAlmacen>,
  { platoId: string; seccionId: string | null }
>({
  nombre: 'anadir_del_almacen',
  entrada: entradaAnadirDelAlmacen,
  ...LAS_PUERTAS,

  async ejecutar(contexto, entrada) {
    const localId = await elLocalDeLasBebidas(contexto);
    const productoId =
      entrada.producto_id ??
      (entrada.nuevo === undefined
        ? null
        : await darDeAltaLaBebida(contexto, localId, entrada.nuevo));
    if (productoId === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Elige un producto del almacén, o da de alta uno nuevo.',
      });
    }
    const producto = await elProducto(contexto, localId, productoId);
    const seccionId = await laSeccionDondeVa(
      contexto,
      localId,
      entrada.seccion_id,
      elTipoDeLaBebida(producto),
    );
    // **Tal cual, con su ración** (0106, 19): al venderla, el almacén baja 200 ml del barril.
    const platoId = await crearLaBebida(contexto, {
      nombre: entrada.nombre,
      precioCentimos: entrada.precio_centimos,
      seccionId,
      producto: { id: productoId, cantidad: entrada.cantidad, unidad: entrada.unidad },
      precios: entrada.precios,
    });
    await enElTpvSiEsLaCaja(contexto, localId, [platoId]);
    await anotar(contexto, 'anadir_del_almacen', localId, { platoId, nombre: entrada.nombre });
    return { platoId, seccionId };
  },
});

// ═══ 2 · Combinado ═══════════════════════════════════════════════════════════════

const CON_QUE = '¿Con qué?';
const SOLO_CON_HIELO = 'Solo, con hielo';

const entradaAnadirCombinado = z
  .object({
    /** La botella: el ron, la ginebra, el vermut. */
    producto_id: id,
    /** La suya, si no es la de la casa (la maqueta: «Otra»). */
    dosis_ml: dosisMl.optional(),
    nombre: nombreDeBebida,
    precio_centimos: centimos,
    /** Con qué se puede pedir: los refrescos del almacén, que elige el cliente en el TPV. */
    refrescos: z.array(id).max(30),
    /** «Solo, con hielo», sin refresco. */
    solo_con_hielo: z.boolean(),
    ...precios,
    ...seccion,
  })
  .strict()
  .refine((e) => e.refrescos.length > 0 || e.solo_con_hielo, {
    message: 'Elige con qué se puede pedir: un refresco, o solo con hielo.',
    path: ['refrescos'],
  });

/**
 * **El «¿Con qué?» de esa copa**: uno con los mismos refrescos ya montado se usa (las copas de una
 * barra suelen pedirse con lo mismo); si no, uno nuevo. Se llama «¿Con qué?», y si ya hay uno así
 * con otros refrescos, «¿Con qué? · Brugal Añejo» (los nombres de los grupos no se repiten).
 */
async function elConQue(
  contexto: Contexto,
  localId: string,
  refrescos: readonly { readonly id: string; readonly nombre: string }[],
  soloConHielo: boolean,
  nombreDeLaCopa: string,
): Promise<string> {
  const quiero = [...refrescos.map((r) => r.id)].sort().join(',');
  const grupos = await contexto.sql<
    {
      id: string;
      nombre: string;
      minimo: number;
      maximo: number;
      productos: string | null;
      solo: number;
    }[]
  >`
    select g.id::text as id, g.nombre, g.minimo, g.maximo,
           string_agg(o.anade_producto_id::text, ',' order by o.anade_producto_id::text) as productos,
           count(*) filter (where o.anade_producto_id is null)::int as solo
      from estook.grupo_de_opciones g
      left join estook.opcion_de_grupo o on o.grupo_id = g.id
     where g.local_id = ${localId}::uuid
       and estook.sin_acentos(g.nombre) like estook.sin_acentos(${CON_QUE}) || '%'
     group by g.id, g.nombre, g.minimo, g.maximo
  `;
  const igual = grupos.find(
    (g) =>
      g.minimo === 1 &&
      g.maximo === 1 &&
      (g.productos ?? '') === quiero &&
      g.solo > 0 === soloConHielo,
  );
  if (igual !== undefined) return igual.id;

  const nombres = new Set(grupos.map((g) => sinAcentos(g.nombre)));
  const nombre = nombres.has(sinAcentos(CON_QUE))
    ? `${CON_QUE} · ${nombreDeLaCopa}`.slice(0, 40)
    : CON_QUE;
  const creado = (
    await contexto.sql<{ id: string }[]>`
      insert into estook.grupo_de_opciones (local_id, nombre, minimo, maximo)
      values (${localId}::uuid, ${nombre}, 1, 1)
      returning id::text as id
    `
  )[0]?.id;
  if (creado === undefined) throw new FalloDeAplicacion('sin_permiso');
  // Cada refresco gasta el suyo, y la copa ya lo lleva en su precio (Richi, 25-oct).
  for (const [orden, r] of refrescos.entries()) {
    await contexto.sql`
      insert into estook.opcion_de_grupo
        (local_id, grupo_id, nombre, orden, anade_producto_id, anade_cantidad, anade_unidad)
      values (${localId}::uuid, ${creado}::uuid, ${r.nombre.slice(0, 40)}, ${orden},
              ${r.id}::uuid, 1, 'ud')
    `;
  }
  if (soloConHielo) {
    await contexto.sql`
      insert into estook.opcion_de_grupo (local_id, grupo_id, nombre, orden)
      values (${localId}::uuid, ${creado}::uuid, ${SOLO_CON_HIELO}, ${refrescos.length})
    `;
  }
  return creado;
}

export const anadirCombinado = comando<
  z.infer<typeof entradaAnadirCombinado>,
  { platoId: string; seccionId: string | null; grupoId: string }
>({
  nombre: 'anadir_combinado',
  entrada: entradaAnadirCombinado,
  ...LAS_PUERTAS,

  async ejecutar(contexto, entrada) {
    const localId = await elLocalDeLasBebidas(contexto);
    // El «¿Con qué?» es un grupo de opciones del TPV: lo monta quien tiene sus Ajustes (0088).
    const puede = await contexto.sql<{ puede: boolean }[]>`
      select estook.puede_editar('accion.ajustes_del_tpv', ${localId}::uuid) as puede
    `;
    if (puede[0]?.puede !== true) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque:
          'El «¿Con qué?» del combinado se pregunta en el TPV: lo monta quien tiene los Ajustes del TPV.',
      });
    }
    await elProducto(contexto, localId, entrada.producto_id);
    const refrescos = await contexto.sql<{ id: string; nombre: string }[]>`
      select id::text as id, nombre from estook.producto
       where local_id = ${localId}::uuid and activo
         and id = any (${comoLista(entrada.refrescos)}::text::uuid[])
       order by nombre
    `;
    if (refrescos.length !== new Set(entrada.refrescos).size) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Algún refresco no está en el almacén de este local.',
      });
    }
    const dosis = entrada.dosis_ml ?? (await lasDosisDeLaCasa(contexto, localId)).copaMl;
    const seccionId = await laSeccionDondeVa(contexto, localId, entrada.seccion_id, 'combinado');
    // **Se hace solo**: su dosis de la botella, tal cual; el refresco lo pone el «¿Con qué?».
    const platoId = await crearLaBebida(contexto, {
      nombre: entrada.nombre,
      precioCentimos: entrada.precio_centimos,
      seccionId,
      producto: { id: entrada.producto_id, cantidad: dosis, unidad: 'ml' },
      precios: entrada.precios,
    });
    const grupoId = await elConQue(
      contexto,
      localId,
      refrescos,
      entrada.solo_con_hielo,
      entrada.nombre,
    );
    await contexto.sql`
      insert into estook.grupo_del_plato (local_id, plato_id, grupo_id, orden)
      values (${localId}::uuid, ${platoId}::uuid, ${grupoId}::uuid, 0)
      on conflict (plato_id, grupo_id) do nothing
    `;
    await enElTpvSiEsLaCaja(contexto, localId, [platoId]);
    await anotar(contexto, 'anadir_combinado', localId, {
      platoId,
      nombre: entrada.nombre,
      grupoId,
    });
    return { platoId, seccionId, grupoId };
  },
});

// ═══ 3 · Elaborada: los cafés y «Crea la tuya» ═══════════════════════════════════

const entradaAnadirCafes = z
  .object({
    cafes: z
      .array(
        z
          .object({
            clave: z.enum(CAFES_DE_SERIE.map((c) => c.clave) as [string, ...string[]]),
            precio_centimos: centimos,
          })
          .strict(),
      )
      .min(1)
      .max(CAFES_DE_SERIE.length),
    /** La dosis de la casa, si se cambió en la misma hoja. */
    dosis_g: dosisG.optional(),
    /** El precio del kilo de café y del litro de leche, para darlos de alta si no están. */
    kilo_de_cafe_centimos: centimos.optional(),
    litro_de_leche_centimos: centimos.optional(),
    ...seccion,
  })
  .strict();

/** Lo que falta en el almacén para los cafés, dado de alta en el mismo paso (la maqueta). */
async function darDeAltaLoQueFalta(
  contexto: Contexto,
  localId: string,
  falta: { readonly cafe?: number | undefined; readonly leche?: number | undefined },
): Promise<void> {
  const tienen = falta.cafe !== undefined || falta.leche !== undefined;
  if (!tienen) return;
  const puede = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_editar('app.almacen', ${localId}::uuid) as puede
  `;
  if (puede[0]?.puede !== true) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Dar de alta el café o la leche es del almacén: lo hace quien puede cambiarlo.',
    });
  }
  const { productos } = await elLibroDelLocal(contexto, localId, false);
  const activos = [...productos.values()].filter((p) => p.activo);
  const categoria = async (nombre: string) =>
    (
      await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.categoria_de_producto
         where local_id = ${localId}::uuid and activa
           and estook.sin_acentos(nombre) = estook.sin_acentos(${nombre})
         limit 1
      `
    )[0]?.id ?? null;
  // Un producto en gramos o mililitros, sin envase, se compra por kilos o litros: el precio que se
  // escribe es el del kilo y el del litro (`sinPrecioDeUnGramo`, 19-oct).
  if (falta.cafe !== undefined && elProductoDelCafe('cafe', activos) === null) {
    await crearProducto.ejecutar(contexto, {
      nombre: 'Café en grano',
      unidad_de_uso: 'g',
      categoria_id: await categoria('Café e infusiones'),
      categoria_fiscal: 'alimento',
      zona: 'sala',
      precio_centimos: falta.cafe,
    });
  }
  if (falta.leche !== undefined && elProductoDelCafe('leche', activos) === null) {
    await crearProducto.ejecutar(contexto, {
      nombre: 'Leche entera',
      unidad_de_uso: 'ml',
      categoria_id: await categoria('Lácteos'),
      categoria_fiscal: 'alimento',
      zona: 'sala',
      alergenos: ['lacteos'],
      precio_centimos: falta.leche,
    });
  }
}

export const anadirCafes = comando<
  z.infer<typeof entradaAnadirCafes>,
  { puestos: number; conReceta: number; seccionId: string | null }
>({
  nombre: 'anadir_cafes',
  entrada: entradaAnadirCafes,
  ...LAS_PUERTAS,

  async ejecutar(contexto, entrada) {
    const localId = await elLocalDeLasBebidas(contexto);
    if (entrada.dosis_g !== undefined)
      await cambiarLaDosis(contexto, localId, { cafeG: entrada.dosis_g });
    await darDeAltaLoQueFalta(contexto, localId, {
      cafe: entrada.kilo_de_cafe_centimos,
      leche: entrada.litro_de_leche_centimos,
    });
    const dosis = (await lasDosisDeLaCasa(contexto, localId)).cafeG;
    const { productos } = await elLibroDelLocal(contexto, localId, false);
    const delAlmacen = [...productos.values()].filter((p) => p.activo);
    const seccionId = await laSeccionDondeVa(contexto, localId, entrada.seccion_id, 'cafe');
    const platos = await contexto.sql<{ nombre: string }[]>`
      select nombre from estook.plato where local_id = ${localId}::uuid and activo
    `;
    const yaEstan = new Set(platos.map((p) => sinAcentos(p.nombre)));
    const puestos: string[] = [];
    let conReceta = 0;
    for (const c of entrada.cafes) {
      const deSerie = CAFES_DE_SERIE.find((x) => x.clave === c.clave);
      // El que ya está en la carta no se repite: se cambia en su ficha.
      if (deSerie === undefined || yaEstan.has(sinAcentos(deSerie.nombre))) continue;
      const platoId = await crearLaBebida(contexto, {
        nombre: deSerie.nombre,
        precioCentimos: c.precio_centimos,
        seccionId,
      });
      // **Con lo suyo del almacén** (0106, 23): el café en la dosis de la casa y lo demás. Si falta
      // algo, sin receta: una a medias daría un coste falso (Plan, M9), y se ve el aproximado.
      const lineas = loQueLlevaElCafe(deSerie, dosis).map((l) => ({
        producto: elProductoDelCafe(l.que, delAlmacen),
        cantidad: l.cantidad,
        unidad: l.unidad,
      }));
      if (lineas.every((l) => l.producto !== null)) {
        await guardarLaReceta(
          contexto,
          localId,
          { platoId },
          {
            lineas: lineas.map((l) => ({
              productoId: l.producto?.id ?? null,
              elaboracionId: null,
              cantidad: l.cantidad,
              unidad: l.unidad,
              nota: null,
            })),
            talCual: false,
            pasos: [],
            notas: null,
            minutos: null,
          },
          { version: null },
        );
        conReceta += 1;
      }
      puestos.push(platoId);
    }
    await enElTpvSiEsLaCaja(contexto, localId, puestos);
    await anotar(contexto, 'anadir_cafes', localId, { puestos: puestos.length, conReceta });
    return { puestos: puestos.length, conReceta, seccionId };
  },
});

const entradaCrearTuBebida = z
  .object({
    nombre: nombreDeBebida,
    precio_centimos: centimos,
    /** Lo que lleva del almacén: el café, la leche, la fruta, el sirope. */
    lineas: z
      .array(
        z
          .object({
            producto_id: id,
            cantidad: z.number().positive().max(100_000),
            unidad: z.enum(UNIDADES_DE_USO),
          })
          .strict(),
      )
      .min(1)
      .max(20),
    ...precios,
    ...seccion,
  })
  .strict();

export const crearTuBebida = comando<
  z.infer<typeof entradaCrearTuBebida>,
  { platoId: string; seccionId: string | null }
>({
  nombre: 'crear_tu_bebida',
  entrada: entradaCrearTuBebida,
  ...LAS_PUERTAS,

  async ejecutar(contexto, entrada) {
    const localId = await elLocalDeLasBebidas(contexto);
    for (const l of entrada.lineas) await elProducto(contexto, localId, l.producto_id);
    // Sin decir dónde, con los cafés si lleva café; si no, con los zumos y batidos.
    const { productos } = await elLibroDelLocal(contexto, localId, false);
    const lleva = entrada.lineas
      .map((l) => productos.get(l.producto_id))
      .filter((p) => p !== undefined);
    const conCafe =
      elProductoDelCafe('cafe', lleva) !== null ||
      elProductoDelCafe('descafeinado', lleva) !== null;
    const seccionId = await laSeccionDondeVa(
      contexto,
      localId,
      entrada.seccion_id,
      conCafe ? 'cafe' : 'elaborada',
    );
    const platoId = await crearLaBebida(contexto, {
      nombre: entrada.nombre,
      precioCentimos: entrada.precio_centimos,
      seccionId,
      precios: entrada.precios,
    });
    await guardarLaReceta(
      contexto,
      localId,
      { platoId },
      {
        lineas: entrada.lineas.map((l) => ({
          productoId: l.producto_id,
          elaboracionId: null,
          cantidad: l.cantidad,
          unidad: l.unidad,
          nota: null,
        })),
        talCual: false,
        pasos: [],
        notas: null,
        minutos: null,
      },
      { version: null },
    );
    await enElTpvSiEsLaCaja(contexto, localId, [platoId]);
    await anotar(contexto, 'crear_tu_bebida', localId, { platoId, nombre: entrada.nombre });
    return { platoId, seccionId };
  },
});

// ═══ Las dosis de la casa ════════════════════════════════════════════════════════

/**
 * Cambia las dosis de la casa. **Lo que ya está montado no cambia**: la dosis vale para lo que se
 * añada después. Con la 0167, por su función (la carta o los Ajustes del TPV); antes de migrar, la de
 * siempre, que solo deja a los Ajustes del TPV y no sabe del café (lección 225).
 */
async function cambiarLaDosis(
  contexto: Contexto,
  localId: string,
  dosis: { readonly copaMl?: number; readonly copaDeVinoMl?: number; readonly cafeG?: number },
): Promise<void> {
  const nueva = await contexto.sql<{ hay: boolean }[]>`
    select to_regprocedure('estook.cambiar_las_dosis_de_la_casa(uuid, smallint, smallint, numeric)') is not null as hay
  `;
  if (nueva[0]?.hay === true) {
    await contexto.sql`
      select estook.cambiar_las_dosis_de_la_casa(
        ${localId}::uuid,
        p_copa_ml => ${dosis.copaMl ?? null}::smallint,
        p_copa_de_vino_ml => ${dosis.copaDeVinoMl ?? null}::smallint,
        p_cafe_g => ${dosis.cafeG ?? null}::numeric
      )
    `;
    return;
  }
  if (dosis.copaMl === undefined && dosis.copaDeVinoMl === undefined) return;
  await contexto.sql`
    select estook.cambiar_lo_del_tpv_del_local(
      ${localId}::uuid,
      p_dosis_ml => ${dosis.copaMl ?? null}::smallint,
      p_copa_de_vino_ml => ${dosis.copaDeVinoMl ?? null}::smallint
    )
  `;
}

const entradaCambiarLasDosis = z
  .object({
    copa_ml: dosisMl.optional(),
    copa_de_vino_ml: dosisMl.optional(),
    cafe_g: dosisG.optional(),
  })
  .strict();

export const cambiarLasDosis = comando<
  z.infer<typeof entradaCambiarLasDosis>,
  { cambiadas: boolean }
>({
  nombre: 'cambiar_las_dosis',
  entrada: entradaCambiarLasDosis,
  ...LAS_PUERTAS,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    if (enUnAparato(contexto)) soloEnLaCaja(contexto);
    await cambiarLaDosis(contexto, localId, {
      ...(entrada.copa_ml === undefined ? {} : { copaMl: entrada.copa_ml }),
      ...(entrada.copa_de_vino_ml === undefined ? {} : { copaDeVinoMl: entrada.copa_de_vino_ml }),
      ...(entrada.cafe_g === undefined ? {} : { cafeG: entrada.cafe_g }),
    });
    await anotar(contexto, 'cambiar_las_dosis', localId, entrada);
    return { cambiadas: true };
  },
});
