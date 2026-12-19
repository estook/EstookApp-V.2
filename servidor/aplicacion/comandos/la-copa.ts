import { z } from 'zod';
import { CON_QUE, SOLO_CON_HIELO, TOPES_DE_LA_DOSIS, sirveParaLasCopas } from '@estook/dominio';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { puedeMontarLasBebidas } from '../consultas/bebidas.ts';
import { laCopaLeida } from '../la-copa.ts';
import type { GrupoLeido } from '../opciones.ts';
import { vincularUnPlato } from './fichas.ts';
import {
  DEL_TPV,
  anotar,
  cambiarPrecioDesdeElTpv,
  elLocalDeLasOpciones,
  elPlato,
} from './opciones.ts';

/**
 * **Cambiar una copa** (0199, parte 2, punto 12): su precio, su dosis y sus refrescos, de una vez, desde
 * su hoja de Productos y precios.
 *
 *   · **El precio**, el de la carta (`cambiar_precio_desde_el_tpv`).
 *   · **La dosis**, la de su escandallo: al venderla, el almacén baja eso de la botella.
 *   · **Los refrescos**: los que se quedan siguen siendo la misma opción, con lo que sumen; los nuevos
 *     gastan una unidad del suyo. **Si los comparte con otras copas, hay que decir para cuáles**: todas
 *     las que los usan, o solo esta, que pasa a tener los suyos.
 *
 * **Lo ya pedido no cambia**: cada línea guardó sus opciones y lo que gastaban al pedirla.
 */

const id = z.string().uuid();

const entradaCambiarLaCopa = z
  .object({
    plato_id: id,
    precio_centimos: z.number().int().min(0).max(100_000_000).optional(),
    dosis_ml: z
      .number()
      .int()
      .min(TOPES_DE_LA_DOSIS.minimoMl)
      .max(TOPES_DE_LA_DOSIS.maximoMl)
      .optional(),
    con_que: z
      .object({
        /** Los que quedan, por su producto del almacén. Ninguno ni «solo»: no se pregunta. */
        refrescos: z.array(id).max(40),
        /** Lo que no gasta nada: «Solo, con hielo», y lo que ya tuviera. */
        sin_refresco: z.array(z.string().trim().min(1).max(40)).max(10),
        /** Solo hace falta si otras copas usan los mismos. */
        para: z.enum(['esta', 'todas']).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const cambiarLaCopa = comando<z.infer<typeof entradaCambiarLaCopa>, { platoId: string }>({
  nombre: 'cambiar_la_copa',
  entrada: entradaCambiarLaCopa,
  ...DEL_TPV,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLasOpciones(contexto);
    const plato = await elPlato(contexto, localId, entrada.plato_id);
    const copa = await laCopaLeida(contexto, localId, plato.id);
    if (!copa.esCopa) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Este producto no es una copa.' });
    }
    if (entrada.precio_centimos !== undefined) {
      await cambiarPrecioDesdeElTpv.ejecutar(contexto, {
        plato_id: plato.id,
        precio_centimos: entrada.precio_centimos,
      });
    }
    if (entrada.dosis_ml !== undefined && entrada.dosis_ml !== copa.dosisMl) {
      if (copa.botella === null || copa.dosisMl === null) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['dosis_ml'],
          porque: 'Esta copa tiene su ficha entera: cambia lo que lleva en Estook › Escandallos.',
        });
      }
      if (!(await puedeMontarLasBebidas(contexto, localId))) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque:
            'La dosis es de su escandallo: la cambia quien puede cambiar la carta y Escandallos.',
        });
      }
      await vincularUnPlato(contexto, localId, plato.id, {
        productoId: copa.botella.id,
        cantidad: entrada.dosis_ml,
        unidad: 'ml',
      });
    }
    if (entrada.con_que !== undefined) {
      const { refrescos, sin_refresco: libres, para } = entrada.con_que;
      const actual = copa.conQue;
      const compartido = (actual?.platoIds.length ?? 0) > 1;
      if (compartido && para === undefined) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['para'],
          porque: 'Otras copas usan estos mismos refrescos: di si el cambio es para todas.',
        });
      }
      const quedan = lasQueQuedan(actual, refrescos, libres);
      const yaEstan = new Set(quedan.flatMap((o) => o.anade?.productoId ?? []));
      const nuevos = [...new Set(refrescos)]
        .filter((r) => !yaEstan.has(r))
        .map((r) => {
          const producto = copa.productos.get(r);
          if (producto === undefined || !producto.activo || !sirveParaLasCopas(producto)) {
            throw new FalloDeAplicacion('no_existe', {
              porque: 'Algún refresco no está en el almacén de este local.',
            });
          }
          return { nombre: producto.nombre.slice(0, 40), productoId: producto.id };
        })
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      // Sin gastar nada solo se añade «Solo, con hielo»: lo demás es un extra, y va en su grupo.
      const conHielo =
        libres.includes(SOLO_CON_HIELO) && !quedan.some((o) => o.nombre === SOLO_CON_HIELO);

      await guardarLosRefrescos(contexto, localId, plato, {
        actual,
        soloEsta: compartido && para === 'esta',
        quedan,
        nuevos,
        conHielo,
      });
    }
    return { platoId: plato.id };
  },
});

function lasQueQuedan(
  actual: GrupoLeido | null,
  refrescos: readonly string[],
  libres: readonly string[],
): GrupoLeido['opciones'] {
  const quiero = new Set(refrescos);
  return (actual?.opciones ?? []).filter((o) =>
    o.anade === null ? libres.includes(o.nombre) : quiero.has(o.anade.productoId),
  );
}

async function guardarLosRefrescos(
  contexto: Contexto,
  localId: string,
  plato: { readonly id: string; readonly nombre: string },
  lo: {
    readonly actual: GrupoLeido | null;
    /** Los comparte y el cambio es solo para esta: pasa a tener los suyos. */
    readonly soloEsta: boolean;
    readonly quedan: GrupoLeido['opciones'];
    readonly nuevos: readonly { readonly nombre: string; readonly productoId: string }[];
    readonly conHielo: boolean;
  },
): Promise<void> {
  const { actual } = lo;
  const cuantas = lo.quedan.length + lo.nuevos.length + (lo.conHielo ? 1 : 0);
  if (cuantas === 0) {
    // Ya no se pregunta con qué. El grupo se queda en el local, como al apagarlo en cualquier plato.
    if (actual === null) return;
    await contexto.sql`
      delete from estook.grupo_del_plato
       where local_id = ${localId}::uuid and grupo_id = ${actual.id}::uuid
         and (${!lo.soloEsta}::boolean or plato_id = ${plato.id}::uuid)
    `;
    await anotar(contexto, 'quitar', 'grupo_de_opciones', actual.id, localId, actual.nombre, {
      de: plato.nombre,
      paraTodas: !lo.soloEsta,
    });
    return;
  }

  const enOtro = actual === null || lo.soloEsta;
  const grupoId = enOtro
    ? await unGrupoNuevo(contexto, localId, plato.nombre, actual?.minimo ?? 1)
    : actual.id;
  const ponerla = async (
    nombre: string,
    orden: number,
    de: { readonly precio: number; readonly anade: GrupoLeido['opciones'][number]['anade'] },
  ) => {
    await contexto.sql`
      insert into estook.opcion_de_grupo
        (local_id, grupo_id, nombre, orden, precio_centimos,
         anade_producto_id, anade_cantidad, anade_unidad)
      values (${localId}::uuid, ${grupoId}::uuid, ${nombre}, ${orden}, ${de.precio},
              ${de.anade?.productoId ?? null}::uuid, ${de.anade?.cantidad ?? null}::numeric,
              ${de.anade?.unidad ?? null}::estook.unidad_de_uso)
    `;
  };

  // Primero los refrescos, en el orden que tenían y los nuevos detrás; lo que no gasta, al final.
  const conRefresco = lo.quedan.filter((o) => o.anade !== null);
  const sinNada = lo.quedan.filter((o) => o.anade === null);
  if (!enOtro) {
    // **Las que se quedan siguen siendo las mismas**: quien esté pidiendo una ahora no se la encuentra
    // quitada en el comandero.
    for (const o of actual.opciones) {
      if (lo.quedan.some((q) => q.id === o.id)) continue;
      await contexto.sql`delete from estook.opcion_de_grupo where id = ${o.id}::uuid`;
    }
  }
  const enOrden = [
    ...conRefresco.map((o) => ({ de: o, nuevo: null })),
    ...lo.nuevos.map((nuevo) => ({ de: null, nuevo })),
    ...sinNada.map((o) => ({ de: o, nuevo: null })),
  ];
  for (const [orden, { de, nuevo }] of enOrden.entries()) {
    if (nuevo !== null) {
      await ponerla(nuevo.nombre, orden, {
        precio: 0,
        anade: { productoId: nuevo.productoId, cantidad: 1, unidad: 'ud' },
      });
    } else if (enOtro) {
      await ponerla(de.nombre, orden, { precio: de.precioCentimos, anade: de.anade });
    } else {
      await contexto.sql`
        update estook.opcion_de_grupo set orden = ${orden} where id = ${de.id}::uuid
      `;
    }
  }
  if (lo.conHielo) await ponerla(SOLO_CON_HIELO, enOrden.length, { precio: 0, anade: null });

  if (actual === null) {
    // Lo primero que se pregunta de una copa es con qué.
    await contexto.sql`
      insert into estook.grupo_del_plato (local_id, plato_id, grupo_id, orden)
      values (${localId}::uuid, ${plato.id}::uuid, ${grupoId}::uuid,
              coalesce((select min(orden) - 1 from estook.grupo_del_plato
                         where plato_id = ${plato.id}::uuid), 0))
    `;
  } else if (enOtro) {
    await contexto.sql`
      update estook.grupo_del_plato set grupo_id = ${grupoId}::uuid
       where local_id = ${localId}::uuid and plato_id = ${plato.id}::uuid
         and grupo_id = ${actual.id}::uuid
    `;
  }
  await anotar(
    contexto,
    enOtro ? 'crear' : 'cambiar',
    'grupo_de_opciones',
    grupoId,
    localId,
    actual === null ? null : { opciones: actual.opciones.map((o) => o.nombre) },
    {
      copa: plato.nombre,
      opciones: [
        ...enOrden.map((o) => o.nuevo?.nombre ?? o.de?.nombre),
        ...(lo.conHielo ? [SOLO_CON_HIELO] : []),
      ],
    },
  );
}

/** Un «¿Con qué?» para esta copa sola: los nombres de los grupos no se repiten en un local. */
async function unGrupoNuevo(
  contexto: Contexto,
  localId: string,
  copa: string,
  minimo: number,
): Promise<string> {
  const filas = await contexto.sql<{ nombre: string }[]>`
    select estook.sin_acentos(nombre) as nombre from estook.grupo_de_opciones
     where local_id = ${localId}::uuid
  `;
  const usados = new Set(filas.map((f) => f.nombre));
  const libre = async (nombre: string) => {
    const [fila] = await contexto.sql<{ nombre: string }[]>`
      select estook.sin_acentos(${nombre}) as nombre
    `;
    return fila !== undefined && !usados.has(fila.nombre);
  };
  let nombre = CON_QUE;
  for (let n = 1; !(await libre(nombre)); n += 1) {
    const cola = n === 1 ? '' : ` ${String(n)}`;
    nombre = `${`${CON_QUE} · ${copa}`.slice(0, 40 - cola.length)}${cola}`;
  }
  const [creado] = await contexto.sql<{ id: string }[]>`
    insert into estook.grupo_de_opciones (local_id, nombre, minimo, maximo)
    values (${localId}::uuid, ${nombre}, ${minimo}, 1)
    returning id::text as id
  `;
  if (creado === undefined) throw new FalloDeAplicacion('sin_permiso');
  return creado.id;
}
