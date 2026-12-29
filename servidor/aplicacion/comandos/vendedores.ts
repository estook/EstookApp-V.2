import { z } from 'zod';
import {
  DIAS_GRATIS_COMO_MUCHO,
  ESCALONES_COMO_MUCHO,
  MESES_COMO_MUCHO,
  MES_DEL_PAGO_INICIAL_COMO_MUCHO,
  PAGO_INICIAL_COMO_MUCHO,
  TIPOS_DE_CODIGO,
  comoCodigoDeVendedor,
  comoComision,
  elCodigoQueSePropone,
  elMesEnLetra,
  elMesSiguiente,
  esPorcentajeDeOferta,
  laComisionEnCorto,
  laOfertaEnPalabras,
  loQueSeLePaga,
  masMeses,
  porQueNoValeLaComision,
  porQueNoValeLaOferta,
  TIPOS_DE_COMISION,
  type Comision,
  type Oferta,
  type Retencion,
} from '@estook/dominio';
import { anotarEnElAdmin } from '../admin.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  guardarSuOferta,
  laOfertaDeLaFila,
  ponerLaOfertaAlDia,
  sabeDeOfertas,
} from '../la-oferta.ts';
import { apuntarUnFallo } from '../../infraestructura/fallos.ts';
import { entradaDelContrato, guardarSuContrato } from './contratos-de-vendedores.ts';
import { conStripe, enNombreDelSistema, hoyEnMadrid, losPagos, sabeDeComisiones } from '../pago.ts';

/**
 * Lo que el admin hace con los vendedores (A3 · decisión 0076).
 *
 * El vendedor es **una ficha nuestra**: no entra en Estook. Todo deja rastro en la
 * auditoría del admin, y lo que cierra algo —dar de baja, cerrar un código, cambiar
 * con quién vino un cliente— pide motivo. **Lo comercial es nuestro**: nada de esto
 * va a la auditoría del cliente.
 */

const motivo = z.string().trim().min(3, 'Di por qué, en unas palabras.').max(500);
const telefono = z
  .string()
  .trim()
  .regex(/^[0-9+ ()-]{7,24}$/, 'Un teléfono son cifras, espacios, + y guiones.')
  .nullable();
const correo = z
  .string()
  .trim()
  .toLowerCase()
  .email('Ese correo no parece un correo.')
  .max(320)
  .nullable();

const datosDelVendedor = {
  nombre: z.string().trim().min(1, 'Ponle un nombre.').max(120),
  telefono,
  correo,
  notas: z.string().trim().max(2000).nullable(),
};

const cuantoMenos = z
  .number()
  .refine(esPorcentajeDeOferta, 'El tanto por ciento va de 0 a 100, de medio en medio punto.');

/** Por meses y por plan: lo que descuenta un código, o la parte que se lleva un vendedor. */
const escalones = z
  .array(
    z
      .object({
        meses: z.number().int().min(1).max(MESES_COMO_MUCHO).nullable(),
        menos: z
          .object({
            gestion: cuantoMenos,
            esencial: cuantoMenos,
            pro: cuantoMenos,
            pay: cuantoMenos,
          })
          .strict(),
      })
      .strict(),
  )
  .max(ESCALONES_COMO_MUCHO);

const importe = z.number().int().min(0).max(PAGO_INICIAL_COMO_MUCHO);
/** Cómo cobra un vendedor (0245). Que tenga sentido lo mira el dominio, con su frase. */
const comision = z
  .object({
    tipo: z.enum(TIPOS_DE_COMISION),
    escalones,
    inicial: z
      .object({
        mes: z.number().int().min(1).max(MES_DEL_PAGO_INICIAL_COMO_MUCHO),
        importes: z
          .object({ gestion: importe, esencial: importe, pro: importe, pay: importe })
          .strict(),
      })
      .strict()
      .nullable(),
  })
  .strict();

async function elVendedor(
  contexto: Contexto,
  vendedorId: string,
): Promise<{
  nombre: string;
  telefono: string | null;
  correo: string | null;
  notas: string | null;
  baja_en: string | null;
}> {
  const [fila] = await contexto.sql<
    {
      nombre: string;
      telefono: string | null;
      correo: string | null;
      notas: string | null;
      baja_en: string | null;
    }[]
  >`
    select nombre, telefono, correo, notas, baja_en::text as baja_en
      from plataforma.vendedor where id = ${vendedorId}
  `;
  if (fila === undefined)
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese vendedor no está.' });
  return fila;
}

// ── El vendedor ──────────────────────────────────────────────────────────────

/**
 * Un vendedor nuevo, y con él **su código sin descuento** (0245), si no se dice que no: así se sabe a quién
 * trae aunque no rebaje nada.
 */
export const adminCrearVendedor = comando<
  z.infer<z.ZodObject<typeof datosDelVendedor>> & {
    con_codigo?: boolean | undefined;
    comision?: z.infer<typeof comision> | undefined;
    contrato?: z.infer<typeof entradaDelContrato> | undefined;
  },
  { vendedorId: string; codigo: string | null }
>({
  nombre: 'admin_crear_vendedor',
  entrada: z
    .object({
      ...datosDelVendedor,
      con_codigo: z.boolean().optional(),
      comision: comision.optional(),
      contrato: entradaDelContrato.optional(),
    })
    .strict()
    .refine((e) => e.contrato === undefined || e.comision !== undefined, {
      path: ['contrato'],
      message: 'El contrato va con su comisión.',
    }),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    if (e.comision !== undefined) await queSePuedaPactar(contexto, e.comision);
    const [fila] = await contexto.sql<{ id: string }[]>`
      insert into plataforma.vendedor (nombre, telefono, correo, notas, creado_por)
      values (${e.nombre}, ${e.telefono}, ${e.correo}, ${e.notas}, ${contexto.personaId})
      returning id
    `;
    const vendedorId = fila?.id ?? '';
    await anotarEnElAdmin(contexto, {
      accion: 'crear',
      entidad: 'vendedor',
      entidadId: vendedorId,
      despues: {
        nombre: e.nombre,
        telefono: e.telefono,
        correo: e.correo,
        ...(e.comision === undefined ? {} : { comision: laComisionEnCorto(e.comision) }),
      },
    });
    if (e.comision !== undefined) {
      const comisionId = await ponerSuComision(contexto, vendedorId, e.comision);
      if (e.contrato !== undefined) {
        await guardarSuContrato(contexto, { vendedorId, comisionId, contrato: e.contrato });
      }
    }
    if (e.con_codigo !== true) return { vendedorId, codigo: null };
    const oferta: Oferta = { tipo: 'sin', escalones: [], dias: null };
    const { codigo } = await crearElCodigo(contexto, vendedorId, {
      codigo: await unCodigoLibre(contexto, e.nombre, oferta),
      campana: null,
      oferta,
      unaVez: false,
      valeHasta: null,
    });
    return { vendedorId, codigo };
  },
});

export const adminCambiarElVendedor = comando<
  z.infer<z.ZodObject<typeof datosDelVendedor>> & { vendedor_id: string },
  { guardado: true }
>({
  nombre: 'admin_cambiar_el_vendedor',
  entrada: z.object({ vendedor_id: z.string().uuid(), ...datosDelVendedor }).strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const antes = await elVendedor(contexto, e.vendedor_id);
    await contexto.sql`
      update plataforma.vendedor
         set nombre = ${e.nombre}, telefono = ${e.telefono}, correo = ${e.correo}, notas = ${e.notas}
       where id = ${e.vendedor_id}
    `;
    await anotarEnElAdmin(contexto, {
      accion: 'editar',
      entidad: 'vendedor',
      entidadId: e.vendedor_id,
      antes: { nombre: antes.nombre, telefono: antes.telefono, correo: antes.correo },
      despues: { nombre: e.nombre, telefono: e.telefono, correo: e.correo },
    });
    return { guardado: true };
  },
});

// ── Su comisión y sus pagos (0245, 0248) ────────────────────────────────────

/** Que la comisión valga y la base sepa guardarla. */
async function queSePuedaPactar(contexto: Contexto, c: Comision): Promise<void> {
  const no = porQueNoValeLaComision(c);
  if (no !== null) throw new FalloDeAplicacion('faltan_datos', { porque: no });
  await queSepaDeComisiones(contexto);
}

async function queSepaDeComisiones(contexto: Contexto): Promise<void> {
  if (await sabeDeComisiones(contexto)) return;
  throw new FalloDeAplicacion('faltan_datos', {
    porque: 'Falta poner al día la base: las comisiones todavía no se pueden guardar.',
  });
}

async function ponerSuComision(
  contexto: Contexto,
  vendedorId: string,
  c: Comision,
): Promise<string> {
  const [fila] = await contexto.sql<{ id: string }[]>`
    insert into plataforma.comision_de_vendedor (vendedor_id, tipo, escalones, inicial, puesta_por)
    values (${vendedorId}, ${c.tipo}, ${JSON.stringify(c.escalones)}::text::jsonb,
            ${c.inicial === null ? null : JSON.stringify(c.inicial)}::text::jsonb, ${contexto.personaId})
    returning id
  `;
  return fila?.id ?? '';
}

/** «Cambiar su comisión»: vale para los clientes que traiga desde hoy. Los de antes conservan la suya. */
export const adminCambiarLaComision = comando<
  {
    vendedor_id: string;
    comision: z.infer<typeof comision>;
    contrato?: z.infer<typeof entradaDelContrato> | undefined;
  },
  { guardada: true }
>({
  nombre: 'admin_cambiar_la_comision',
  entrada: z
    .object({
      vendedor_id: z.string().uuid(),
      comision,
      contrato: entradaDelContrato.optional(),
    })
    .strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    await queSePuedaPactar(contexto, e.comision);
    const vendedor = await elVendedor(contexto, e.vendedor_id);
    if (vendedor.baja_en !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Ese vendedor está de baja: su comisión ya no se cambia.',
      });
    }
    const [antes] = await contexto.sql<{ tipo: string; escalones: unknown; inicial: unknown }[]>`
      select tipo, escalones, inicial from plataforma.comision_de_vendedor
       where vendedor_id = ${e.vendedor_id} order by desde desc limit 1
    `;
    const laDeAntes = antes === undefined ? null : comoComision(antes);
    const comisionId = await ponerSuComision(contexto, e.vendedor_id, e.comision);
    await anotarEnElAdmin(contexto, {
      accion: 'cambiar_la_comision',
      entidad: 'vendedor',
      entidadId: e.vendedor_id,
      antes: { comision: laDeAntes === null ? null : laComisionEnCorto(laDeAntes) },
      despues: { comision: laComisionEnCorto(e.comision) },
    });
    if (e.contrato !== undefined) {
      await guardarSuContrato(contexto, {
        vendedorId: e.vendedor_id,
        comisionId,
        contrato: e.contrato,
      });
    }
    return { guardada: true };
  },
});

/**
 * Apuntar que se le ha pagado un mes ya cerrado. **Estook no mueve dinero**: el importe lo pone la cuenta
 * cerrada, y aquí se guarda qué día se pagó y con qué factura, que la hace el vendedor.
 */
export const adminApuntarElPagoAlVendedor = comando<
  { vendedor_id: string; mes: string; retencion: Retencion; factura: string; pagado_el: string },
  { total: number }
>({
  nombre: 'admin_apuntar_el_pago_al_vendedor',
  entrada: z
    .object({
      vendedor_id: z.string().uuid(),
      mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      retencion: z.union([z.literal(15), z.literal(7), z.literal(0)]),
      factura: z.string().trim().min(1, 'Escribe el número de su factura.').max(60),
      pagado_el: z.string().date('Escribe qué día se pagó.'),
    })
    .strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    await queSepaDeComisiones(contexto);
    await elVendedor(contexto, e.vendedor_id);
    const modo = contexto.pagos?.modo ?? 'prueba';
    const dia = `${e.mes}-01`;
    const [mes] = await contexto.sql<{ importe: number }[]>`
      select (select coalesce(sum(g.importe), 0)::integer from plataforma.comision_ganada g
               where g.modo = m.modo and g.mes = m.mes and g.vendedor_id = ${e.vendedor_id}::uuid) as importe
        from plataforma.mes_de_comisiones m
       where m.modo = ${modo} and m.mes = ${dia}::date
    `;
    if (mes === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `${conMayuscula(elMesEnLetra(e.mes))} todavía no está cerrado: se cierra el día 1.`,
      });
    }
    if (mes.importe <= 0) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Ese mes no hay nada que pagarle.' });
    }
    if (e.pagado_el > hoyEnMadrid(contexto.ahora) || e.pagado_el < `${elMesSiguiente(e.mes)}-01`) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['pagado_el'],
        porque: 'El día del pago va entre el cierre del mes y hoy.',
      });
    }
    const p = loQueSeLePaga(mes.importe, e.retencion);
    const nuevo = await contexto.sql<{ mes: string }[]>`
      insert into plataforma.pago_a_vendedor (
        vendedor_id, modo, mes, comision, iva, retencion_pct, retencion, total, factura, pagado_el, apuntado_por
      )
      values (${e.vendedor_id}, ${modo}, ${dia}::date, ${p.comision}, ${p.iva}, ${e.retencion},
              ${p.retencion}, ${p.total}, ${e.factura}, ${e.pagado_el}::date, ${contexto.personaId})
      on conflict (vendedor_id, modo, mes) do nothing
      returning mes::text
    `;
    if (nuevo.length === 0) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese mes ya estaba pagado.' });
    }
    await anotarEnElAdmin(contexto, {
      accion: 'apuntar_el_pago',
      entidad: 'vendedor',
      entidadId: e.vendedor_id,
      despues: { mes: e.mes, total: p.total, factura: e.factura, pagadoEl: e.pagado_el },
    });
    return { total: p.total };
  },
});

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Dar de baja: **se cierran todos sus códigos**, y sus clientes siguen siendo suyos,
 * que es la historia. La baja no se deshace (para volver, otra ficha).
 *
 * **Se dice por qué se va** (0245): si ha fallado a su contrato, deja de ganar ese día; si no, sigue ganando
 * los meses que se escriban, por los locales que paguen. Lo que ya había ganado se le paga en los dos casos.
 */
export const adminDarDeBajaAlVendedor = comando<
  {
    vendedor_id: string;
    motivo?: string | undefined;
    porque?: 'fallo' | 'se_va' | undefined;
    meses?: number | undefined;
  },
  { codigosCerrados: number }
>({
  nombre: 'admin_dar_de_baja_al_vendedor',
  entrada: z
    .object({
      vendedor_id: z.string().uuid(),
      motivo: motivo.optional(),
      porque: z.enum(['fallo', 'se_va']).optional(),
      meses: z.number().int().min(0).max(MESES_COMO_MUCHO).optional(),
    })
    .strict()
    .refine((e) => e.porque === 'se_va' || e.motivo !== undefined, {
      path: ['motivo'],
      message: 'Escribe qué ha pasado.',
    })
    .refine((e) => (e.porque === 'se_va') === (e.meses !== undefined), {
      path: ['meses'],
      message: 'Escribe cuántos meses sigue ganando.',
    }),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    if (e.porque !== undefined) await queSepaDeComisiones(contexto);
    const antes = await elVendedor(contexto, e.vendedor_id);
    if (antes.baja_en !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ya estaba de baja.' });
    }
    const cerrados = await contexto.sql<{ id: string }[]>`
      update plataforma.codigo_de_vendedor set cerrado_en = now()
       where vendedor_id = ${e.vendedor_id} and cerrado_en is null
      returning id
    `;
    if (e.porque === undefined) {
      await contexto.sql`update plataforma.vendedor set baja_en = now() where id = ${e.vendedor_id}`;
    } else {
      const meses = e.meses ?? 0;
      const hoy = contexto.ahora.toISOString();
      await contexto.sql`
        update plataforma.vendedor
           set baja_en = ${hoy}::timestamptz, baja_porque = ${e.porque}, baja_meses = ${meses}::integer,
               gana_hasta = ${hoy}::timestamptz + make_interval(months => ${meses}::integer)
         where id = ${e.vendedor_id}
      `;
    }
    await anotarEnElAdmin(contexto, {
      accion: 'dar_de_baja',
      entidad: 'vendedor',
      entidadId: e.vendedor_id,
      despues: {
        codigosCerrados: cerrados.length,
        ...(e.porque === undefined ? {} : { porque: e.porque, meses: e.meses ?? 0 }),
      },
      motivo: e.motivo ?? null,
    });
    return { codigosCerrados: cerrados.length };
  },
});

// ── Los códigos ──────────────────────────────────────────────────────────────

interface CodigoNuevo {
  readonly codigo: string;
  readonly campana: string | null;
  readonly oferta: Oferta;
  readonly unaVez: boolean;
  /** El último día que se puede usar, `AAAA-MM-DD`. */
  readonly valeHasta: string | null;
}

/** El nombre que se le propone, que no exista ni haya existido (0041). */
async function unCodigoLibre(contexto: Contexto, nombre: string, oferta: Oferta): Promise<string> {
  const filas = await contexto.sql<{ codigo: string }[]>`
    select codigo from plataforma.codigo_de_vendedor
  `;
  const hay = new Set(filas.map((f) => f.codigo));
  return elCodigoQueSePropone(nombre, oferta, (c) => hay.has(c));
}

async function crearElCodigo(
  contexto: Contexto,
  vendedorId: string,
  c: CodigoNuevo,
): Promise<{ codigoId: string; codigo: string }> {
  const { tipo, escalones, dias } = c.oferta;
  const [primero] = escalones;
  // El de antes, «el primer mes», lo sigue diciendo su casilla: así lo entiende una app de antes.
  const delPrimerMes =
    tipo === 'fijo' &&
    primero?.meses === 1 &&
    Number.isInteger(primero.menos.pro) &&
    Object.values(primero.menos).every((n) => n === primero.menos.pro)
      ? primero.menos.pro
      : 0;
  let codigoId: string;
  try {
    const [fila] = await contexto.sql<{ id: string }[]>`
      insert into plataforma.codigo_de_vendedor (
        vendedor_id, codigo, campana, descuento, tipo, escalones, dias, una_vez, vale_hasta, creado_por
      )
      values (${vendedorId}, ${c.codigo}, ${c.campana}, ${delPrimerMes}, ${tipo},
              ${JSON.stringify(escalones)}::text::jsonb, ${dias}, ${c.unaVez}, ${c.valeHasta}::date,
              ${contexto.personaId})
      returning id
    `;
    codigoId = fila?.id ?? '';
  } catch (fallo) {
    // Un código no se reutiliza jamás (0041): ni cerrado, ni de otro vendedor.
    if (
      typeof fallo === 'object' &&
      fallo !== null &&
      (fallo as { code?: string }).code === '23505'
    ) {
      throw new FalloDeAplicacion('ya_hecho', {
        campos: ['codigo'],
        porque: `${c.codigo} ya existe, o existió: un código no se repite nunca. Elige otro.`,
      });
    }
    throw fallo;
  }
  await anotarEnElAdmin(contexto, {
    accion: 'crear_codigo',
    entidad: 'vendedor',
    entidadId: vendedorId,
    despues: { codigo: c.codigo, campana: c.campana, oferta: laOfertaEnPalabras(c.oferta) },
  });
  return { codigoId, codigo: c.codigo };
}

export const entradaCrearUnCodigo = z
  .object({
    vendedor_id: z.string().uuid(),
    codigo: z.string().trim().min(1).max(40),
    campana: z.string().trim().max(80).nullable().optional(),
    tipo: z.enum(TIPOS_DE_CODIGO),
    /** Lo que descuenta, por escalones. Vacío en «Sin descuento» y en «Días gratis». */
    escalones,
    dias: z.number().int().min(1).max(DIAS_GRATIS_COMO_MUCHO).nullable(),
    una_vez: z.boolean(),
    /** Durante cuántos meses se puede usar, desde hoy. Nulo: sin límite. */
    se_usa_meses: z.number().int().min(1).max(MESES_COMO_MUCHO).nullable(),
  })
  .strict();

/** Un código, con su oferta. **Lo prometido no cambia**: para dar otra cosa se cierra y se hace otro. */
export const adminCrearUnCodigo = comando<
  z.infer<typeof entradaCrearUnCodigo>,
  { codigoId: string; codigo: string }
>({
  nombre: 'admin_crear_un_codigo',
  entrada: entradaCrearUnCodigo,
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const codigo = comoCodigoDeVendedor(e.codigo);
    if (codigo === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['codigo'],
        porque: 'De 3 a 20 letras, números o guiones, sin tildes ni eñes.',
      });
    }
    const oferta: Oferta = { tipo: e.tipo, escalones: e.escalones, dias: e.dias };
    const no = porQueNoValeLaOferta(oferta);
    if (no !== null) throw new FalloDeAplicacion('faltan_datos', { porque: no });
    const vendedor = await elVendedor(contexto, e.vendedor_id);
    if (vendedor.baja_en !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Ese vendedor está de baja: no se le hacen códigos nuevos.',
      });
    }
    return crearElCodigo(contexto, e.vendedor_id, {
      codigo,
      campana: e.campana === undefined || e.campana === '' ? null : e.campana,
      oferta,
      unaVez: e.una_vez,
      valeHasta:
        e.se_usa_meses === null ? null : masMeses(hoyEnMadrid(contexto.ahora), e.se_usa_meses),
    });
  },
});

/** Cerrar un código: ya no vale para nadie nuevo. Quien llegó con él conserva lo suyo. */
export const adminCerrarUnCodigo = comando<
  { codigo_id: string; motivo: string },
  { cerrado: true }
>({
  nombre: 'admin_cerrar_un_codigo',
  entrada: z.object({ codigo_id: z.string().uuid(), motivo }).strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const filas = await contexto.sql<{ vendedor_id: string; codigo: string }[]>`
        update plataforma.codigo_de_vendedor set cerrado_en = now()
         where id = ${e.codigo_id} and cerrado_en is null
        returning vendedor_id, codigo
      `;
    const cerrado = filas[0];
    if (cerrado === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese código no está, o ya estaba cerrado.',
      });
    }
    await anotarEnElAdmin(contexto, {
      accion: 'cerrar_codigo',
      entidad: 'vendedor',
      entidadId: cerrado.vendedor_id,
      despues: { codigo: cerrado.codigo },
      motivo: e.motivo,
    });
    return { cerrado: true };
  },
});

// ── Con quién vino un cliente ────────────────────────────────────────────────

/**
 * Poner o cambiar el vendedor de un cliente, **con motivo**: el código del registro
 * manda, y solo un admin lo corrige (0041, 0076). Vale un código cerrado —se corrige
 * algo del pasado—, pero no uno que no existe. Sin código, se le quita.
 *
 * **Su descuento es el del código que haya en su primer cobro** (0245): en los días gratis cambia con él, y
 * después ya no, que es lo que se le prometió.
 */
export const adminPonerElVendedor = comando<
  { organizacion_id: string; codigo: string | null; motivo: string },
  { codigo: string | null }
>({
  nombre: 'admin_poner_el_vendedor',
  entrada: z
    .object({
      organizacion_id: z.string().uuid(),
      codigo: z.string().trim().max(40).nullable(),
      motivo,
    })
    .strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const [organizacion] = await contexto.sql<{ es: boolean }[]>`
      select exists (select 1 from estook.los_clientes() c where c.organizacion_id = ${e.organizacion_id}) as es
    `;
    if (organizacion?.es !== true) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese cliente no está.' });
    }

    let codigoId: string | null = null;
    let codigo: string | null = null;
    let oferta: Oferta = { tipo: 'sin', escalones: [], dias: null };
    if (e.codigo !== null && e.codigo !== '') {
      codigo = comoCodigoDeVendedor(e.codigo);
      const filas =
        codigo === null
          ? []
          : await contexto.sql<{ id: string; entero: Record<string, unknown> }[]>`
              select c.id, to_jsonb(c) as entero from plataforma.codigo_de_vendedor c
               where c.codigo = ${codigo}
            `;
      if (filas[0] === undefined) {
        throw new FalloDeAplicacion('no_existe', {
          campos: ['codigo'],
          porque: 'Ese código no existe.',
        });
      }
      codigoId = filas[0].id;
      oferta = laOfertaDeLaFila(filas[0].entero);
    }

    const antes = await contexto.sql<{ codigo: string | null }[]>`
      select c.codigo from plataforma.llegada l
        left join plataforma.codigo_de_vendedor c on c.id = l.codigo_id
       where l.organizacion_id = ${e.organizacion_id}
    `;
    // Si llegó antes de A3 no tiene fila: se le hace una, sin saber por dónde vino.
    await contexto.sql`
      insert into plataforma.llegada (organizacion_id, codigo_id, origen, llego_en, puesto_por, puesto_en)
      values (${e.organizacion_id}, ${codigoId}, 'sin_saber', now(), ${contexto.personaId}, now())
      on conflict (organizacion_id) do update
         set codigo_id = excluded.codigo_id, puesto_por = excluded.puesto_por,
             puesto_en = excluded.puesto_en
    `;
    await suDescuentoEnLosDiasGratis(contexto, e.organizacion_id, codigoId, oferta);
    await anotarEnElAdmin(contexto, {
      accion: 'poner_el_vendedor',
      entidad: 'cliente',
      entidadId: e.organizacion_id,
      antes: { codigo: antes[0]?.codigo ?? null },
      despues: { codigo },
      motivo: e.motivo,
    });
    return { codigo };
  },
});

/**
 * A quien está en sus días gratis se le cambia el descuento con el código, salvo que eligiera el de todos. A
 * quien no ha ido a pagar no hace falta: se lee al pagar. Y a quien ya ha pagado no se le toca.
 */
async function suDescuentoEnLosDiasGratis(
  contexto: Contexto,
  organizacionId: string,
  codigoId: string | null,
  oferta: Oferta,
): Promise<void> {
  if (!(await sabeDeOfertas(contexto))) return;
  const [cuenta] = await contexto.sql<{ suscripcion: string; codigo: boolean | null }[]>`
    select c.stripe_suscripcion as suscripcion,
           (select o.de = 'codigo' from plataforma.oferta_del_cliente o
             where o.organizacion_id = c.organizacion_id) as codigo
      from estook.los_clientes() c
     where c.organizacion_id = ${organizacionId}::uuid and c.estado = 'prueba'
       and c.stripe_suscripcion is not null and c.stripe_modo = ${contexto.pagos?.modo ?? ''}
  `;
  if (cuenta === undefined || cuenta.codigo === false) return;
  await guardarSuOferta(
    contexto,
    organizacionId,
    codigoId === null ? null : { ...oferta, codigo: '', codigoId },
    cuenta.suscripcion,
  );
  // Si Stripe no contesta, el vendedor queda puesto igual, y el reloj pone el descuento al día siguiente.
  try {
    const pagos = losPagos(contexto);
    const suya = await conStripe(contexto, () => pagos.leerSuscripcion(cuenta.suscripcion));
    await enNombreDelSistema(contexto, () => ponerLaOfertaAlDia(contexto, organizacionId, suya));
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'el descuento del vendedor nuevo no se ha puesto en Stripe: lo hará el reloj',
      correlacionId: contexto.correlacionId,
      extra: { organizacion: organizacionId },
    });
  }
}
