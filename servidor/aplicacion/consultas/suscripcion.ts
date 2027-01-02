import { z } from 'zod';
import {
  conSuDescuento,
  cuandoAcabaLaPausa,
  elMesDelCliente,
  laCuota,
  loQueDescuentaElCobro,
  loQueLeQueda,
  porQueNoSePausaEnLetra,
  porQueNoSePuedePausar,
  type CodigoDePlan,
  type ComoEstaLaCuenta,
  type EscalonDeOferta,
  type EstadoDeSuscripcion,
  type Intervalo,
} from '@estook/dominio';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  comoEstaAhora,
  conStripe as hablandoConStripe,
  conSusCierres,
  laSuscripcionDe,
  losPagos,
  losPlanesAbiertos,
  type FilaDeSuscripcion,
} from '../pago.ts';
import {
  losCodigosDeSusLocales,
  losDatosFiscales,
  suCuotaLlevaIva,
  type DatosFiscales,
} from '../datos-fiscales.ts';
import { losLocalesDeLaCuenta, type UnLocalDeLaCuenta } from '../cerrar-un-local.ts';
import { laOfertaDe, laQueSeLleva, susOfertas, type OfertaQueSeVe } from '../la-oferta.ts';
import {
  laCobraStripe,
  loQueSePagaAlCerrar,
  porQueNoSeCierra,
} from '../comandos/cerrar-un-local.ts';
import {
  laCuotaConSuOferta,
  leFaltaElNif,
  elDiaQueEmpezariaLaPausa,
  loQueCostaria,
  losLocalesDelCambio,
  losQueQuedan,
  queNoPagueUnAnoDeMas,
  soloPideCerrar,
  type LoQueSeCobraAlCambiar,
} from '../lo-que-se-paga.ts';

/**
 * La suscripción de tu organización (entrega E2 · decisión 0048): lo que enseñan
 * Elegir plan y Ajustes → Suscripción. «Que la vea desde ahí, todos los datos:
 * cuánto queda, renovación, cancelación» (Richi, 25-sep).
 */
export interface MiSuscripcion {
  readonly como: ComoEstaLaCuenta;
  /** En impago, los días que quedan hasta solo lectura. */
  readonly diasQuedan: number | null;
  readonly estado: EstadoDeSuscripcion;
  readonly deLaCasa: boolean;
  readonly plan: CodigoDePlan | null;
  readonly intervalo: Intervalo | null;
  /** Los locales por los que se paga, y los que hay. */
  readonly locales: number;
  readonly localesActivos: number;
  /** Lo que se paga cada periodo, en céntimos y **sin IVA**: el IVA va aparte (0135). */
  readonly cuota: number | null;
  readonly pruebaHasta: string | null;
  /** Cuándo se renueva, o cuándo acaba si está cancelada. */
  readonly periodoHasta: string | null;
  readonly cancelaAlAcabar: boolean;
  readonly tarjeta: string | null;
  /** Los días de prueba que tiene para empezar, si nunca ha pagado. */
  readonly diasDePrueba: number | null;
  readonly conStripe: boolean;
  /** Si el pago con tarjeta está abierto (hay clave de Stripe). */
  readonly pagoAbierto: boolean;
  /** Los planes que se pueden contratar ahora (0232): los demás salen como «Próximamente». */
  readonly seContratan: readonly CodigoDePlan[];
  /** Lo que pasará con un local más: el plan y la cuota nuevos. */
  readonly conUnLocalMas: { readonly plan: CodigoDePlan; readonly cuota: number | null } | null;
  /**
   * Las ofertas que puede llevarse al pagar (0247): la del código de su vendedor y la que hay para todos.
   * No se suman: con las dos, elige. Nulo si ya ha pagado alguna vez.
   */
  readonly ofertas: {
    readonly codigo: OfertaQueSeVe | null;
    readonly general: OfertaQueSeVe | null;
  } | null;
  /** La que ya lleva, desde su próximo cobro. Nula si no lleva, o si ya se le ha acabado. */
  readonly suOferta: SuOfertaPorDelante | null;
  /** Lo de la app de antes de la 0247: el descuento del primer mes del código con que llegó. */
  readonly descuento: { readonly codigo: string; readonly porcentaje: number } | null;
  /**
   * En Pausa (0135): desde cuándo, el día que vuelve sola (a los seis meses) y a qué plan.
   * Nulo si no está en Pausa.
   */
  readonly pausa: {
    readonly desde: string;
    readonly vuelveSola: string;
    readonly vuelveA: CodigoDePlan;
    readonly vuelveAIntervalo: Intervalo;
  } | null;
  /** Por qué no puede pausar, en una frase. Nulo: puede. */
  readonly noPuedePausar: string | null;
  /**
   * Lo que ha pedido para cuando acabe lo pagado (0227): a qué pasa, cuándo, y lo que pagará desde
   * entonces, en céntimos y sin IVA. Se puede quitar hasta ese día.
   */
  readonly pide: {
    readonly plan: CodigoDePlan;
    readonly intervalo: Intervalo;
    readonly locales: number;
    readonly el: string;
    readonly cuota: number | null;
    /** Es solo por los restaurantes que se cierran (0234): se quita en cada uno, y no como un cambio. */
    readonly soloPorCerrar: boolean;
  } | null;
  /** Los restaurantes de la cuenta (0234), abiertos y cerrados. Nulo si la base aún no sabe cerrarlos. */
  readonly restaurantes: readonly UnLocalDeLaCuenta[] | null;
  /** La ficha de la empresa (0281): lo que ya se ha escrito sale puesto. Nula si no está. */
  readonly datosFiscales: DatosFiscales | null;
  /** Si su cuota lleva IVA: en Canarias, Ceuta y Melilla, no (0281). */
  readonly llevaIva: boolean;
  /** Los códigos postales de sus locales, para decir al pagar si allí se pueden hacer tickets. */
  readonly codigosDeLosLocales: readonly string[];
}

export interface SuOfertaPorDelante {
  /** El código de su vendedor. Nulo: la que había para todos. */
  readonly codigo: string | null;
  /** Lo que queda de ella, contado desde el próximo cobro: con esto salen los precios de los demás planes. */
  readonly escalones: readonly EscalonDeOferta[];
  /** Lo que se le cobra la próxima vez, en céntimos y sin IVA. */
  readonly cuota: number;
}

/** Lo que le queda de su oferta a quien ya paga, o está en sus días gratis. */
async function loQueLeQuedaDeSuOferta(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion,
  cuota: number | null,
): Promise<SuOfertaPorDelante | null> {
  if (fila.stripeSuscripcion === null || fila.plan === null || cuota === null) return null;
  const suya = await laOfertaDe(contexto, organizacionId);
  const proximo = fila.periodoHasta;
  if (suya === null || proximo === null) return null;
  if (suya.suscripcion !== null && suya.suscripcion !== fila.stripeSuscripcion) return null;
  const primerCobro = suya.primerCobro ?? new Date(proximo);
  const queda = loQueLeQueda(suya.escalones, elMesDelCliente(primerCobro, new Date(proximo)));
  if (!queda.some((e) => Object.values(e.menos).some((n) => n > 0))) return null;
  const de = { plan: fila.plan, intervalo: fila.intervalo ?? 'mes' };
  return {
    codigo: suya.codigo,
    escalones: queda,
    cuota: conSuDescuento(cuota, loQueDescuentaElCobro(queda, de, 1)),
  };
}

export const miSuscripcion = consulta<Record<string, never>, MiSuscripcion>({
  nombre: 'mi_suscripcion',
  entrada: z.object({}).strict(),
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const suya = await laSuscripcionDe(contexto, organizacionId);
    if (suya === null) throw new FalloDeAplicacion('no_existe');
    const fila = await conSusCierres(contexto, organizacionId, suya);

    const ahora = comoEstaAhora(fila, contexto.ahora);
    const conStripe =
      fila.stripeSuscripcion !== null &&
      (contexto.pagos === null || fila.stripeModo === contexto.pagos.modo);
    const locales = Math.max(1, fila.localesPagados ?? fila.localesActivos);
    const intervalo = fila.intervalo ?? 'mes';
    // Un local más **que ya está pagado** no cambia la cuota (0142): no se dice nada.
    const siguiente =
      fila.plan === null ||
      fila.plan === 'pausa' ||
      fila.deLaCasa ||
      fila.localesActivos + 1 <= locales
        ? null
        : fila.plan;
    // Lo que pagó con la tarjeta de prueba no cuenta (0222): elige otra vez.
    const sinPagarNunca =
      !fila.deLaCasa && (fila.stripeSuscripcion === null || fila.conTarjetaDePrueba);
    const ofertas = sinPagarNunca
      ? await susOfertas(contexto, organizacionId, fila.diasDePrueba)
      : null;
    const deSuCodigo = ofertas?.codigo ?? null;
    const [primero, ...siguen] = deSuCodigo?.escalones ?? [];
    const cuota = fila.plan === null ? null : laCuota(fila.plan, intervalo, locales);
    const noPausa = porQueNoSePuedePausar(
      fila,
      fila.pausaEmpezo,
      elDiaQueEmpezariaLaPausa(fila, contexto.ahora),
    );

    return {
      como: ahora.como,
      diasQuedan: ahora.diasQuedan,
      estado: fila.estado,
      deLaCasa: fila.deLaCasa || fila.esEjemplo,
      plan: fila.plan,
      intervalo: fila.intervalo,
      locales,
      localesActivos: fila.localesActivos,
      cuota,
      pruebaHasta: fila.pruebaHasta,
      periodoHasta: fila.periodoHasta,
      cancelaAlAcabar: fila.cancelaAlAcabar,
      tarjeta: fila.tarjeta,
      diasDePrueba:
        ofertas === null ? null : (laQueSeLleva(ofertas, undefined)?.dias ?? fila.diasDePrueba),
      conStripe,
      pagoAbierto: contexto.pagos !== null,
      seContratan: await losPlanesAbiertos(contexto),
      conUnLocalMas:
        siguiente === null
          ? null
          : { plan: siguiente, cuota: laCuota(siguiente, intervalo, fila.localesActivos + 1) },
      ofertas:
        ofertas === null
          ? null
          : {
              codigo:
                deSuCodigo === null
                  ? null
                  : {
                      codigo: deSuCodigo.codigo,
                      tipo: deSuCodigo.tipo,
                      escalones: deSuCodigo.escalones,
                      dias: deSuCodigo.dias,
                    },
              general: ofertas.general,
            },
      suOferta: await loQueLeQuedaDeSuOferta(contexto, organizacionId, fila, cuota),
      descuento:
        deSuCodigo !== null && primero?.meses === 1 && siguen.length === 0
          ? { codigo: deSuCodigo.codigo, porcentaje: primero.menos.pro }
          : null,
      pausa:
        fila.plan === 'pausa' && fila.pausaEmpezo !== null && fila.vuelveAPlan !== null
          ? {
              desde: fila.pausaEmpezo,
              vuelveSola: cuandoAcabaLaPausa(fila.pausaEmpezo),
              vuelveA: fila.vuelveAPlan,
              vuelveAIntervalo: fila.vuelveAIntervalo ?? 'mes',
            }
          : null,
      noPuedePausar: noPausa === null ? null : porQueNoSePausaEnLetra(noPausa),
      pide:
        fila.pide === null
          ? null
          : {
              ...fila.pide,
              cuota: laCuota(fila.pide.plan, fila.pide.intervalo, fila.pide.locales),
              soloPorCerrar: soloPideCerrar(fila),
            },
      restaurantes: await losLocalesDeLaCuenta(contexto, organizacionId),
      datosFiscales: await losDatosFiscales(contexto, organizacionId),
      llevaIva: await suCuotaLlevaIva(contexto, organizacionId),
      codigosDeLosLocales: await losCodigosDeSusLocales(contexto, organizacionId),
    };
  },
});

// ── Lo que se cobra, antes de confirmar (0223) ───────────────────────────────

/** Si antes de cambiar hay que pedir el NIF, que en Gestión era opcional (0231). */
const conElNif = (cobra: LoQueSeCobraAlCambiar | null, pideElNif: boolean) =>
  cobra === null ? null : { ...cobra, pideElNif };

export const entradaCuantoSeCobra = z.discriminatedUnion('que', [
  z
    .object({
      que: z.literal('plan'),
      plan: z.enum(['gestion', 'esencial', 'pro', 'pay', 'pausa']),
      intervalo: z.enum(['mes', 'ano']),
      /** El del domicilio fiscal que se está escribiendo: con él se sabe si la cuota lleva IVA (0281). */
      codigo_postal: z
        .string()
        .regex(/^[0-9]{5}$/)
        .optional(),
    })
    .strict(),
  z.object({ que: z.literal('un_local_mas') }).strict(),
  z.object({ que: z.literal('solo_estos') }).strict(),
]);

/**
 * Un cambio, dicho antes de confirmarlo (0227): si entra hoy o al acabar lo pagado, lo que se cobra hoy
 * **con la cifra de Stripe**, el siguiente cobro y lo que deja sin efecto. Su `momento` vuelve en el
 * comando para cobrar lo mismo.
 *
 * Nulo si no hay nada que calcular: sin suscripción en Stripe, o un local que ya está pagado.
 */
export const cuantoSeCobra = consulta<
  z.infer<typeof entradaCuantoSeCobra>,
  (LoQueSeCobraAlCambiar & { readonly pideElNif: boolean }) | null
>({
  nombre: 'cuanto_se_cobra',
  entrada: entradaCuantoSeCobra,
  exige: 'dato.facturacion',

  async ejecutar(contexto, entrada) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const suya = await laSuscripcionDe(contexto, organizacionId);
    const id = suya?.stripeSuscripcion ?? null;
    if (suya === null || id === null || suya.deLaCasa || suya.esEjemplo) return null;
    if (contexto.pagos === null || suya.stripeModo !== contexto.pagos.modo) return null;
    const fila = await conSusCierres(contexto, organizacionId, suya);

    if (entrada.que === 'plan') {
      // De la Pausa se vuelve al plan de antes con su intervalo, y a cualquier otro con el que se elija.
      const vuelve = fila.plan === 'pausa' && entrada.plan === fila.vuelveAPlan;
      const intervalo =
        entrada.plan === 'pausa'
          ? 'mes'
          : vuelve
            ? (fila.vuelveAIntervalo ?? 'mes')
            : entrada.intervalo;
      const a = { plan: entrada.plan, intervalo };
      queNoPagueUnAnoDeMas(fila, a);
      const locales = vuelve ? Math.max(1, fila.localesQueSiguen) : losLocalesDelCambio(fila, a);
      const cobra = await loQueCostaria(
        contexto,
        id,
        { ...a, locales, ...(vuelve ? {} : { quedan: losQueQuedan(fila) }) },
        entrada.codigo_postal,
      );
      // Cerrar un restaurante no es un cambio de plan: sigue pedido, y no se dice que se quita (0234).
      const dicho =
        cobra?.quita === 'lo_pedido' && soloPideCerrar(fila) ? { ...cobra, quita: null } : cobra;
      return conElNif(dicho, await leFaltaElNif(contexto, fila, entrada.plan));
    }
    if (fila.plan === null || fila.plan === 'pausa') return null;
    const pagados = Math.max(1, fila.localesPagados ?? 1);
    const deHoy = { plan: fila.plan, intervalo: fila.intervalo ?? 'mes' };
    if (entrada.que === 'un_local_mas') {
      const locales = Math.max(1, fila.localesActivos + 1);
      if (locales <= pagados) return null;
      return conElNif(
        await loQueCostaria(contexto, id, {
          ...deHoy,
          locales,
          quedan: Math.max(1, fila.localesQueSiguen + 1),
          mantieneLoPedido: true,
        }),
        false,
      );
    }
    if (Math.max(1, fila.localesActivos) >= pagados) return null;
    const locales = Math.max(1, fila.localesQueSiguen);
    // Con otra bajada ya pedida, los locales van con ella: no la quita.
    const pide = fila.pide;
    const dicho = await loQueCostaria(contexto, id, { ...(pide ?? deHoy), locales });
    return conElNif(
      dicho === null || dicho.quita !== 'lo_pedido' ? dicho : { ...dicho, quita: null },
      false,
    );
  },
});

// ── Lo que pasa al cerrar un local (0234) ────────────────────────────────────

export interface QuePasaAlCerrar {
  /** Por qué no se puede, en una frase. Nulo: se puede. */
  readonly noSePuede: string | null;
  /** Es el único que queda: cerrarlo es darse de baja, y se lleva allí. */
  readonly esElUnico: boolean;
  /** El día que se cierra. Nulo: hoy, porque no hay nada pagado que esperar. */
  readonly dia: string | null;
  /** En los días gratis no se ha cobrado nada. */
  readonly enPrueba: boolean;
  /** Lo que se paga y lo que se pagará, sin IVA. Nulo si la cuenta no se cobra. */
  readonly ahora: LoQueSeVaAPagar | null;
  readonly despues: LoQueSeVaAPagar | null;
  /** Las reservas que ya hay desde ese día: hay que avisar a esa gente. */
  readonly reservas: number;
}

export interface LoQueSeVaAPagar {
  readonly locales: number;
  readonly cuota: number | null;
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
}

/**
 * Lo que enseña «Cerrar La Terraza» antes de confirmar: el día, lo que se paga ahora y lo que se pagará.
 * Con el precio que tiene de verdad en Stripe, que puede ser uno de antes. No cambia nada.
 */
export const quePasaAlCerrar = consulta<{ local_id: string }, QuePasaAlCerrar>({
  nombre: 'que_pasa_al_cerrar',
  entrada: z.object({ local_id: z.guid() }).strict(),
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const suya = await laSuscripcionDe(contexto, organizacionId);
    const locales = await losLocalesDeLaCuenta(contexto, organizacionId);
    const local = locales?.find((l) => l.id === entrada.local_id);
    if (suya === null || local === undefined) throw new FalloDeAplicacion('no_existe');
    const fila = await conSusCierres(contexto, organizacionId, suya);
    const base = {
      noSePuede: porQueNoSeCierra(local, fila),
      esElUnico: local.como === 'abierto' && fila.localesQueSiguen <= 1,
      reservas: local.reservas,
    };
    if (!laCobraStripe(contexto, fila)) {
      return { ...base, dia: null, enPrueba: fila.estado === 'prueba', ahora: null, despues: null };
    }
    const id = fila.stripeSuscripcion;
    const deStripe = await hablandoConStripe(contexto, () =>
      losPagos(contexto).leerSuscripcion(id),
    );
    const enPrueba = deStripe.estadoDeStripe === 'trialing';
    const ahora = {
      plan: fila.plan ?? 'pro',
      intervalo: fila.intervalo ?? 'mes',
      locales: Math.max(1, fila.localesPagados ?? fila.localesActivos),
    };
    const despues = loQueSePagaAlCerrar(fila);
    const eseDia = new Date(deStripe.periodoHasta ?? contexto.ahora);
    return {
      ...base,
      dia: enPrueba ? null : deStripe.periodoHasta,
      enPrueba,
      ahora: {
        ...ahora,
        cuota: await laCuotaConSuOferta(
          contexto,
          deStripe,
          ahora,
          enPrueba ? eseDia : contexto.ahora,
        ),
      },
      despues: {
        ...despues,
        cuota: await laCuotaConSuOferta(contexto, deStripe, despues, eseDia),
      },
    };
  },
});
