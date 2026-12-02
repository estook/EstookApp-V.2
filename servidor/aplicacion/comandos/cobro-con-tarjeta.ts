import { z } from 'zod';
import {
  TapayaNoLoAcepta,
  type DatosDelAlta,
  type DireccionDelAlta,
  type EntornoDeTapaya,
  type PersonaDelAlta,
  type EstadoDelCobroConTarjeta,
  type TipoDeLocal,
} from '../../infraestructura/tapaya.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { laTapaya, loQueNoHizoTapaya, ponerAlDia } from '../cobro-con-tarjeta.ts';

/**
 * **El alta del cobro con tarjeta** (Estook Pay · 2 · 1, decisión 0161; maqueta aprobada el
 * 2-dic): Ajustes › Cobro con tarjeta.
 *
 *   mi_cobro_con_tarjeta            cómo va: abierto o no, el estado, el motivo y lo que falta
 *   empezar_el_cobro_con_tarjeta    los cuatro pasos del formulario, mandados de una vez
 *   mirar_el_cobro_con_tarjeta      pregunta a Tapaya cómo va, por si no ha llegado su aviso
 *
 * Lo lleva **quien lleva el plan y la facturación de la cuenta** (`dato.facturacion`, la
 * dirección), como la suscripción. Los datos del DNI, el IBAN y los papeles van a Tapaya y no
 * se guardan en Estook (0161, 5): aquí solo queda en qué punto está.
 *
 * **Quién puede empezarlo**: con el Tapaya de pruebas, cualquier local, para probarlo (IKATZ);
 * con el real, solo con el plan Pay, que es el que lo incluye.
 */

const EXIGE = 'dato.facturacion' as const;

export type EstadoEnAjustes = EstadoDelCobroConTarjeta;

export interface MiCobroConTarjeta {
  /** Si Estook tiene el cobro con tarjeta conectado (la clave de Tapaya puesta). */
  readonly abierto: boolean;
  readonly entorno: EntornoDeTapaya | null;
  /** Si este local puede empezarlo (con el Tapaya real, solo con el plan Pay). */
  readonly sePuedeEmpezar: boolean;
  readonly estado: EstadoEnAjustes;
  readonly motivo: string | null;
  readonly loQueFalta: readonly unknown[];
  readonly empezadoEn: string | null;
  readonly activadoEn: string | null;
  /** Lo que el formulario pone de antemano. */
  readonly delLocal: { readonly nombre: string; readonly tipo: TipoDeLocal };
}

interface FilaDelLocal {
  nombre: string;
  tipo: string | null;
  organizacion_id: string;
  plan: string | null;
}

async function elLocal(contexto: Contexto, localId: string): Promise<FilaDelLocal> {
  const [local] = await contexto.sql<FilaDelLocal[]>`
    select l.nombre, l.tipo::text as tipo, l.organizacion_id::text as organizacion_id,
           (select s.plan from estook.suscripcion s where s.organizacion_id = l.organizacion_id
             order by s.creado_en desc limit 1) as plan
      from estook.local l where l.id = ${localId}::uuid
  `;
  if (local === undefined) throw new FalloDeAplicacion('no_existe');
  return local;
}

/** El tipo de local de Estook, en el que decide el código de actividad del banco. */
export function tipoParaElBanco(tipo: string | null): TipoDeLocal {
  if (tipo === 'bar_de_tapas') return 'bar';
  if (tipo === 'cafeteria') return 'cafeteria';
  return 'restaurante';
}

function sePuedeEmpezar(entorno: EntornoDeTapaya, plan: string | null): boolean {
  return entorno === 'pruebas' || plan === 'pay';
}

interface FilaDelCobro {
  estado: EstadoEnAjustes;
  entorno: EntornoDeTapaya;
  tapaya_comercio: string | null;
  motivo: string | null;
  lo_que_falta: unknown;
  empezado_en: Date;
  activado_en: Date | null;
}

async function elCobro(contexto: Contexto, localId: string): Promise<FilaDelCobro | null> {
  const [fila] = await contexto.sql<FilaDelCobro[]>`
    select estado, entorno, tapaya_comercio, motivo, lo_que_falta, empezado_en, activado_en
      from estook.cobro_con_tarjeta where local_id = ${localId}::uuid
  `;
  return fila ?? null;
}

// ── Cómo va ───────────────────────────────────────────────────────────────────────

export const miCobroConTarjeta = consulta<Record<string, never>, MiCobroConTarjeta>({
  nombre: 'mi_cobro_con_tarjeta',
  entrada: z.object({}).strict(),
  exige: EXIGE,

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const tapaya = contexto.cobroConTarjeta ?? null;
    const local = await elLocal(contexto, localId);
    const fila = await elCobro(contexto, localId);
    // Un alta hecha en el Tapaya de pruebas no vale en el real: ahí está sin empezar.
    const vale = fila !== null && (tapaya === null || fila.entorno === tapaya.entorno);
    return {
      abierto: tapaya !== null,
      entorno: tapaya?.entorno ?? null,
      sePuedeEmpezar: tapaya !== null && sePuedeEmpezar(tapaya.entorno, local.plan),
      estado: vale ? fila.estado : 'sin_empezar',
      motivo: vale ? fila.motivo : null,
      loQueFalta: vale && Array.isArray(fila.lo_que_falta) ? fila.lo_que_falta : [],
      empezadoEn: vale ? fila.empezado_en.toISOString() : null,
      activadoEn: vale && fila.activado_en !== null ? fila.activado_en.toISOString() : null,
      delLocal: { nombre: local.nombre, tipo: tipoParaElBanco(local.tipo) },
    };
  },
});

// ── Empezarlo: los cuatro pasos, de una vez ───────────────────────────────────────

const texto = (max: number) => z.string().trim().min(1).max(max);

const direccion = z
  .object({
    linea1: texto(200),
    linea2: z.string().trim().max(200).optional(),
    ciudad: texto(100),
    codigo_postal: z
      .string()
      .trim()
      .regex(/^\d{5}$/),
    provincia: z.string().trim().max(100).optional(),
  })
  .strict();

const persona = z
  .object({
    correo: z.string().trim().email().max(200),
    nombre: z.string().trim().max(100).optional(),
    apellidos: z.string().trim().max(150).optional(),
    telefono: z.string().trim().max(30).optional(),
    nacimiento: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    nacionalidad: z
      .string()
      .regex(/^[A-Za-z]{2}$/)
      .optional(),
    documento: z
      .object({
        tipo: z.enum(['dni', 'nie', 'pasaporte']),
        numero: texto(30),
        caduca: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .strict()
      .optional(),
    domicilio: direccion.optional(),
    socio: z.boolean(),
    administrador: z.boolean(),
    firma: z.boolean(),
    contacto: z.boolean(),
    porcentaje: z.number().min(0).max(100).optional(),
  })
  .strict();

export const entradaDelAlta = z
  .object({
    forma: z.enum(['autonomo', 'sociedad']),
    nombre_fiscal: texto(200),
    nif: z
      .string()
      .trim()
      .regex(/^(ES)?[\s.-]*[A-Za-z0-9][A-Za-z0-9\s.-]{7,12}$/i),
    correo: z.string().trim().email().max(200),
    telefono: z
      .string()
      .trim()
      .regex(/^\+?[\d\s]{9,20}$/),
    direccion,
    personas: z.array(persona).min(1).max(10),
    cuenta: z
      .object({
        iban: z
          .string()
          .trim()
          .regex(/^ES\d{2}[\d\s]{20,30}$/i),
        titular: texto(200),
      })
      .strict(),
    // En céntimos: lo que se cobra de media por ticket y al mes (de sus ventas, o estimado).
    ticket_medio: z.number().int().min(1).max(10_000_000),
    al_mes: z.number().int().min(1).max(10_000_000_000),
    aparatos: z.number().int().min(1).max(50),
    // La casilla de las condiciones y la privacidad de nuestro proveedor de pagos (0161, 5).
    acepta_las_condiciones: z.literal(true),
  })
  .strict();

/** Lo que el formulario debe traer en cada forma, dicho campo a campo. */
export function loQueFaltaEnElAlta(entrada: z.infer<typeof entradaDelAlta>): readonly string[] {
  const faltan: string[] = [];
  if (entrada.forma === 'autonomo') {
    const el = entrada.personas[0];
    if (entrada.personas.length !== 1 || el === undefined) return ['personas'];
    const suyos = [
      ['nombre', el.nombre],
      ['apellidos', el.apellidos],
      ['nacimiento', el.nacimiento],
      ['nacionalidad', el.nacionalidad],
      ['documento', el.documento],
      ['domicilio', el.domicilio],
    ] as const;
    for (const [campo, valor] of suyos) if (valor === undefined) faltan.push(`personas.0.${campo}`);
  } else {
    // De una sociedad: alguien que la administre y alguien que firme (Tapaya escribe a cada uno).
    if (!entrada.personas.some((p) => p.administrador)) faltan.push('personas.administrador');
    if (!entrada.personas.some((p) => p.firma)) faltan.push('personas.firma');
  }
  return faltan;
}

/** La dirección del formulario, en la del alta (sin campos vacíos). */
function aDireccion(d: z.infer<typeof direccion>): DireccionDelAlta {
  return {
    linea1: d.linea1,
    ciudad: d.ciudad,
    codigoPostal: d.codigo_postal,
    ...(d.linea2 === undefined || d.linea2 === '' ? {} : { linea2: d.linea2 }),
    ...(d.provincia === undefined || d.provincia === '' ? {} : { provincia: d.provincia }),
  };
}

/** Una persona del formulario, en la del alta: lo que no se ha escrito no se manda. */
function aPersona(p: z.infer<typeof persona>): PersonaDelAlta {
  return {
    correo: p.correo,
    socio: p.socio,
    administrador: p.administrador,
    firma: p.firma,
    contacto: p.contacto,
    ...(p.nombre === undefined ? {} : { nombre: p.nombre }),
    ...(p.apellidos === undefined ? {} : { apellidos: p.apellidos }),
    ...(p.telefono === undefined ? {} : { telefono: p.telefono }),
    ...(p.nacimiento === undefined ? {} : { nacimiento: p.nacimiento }),
    ...(p.nacionalidad === undefined ? {} : { nacionalidad: p.nacionalidad.toUpperCase() }),
    ...(p.documento === undefined ? {} : { documento: p.documento }),
    ...(p.domicilio === undefined ? {} : { domicilio: aDireccion(p.domicilio) }),
    ...(p.porcentaje === undefined ? {} : { porcentaje: p.porcentaje }),
  };
}

export const empezarElCobroConTarjeta = comando<
  z.infer<typeof entradaDelAlta>,
  { readonly estado: EstadoEnAjustes }
>({
  nombre: 'empezar_el_cobro_con_tarjeta',
  entrada: entradaDelAlta,
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const tapaya = laTapaya(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const local = await elLocal(contexto, localId);
    if (!sePuedeEmpezar(tapaya.entorno, local.plan)) {
      throw new FalloDeAplicacion('plan_proximamente', {
        porque: 'El cobro con tarjeta viene con el plan Pay.',
      });
    }
    const faltan = loQueFaltaEnElAlta(entrada);
    if (faltan.length > 0) throw new FalloDeAplicacion('faltan_datos', { campos: faltan });
    const antes = await elCobro(contexto, localId);
    if (antes !== null && antes.entorno === tapaya.entorno) throw new FalloDeAplicacion('ya_hecho');

    const datos: DatosDelAlta = {
      localId,
      nombreDelLocal: local.nombre,
      tipoDeLocal: tipoParaElBanco(local.tipo),
      forma: entrada.forma,
      nombreFiscal: entrada.nombre_fiscal,
      nif: entrada.nif,
      correo: entrada.correo,
      telefono: entrada.telefono.replace(/\s+/g, ''),
      direccion: aDireccion(entrada.direccion),
      personas: entrada.personas.map(aPersona),
      cuenta: entrada.cuenta,
      ticketMedio: entrada.ticket_medio,
      alMes: entrada.al_mes,
      aparatos: entrada.aparatos,
    };

    let comercio: string;
    try {
      ({ comercio } = await tapaya.darDeAlta(datos, contexto.desde));
    } catch (fallo) {
      // Un 422 no ha creado nada en Tapaya: se dice qué campo mirar, y se puede corregir.
      if (fallo instanceof TapayaNoLoAcepta) {
        throw new FalloDeAplicacion('tarjeta_no_acepta', {
          campos: fallo.errores.map((e) => ({ campo: e.campo, mensaje: e.mensaje })),
        });
      }
      return loQueNoHizoTapaya(contexto, fallo, 'alta del cobro con tarjeta');
    }

    // Una fila por local: si había una del Tapaya de pruebas, la sustituye la del real.
    await contexto.sql`
      insert into estook.cobro_con_tarjeta (
        local_id, organizacion_id, estado, tapaya_comercio, entorno, empezado_por
      )
      values (
        ${localId}::uuid, ${local.organizacion_id}::uuid, 'revisando', ${comercio},
        ${tapaya.entorno}, ${contexto.personaId}::uuid
      )
      on conflict (local_id) do update
         set estado = 'revisando', tapaya_comercio = excluded.tapaya_comercio,
             entorno = excluded.entorno, motivo = null, lo_que_falta = '[]'::jsonb,
             empezado_en = now(), empezado_por = excluded.empezado_por,
             activado_en = null, rechazado_en = null
    `;
    return { estado: 'revisando' };
  },
});

// ── Mirar cómo va ─────────────────────────────────────────────────────────────────

/**
 * Pregunta a Tapaya cómo va, por si su aviso no ha llegado («Si no llega aviso, pregunta»,
 * 0161, 3.3). Lo guarda el sistema, igual que si hubiera llegado el aviso.
 */
export const mirarElCobroConTarjeta = comando<
  Record<string, never>,
  { readonly estado: EstadoEnAjustes }
>({
  nombre: 'mirar_el_cobro_con_tarjeta',
  entrada: z.object({}).strict(),
  exige: EXIGE,

  async ejecutar(contexto) {
    const tapaya = laTapaya(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const fila = await elCobro(contexto, localId);
    if (fila === null || fila.entorno !== tapaya.entorno || fila.tapaya_comercio === null) {
      return { estado: 'sin_empezar' };
    }
    const comercio = fila.tapaya_comercio;
    try {
      const alta = await tapaya.elAlta(comercio);
      await ponerAlDia(contexto, comercio, alta);
      return { estado: alta.estado };
    } catch (fallo) {
      return loQueNoHizoTapaya(contexto, fallo, 'mirar cómo va el alta');
    }
  },
});
