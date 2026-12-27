import { z } from 'zod';
import {
  cuandoAcabaLaPausa,
  laCuota,
  porQueNoSePausaEnLetra,
  porQueNoSePuedePausar,
  type CodigoDePlan,
  type ComoEstaLaCuenta,
  type EstadoDeSuscripcion,
  type Intervalo,
} from '@estook/dominio';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { consulta, FalloDeAplicacion } from '../contrato.ts';
import { comoEstaAhora, elDescuentoDe, laSuscripcionDe, losPlanesAbiertos } from '../pago.ts';
import {
  leFaltaElNif,
  elDiaQueEmpezariaLaPausa,
  loQueCostaria,
  losLocalesDelCambio,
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
   * El descuento del primer mes del código con que llegó (A3 · 0076), mientras no se
   * haya cobrado ese primer mes: antes de pagar, o en la prueba. Solo en el mensual.
   */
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
  } | null;
}

export const miSuscripcion = consulta<Record<string, never>, MiSuscripcion>({
  nombre: 'mi_suscripcion',
  entrada: z.object({}).strict(),
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const fila = await laSuscripcionDe(contexto, organizacionId);
    if (fila === null) throw new FalloDeAplicacion('no_existe');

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
    const todaviaSinCobrar =
      !fila.deLaCasa &&
      (fila.stripeSuscripcion === null || (ahora.como === 'prueba' && fila.intervalo !== 'ano'));
    const descuento = todaviaSinCobrar ? await elDescuentoDe(contexto, organizacionId) : null;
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
      cuota: fila.plan === null ? null : laCuota(fila.plan, intervalo, locales),
      pruebaHasta: fila.pruebaHasta,
      periodoHasta: fila.periodoHasta,
      cancelaAlAcabar: fila.cancelaAlAcabar,
      tarjeta: fila.tarjeta,
      diasDePrueba: fila.stripeSuscripcion === null ? fila.diasDePrueba : null,
      conStripe,
      pagoAbierto: contexto.pagos !== null,
      seContratan: await losPlanesAbiertos(contexto),
      conUnLocalMas:
        siguiente === null
          ? null
          : { plan: siguiente, cuota: laCuota(siguiente, intervalo, fila.localesActivos + 1) },
      descuento:
        descuento === null ? null : { codigo: descuento.codigo, porcentaje: descuento.porcentaje },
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
            },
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
    const fila = await laSuscripcionDe(contexto, laOrganizacionDeLaSesion(contexto));
    const id = fila?.stripeSuscripcion ?? null;
    if (fila === null || id === null || fila.deLaCasa || fila.esEjemplo) return null;
    if (contexto.pagos === null || fila.stripeModo !== contexto.pagos.modo) return null;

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
      const locales = vuelve ? Math.max(1, fila.localesActivos) : losLocalesDelCambio(fila, a);
      const cobra = await loQueCostaria(contexto, id, { ...a, locales });
      return conElNif(cobra, await leFaltaElNif(contexto, fila, entrada.plan));
    }
    if (fila.plan === null || fila.plan === 'pausa') return null;
    const pagados = Math.max(1, fila.localesPagados ?? 1);
    const deHoy = { plan: fila.plan, intervalo: fila.intervalo ?? 'mes' };
    if (entrada.que === 'un_local_mas') {
      const locales = Math.max(1, fila.localesActivos + 1);
      if (locales <= pagados) return null;
      return conElNif(
        await loQueCostaria(contexto, id, { ...deHoy, locales, mantieneLoPedido: true }),
        false,
      );
    }
    const locales = Math.max(1, fila.localesActivos);
    if (locales >= pagados) return null;
    // Con otra bajada ya pedida, los locales van con ella: no la quita.
    const pide = fila.pide;
    const dicho = await loQueCostaria(contexto, id, { ...(pide ?? deHoy), locales });
    return conElNif(
      dicho === null || dicho.quita !== 'lo_pedido' ? dicho : { ...dicho, quita: null },
      false,
    );
  },
});
