import { z } from 'zod';
import {
  CON_SU_JUSTIFICANTE,
  comprobarLaFirma,
  elDesglose,
  elQrSinEnvio,
  esSerieSinInternet,
  esUnaHuella,
  fechaParaVerifacti,
  importeParaVerifacti,
  laHuellaQueDeberiaTener,
  laSerieYElNumero,
  leerRegistro,
  NOMBRE_DEL_EVENTO,
  POR_QUE_NO_SE_EMITE,
  porQueNoSeEmite,
  TIPOS_DE_EVENTO,
  type DocumentoParaEmitir,
  type FechaOperativa,
  type Regimen,
  type TipoDeEvento,
} from '@estook/dominio';
import { EL_SISTEMA } from '../../facturacion/sistema.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  imprimirElDocumento,
  lasHistorias,
  lasSustituidas,
  laRectificacionParaVerifacti,
  losDocumentos,
  SIN_HISTORIA,
} from '../emitir.ts';
import { enLaBase } from '../facturacion.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elAparatoDeLaLlave } from './aparatos.ts';

/**
 * **T6 · 3 · Sin envío** (decisión 0158; migración 0146): lo que la caja que firma habla con Estook,
 * y lo que se ve en Estook.
 *
 * Con su llave y sin nadie dentro, la caja para Windows:
 *   lo_que_tiene_que_hacer_la_caja   si sin envío está en marcha, lo que espera su firma, lo que
 *                                    le piden y la hora de Estook (para la hora a un minuto)
 *   guardar_lo_firmado               la copia de un registro firmado: Estook comprueba la firma,
 *                                    la huella y que es ese documento, y saca su papel
 *   guardar_los_eventos              su registro de eventos, cada uno con su firma
 *   apuntar_la_revocacion            lo que dijo el emisor del certificado por OCSP
 *   las_firmas_del_periodo           lo firmado de un periodo, para Hacienda o una descarga
 *   contestar_a_la_peticion          lo que pasó con un requerimiento o una descarga
 *
 * Desde la propia caja, con la sesión de quien lleva la facturación:
 *   poner_el_certificado_de_la_caja  lo que se ve del certificado ya comprobado (nunca la clave)
 *
 * Y en Estook:
 *   como_va_sin_envio                la caja, el certificado, la cadena y los eventos
 *   pedir_a_la_caja                  contestar a Hacienda o descargar un periodo
 *   la_respuesta_de_la_caja          lo que contestó (la respuesta de Hacienda o el fichero)
 *
 * **Estook no firma nada ni guarda ninguna clave**: comprueba lo que llega, lo guarda sin poder
 * cambiarlo y lo enseña.
 */

const EXIGE = 'accion.alta_de_facturacion' as const;
const llave = z.string().trim().min(20).max(200);
const huella = z.string().regex(/^[0-9A-F]{64}$/);
const instante = z.string().datetime({ offset: true });
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** La caja que habla, por su llave. Solo una caja para Windows firma. */
async function laCaja(contexto: Contexto, laLlave: string) {
  const aparato = await elAparatoDeLaLlave(contexto, laLlave, true);
  if (aparato.funcion !== 'caja') {
    throw new FalloDeAplicacion('sin_permiso', { porque: 'Firma la caja.' });
  }
  return aparato;
}

// ── Lo que tiene que hacer la caja ──────────────────────────────────────────────────

/** Un documento listo para firmar: el mismo que iría a Verifacti, con su número ya puesto. */
export interface PorFirmar {
  readonly clase: 'alta' | 'anulacion';
  readonly documentoId: string;
  readonly anulacionId: string | null;
  readonly documento: DocumentoParaEmitir;
  /** «T-LUR-2027-000431». */
  readonly numSerie: string;
  /** Si es una anulación: con qué fecha se firmó el alta (`dd-mm-aaaa`). */
  readonly fechaDelAlta: string | null;
  readonly origen: string;
}

export interface LoQueTieneQueHacerLaCaja {
  /** Sin envío en marcha ahora en este local (con la fecha de inicio ya pasada). */
  readonly activa: boolean;
  /** Desde cuándo va sin envío, o desde cuándo irá (el 1 de enero). */
  readonly desde: string | null;
  readonly empresa: {
    readonly nif: string;
    readonly nombre: string;
    readonly entorno: 'pruebas' | 'real';
    readonly zonaHoraria: string;
  } | null;
  /** Quién produce Estook: sin él no hay registro que firmar (aviso en el admin). */
  readonly productor: { readonly nombre: string; readonly nif: string } | null;
  readonly sistema: { readonly nombre: string; readonly id: string; readonly version: string };
  /** Si quien factura tiene más de una facturación en Estook (aclaraciones de la AEAT, punto 4). */
  readonly multiplesOT: boolean;
  /** La caja que firma en este aparato, si ya se puso el certificado aquí. */
  readonly caja: {
    readonly numeroInstalacion: string;
    readonly hasta: string | null;
  } | null;
  /**
   * **Para firmar sin internet** (0159): el prefijo de los tickets del local y el último número que
   * Estook tiene de cada serie de la caja («T-LUR-C-2027-»). Nulo si esta caja no firma.
   */
  readonly sinInternet: {
    readonly prefijo: string;
    readonly ultimos: Readonly<Record<string, number>>;
  } | null;
  /** Lo último que Estook tiene de su cadena, para comprobar que la de la caja sigue igual. */
  readonly ultimaFirma: { readonly orden: number; readonly huella: string } | null;
  readonly ultimoEvento: { readonly orden: number; readonly huella: string } | null;
  readonly porFirmar: readonly PorFirmar[];
  readonly peticiones: readonly {
    readonly id: string;
    readonly clase: 'requerimiento' | 'descarga';
    readonly referencia: string | null;
    readonly desde: string;
    readonly hasta: string;
  }[];
  /** La hora de Estook: la caja compara la suya (Orden HAC/1177/2024, art. 7.f). */
  readonly horaDeEstook: string;
}

export const loQueTieneQueHacerLaCaja = comando<
  { llave: string; cuantos?: number | undefined },
  LoQueTieneQueHacerLaCaja
>({
  nombre: 'lo_que_tiene_que_hacer_la_caja',
  entrada: z.object({ llave, cuantos: z.number().int().min(1).max(100).optional() }).strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    return enNombreDelSistema(contexto, async () => {
      const [empresa] = await contexto.sql<
        {
          nif: string;
          nombre: string;
          entorno: 'pruebas' | 'real';
          modalidad: string;
          desde: string;
          activa: boolean;
          zona_horaria: string;
          organizacion_id: string;
        }[]
      >`
        select e.nif, e.nombre, e.entorno, e.modalidad, to_json(e.modalidad_desde) #>> '{}' as desde,
               (e.modalidad = 'sin_envio'
                and e.modalidad_desde <= ${contexto.ahora.toISOString()}::timestamptz) as activa,
               l.zona_horaria, l.organizacion_id::text as organizacion_id
          from estook.local l join estook.empresa e on e.id = l.empresa_id
         where l.id = ${aparato.localId}::uuid
      `;
      const [productor] = await contexto.sql<{ nombre: string | null; nif: string | null }[]>`
        select nombre, nif from plataforma.productor where unica
      `;
      const [cuantas] = await contexto.sql<{ cuantas: number }[]>`
        select count(*)::int as cuantas
          from estook.local l
         where l.organizacion_id = ${empresa?.organizacion_id ?? null}::uuid
           and l.empresa_id is not null
      `;
      const [caja] = await contexto.sql<{ id: string; numero: string; hasta: string | null }[]>`
        select c.id::text as id, c.numero_instalacion as numero,
               (select to_json(k.hasta) #>> '{}' from facturacion.certificado_de_la_caja k
                 where k.caja_id = c.id order by k.puesto_en desc limit 1) as hasta
          from facturacion.la_caja_de_la_terminal(${aparato.terminalId}::uuid) c
         where c.id is not null
      `;
      const activa = empresa?.activa === true;

      const [ultimaFirma] =
        caja === undefined
          ? []
          : await contexto.sql<{ orden: number; huella: string }[]>`
              select orden::int as orden, huella from facturacion.firma
               where caja_id = ${caja.id}::uuid order by orden desc limit 1
            `;
      const [ultimoEvento] =
        caja === undefined
          ? []
          : await contexto.sql<{ orden: number; huella: string }[]>`
              select orden::int as orden, huella from facturacion.evento_de_la_caja
               where caja_id = ${caja.id}::uuid order by orden desc limit 1
            `;

      // La serie de sin internet (0159): el prefijo de los tickets y lo último de cada año.
      const [prefijo] =
        caja === undefined
          ? []
          : await contexto.sql<{ prefijo: string }[]>`
              select s.prefijo from facturacion.serie s
               where s.local_id = ${aparato.localId}::uuid and s.tipo = 'ticket'
               order by s.puesta_en desc limit 1
            `;
      const ultimos =
        prefijo === undefined || empresa === undefined
          ? []
          : await contexto.sql<{ serie: string; numero: number }[]>`
              select d.serie, max(d.numero)::int as numero
                from facturacion.documento d
                join estook.local l on l.empresa_id = d.empresa_id
               where l.id = ${aparato.localId}::uuid and d.entorno = ${empresa.entorno}
                 and left(d.serie, ${prefijo.prefijo.length + 3}::int) = ${`${prefijo.prefijo}-C-`}
               group by d.serie
            `;

      const pendientes =
        caja === undefined
          ? []
          : await contexto.sql<
              { clase: 'alta' | 'anulacion'; documento_id: string; anulacion_id: string | null }[]
            >`
              select clase, documento_id::text as documento_id, anulacion_id::text as anulacion_id
                from facturacion.lo_que_hay_que_firmar(${aparato.terminalId}::uuid, ${entrada.cuantos ?? 20}::integer)
            `;
      const docs = await losDocumentos(
        contexto,
        pendientes.map((p) => p.documento_id),
      );
      const porFirmar: PorFirmar[] = [];
      for (const p of pendientes) {
        const doc = docs.find((d) => d.id === p.documento_id);
        if (doc === undefined) continue;
        const sustituidas = doc.tipo === 'F3' ? await lasSustituidas(contexto, doc.id) : [];
        const rectifica =
          doc.tipo === 'R1' || doc.tipo === 'R4' || doc.tipo === 'R5'
            ? await laRectificacionParaVerifacti(contexto, doc.id)
            : undefined;
        const [delAlta] =
          p.clase === 'anulacion'
            ? await contexto.sql<{ fecha: string }[]>`
                select to_char((f.generado_en at time zone ${empresa?.zona_horaria ?? 'Europe/Madrid'})::date, 'DD-MM-YYYY') as fecha
                  from facturacion.firma f where f.documento_id = ${doc.id}::uuid and f.clase = 'alta'
              `
            : [];
        porFirmar.push({
          clase: p.clase,
          documentoId: doc.id,
          anulacionId: p.anulacion_id,
          documento: {
            tipo: doc.tipo,
            serie: doc.serie,
            numero: doc.numero,
            fechaOperacion: doc.fechaOperacion,
            descripcion: doc.descripcion,
            desglose: doc.desglose,
            destinatario: doc.destinatario,
            ...(sustituidas.length === 0 ? {} : { sustituidas }),
            ...(rectifica === undefined ? {} : { rectifica }),
          },
          numSerie: laSerieYElNumero(doc.serie, doc.numero),
          fechaDelAlta: delAlta?.fecha ?? null,
          origen: doc.origen,
        });
      }

      const peticiones =
        caja === undefined
          ? []
          : await contexto.sql<
              {
                id: string;
                clase: 'requerimiento' | 'descarga';
                referencia: string | null;
                desde: string;
                hasta: string;
              }[]
            >`
              select id::text as id, clase, referencia, desde::text as desde, hasta::text as hasta
                from facturacion.lo_que_le_piden_a_la_caja(${aparato.terminalId}::uuid)
            `;

      return {
        activa,
        desde: empresa?.modalidad === 'sin_envio' ? empresa.desde : null,
        empresa:
          empresa === undefined
            ? null
            : {
                nif: empresa.nif,
                nombre: empresa.nombre,
                entorno: empresa.entorno,
                zonaHoraria: empresa.zona_horaria,
              },
        productor:
          productor?.nombre === null ||
          productor?.nombre === undefined ||
          productor.nif === null ||
          productor.nombre.trim() === ''
            ? null
            : { nombre: productor.nombre, nif: productor.nif },
        sistema: { nombre: EL_SISTEMA.nombre, id: EL_SISTEMA.id, version: EL_SISTEMA.version },
        multiplesOT: (cuantas?.cuantas ?? 0) > 1,
        caja: caja === undefined ? null : { numeroInstalacion: caja.numero, hasta: caja.hasta },
        sinInternet:
          prefijo === undefined
            ? null
            : {
                prefijo: prefijo.prefijo,
                ultimos: Object.fromEntries(ultimos.map((u) => [u.serie, u.numero])),
              },
        ultimaFirma: ultimaFirma ?? null,
        ultimoEvento: ultimoEvento ?? null,
        porFirmar,
        peticiones,
        horaDeEstook: contexto.ahora.toISOString(),
      };
    });
  },
});

// ── Guardar lo firmado ──────────────────────────────────────────────────────────────

/**
 * **La copia de un registro firmado en la caja.** Antes de guardarla, Estook comprueba **que la
 * firma cuadra**, que la huella sale igual con sus campos, y que el registro habla de ese documento
 * (su NIF, su serie y número y su importe). Lo que no, no se guarda: la caja lo apunta como anomalía.
 * Al guardarla, el documento queda «Firmado» y, si es de un cobro o el ticket de prueba, sale su papel
 * por la impresora del aparato que lo hizo, como con VERI*FACTU.
 */
export const guardarLoFirmado = comando<
  {
    llave: string;
    documentoId: string;
    anulacionId?: string | undefined;
    clase: 'alta' | 'anulacion';
    orden: number;
    xml: string;
    huella: string;
    huellaAnterior: string | null;
    generadoEn: string;
  },
  { readonly guardado: boolean }
>({
  nombre: 'guardar_lo_firmado',
  entrada: z
    .object({
      llave,
      documentoId: z.string().uuid(),
      anulacionId: z.string().uuid().optional(),
      clase: z.enum(['alta', 'anulacion']),
      orden: z.number().int().min(1),
      xml: z.string().min(100).max(200_000),
      huella,
      huellaAnterior: huella.nullable(),
      generadoEn: instante,
    })
    .strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    // Leer como el sistema; escribir fuera: si la base dice que no, no queda nada a medias dentro.
    const doc = await enNombreDelSistema(contexto, async () => {
      const [elDoc] = await losDocumentos(contexto, [entrada.documentoId]);
      return elDoc;
    });
    {
      if (doc === undefined || doc.localId !== aparato.localId || doc.modalidad !== 'sin_envio') {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Ese documento no es de este local o no va sin envío.',
        });
      }
      const firma = await comprobarLaFirma(entrada.xml);
      if (!firma.bien) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: `La firma no vale: ${firma.motivo}`,
        });
      }
      const leido = leerRegistro(entrada.xml);
      const esperada = laSerieYElNumero(doc.serie, doc.numero);
      const raizEsperada =
        entrada.clase === 'alta' ? '<sum1:RegistroAlta' : '<sum1:RegistroAnulacion';
      if (
        !entrada.xml.startsWith(raizEsperada) ||
        leido.nif !== doc.empresa.nif.toUpperCase() ||
        leido.numSerie !== esperada ||
        leido.huella !== entrada.huella ||
        leido.huellaAnterior !== (entrada.huellaAnterior ?? '') ||
        (entrada.clase === 'alta' && leido.tipoFactura !== doc.tipo) ||
        (await laHuellaQueDeberiaTener(leido)) !== entrada.huella ||
        !esUnaHuella(leido.huella)
      ) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'El registro firmado no es el de ese documento.',
        });
      }
      const qr =
        entrada.clase === 'alta'
          ? elQrSinEnvio({
              entorno: doc.entorno,
              nif: leido.nif,
              numSerie: leido.numSerie,
              fechaExpedicion: leido.fechaExpedicion,
              importeTotal: leido.importeTotal,
            })
          : null;
      const [fila] = await enLaBase(
        () => contexto.sql<{ nuevo: boolean }[]>`
          select facturacion.guardar_la_firma(
            ${aparato.terminalId}::uuid, ${doc.id}::uuid, ${entrada.anulacionId ?? null}::uuid,
            ${entrada.clase}, ${entrada.orden}::bigint, ${entrada.xml}, ${entrada.huella},
            ${entrada.huellaAnterior}, ${entrada.generadoEn}::timestamptz, ${qr},
            ${contexto.ahora.toISOString()}::timestamptz
          ) as nuevo
        `,
      );
      const nuevo = fila?.nuevo === true;
      if (
        nuevo &&
        entrada.clase === 'alta' &&
        (doc.origen === 'cobro' || doc.origen === 'ticket_de_prueba')
      ) {
        await enNombreDelSistema(contexto, async () => {
          const h = (await lasHistorias(contexto, [doc.id])).get(doc.id) ?? SIN_HISTORIA;
          // Si ya se dio un justificante (la caja tardó), el cliente recoge el ticket con su código.
          if (h.justificante === null) await imprimirElDocumento(contexto, doc, h, false);
        });
      }
      return { guardado: nuevo };
    }
  },
});

// ── Lo firmado sin internet (0159) ──────────────────────────────────────────────────

const unaLineaVendida = z
  .object({
    nombre: z.string().trim().min(1).max(200),
    cantidad: z.number().int().min(1).max(10_000),
    importe: z.number().int().min(-10_000_000).max(10_000_000),
    regimen: z.enum(['iva', 'igic', 'ipsi']),
    tipo: z.number().min(0).max(1),
    // Con descuento (0173): el precio de carta de la línea, para el papel.
    sinDescuento: z.number().int().min(0).max(10_000_000).optional(),
    // Con más de un tipo (0185, 1 · 2): su letra y, si es de un menú repartido, de cuál.
    letra: z
      .string()
      .regex(/^[A-L]$/)
      .optional(),
    menu: z
      .object({
        nombre: z.string().trim().min(1).max(200),
        cantidad: z.number().int().min(1).max(10_000),
        grupo: z.number().int().min(1).max(999),
      })
      .strict()
      .optional(),
  })
  .strict();

/**
 * **Un ticket que la caja firmó sin internet** (0159), con su documento: Estook aún no lo tenía. Antes
 * de guardarlo comprueba, como con lo demás, **que la firma cuadra** y la huella sale igual, y además
 * **que el registro dice lo mismo que el documento**: su serie y número, la fecha, la cuota y el
 * importe, recalculados aquí con el motor fiscal. La base mira la serie (la de la caja), el número
 * (el siguiente), la caja que firmaba entonces y la cadena. No se imprime: el cliente ya se lo llevó.
 */
export const guardarLoFirmadoSinInternet = comando<
  {
    llave: string;
    justificante: string;
    serie: string;
    numero: number;
    fecha: string;
    lineas: z.infer<typeof unaLineaVendida>[];
    donde: string | null;
    orden: number;
    xml: string;
    huella: string;
    huellaAnterior: string | null;
    generadoEn: string;
  },
  { readonly guardado: boolean }
>({
  nombre: 'guardar_lo_firmado_sin_internet',
  entrada: z
    .object({
      llave,
      justificante: z.string().regex(CON_SU_JUSTIFICANTE),
      serie: z.string().min(1).max(54),
      numero: z.number().int().min(1).max(999_999),
      fecha,
      lineas: z.array(unaLineaVendida).min(1).max(300),
      donde: z.string().max(200).nullable(),
      orden: z.number().int().min(1),
      xml: z.string().min(100).max(200_000),
      huella,
      huellaAnterior: huella.nullable(),
      generadoEn: instante,
    })
    .strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    const [empresa] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ nif: string; entorno: 'pruebas' | 'real'; regimen: string }[]>`
        select e.nif, e.entorno, l.regimen::text as regimen
          from estook.local l join estook.empresa e on e.id = l.empresa_id
         where l.id = ${aparato.localId}::uuid
      `,
    );
    if (empresa === undefined) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Este local no factura.' });
    }
    if (!esSerieSinInternet(entrada.serie)) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Esa serie no es la de la caja.' });
    }
    const lineas = entrada.lineas;
    const no = porQueNoSeEmite('F2', lineas, empresa.regimen as Regimen);
    if (no !== null) {
      throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_NO_SE_EMITE[no] });
    }
    const desglose = elDesglose(lineas);
    const firma = await comprobarLaFirma(entrada.xml);
    if (!firma.bien) {
      throw new FalloDeAplicacion('faltan_datos', { porque: `La firma no vale: ${firma.motivo}` });
    }
    const leido = leerRegistro(entrada.xml);
    if (
      !entrada.xml.startsWith('<sum1:RegistroAlta') ||
      leido.nif !== empresa.nif.toUpperCase() ||
      leido.numSerie !== laSerieYElNumero(entrada.serie, entrada.numero) ||
      leido.tipoFactura !== 'F2' ||
      leido.fechaExpedicion !== fechaParaVerifacti(entrada.fecha as FechaOperativa) ||
      leido.cuotaTotal !== importeParaVerifacti(desglose.cuota) ||
      leido.importeTotal !== importeParaVerifacti(desglose.total) ||
      leido.huella !== entrada.huella ||
      leido.huellaAnterior !== (entrada.huellaAnterior ?? '') ||
      (await laHuellaQueDeberiaTener(leido)) !== entrada.huella ||
      !esUnaHuella(leido.huella)
    ) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El registro firmado no dice lo mismo que el ticket.',
      });
    }
    const qr = elQrSinEnvio({
      entorno: empresa.entorno,
      nif: leido.nif,
      numSerie: leido.numSerie,
      fechaExpedicion: leido.fechaExpedicion,
      importeTotal: leido.importeTotal,
    });
    const [fila] = await enLaBase(
      () => contexto.sql<{ nuevo: boolean }[]>`
        select facturacion.guardar_lo_firmado_sin_internet(
          ${aparato.terminalId}::uuid, ${entrada.justificante}, ${entrada.serie},
          ${entrada.numero}::integer, ${entrada.fecha}::date,
          ${JSON.stringify(lineas)}::text::jsonb, ${JSON.stringify(desglose.lineas)}::text::jsonb,
          ${desglose.base}::integer, ${desglose.cuota}::integer, ${desglose.total}::integer,
          ${entrada.donde}, ${entrada.orden}::bigint, ${entrada.xml}, ${entrada.huella},
          ${entrada.huellaAnterior}, ${entrada.generadoEn}::timestamptz, ${qr},
          ${contexto.ahora.toISOString()}::timestamptz
        ) as nuevo
      `,
    );
    return { guardado: fila?.nuevo === true };
  },
});

// ── Los eventos ─────────────────────────────────────────────────────────────────────

const unEvento = z
  .object({
    orden: z.number().int().min(1),
    tipo: z.enum(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '90']),
    xml: z.string().min(100).max(100_000),
    huella,
    huellaAnterior: huella.nullable(),
    generadoEn: instante,
    resumen: z.string().trim().max(200),
  })
  .strict();

/**
 * **El registro de eventos de la caja** (Orden HAC/1177/2024, art. 9), en orden. Cada uno, con su
 * firma comprobada. Se guardan los que encajan; el primero que no encaja para el resto.
 */
export const guardarLosEventos = comando<
  { llave: string; eventos: z.infer<typeof unEvento>[] },
  { readonly guardados: number }
>({
  nombre: 'guardar_los_eventos',
  entrada: z.object({ llave, eventos: z.array(unEvento).min(1).max(50) }).strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    let guardados = 0;
    for (const e of entrada.eventos) {
      const firma = await comprobarLaFirma(e.xml);
      if (!firma.bien || !e.xml.startsWith('<sf:RegistroEvento')) {
        throw new FalloDeAplicacion('faltan_datos', { porque: 'La firma de un evento no vale.' });
      }
      const [fila] = await enLaBase(
        () => contexto.sql<{ nuevo: boolean }[]>`
          select facturacion.guardar_el_evento(
            ${aparato.terminalId}::uuid, ${e.orden}::bigint, ${e.tipo}, ${e.xml}, ${e.huella},
            ${e.huellaAnterior}, ${e.generadoEn}::timestamptz, ${e.resumen},
            ${contexto.ahora.toISOString()}::timestamptz
          ) as nuevo
        `,
      );
      if (fila?.nuevo === true) guardados += 1;
    }
    return { guardados };
  },
});

export const apuntarLaRevocacion = comando<
  {
    llave: string;
    estado: 'bueno' | 'revocado' | 'desconocido' | 'no_vale';
    detalle?: string | undefined;
  },
  { readonly apuntada: true }
>({
  nombre: 'apuntar_la_revocacion',
  entrada: z
    .object({
      llave,
      estado: z.enum(['bueno', 'revocado', 'desconocido', 'no_vale']),
      detalle: z.string().trim().max(300).optional(),
    })
    .strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    await enLaBase(
      () => contexto.sql`
        select facturacion.apuntar_la_revocacion(
          ${aparato.terminalId}::uuid, ${entrada.estado}, ${entrada.detalle ?? null},
          ${contexto.ahora.toISOString()}::timestamptz
        )
      `,
    );
    return { apuntada: true };
  },
});

// ── Lo que se le pide a la caja ─────────────────────────────────────────────────────

export interface FirmaDelPeriodo {
  readonly orden: number;
  readonly clase: 'alta' | 'anulacion';
  readonly xml: string;
  readonly generadoEn: string;
  readonly instalacion: string;
}

export const lasFirmasDelPeriodo = comando<
  { llave: string; desde: string; hasta: string },
  { readonly firmas: readonly FirmaDelPeriodo[] }
>({
  nombre: 'las_firmas_del_periodo',
  entrada: z.object({ llave, desde: fecha, hasta: fecha }).strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    const filas = await enLaBase(
      () => contexto.sql<
        {
          orden: number;
          clase: 'alta' | 'anulacion';
          xml: string;
          generado_en: string;
          instalacion: string;
        }[]
      >`
        select orden::int as orden, clase, xml, to_json(generado_en) #>> '{}' as generado_en, instalacion
          from facturacion.las_firmas_del_periodo(${aparato.terminalId}::uuid, ${entrada.desde}::date, ${entrada.hasta}::date)
      `,
    );
    return {
      firmas: filas.map((f) => ({
        orden: f.orden,
        clase: f.clase,
        xml: f.xml,
        generadoEn: f.generado_en,
        instalacion: f.instalacion,
      })),
    };
  },
});

export const contestarALaPeticion = comando<
  {
    llave: string;
    peticionId: string;
    resultado: 'mandado' | 'rechazado' | 'descargado' | 'fallo';
    registros: number;
    contenido?: string | undefined;
    mensaje?: string | undefined;
  },
  { readonly apuntada: true }
>({
  nombre: 'contestar_a_la_peticion',
  entrada: z
    .object({
      llave,
      peticionId: z.string().uuid(),
      resultado: z.enum(['mandado', 'rechazado', 'descargado', 'fallo']),
      registros: z.number().int().min(0).max(1_000_000),
      contenido: z.string().max(20_000_000).optional(),
      mensaje: z.string().trim().max(1000).optional(),
    })
    .strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCaja(contexto, entrada.llave);
    await enLaBase(
      () => contexto.sql`
        select facturacion.contestar_a_la_peticion(
          ${aparato.terminalId}::uuid, ${entrada.peticionId}::uuid, ${entrada.resultado},
          ${entrada.registros}::integer, ${entrada.contenido ?? null}, ${entrada.mensaje ?? null},
          ${contexto.ahora.toISOString()}::timestamptz
        )
      `,
    );
    return { apuntada: true };
  },
});

// ── Poner el certificado, desde la caja ─────────────────────────────────────────────

/**
 * **Lo que se ve del certificado**, cuando la caja ya lo ha abierto y comprobado (apartado 2 de la
 * maqueta). Lo hace quien lleva la facturación, con su sesión en esa misma caja: la clave y la
 * contraseña se quedan en la caja y aquí no llegan nunca.
 */
export const ponerElCertificadoDeLaCaja = comando<
  {
    numeroInstalacion: string;
    nif: string;
    nombre: string;
    emisor: string;
    numeroDeSerie: string;
    desde: string;
    hasta: string;
  },
  { readonly puesto: true }
>({
  nombre: 'poner_el_certificado_de_la_caja',
  deEstookTpv: true,
  entrada: z
    .object({
      numeroInstalacion: z.string().regex(/^[0-9A-Za-z-]{1,100}$/),
      nif: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[0-9A-Z]{9}$/),
      nombre: z.string().trim().min(1).max(300),
      emisor: z.string().trim().min(1).max(500),
      numeroDeSerie: z.string().trim().min(1).max(100),
      desde: instante,
      hasta: instante,
    })
    .strict(),
  exige: EXIGE,
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
    if (terminalId === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El certificado se pone en la caja para Windows del local.',
      });
    }
    await enLaBase(
      () => contexto.sql`
        select facturacion.poner_la_caja_que_firma(
          ${localId}::uuid, ${terminalId}::uuid, ${entrada.numeroInstalacion}, ${entrada.nif},
          ${entrada.nombre}, ${entrada.emisor}, ${entrada.numeroDeSerie},
          ${entrada.desde}::timestamptz, ${entrada.hasta}::timestamptz,
          ${contexto.ahora.toISOString()}::timestamptz
        )
      `,
    );
    return { puesto: true };
  },
});

// ── En Estook: cómo va ──────────────────────────────────────────────────────────────

export interface UnEventoDeLaCaja {
  readonly orden: number;
  readonly tipo: TipoDeEvento;
  readonly nombre: string;
  readonly resumen: string;
  readonly en: string;
}

export interface ComoVaSinEnvio {
  readonly modalidad: 'verifactu' | 'sin_envio' | 'fuera_sii';
  /** Desde cuándo va (o irá) sin envío. */
  readonly desde: string | null;
  readonly caja: {
    readonly nombre: string;
    readonly numeroInstalacion: string;
    readonly desde: string;
  } | null;
  readonly certificado: {
    readonly nombre: string;
    readonly emisor: string;
    readonly hasta: string;
    readonly revocacion: { readonly estado: string; readonly en: string } | null;
  } | null;
  readonly registros: {
    readonly altas: number;
    readonly anulaciones: number;
    readonly ultimaCopia: string | null;
  };
  /** Lo que espera a la caja. */
  readonly esperando: number;
  readonly eventos: readonly UnEventoDeLaCaja[];
  readonly peticiones: readonly {
    readonly id: string;
    readonly clase: 'requerimiento' | 'descarga';
    readonly referencia: string | null;
    readonly desde: string;
    readonly hasta: string;
    readonly pedidaEn: string;
    readonly resultado: string | null;
    readonly registros: number | null;
    readonly mensaje: string | null;
    readonly contestadaEn: string | null;
  }[];
}

const DEL_CODIGO = new Map<string, TipoDeEvento>(
  (Object.entries(TIPOS_DE_EVENTO) as [TipoDeEvento, string][]).map(([t, c]) => [c, t]),
);

export const comoVaSinEnvio = consulta<Record<string, never>, ComoVaSinEnvio>({
  nombre: 'como_va_sin_envio',
  entrada: z.object({}).strict(),
  exige: EXIGE,
  enElTpv: 'tambien',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const [empresa] = await contexto.sql<
      { modalidad: ComoVaSinEnvio['modalidad']; desde: string }[]
    >`
      select e.modalidad, to_json(e.modalidad_desde) #>> '{}' as desde
        from estook.local l join estook.empresa e on e.id = l.empresa_id
       where l.id = ${localId}::uuid
    `;
    const [caja] = await contexto.sql<
      { id: string; nombre: string; numero: string; desde: string }[]
    >`
      select c.id::text as id, t.nombre, c.numero_instalacion as numero,
             to_json(c.desde) #>> '{}' as desde
        from facturacion.caja_que_firma c join estook.terminal t on t.id = c.terminal_id
       where c.local_id = ${localId}::uuid and t.retirado_en is null
       order by c.desde desc limit 1
    `;
    const [certificado] =
      caja === undefined
        ? []
        : await contexto.sql<
            {
              nombre: string;
              emisor: string;
              hasta: string;
              estado: string | null;
              mirada_en: string | null;
            }[]
          >`
            select k.nombre, k.emisor, to_json(k.hasta) #>> '{}' as hasta, r.estado,
                   to_json(r.mirada_en) #>> '{}' as mirada_en
              from facturacion.certificado_de_la_caja k
              left join lateral (
                select x.estado, x.mirada_en from facturacion.revocacion_mirada x
                 where x.certificado_id = k.id order by x.mirada_en desc limit 1
              ) r on true
             where k.caja_id = ${caja.id}::uuid
             order by k.puesto_en desc limit 1
          `;
    const [cuenta] = await contexto.sql<
      { altas: number; anulaciones: number; ultima: string | null }[]
    >`
      select count(*) filter (where f.clase = 'alta')::int as altas,
             count(*) filter (where f.clase = 'anulacion')::int as anulaciones,
             to_json(max(f.subido_en)) #>> '{}' as ultima
        from facturacion.firma f join facturacion.caja_que_firma c on c.id = f.caja_id
       where c.local_id = ${localId}::uuid
    `;
    const [espera] = await contexto.sql<{ cuantos: number }[]>`
      select count(*)::int as cuantos from facturacion.documento d
       where d.local_id = ${localId}::uuid and d.modalidad = 'sin_envio'
         and not exists (select 1 from facturacion.firma f where f.documento_id = d.id and f.clase = 'alta')
    `;
    const eventos =
      caja === undefined
        ? []
        : await contexto.sql<{ orden: number; tipo: string; resumen: string; en: string }[]>`
            select orden::int as orden, tipo, resumen, to_json(generado_en) #>> '{}' as en
              from facturacion.evento_de_la_caja
             where caja_id = ${caja.id}::uuid
             order by orden desc limit 50
          `;
    const peticiones = await contexto.sql<
      {
        id: string;
        clase: 'requerimiento' | 'descarga';
        referencia: string | null;
        desde: string;
        hasta: string;
        pedida_en: string;
        resultado: string | null;
        registros: number | null;
        mensaje: string | null;
        contestada_en: string | null;
      }[]
    >`
      select p.id::text as id, p.clase, p.referencia, p.desde::text as desde, p.hasta::text as hasta,
             to_json(p.pedida_en) #>> '{}' as pedida_en, r.resultado, r.registros, r.mensaje,
             to_json(r.en) #>> '{}' as contestada_en
        from facturacion.peticion_a_la_caja p
        left join facturacion.respuesta_de_la_caja r on r.peticion_id = p.id
       where p.local_id = ${localId}::uuid
       order by p.pedida_en desc limit 20
    `;
    return {
      modalidad: empresa?.modalidad ?? 'verifactu',
      desde: empresa?.modalidad === 'sin_envio' ? empresa.desde : null,
      caja:
        caja === undefined
          ? null
          : { nombre: caja.nombre, numeroInstalacion: caja.numero, desde: caja.desde },
      certificado:
        certificado === undefined
          ? null
          : {
              nombre: certificado.nombre,
              emisor: certificado.emisor,
              hasta: certificado.hasta,
              revocacion:
                certificado.estado === null || certificado.mirada_en === null
                  ? null
                  : { estado: certificado.estado, en: certificado.mirada_en },
            },
      registros: {
        altas: cuenta?.altas ?? 0,
        anulaciones: cuenta?.anulaciones ?? 0,
        ultimaCopia: cuenta?.ultima ?? null,
      },
      esperando: espera?.cuantos ?? 0,
      eventos: eventos.flatMap((e) => {
        const tipo = DEL_CODIGO.get(e.tipo);
        return tipo === undefined
          ? []
          : [
              {
                orden: e.orden,
                tipo,
                nombre: NOMBRE_DEL_EVENTO[tipo],
                resumen: e.resumen,
                en: e.en,
              },
            ];
      }),
      peticiones: peticiones.map((p) => ({
        id: p.id,
        clase: p.clase,
        referencia: p.referencia,
        desde: p.desde,
        hasta: p.hasta,
        pedidaEn: p.pedida_en,
        resultado: p.resultado,
        registros: p.registros,
        mensaje: p.mensaje,
        contestadaEn: p.contestada_en,
      })),
    };
  },
});

export const pedirALaCaja = comando<
  {
    clase: 'requerimiento' | 'descarga';
    referencia?: string | undefined;
    desde: string;
    hasta: string;
  },
  { readonly id: string }
>({
  nombre: 'pedir_a_la_caja',
  entrada: z
    .object({
      clase: z.enum(['requerimiento', 'descarga']),
      referencia: z
        .string()
        .trim()
        .regex(/^[0-9A-Za-z]{1,18}$/)
        .optional(),
      desde: fecha,
      hasta: fecha,
    })
    .strict()
    .refine((e) => (e.clase === 'requerimiento') === (e.referencia !== undefined), {
      message: 'La referencia va solo con un requerimiento.',
    })
    .refine((e) => e.desde <= e.hasta, { message: 'El periodo va al revés.' }),
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const [fila] = await enLaBase(
      () => contexto.sql<{ id: string }[]>`
        select facturacion.pedir_a_la_caja(
          ${localId}::uuid, ${entrada.clase}, ${entrada.referencia ?? null},
          ${entrada.desde}::date, ${entrada.hasta}::date, ${contexto.ahora.toISOString()}::timestamptz
        )::text as id
      `,
    );
    if (fila === undefined) throw new Error('La petición no se guardó.');
    return { id: fila.id };
  },
});

export const laRespuestaDeLaCaja = consulta<
  { peticionId: string },
  { readonly resultado: string; readonly contenido: string | null; readonly mensaje: string | null }
>({
  nombre: 'la_respuesta_de_la_caja',
  entrada: z.object({ peticionId: z.string().uuid() }).strict(),
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const [fila] = await contexto.sql<
      { resultado: string; contenido: string | null; mensaje: string | null }[]
    >`
      select r.resultado, r.contenido, r.mensaje
        from facturacion.respuesta_de_la_caja r
        join facturacion.peticion_a_la_caja p on p.id = r.peticion_id
       where r.peticion_id = ${entrada.peticionId}::uuid and p.local_id = ${localId}::uuid
    `;
    if (fila === undefined) throw new FalloDeAplicacion('no_existe');
    return fila;
  },
});

/**
 * **Para comprobar las firmas en Estook** (preguntas frecuentes de la AEAT, «Firma»): las últimas
 * quinientas copias firmadas del local, en el orden de su cadena. Las comprueba el navegador con el
 * mismo motor que firma la caja: que cada huella sale igual, que cada una enlaza con la anterior y
 * que cada firma cuadra.
 */
export const lasFirmasParaComprobar = consulta<
  Record<string, never>,
  { readonly firmas: readonly string[] }
>({
  nombre: 'las_firmas_para_comprobar',
  entrada: z.object({}).strict(),
  exige: EXIGE,

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const filas = await contexto.sql<{ xml: string }[]>`
      select xml from (
        select f.xml, c.desde, f.orden
          from facturacion.firma f join facturacion.caja_que_firma c on c.id = f.caja_id
         where c.local_id = ${localId}::uuid
           and c.id = (select x.id from facturacion.caja_que_firma x
                        where x.local_id = ${localId}::uuid order by x.desde desc limit 1)
         order by f.orden desc limit 500
      ) ultimas
      order by orden
    `;
    return { firmas: filas.map((f) => f.xml) };
  },
});
