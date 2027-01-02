import { z } from 'zod';
import {
  COMO_SE_COBRA_EL_ENVASE,
  DISENOS_DE_LA_CARTA,
  FORMAS_EN_LA_PUERTA,
  LETRAS_DE_LA_FRASE_DE_LA_TIENDA,
  PUERTAS_DE_LA_TIENDA,
  TOPE_DEL_ENVASE,
  TOPE_DE_LO_DE_LLEVAR,
  elHorarioEsValido,
  faltanSusAlergenos,
  laLenguaQueSePropone,
  precioEnLaPlataforma,
  type HorarioDeLaSemana,
  type LenguaDeLaCarta,
  type LoDeQuienVende,
  type PorQueNoSePide,
  type PuertaDeLaTienda,
} from '@estook/dominio';
import { TIPOS_DE_FOTO, TOPE_DE_LA_FOTO, claveDeLaPortada } from '../../infraestructura/almacen.ts';
import { tocarElServicio } from '../al-segundo.ts';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { elLocalDeLaCarta, losPlatos, puedeEditarLaCarta } from '../consultas/mi-carta.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { hayPedidosOnlineEnLaBase } from '../el-envase.ts';
import { elEnvioDelLocal, type ElEnvioDelLocal } from '../el-envio.ts';
import { decodificar, esDeVerdadDeEseTipo } from '../ficheros.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { CANAL_DE_UBER, hayCartaEnUberEnLaBase } from '../la-carta-en-uber-guardada.ts';
import {
  comoEstaLaTiendaAhora,
  guardarLaTienda,
  laTiendaGuardada,
  lasLenguasDelLocal,
  losPlatosMarcados,
  losQueVanAlPeso,
  type LaTiendaGuardada,
  type UnaPausa,
} from '../la-tienda-online.ts';
import { entradaDeLosCodigosPostales } from '../hasta-donde-se-reparte.ts';
import { comoLista } from '../listas.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';
import { enNombreDelSistema, esUnLocalDePro } from '../pago.ts';
import { comoVaElCobroPorInternet, type ComoVaElCobroPorInternet } from '../pagos-online.ts';
import { hayPuertasEnLaBase, loQueFaltaParaVenderOnline } from '../las-puertas.ts';
import { quienVendeEnElLocal, type QuienVende } from '../quien-vende.ts';
import { ponerElEnvioYElMinimo } from './la-carta-online.ts';

/**
 * **Carta › Carta online › Pedidos online** (0262 y 0265; la maqueta aprobada el 31-dic):
 *
 *   mi_tienda_online                  la tienda, los platos con su precio online, y por dónde entran
 *   empezar_la_tienda_online          «¿Con qué platos empiezas?»: toda la carta, los de Uber o uno a uno
 *   poner_platos_online               las casillas de «Elegir platos»: uno, o una sección entera
 *   poner_precio_online               el precio de un plato online, fijo; o quitarlo y que mande la regla
 *   guardar_la_tienda_online          la entrega, el envase, cómo se paga, el horario, el precio y su aspecto
 *   poner_la_portada_de_la_tienda     otra foto para la cabecera
 *
 * **Es de Pro**: los pedidos entran en Estook TPV. Lo que un plan no lleva lo niega aquí el servidor, y la
 * página del cliente no se abre.
 */

const id = z.guid();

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

/** El local, con la 0215 puesta: si no, no hay dónde guardar nada (lección 225). */
async function elLocalConTienda(contexto: Contexto): Promise<string> {
  const localId = elLocalDeLaCarta(contexto);
  if (!(await hayPedidosOnlineEnLaBase(contexto))) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Los pedidos online todavía no están abiertos en Estook. Prueba dentro de un rato.',
    });
  }
  return localId;
}

// ═══ La pantalla ══════════════════════════════════════════════════════════════

export type ComoEstaOnline =
  'fuera' | 'a_la_venta' | 'agotado' | 'sin_precio' | 'sin_alergenos' | 'al_peso';

export interface PlatoOnline {
  readonly id: string;
  readonly nombre: string;
  readonly miniatura: string | null;
  readonly foto: string | null;
  readonly va: boolean;
  readonly como: ComoEstaOnline;
  readonly precioSala: number | null;
  /** A cuánto se vende, o se vendería, online. */
  readonly precio: number | null;
  /** Puesto a mano: en naranja. */
  readonly aMano: boolean;
  /** Nadie ha puesto sus alérgenos ni ha dicho que no lleva: por ley, no se vende así (0275). */
  readonly faltanAlergenos: boolean;
  /** Creado después de empezar la tienda, y nadie ha dicho todavía si se vende online. */
  readonly nuevo: boolean;
}

export interface MiTiendaOnline {
  /** La 0215 en la base. Sin ella, la pestaña no sale. */
  readonly lista: boolean;
  readonly esDePro: boolean;
  readonly puedeEditar: boolean;
  readonly ajustes: LaTiendaGuardada;
  readonly ahora: {
    readonly abierta: boolean;
    readonly porque: PorQueNoSePide | null;
    readonly abreALas: string | null;
    readonly pausa: UnaPausa | null;
    readonly pausaDelDomicilio: UnaPausa | null;
  };
  /** Si Google dice su horario: si no, manda la caja o el que ponga. */
  readonly hayHorarioDeGoogle: boolean;
  readonly horario: HorarioDeLaSemana | null;
  readonly envio: ElEnvioDelLocal;
  readonly listoEn: number;
  /** Si puede cobrar por internet, y si no, qué le falta (0267). */
  readonly cobroPorInternet: ComoVaElCobroPorInternet;
  /** `estook.com/pedir/<esto>`; nula si el local aún no tiene enlace. */
  readonly direccion: string | null;
  readonly nombre: string;
  readonly web: string | null;
  readonly logo: string | null;
  readonly colorDelLocal: string | null;
  readonly portada: string | null;
  readonly vende: QuienVende;
  /** Lo que falta de quien vende para poder abrir la tienda (0275). */
  readonly faltaDeQuienVende: readonly LoDeQuienVende[];
  readonly secciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly platos: readonly PlatoOnline[];
  }[];
  /** Los que se venden en Uber Eats, para empezar con los mismos. Nulo: no vende ahí. */
  readonly enUber: number | null;
  /** Los pedidos aceptados este mes, por dónde entraron. */
  readonly pedidosDelMes: Readonly<Record<PuertaDeLaTienda, number>>;
  readonly lenguas: {
    readonly elegidas: readonly LenguaDeLaCarta[] | null;
    readonly conIngles: boolean;
    /** La que se propone por su código postal. */
    readonly propuesta: LenguaDeLaCarta | null;
  };
}

/** Los platos que se venden en Uber Eats, si el local ya empezó su carta ahí. */
async function losQueVanAUber(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlySet<string> | null> {
  if (!(await hayCartaEnUberEnLaBase(contexto))) return null;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ empezada: boolean; platos: string[] }[]>`
      select c.empezada_en is not null or c.subida_en is not null as empezada,
             array(select p.plato_id::text from estook.plato_en_plataforma p
                    where p.local_id = c.local_id and p.canal = c.canal and p.va) as platos
        from estook.carta_en_plataforma c
       where c.local_id = ${localId}::uuid and c.canal = ${CANAL_DE_UBER}
    `,
  );
  return filas[0]?.empezada === true ? new Set(filas[0].platos) : null;
}

export const miTiendaOnline = consulta<Record<string, never>, MiTiendaOnline>({
  nombre: 'mi_tienda_online',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.carta',

  async ejecutar(contexto) {
    const localId = elLocalDeLaCarta(contexto);
    const ajustes = await laTiendaGuardada(contexto, localId);
    const lista = await hayPedidosOnlineEnLaBase(contexto);
    const [
      esDePro,
      puedeEditar,
      ahora,
      envio,
      minutos,
      vende,
      platos,
      secciones,
      marcados,
      alPeso,
      enUber,
      lenguas,
      locales,
      meses,
      posteriores,
    ] = await Promise.all([
      esUnLocalDePro(contexto, {
        organizacionId: laOrganizacionDeLaSesion(contexto),
        localId,
      }),
      puedeEditarLaCarta(contexto, localId),
      comoEstaLaTiendaAhora(contexto, localId, ajustes),
      elEnvioDelLocal(contexto, localId),
      losMinutosDeLlevar(contexto, localId),
      enNombreDelSistema(contexto, () => quienVendeEnElLocal(contexto, localId)),
      losPlatos(contexto, localId),
      contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.seccion_de_carta
         where local_id = ${localId}::uuid order by orden, nombre
      `,
      lista ? losPlatosMarcados(contexto, localId) : new Map<string, never>(),
      losQueVanAlPeso(contexto, localId),
      losQueVanAUber(contexto, localId),
      lasLenguasDelLocal(contexto, localId),
      contexto.sql<
        {
          nombre: string;
          direccion: string | null;
          web: string | null;
          color: string | null;
          logo: string | null;
          codigo_postal: string | null;
          de_google: boolean;
        }[]
      >`
        select nombre, direccion_de_la_carta as direccion, to_jsonb(l) ->> 'web' as web,
               color_de_marca as color, logo_clave as logo, codigo_postal,
               jsonb_typeof(to_jsonb(l) -> 'google_tramos') = 'array' as de_google
          from estook.local l where id = ${localId}::uuid
      `,
      lista ? losPedidosDelMes(contexto, localId) : [],
      contexto.sql<{ id: string }[]>`
        select id::text as id from estook.plato
         where local_id = ${localId}::uuid and creado_en > ${ajustes.empezadaEn}::timestamptz
      `,
    ]);
    const despues = new Set(posteriores.map((p) => p.id));
    const local = locales[0];
    const firmadas = await firmarLasFotos(contexto, [local?.logo ?? null, ajustes.portadaClave]);
    const enLaCarta = platos.filter((p) => p.activo && p.enLaCarta);
    const seMiranLosAlergenos = await hayPuertasEnLaBase(contexto);
    const comoPlato = (p: (typeof enLaCarta)[number]): PlatoOnline => {
      const faltanAlergenos = faltanSusAlergenos({
        alergenos: p.alergenos,
        deLaReceta: p.alergenosDeLaReceta,
        sinAlergenos: p.sinAlergenos,
        categoria: p.paraHacienda.categoria,
      });
      const suyo = marcados.get(p.id);
      const { centimos: precio, aMano } = precioEnLaPlataforma(
        p.precioCentimos,
        suyo?.precioAMano ?? null,
        ajustes.regla,
      );
      const va = suyo?.va === true;
      return {
        id: p.id,
        nombre: p.nombre,
        miniatura: p.miniatura,
        foto: p.foto,
        va,
        como: alPeso.has(p.id)
          ? 'al_peso'
          : !va
            ? 'fuera'
            : precio === null
              ? 'sin_precio'
              : faltanAlergenos && seMiranLosAlergenos
                ? 'sin_alergenos'
                : p.agotado !== null
                  ? 'agotado'
                  : 'a_la_venta',
        precioSala: p.precioCentimos,
        precio,
        aMano,
        faltanAlergenos,
        nuevo: despues.has(p.id) && !marcados.has(p.id),
      };
    };
    const deLaSeccion = (seccionId: string | null) =>
      enLaCarta.filter((p) => p.seccionId === seccionId).map(comoPlato);
    return {
      lista,
      esDePro,
      puedeEditar,
      ajustes,
      ahora: {
        abierta: ahora.abierta,
        porque: ahora.porque,
        abreALas: ahora.abreALas,
        pausa: ahora.pausa,
        pausaDelDomicilio: ahora.pausaDelDomicilio,
      },
      hayHorarioDeGoogle: local?.de_google === true,
      horario: ahora.horario,
      envio,
      listoEn: minutos.preparacion,
      cobroPorInternet: await comoVaElCobroPorInternet(contexto, localId),
      direccion: local?.direccion ?? null,
      nombre: local?.nombre ?? '',
      web: local?.web ?? null,
      logo: laFirmada(firmadas, local?.logo ?? null),
      colorDelLocal: local?.color ?? null,
      portada: laFirmada(firmadas, ajustes.portadaClave),
      vende,
      faltaDeQuienVende: await loQueFaltaParaVenderOnline(contexto, vende),
      secciones: secciones
        .map((s) => ({ id: s.id, nombre: s.nombre, platos: deLaSeccion(s.id) }))
        .filter((s) => s.platos.length > 0),
      enUber: enUber === null ? null : enLaCarta.filter((p) => enUber.has(p.id)).length,
      pedidosDelMes: Object.fromEntries(
        PUERTAS_DE_LA_TIENDA.map((p) => [p, meses.find((m) => m.puerta === p)?.cuantos ?? 0]),
      ) as Record<PuertaDeLaTienda, number>,
      lenguas: { ...lenguas, propuesta: laLenguaQueSePropone(local?.codigo_postal ?? null) },
    };
  },
});

async function losPedidosDelMes(contexto: Contexto, localId: string) {
  return enNombreDelSistema(
    contexto,
    () => contexto.sql<{ puerta: PuertaDeLaTienda; cuantos: number }[]>`
      select p.puerta, count(*)::int as cuantos
        from estook.pedido_online p join estook.local l on l.id = p.local_id
       where p.local_id = ${localId}::uuid and p.estado = 'aceptado'
         and p.llego_en >= (date_trunc('month', ${contexto.ahora.toISOString()}::timestamptz
                                                at time zone l.zona_horaria) at time zone l.zona_horaria)
       group by p.puerta
    `,
  );
}

// ═══ Empezar, y qué se vende ══════════════════════════════════════════════════

/** Marca o desmarca platos de este local. Los que no son suyos no se tocan. Devuelve cuántos han cambiado. */
async function marcar(
  contexto: Contexto,
  localId: string,
  platos: readonly string[],
  va: boolean,
): Promise<number> {
  if (platos.length === 0) return 0;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ plato_id: string }[]>`
      insert into estook.plato_online (plato_id, local_id, va)
      select p.id, p.local_id, ${va}::boolean from estook.plato p
       where p.local_id = ${localId}::uuid and p.id = any (${comoLista(platos)}::text::uuid[])
      on conflict (plato_id) do update set va = excluded.va
       where estook.plato_online.va is distinct from excluded.va
      returning plato_id::text as plato_id
    `,
  );
  return filas.length;
}

export const empezarLaTiendaOnline = comando<
  { con: 'todo' | 'uber' | 'uno_a_uno' },
  { platos: number }
>({
  nombre: 'empezar_la_tienda_online',
  noEnGestion: true,
  entrada: z.object({ con: z.enum(['todo', 'uber', 'uno_a_uno']) }).strict(),
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = await elLocalConTienda(contexto);
    if (
      !(await esUnLocalDePro(contexto, {
        organizacionId: laOrganizacionDeLaSesion(contexto),
        localId,
      }))
    ) {
      throw new FalloDeAplicacion('estook_tpv_es_de_pro');
    }
    const antes = await laTiendaGuardada(contexto, localId);
    // Tocar dos veces no vuelve a marcar lo que ya se había quitado.
    if (antes.empezadaEn !== null) return { platos: 0 };
    const deLaCarta = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.plato
       where local_id = ${localId}::uuid and activo and en_la_carta and not a_peso
    `;
    const deUber = entrada.con === 'uber' ? await losQueVanAUber(contexto, localId) : null;
    const elegidos =
      entrada.con === 'uno_a_uno'
        ? []
        : deLaCarta.map((p) => p.id).filter((p) => entrada.con === 'todo' || deUber?.has(p));
    const platos = await marcar(contexto, localId, elegidos, true);
    await guardarLaTienda(contexto, localId, {
      empezadaEn: contexto.ahora.toISOString(),
      empezadaDe: entrada.con,
    });
    await anotarEnElLocal(contexto, 'empezar_la_tienda_online', localId, {
      con: entrada.con,
      platos,
    });
    await tocarElServicio(contexto, localId);
    return { platos };
  },
});

export const ponerPlatosOnline = comando<
  { platos: readonly string[]; va: boolean },
  { cambiados: number }
>({
  nombre: 'poner_platos_online',
  noEnGestion: true,
  entrada: z.object({ platos: z.array(id).min(1).max(1000), va: z.boolean() }).strict(),
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = await elLocalConTienda(contexto);
    const cambiados = await marcar(contexto, localId, entrada.platos, entrada.va);
    if (cambiados > 0) {
      await anotarEnElLocal(
        contexto,
        entrada.va ? 'vender_online' : 'dejar_de_vender_online',
        localId,
        { platos: cambiados },
      );
    }
    return { cambiados };
  },
});

export const ponerPrecioOnline = comando<
  { plato_id: string; precio_centimos: number | null },
  { platoId: string }
>({
  nombre: 'poner_precio_online',
  noEnGestion: true,
  entrada: z
    .object({ plato_id: id, precio_centimos: z.number().int().min(0).max(100_000_000).nullable() })
    .strict(),
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = await elLocalConTienda(contexto);
    const filas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ nombre: string }[]>`
        with suyo as (
          select id, local_id, nombre from estook.plato
           where id = ${entrada.plato_id}::uuid and local_id = ${localId}::uuid
        ), puesto as (
          insert into estook.plato_online (plato_id, local_id, precio_centimos)
          select id, local_id, ${entrada.precio_centimos}::integer from suyo
          on conflict (plato_id) do update set precio_centimos = excluded.precio_centimos
        )
        select nombre from suyo
      `,
    );
    const plato = filas[0];
    if (plato === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese plato no está en tu carta.' });
    }
    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar_precio_online', 'plato',
        ${entrada.plato_id}, ${localId}::uuid, null,
        ${JSON.stringify({ nombre: plato.nombre, precio_centimos: entrada.precio_centimos })}::text::jsonb,
        null
      )
    `;
    return { platoId: entrada.plato_id };
  },
});

// ═══ Los ajustes ══════════════════════════════════════════════════════════════

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const deLlevar = z.number().int().min(0).max(TOPE_DE_LO_DE_LLEVAR).nullable();

/** Cada cosa se guarda sola: lo que no se dice, se queda como estaba. */
export const entradaGuardarLaTiendaOnline = z
  .object({
    recoger: z.boolean().optional(),
    a_domicilio: z.boolean().optional(),
    regla: z
      .object({
        porcentaje: z.number().min(0).max(100),
        redondeo: z.union([z.literal(10), z.literal(50), z.literal(100)]),
      })
      .strict()
      .optional(),
    horario: z
      .object({
        de_google: z.boolean(),
        /** Los siete días, del lunes al domingo. Nulo: el que ya hubiera. */
        propio: z
          .array(z.array(z.object({ abre: hora, cierra: hora }).strict()).max(2))
          .length(7)
          .nullable(),
      })
      .strict()
      .optional(),
    envase: z
      .object({
        como: z.enum(COMO_SE_COBRA_EL_ENVASE),
        centimos: z.number().int().min(0).max(TOPE_DEL_ENVASE),
      })
      .strict()
      .optional(),
    envio: z
      .object({ envio_centimos: deLlevar, pedido_minimo_centimos: deLlevar })
      .strict()
      .optional(),
    /** Los mismos de Ajustes › Reparto, en el TPV: sin ninguno no se reparte online. */
    codigos_postales: entradaDeLosCodigosPostales.optional(),
    formas_en_la_puerta: z.array(z.enum(FORMAS_EN_LA_PUERTA)).min(1).max(3).optional(),
    /** Al recogerlo o en la puerta, y con tarjeta al pedir (0267). Una de las dos, siempre. */
    paga_aqui: z.boolean().optional(),
    paga_online: z.boolean().optional(),
    color: z
      .string()
      .regex(/^#[0-9a-f]{6}$/)
      .nullable()
      .optional(),
    diseno: z.enum(DISENOS_DE_LA_CARTA).nullable().optional(),
    /** La foto de un plato de cabecera. Nula: la que salga sola. */
    portada_plato_id: id.nullable().optional(),
    frase: z.string().trim().min(1).max(LETRAS_DE_LA_FRASE_DE_LA_TIENDA).nullable().optional(),
    boton: z.string().trim().min(1).max(30).optional(),
  })
  .strict();
export type EntradaGuardarLaTiendaOnline = z.infer<typeof entradaGuardarLaTiendaOnline>;

export const guardarLaTiendaOnline = comando<EntradaGuardarLaTiendaOnline, { guardado: true }>({
  nombre: 'guardar_la_tienda_online',
  noEnGestion: true,
  entrada: entradaGuardarLaTiendaOnline,
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = await elLocalConTienda(contexto);
    const { horario, envio, portada_plato_id: portada } = entrada;
    if (horario !== undefined) {
      const propio = horario.propio ?? (await laTiendaGuardada(contexto, localId)).horario;
      if (horario.propio !== null && !elHorarioEsValido(horario.propio)) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['horario'],
          porque: 'Cada turno abre y cierra a una hora distinta.',
        });
      }
      if (!horario.de_google && propio === null) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['horario'],
          porque: 'Pon el horario de cada día.',
        });
      }
    }
    if (entrada.paga_aqui !== undefined || entrada.paga_online !== undefined) {
      const antes = await laTiendaGuardada(contexto, localId);
      if (!(entrada.paga_aqui ?? antes.pagaAqui) && !(entrada.paga_online ?? antes.pagaOnline)) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['paga_aqui'],
          porque: 'Deja al menos una forma de pagar.',
        });
      }
    }
    // Encenderlo sin poder hacer su ticket, no (0275). Apagarlo, siempre.
    if (
      entrada.paga_online === true &&
      (await comoVaElCobroPorInternet(contexto, localId)) === 'sin_facturacion'
    ) {
      throw new FalloDeAplicacion('falta_la_facturacion');
    }
    if (typeof portada === 'string') {
      const [plato] = await contexto.sql<{ con_foto: boolean }[]>`
        select foto_clave is not null as con_foto from estook.plato
         where id = ${portada}::uuid and local_id = ${localId}::uuid
      `;
      if (plato?.con_foto !== true) {
        throw new FalloDeAplicacion('no_existe', { porque: 'Ese plato no tiene foto.' });
      }
    }
    const quitada = await guardarLaTienda(contexto, localId, {
      ...(entrada.recoger === undefined ? {} : { recoger: entrada.recoger }),
      ...(entrada.a_domicilio === undefined ? {} : { aDomicilio: entrada.a_domicilio }),
      ...(entrada.regla === undefined
        ? {}
        : {
            regla: {
              porcentaje: Number(entrada.regla.porcentaje.toFixed(2)),
              redondeo: entrada.regla.redondeo,
            },
          }),
      ...(horario === undefined
        ? {}
        : {
            horarioDeGoogle: horario.de_google,
            ...(horario.propio === null ? {} : { horario: horario.propio }),
          }),
      ...(entrada.envase === undefined ? {} : { envase: entrada.envase }),
      ...(entrada.codigos_postales === undefined
        ? {}
        : { codigosPostales: [...new Set(entrada.codigos_postales)].sort() }),
      ...(entrada.formas_en_la_puerta === undefined
        ? {}
        : { formasEnLaPuerta: [...new Set(entrada.formas_en_la_puerta)] }),
      ...(entrada.paga_aqui === undefined ? {} : { pagaAqui: entrada.paga_aqui }),
      ...(entrada.paga_online === undefined ? {} : { pagaOnline: entrada.paga_online }),
      ...(entrada.color === undefined ? {} : { color: entrada.color }),
      ...(entrada.diseno === undefined ? {} : { diseno: entrada.diseno }),
      ...(portada === undefined ? {} : { portadaPlatoId: portada, portadaClave: null }),
      ...(entrada.frase === undefined ? {} : { frase: entrada.frase }),
      ...(entrada.boton === undefined ? {} : { boton: entrada.boton }),
    });
    if (envio !== undefined) {
      await ponerElEnvioYElMinimo(contexto, localId, {
        envioCentimos: envio.envio_centimos,
        pedidoMinimoCentimos: envio.pedido_minimo_centimos,
      });
    }
    await borrarLaPortada(contexto, quitada);
    await anotarEnElLocal(contexto, 'cambiar_la_tienda_online', localId, entrada);
    // Para llevar, en el TPV, cobra el envase y el envío nuevos desde ya.
    await tocarElServicio(contexto, localId);
    return { guardado: true };
  },
});

/** La portada que ya no se usa. Si el almacén no contesta, se queda un fichero suelto y nada más. */
async function borrarLaPortada(contexto: Contexto, clave: string | null): Promise<void> {
  if (clave === null || contexto.almacen === null) return;
  await contexto.almacen.borrar(clave).catch(() => undefined);
}

export const ponerLaPortadaDeLaTienda = comando<{ tipo: string; foto: string }, { puesta: true }>({
  nombre: 'poner_la_portada_de_la_tienda',
  noEnGestion: true,
  entrada: z
    .object({
      tipo: z.string().refine((t) => t in TIPOS_DE_FOTO, {
        message: 'Solo se admiten fotos en WebP o JPG.',
      }),
      /** Reducida en el móvil, en base64 y sin el prefijo `data:`. */
      foto: z
        .string()
        .min(1)
        .max(Math.ceil((TOPE_DE_LA_FOTO * 4) / 3) + 1024),
    })
    .strict(),
  exige: 'app.carta',

  async ejecutar(contexto, entrada) {
    const localId = await elLocalConTienda(contexto);
    const almacen = contexto.almacen;
    if (almacen === null) {
      throw new FalloDeAplicacion('fallo_nuestro', {
        porque: 'Todavía no hay dónde guardar las fotos. Elige la de un plato.',
      });
    }
    const foto = decodificar(entrada.foto, 'foto');
    if (foto.byteLength > TOPE_DE_LA_FOTO || !esDeVerdadDeEseTipo(foto, entrada.tipo)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['foto'],
        porque: 'Esa foto no se puede guardar. Prueba con otra.',
      });
    }
    // Primero se sube y después se escribe: si el almacén falla, se queda la de antes.
    const clave = claveDeLaPortada(localId, TIPOS_DE_FOTO[entrada.tipo] ?? 'jpg', contexto.ahora);
    await almacen.guardar(clave, foto, entrada.tipo);
    const quitada = await guardarLaTienda(contexto, localId, {
      portadaClave: clave,
      portadaPlatoId: null,
    });
    await borrarLaPortada(contexto, quitada);
    await anotarEnElLocal(contexto, 'cambiar_la_tienda_online', localId, { portada: 'subida' });
    return { puesta: true };
  },
});
