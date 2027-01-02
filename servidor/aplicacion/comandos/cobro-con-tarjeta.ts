import { z } from 'zod';
import {
  centimos,
  comoEsElNif,
  entreFactor,
  porCantidad,
  provinciaDelCodigoPostal,
  type PersonaDelNif,
} from '@estook/dominio';
import { NIF_DE_LA_EMPRESA_DE_PRUEBAS } from '../../facturacion/verifacti.ts';
import {
  CODIGOS_DE_LA_PERSONA,
  TIPO_DEL_PAPEL,
  TOPE_DEL_PAPEL,
  esDeUnaPersona,
  type DatosDelAlta,
  type DireccionDelAlta,
  type EnQueVaInternet,
  type EntornoDeTapaya,
  type FicheroDelPapel,
  type LoQueFaltaDelAlta,
  type PapelDelAlta,
  type PersonaDelAlta,
  type EstadoDelCobroConTarjeta,
  type Tapaya,
  type TipoDeLocal,
} from '../../infraestructura/tapaya.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { decodificar, esDeVerdadDeEseTipo } from '../ficheros.ts';
import { enNombreDelSistema } from '../pago.ts';
import { losDatosFiscales, type DatosFiscales } from '../datos-fiscales.ts';
import { laEmpresaQueVende } from '../quien-vende.ts';
import { apuntarUnFallo } from '../../infraestructura/fallos.ts';
import {
  laTapaya,
  loQueNoHizoTapaya,
  ponerAlDia,
  ponerElNombreAlPagar,
} from '../cobro-con-tarjeta.ts';

/**
 * **El alta del cobro con tarjeta** (Estook Pay · 2 · 1, decisión 0161; maqueta aprobada el
 * 2-dic): Ajustes › Cobro con tarjeta.
 *
 *   mi_cobro_con_tarjeta                 cómo va: abierto o no, el estado, el motivo y lo que falta
 *   empezar_el_cobro_con_tarjeta         los cuatro pasos del formulario, mandados de una vez
 *   subir_un_papel_del_cobro_con_tarjeta un papel (el DNI, el domicilio, la cuenta…), uno a uno
 *   contestar_el_cobro_con_tarjeta       lo que pide Tapaya con un texto («Necesitamos una cosa más»)
 *   abrir_los_datos_de_una_persona       el enlace donde una persona pone sus datos y sus papeles
 *   mandar_otra_vez_el_correo_de_una_persona  el correo con ese enlace, otra vez
 *   mirar_el_cobro_con_tarjeta           pregunta a Tapaya cómo va, por si no ha llegado su aviso
 *
 * Lo lleva **quien lleva el plan y la facturación de la cuenta** (`dato.facturacion`, la
 * dirección), como la suscripción. Los datos del DNI, el IBAN y los papeles van a Tapaya y no
 * se guardan en Estook (0161, 5): aquí solo queda en qué punto está.
 *
 * **Quién puede empezarlo**: con el Tapaya de pruebas, solo las cuentas que lo prueban
 * (`TAPAYA_PRUEBAN_EN`, como `ikatz`); con el real, solo con el plan Pay, que es el que lo
 * incluye. **A nadie más se le enseña** (Richi, 3-dic: nadie cobra con tarjeta hasta acabar
 * Pay · 2 y el piloto de Giulietta).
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
  /** Con el estado en «activado», lo que piden solo para cobrar por internet. */
  readonly loQueFalta: readonly LoQueFaltaDelAlta[];
  /** Cobrar los pedidos online, que se aprueba aparte (0267). */
  readonly internet: EnQueVaInternet;
  readonly empezadoEn: string | null;
  readonly papelesEn: string | null;
  readonly activadoEn: string | null;
  /** Las cuatro últimas cifras de la cuenta donde cobra. */
  readonly cuentaAcabaEn: string | null;
  /** Lo que el formulario pone de antemano. El teléfono, el de la ficha del local (0281). */
  readonly delLocal: {
    readonly nombre: string;
    readonly tipo: TipoDeLocal;
    readonly telefono: string | null;
  };
  /**
   * La empresa, como se escribió al pagar o en la facturación (0281): esté hecha o no la facturación, no se
   * vuelve a escribir. Nula si no se sabe.
   */
  readonly delNegocio: (DatosFiscales & { readonly persona: PersonaDelNif }) | null;
  /**
   * Lo que se cobra de media y al mes, en céntimos, **sacado de sus ventas en Estook** de los
   * últimos 90 días (0161, 5); sin ventas, una estimación que el dueño corrige.
   */
  readonly ventas: {
    readonly ticketMedio: number;
    readonly alMes: number;
    readonly deSusVentas: boolean;
  };
}

interface FilaDelLocal {
  nombre: string;
  tipo: string | null;
  organizacion_id: string;
  cuenta: string;
  plan: string | null;
  su_carta: string | null;
  telefono: string | null;
}

async function elLocal(contexto: Contexto, localId: string): Promise<FilaDelLocal> {
  const [local] = await contexto.sql<FilaDelLocal[]>`
    select l.nombre, l.tipo::text as tipo, l.organizacion_id::text as organizacion_id,
           o.codigo as cuenta, l.direccion_de_la_carta as su_carta,
           coalesce(l.telefono, l.google_telefono) as telefono,
           (select s.plan from estook.suscripcion s where s.organizacion_id = l.organizacion_id
             order by s.creado_en desc limit 1) as plan
      from estook.local l join estook.organizacion o on o.id = l.organizacion_id
     where l.id = ${localId}::uuid
  `;
  if (local === undefined) throw new FalloDeAplicacion('no_existe');
  return local;
}

/** Sin ventas en Estook: 20 € por ticket y 15.000 € al mes, que el dueño corrige en el paso 3. */
const TICKET_ESTIMADO = 2_000;
const MES_ESTIMADO = 1_500_000;

/**
 * Lo cobrado en Estook TPV los últimos 90 días: el ticket medio por cobro, y lo de un mes
 * (lo de esos días, llevado a 30). Lo lee el sistema: es solo una cifra para el formulario.
 */
async function susVentas(
  contexto: Contexto,
  localId: string,
): Promise<MiCobroConTarjeta['ventas']> {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cobros: number; centimos: string | null; desde: Date | null }[]>`
      select count(*)::int as cobros, sum(importe - descuento)::text as centimos, min(cobrado_en) as desde
        from estook.cobro
       where local_id = ${localId}::uuid
         and cobrado_en >= ${contexto.ahora.toISOString()}::timestamptz - interval '90 days'
    `,
  );
  const cobros = fila?.cobros ?? 0;
  const vendido = Number(fila?.centimos ?? 0);
  if (cobros < 20 || vendido <= 0 || fila?.desde == null) {
    return { ticketMedio: TICKET_ESTIMADO, alMes: MES_ESTIMADO, deSusVentas: false };
  }
  // Los días que lleva cobrando, si son menos de 90; nunca menos de 7, que una semana no es un mes.
  const dias = Math.min(
    90,
    Math.max(7, Math.ceil((contexto.ahora.getTime() - fila.desde.getTime()) / 86_400_000)),
  );
  const total = centimos(vendido);
  return {
    ticketMedio: Math.max(1, entreFactor(total, cobros)),
    alMes: Math.max(1, porCantidad(total, 30 / dias)),
    deSusVentas: true,
  };
}

/** Quién es el negocio para quien cobra. La empresa de pruebas de Verifacti no es la de nadie: no se propone. */
async function elNegocio(
  contexto: Contexto,
  organizacionId: string,
  localId: string,
): Promise<MiCobroConTarjeta['delNegocio']> {
  const vende = await enNombreDelSistema(contexto, () => laEmpresaQueVende(contexto, localId));
  // Con dos empresas y sin saber de cuál es este local, no se propone ninguna.
  if (vende === null) return null;
  const suya: DatosFiscales | null =
    vende.nif === NIF_DE_LA_EMPRESA_DE_PRUEBAS
      ? await losDatosFiscales(contexto, organizacionId)
      : {
          nif: vende.nif,
          nombre: vende.nombre,
          calle: vende.calle,
          numero: vende.numero,
          codigoPostal: vende.codigo_postal,
          municipio: vende.municipio,
          provincia: provinciaDelCodigoPostal(vende.codigo_postal) ?? '',
        };
  const nif = suya === null ? null : comoEsElNif(suya.nif);
  return suya === null || nif?.valido !== true ? null : { ...suya, persona: nif.persona };
}

/** El tipo de local de Estook, en el que decide el código de actividad del banco. */
export function tipoParaElBanco(tipo: string | null): TipoDeLocal {
  if (tipo === 'bar_de_tapas') return 'bar';
  if (tipo === 'cafeteria') return 'cafeteria';
  return 'restaurante';
}

/** Con el de pruebas, las cuentas que lo prueban; con el real, el plan Pay. */
function sePuedeEmpezar(tapaya: Tapaya, local: FilaDelLocal): boolean {
  return tapaya.entorno === 'pruebas'
    ? tapaya.pruebanEn.includes(local.cuenta)
    : local.plan === 'pay';
}

interface FilaDelCobro {
  estado: EstadoEnAjustes;
  entorno: EntornoDeTapaya;
  tapaya_comercio: string | null;
  motivo: string | null;
  lo_que_falta: unknown;
  internet: EnQueVaInternet | null;
  cuenta_acaba_en: string | null;
  empezado_en: Date;
  papeles_en: Date | null;
  activado_en: Date | null;
}

async function elCobro(contexto: Contexto, localId: string): Promise<FilaDelCobro | null> {
  const [fila] = await contexto.sql<FilaDelCobro[]>`
    select estado, entorno, tapaya_comercio, motivo, lo_que_falta, cuenta_acaba_en,
           to_jsonb(c) ->> 'internet' as internet, empezado_en, papeles_en, activado_en
      from estook.cobro_con_tarjeta c where local_id = ${localId}::uuid
  `;
  return fila ?? null;
}

/** Lo guardado de lo que falta: solo lo que tiene la forma de ahora (lo viejo no se enseña). */
function loQueFaltaGuardado(valor: unknown): readonly LoQueFaltaDelAlta[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter(
    (i: unknown): i is LoQueFaltaDelAlta =>
      typeof i === 'object' &&
      i !== null &&
      typeof (i as { codigo?: unknown }).codigo === 'string' &&
      Array.isArray((i as { papeles?: unknown }).papeles),
  );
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
    const puede = tapaya !== null && sePuedeEmpezar(tapaya, local);
    return {
      abierto: tapaya !== null,
      entorno: tapaya?.entorno ?? null,
      sePuedeEmpezar: puede,
      estado: vale ? fila.estado : 'sin_empezar',
      motivo: vale ? fila.motivo : null,
      loQueFalta: vale ? loQueFaltaGuardado(fila.lo_que_falta) : [],
      internet: (vale ? fila.internet : null) ?? 'no_pedido',
      empezadoEn: vale ? fila.empezado_en.toISOString() : null,
      papelesEn: vale && fila.papeles_en !== null ? fila.papeles_en.toISOString() : null,
      activadoEn: vale && fila.activado_en !== null ? fila.activado_en.toISOString() : null,
      cuentaAcabaEn: vale ? fila.cuenta_acaba_en : null,
      delLocal: {
        nombre: local.nombre,
        tipo: tipoParaElBanco(local.tipo),
        telefono: local.telefono,
      },
      delNegocio: puede && !vale ? await elNegocio(contexto, local.organizacion_id, localId) : null,
      // Las ventas solo hacen falta para el formulario: si no lo puede empezar, ni se leen.
      ventas:
        puede && !vale
          ? await susVentas(contexto, localId)
          : { ticketMedio: TICKET_ESTIMADO, alMes: MES_ESTIMADO, deSusVentas: false },
    };
  },
});

export interface EnQueVaElCobro {
  readonly estado: EstadoEnAjustes;
  /** Con el cobro en el local activado, lo de internet se aprueba aparte (0267). */
  readonly internet: EnQueVaInternet;
  /** Si han pedido algo que está sin contestar. */
  readonly faltaAlgo: boolean;
}

/**
 * En qué va, para la Puesta en marcha (0272): lo mismo que `mi_cobro_con_tarjeta`, sin lo del formulario.
 * **Nulo si no se le ofrece**: ni puede empezarlo ni lo empezó.
 */
export async function enQueVaElCobro(
  contexto: Contexto,
  localId: string,
): Promise<EnQueVaElCobro | null> {
  const tapaya = contexto.cobroConTarjeta ?? null;
  if (tapaya === null) return null;
  const local = await elLocal(contexto, localId);
  const fila = await elCobro(contexto, localId);
  const suya = fila !== null && fila.entorno === tapaya.entorno ? fila : null;
  if (suya === null) {
    return sePuedeEmpezar(tapaya, local)
      ? { estado: 'sin_empezar', internet: 'no_pedido', faltaAlgo: false }
      : null;
  }
  return {
    estado: suya.estado,
    internet: suya.internet ?? 'no_pedido',
    faltaAlgo: loQueFaltaGuardado(suya.lo_que_falta).length > 0,
  };
}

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
    correo: z.string().trim().check(z.email()).max(200),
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
    /** El país donde nació: Tapaya lo manda al banco (`placeOfBirthCountryId`). */
    nacio_en: z
      .string()
      .regex(/^[A-Za-z]{2}$/)
      .optional(),
    /** Dónde se expidió el pasaporte (`passportPlaceOfIssue`): con pasaporte, obligatorio. */
    expedido_en: z.string().trim().min(2).max(100).optional(),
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
    /** Su cargo en la sociedad: Tapaya lo pide a cada persona (`title`). */
    cargo: z.string().trim().min(2).max(100).optional(),
  })
  .strict();

/**
 * Las cifras del negocio, en céntimos: desde cuándo existe (la constitución, o el alta del
 * autónomo) y el total del balance, que Tapaya pide también al autónomo.
 */
const cifras = z
  .object({
    empleados: z.number().int().min(0).max(100_000),
    facturacion: z.number().int().min(0).max(1_000_000_000_000),
    constituida: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    balance: z.number().int().min(0).max(1_000_000_000_000),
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
    correo: z.string().trim().check(z.email()).max(200),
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
        // El BIC de un banco de España: 4 letras del banco, «ES» y 2 más; y a veces 3 de la oficina.
        // Se limpia antes de mirarlo (sin espacios y en mayúsculas), como lo escriba el dueño.
        bic: z
          .string()
          .max(20)
          .transform((bic) => bic.replace(/\s+/g, '').toUpperCase())
          .pipe(z.string().regex(/^[A-Z]{4}ES[A-Z0-9]{2}([A-Z0-9]{3})?$/)),
        banco: texto(100),
      })
      .strict(),
    cifras,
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
      ['nacio_en', el.nacio_en],
      ['documento', el.documento],
      ['domicilio', el.domicilio],
    ] as const;
    for (const [campo, valor] of suyos) if (valor === undefined) faltan.push(`personas.0.${campo}`);
    if (el.documento?.tipo === 'pasaporte' && el.expedido_en === undefined) {
      faltan.push('personas.0.expedido_en');
    }
  } else {
    // De una sociedad: alguien que la administre y alguien que firme (Tapaya escribe a cada uno).
    if (!entrada.personas.some((p) => p.administrador)) faltan.push('personas.administrador');
    if (!entrada.personas.some((p) => p.firma)) faltan.push('personas.firma');
    // Lo que Tapaya pide de cada una (su 422 del 3-dic): su cargo, y a un socio, cuánto tiene.
    entrada.personas.forEach((p, i) => {
      if (p.cargo === undefined) faltan.push(`personas.${String(i)}.cargo`);
      if (p.socio && (p.porcentaje === undefined || p.porcentaje <= 0)) {
        faltan.push(`personas.${String(i)}.porcentaje`);
      }
    });
  }
  return faltan;
}

/**
 * El teléfono con el prefijo del país, como lo pide el proveedor («with its country code»): uno
 * de España sin prefijo lleva el +34; uno con 00 delante, el + en su lugar.
 */
export function conPrefijo(telefono: string): string {
  const limpio = telefono.replace(/\s+/g, '');
  if (limpio.startsWith('+')) return limpio;
  if (limpio.startsWith('00')) return `+${limpio.slice(2)}`;
  return `+34${limpio}`;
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
    ...(p.telefono === undefined ? {} : { telefono: conPrefijo(p.telefono) }),
    ...(p.nacimiento === undefined ? {} : { nacimiento: p.nacimiento }),
    ...(p.nacionalidad === undefined ? {} : { nacionalidad: p.nacionalidad.toUpperCase() }),
    ...(p.nacio_en === undefined ? {} : { nacioEn: p.nacio_en.toUpperCase() }),
    ...(p.expedido_en === undefined || p.documento?.tipo !== 'pasaporte'
      ? {}
      : { expedidoEn: p.expedido_en }),
    ...(p.documento === undefined ? {} : { documento: p.documento }),
    ...(p.domicilio === undefined ? {} : { domicilio: aDireccion(p.domicilio) }),
    // Quien no es socio no tiene parte: se dice 0, que Tapaya pide el porcentaje a todos.
    porcentaje: p.porcentaje ?? 0,
    ...(p.cargo === undefined ? {} : { cargo: p.cargo }),
  };
}

export const empezarElCobroConTarjeta = comando<
  z.infer<typeof entradaDelAlta>,
  { readonly estado: EstadoEnAjustes }
>({
  nombre: 'empezar_el_cobro_con_tarjeta',
  noEnGestion: true,
  entrada: entradaDelAlta,
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const tapaya = laTapaya(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const local = await elLocal(contexto, localId);
    if (!sePuedeEmpezar(tapaya, local)) {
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
      telefono: conPrefijo(entrada.telefono),
      direccion: aDireccion(entrada.direccion),
      personas: entrada.personas.map(aPersona),
      cuenta: entrada.cuenta,
      cifras: {
        empleados: entrada.cifras.empleados,
        facturacion: entrada.cifras.facturacion,
        constituida: entrada.cifras.constituida,
        balance: entrada.cifras.balance,
      },
      ticketMedio: entrada.ticket_medio,
      alMes: entrada.al_mes,
      aparatos: entrada.aparatos,
      suCarta: local.su_carta,
    };

    let comercio: string;
    try {
      const hecha = await tapaya.darDeAlta(datos, contexto.desde);
      comercio = hecha.comercio;
      // La IP del dueño es su consentimiento: si no la apuntó, Tapaya se queda con la de
      // nuestro servidor. El alta sigue, pero soporte lo sabe (sin la IP: es un dato personal).
      if (hecha.ipApuntada === false) {
        await apuntarUnFallo(new Error('Tapaya no ha apuntado la IP del dueño'), {
          mensaje: 'el alta del cobro con tarjeta se hizo sin la IP del dueño',
          correlacionId: contexto.correlacionId,
        });
      }
    } catch (fallo) {
      // Un dato suyo que no vale (no se ha creado nada), algo nuestro, o que no contesta.
      return loQueNoHizoTapaya(contexto, fallo, 'alta del cobro con tarjeta');
    }

    // Una fila por local: si había una del Tapaya de pruebas, la sustituye la del real.
    const acabaEn = entrada.cuenta.iban.replace(/\s+/g, '').slice(-4);
    await contexto.sql`
      insert into estook.cobro_con_tarjeta (
        local_id, organizacion_id, estado, tapaya_comercio, entorno, empezado_por,
        cuenta_acaba_en
      )
      values (
        ${localId}::uuid, ${local.organizacion_id}::uuid, 'revisando', ${comercio},
        ${tapaya.entorno}, ${contexto.personaId}::uuid, ${acabaEn}
      )
      on conflict (local_id) do update
         set estado = 'revisando', tapaya_comercio = excluded.tapaya_comercio,
             entorno = excluded.entorno, motivo = null, lo_que_falta = '[]'::jsonb,
             empezado_en = now(), empezado_por = excluded.empezado_por,
             cuenta_acaba_en = excluded.cuenta_acaba_en, papeles_en = null,
             activado_en = null, rechazado_en = null
    `;
    if (local.su_carta !== null) {
      await ponerElNombreAlPagar(contexto, tapaya, comercio, local.nombre);
    }
    return { estado: 'revisando' };
  },
});

// ── Los papeles, uno a uno ────────────────────────────────────────────────────────

/** Lo que cabe de un papel en base64 (10 MB son 13,4 en base64), con un poco de aire. */
const BASE64_DE_UN_PAPEL = Math.ceil((TOPE_DEL_PAPEL * 4) / 3) + 1024;

const fichero = z
  .object({
    mime: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
    base64: z.string().min(100).max(BASE64_DE_UN_PAPEL),
  })
  .strict();

export const entradaDeUnPapel = z
  .object({
    papel: z.enum(['identidad', 'pasaporte', 'domicilio', 'cuenta', 'negocio', 'sociedad', 'otro']),
    /** Una cara, o las dos del DNI o del NIE. */
    ficheros: z.array(fichero).min(1).max(2),
    /** El número del DNI, del NIE o del pasaporte de la persona: Tapaya casa sus papeles por él. */
    documento_de_la_persona: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{5,30}$/)
      .optional(),
    /** Si contesta una petición de Tapaya («Necesitamos una cosa más»): su identificador. */
    item: z.guid().optional(),
  })
  .strict();

/** Un fichero de un papel, comprobado: que pesa lo que debe y que es lo que dice ser. */
function elFichero(f: z.infer<typeof fichero>, cara: string): FicheroDelPapel {
  const bytes = decodificar(f.base64, 'ficheros');
  if (bytes.byteLength > TOPE_DEL_PAPEL) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['ficheros'],
      porque: `${cara} pesa más de 10 MB. Hazle una foto o pide el PDF sin escanear.`,
    });
  }
  if (!esDeVerdadDeEseTipo(bytes, f.mime)) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['ficheros'],
      porque: `${cara} no es una foto ni un PDF. Prueba con otro.`,
    });
  }
  return { formato: f.mime, bytes };
}

/** El comercio del local en el Tapaya de ahora, o el fallo de que aún no se ha empezado. */
async function elComercio(contexto: Contexto, tapaya: Tapaya, localId: string): Promise<string> {
  const fila = await elCobro(contexto, localId);
  if (fila === null || fila.entorno !== tapaya.entorno || fila.tapaya_comercio === null) {
    throw new FalloDeAplicacion('no_existe');
  }
  // Activado en el local, aún pueden pedir algo para cobrar por internet: eso sí se contesta.
  const sigueAbierto =
    fila.estado !== 'rechazado' &&
    (fila.estado !== 'activado' || loQueFaltaGuardado(fila.lo_que_falta).length > 0);
  if (!sigueAbierto) throw new FalloDeAplicacion('ya_hecho');
  return fila.tapaya_comercio;
}

/** Después de subir o contestar, se pregunta cómo va: **si no contesta, no pasa nada**. */
async function mirarDespues(
  contexto: Contexto,
  tapaya: Tapaya,
  comercio: string,
): Promise<EstadoEnAjustes | null> {
  try {
    const alta = await tapaya.elAlta(comercio);
    return (await ponerAlDia(contexto, comercio, alta)).estado;
  } catch {
    return null;
  }
}

/**
 * **Un papel**, el del paso 4 del formulario o el que pide Tapaya después. Va de uno en uno: un
 * DNI por las dos caras y tres justificantes no caben juntos en una petición. **No se guarda
 * en Estook**: se manda a Tapaya y se olvida (0161, 5); aquí solo queda cuándo se subió.
 */
export const subirUnPapelDelCobroConTarjeta = comando<
  z.infer<typeof entradaDeUnPapel>,
  { readonly estado: EstadoEnAjustes | null }
>({
  nombre: 'subir_un_papel_del_cobro_con_tarjeta',
  entrada: entradaDeUnPapel,
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const tapaya = laTapaya(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const comercio = await elComercio(contexto, tapaya, localId);
    const papel: PapelDelAlta = entrada.papel;
    const [delante, detras] = entrada.ficheros;
    if (delante === undefined)
      throw new FalloDeAplicacion('faltan_datos', { campos: ['ficheros'] });
    const delantera = elFichero(
      delante,
      entrada.ficheros.length > 1 ? 'La cara de delante' : 'Ese fichero',
    );
    const trasera = detras === undefined ? undefined : elFichero(detras, 'La cara de detrás');

    try {
      if (entrada.item !== undefined) {
        // Con su tipo, que hace falta cuando la petición admite varios (el DNI o el pasaporte).
        await tapaya.contestar(comercio, entrada.item, {
          delantera,
          ...(trasera === undefined ? {} : { trasera }),
          ...(papel === 'otro' ? {} : { tipo: TIPO_DEL_PAPEL[papel] }),
        });
      } else {
        if (papel === 'otro') throw new FalloDeAplicacion('faltan_datos', { campos: ['item'] });
        // Sin petición, Tapaya casa el papel de una persona por el número de su documento.
        if (esDeUnaPersona(papel) && entrada.documento_de_la_persona === undefined) {
          throw new FalloDeAplicacion('faltan_datos', { campos: ['documento_de_la_persona'] });
        }
        await tapaya.subirUnPapel(comercio, {
          papel,
          delantera,
          ...(trasera === undefined ? {} : { trasera }),
          ...(esDeUnaPersona(papel) && entrada.documento_de_la_persona !== undefined
            ? { documentoDeLaPersona: entrada.documento_de_la_persona.toUpperCase() }
            : {}),
        });
      }
    } catch (fallo) {
      return loQueNoHizoTapaya(contexto, fallo, 'papel del cobro con tarjeta');
    }

    await contexto.sql`
      update estook.cobro_con_tarjeta set papeles_en = now() where local_id = ${localId}::uuid
    `;
    return { estado: await mirarDespues(contexto, tapaya, comercio) };
  },
});

// ── Contestar con un texto ────────────────────────────────────────────────────────

/**
 * Lo que pide Tapaya con sus palabras y se contesta escribiendo (un texto, un correo o un
 * teléfono): «Necesitamos una cosa más». Contestado, se le dice que ya está para revisar.
 */
export const contestarElCobroConTarjeta = comando<
  { readonly item: string; readonly texto: string },
  { readonly estado: EstadoEnAjustes | null }
>({
  nombre: 'contestar_el_cobro_con_tarjeta',
  entrada: z
    .object({
      item: z.guid(),
      texto: z.string().trim().min(1).max(4000),
    })
    .strict(),
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const tapaya = laTapaya(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const comercio = await elComercio(contexto, tapaya, localId);
    try {
      await tapaya.contestar(comercio, entrada.item, { texto: entrada.texto });
    } catch (fallo) {
      return loQueNoHizoTapaya(contexto, fallo, 'contestar el cobro con tarjeta');
    }
    return { estado: await mirarDespues(contexto, tapaya, comercio) };
  },
});

// ── Lo de una persona: sus datos, en su enlace ────────────────────────────────────

const entradaDeUnaPersona = z.object({ persona: z.guid() }).strict();

/**
 * El comercio, si esa persona es una de las que tienen algo pendiente en lo que falta: no se
 * pide a Tapaya el enlace de nadie más.
 */
async function elComercioDeLaPersona(
  contexto: Contexto,
  tapaya: Tapaya,
  persona: string,
): Promise<string> {
  const localId = elLocalDeLaSesion(contexto);
  const comercio = await elComercio(contexto, tapaya, localId);
  const fila = await elCobro(contexto, localId);
  const suya = loQueFaltaGuardado(fila?.lo_que_falta).some(
    (f) => f.persona === persona && CODIGOS_DE_LA_PERSONA.includes(f.codigo),
  );
  if (!suya) throw new FalloDeAplicacion('no_existe');
  return comercio;
}

/**
 * **El enlace de una persona**, para el botón «Abrir el formulario»: ahí pone sus datos y sube
 * sus papeles, en la página segura del proveedor (eso no se puede hacer desde Estook: lo pide
 * así el banco). Lleva un secreto (quien lo tiene, rellena lo de esa persona): no se guarda en
 * ninguna tabla, se pide cada vez. Si ya no le falta nada, nulo, y se pone al día cómo va.
 */
export const abrirLosDatosDeUnaPersona = comando<
  z.infer<typeof entradaDeUnaPersona>,
  { readonly enlace: string | null; readonly caduca: string | null }
>({
  nombre: 'abrir_los_datos_de_una_persona',
  entrada: entradaDeUnaPersona,
  exige: EXIGE,
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    const tapaya = laTapaya(contexto);
    const comercio = await elComercioDeLaPersona(contexto, tapaya, entrada.persona);
    let invitacion: Awaited<ReturnType<Tapaya['invitar']>>;
    try {
      invitacion = await tapaya.invitar(comercio, entrada.persona, false);
    } catch (fallo) {
      return loQueNoHizoTapaya(contexto, fallo, 'enlace de una persona del alta');
    }
    if (invitacion.como === 'hecho')
      return { enlace: invitacion.enlace, caduca: invitacion.caduca };
    await mirarDespues(contexto, tapaya, comercio);
    return { enlace: null, caduca: null };
  },
});

/**
 * **Volver a mandarle el correo** a una persona, por si no le llegó o se le pasó. Tapaya deja
 * uno cada 10 minutos: antes, «espera», sin fallo. Si ya no le falta nada, se pone al día.
 */
export const mandarOtraVezElCorreoDeUnaPersona = comando<
  z.infer<typeof entradaDeUnaPersona>,
  { readonly como: 'mandado' | 'espera' | 'ya_esta' }
>({
  nombre: 'mandar_otra_vez_el_correo_de_una_persona',
  entrada: entradaDeUnaPersona,
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const tapaya = laTapaya(contexto);
    const comercio = await elComercioDeLaPersona(contexto, tapaya, entrada.persona);
    let invitacion: Awaited<ReturnType<Tapaya['invitar']>>;
    try {
      invitacion = await tapaya.invitar(comercio, entrada.persona, true);
    } catch (fallo) {
      return loQueNoHizoTapaya(contexto, fallo, 'correo de una persona del alta');
    }
    if (invitacion.como === 'ya_esta') await mirarDespues(contexto, tapaya, comercio);
    // El enlace no sale de aquí: lo lleva el correo, y esta respuesta sí se recuerda.
    return { como: invitacion.como === 'hecho' ? 'mandado' : invitacion.como };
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
      const { estado } = await ponerAlDia(contexto, comercio, alta);
      if (alta.internet === 'activado') {
        const [local] = await contexto.sql<{ nombre: string }[]>`
          select nombre from estook.local where id = ${localId}::uuid
        `;
        if (local !== undefined) {
          await ponerElNombreAlPagar(contexto, tapaya, comercio, local.nombre);
        }
      }
      return { estado };
    } catch (fallo) {
      return loQueNoHizoTapaya(contexto, fallo, 'mirar cómo va el alta');
    }
  },
});
