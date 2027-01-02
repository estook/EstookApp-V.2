import { z } from 'zod';
import {
  CORREO_DE_AYUDA,
  LOCALES_SIN_HABLAR_CON_NOSOTROS,
  comoCodigoDeVendedor,
  duranteEnLetra,
  elPrecioDeTodosConOferta,
  elPrecioEnLetra,
  porQueNoSePausaEnLetra,
  comoEsElNif,
  losDeCadaPlan,
  loQueSePagaPor,
  porQueNoSePuedePausar,
  type CodigoDePlan,
  type EscalonDeOferta,
  type Intervalo,
  type LoQuePaga,
} from '@estook/dominio';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { decidirDestino, guardarContexto } from '../acceso.ts';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import {
  cadaUnoAlQueTenia,
  cambiarLaCuota,
  laCuotaPorLocal,
  sinLoPedido,
  sinLosQueNoHaEmpezado,
  todosA,
  vanEnPlanesDistintos,
} from '../cada-local-su-plan.ts';
import { elCuponDeLaPagina, guardarSuOferta, laQueSeLleva, susOfertas } from '../la-oferta.ts';
import {
  guardarLosDatosFiscales,
  paraLaFactura,
  queAlliHayaTickets,
  suCuotaLlevaIva,
} from '../datos-fiscales.ts';
import {
  aplicarLoDeStripe,
  cambiarLaSuscripcion,
  conStripe,
  conSusCierres,
  elCatalogo,
  laAppPublica,
  laSuscripcionDe,
  losPagos,
  losPlanesAbiertos,
  sabeDePlanesPorLocal,
  type FilaDeSuscripcion,
} from '../pago.ts';
import {
  leFaltaElNif,
  cambiarLoQueSePaga,
  elDiaQueEmpezariaLaPausa,
  elMomentoQueSeVio,
  lasLineasDe,
  losLocalesDelCambio,
  losLocalesQueSePagan,
  losQueQuedan,
  losQueSeCierran,
  queNoPagueUnAnoDeMas,
  pedirLaBaja,
  quitarLoPedido,
  volverDeLaPausa,
} from '../lo-que-se-paga.ts';

/**
 * Pagar y llevar la suscripción (entrega E2 · decisión 0048).
 *
 * Todas piden «Plan y facturación» (`dato.facturacion`), que tienen quien dirige la
 * organización y su administrador de cuenta, y todas pasan **aunque la cuenta no
 * esté pagada** (`sinPagar`): son justo lo que hace falta para pagar.
 */

const PLANES_QUE_SE_ELIGEN = ['gestion', 'esencial', 'pro', 'pay', 'pausa'] as const;

const nifYNombre = {
  nif: z.string().trim().min(1).max(20),
  nombre: z.string().trim().min(2).max(120),
};

/**
 * Con qué datos sale la factura (0231), **con el domicilio en sus casillas** (0281). Opcional en Gestión; en los
 * demás planes, el NIF es obligatorio. La app de antes manda la dirección de corrido: se le sigue cogiendo.
 */
export const losDatosDeLaFactura = z.union([
  z
    .object({
      ...nifYNombre,
      calle: z.string().trim().min(1).max(120),
      numero: z.string().trim().min(1).max(20),
      codigo_postal: z
        .string()
        .trim()
        .regex(/^[0-9]{5}$/),
      municipio: z.string().trim().min(1).max(80),
    })
    .strict(),
  z.object({ ...nifYNombre, direccion: z.string().trim().min(5).max(300) }).strict(),
]);
export type LaFactura = z.infer<typeof losDatosDeLaFactura>;

/** El código postal que trae, para saber si la cuota lleva IVA. La app de antes no lo manda aparte. */
export const suCodigoPostal = (datos: LaFactura | undefined) =>
  datos !== undefined && 'codigo_postal' in datos ? datos.codigo_postal : undefined;

/**
 * Los pone en el cliente de Stripe y **en la ficha de la empresa**, de donde los cogen la facturación, el cobro
 * con tarjeta y la tienda (0281). El NIF, mirado antes: Stripe no comprueba su letra.
 */
export async function ponerLaFactura(
  contexto: Contexto,
  organizacionId: string,
  cliente: string,
  datos: LaFactura,
): Promise<void> {
  const nif = comoEsElNif(datos.nif);
  if (!nif.valido) {
    throw new FalloDeAplicacion('faltan_datos', { campos: ['nif'], porque: nif.porque });
  }
  const pagos = losPagos(contexto);
  if (!('codigo_postal' in datos)) {
    const { nombre, direccion: linea } = datos;
    await conStripe(contexto, () => pagos.ponerLaFactura(cliente, { nif: nif.nif, nombre, linea }));
    return;
  }
  const { nombre, calle, numero, codigo_postal: codigoPostal, municipio } = datos;
  const ficha = { nif: nif.nif, nombre, calle, numero, codigoPostal, municipio };
  await guardarLosDatosFiscales(contexto, organizacionId, ficha);
  await conStripe(contexto, () => pagos.ponerLaFactura(cliente, paraLaFactura(ficha)));
}

/**
 * **Próximamente** (0160): Esencial y Pay se enseñan, pero no se contratan todavía. Quien ya
 * tenía el plan sigue con él, y puede cambiar de mensual a anual o volver a él de la Pausa.
 */
export async function noSiEsProximamente(
  contexto: Contexto,
  plan: CodigoDePlan,
  elQueTiene: CodigoDePlan | null,
): Promise<void> {
  if (plan === elQueTiene || plan === 'pausa') return;
  if (!(await losPlanesAbiertos(contexto)).includes(plan)) {
    throw new FalloDeAplicacion('plan_proximamente');
  }
}

/**
 * El texto junto al botón de pagar de Stripe: la renovación y cómo cancelar (0048, ocho). Y con una oferta,
 * **lo que se paga y lo que viene después** (0247): la página de Stripe no siempre sabe contarlo entero.
 */
function elAvisoDelPago(
  diasDePrueba: number | null,
  oferta: string | null,
  llevaIva: boolean,
): string {
  const renovacion = `La suscripción se renueva sola al final de cada periodo, al precio de tu plan${llevaIva ? ' más IVA' : ''}. La cancelas cuando quieras en Estook, en Ajustes › Plan y locales, y sigue hasta el final de lo pagado, que no se devuelve.`;
  const conOferta = oferta === null ? '' : `${oferta} `;
  return diasDePrueba === null
    ? `${conOferta}${renovacion}`
    : `Hoy no se cobra nada: tu prueba dura ${String(diasDePrueba)} ${diasDePrueba === 1 ? 'día' : 'días'} y el primer cobro es al acabar. ${conOferta}Si cancelas antes, no se te cobra nada. ${renovacion}`;
}

/** «Con tu oferta pagas 55,20 € más IVA al mes el primer mes, y después 69 €.» Nulo sin descuento. */
function loQuePagaConSuOferta(
  escalones: readonly EscalonDeOferta[],
  paga: LoQuePaga,
  llevaIva: boolean,
): string | null {
  const { intervalo } = paga;
  const p = elPrecioDeTodosConOferta(escalones, paga);
  if (p.antes === null) return null;
  const despues = p.despues.map((x) => `${elPrecioEnLetra(x)} €`);
  const luego =
    despues.length === 0
      ? ''
      : `, y después ${despues.length === 1 ? (despues[0] ?? '') : `${despues.slice(0, -1).join(', ')} y ${despues.at(-1) ?? ''}`}`;
  return `Con tu oferta pagas ${elPrecioEnLetra(p.precio)} €${llevaIva ? ' más IVA' : ''} ${intervalo === 'mes' ? 'al mes' : 'al año'} ${duranteEnLetra(p.meses, intervalo)}${luego}.`;
}

export async function laMia(
  contexto: Contexto,
): Promise<{ organizacionId: string; fila: FilaDeSuscripcion }> {
  const organizacionId = laOrganizacionDeLaSesion(contexto);
  const fila = await laSuscripcionDe(contexto, organizacionId);
  if (fila === null) throw new FalloDeAplicacion('no_existe');
  return { organizacionId, fila: await conSusCierres(contexto, organizacionId, fila) };
}

/** Si la suscripción de Stripe es de este modo (una de prueba no vale con la clave real). */
export function tieneStripe(
  fila: FilaDeSuscripcion,
  modo: string,
): fila is FilaDeSuscripcion & { stripeSuscripcion: string } {
  return fila.stripeSuscripcion !== null && fila.stripeModo === modo;
}

/** Lo que deja una suscripción de prueba y no vale para la de verdad (0222). */
const SIN_LO_DE_PRUEBA = {
  estado: 'pendiente_de_pago',
  plan: null,
  intervalo: null,
  locales_pagados: null,
  prueba_hasta: null,
  periodo_hasta: null,
  cancela_al_acabar: false,
  impago: false,
  tarjeta: null,
  pausa_empezo: null,
  vuelve_a_plan: null,
  vuelve_a_intervalo: null,
  pide_plan: null,
  pide_intervalo: null,
  pide_locales: null,
  pide_el: null,
} as const;

// ── Empezar a pagar ──────────────────────────────────────────────────────────

export const entradaEmpezarAPagar = z
  .object({
    plan: z.enum(['gestion', 'esencial', 'pro', 'pay']),
    intervalo: z.enum(['mes', 'ano']),
    /** «Necesito factura con NIF». Sin ella, en Gestión se paga con recibo; en los demás lo pide Stripe. */
    factura: losDatosDeLaFactura.optional(),
    /**
     * Cuántos locales se pagan (la pausa del 8-nov, 0142): se dice al pagar, y en el alta solo
     * se les pone nombre. Nunca menos de los que ya hay. Hasta diez; con más, se habla con
     * nosotros.
     */
    locales: z.number().int().min(1).max(LOCALES_SIN_HABLAR_CON_NOSOTROS).optional(),
    /** El plan de cada uno, si no van todos en el mismo (0286): uno por local, en su orden. Manda sobre `plan`. */
    planes: z
      .array(z.enum(['gestion', 'esencial', 'pro', 'pay']))
      .min(1)
      .max(LOCALES_SIN_HABLAR_CON_NOSOTROS)
      .optional(),
    /** Con dos ofertas, cuál: la del código de su vendedor o la que hay para todos (0247). */
    oferta: z.enum(['codigo', 'general']).optional(),
  })
  .strict();

/** Lo que se va a pagar: un plan para todos, o el de cada uno. Nunca menos locales de los que hay. */
function loQueVaAPagar(
  { plan, intervalo, locales, planes }: z.infer<typeof entradaEmpezarAPagar>,
  activos: number,
): LoQuePaga {
  const todos = Math.max(1, activos, locales ?? 1, planes?.length ?? 1);
  // Si falta alguno por decir, el de la cuenta.
  const cada = Array.from({ length: todos }, (_, i) => planes?.[i] ?? plan);
  return loQueSePagaPor(cada, intervalo) ?? { plan, intervalo, locales: todos };
}

/**
 * Los locales que ya hay, con el plan que se les ha puesto en «Elige tu plan», en su orden. Se apunta antes de
 * pagar: al volver de Stripe ya está cada uno en el suyo. Con todos en el mismo, ninguno lleva el suyo aparte.
 */
async function cadaUnoConElSuyo(
  contexto: Contexto,
  organizacionId: string,
  paga: LoQuePaga,
  planes: readonly CodigoDePlan[],
): Promise<void> {
  if (!(await sabeDePlanesPorLocal(contexto))) {
    if (paga.porPlan == null) return;
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Estook se está actualizando. Vuelve a probar en un rato.',
    });
  }
  const locales = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.local
     where organizacion_id = ${organizacionId}::uuid and activo order by creado_en, id
  `;
  await contexto.sql`
    select estook.poner_los_planes(${organizacionId}::uuid, ${JSON.stringify(
      locales.map(({ id }, i) => ({
        id,
        plan: paga.porPlan == null ? null : (planes[i] ?? paga.plan),
        pide: null,
      })),
    )}::text::jsonb)
  `;
}

/**
 * La página de pago de Stripe, para la organización de la sesión.
 *
 * La cantidad son los locales que dice al pagar, nunca menos de los activos (0142), y desde
 * tres va el precio de grupo, un 5 % menos cada uno (0160). Los días de prueba son los que se guardaron al crear la cuenta, y
 * solo la primera vez: quien ya tuvo una suscripción no vuelve a probar gratis.
 */
export const empezarAPagar = comando<z.infer<typeof entradaEmpezarAPagar>, { url: string }>({
  nombre: 'empezar_a_pagar',
  entrada: entradaEmpezarAPagar,
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const pagos = losPagos(contexto);
    const { organizacionId, fila } = await laMia(contexto);
    if (fila.deLaCasa)
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Esta cuenta es de la casa: no se cobra.',
      });
    if (
      tieneStripe(fila, pagos.modo) &&
      (fila.estado === 'activa' || fila.estado === 'prueba' || fila.estado === 'impago')
    ) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Ya tienes una suscripción. La llevas desde Ajustes › Plan y locales.',
      });
    }

    // Con la clave de prueba puesta otra vez, quien paga de verdad no pasa a una de prueba (0222).
    if (pagos.modo === 'prueba' && fila.stripeModo === 'real' && fila.stripeSuscripcion !== null) {
      throw new FalloDeAplicacion('pago_no_disponible');
    }

    const paga = loQueVaAPagar(entrada, fila.localesActivos);
    const { plan } = paga;
    for (const { plan: uno } of losDeCadaPlan(paga)) {
      await noSiEsProximamente(contexto, uno, null);
      await queAlliHayaTickets(contexto, organizacionId, uno, suCodigoPostal(entrada.factura));
    }
    const catalogo = await elCatalogo(contexto);
    const lineas = await lasLineasDe(contexto, paga);
    await cadaUnoConElSuyo(contexto, organizacionId, paga, entrada.planes ?? []);

    // El cliente de Stripe, uno por organización y modo.
    let cliente = fila.stripeModo === pagos.modo ? fila.stripeCliente : null;
    // Lo que pagó con la tarjeta de prueba no cuenta (0222): empieza de cero, con sus días gratis.
    const desdeCero = fila.conTarjetaDePrueba;
    if (cliente === null) {
      const quien = await contexto.sql<{ correo: string; organizacion: string }[]>`
        select p.correo, o.nombre as organizacion
          from estook.persona p, estook.organizacion o
         where p.id = ${contexto.personaId} and o.id = ${organizacionId}
      `;
      const datos = quien[0];
      if (datos === undefined) throw new FalloDeAplicacion('sin_sesion');
      const nuevo = await conStripe(contexto, () =>
        pagos.crearCliente({ correo: datos.correo, nombre: datos.organizacion, organizacionId }),
      );
      cliente = nuevo;
      await cambiarLaSuscripcion(
        contexto,
        organizacionId,
        {
          stripe_cliente: nuevo,
          stripe_modo: pagos.modo,
          stripe_suscripcion: null,
          ...(desdeCero ? SIN_LO_DE_PRUEBA : {}),
        },
        `persona:${contexto.personaId ?? ''}`,
        desdeCero ? 'lo de antes era con una tarjeta de prueba' : 'el cliente de Stripe',
      );
    }

    if (entrada.factura !== undefined) {
      await ponerLaFactura(contexto, organizacionId, cliente, entrada.factura);
    }
    const llevaIva = await suCuotaLlevaIva(
      contexto,
      organizacionId,
      suCodigoPostal(entrada.factura),
    );

    const primeraVez = fila.stripeSuscripcion === null || desdeCero;
    // Su oferta, solo la primera vez (0076, 0247): quien ya pagó y vuelve paga el precio normal.
    const oferta = primeraVez
      ? laQueSeLleva(await susOfertas(contexto, organizacionId, fila.diasDePrueba), entrada.oferta)
      : null;
    const diasDePrueba = primeraVez ? (oferta?.dias ?? fila.diasDePrueba) : null;
    const escalones = oferta?.escalones ?? [];
    await guardarSuOferta(contexto, organizacionId, oferta);
    const cupon = await elCuponDeLaPagina(contexto, escalones, paga, diasDePrueba !== null);
    const app = laAppPublica();
    const pago = await conStripe(contexto, () =>
      pagos.crearPago({
        cliente,
        lineas,
        diasDePrueba,
        organizacionId,
        iva: llevaIva ? catalogo.iva : catalogo.sinIva,
        exito: `${app}?pago=hecho&sesion={CHECKOUT_SESSION_ID}`,
        cancelar: `${app}?pago=cancelado`,
        aviso: elAvisoDelPago(
          diasDePrueba,
          loQuePagaConSuOferta(escalones, paga, llevaIva),
          llevaIva,
        ),
        cupon,
        conOferta: escalones.length > 0,
        pideElNif: plan !== 'gestion' && entrada.factura === undefined,
        conSuFactura: entrada.factura !== undefined,
      }),
    );
    return { url: pago.url };
  },
});

// ── El código de su vendedor, hasta el primer pago ───────────────────────────

/**
 * Poner o cambiar el código en «Elige tu plan» (0245): a quien se le pasó al crear la cuenta. **Hasta su
 * primer pago**, y solo quien lleva la facturación; después lo pone un administrador de Estook, con motivo.
 */
export const ponerMiCodigo = comando<{ codigo: string }, { codigo: string }>({
  nombre: 'poner_mi_codigo',
  entrada: z.object({ codigo: z.string().trim().min(1).max(40) }).strict(),
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const { organizacionId, fila } = await laMia(contexto);
    if (fila.deLaCasa || (fila.stripeSuscripcion !== null && !fila.conTarjetaDePrueba)) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: `El código se pone antes del primer pago. Escríbenos a ${CORREO_DE_AYUDA} y lo miramos.`,
      });
    }
    const codigo = comoCodigoDeVendedor(entrada.codigo);
    const [fijado] =
      codigo === null
        ? []
        : await contexto.sql<{ codigo: string | null }[]>`
            select plataforma.poner_mi_codigo(
              ${organizacionId}::uuid, ${codigo}, ${fila.conTarjetaDePrueba}
            ) as codigo
          `;
    if (fijado?.codigo == null) {
      throw new FalloDeAplicacion('no_existe', {
        campos: ['codigo'],
        porque: 'Ese código no existe o ya no vale. Puedes seguir sin él.',
      });
    }
    return { codigo: fijado.codigo };
  },
});

// ── Volver de pagar ──────────────────────────────────────────────────────────

export const entradaVolverDelPago = z
  .object({
    sesion: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .regex(/^[A-Za-z0-9_]+$/),
  })
  .strict();

/**
 * Al volver de Stripe, se pregunta a Stripe cómo ha ido, sin esperar a su aviso: así
 * quien acaba de pagar entra en el momento. El aviso llega después y no cambia nada.
 */
export const volverDelPago = comando<z.infer<typeof entradaVolverDelPago>, { como: string }>({
  nombre: 'volver_del_pago',
  entrada: entradaVolverDelPago,
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const pagos = losPagos(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const pago = await conStripe(contexto, () => pagos.leerPago(entrada.sesion));
    // Una página de pago de otra organización no se aplica aquí, diga lo que diga la dirección.
    if (pago.organizacionId !== organizacionId || pago.suscripcion === null) {
      return { como: 'sin_pagar' };
    }
    const idDeStripe = pago.suscripcion;
    const suscripcion = await conStripe(contexto, () => pagos.leerSuscripcion(idDeStripe));
    await aplicarLoDeStripe(
      contexto,
      organizacionId,
      suscripcion,
      pagos.modo,
      `persona:${contexto.personaId ?? ''}`,
      'vuelve de pagar',
    );
    // Y la sesión, a su local: entró sin él, porque sin pagar no había a dónde ir.
    const destino = await decidirDestino(contexto, contexto.sesion);
    if (destino.organizacionId === organizacionId) {
      await guardarContexto(contexto, destino.organizacionId, destino.localId);
    }
    return { como: suscripcion.estadoDeStripe };
  },
});

// ── El portal: la tarjeta y las facturas ─────────────────────────────────────

export const abrirElPortal = comando<Record<string, never>, { url: string }>({
  nombre: 'abrir_el_portal',
  entrada: z.object({}).strict(),
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto) {
    const pagos = losPagos(contexto);
    const { fila } = await laMia(contexto);
    if (fila.stripeCliente === null || fila.stripeModo !== pagos.modo) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Todavía no hay ninguna tarjeta ni factura.',
      });
    }
    const cliente = fila.stripeCliente;
    const catalogo = await elCatalogo(contexto);
    const url = await conStripe(contexto, () =>
      pagos.crearPortal(cliente, catalogo.portal, `${laAppPublica()}#/ajustes/suscripcion`),
    );
    return { url };
  },
});

// ── Cambiar de plan ──────────────────────────────────────────────────────────

export const entradaCambiarDePlan = z
  .object({
    plan: z.enum(PLANES_QUE_SE_ELIGEN),
    intervalo: z.enum(['mes', 'ano']),
    /** Al salir de Gestión sin NIF puesto, hace falta: `pideElNif` en `cuanto_se_cobra` (0231). */
    factura: losDatosDeLaFactura.optional(),
    /** El de `cuanto_se_cobra`: se cobra lo mismo que se enseñó (0223). */
    momento: z.number().int().positive().optional(),
  })
  .strict();

/**
 * Cambia el plan, o de mensual a anual (0227). **Subir entra al momento** y se cobra hoy la diferencia; si
 * el banco no lo aprueba, el plan sigue como estaba. **Bajar entra al acabar lo pagado**, y hasta ese día
 * se puede quitar. Elegir el plan de hoy quita lo pedido.
 *
 * **La Pausa** (0135) es una bajada más: empieza al acabar lo pagado. Se puede **una vez cada doce meses**
 * y no en la prueba ni debiendo (`porQueNoSePuedePausar`). De ella se vuelve cuando se quiera, y sola el
 * día que llega a los seis meses (el reloj).
 */
export const cambiarDePlan = comando<
  z.infer<typeof entradaCambiarDePlan>,
  { plan: CodigoDePlan; intervalo: Intervalo; cuando: 'hoy' | 'al_acabar' | 'igual' }
>({
  nombre: 'cambiar_de_plan',
  entrada: entradaCambiarDePlan,
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const pagos = losPagos(contexto);
    const { organizacionId, fila } = await laMia(contexto);
    if (!tieneStripe(fila, pagos.modo)) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Todavía no hay ningún plan pagado que cambiar.',
      });
    }
    const quien = `persona:${contexto.personaId ?? ''}`;
    const { plan } = entrada;
    const pausar = plan === 'pausa';
    if (pausar) {
      const no = porQueNoSePuedePausar(
        fila,
        fila.pausaEmpezo,
        elDiaQueEmpezariaLaPausa(fila, contexto.ahora),
      );
      if (no !== null) {
        throw new FalloDeAplicacion('faltan_datos', { porque: porQueNoSePausaEnLetra(no) });
      }
    }
    // Volver de la Pausa al plan de antes, con su intervalo: «Volver» en la pantalla.
    if (fila.plan === 'pausa' && !pausar && plan === fila.vuelveAPlan) {
      await volverDeLaPausa(
        contexto,
        organizacionId,
        fila,
        quien,
        'vuelve de la Pausa',
        elMomentoQueSeVio(contexto, entrada.momento),
        await cadaUnoAlQueTenia(contexto, organizacionId, fila),
      );
      return { plan, intervalo: fila.vuelveAIntervalo ?? 'mes', cuando: 'hoy' };
    }

    await noSiEsProximamente(contexto, plan, fila.plan);
    if (vanEnPlanesDistintos(fila)) {
      const cuando = await cambiarATodos(contexto, organizacionId, fila, entrada, quien);
      return { plan, intervalo: pausar ? 'mes' : entrada.intervalo, cuando };
    }
    // Quien ya tenía Estook TPV puede cambiar cómo paga: lo que no se hace es venderlo donde no va a funcionar.
    if (fila.plan === 'gestion' || fila.plan === 'esencial') {
      await queAlliHayaTickets(contexto, organizacionId, plan, suCodigoPostal(entrada.factura));
    }
    if (entrada.factura !== undefined && fila.stripeCliente !== null) {
      await ponerLaFactura(contexto, organizacionId, fila.stripeCliente, entrada.factura);
    } else if (await leFaltaElNif(contexto, fila, plan)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['nif'],
        porque: 'Con este plan emites tickets, y Hacienda pide tu NIF. Escríbelo para seguir.',
      });
    }
    const intervalo: Intervalo = pausar ? 'mes' : entrada.intervalo;
    queNoPagueUnAnoDeMas(fila, { plan, intervalo });
    const cuando = await cambiarLoQueSePaga(
      contexto,
      organizacionId,
      fila.stripeSuscripcion,
      {
        plan,
        intervalo,
        locales: losLocalesDelCambio(fila, { plan, intervalo }),
        quedan: losQueQuedan(fila),
        ...elMomentoQueSeVio(contexto, entrada.momento),
      },
      quien,
      pausar ? 'pide la Pausa' : `cambia a ${plan} (${intervalo})`,
    );
    return { plan, intervalo, cuando };
  },
});

/**
 * Un cambio para todos cuando cada uno lleva el suyo (0286). Con el plan mayor —el que sale como el de la
 * cuenta— **cada uno sigue en el que tiene** y solo cambia cada cuánto se paga, o se quita lo pedido; con otro,
 * o con la Pausa, pasan todos a ese. Los que se van a cerrar siguen igual.
 */
export async function laCuotaDeTodosEn(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion,
  { plan, intervalo }: { readonly plan: CodigoDePlan; readonly intervalo: Intervalo },
) {
  const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
  if (plan === 'pausa') {
    return { antes, cuota: todosA(antes, 'pausa'), cada: { ...antes.cada, luego: 'mes' as const } };
  }
  const cuota = plan === fila.plan ? antes.cuota : todosA(antes, plan);
  if (intervalo === antes.cada.hoy) {
    // El de hoy, otra vez: se quita lo que hubiera pedido.
    return {
      antes,
      cuota: plan === fila.plan ? sinLoPedido(antes) : cuota,
      cada: { hoy: intervalo, luego: intervalo },
    };
  }
  // De mes a año se paga hoy, y quita lo pedido. De año a mes espera, y lo de cada uno sigue.
  return intervalo === 'ano' || antes.enPrueba
    ? { antes, cuota: sinLoPedido({ cuota }), cada: { hoy: intervalo, luego: intervalo } }
    : { antes, cuota, cada: { hoy: antes.cada.hoy, luego: intervalo } };
}

async function cambiarATodos(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion & { stripeSuscripcion: string },
  entrada: z.infer<typeof entradaCambiarDePlan>,
  quien: string,
): Promise<'hoy' | 'al_acabar' | 'igual'> {
  if (entrada.plan !== 'pausa')
    queNoPagueUnAnoDeMas(fila, { plan: entrada.plan, intervalo: entrada.intervalo });
  const { antes, ...despues } = await laCuotaDeTodosEn(contexto, organizacionId, fila, entrada);
  return cambiarLaCuota(
    contexto,
    organizacionId,
    fila.stripeSuscripcion,
    antes,
    { ...despues, ...elMomentoQueSeVio(contexto, entrada.momento) },
    quien,
    entrada.plan === 'pausa' ? 'pide la Pausa' : `cambia a ${entrada.plan} (${entrada.intervalo})`,
  );
}

/** Quita la bajada pedida, o la Pausa, si todavía no ha llegado el día (0227). */
export const quitarElCambioPedido = comando<Record<string, never>, { quitado: true }>({
  nombre: 'quitar_el_cambio_pedido',
  entrada: z.object({}).strict(),
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto) {
    const pagos = losPagos(contexto);
    const { organizacionId, fila } = await laMia(contexto);
    if (!tieneStripe(fila, pagos.modo)) {
      throw new FalloDeAplicacion('no_existe', { porque: 'No hay ningún cambio pedido.' });
    }
    const quien = `persona:${contexto.personaId ?? ''}`;
    if (vanEnPlanesDistintos(fila)) {
      const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
      await cambiarLaCuota(
        contexto,
        organizacionId,
        fila.stripeSuscripcion,
        antes,
        { cuota: sinLoPedido(antes), cada: { hoy: antes.cada.hoy, luego: antes.cada.hoy } },
        quien,
        'quita lo que había pedido',
      );
      return { quitado: true };
    }
    if (losQueSeCierran(fila) > 0 && fila.plan !== null) {
      // Un local que se va a cerrar no es un cambio de plan: sigue pedido (0234).
      await cambiarLoQueSePaga(
        contexto,
        organizacionId,
        fila.stripeSuscripcion,
        { plan: fila.plan, intervalo: fila.intervalo ?? 'mes', locales: losQueQuedan(fila) },
        quien,
        'quita lo que había pedido, y sigue el cierre de un local',
      );
      return { quitado: true };
    }
    await quitarLoPedido(contexto, organizacionId, fila.stripeSuscripcion, quien);
    return { quitado: true };
  },
});

// ── Cancelar y reanudar ──────────────────────────────────────────────────────

function cancelarOReanudar(nombre: string, cancelar: boolean) {
  return comando<Record<string, never>, { cancelaAlAcabar: boolean; hasta: string | null }>({
    nombre,
    entrada: z.object({}).strict(),
    exige: 'dato.facturacion',
    sinPagar: true,

    async ejecutar(contexto) {
      const pagos = losPagos(contexto);
      const { organizacionId, fila } = await laMia(contexto);
      if (!tieneStripe(fila, pagos.modo)) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'No hay ninguna suscripción que cancelar.',
        });
      }
      const nueva = await pedirLaBaja(
        contexto,
        organizacionId,
        fila.stripeSuscripcion,
        cancelar,
        `persona:${contexto.personaId ?? ''}`,
        cancelar ? 'cancela al acabar el periodo' : 'la reanuda',
      );
      return {
        cancelaAlAcabar: nueva.cancelaAlAcabar,
        hasta: nueva.pruebaHasta ?? nueva.periodoHasta,
      };
    },
  });
}

/**
 * Cancela **al acabar lo pagado**: hasta entonces todo sigue igual. En la prueba, no se cobra nada. Si
 * había una bajada pedida, la baja ocupa su sitio (0227).
 */
export const cancelarLaSuscripcion = cancelarOReanudar('cancelar_la_suscripcion', true);

/** Deshace la cancelación, si todavía no ha llegado el día. */
export const reanudarLaSuscripcion = cancelarOReanudar('reanudar_la_suscripcion', false);

// ── Al crear un local ────────────────────────────────────────────────────────

/**
 * La cuota sigue a los locales (0048, cinco): al crear uno, se cambia en Stripe y se cobra hoy la
 * diferencia, pague al mes o al año (0227). Si Stripe no contesta o el banco no lo aprueba, falla el
 * comando entero y el local no se crea: mejor eso que un local sin cobrar. Lo llama `crear_local`.
 *
 * Al crear un local la cuota **solo sube** (0142): quien pagó tres al empezar no la ve bajar al crear el
 * segundo. Baja cuando lo pide quien paga, con «Solo tengo estos», y al acabar lo pagado.
 */
export async function laCuotaSigueALosLocales(
  contexto: Contexto,
  organizacionId: string,
  { bajar = false, momento }: { readonly bajar?: boolean; readonly momento?: number } = {},
): Promise<void> {
  const pagos = contexto.pagos;
  if (pagos === null) return;
  const suya = await laSuscripcionDe(contexto, organizacionId);
  if (suya === null || suya.deLaCasa || suya.esEjemplo || !tieneStripe(suya, pagos.modo)) return;
  const fila = await conSusCierres(contexto, organizacionId, suya);
  if (fila.estado !== 'activa' && fila.estado !== 'prueba' && fila.estado !== 'impago') return;
  if (vanEnPlanesDistintos(fila)) {
    // Con cada uno en su plan, un local nuevo se paga al crearlo o al volver a abrirlo, que es donde se sabe cuál.
    if (!bajar) return;
    const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
    await cambiarLaCuota(
      contexto,
      organizacionId,
      fila.stripeSuscripcion,
      antes,
      { cuota: sinLosQueNoHaEmpezado(antes) },
      `persona:${contexto.personaId ?? ''}`,
      'solo tiene estos locales',
    );
    return;
  }
  await losLocalesQueSePagan(
    contexto,
    organizacionId,
    fila,
    bajar,
    `persona:${contexto.personaId ?? ''}`,
    bajar ? 'solo tiene estos locales' : 'un local más',
    elMomentoQueSeVio(contexto, momento),
  );
}

// ── Solo tengo estos (la pausa del 8-nov, 0142) ──────────────────────────────

/**
 * Quien pagó más locales de los que al final ha creado: la cuota baja a los que hay **al acabar lo
 * pagado** (0227), y en los días gratis, al momento. Lo pide quien paga.
 */
export const ajustarMiCuotaAMisLocales = comando<Record<string, never>, { locales: number }>({
  nombre: 'ajustar_mi_cuota_a_mis_locales',
  entrada: z.object({}).strict(),
  exige: 'dato.facturacion',

  async ejecutar(contexto) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await laCuotaSigueALosLocales(contexto, organizacionId, { bajar: true });
    const fila = await laSuscripcionDe(contexto, organizacionId);
    return {
      locales: Math.max(
        1,
        fila?.pide?.locales ?? fila?.localesPagados ?? fila?.localesActivos ?? 1,
      ),
    };
  },
});
