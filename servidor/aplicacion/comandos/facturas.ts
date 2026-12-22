import { z } from 'zod';
import { REDONDEO_DE_LA_FACTURA } from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { elProveedor, elRelojDelLocal } from '../compras.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  crearLaFactura,
  deUnaEnUna,
  laFacturaBloqueada,
  laFacturaYaGuardada,
  ponerSusCompras,
  volverAMirarSuAbono,
  type AlbaranDelPapel,
  type SalidaDeConciliar,
} from '../facturas-de-compra.ts';
import {
  guardarloHastaSuFecha,
  guardarUnPapel,
  hayFacturaEntera,
  soltarElPapel,
  todaviaNo,
  unirElPapel,
} from '../papel-de-factura.ts';

/**
 * Las facturas de compra (M7; 0199, apartados 22 y 25) · lo que se cobra, contra lo que ha llegado.
 *
 *   guardar_papel_de_factura   el PDF o la foto, tal como llegó
 *   registrar_factura          guardarla, con las compras que cubre
 *   conciliar_factura          cambiar sus datos o qué compras cubre
 *   reclamar_factura           ya se le ha escrito al proveedor
 *   resolver_factura           arreglado de otra forma
 *   quitar_factura             fuera, y sus compras vuelven a estar sin factura
 *
 * La cuenta, en `facturas-de-compra.ts`. Todo pide los precios de compra: una factura es dinero
 * entero, y quien no lo ve no la ve ni la toca (0027).
 */

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-09-30.');
const dinero = z.number().int().min(0).max(1_000_000_000);
/** Con signo: un descuento resta. */
const cargos = z.number().int().min(-100_000_000).max(100_000_000);

const correccion = z
  .object({
    linea_de_albaran_id: z.string().regex(/^\d+$/),
    /** Lo que dice la factura de esa línea, sin impuestos. */
    importe_centimos: z.number().int().min(0).max(100_000_000),
  })
  .strict();

/** Un albarán de los que lista el papel. */
const albaranDelPapel = z
  .object({
    numero: z.string().trim().min(1).max(60),
    fecha: fecha.nullable(),
    importe_centimos: z.number().int().min(-1_000_000_000).max(1_000_000_000).nullable(),
    /** La compra que es, o nulo si no está registrada. */
    albaran_id: z.string().uuid().nullable(),
    no_ha_llegado: z.boolean().optional(),
  })
  .strict();

/** El local de esta sesión, y que ese proveedor sea suyo. */
async function suProveedor(contexto: Contexto, proveedorId: string) {
  const localId = elLocalDeLaSesion(contexto);
  const proveedor = await elProveedor(contexto, proveedorId);
  if (proveedor.localId !== localId) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese proveedor no es de este local.' });
  }
  return proveedor;
}

async function mirarLosDatos(
  contexto: Contexto,
  localId: string,
  datos: { readonly fecha: string; readonly base: number; readonly total: number | null },
): Promise<void> {
  if (datos.total !== null && datos.total < datos.base) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['total_centimos'],
      porque: 'El total, con impuestos, no puede ser menor que la base.',
    });
  }
  const { hoy, jornada } = await elRelojDelLocal(contexto, localId);
  if (datos.fecha > hoy && datos.fecha > jornada) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['fecha'],
      porque: 'Esa fecha todavía no ha llegado. Mira la del papel.',
    });
  }
}

function yaEsta(
  proveedor: string,
  ya: { readonly id: string; readonly numero: string },
  tipo: 'factura' | 'abono',
): FalloDeAplicacion {
  return new FalloDeAplicacion('ya_registrado', {
    porque: `${tipo === 'factura' ? 'La factura' : 'El abono'} ${ya.numero} de ${proveedor} ya está ${tipo === 'factura' ? 'guardada' : 'guardado'}.`,
    yaRegistrado: ya,
  });
}

// ── El papel ─────────────────────────────────────────────────────────────────

export const entradaGuardarPapelDeFactura = z
  .object({
    /** Lo pone la pantalla: el mismo para todas las hojas de una factura. */
    envio_id: z.string().uuid(),
    pagina: z.number().int().min(1).max(12),
    tipo: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
    nombre: z.string().trim().min(1).max(160),
    /** En base64, sin el `data:` delante. */
    contenido: z.string().min(8).max(15_000_000),
    /** Para añadirlo a una factura ya guardada. */
    factura_id: z.string().uuid().optional(),
  })
  .strict();

export type EntradaGuardarPapelDeFactura = z.infer<typeof entradaGuardarPapelDeFactura>;

export const guardarPapelDeFactura = comando<EntradaGuardarPapelDeFactura, { envioId: string }>({
  nombre: 'guardar_papel_de_factura',
  entrada: entradaGuardarPapelDeFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    if (!(await hayFacturaEntera(contexto))) throw todaviaNo();
    const localId = elLocalDeLaSesion(contexto);
    const factura =
      entrada.factura_id === undefined
        ? null
        : await laFacturaBloqueada(contexto, entrada.factura_id);
    if (factura !== null && factura.localId !== localId) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Esa factura no es de este local.' });
    }
    await guardarUnPapel(contexto, localId, {
      envioId: entrada.envio_id,
      pagina: entrada.pagina,
      tipo: entrada.tipo,
      nombre: entrada.nombre,
      base64: entrada.contenido,
    });
    if (factura !== null) {
      await unirElPapel(contexto, localId, entrada.envio_id, factura);
    }
    return { envioId: entrada.envio_id };
  },
});

// ── Guardar una factura ──────────────────────────────────────────────────────

export const entradaRegistrarFactura = z
  .object({
    proveedor_id: z.string().uuid(),
    tipo: z.enum(['factura', 'abono']).optional(),
    numero: z.string().trim().min(1).max(60),
    fecha,
    vence_el: fecha.nullable().optional(),
    /** Lo que suma sin impuestos. Es con lo que se compara. */
    base_centimos: dinero,
    /** Lo que se paga, con impuestos. */
    total_centimos: dinero.nullable().optional(),
    /** Portes, envases y descuentos de todo el papel, con signo: van en la base. */
    cargos_centimos: cargos.optional(),
    notas: z.string().trim().max(1000).nullable().optional(),
    /** Las compras que cubre. */
    albaranes: z.array(z.string().uuid()).max(200).optional(),
    correcciones: z.array(correccion).max(500).optional(),
    /** Los albaranes que lista el papel, y con qué compra se ha unido cada uno. */
    albaranes_del_papel: z.array(albaranDelPapel).max(150).optional(),
    /** Un abono que devuelve lo que otra factura cobró de más. */
    arregla_a: z.string().uuid().nullable().optional(),
    /** Su PDF o sus fotos, ya subidos con `guardar_papel_de_factura`. */
    envio_id: z.string().uuid().optional(),
  })
  .strict();

export type EntradaRegistrarFactura = z.infer<typeof entradaRegistrarFactura>;

export const registrarFactura = comando<EntradaRegistrarFactura, SalidaDeConciliar>({
  nombre: 'registrar_factura',
  entrada: entradaRegistrarFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const proveedor = await suProveedor(contexto, entrada.proveedor_id);
    const tipo = entrada.tipo ?? 'factura';
    const total = entrada.total_centimos ?? null;
    await mirarLosDatos(contexto, proveedor.localId, {
      fecha: entrada.fecha,
      base: entrada.base_centimos,
      total,
    });
    await deUnaEnUna(contexto, proveedor.id);
    const ya = await laFacturaYaGuardada(
      contexto,
      proveedor.id,
      tipo,
      entrada.numero,
      entrada.fecha,
    );
    if (ya !== null) throw yaEsta(proveedor.nombre, ya, tipo);

    const factura = await crearLaFactura(contexto, proveedor, {
      tipo,
      numero: entrada.numero,
      fecha: entrada.fecha,
      venceEl: entrada.vence_el,
      baseCentimos: entrada.base_centimos,
      totalCentimos: total,
      cargosCentimos: entrada.cargos_centimos ?? 0,
      notas: entrada.notas,
      envioId: entrada.envio_id,
    });
    const delPapel = entrada.albaranes_del_papel ?? [];
    const arreglaA = entrada.arregla_a ?? null;
    if ((entrada.albaranes ?? []).length === 0 && delPapel.length === 0 && arreglaA === null) {
      return {
        facturaId: factura.id,
        estado: 'sin_conciliar',
        diferenciaCentimos: null,
        frase: null,
        precios: [],
      };
    }
    return ponerSusCompras(contexto, factura, {
      albaranes: entrada.albaranes ?? [],
      correcciones: entrada.correcciones ?? [],
      delPapel: comoSeGuardan(delPapel),
      arreglaA,
    });
  },
});

function comoSeGuardan(lista: readonly z.infer<typeof albaranDelPapel>[]): AlbaranDelPapel[] {
  return lista.map((a) => ({ ...a }));
}

// ── Cambiar sus datos o qué compras cubre ────────────────────────────────────

export const entradaConciliarFactura = z
  .object({
    factura_id: z.string().uuid(),
    albaranes: z.array(z.string().uuid()).max(200),
    correcciones: z.array(correccion).max(500).optional(),
    /** Lo que se ha visto: «reclamado a Juan el lunes». */
    notas: z.string().trim().max(1000).nullable().optional(),
    /** Si no se dice, se queda como estaba. */
    albaranes_del_papel: z.array(albaranDelPapel).max(150).optional(),
    arregla_a: z.string().uuid().nullable().optional(),
    /** Sus datos, si se corrigen con el lápiz. */
    datos: z
      .object({
        proveedor_id: z.string().uuid(),
        numero: z.string().trim().min(1).max(60),
        fecha,
        vence_el: fecha.nullable(),
        base_centimos: dinero,
        total_centimos: dinero.nullable(),
        cargos_centimos: cargos,
      })
      .strict()
      .optional(),
  })
  .strict();

export type EntradaConciliarFactura = z.infer<typeof entradaConciliarFactura>;

export const conciliarFactura = comando<EntradaConciliarFactura, SalidaDeConciliar>({
  nombre: 'conciliar_factura',
  entrada: entradaConciliarFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const guardada = await laFacturaDeAqui(contexto, entrada.factura_id);
    let factura = guardada;
    if (entrada.datos !== undefined) {
      if (!(await hayFacturaEntera(contexto))) throw todaviaNo();
      const d = entrada.datos;
      const proveedor = await suProveedor(contexto, d.proveedor_id);
      await mirarLosDatos(contexto, guardada.localId, {
        fecha: d.fecha,
        base: d.base_centimos,
        total: d.total_centimos,
      });
      await deUnaEnUna(contexto, proveedor.id);
      const ya = await laFacturaYaGuardada(
        contexto,
        proveedor.id,
        guardada.tipo,
        d.numero,
        d.fecha,
        guardada.id,
      );
      if (ya !== null) throw yaEsta(proveedor.nombre, ya, guardada.tipo);
      if (proveedor.id !== guardada.proveedorId) {
        // De otro proveedor: lo que cubría no era suyo. Se suelta antes de cambiarla.
        await ponerSusCompras(contexto, guardada, {
          albaranes: [],
          correcciones: [],
          delPapel: [],
          arreglaA: null,
        });
      }
      await contexto.sql`
        update estook.factura_de_compra
           set proveedor_id = ${proveedor.id}, numero = ${d.numero}, fecha = ${d.fecha}::date,
               vence_el = ${d.vence_el}::date, base_centimos = ${d.base_centimos},
               total_centimos = ${d.total_centimos}, cargos_centimos = ${d.cargos_centimos}
         where id = ${guardada.id}
      `;
      if (d.fecha !== guardada.fecha) await guardarloHastaSuFecha(contexto, guardada.id, d.fecha);
      factura = await laFacturaBloqueada(contexto, guardada.id);
      await contexto.sql`
        select estook.anotar(
          ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar', 'factura_de_compra',
          ${guardada.id}, ${guardada.localId}::uuid,
          ${JSON.stringify({ numero: guardada.numero, fecha: guardada.fecha, base_centimos: guardada.baseCentimos })}::text::jsonb,
          ${JSON.stringify({ numero: d.numero, fecha: d.fecha, base_centimos: d.base_centimos, proveedor: proveedor.nombre })}::text::jsonb,
          null
        )
      `;
    }
    return ponerSusCompras(contexto, factura, {
      albaranes: entrada.albaranes,
      correcciones: entrada.correcciones ?? [],
      delPapel:
        entrada.albaranes_del_papel === undefined
          ? factura.albaranesDelPapel.map((a) => ({
              ...a,
              no_ha_llegado: a.como === 'no_ha_llegado',
            }))
          : comoSeGuardan(entrada.albaranes_del_papel),
      arreglaA: entrada.arregla_a === undefined ? factura.arreglaA : entrada.arregla_a,
      notas: entrada.notas,
    });
  },
});

/** La factura, con su candado, y solo si es del local en el que se está. */
async function laFacturaDeAqui(contexto: Contexto, facturaId: string) {
  const factura = await laFacturaBloqueada(contexto, facturaId);
  if (factura.localId !== elLocalDeLaSesion(contexto)) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Esa factura no es de este local.' });
  }
  return factura;
}

// ── Reclamarla, darla por resuelta y quitarla ────────────────────────────────

const soloLaFactura = z.object({ factura_id: z.string().uuid() }).strict();

export const reclamarFactura = comando<{ factura_id: string }, { facturaId: string }>({
  nombre: 'reclamar_factura',
  entrada: soloLaFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    if (!(await hayFacturaEntera(contexto))) throw todaviaNo();
    const factura = await laFacturaDeAqui(contexto, entrada.factura_id);
    await contexto.sql`
      update estook.factura_de_compra
         set reclamada_en = now(), reclamada_por = ${contexto.personaId}
       where id = ${factura.id}
    `;
    await anotarla(contexto, factura, { reclamada: true });
    return { facturaId: factura.id };
  },
});

export const entradaResolverFactura = z
  .object({
    factura_id: z.string().uuid(),
    /** «No» si se marcó sin querer. */
    resuelta: z.boolean(),
  })
  .strict();

export type EntradaResolverFactura = z.infer<typeof entradaResolverFactura>;

export const resolverFactura = comando<EntradaResolverFactura, { facturaId: string }>({
  nombre: 'resolver_factura',
  entrada: entradaResolverFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    if (!(await hayFacturaEntera(contexto))) throw todaviaNo();
    const factura = await laFacturaDeAqui(contexto, entrada.factura_id);
    if (
      entrada.resuelta &&
      Math.abs(factura.diferenciaCentimos ?? 0) <= REDONDEO_DE_LA_FACTURA &&
      factura.estado === 'conciliada'
    ) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Esa factura ya cuadra.' });
    }
    await contexto.sql`
      update estook.factura_de_compra
         set resuelta_en = case when ${entrada.resuelta} then now() end,
             resuelta_por = case when ${entrada.resuelta} then ${contexto.personaId}::uuid end,
             resuelta_como = case when ${entrada.resuelta} then 'a_mano' end
       where id = ${factura.id}
    `;
    await anotarla(contexto, factura, { resuelta: entrada.resuelta });
    return { facturaId: factura.id };
  },
});

export const quitarFactura = comando<{ factura_id: string }, { facturaId: string }>({
  nombre: 'quitar_factura',
  entrada: soloLaFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    if (!(await hayFacturaEntera(contexto))) throw todaviaNo();
    const factura = await laFacturaDeAqui(contexto, entrada.factura_id);
    // Sus compras vuelven a estar sin factura, y lo que corrigió se deshace.
    await ponerSusCompras(contexto, factura, {
      albaranes: [],
      correcciones: [],
      delPapel: [],
      arreglaA: null,
    });
    await contexto.sql`
      update estook.factura_de_compra
         set quitada_en = now(), quitada_por = ${contexto.personaId}
       where id = ${factura.id}
    `;
    await volverAMirarSuAbono(contexto, factura.id);
    await soltarElPapel(contexto, factura.id);
    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'borrar', 'factura_de_compra', ${factura.id},
        ${factura.localId}::uuid,
        ${JSON.stringify({ tipo: factura.tipo, numero: factura.numero, base_centimos: factura.baseCentimos })}::text::jsonb,
        null, null
      )
    `;
    return { facturaId: factura.id };
  },
});

async function anotarla(
  contexto: Contexto,
  factura: { readonly id: string; readonly localId: string; readonly numero: string },
  despues: Record<string, unknown>,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar', 'factura_de_compra', ${factura.id},
      ${factura.localId}::uuid, null,
      ${JSON.stringify({ numero: factura.numero, ...despues })}::text::jsonb, null
    )
  `;
}
