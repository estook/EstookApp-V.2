import { z } from 'zod';
import {
  REDONDEOS_EN_LA_PLATAFORMA,
  elHorarioEsValido,
  juntarPorElNombre,
  type CambioEnLaPlataforma,
  type HorarioDeLaSemana,
  type Juntado,
  type LaReglaDelPrecio,
} from '@estook/dominio';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elLocalDeLaCarta } from '../consultas/mi-carta.ts';
import { comoLista } from '../listas.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elLocalDelServicio } from '../sala.ts';
import { tocarElServicio } from '../al-segundo.ts';
import { elTokenDeEstook, laTiendaDeUber } from '../uber-eats.ts';
import {
  CANAL_DE_UBER,
  elHorarioDeGoogleDelLocal,
  elHorarioEnUber,
  guardarLaCartaEnUber,
  hayCartaEnUberEnLaBase,
  laCartaEnUberGuardada,
  prepararLaCarta,
  siUberNoDeja,
  subirElHorarioAUber,
  subirLaCartaAUber,
  unaSubidaCadaVez,
  type ElHorarioEnUber,
  type SeccionEnUber,
} from '../la-carta-en-uber.ts';
import { crearPlatos, crearSeccion } from './la-carta.ts';

/**
 * **Carta online › Uber Eats** (M29 · 2; decisión 0190, apartados 4 y 8; la 0192).
 *
 *   la_carta_en_uber             la lista: cada plato, su precio en Uber, lo que te queda y cómo está
 *   la_carta_que_hay_en_uber     la primera vez: la carta que ya hay en Uber, junta con la de Estook
 *   empezar_la_carta_en_uber     «Traer N platos» o «Empezar de cero»
 *   poner_platos_en_uber         las casillas de «Elegir platos» (0265): uno, o una sección entera
 *   guardar_la_regla_de_uber     «+ 15 % · a 0,10 €»
 *   subir_la_carta_a_uber        «Subir ahora»: la carta entera
 *   guardar_el_horario_de_uber   Estook TPV › Integraciones › Horario en Uber: guarda y sube solo
 *
 * El precio fijo de un plato es el de siempre (`cambiar_plato` con `precios.uber_eats`). Lo agotado
 * va solo, al marcarlo (`marcar_agotado`).
 */

const platoId = z.guid();

/** Uber conectado y la 0168 en la base; si no, el fallo que se enseña. */
async function laTiendaParaLaCarta(contexto: Contexto, localId: string) {
  if (!(await hayCartaEnUberEnLaBase(contexto))) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'La carta de Uber Eats todavía no está abierta en Estook.',
    });
  }
  const tienda = await laTiendaDeUber(contexto, localId);
  if ((contexto.uber ?? null) === null || tienda === null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Uber Eats no está conectado: conéctalo en Estook TPV › Ajustes › Integraciones.',
    });
  }
  return tienda;
}

async function anotarEnElLocal(
  contexto: Contexto,
  accion: string,
  localId: string,
  despues: unknown,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, ${accion}, 'local', ${localId},
      ${localId}::uuid, null, ${JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

// ═══ La lista ═════════════════════════════════════════════════════════════════

export interface LaCartaEnUber {
  /** Uber conectado (y la 0168 en la base): sin eso, la pestaña no sale. */
  readonly conectada: boolean;
  readonly tienda: { readonly nombre: string; readonly conectadaEn: string } | null;
  /** La primera vez ya se hizo (traída o desde cero): si no, se ofrece traer la carta de Uber. */
  readonly empezada: boolean;
  readonly regla: LaReglaDelPrecio;
  /** La comisión de Uber en % (Estook TPV › Integraciones). */
  readonly comision: number | null;
  /** El envase de Uber, en céntimos: sale de «te quedan». */
  readonly envase: number | null;
  readonly horario: ElHorarioEnUber | null;
  readonly subida: { readonly en: string; readonly por: string | null } | null;
  readonly secciones: readonly SeccionEnUber[];
  readonly cambios: readonly CambioEnLaPlataforma[];
}

const SIN_CONECTAR: LaCartaEnUber = {
  conectada: false,
  tienda: null,
  empezada: false,
  regla: { porcentaje: 0, redondeo: 10 },
  comision: null,
  envase: null,
  horario: null,
  subida: null,
  secciones: [],
  cambios: [],
};

export const laCartaEnUber = consulta<Record<string, never>, LaCartaEnUber>({
  nombre: 'la_carta_en_uber',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.carta',

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    if ((contexto.uber ?? null) === null || !(await hayCartaEnUberEnLaBase(contexto))) {
      return SIN_CONECTAR;
    }
    const tienda = await laTiendaDeUber(contexto, localId);
    if (tienda === null) return SIN_CONECTAR;
    const carta = await prepararLaCarta(contexto, localId);
    return {
      conectada: true,
      tienda: { nombre: tienda.nombre, conectadaEn: tienda.conectadaEn },
      empezada: carta.guardada.empezadaEn !== null || carta.guardada.subidaEn !== null,
      regla: carta.guardada.regla,
      comision: carta.comision,
      envase: carta.envase,
      horario: carta.horario,
      subida:
        carta.guardada.subidaEn === null
          ? null
          : { en: carta.guardada.subidaEn, por: carta.guardada.subidaPor },
      secciones: carta.secciones,
      cambios: carta.cambios,
    };
  },
});

// ═══ La primera vez ═══════════════════════════════════════════════════════════

export interface LaCartaQueHayEnUber {
  readonly platos: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly seccion: string | null;
    readonly precio: number | null;
    readonly platoId: string | null;
    readonly como: Juntado['como'];
  }[];
  /** Los platos de Estook, para elegir con cuál va uno dudoso. */
  readonly deEstook: readonly { readonly id: string; readonly nombre: string }[];
}

export const laCartaQueHayEnUber = consulta<Record<string, never>, LaCartaQueHayEnUber>({
  nombre: 'la_carta_que_hay_en_uber',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.carta',

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    const tienda = await laTiendaParaLaCarta(contexto, localId);
    const uber = contexto.uber;
    if (uber === undefined || uber === null) return { platos: [], deEstook: [] };
    const token = await elTokenDeEstook(contexto, uber);
    let deUber: Awaited<ReturnType<typeof uber.traerLaCarta>> = [];
    try {
      deUber = await uber.traerLaCarta(token, tienda.tiendaId);
    } catch (fallo) {
      siUberNoDeja(contexto, fallo, 'leer la carta');
    }
    const deEstook = await contexto.sql<{ id: string; nombre: string }[]>`
      select id::text as id, nombre from estook.plato
       where local_id = ${localId}::uuid and activo and en_la_carta
       order by nombre
    `;
    const juntados = juntarPorElNombre(deUber, deEstook);
    return {
      platos: deUber.map((p, i) => ({
        id: p.id,
        nombre: p.nombre,
        seccion: p.seccion,
        precio: p.precio,
        platoId: juntados[i]?.platoId ?? null,
        como: juntados[i]?.como ?? 'nuevo',
      })),
      deEstook,
    };
  },
});

/** Marca, o desmarca, platos de este local en Uber. Los que no son suyos no se tocan. */
async function losQueVanAUber(
  contexto: Contexto,
  localId: string,
  platos: readonly string[],
  va: boolean,
): Promise<number> {
  if (platos.length === 0) return 0;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ plato_id: string }[]>`
      insert into estook.plato_en_plataforma (plato_id, canal, local_id, va)
      select p.id, ${CANAL_DE_UBER}, p.local_id, ${va}::boolean from estook.plato p
       where p.local_id = ${localId}::uuid and p.id = any (${comoLista(platos)}::text::uuid[])
      on conflict (plato_id, canal) do update set va = excluded.va
       where estook.plato_en_plataforma.va is distinct from excluded.va
      returning plato_id::text as plato_id
    `,
  );
  return filas.length;
}

export const entradaEmpezarLaCartaEnUber = z
  .object({
    de: z.enum(['plataforma', 'cero']),
    platos: z
      .array(
        z
          .object({
            nombre: z.string().trim().min(1).max(120),
            seccion: z.string().trim().min(1).max(80).nullable(),
            precio: z.number().int().min(0).max(100_000_000).nullable(),
            /** El plato de Estook con el que va; nulo, se crea. */
            plato_id: platoId.nullable(),
          })
          .strict(),
      )
      .max(500)
      .default([]),
  })
  .strict();

export type EntradaEmpezarLaCartaEnUber = z.input<typeof entradaEmpezarLaCartaEnUber>;

/**
 * **«Traer N platos»** (0190, apartado 5, punto 4): cada plato de Uber queda con su plato de Estook
 * y **su precio de Uber, fijo** (los de sala no cambian); lo que no está en Estook se crea, sin
 * precio de sala; y lo de Estook que no estaba en Uber queda «Fuera». **«Empezar de cero»**: todo lo
 * de la carta va, con la regla.
 */
export const empezarLaCartaEnUber = comando<
  EntradaEmpezarLaCartaEnUber,
  { juntados: number; creados: number; fuera: number }
>({
  nombre: 'empezar_la_carta_en_uber',
  noEnGestion: true,
  entrada: entradaEmpezarLaCartaEnUber,
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaCarta(contexto);
    await laTiendaParaLaCarta(contexto, localId);
    const platos = entrada.platos ?? [];
    let juntados = 0;
    let creados = 0;
    let fuera = 0;

    if (entrada.de === 'plataforma') {
      const deEstook = await contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.plato
         where local_id = ${localId}::uuid and activo and en_la_carta
      `;
      const usados = new Set<string>();
      for (const p of platos) {
        let id = p.plato_id;
        if (id !== null && !deEstook.some((e) => e.id === id)) {
          throw new FalloDeAplicacion('no_existe', {
            porque: `«${p.nombre}» se junta con un plato que no está en tu carta.`,
          });
        }
        if (id === null) {
          // Se crea en Estook, en la sección del mismo nombre que en Uber: la que ya hay, o una nueva
          // (`crear_seccion` devuelve la que existe con ese nombre). Sin sección en Uber, sin sección.
          const seccion =
            p.seccion === null
              ? null
              : (await crearSeccion.ejecutar(contexto, { nombre: p.seccion })).seccionId;
          const hecho = await crearPlatos.ejecutar(contexto, {
            seccion_id: seccion,
            platos: [{ nombre: p.nombre }],
          });
          id = hecho.creados[0]?.platoId ?? hecho.recuperados[0]?.platoId ?? null;
          if (id === null) {
            const ya = await contexto.sql<{ id: string }[]>`
              select id::text as id from estook.plato
               where local_id = ${localId}::uuid
                 and estook.sin_acentos(nombre) = estook.sin_acentos(${p.nombre})
            `;
            id = ya[0]?.id ?? null;
          } else {
            creados += 1;
          }
          if (id === null) continue;
        } else {
          juntados += 1;
        }
        if (usados.has(id)) continue;
        usados.add(id);
        // Su precio de Uber se queda como el precio fijo del plato en Uber.
        if (p.precio !== null) {
          await contexto.sql`
            insert into estook.precio_de_plato (plato_id, canal, precio_centimos, actualizado_por)
            values (${id}::uuid, 'uber_eats', ${p.precio}, ${contexto.personaId}::uuid)
            on conflict (plato_id, canal) do update
               set precio_centimos = excluded.precio_centimos,
                   actualizado_por = excluded.actualizado_por, actualizado_en = now()
          `;
        }
      }
      // Lo de Estook que no estaba en Uber, fuera: la carta de Uber sigue como estaba.
      const sinUber = deEstook.filter((e) => !usados.has(e.id));
      await losQueVanAUber(contexto, localId, [...usados], true);
      await enNombreDelSistema(contexto, async () => {
        for (const e of sinUber) {
          await contexto.sql`
            insert into estook.plato_en_plataforma (plato_id, canal, local_id, va)
            values (${e.id}::uuid, ${CANAL_DE_UBER}, ${localId}::uuid, false)
            on conflict (plato_id, canal) do update set va = false
          `;
        }
      });
      fuera = sinUber.length;
    } else {
      // «Empezar de cero»: va toda la carta de hoy. Lo que se cree después, cuando se marque (0265).
      const deLaCarta = await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.plato
         where local_id = ${localId}::uuid and activo and en_la_carta
      `;
      await losQueVanAUber(
        contexto,
        localId,
        deLaCarta.map((p) => p.id),
        true,
      );
    }

    await guardarLaCartaEnUber(contexto, localId, { empezadaDe: entrada.de });
    await anotarEnElLocal(contexto, 'empezar_la_carta_en_uber', localId, {
      de: entrada.de,
      juntados,
      creados,
      fuera,
    });
    return { juntados, creados, fuera };
  },
});

// ═══ Lo que va y a cuánto ═════════════════════════════════════════════════════

/** Las casillas de «Elegir platos» en la columna de Uber Eats (0265): un plato, o una sección entera. */
export const ponerPlatosEnUber = comando<
  { platos: readonly string[]; va: boolean },
  { cambiados: number }
>({
  nombre: 'poner_platos_en_uber',
  noEnGestion: true,
  entrada: z.object({ platos: z.array(platoId).min(1).max(1000), va: z.boolean() }).strict(),
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaCarta(contexto);
    await laTiendaParaLaCarta(contexto, localId);
    const cambiados = await losQueVanAUber(contexto, localId, entrada.platos, entrada.va);
    if (cambiados > 0) {
      await anotarEnElLocal(contexto, entrada.va ? 'poner_en_uber' : 'quitar_de_uber', localId, {
        platos: cambiados,
      });
    }
    return { cambiados };
  },
});

export const entradaGuardarLaReglaDeUber = z
  .object({
    porcentaje: z.number().min(0).max(100),
    redondeo: z.union([z.literal(10), z.literal(50), z.literal(100)]),
  })
  .strict();

export const guardarLaReglaDeUber = comando<
  z.infer<typeof entradaGuardarLaReglaDeUber>,
  LaReglaDelPrecio
>({
  nombre: 'guardar_la_regla_de_uber',
  noEnGestion: true,
  entrada: entradaGuardarLaReglaDeUber,
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaCarta(contexto);
    await laTiendaParaLaCarta(contexto, localId);
    const regla: LaReglaDelPrecio = {
      // Con dos decimales, como la columna (no es dinero: es el tanto por ciento).
      porcentaje: Number(entrada.porcentaje.toFixed(2)),
      redondeo: REDONDEOS_EN_LA_PLATAFORMA.find((r) => r === entrada.redondeo) ?? 10,
    };
    await guardarLaCartaEnUber(contexto, localId, { regla });
    await anotarEnElLocal(contexto, 'cambiar_la_regla_de_uber', localId, regla);
    return regla;
  },
});

// ═══ Subir ════════════════════════════════════════════════════════════════════

export const subirLaCartaAUberComando = comando<
  Record<string, never>,
  { platos: number; cambios: number }
>({
  nombre: 'subir_la_carta_a_uber',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.carta',

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    await laTiendaParaLaCarta(contexto, localId);
    const hecho = await subirLaCartaAUber(contexto, localId);
    await anotarEnElLocal(contexto, 'subir_la_carta_a_uber', localId, hecho);
    return hecho;
  },
});

// ═══ El horario (Estook TPV › Integraciones) ═════════════════════════════════

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const entradaGuardarElHorarioDeUber = z
  .object({
    de_google: z.boolean(),
    /** Los siete días, del lunes al domingo; cada uno, hasta dos turnos. Nulo: se queda el que hay. */
    horario: z
      .array(z.array(z.object({ abre: hora, cierra: hora }).strict()).max(2))
      .length(7)
      .nullable(),
  })
  .strict();

/**
 * **«Guardar» en el horario de Uber** (0199, parte 2): se guarda en Estook y **sube solo**, cambiando
 * en Uber el horario y nada más de la carta. Sin la carta subida todavía, se guarda y va con la
 * primera. Si Uber falla, **lo guardado se queda** y `noHaSubido` dice por qué; «Reintentar» es este
 * mismo comando, con lo mismo.
 */
export const guardarElHorarioDeUber = comando<
  z.infer<typeof entradaGuardarElHorarioDeUber>,
  ElHorarioEnUber & { readonly noHaSubido: string | null }
>({
  nombre: 'guardar_el_horario_de_uber',
  entrada: entradaGuardarElHorarioDeUber,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    await laTiendaParaLaCarta(contexto, localId);
    const horario: HorarioDeLaSemana | null = entrada.horario;
    if (horario !== null && !elHorarioEsValido(horario)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['horario'],
        porque: 'Cada turno abre y cierra a una hora distinta.',
      });
    }
    await unaSubidaCadaVez(contexto, localId);
    const google = await elHorarioDeGoogleDelLocal(contexto, localId);
    if (entrada.de_google && !google.hayFicha) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Tu local no está en Google: ponlo en Estook › Ajustes › Tu local.',
      });
    }
    const antes = await laCartaEnUberGuardada(contexto, localId);
    if (!entrada.de_google && horario === null && antes.horario === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['horario'],
        porque: 'Pon el horario de cada día.',
      });
    }
    await guardarLaCartaEnUber(contexto, localId, {
      horario: { deGoogle: entrada.de_google, propio: horario },
    });
    await anotarEnElLocal(contexto, 'cambiar_el_horario_de_uber', localId, {
      de_google: entrada.de_google,
      horario,
    });
    const noHaSubido = await subirElHorarioAUber(contexto, localId);
    await tocarElServicio(contexto, localId);
    const ahora = await elHorarioEnUber(contexto, localId);
    if (ahora === null) throw new FalloDeAplicacion('no_existe');
    return { ...ahora, noHaSubido };
  },
});
