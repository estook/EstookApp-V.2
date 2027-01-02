import { z } from 'zod';
import {
  CAMINOS_DE_LA_IMPRESORA,
  IDIOMAS_DE_LA_IMPRESORA,
  TABLAS_DE_LETRAS,
  abrirElCajonEnPapel,
  elAncho,
  esPapelCompuesto,
  fechaEnElLocal,
  laPruebaEnPapel,
  leerElComo,
  type AnchoDelPapel,
  type CaminoDeLaImpresora,
  type ComoSeLeHabla,
  type TamanoDePegatina,
  type ElImpuestoDelLocal,
  type LaEmpresaEnElPapel,
  type PapelCompuesto,
  COMO_DE_SIEMPRE,
  IDIOMAS_DE_PEGATINAS,
  laEtiquetaDePrueba,
  lasPegatinasEnPapel,
  valeEseTamano,
} from '@estook/dominio';
import { elRelojYElFisco, elTipoDeRestauracion } from '../desviacion.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { elLocalDelServicio, laCuentaAbierta, losPlatos } from '../sala.ts';
import {
  cuandoEnElLocal,
  dejarEnLaCola,
  laComandaALaCola,
  laCuentaALaCola,
  laImpresoraDelPapel,
  loDelLocalParaImprimir,
  type DondeSale,
} from '../impresion.ts';
import { tocarElServicio } from '../al-segundo.ts';
import { elAparatoDeLaLlave, soloEnLaCaja } from './aparatos.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elLogoParaLaCaja, type ElLogoParaLaCaja } from '../el-logo-del-ticket.ts';
import { enUnPuntoDeGuardado } from '../punto-de-guardado.ts';

/**
 * **Imprimir y el cajón** (T5 · 1, decisión 0119; Anexo 6, 10.6 y 11.13).
 *
 * ── Ajustes del TPV › Impresoras y cajón, en la caja ─────────────────────────────
 *
 *   las_impresoras       las del local, sin su dirección (Anexo 6.8), y dónde sale cada cosa
 *   guardar_impresora    darla de alta o cambiarla: qué imprime, el cajón, la de reserva
 *   quitar_impresora     y lo suyo pendiente no sale
 *   imprimir_prueba      el papel de prueba, por la cola de siempre
 *   abrir_el_cajon       sin una venta, con motivo; queda en la auditoría
 *
 * ── En la sala ─────────────────────────────────────────────────────────────────
 *
 *   como_estan_las_impresoras  para la franja de «sin papel» y si la cocina es solo papel
 *   imprimir_la_cuenta         la precuenta, por la impresora de la caja
 *   reimprimir_la_comanda      lo ya mandado, otra vez, marcado «COPIA»
 *
 * ── La caja para Windows, con su llave y sin nadie dentro ──────────────────────
 *
 *   la_cola_de_la_caja          lo que tiene que imprimir, con la dirección de sus impresoras y
 *                               cómo se les habla (0179)
 *   apuntar_lo_impreso          cómo salió cada trabajo y cómo está cada impresora
 *   apuntar_la_direccion_nueva  la encontró en otra dirección por su huella (0179)
 */

const id = z.guid();
const llave = z.string().trim().min(20).max(200);
const IMPRIME = ['cocina', 'barra', 'caja', 'etiquetas'] as const;
const ESTADOS = ['lista', 'poco_papel', 'sin_papel', 'no_responde'] as const;

type EstadoDeLaImpresora = 'sin_saber' | (typeof ESTADOS)[number];
const CLASES = ['impresora', 'cajon'] as const;
type ClaseDeLaImpresora = (typeof CLASES)[number];

/**
 * **Dónde está, según por dónde va** (0179): en la red, «192.168.1.50:9100»; en el puerto serie,
 * «COM3»; por Windows o USB, el nombre de su cola; en OPOS, su nombre lógico. Nunca se enseña.
 */
const DIRECCION_EN_LA_RED = /^[0-9A-Za-z.:[\]_-]{3,120}$/;
const DIRECCION_EN_SERIE = /^COM\d{1,3}$/i;
// Sin caracteres de control (\u0000-\u001f y \u007f): el nombre de una cola de Windows lleva espacios.
// eslint-disable-next-line no-control-regex
const DIRECCION_CUALQUIERA = /^[^\u0000-\u001f\u007f]{2,120}$/;
const direccion = z.string().trim().regex(DIRECCION_CUALQUIERA);

function laDireccionVale(camino: CaminoDeLaImpresora, dir: string): boolean {
  if (camino === 'red') return DIRECCION_EN_LA_RED.test(dir);
  if (camino === 'serie') return DIRECCION_EN_SERIE.test(dir);
  return DIRECCION_CUALQUIERA.test(dir);
}

/** **Cómo se le habla**, como llega de la caja: lo que falte, como siempre (`leerElComo`). */
const como = z
  .object({
    idioma: z.enum(IDIOMAS_DE_LA_IMPRESORA).optional(),
    letras: z.enum(['texto', 'imagen']).optional(),
    tabla: z.enum(TABLAS_DE_LETRAS).optional(),
    cajon: z
      .object({
        patilla: z.enum(['2', '5', 'las_dos']).optional(),
        sensor: z.enum(['sin_saber', 'no_tiene', 'abierto_alto', 'abierto_bajo']).optional(),
      })
      .strict()
      .optional(),
    huella: z
      .object({
        mac: z.string().trim().max(20).optional(),
        usb: z
          .object({
            vid: z.string().trim().max(4),
            pid: z.string().trim().max(4),
            serie: z.string().trim().max(80).nullable(),
          })
          .strict()
          .optional(),
        bluetooth: z.string().trim().max(20).optional(),
      })
      .strict()
      .optional(),
    /** El tamaño de sus pegatinas (0238). Con él, solo saca etiquetas. */
    pegatina: z
      .object({ anchoMm: z.number(), altoMm: z.number() })
      .strict()
      .refine(valeEseTamano, 'Ese tamaño de pegatina no se puede imprimir.')
      .optional(),
  })
  .strict();

async function apuntar(
  contexto: Contexto,
  accion: string,
  impresoraId: string,
  localId: string,
  despues: Record<string, unknown>,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, ${accion}, 'impresora', ${impresoraId},
      ${localId}::uuid, null, ${JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

function laCajaDeLaSesion(contexto: Contexto): string {
  const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
  if (terminalId === null) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Las impresoras se dan de alta en la caja.',
    });
  }
  return terminalId;
}

// ═══ Ajustes del TPV › Impresoras y cajón ═════════════════════════════════════════

export interface ImpresoraDelLocal {
  readonly id: string;
  readonly nombre: string;
  readonly modelo: string | null;
  readonly anchoMm: AnchoDelPapel;
  /** Por dónde va (0179): se dice en palabras, nunca la dirección. */
  readonly camino: CaminoDeLaImpresora;
  /** Una impresora, o un cajón suelto que no imprime (0179). */
  readonly clase: ClaseDeLaImpresora;
  /** Si su cajón dice si está abierto (0179). */
  readonly cajonConSensor: boolean;
  /** La última vez que la caja la encontró en otra dirección (0179). */
  readonly direccionCambiadaEn: string | null;
  readonly imprime: readonly (typeof IMPRIME)[number][];
  readonly tieneCajon: boolean;
  /** El tamaño de sus pegatinas, si las saca (0238). */
  readonly pegatina: TamanoDePegatina | null;
  readonly reservaId: string | null;
  readonly estado: EstadoDeLaImpresora;
  readonly vistoEn: string | null;
  /** La caja que la imprime, por su nombre. */
  readonly laImprime: string;
  /** Si la imprime este mismo aparato. */
  readonly deEstaCaja: boolean;
}

export interface LasImpresoras {
  readonly impresoras: readonly ImpresoraDelLocal[];
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
}

interface FilaDeImpresora {
  id: string;
  nombre: string;
  modelo: string | null;
  ancho_mm: number;
  imprime: string[];
  tiene_cajon: boolean;
  reserva_id: string | null;
  estado: EstadoDeLaImpresora;
  visto_en: string | null;
  terminal_id: string;
  la_imprime: string | null;
  camino: CaminoDeLaImpresora;
  clase: ClaseDeLaImpresora;
  sensor: string | null;
  como: unknown;
  cambiada_en: string | null;
}

async function lasDelLocal(contexto: Contexto, localId: string): Promise<LasImpresoras> {
  // **Sin la dirección** (Anexo 6.8): solo la lee la caja que la imprime, con su llave.
  const [filas, local] = await Promise.all([
    contexto.sql<FilaDeImpresora[]>`
      select i.id::text as id, i.nombre, i.modelo, i.ancho_mm, i.imprime, i.tiene_cajon,
             i.reserva_id::text as reserva_id, i.estado,
             to_char(i.visto_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as visto_en,
             i.terminal_id::text as terminal_id, t.nombre as la_imprime,
             i.camino, i.clase, i.como -> 'cajon' ->> 'sensor' as sensor, i.como,
             to_char(i.direccion_cambiada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
               as cambiada_en
        from estook.impresora i
        left join estook.terminal t on t.id = i.terminal_id
       where i.local_id = ${localId}::uuid and i.retirada_en is null
       order by i.creada_en
    `,
    loDelLocalParaImprimir(contexto, localId),
  ]);
  if (local === null) throw new FalloDeAplicacion('local_ajeno');
  const estaCaja = contexto.sesion?.aparato?.terminalId ?? null;
  return {
    impresoras: filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      modelo: f.modelo,
      anchoMm: elAncho(f.ancho_mm),
      camino: f.camino,
      clase: f.clase,
      cajonConSensor: f.sensor === 'abierto_alto' || f.sensor === 'abierto_bajo',
      direccionCambiadaEn: f.cambiada_en,
      imprime: f.imprime.filter((i): i is (typeof IMPRIME)[number] =>
        (IMPRIME as readonly string[]).includes(i),
      ),
      tieneCajon: f.tiene_cajon,
      pegatina: leerElComo(f.como).pegatina ?? null,
      reservaId: f.reserva_id,
      estado: f.estado,
      vistoEn: f.visto_en,
      laImprime: f.la_imprime ?? 'Una caja',
      deEstaCaja: f.terminal_id === estaCaja,
    })),
    cocinaSaleEn: local.cocinaSaleEn,
    barraSaleEn: local.barraSaleEn,
  };
}

export const lasImpresoras = consulta<Record<string, never>, LasImpresoras>({
  nombre: 'las_impresoras',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    return lasDelLocal(contexto, elLocalDelServicio(contexto));
  },
});

export const entradaGuardarImpresora = z
  .object({
    impresora_id: id.optional(),
    nombre: z.string().trim().min(1).max(40),
    modelo: z.string().trim().max(80).nullable().optional(),
    // Como la encontró la caja (`laDireccionVale`). Al cambiar una, puede no venir.
    direccion: direccion.optional(),
    /** Por dónde va (0179). Sin decirlo, la red, como antes. */
    camino: z.enum(CAMINOS_DE_LA_IMPRESORA).optional(),
    clase: z.enum(CLASES).optional(),
    como: como.optional(),
    ancho_mm: z.union([z.literal(58), z.literal(76), z.literal(80)]).optional(),
    imprime: z.array(z.enum(IMPRIME)).max(4),
    /** Otro rollo en la misma impresora (0238): solo cambia el tamaño. */
    pegatina: z
      .object({ anchoMm: z.number(), altoMm: z.number() })
      .strict()
      .refine(valeEseTamano, 'Ese tamaño de pegatina no se puede imprimir.')
      .optional(),
    tiene_cajon: z.boolean().optional(),
    reserva_id: id.nullable().optional(),
  })
  .strict();

export const guardarImpresora = comando<z.infer<typeof entradaGuardarImpresora>, LasImpresoras>({
  nombre: 'guardar_impresora',
  entrada: entradaGuardarImpresora,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const terminalId = laCajaDeLaSesion(contexto);
    const clase = entrada.clase ?? 'impresora';
    // Un cajón suelto no imprime, y es un cajón (0179).
    const imprime = clase === 'cajon' ? [] : [...new Set(entrada.imprime)];
    const anchoMm = entrada.ancho_mm ?? 80;
    const tieneCajon = clase === 'cajon' ? true : (entrada.tiene_cajon ?? false);
    const elComo: ComoSeLeHabla | null =
      entrada.como === undefined ? null : leerElComo(entrada.como);
    if (
      entrada.direccion !== undefined &&
      !laDireccionVale(entrada.camino ?? 'red', entrada.direccion)
    ) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Esa dirección no vale: búscala desde la caja para Windows.',
      });
    }
    // Una impresora de pegatinas saca etiquetas y nada más: una comanda en ella no se leería.
    const comoQueda =
      elComo ??
      (entrada.impresora_id === undefined
        ? COMO_DE_SIEMPRE
        : leerElComo((await laImpresoraDelLocal(contexto, localId, entrada.impresora_id)).como));
    if (clase === 'impresora') {
      const esDePegatinas =
        comoQueda.pegatina !== undefined ||
        (IDIOMAS_DE_PEGATINAS as readonly string[]).includes(comoQueda.idioma);
      if (
        esDePegatinas !== imprime.includes('etiquetas') ||
        (esDePegatinas && imprime.length > 1)
      ) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['imprime'],
          porque:
            'Una impresora de pegatinas solo imprime etiquetas, y las etiquetas necesitan una.',
        });
      }
      if (esDePegatinas && comoQueda.pegatina === undefined) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['como'],
          porque: 'Falta el tamaño de las pegatinas.',
        });
      }
    }
    if (entrada.reserva_id !== undefined && entrada.reserva_id !== null) {
      if (entrada.reserva_id === entrada.impresora_id) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Una impresora no puede ser su propia reserva.',
        });
      }
      const reserva = await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.impresora
         where id = ${entrada.reserva_id}::uuid and local_id = ${localId}::uuid and retirada_en is null
      `;
      if (reserva.length === 0) throw new FalloDeAplicacion('no_existe');
    }
    const repetida = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.impresora
       where local_id = ${localId}::uuid and retirada_en is null
         and lower(btrim(nombre)) = lower(btrim(${entrada.nombre}))
         and id is distinct from ${entrada.impresora_id ?? null}::uuid
    `;
    if (repetida.length > 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['nombre'],
        porque: `Ya hay una impresora que se llama «${entrada.nombre}».`,
      });
    }

    let impresoraId = entrada.impresora_id ?? null;
    if (impresoraId === null) {
      if (entrada.direccion === undefined) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Búscala desde la caja para Windows: ella sabe dónde está.',
        });
      }
      const filas = await contexto.sql<{ id: string }[]>`
        insert into estook.impresora
          (local_id, terminal_id, nombre, modelo, direccion, ancho_mm, imprime, tiene_cajon,
           reserva_id, estado, visto_en, creada_por, creada_en, camino, clase, como)
        values (${localId}::uuid, ${terminalId}::uuid, ${entrada.nombre}, ${entrada.modelo ?? null},
                ${entrada.direccion}, ${anchoMm}, ${imprime}::text[], ${tieneCajon},
                ${entrada.reserva_id ?? null}::uuid, 'lista',
                ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz, ${entrada.camino ?? 'red'}, ${clase},
                ${JSON.stringify(elComo ?? {})}::text::jsonb)
        returning id::text as id
      `;
      impresoraId = filas[0]?.id ?? null;
      if (impresoraId === null) throw new FalloDeAplicacion('sin_permiso');
      await apuntar(contexto, 'dar_de_alta_impresora', impresoraId, localId, {
        nombre: entrada.nombre,
        imprime,
        tieneCajon,
        camino: entrada.camino ?? 'red',
        clase,
      });
    } else {
      const filas = await contexto.sql<{ id: string }[]>`
        update estook.impresora
           set nombre = ${entrada.nombre},
               modelo = coalesce(${entrada.modelo ?? null}, modelo),
               direccion = coalesce(${entrada.direccion ?? null}, direccion),
               -- Si la vuelve a encontrar otra caja, pasa a imprimirla esa.
               terminal_id = case when ${entrada.direccion ?? null}::text is null
                                  then terminal_id else ${terminalId}::uuid end,
               ancho_mm = ${anchoMm},
               imprime = ${imprime}::text[],
               tiene_cajon = ${tieneCajon},
               reserva_id = ${entrada.reserva_id ?? null}::uuid,
               camino = coalesce(${entrada.camino ?? null}, camino),
               clase = ${clase},
               como = coalesce(${elComo === null ? null : JSON.stringify(elComo)}::text::jsonb, como)
                      || ${JSON.stringify(entrada.pegatina === undefined ? {} : { pegatina: entrada.pegatina })}::text::jsonb,
               direccion_cambiada_en = case when ${entrada.direccion ?? null}::text is null
                                            then direccion_cambiada_en end
         where id = ${impresoraId}::uuid and local_id = ${localId}::uuid and retirada_en is null
        returning id::text as id
      `;
      if (filas.length === 0) throw new FalloDeAplicacion('no_existe');
      await apuntar(contexto, 'cambiar_impresora', impresoraId, localId, {
        nombre: entrada.nombre,
        imprime,
        tieneCajon,
      });
    }
    return lasDelLocal(contexto, localId);
  },
});

export const quitarImpresora = comando<{ impresora_id: string }, LasImpresoras>({
  nombre: 'quitar_impresora',
  entrada: z.object({ impresora_id: id }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const filas = await contexto.sql<{ nombre: string }[]>`
      update estook.impresora set retirada_en = ${contexto.ahora.toISOString()}::timestamptz
       where id = ${entrada.impresora_id}::uuid and local_id = ${localId}::uuid and retirada_en is null
      returning nombre
    `;
    if (filas.length === 0) throw new FalloDeAplicacion('no_existe');
    // Las que la tenían de reserva se quedan sin ella.
    await contexto.sql`
      update estook.impresora set reserva_id = null
       where local_id = ${localId}::uuid and reserva_id = ${entrada.impresora_id}::uuid
    `;
    await apuntar(contexto, 'quitar_impresora', entrada.impresora_id, localId, {
      nombre: filas[0]?.nombre ?? null,
    });
    return lasDelLocal(contexto, localId);
  },
});

async function laImpresoraDelLocal(
  contexto: Contexto,
  localId: string,
  impresoraId: string,
): Promise<{ nombre: string; imprime: string[]; tiene_cajon: boolean; como: unknown }> {
  const filas = await contexto.sql<
    { nombre: string; imprime: string[]; tiene_cajon: boolean; como: unknown }[]
  >`
    select nombre, imprime, tiene_cajon, como from estook.impresora
     where id = ${impresoraId}::uuid and local_id = ${localId}::uuid and retirada_en is null
  `;
  const fila = filas[0];
  if (fila === undefined) throw new FalloDeAplicacion('no_existe');
  return fila;
}

const NOMBRE_DE_LO_QUE_IMPRIME: Record<string, string> = {
  cocina: 'Cocina',
  barra: 'Barra',
  caja: 'Caja (la cuenta y el ticket)',
  etiquetas: 'Etiquetas de cocina',
};

export const imprimirPrueba = comando<{ impresora_id: string }, { trabajoId: string }>({
  nombre: 'imprimir_prueba',
  entrada: z.object({ impresora_id: id }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const [impresora, local] = await Promise.all([
      laImpresoraDelLocal(contexto, localId, entrada.impresora_id),
      loDelLocalParaImprimir(contexto, localId),
    ]);
    if (local === null) throw new FalloDeAplicacion('local_ajeno');
    const tamano = leerElComo(impresora.como).pegatina;
    const papel =
      tamano === undefined
        ? laPruebaEnPapel({
            local: local.nombre,
            impresora: impresora.nombre,
            cuando: cuandoEnElLocal(contexto.ahora, local.zonaHoraria),
            imprime: impresora.imprime.map((i) => NOMBRE_DE_LO_QUE_IMPRIME[i] ?? i),
          })
        : lasPegatinasEnPapel({
            escrita: laEtiquetaDePrueba(local.nombre, contexto.ahora, local.zonaHoraria),
            ...tamano,
            cuantas: 1,
          });
    const trabajoId = await dejarEnLaCola(
      contexto,
      localId,
      entrada.impresora_id,
      'prueba',
      papel,
      null,
    );
    return { trabajoId };
  },
});

/**
 * **Abrir el cajón sin una venta** (Anexo 10.6; Roles 1.12): con permiso y motivo, solo en la
 * caja (un comandero no abre un cajón aunque teclee el gerente), y queda quién y cuándo. Con el
 * cobro (T7), cada apertura sale también en el informe X y en el Z.
 */
export const abrirElCajon = comando<{ motivo: string }, { trabajoId: string }>({
  nombre: 'abrir_el_cajon',
  entrada: z.object({ motivo: z.string().trim().min(3).max(200) }).strict(),
  exige: 'accion.abrir_el_cajon',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const terminalId = laCajaDeLaSesion(contexto);
    // El cajón de esta caja está enchufado a una impresora que imprime esta caja.
    const filas = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.impresora
       where local_id = ${localId}::uuid and terminal_id = ${terminalId}::uuid
         and tiene_cajon and retirada_en is null
       -- Un cajón suelto (0179) es el de verdad: va antes que la impresora con su enchufe.
       order by (clase = 'cajon') desc, creada_en
       limit 1
    `;
    const impresoraId = filas[0]?.id;
    if (impresoraId === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esta caja no tiene ninguna impresora con el cajón enchufado.',
      });
    }
    const trabajoId = await dejarEnLaCola(
      contexto,
      localId,
      impresoraId,
      'cajon',
      abrirElCajonEnPapel(),
      null,
    );
    await apuntar(contexto, 'abrir_el_cajon', impresoraId, localId, {
      motivo: entrada.motivo,
      sinVenta: true,
    });
    return { trabajoId };
  },
});

// ═══ En la sala ═══════════════════════════════════════════════════════════════════

/** Lo que dice la cuenta sin impresora (0170): sale en papel, y dónde se añade. */
export const SIN_IMPRESORA_PARA_LA_CUENTA =
  'La cuenta sale en papel y no hay impresora para ella. Se añade en Ajustes del TPV › Impresoras y cajón, o se elige la de este aparato en Aparatos.';

export interface ComoEstanLasImpresoras {
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
  /** Si hay dónde imprimir la cuenta, y si lo de la cocina o la barra sale en papel. */
  readonly hayParaLaCuenta: boolean;
  readonly hayParaLaComanda: boolean;
  /** Lo que pide mirar ya: sin papel, sin responder, o con papeles que no salen. */
  readonly avisos: readonly {
    readonly impresora: string;
    readonly que: 'sin_papel' | 'no_responde' | 'no_sale';
    readonly sinSalir: number;
  }[];
}

/** A los cuántos segundos un papel que no sale es un aviso. */
const SIN_SALIR_SEGUNDOS = 30;

export const comoEstanLasImpresoras = consulta<Record<string, never>, ComoEstanLasImpresoras>({
  nombre: 'como_estan_las_impresoras',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const desde = new Date(contexto.ahora.getTime() - SIN_SALIR_SEGUNDOS * 1000).toISOString();
    const [local, filas, paraLaCuenta] = await Promise.all([
      loDelLocalParaImprimir(contexto, localId),
      contexto.sql<
        { nombre: string; estado: EstadoDeLaImpresora; imprime: string[]; sin_salir: number }[]
      >`
        select i.nombre, i.estado, i.imprime,
               (select count(*)::int from estook.trabajo_de_impresion t
                 where t.impresora_id = i.id and t.estado in ('pendiente', 'entregado')
                   and t.creado_en < ${desde}::timestamptz) as sin_salir
          from estook.impresora i
         where i.local_id = ${localId}::uuid and i.retirada_en is null
         order by i.creada_en
      `,
      laImpresoraDelPapel(contexto, localId),
    ]);
    if (local === null) throw new FalloDeAplicacion('local_ajeno');
    const imprimen = (que: string) => filas.some((f) => f.imprime.includes(que));
    return {
      cocinaSaleEn: local.cocinaSaleEn,
      barraSaleEn: local.barraSaleEn,
      // La del aparato cuenta (0170): un comandero con la suya saca ahí la cuenta.
      hayParaLaCuenta: paraLaCuenta !== null,
      hayParaLaComanda:
        (local.cocinaSaleEn !== 'pantalla' && imprimen('cocina')) ||
        (local.barraSaleEn !== 'pantalla' && imprimen('barra')),
      avisos: filas.flatMap((f): ComoEstanLasImpresoras['avisos'][number][] => {
        if (f.estado === 'sin_papel' || f.estado === 'no_responde') {
          return [{ impresora: f.nombre, que: f.estado, sinSalir: f.sin_salir }];
        }
        return f.sin_salir > 0
          ? [{ impresora: f.nombre, que: 'no_sale', sinSalir: f.sin_salir }]
          : [];
      }),
    };
  },
});

/**
 * **«Cuenta»** (T5 · 1, 0119; la 0169 y la 0170): **sale en papel** (Richi, 7-dic: «no se enseñan en
 * el dispositivo, se enseñan en papel»), por la impresora del aparato si tiene una, y si no, por la
 * de la caja. El botón está siempre (la 0169: esconderlo fue un fallo); **sin impresora lo dice**, y
 * dónde se añade. La cuenta en la pantalla de la 0169 se fue con la 0170.
 */
export const imprimirLaCuenta = comando<
  { cuenta_id: string },
  { trabajoId: string | null; impresora?: string }
>({
  nombre: 'imprimir_la_cuenta',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const impresora = await laImpresoraDelPapel(contexto, localId);
    if (impresora === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: SIN_IMPRESORA_PARA_LA_CUENTA,
      });
    }
    const trabajoId = await laCuentaALaCola(contexto, localId, cuenta.id, false, impresora.id);
    if (trabajoId === null) throw new FalloDeAplicacion('no_existe');
    return { trabajoId, impresora: impresora.nombre };
  },
});

export const reimprimirLaComanda = comando<{ cuenta_id: string }, { papeles: number }>({
  nombre: 'reimprimir_la_comanda',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const mandados = (await losPlatos(contexto, [entrada.cuenta_id])).filter(
      (l) => l.mandada_en !== null && l.quitada_en === null,
    );
    const papeles = await laComandaALaCola(contexto, localId, entrada.cuenta_id, {
      que: 'nueva',
      lineaIds: mandados.map((l) => l.id),
      copia: true,
    });
    if (papeles === 0) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'No hay nada mandado que salga en papel en esta mesa.',
      });
    }
    return { papeles };
  },
});

// ═══ La caja para Windows, con su llave ════════════════════════════════════════════

export interface TrabajoParaLaCaja {
  readonly id: string;
  readonly tipo: string;
  readonly papel: PapelCompuesto;
  readonly intentos: number;
  readonly impresora: ImpresoraDeLaCaja & { readonly nombre: string };
  /** Su reserva, si también la imprime esta caja. */
  readonly reserva: ImpresoraDeLaCaja | null;
}

/** Dónde está y cómo se le habla (0179): lo que necesita la caja para imprimirle. */
export interface ImpresoraDeLaCaja {
  readonly id: string;
  readonly direccion: string;
  readonly anchoMm: AnchoDelPapel;
  readonly camino: CaminoDeLaImpresora;
  readonly como: ComoSeLeHabla;
}

export interface LaColaDeLaCaja {
  readonly trabajos: readonly TrabajoParaLaCaja[];
  /** El tema al segundo de la caja: lo escucha para enterarse al momento. */
  readonly temaAlSegundo: string | null;
  /** Las impresoras que imprime, con su dirección, para mirar cómo están. */
  readonly impresoras: readonly (ImpresoraDeLaCaja & {
    readonly nombre: string;
    readonly tieneCajon: boolean;
    readonly clase: ClaseDeLaImpresora;
  })[];
  /**
   * **Para hacer de centro sin internet** (T5 · 2 · 2, 0123): los aparatos del local a los que
   * contesta, a qué impresora va cada cosa y si la cocina y la barra trabajan en papel. La caja
   * lo guarda en su disco con internet para tenerlo cuando falte.
   */
  readonly elCentro?: LoQueSabeElCentro;
  /** El logo del ticket, solo si no es el que ya tiene esa caja (0280). Desde la 1.20.0. */
  readonly logo?: ElLogoParaLaCaja;
}

export interface LoQueSabeElCentro {
  /** La propia caja: su pantalla también le habla, por dentro. */
  readonly caja: string;
  readonly aparatos: readonly string[];
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
  readonly impresoras: readonly {
    readonly direccion: string;
    readonly anchoMm: AnchoDelPapel;
    readonly imprime: readonly string[];
    readonly camino: CaminoDeLaImpresora;
    readonly como: ComoSeLeHabla;
    /** El cajón, aunque no imprima (un cajón suelto, 0179). */
    readonly tieneCajon: boolean;
  }[];
  /**
   * **Para el justificante de lo cobrado sin internet** (M20C · 2, 0157): quién lo emite, como en el
   * ticket, y el impuesto de la restauración del local. Nulo si el local aún no factura con Estook:
   * entonces tampoco se cobra sin internet.
   */
  readonly elJustificante: {
    readonly empresa: LaEmpresaEnElPapel;
    readonly impuesto: ElImpuestoDelLocal | null;
    readonly pruebas: boolean;
  } | null;
}

/**
 * Lo que lleva el justificante sin internet, **igual que la copia de la empresa del ticket**
 * (`preparar_el_documento`, 0116): el nombre comercial, la razón social, el NIF y el domicilio.
 */
async function loDelJustificante(
  contexto: Contexto,
  localId: string,
): Promise<LoQueSabeElCentro['elJustificante']> {
  const filas = await contexto.sql<
    {
      local: string;
      nombre: string;
      nif: string;
      domicilio: string;
      entorno: string;
      modalidad: string;
    }[]
  >`
    select coalesce(nullif(btrim(e.nombre_comercial), ''), l.nombre) as local, e.nombre, e.nif,
           e.calle || ' ' || e.numero || ', ' || e.codigo_postal || ' ' || e.municipio as domicilio,
           e.entorno, e.modalidad
      from estook.local l join estook.empresa e on e.id = l.empresa_id
     where l.id = ${localId}::uuid
  `;
  const e = filas[0];
  // Sin envío (0158) también: sin internet se da el justificante, y el ticket lo firma la caja al volver.
  if (e === undefined) return null;
  const fisco = await elRelojYElFisco(contexto, localId);
  const tipo = await elTipoDeRestauracion(
    contexto,
    fisco,
    fechaEnElLocal(contexto.ahora, fisco.zonaHoraria),
  );
  return {
    empresa: { local: e.local, nombre: e.nombre, nif: e.nif, domicilio: e.domicilio },
    impuesto:
      tipo === null ? null : { regimen: fisco.regimen as ElImpuestoDelLocal['regimen'], tipo },
    pruebas: e.entorno === 'pruebas',
  };
}

/** Lo que la caja necesita saber para hacer de centro sin internet (0123). */
async function loQueSabeElCentro(
  contexto: Contexto,
  cajaId: string,
  localId: string,
): Promise<LoQueSabeElCentro> {
  return enNombreDelSistema(contexto, async () => {
    const [aparatos, local, impresoras, elJustificante] = await Promise.all([
      contexto.sql<{ id: string }[]>`
        select id::text as id from estook.terminal
         where local_id = ${localId}::uuid and retirado_en is null and id <> ${cajaId}::uuid
           -- El móvil de reparto está en la calle, y no habla con la caja (0256).
           and funcion not in ('fichar', 'appcc', 'reparto')
      `,
      loDelLocalParaImprimir(contexto, localId),
      contexto.sql<
        {
          direccion: string;
          ancho_mm: number;
          imprime: string[];
          camino: CaminoDeLaImpresora;
          como: unknown;
          tiene_cajon: boolean;
        }[]
      >`
        select direccion, ancho_mm, imprime, camino, como, tiene_cajon
          from estook.las_impresoras_del_centro(${cajaId}::uuid)
      `,
      loDelJustificante(contexto, localId),
    ]);
    return {
      caja: cajaId,
      aparatos: aparatos.map((a) => a.id),
      cocinaSaleEn: local?.cocinaSaleEn ?? 'pantalla',
      barraSaleEn: local?.barraSaleEn ?? 'pantalla',
      impresoras: impresoras.map((i) => ({
        direccion: i.direccion,
        anchoMm: elAncho(i.ancho_mm),
        imprime: i.imprime,
        camino: i.camino,
        como: leerElComo(i.como),
        tieneCajon: i.tiene_cajon,
      })),
      elJustificante,
    };
  });
}

/** El logo del ticket en su propio punto de guardado: lo que falle aquí no toca la cola. */
async function elLogoSinParar(
  contexto: Contexto,
  localId: string,
  laQueTiene: string | null,
): Promise<ElLogoParaLaCaja | undefined> {
  try {
    return await enUnPuntoDeGuardado(contexto, (aparte) =>
      enNombreDelSistema(aparte, () => elLogoParaLaCaja(aparte, localId, laQueTiene)),
    );
  } catch {
    return undefined;
  }
}

async function laCajaDeLaLlave(contexto: Contexto, laLlave: string) {
  const aparato = await elAparatoDeLaLlave(contexto, laLlave);
  if (aparato.funcion !== 'caja') {
    throw new FalloDeAplicacion('sin_permiso', { porque: 'Imprime la caja.' });
  }
  return aparato;
}

export const laColaDeLaCaja = comando<
  { llave: string; papeles?: number | undefined; logo?: string | null | undefined },
  LaColaDeLaCaja
>({
  nombre: 'la_cola_de_la_caja',
  // `papeles`: la versión de papel más alta que sabe imprimir esa caja. La 1.3.0 dice 2 (el QR
  // tributario, 0136); una de antes no dice nada, y es la 1.
  // `logo`: la versión del logo del ticket que tiene, o nula si ninguna (0280). Una de antes de la 1.20.0 no dice
  // nada, y no se le manda.
  entrada: z
    .object({
      llave,
      papeles: z.number().int().min(1).max(9).optional(),
      logo: z.string().trim().max(40).nullable().optional(),
    })
    .strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const caja = await laCajaDeLaLlave(contexto, entrada.llave);
    const [filas, impresoras, elCentro] = await Promise.all([
      contexto.sql<
        {
          trabajo_id: string;
          tipo: string;
          papel: unknown;
          intentos: number;
          impresora_id: string;
          impresora: string;
          direccion: string;
          ancho_mm: number;
          reserva_id: string | null;
          reserva_direccion: string | null;
          reserva_ancho_mm: number | null;
          camino: CaminoDeLaImpresora;
          como: unknown;
          reserva_camino: CaminoDeLaImpresora | null;
          reserva_como: unknown;
        }[]
      >`
        select trabajo_id::text as trabajo_id, tipo, papel, intentos, impresora_id::text as impresora_id,
               impresora, direccion, ancho_mm, reserva_id::text as reserva_id, reserva_direccion,
               reserva_ancho_mm, camino, como, reserva_camino, reserva_como
          from estook.la_cola_de_la_caja(${caja.terminalId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      `,
      contexto.sql<
        {
          id: string;
          nombre: string;
          direccion: string;
          camino: CaminoDeLaImpresora;
          como: unknown;
          ancho_mm: number;
          tiene_cajon: boolean;
          clase: ClaseDeLaImpresora;
        }[]
      >`
        select impresora_id::text as id, impresora as nombre, direccion, camino, como, ancho_mm,
               tiene_cajon, clase
          from estook.las_impresoras_de_la_caja(${caja.terminalId}::uuid)
      `,
      loQueSabeElCentro(contexto, caja.terminalId, caja.localId),
    ]);
    // **Si falla, la cola sale igual**: un logo no para un ticket.
    const logo =
      entrada.logo === undefined
        ? undefined
        : await elLogoSinParar(contexto, caja.localId, entrada.logo);
    return {
      ...(logo === undefined ? {} : { logo }),
      temaAlSegundo: caja.temaAlSegundo,
      impresoras: impresoras.map((i) => ({
        id: i.id,
        nombre: i.nombre,
        direccion: i.direccion,
        anchoMm: elAncho(i.ancho_mm),
        camino: i.camino,
        como: leerElComo(i.como),
        tieneCajon: i.tiene_cajon,
        clase: i.clase,
      })),
      elCentro,
      trabajos: filas.flatMap((f) => {
        // Lo que no es un papel que se sabe imprimir no se manda: se queda y se ve que no sale.
        if (!esPapelCompuesto(f.papel)) return [];
        // Ni uno con QR a una caja que no lo sabe imprimir (0136): se rompería a medias y
        // pararía lo demás. Como lo que no es un papel: vuelve a la cola cada minuto y, a los
        // cinco intentos, queda «No salió», que se ve. Con la 1.3.0 sale.
        if (f.papel.version > (entrada.papeles ?? 1)) return [];
        return [
          {
            id: f.trabajo_id,
            tipo: f.tipo,
            papel: f.papel,
            intentos: f.intentos,
            impresora: {
              id: f.impresora_id,
              nombre: f.impresora,
              direccion: f.direccion,
              anchoMm: elAncho(f.ancho_mm),
              camino: f.camino,
              como: leerElComo(f.como),
            },
            reserva:
              f.reserva_id === null || f.reserva_direccion === null
                ? null
                : {
                    id: f.reserva_id,
                    direccion: f.reserva_direccion,
                    anchoMm: elAncho(f.reserva_ancho_mm ?? 80),
                    camino: f.reserva_camino ?? 'red',
                    como: leerElComo(f.reserva_como),
                  },
          },
        ];
      }),
    };
  },
});

export const entradaApuntarLoImpreso = z
  .object({
    llave,
    trabajos: z
      .array(
        z
          .object({
            id,
            salio: z.boolean(),
            por_la_reserva: z.boolean().optional(),
            error: z.string().trim().max(300).nullable().optional(),
          })
          .strict(),
      )
      .max(100),
    impresoras: z
      .array(z.object({ id, estado: z.enum(ESTADOS) }).strict())
      .max(50)
      .optional(),
  })
  .strict();

export const apuntarLoImpreso = comando<
  z.infer<typeof entradaApuntarLoImpreso>,
  { apuntados: number }
>({
  nombre: 'apuntar_lo_impreso',
  entrada: entradaApuntarLoImpreso,
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const caja = await laCajaDeLaLlave(contexto, entrada.llave);
    const ahora = contexto.ahora.toISOString();
    let apuntados = 0;
    for (const t of entrada.trabajos) {
      const filas = await contexto.sql<{ apuntado: boolean }[]>`
        select estook.apuntar_lo_impreso(
          ${caja.terminalId}::uuid, ${t.id}::uuid, ${t.salio}, ${t.por_la_reserva ?? false},
          ${t.error ?? null}, ${ahora}::timestamptz
        ) as apuntado
      `;
      if (filas[0]?.apuntado === true) apuntados += 1;
    }
    const impresoras = entrada.impresoras ?? [];
    for (const i of impresoras) {
      await contexto.sql`
        select estook.apuntar_como_esta_la_impresora(
          ${caja.terminalId}::uuid, ${i.id}::uuid, ${i.estado}, ${ahora}::timestamptz
        )
      `;
    }
    // Si algo no sale, la sala lo ve al momento en su franja.
    const algoNoSale =
      entrada.trabajos.some((t) => !t.salio) ||
      impresoras.some((i) => i.estado === 'sin_papel' || i.estado === 'no_responde');
    if (algoNoSale) await tocarElServicio(contexto, caja.localId);
    return { apuntados };
  },
});

/**
 * **La encontró en otra dirección** (0179): el router le cambió la IP, o se enchufó en otro USB, y la
 * caja la ha vuelto a encontrar por su huella (la MAC, o el USB por fabricante, modelo y serie). Solo una
 * impresora de esa caja, del mismo camino; Ajustes lo dice («Se volvió a encontrar sola»).
 */
export const apuntarLaDireccionNueva = comando<
  { llave: string; impresora_id: string; direccion: string },
  { cambiada: boolean }
>({
  nombre: 'apuntar_la_direccion_nueva',
  entrada: z.object({ llave, impresora_id: id, direccion }).strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const caja = await laCajaDeLaLlave(contexto, entrada.llave);
    const camino = await contexto.sql<{ camino: CaminoDeLaImpresora }[]>`
      select camino from estook.las_impresoras_de_la_caja(${caja.terminalId}::uuid)
       where impresora_id = ${entrada.impresora_id}::uuid
    `;
    const suCamino = camino[0]?.camino;
    if (suCamino === undefined) throw new FalloDeAplicacion('no_existe');
    if (!laDireccionVale(suCamino, entrada.direccion)) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Esa dirección no vale.' });
    }
    const filas = await contexto.sql<{ cambiada: boolean }[]>`
      select estook.apuntar_la_direccion_nueva(
        ${caja.terminalId}::uuid, ${entrada.impresora_id}::uuid, ${entrada.direccion},
        ${contexto.ahora.toISOString()}::timestamptz
      ) as cambiada
    `;
    const cambiada = filas[0]?.cambiada === true;
    if (cambiada) await tocarElServicio(contexto, caja.localId);
    return { cambiada };
  },
});
