import {
  DIAS_QUE_SE_GUARDA_UN_AVISO,
  comoEstaLaCuenta,
  conOtroPlan,
  elCorreoDeFinDePausa,
  elCorreoDeHoy,
  elCorreoDeLosSinEmpezar,
  laCuotaDe,
  tocaVolverDeLaPausa,
  type LaPausa,
  type CodigoDePlan,
  type CorreoDeLaCuenta,
  type LoPagadoSinEmpezar,
  type LoQueSabeElReloj,
  type PorPlan,
  type EstadoDeSuscripcion,
  type FechaOperativa,
  type Intervalo,
} from '@estook/dominio';
import {
  hacerLoProgramado,
  limpiarLoDelMovil,
  mandarLoDelMovil,
  programarLoDelMovil,
  type LoQueHizoElMovil,
} from './al-movil.ts';
import { mandarLosCorreosDeLosAvisos } from './avisos.ts';
import { guardarElGeneroDeCadaDia, guardarLasCifrasDeCadaDia } from './cifras-de-noche.ts';
import { hacerLaFotoDelUso } from './clientes.ts';
import { MESES_QUE_SE_GUARDA_UN_CLIENTE, limpiarLoDeLasReservas } from './clientes-del-local.ts';
import { cerrarLosMesesDeLaRentabilidad } from './cerrar-la-rentabilidad.ts';
import { cerrarLosMesesDeComisiones } from './cerrar-las-comisiones.ts';
import { limpiarLoDeGlovo } from './glovo.ts';
import { limpiarLosPedidosOnline } from './pedidos-online.ts';
import { borrarLasHojasCaducadas } from './hojas-de-compra.ts';
import { borrarLosEnlacesCaducados } from './fotos-firmadas.ts';
import { borrarLosPapelesCaducados } from './papel-de-factura.ts';
import { limpiarLoDeUber } from './uber-eats.ts';
import { renovarLasPausas } from './las-pausas.ts';
import { mandarElCorreoDelLunes, traerLoCobradoDeAntes } from './ventas.ts';
import { loQueAvisaElReloj } from './lo-que-avisa-el-reloj.ts';
import type { Contexto } from './contrato.ts';
import { avisarDeQueElCorreoNoSale } from './correo-que-no-sale.ts';
import { avisarDeLosIntentosFallidos } from './los-intentos-fallidos.ts';
import { correoDeLaCuenta } from './correos.ts';
import { losQueLlevanDemasiado } from './emitir.ts';
import { cambiarLaCuota, laCuotaPorLocal } from './cada-local-su-plan.ts';
import { deUnoEnUno } from './los-intentos.ts';
import { cambiarLoQueSePaga, volverDeLaPausa } from './lo-que-se-paga.ts';
import { cerrarLosQueTocan, soltarSusPlataformas } from './cerrar-un-local.ts';
import { ponerLaOfertaAlDia, sabeDeOfertas } from './la-oferta.ts';
import {
  conStripe,
  conSusCierres,
  enNombreDelSistema,
  hoyEnMadrid,
  laSuscripcionDe,
  pagoConTarjetaDePrueba,
  sabeDePlanesPorLocal,
} from './pago.ts';
import { avisarDeLoSinResolver } from './appcc.ts';
import { avisarDeLosPapeles } from './appcc-sanidad.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { revisarDeNoche } from './fogon-revisa.ts';
import { traducirLasCartas } from './la-carta-traducida.ts';

/**
 * El reloj (0016, montado en la 0048).
 *
 * `pg_cron` llama cada hora a `POST /tareas/latir` con el secreto que generó la
 * migración 0047. El latido apunta que ha latido —`bd:comprobar-api` lo mira— y,
 * **una vez al día a partir de las ocho de la mañana de Madrid**, hace lo del día:
 *
 *   1 · El correo de cada cuenta que le toque: el de cada día de impago, el de solo
 *       lectura y el de fin de prueba. Cada uno una vez (`plataforma.correo_de_la_cuenta`).
 *   2 · Cuadrar los locales con Stripe, por si al crear uno no se pudo.
 *   3 · La foto del uso de cada cliente, para el admin; desde A4, con su cuenta y su
 *       cuota. Y lo de las ventas (0077): lo cobrado de antes, una vez, y el correo
 *       del lunes a los admins.
 *   4 · Borrar los avisos de hace más de un mes (0052).
 *   5 · Lo que avisa por su cuenta (R2 · 0053): mañana toca pedir, los informes, lo
 *       que está bajo mínimo y la nota en Google (`lo-que-avisa-el-reloj.ts`). Sus
 *       correos salen al acabar, en el mismo latido.
 *
 * Y **cada hora**, los correos de los avisos que no salieron al momento (0052), y lo
 * del móvil (0070): apuntar lo que toca en la hora siguiente —«entras en cinco
 * minutos», lo que caduca, el pedido que no llega— y reintentar lo que no salió. Y la
 * noche del domingo al lunes, **la revisión de Fogón** de cada local que lo tiene
 * encendido, unos pocos por latido (0098).
 *
 * **Y cada minuto, solo si hace falta**, el latido del móvil (`latidoDelMovil`): la
 * base mira si hay algo que mandar y solo entonces llama (0054).
 *
 * Si algo falla a medias, el día no se da por hecho y el latido de la hora siguiente
 * lo vuelve a intentar; lo que ya salió no se repite.
 */

const HORA_DEL_DIARIO = 8;

export interface LoQueHizoElReloj {
  readonly diario: boolean;
  readonly correos: number;
  readonly cuadrados: number;
  readonly fallos: number;
  /** Los avisos que ha dejado lo del día (R2): mañana toca pedir, informes… */
  readonly avisos: number;
  /** Las notas de Google puestas al día (R2). */
  readonly notas: number;
  /** Lo que se ha apuntado para mandar al móvil en la hora siguiente (0070). */
  readonly programados: number;
}

/** El secreto del reloj, comparado por su huella: la base no guarda el secreto. */
async function huellaDe(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function laHoraEnMadrid(ahora: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      hour12: false,
    }).format(ahora),
  );
}

/**
 * **A quién se le avisa**: a las cuentas que pagan o están en prueba, y a las de la
 * casa. Ni a los ejemplos ni a quien está en impago o en solo lectura (R2).
 */
function seLeAvisa(contexto: Contexto, cuenta: Cuenta, hoy: FechaOperativa): boolean {
  const como = comoEstaLaCuenta(
    {
      estado: cuenta.estado as EstadoDeSuscripcion,
      plan: cuenta.plan as CodigoDePlan | null,
      pruebaHasta: cuenta.prueba_hasta as FechaOperativa | null,
      impagoDesde: cuenta.impago_desde === null ? null : new Date(cuenta.impago_desde),
      deLaCasa: cuenta.de_la_casa,
      esEjemplo: cuenta.es_ejemplo,
      conStripe: cuenta.stripe_suscripcion !== null,
      conTarjetaDePrueba: pagoConTarjetaDePrueba(contexto, {
        modo: cuenta.stripe_modo,
        suscripcion: cuenta.stripe_suscripcion,
      }),
    },
    contexto.ahora,
    hoy,
  ).como;
  return !cuenta.es_ejemplo && (como === 'al_dia' || como === 'prueba');
}

/**
 * Lo que Stripe le va a cobrar a cada uno, sin IVA: con el precio con el que se apuntó y el descuento de su
 * oferta (0247). El correo de fin de prueba decía el precio sin rebajar.
 */
async function lasCuotasDeStripe(contexto: Contexto): Promise<Map<string, number>> {
  const filas = await contexto.sql<{ organizacion_id: string; modo: string; importe: number }[]>`
    select organizacion_id, modo, importe from plataforma.cuota_de_stripe
  `;
  return new Map(filas.map((f) => [`${f.organizacion_id}:${f.modo}`, f.importe]));
}

/**
 * El descuento de cada mes, repasado (0247): lo pone el aviso de Stripe al cobrarse el mes, y esto está por
 * si ese aviso no llegó. A quien lo lleva bien no se le toca.
 */
async function repasarLasOfertas(contexto: Contexto): Promise<number> {
  const pagos = contexto.pagos;
  if (pagos === null || !(await sabeDeOfertas(contexto))) return 0;
  const filas = await contexto.sql<{ organizacion_id: string; suscripcion: string }[]>`
    select c.organizacion_id, c.stripe_suscripcion as suscripcion
      from plataforma.oferta_del_cliente o
      join estook.los_clientes() c on c.organizacion_id = o.organizacion_id
     where c.stripe_suscripcion is not null and c.stripe_modo = ${pagos.modo}
       and c.estado in ('activa', 'prueba', 'impago') and not c.de_la_casa
  `;
  let puestas = 0;
  for (const f of filas) {
    try {
      const s = await conStripe(contexto, () => pagos.leerSuscripcion(f.suscripcion));
      if (await ponerLaOfertaAlDia(contexto, f.organizacion_id, s)) puestas += 1;
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'no se ha podido repasar el descuento de un cliente',
        correlacionId: contexto.correlacionId,
        extra: { organizacion: f.organizacion_id },
      });
    }
  }
  return puestas;
}

async function lasCuentas(contexto: Contexto): Promise<Cuenta[]> {
  return contexto.sql<Cuenta[]>`
    select organizacion_id, nombre, es_ejemplo, estado, plan, intervalo, locales_pagados,
           locales_activos, to_char(prueba_hasta, 'YYYY-MM-DD') as prueba_hasta,
           impago_desde::text as impago_desde, de_la_casa, stripe_modo, stripe_suscripcion,
           cancela_al_acabar, correos
      from estook.las_cuentas()
  `;
}

/** Las cuentas en Pausa, con cuándo empezó y a qué vuelven (0135), por organización. */
async function lasPausas(
  contexto: Contexto,
): Promise<Map<string, { empezo: FechaOperativa; vuelveA: CodigoDePlan; intervalo: Intervalo }>> {
  const filas = await contexto.sql<
    {
      organizacion_id: string;
      pausa_empezo: string;
      vuelve_a_plan: string;
      vuelve_a_intervalo: string | null;
    }[]
  >`
    select organizacion_id, to_char(pausa_empezo, 'YYYY-MM-DD') as pausa_empezo, vuelve_a_plan,
           vuelve_a_intervalo
      from estook.las_pausas()
  `;
  return new Map(
    filas.map((f) => [
      f.organizacion_id,
      {
        empezo: f.pausa_empezo as FechaOperativa,
        vuelveA: f.vuelve_a_plan as CodigoDePlan,
        intervalo: (f.vuelve_a_intervalo ?? 'mes') as Intervalo,
      },
    ]),
  );
}

// ── Cada local con su plan (0286) ────────────────────────────────────────────

async function losQueVanPorPlan(contexto: Contexto): Promise<Map<string, PorPlan>> {
  if (!(await sabeDePlanesPorLocal(contexto))) return new Map();
  const filas = await contexto.sql<{ organizacion_id: string; por_plan: PorPlan | null }[]>`
    select organizacion_id, por_plan from estook.los_planes_de_cada_cuenta()
  `;
  return new Map(
    filas.flatMap((f) => (f.por_plan === null ? [] : [[f.organizacion_id, f.por_plan] as const])),
  );
}

interface LaPausaDeUno {
  readonly organizacionId: string;
  readonly localId: string;
  readonly nombre: string;
  readonly empezo: FechaOperativa;
  readonly vuelveA: CodigoDePlan;
}

async function lasPausasDeUnLocal(contexto: Contexto): Promise<readonly LaPausaDeUno[]> {
  if (!(await sabeDePlanesPorLocal(contexto))) return [];
  const filas = await contexto.sql<
    {
      organizacion_id: string;
      local_id: string;
      nombre: string;
      pausa_empezo: string;
      vuelve_a_plan: string;
    }[]
  >`
    select organizacion_id, local_id, nombre, to_char(pausa_empezo, 'YYYY-MM-DD') as pausa_empezo,
           vuelve_a_plan
      from estook.las_pausas_de_un_local()
  `;
  return filas.map((f) => ({
    organizacionId: f.organizacion_id,
    localId: f.local_id,
    nombre: f.nombre,
    empezo: f.pausa_empezo as FechaOperativa,
    vuelveA: f.vuelve_a_plan as CodigoDePlan,
  }));
}

/** Uno que llega a sus seis meses vuelve al plan que tenía. Los demás, y lo que hubieran pedido, siguen igual. */
async function volverDeLaPausaDeUno(contexto: Contexto, pausa: LaPausaDeUno): Promise<void> {
  const { organizacionId, localId, vuelveA } = pausa;
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const suya = await laSuscripcionDe(contexto, organizacionId);
  const id = suya?.stripeSuscripcion ?? null;
  if (suya === null || id === null) return;
  const fila = await conSusCierres(contexto, organizacionId, suya);
  const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
  await cambiarLaCuota(
    contexto,
    organizacionId,
    id,
    antes,
    { cuota: conOtroPlan(antes.cuota, { localId }, vuelveA, antes.enPrueba) },
    'reloj',
    'la Pausa de un local llega a sus seis meses',
  );
}

/** Lo que se paga y no ha empezado, por empresa: para el correo de una semana antes del cobro. */
async function losPagadosSinEmpezar(
  contexto: Contexto,
): Promise<Map<string, Omit<LoPagadoSinEmpezar, 'nombre'>>> {
  if (!(await sabeDePlanesPorLocal(contexto))) return new Map();
  const filas = await contexto.sql<
    { organizacion_id: string; cobro_el: string; sin_crear: number; a_medias: string[] }[]
  >`
    select organizacion_id, to_char(cobro_el, 'YYYY-MM-DD') as cobro_el, sin_crear, a_medias
      from estook.lo_pagado_sin_empezar()
  `;
  return new Map(
    filas.map((f) => [
      f.organizacion_id,
      { cobroEl: f.cobro_el as FechaOperativa, sinCrear: f.sin_crear, aMedias: f.a_medias },
    ]),
  );
}

/** Los correos de hoy de una cuenta: el suyo, el de cada local que vuelve de la Pausa y el de los sin empezar. */
function losCorreosDeHoy(
  cuenta: LoQueSabeElReloj,
  pausas: readonly LaPausaDeUno[],
  sinEmpezar: Omit<LoPagadoSinEmpezar, 'nombre'> | undefined,
  ahora: Date,
  hoy: FechaOperativa,
): readonly CorreoDeLaCuenta[] {
  const delAvisoDeSiempre = elCorreoDeHoy(cuenta, ahora, hoy);
  const s = cuenta.suscripcion;
  if (s.conTarjetaDePrueba || s.deLaCasa || s.esEjemplo || cuenta.cancelaAlAcabar === true) {
    return delAvisoDeSiempre === null ? [] : [delAvisoDeSiempre];
  }
  return [
    delAvisoDeSiempre,
    ...pausas.map(({ nombre, empezo, vuelveA }) =>
      elCorreoDeFinDePausa(nombre, { empezo, vuelveA }, hoy, true),
    ),
    sinEmpezar === undefined
      ? null
      : elCorreoDeLosSinEmpezar({ nombre: cuenta.nombre, ...sinEmpezar }, hoy),
  ].flatMap((c) => (c === null ? [] : [c]));
}

/** Algo del reloj que falla se apunta y no para lo demás. */
async function sinPararElReloj<T>(
  contexto: Contexto,
  que: string,
  hacer: () => Promise<T>,
): Promise<T | null> {
  try {
    return await hacer();
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: `el reloj no ha podido ${que}`,
      correlacionId: contexto.correlacionId,
    });
    return null;
  }
}

interface Cuenta {
  organizacion_id: string;
  nombre: string;
  es_ejemplo: boolean;
  estado: string;
  plan: string | null;
  intervalo: string | null;
  locales_pagados: number | null;
  locales_activos: number;
  prueba_hasta: string | null;
  impago_desde: string | null;
  de_la_casa: boolean;
  stripe_modo: string | null;
  stripe_suscripcion: string | null;
  cancela_al_acabar: boolean;
  correos: string[];
}

/** Cómo va Estook, para quien lo vigila desde fuera (0219). */
export interface ComoVaEstook {
  readonly base: boolean;
  /** Si el latido de cada hora ha llegado en las dos últimas. Parado, no salen ni correos ni avisos. */
  readonly reloj: boolean;
}

export async function comoVaElReloj(contexto: Contexto): Promise<ComoVaEstook> {
  return enNombreDelSistema(contexto, async () => {
    const [fila] = await contexto.sql<{ reciente: boolean | null }[]>`
      select ultimo_latido > now() - interval '2 hours' as reciente
        from plataforma.reloj where unica
    `;
    return { base: true, reloj: fila?.reciente === true };
  });
}

/** Nulo si el secreto no vale: quien no es el reloj no provoca un latido. */
export async function latir(
  contexto: Contexto,
  secreto: string | null,
): Promise<LoQueHizoElReloj | null> {
  if (secreto === null || secreto === '') return null;
  const huella = await huellaDe(secreto);

  return enNombreDelSistema(contexto, async () => {
    const reloj = await contexto.sql<{ ultimo_diario: string | null }[]>`
      update plataforma.reloj set ultimo_latido = now()
       where unica and huella = ${huella}
      returning to_char(ultimo_diario, 'YYYY-MM-DD') as ultimo_diario
    `;
    const fila = reloj[0];
    if (fila === undefined) return null;

    // Cada hora, los correos de avisos que no salieron al momento (0052). Un correo
    // que no sale se queda pendiente para la hora siguiente; no para el reloj.
    try {
      await mandarLosCorreosDeLosAvisos(contexto);
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'el reloj no ha podido mandar los correos de los avisos',
        correlacionId: contexto.correlacionId,
      });
    }

    const hoy = hoyEnMadrid(contexto.ahora);

    // Los locales a los que les ha llegado el día y ya no tienen nada abierto (0234), y sus tiendas de Uber
    // Eats y de Glovo. Antes que lo demás: a uno cerrado ya no se le avisa de nada.
    await sinPararElReloj(contexto, 'cerrar los locales que tocan', () =>
      cerrarLosQueTocan(contexto),
    );
    await sinPararElReloj(contexto, 'soltar las plataformas de los cerrados', () =>
      soltarSusPlataformas(contexto),
    );

    // Cada hora, lo del móvil (0070): lo que toca en la hora siguiente, lo que no salió y
    // la limpieza. Sin claves VAPID se apunta igual: lo que avisa llega a la campana.
    const cuentas = await lasCuentas(contexto);
    const programados =
      (await sinPararElReloj(contexto, 'apuntar lo del móvil', () =>
        programarLoDelMovil(
          contexto,
          cuentas
            .filter((c) => seLeAvisa(contexto, c, hoy))
            .map((c) => ({ organizacionId: c.organizacion_id })),
        ),
      )) ?? 0;
    await sinPararElReloj(contexto, 'limpiar lo del móvil', () => limpiarLoDelMovil(contexto));
    // Cada hora, la lista de espera de hace dos días y los clientes que llevan dos años sin reservar (0135).
    await sinPararElReloj(contexto, 'limpiar lo de las reservas', () =>
      limpiarLoDeLasReservas(contexto),
    );
    // Cada hora, lo de Uber Eats (0183): las conexiones a medias con el token del dueño, los avisos
    // de hace un mes y, a los ocho meses, el nombre del cliente y las notas de sus pedidos.
    await sinPararElReloj(contexto, 'limpiar lo de Uber', () =>
      limpiarLoDeUber(contexto, MESES_QUE_SE_GUARDA_UN_CLIENTE),
    );
    // Lo mismo con Glovo (0184): los avisos de hace un mes y, a los ocho meses, los datos del cliente.
    await sinPararElReloj(contexto, 'limpiar lo de Glovo', () =>
      limpiarLoDeGlovo(contexto, MESES_QUE_SE_GUARDA_UN_CLIENTE),
    );
    // Las tiendas de Uber y de Glovo en pausa «hasta que la abra yo» (0265): sin renovarla, se abrirían solas.
    await sinPararElReloj(contexto, 'renovar las pausas sin hora', () =>
      renovarLasPausas(contexto),
    );
    // Y con los pedidos online (0265): a los ocho meses, los platos sin la persona.
    await sinPararElReloj(contexto, 'limpiar los pedidos online', () =>
      limpiarLosPedidosOnline(contexto, MESES_QUE_SE_GUARDA_UN_CLIENTE),
    );
    // Cada hora, las fotos de las compras que han caducado (0176): las que no se registraron, al
    // día siguiente; las registradas, a los 3 meses. Los datos de la compra se quedan.
    await sinPararElReloj(contexto, 'borrar las hojas de las compras', () =>
      borrarLasHojasCaducadas(contexto),
    );
    // Cada hora, el papel de las facturas de compra (0177): el que se subió y no se guardó, al día
    // siguiente; el guardado, a los 6 años; el de una factura quitada, a los 30 días.
    await sinPararElReloj(contexto, 'borrar el papel de las facturas', () =>
      borrarLosPapelesCaducados(contexto),
    );
    // Cada hora, los problemas del APPCC que llevan un día abiertos, a quien lleva el local (0236).
    await sinPararElReloj(contexto, 'avisar de los problemas del APPCC', () =>
      avisarDeLoSinResolver(
        contexto,
        cuentas.filter((c) => seLeAvisa(contexto, c, hoy)).map((c) => c.organizacion_id),
      ),
    );
    // Los papeles del APPCC que caducan de verdad, un mes antes y una sola vez (0239).
    await sinPararElReloj(contexto, 'avisar de los papeles del APPCC', () =>
      avisarDeLosPapeles(
        contexto,
        cuentas.filter((c) => seLeAvisa(contexto, c, hoy)).map((c) => c.organizacion_id),
      ),
    );
    await sinPararElReloj(contexto, 'mandar lo del móvil', () => mandarLoDelMovil(contexto));

    // Cada hora, si el correo ha dejado de salir, al móvil de quien administra Estook (0200).
    await sinPararElReloj(contexto, 'avisar de que el correo no sale', () =>
      avisarDeQueElCorreoNoSale(contexto),
    );
    // Y si están probando PIN o contraseñas (0221).
    await sinPararElReloj(contexto, 'mirar los intentos fallidos', () =>
      avisarDeLosIntentosFallidos(contexto),
    );

    // Cada hora, si algún documento fiscal lleva demasiado sin terminar (0138). Este latido no
    // depende del reloj de los documentos: si ese se para, se sabe por aquí.
    await sinPararElReloj(contexto, 'mirar los documentos atascados', async () => {
      const cuantos = await losQueLlevanDemasiado(contexto);
      if (cuantos > 0) {
        await apuntarUnFallo(
          new Error(`${String(cuantos)} documentos fiscales llevan más de dos horas sin terminar`),
          {
            mensaje: 'hay documentos fiscales sin terminar: mira el reloj de los documentos',
            correlacionId: contexto.correlacionId,
          },
        );
      }
    });

    // La noche del domingo al lunes, Fogón revisa los datos de los locales que lo tienen
    // encendido, unos pocos por latido (0098). Fuera de esa noche no hace nada.
    await sinPararElReloj(contexto, 'revisar los datos con Fogón', () =>
      revisarDeNoche(
        contexto,
        cuentas.filter((c) => seLeAvisa(contexto, c, hoy)).map((c) => c.organizacion_id),
        laHoraEnMadrid(contexto.ahora),
      ),
    );

    // Cada hora, Fogón traduce lo nuevo de las cartas, a las lenguas de cada local (0194 y 0266).
    await sinPararElReloj(contexto, 'traducir las cartas', () =>
      traducirLasCartas(
        contexto,
        cuentas.filter((c) => seLeAvisa(contexto, c, hoy)).map((c) => c.organizacion_id),
      ),
    );

    // Cada hora, las ventas de los días ya cerrados, sumadas y guardadas (0225): unos segundos por latido.
    await sinPararElReloj(contexto, 'guardar las cifras de cada día', () =>
      guardarLasCifrasDeCadaDia(contexto),
    );
    // Y el género gastado de esos días (0230), para comparar locales.
    await sinPararElReloj(contexto, 'guardar el género de cada día', () =>
      guardarElGeneroDeCadaDia(contexto),
    );
    // El día 1 se cierra el mes anterior de las comisiones, y ya no cambia (0248). Los demás no hace nada.
    await sinPararElReloj(contexto, 'cerrar el mes de las comisiones', () =>
      cerrarLosMesesDeComisiones(contexto),
    );
    // Y con ellas, lo que nos ha dejado ese mes (0251). Los gastos fijos los confirma un administrador.
    await sinPararElReloj(contexto, 'guardar la rentabilidad del mes', () =>
      cerrarLosMesesDeLaRentabilidad(contexto),
    );

    if (fila.ultimo_diario === hoy || laHoraEnMadrid(contexto.ahora) < HORA_DEL_DIARIO) {
      return {
        diario: false,
        correos: 0,
        cuadrados: 0,
        fallos: 0,
        avisos: 0,
        notas: 0,
        programados,
      };
    }

    const hecho = await elDiario(contexto, hoy);
    if (hecho.fallos === 0) {
      await contexto.sql`update plataforma.reloj set ultimo_diario = ${hoy}::date where unica`;
    }

    // Los correos de lo que acaba de avisar (los informes del lunes, sobre todo): no
    // esperan a la hora siguiente.
    try {
      await mandarLosCorreosDeLosAvisos(contexto);
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'el reloj no ha podido mandar los correos de lo del día',
        correlacionId: contexto.correlacionId,
      });
    }
    return { diario: true, ...hecho, programados };
  });
}

/** Si quien llama es el reloj: lo mismo que miran los otros latidos, sin hacer nada más. */
export async function esElReloj(contexto: Contexto, secreto: string | null): Promise<boolean> {
  if (secreto === null || secreto === '') return false;
  const huella = await huellaDe(secreto);
  return enNombreDelSistema(contexto, async () => {
    const reloj = await contexto.sql<{ unica: boolean }[]>`
      select unica from plataforma.reloj where unica and huella = ${huella}
    `;
    return reloj[0] !== undefined;
  });
}

/**
 * **El latido del móvil** (0070): `pg_cron` lo llama, con el mismo secreto que el de
 * cada hora, **solo el minuto en que hay algo que mandar** (lo mira la base, 0054).
 * Hace lo programado que ya toca, manda lo que espera y, si algo no llegó al móvil,
 * su correo. Nulo si el secreto no vale.
 */
export async function latidoDelMovil(
  contexto: Contexto,
  secreto: string | null,
): Promise<LoQueHizoElMovil | null> {
  if (secreto === null || secreto === '') return null;
  const huella = await huellaDe(secreto);

  return enNombreDelSistema(contexto, async () => {
    const reloj = await contexto.sql<{ unica: boolean }[]>`
      select unica from plataforma.reloj where unica and huella = ${huella}
    `;
    if (reloj[0] === undefined) return null;

    const hechos =
      (await sinPararElReloj(contexto, 'hacer lo programado del móvil', () =>
        hacerLoProgramado(contexto),
      )) ?? 0;
    const mandado = (await sinPararElReloj(contexto, 'mandar lo del móvil', () =>
      mandarLoDelMovil(contexto),
    )) ?? { mandados: 0, esperan: 0, alCorreo: 0 };
    // Lo que no llegó al móvil y lo quería por correo, sale ahora, no dentro de una hora.
    if (mandado.alCorreo > 0) {
      await sinPararElReloj(contexto, 'mandar los correos de repuesto', () =>
        mandarLosCorreosDeLosAvisos(contexto),
      );
    }
    return { ...mandado, programados: 0, hechos };
  });
}

/** Lo del día, cuenta a cuenta. Ya dentro del sistema. */
async function elDiario(
  contexto: Contexto,
  hoy: FechaOperativa,
): Promise<{ correos: number; cuadrados: number; fallos: number; avisos: number; notas: number }> {
  const cuentas = await lasCuentas(contexto);
  const pausas = await lasPausas(contexto);
  // Antes que los correos, que dicen lo que se va a cobrar.
  await sinPararElReloj(contexto, 'repasar los descuentos', () => repasarLasOfertas(contexto));
  const cuotas = await lasCuotasDeStripe(contexto);
  // Con cada local en su plan (0286): cuántos van en cada uno, y los que se pausaron solos.
  const porPlan = await losQueVanPorPlan(contexto);
  const pausasDeUno = await lasPausasDeUnLocal(contexto);
  const sinEmpezar = await losPagadosSinEmpezar(contexto);

  let correos = 0;
  let cuadrados = 0;
  let fallos = 0;

  // Las que pagan o están en prueba —y las de la casa—, para lo que avisa el reloj (R2).
  const queSeAvisan: { organizacionId: string }[] = [];

  for (const cuenta of cuentas) {
    const plan = cuenta.plan as CodigoDePlan | null;
    const intervalo = (cuenta.intervalo ?? 'mes') as Intervalo;
    const suscripcion = {
      estado: cuenta.estado as EstadoDeSuscripcion,
      plan,
      pruebaHasta: cuenta.prueba_hasta as FechaOperativa | null,
      impagoDesde: cuenta.impago_desde === null ? null : new Date(cuenta.impago_desde),
      deLaCasa: cuenta.de_la_casa,
      esEjemplo: cuenta.es_ejemplo,
      conStripe: cuenta.stripe_suscripcion !== null,
      conTarjetaDePrueba: pagoConTarjetaDePrueba(contexto, {
        modo: cuenta.stripe_modo,
        suscripcion: cuenta.stripe_suscripcion,
      }),
    };
    if (seLeAvisa(contexto, cuenta, hoy)) {
      queSeAvisan.push({ organizacionId: cuenta.organizacion_id });
    }

    // En Pausa (0135): cuándo empezó y a qué vuelve, para avisar y para volver a los seis meses.
    const suyas = pausasDeUno.filter((p) => p.organizacionId === cuenta.organizacion_id);
    // Si se pausaron por separado, cada local vuelve el día que le toca: de la empresa no hay nada que avisar.
    const enPausa =
      plan === 'pausa' && suyas.length === 0 ? (pausas.get(cuenta.organizacion_id) ?? null) : null;
    const pausa: LaPausa | null =
      enPausa === null ? null : { empezo: enPausa.empezo, vuelveA: enPausa.vuelveA };

    // 1 · Los correos de hoy.
    const correosDeHoy = losCorreosDeHoy(
      {
        nombre: cuenta.nombre,
        suscripcion,
        cuota:
          plan === null
            ? null
            : (cuotas.get(`${cuenta.organizacion_id}:${cuenta.stripe_modo ?? ''}`) ??
              laCuotaDe({
                plan,
                intervalo,
                locales: cuenta.locales_pagados ?? 1,
                porPlan: porPlan.get(cuenta.organizacion_id),
              })),
        pausa,
        cancelaAlAcabar: cuenta.cancela_al_acabar,
      },
      suyas,
      sinEmpezar.get(cuenta.organizacion_id),
      contexto.ahora,
      hoy,
    );
    for (const correo of correosDeHoy) {
      if (contexto.correo === null || cuenta.correos.length === 0) break;
      const nuevo = await contexto.sql<{ tipo: string }[]>`
        insert into plataforma.correo_de_la_cuenta (organizacion_id, tipo, clave)
        values (${cuenta.organizacion_id}, ${correo.tipo}, ${correo.clave})
        on conflict do nothing
        returning tipo
      `;
      if (nuevo.length === 0) continue;
      try {
        for (const para of cuenta.correos) {
          await contexto.correo.mandar(correoDeLaCuenta(para, correo));
        }
        correos += 1;
      } catch (fallo) {
        fallos += 1;
        // Se deja sin apuntar, para que lo intente el latido siguiente.
        await contexto.sql`
          delete from plataforma.correo_de_la_cuenta
           where organizacion_id = ${cuenta.organizacion_id} and tipo = ${correo.tipo} and clave = ${correo.clave}
        `;
        await apuntarUnFallo(fallo, {
          mensaje: 'el correo de la cuenta no ha salido',
          correlacionId: contexto.correlacionId,
        });
      }
    }

    // 1 bis · La Pausa que llega a sus seis meses vuelve sola al plan de antes (0135). A quien ha pedido
    // la baja, no: se le cobraría un plan que ha dicho que no quiere (0227).
    const pagos = contexto.pagos;
    if (
      enPausa !== null &&
      tocaVolverDeLaPausa(enPausa.empezo, hoy) &&
      pagos !== null &&
      cuenta.stripe_suscripcion !== null &&
      cuenta.stripe_modo === pagos.modo &&
      !cuenta.de_la_casa &&
      !cuenta.cancela_al_acabar
    ) {
      try {
        await volverDeLaPausa(
          contexto,
          cuenta.organizacion_id,
          {
            vuelveAPlan: enPausa.vuelveA,
            vuelveAIntervalo: enPausa.intervalo,
            localesQueSiguen: (
              await conSusCierres(contexto, cuenta.organizacion_id, {
                localesActivos: cuenta.locales_activos,
              })
            ).localesQueSiguen,
            stripeSuscripcion: cuenta.stripe_suscripcion,
          },
          'reloj',
          'la Pausa llega a sus seis meses',
        );
        cuadrados += 1;
      } catch (fallo) {
        fallos += 1;
        await apuntarUnFallo(fallo, {
          mensaje: 'no se ha podido volver de la Pausa',
          correlacionId: contexto.correlacionId,
        });
      }
      continue;
    }

    // 1 ter · La de un solo local (0286), cada una en su día.
    const laCobra =
      pagos !== null &&
      cuenta.stripe_suscripcion !== null &&
      cuenta.stripe_modo === pagos.modo &&
      !cuenta.de_la_casa;
    for (const pausa of laCobra && !cuenta.cancela_al_acabar ? suyas : []) {
      if (!tocaVolverDeLaPausa(pausa.empezo, hoy)) continue;
      try {
        await volverDeLaPausaDeUno(contexto, pausa);
        cuadrados += 1;
      } catch (fallo) {
        fallos += 1;
        await apuntarUnFallo(fallo, {
          mensaje: 'un local no ha podido volver de la Pausa',
          correlacionId: contexto.correlacionId,
        });
      }
    }

    // 2 · Los locales, cuadrados con Stripe. Con cada uno en su plan no se adivina cuál falta: lo apunta
    // `poner_los_planes_al_dia`, y avisa si no cuadra.
    const cobraEsto =
      laCobra &&
      !porPlan.has(cuenta.organizacion_id) &&
      plan !== null &&
      plan !== 'pausa' &&
      (cuenta.estado === 'activa' || cuenta.estado === 'prueba') &&
      // **Solo sube** (0142): quien pagó tres locales y aún no ha creado los tres no ve bajar la cuota
      // de noche. Baja cuando lo pide quien paga.
      cuenta.locales_activos > (cuenta.locales_pagados ?? 0);
    if (cobraEsto) {
      const idDeStripe = cuenta.stripe_suscripcion ?? '';
      try {
        await cambiarLoQueSePaga(
          contexto,
          cuenta.organizacion_id,
          idDeStripe,
          {
            plan,
            intervalo,
            locales: cuenta.locales_activos,
            quedan: (
              await conSusCierres(contexto, cuenta.organizacion_id, {
                localesActivos: cuenta.locales_activos,
              })
            ).localesQueSiguen,
            mantieneLoPedido: true,
          },
          'reloj',
          'los locales, cuadrados',
        );
        cuadrados += 1;
      } catch (fallo) {
        fallos += 1;
        await apuntarUnFallo(fallo, {
          mensaje: 'no se han podido cuadrar los locales con Stripe',
          correlacionId: contexto.correlacionId,
        });
      }
    }
  }

  // 3 · La foto del uso de cada cliente, para el admin (A2 · 0041): «la actividad se
  // calcula cada noche» (Richi, 25-sep). Si falla, el día se repite en el latido
  // siguiente, como los correos.
  try {
    await hacerLaFotoDelUso(contexto, hoy);
  } catch (fallo) {
    fallos += 1;
    await apuntarUnFallo(fallo, {
      mensaje: 'no se ha podido hacer la foto del uso de los clientes',
      correlacionId: contexto.correlacionId,
    });
  }

  // 3½ · Las ventas (A4 · 0077): lo cobrado de antes de A4, una vez, y el correo del
  // lunes a los admins. Traer lo de antes no hace repetir el día: si Stripe no
  // contesta, sigue sin apuntarse y se intenta mañana. El correo sí: no se ha mandado.
  await sinPararElReloj(contexto, 'traer lo cobrado de antes', () =>
    traerLoCobradoDeAntes(contexto),
  );
  try {
    await mandarElCorreoDelLunes(contexto, hoy);
  } catch (fallo) {
    fallos += 1;
    await apuntarUnFallo(fallo, {
      mensaje: 'el correo de ventas del lunes no ha salido',
      correlacionId: contexto.correlacionId,
    });
  }

  // 4 · Los avisos de hace más de un mes: ya no avisan de nada (0052).
  await contexto.sql`
    delete from estook.aviso
     where actualizado_en < ${contexto.ahora.toISOString()}::timestamptz
                            - make_interval(days => ${DIAS_QUE_SE_GUARDA_UN_AVISO})
  `;

  // Y los enlaces de fotos que ya no valen (0225).
  await borrarLosEnlacesCaducados(contexto);

  // 5 · Lo que avisa el reloj (R2 · 0053), de las cuentas que pagan o están en
  // prueba. Sus fallos se apuntan y no hacen repetir el día: no cobran ni escriben
  // nada que no vuelva a salir mañana (`lo-que-avisa-el-reloj.ts`).
  const avisado = await loQueAvisaElReloj(contexto, queSeAvisan);

  return { correos, cuadrados, fallos, avisos: avisado.avisos, notas: avisado.notas };
}
