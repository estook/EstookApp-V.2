import {
  enQueMesEntra,
  elMesDe,
  loDeCadaPlanEn,
  losMesesDelCobro,
  type ApunteDeComision,
  type CobroDelCliente,
} from './comisiones.ts';
import { centimos, porFraccion, repartirEnPartesIguales } from './dinero.ts';
import { centimosDeMicroEuros } from './fogon.ts';
import { loQueDescuentaATodos, type EscalonDeOferta } from './ofertas.ts';
import { planPorCodigo, type CodigoDePlan } from './registro.ts';
import type { PorPlan } from './suscripcion.ts';

/**
 * Lo que nos queda (0245, apartado 6; decisión 0251): de lo que han pagado los clientes se restan las
 * comisiones, lo que cuesta cada uno y los gastos fijos. **Toda la cuenta está aquí**, sin leer nada.
 *
 * Cada línea dice de dónde sale, y no se mezclan:
 *
 *   · **Medido**: lo cobrado y lo devuelto, las comisiones y la IA, que se apunta en cada pregunta.
 *   · **Calculado**, con la tarifa de quien lo cobra: Stripe y Verifacti.
 *   · **Supuesto**: Google, el servidor y el conector, un tanto por local.
 *   · **Escrito**: los gastos fijos, que confirma Richi cada mes.
 *
 * Todo sin IVA y antes de impuestos. Las tarifas son las de `docs/coste-por-local.md`, y una prueba mira que
 * digan lo mismo.
 */

/**
 * Lo que se queda Stripe, **con el IVA dentro**, que es lo que cobra: un 1,5 % y 0,25 € con una tarjeta
 * europea normal, y un 0,7 % por llevar la suscripción. Con una de empresa es más. Se calcula porque Stripe
 * dice lo primero en cada cobro, pero no el 0,7 % (mirado en el Stripe de prueba el 29-dic).
 */
export const LO_QUE_COBRA_STRIPE = { parte: 0.022, fijo: 25 } as const;

/** Verifacti, al mes: el primer NIF, cada uno de más, y dos décimas de céntimo por registro sobre 3.000. */
export const LO_QUE_COBRA_VERIFACTI = {
  primerNif: 1499,
  cadaNifMas: 199,
  incluidos: 3000,
  cadaRegistroMas: 0.2,
} as const;

/** Google, el servidor y el conector, por local. En Gestión y en Pausa, solo el servidor. */
export const LO_QUE_CUESTA_EL_SERVIDOR = { normal: 185, soloServidor: 55 } as const;

/** Lo que se queda Stripe de un cobro. Al devolverlo no lo devuelve: sigue siendo un gasto. */
export function loQueSeQuedaStripe(cobradoConIva: number): number {
  if (cobradoConIva <= 0) return 0;
  return porFraccion(centimos(cobradoConIva), LO_QUE_COBRA_STRIPE.parte) + LO_QUE_COBRA_STRIPE.fijo;
}

/** Lo fijo de Verifacti. El primer NIF se paga siempre, lo use alguien o no. */
export function lasCuotasDeVerifacti(nifs: number): number {
  return (
    LO_QUE_COBRA_VERIFACTI.primerNif + Math.max(0, nifs - 1) * LO_QUE_COBRA_VERIFACTI.cadaNifMas
  );
}

const losRegistrosDeMas = (cuantos: number) =>
  porFraccion(centimos(cuantos), LO_QUE_COBRA_VERIFACTI.cadaRegistroMas);

const elServidorDe = (plan: CodigoDePlan | null) =>
  plan === 'gestion' || plan === 'pausa'
    ? LO_QUE_CUESTA_EL_SERVIDOR.soloServidor
    : LO_QUE_CUESTA_EL_SERVIDOR.normal;

// ── En qué mes cuenta cada cosa ──────────────────────────────────────────────

/**
 * Lo que entra en un mes. Lo que ya se contó en uno cerrado no se repite, y lo que llega tarde de un mes
 * cerrado entra en el primero que siga abierto. Lo de antes de empezar la cuenta no entra en ninguno.
 */
export function losApuntesDelMes(
  apuntes: readonly ApunteDeComision[],
  mes: string,
  d: {
    readonly empieza: string;
    readonly ultimoCerrado: string | null;
    readonly yaContados: ReadonlySet<string>;
  },
): readonly ApunteDeComision[] {
  return apuntes.filter(
    (a) =>
      elMesDe(a.cuando) >= d.empieza &&
      !d.yaContados.has(a.clave) &&
      enQueMesEntra(a.cuando, d.ultimoCerrado) === mes,
  );
}

// ── La cuenta de un mes ──────────────────────────────────────────────────────

/** Lo que se cuenta solo de cada empresa en un mes. */
export interface LoMedidoDeUnaEmpresa {
  readonly organizacionId: string;
  /** Lo gastado en IA. */
  readonly microEuros: number;
  /** Sus NIF dados de alta de verdad en Verifacti, y cuántos registros pasan de los incluidos. */
  readonly nifs: number;
  readonly registrosDeMas: number;
  readonly localesConTpv: number;
}

export interface ClienteDeLaCuenta {
  readonly organizacionId: string;
  readonly vendedorId: string | null;
  readonly plan: CodigoDePlan | null;
  readonly locales: number;
  /** Lo que tenía que pagar este mes y no ha pagado. Cero si está al día. */
  readonly sinCobrar: number;
  /** El descuento que se llevó al contratar. Vacío: ninguno. */
  readonly escalones: readonly EscalonDeOferta[];
}

/** Lo de un cliente en un mes. Si cambió de vendedor, una por cada uno. */
export interface LoDeUnCliente {
  readonly organizacionId: string;
  readonly vendedorId: string | null;
  /** Lo pagado, menos lo devuelto. */
  readonly pagado: number;
  readonly comision: number;
  readonly ia: number;
  readonly stripe: number;
  readonly verifacti: number;
  readonly servidor: number;
  readonly locales: number;
  /** Lo que se ha contado aquí, para no contarlo otra vez al mes siguiente. */
  readonly claves: readonly string[];
}

export interface LaCuentaDeUnMes {
  readonly porCliente: readonly LoDeUnCliente[];
  /** Cuántos han pagado, y cuántos tenían que pagar. */
  readonly pagan: number;
  readonly tenianQuePagar: number;
  /** Lo que habrían pagado todos a su precio normal; y por qué no es eso lo que ha entrado. */
  readonly aPrecioNormal: number;
  readonly descuentos: number;
  readonly sinCobrar: number;
  readonly devuelto: number;
  readonly pagado: number;
  readonly comisiones: number;
  readonly ia: number;
  /** Lo que han gastado las cuentas de la casa y las de ejemplo, que también se paga. */
  readonly iaDeLaCasa: number;
  readonly stripe: number;
  readonly verifacti: number;
  readonly nifs: number;
  readonly localesConTpv: number;
  readonly servidor: number;
  readonly locales: number;
  readonly localesSoloServidor: number;
}

export const loQueNosCuesta = (
  c: Pick<LoDeUnCliente, 'ia' | 'stripe' | 'verifacti' | 'servidor'>,
): number => c.ia + c.stripe + c.verifacti + c.servidor;

/** Antes de los gastos fijos, que no son de ningún cliente. */
export const loQueDeja = (
  c: Pick<LoDeUnCliente, 'pagado' | 'comision' | 'ia' | 'stripe' | 'verifacti' | 'servidor'>,
): number => c.pagado - c.comision - loQueNosCuesta(c);

const suma = <T>(lista: readonly T[], de: (x: T) => number): number =>
  lista.reduce((s, x) => s + de(x), 0);

/** Cuántos locales van en cada plan de un cobro. Nulo con uno solo. */
const losQueVanEnCadaPlan = (cobro: CobroDelCliente): PorPlan | null =>
  cobro.partes == null || cobro.partes.length < 2
    ? null
    : Object.fromEntries(cobro.partes.map((p) => [p.plan, p.locales]));

export function laCuentaDelMes(d: {
  /** Los de ese mes (`losApuntesDelMes`), con los de quien ya no gana. */
  readonly apuntes: readonly ApunteDeComision[];
  readonly cobros: readonly CobroDelCliente[];
  readonly medido: readonly LoMedidoDeUnaEmpresa[];
  /** Los de verdad: sin los de ejemplo ni los de la casa. */
  readonly clientes: readonly ClienteDeLaCuenta[];
}): LaCuentaDeUnMes {
  // De cada mes pagado: de qué cobro es, y su parte de lo que se quedó Stripe.
  const delCobro = new Map<
    string,
    { cobro: CobroDelCliente; meses: number; va: number; stripe: number; locales: number }
  >();
  for (const cobro of d.cobros) {
    const meses = losMesesDelCobro(cobro).length;
    const partes = repartirEnPartesIguales(centimos(loQueSeQuedaStripe(cobro.importe)), meses);
    // Lo que se queda Stripe es de la factura: se cuenta una vez, con el primer plan.
    for (const { locales, cola } of loDeCadaPlanEn(cobro)) {
      partes.forEach((suyo, va) => {
        const stripe = cola === '' ? suyo : 0;
        delCobro.set(`${cobro.id}:${String(va)}${cola}`, { cobro, meses, va, stripe, locales });
      });
    }
  }
  const medidoDe = new Map(d.medido.map((m) => [m.organizacionId, m]));
  const deCadaUno = new Map<string, ApunteDeComision[]>();
  for (const a of d.apuntes) {
    deCadaUno.set(a.organizacionId, [...(deCadaUno.get(a.organizacionId) ?? []), a]);
  }

  // Lo fijo de Verifacti, a partes iguales entre los NIF: el primero no le cuesta más a nadie.
  const suyos = d.clientes.map((c) => medidoDe.get(c.organizacionId)?.nifs ?? 0);
  // Los de la casa también se pagan: cuentan en el total, y no son de ningún cliente.
  const nifs = suma(d.medido, (m) => m.nifs);
  const cuotas = repartirEnPartesIguales(centimos(lasCuotasDeVerifacti(nifs)), Math.max(1, nifs));
  let repartidas = 0;

  let descuentos = 0;
  let localesSoloServidor = 0;
  const porCliente = d.clientes.flatMap((c, i): LoDeUnCliente[] => {
    const apuntes = deCadaUno.get(c.organizacionId) ?? [];
    const medido = medidoDe.get(c.organizacionId);
    const pagos = apuntes.filter((a) => a.tipo === 'cuota');

    for (const a of pagos) {
      const x = delCobro.get(a.clave);
      const plan = x?.cobro.plan ?? a.plan;
      if (x === undefined || plan === null || plan === 'pausa') continue;
      // Con varios planes, el tanto por ciento es uno para toda la factura (0286).
      const menos = loQueDescuentaATodos(
        c.escalones,
        {
          plan,
          intervalo: x.meses > 1 ? 'ano' : 'mes',
          locales: x.cobro.locales,
          porPlan: losQueVanEnCadaPlan(x.cobro),
        },
        a.mesDelCliente - x.va,
      );
      descuentos +=
        menos >= 100
          ? (planPorCodigo(a.plan ?? plan)?.alMesPorLocal ?? 0) * x.locales
          : porFraccion(centimos(a.pagado), menos / (100 - menos));
    }

    // Los locales que ha pagado; o los que tiene, si este mes le ha fallado el cobro.
    const cobrados = pagos.flatMap((a) => delCobro.get(a.clave)?.cobro ?? []);
    const ultimo = cobrados.at(-1);
    const locales =
      cobrados.length > 0
        ? Math.max(...cobrados.map((x) => x.locales))
        : c.sinCobrar > 0
          ? c.locales
          : 0;
    const enCada =
      ultimo?.partes == null || ultimo.partes.length < 2
        ? [{ plan: ultimo === undefined ? c.plan : ultimo.plan, locales }]
        : loDeCadaPlanEn(ultimo);
    let servidor = 0;
    for (const { plan, locales: suyos } of enCada) {
      const porLocal = elServidorDe(plan);
      if (porLocal === LO_QUE_CUESTA_EL_SERVIDOR.soloServidor) localesSoloServidor += suyos;
      servidor += suyos * porLocal;
    }

    const suyas = cuotas.slice(repartidas, repartidas + (nifs === 0 ? 0 : (suyos[i] ?? 0)));
    repartidas += suyas.length;
    const costes = {
      ia: centimosDeMicroEuros(medido?.microEuros ?? 0),
      stripe: suma(pagos, (a) => delCobro.get(a.clave)?.stripe ?? 0),
      verifacti: suma(suyas, (x) => x) + losRegistrosDeMas(medido?.registrosDeMas ?? 0),
      servidor,
      locales,
    };

    const vendedores = [...new Set(apuntes.map((a) => a.vendedorId))];
    if (vendedores.length === 0) {
      return loQueNosCuesta(costes) === 0
        ? []
        : [
            {
              organizacionId: c.organizacionId,
              vendedorId: c.vendedorId,
              pagado: 0,
              comision: 0,
              ...costes,
              claves: [],
            },
          ];
    }
    return vendedores.map((vendedorId, n) => {
      const con = apuntes.filter((a) => a.vendedorId === vendedorId);
      return {
        organizacionId: c.organizacionId,
        vendedorId,
        pagado: suma(con, (a) => a.pagado),
        comision: suma(con, (a) => a.importe),
        // Lo que cuesta, una vez: con el último que lo llevó.
        ...(n === vendedores.length - 1
          ? costes
          : { ia: 0, stripe: 0, verifacti: 0, servidor: 0, locales: 0 }),
        claves: con.map((a) => a.clave),
      };
    });
  });

  const cobrado = suma(
    d.apuntes.filter((a) => a.tipo === 'cuota'),
    (a) => a.pagado,
  );
  const devuelto = suma(
    d.apuntes.filter((a) => a.tipo === 'devolucion'),
    (a) => -a.pagado,
  );
  const pagan = new Set(
    d.apuntes.filter((a) => a.tipo === 'cuota' && a.pagado > 0).map((a) => a.organizacionId),
  ).size;
  const sinCobrar = suma(d.clientes, (c) => c.sinCobrar);
  const iaDeLosClientes = suma(porCliente, (c) => c.ia);
  // La suma de todo, redondeada una sola vez, como en la sección Fogón: si no, un céntimo por cliente.
  const ia = Math.max(iaDeLosClientes, centimosDeMicroEuros(suma(d.medido, (m) => m.microEuros)));
  return {
    porCliente,
    pagan,
    tenianQuePagar: pagan + d.clientes.filter((c) => c.sinCobrar > 0).length,
    aPrecioNormal: cobrado + descuentos + sinCobrar,
    descuentos,
    sinCobrar,
    devuelto,
    pagado: cobrado - devuelto,
    comisiones: suma(d.apuntes, (a) => a.importe),
    ia,
    iaDeLaCasa: ia - iaDeLosClientes,
    stripe: suma(porCliente, (c) => c.stripe),
    // Sin ningún NIF, el primero se paga igual.
    verifacti:
      lasCuotasDeVerifacti(nifs) + suma(d.medido, (m) => losRegistrosDeMas(m.registrosDeMas)),
    nifs,
    localesConTpv: suma(d.medido, (m) => m.localesConTpv),
    servidor: suma(porCliente, (c) => c.servidor),
    locales: suma(porCliente, (c) => c.locales),
    localesSoloServidor,
  };
}

/** Lo que nos queda de un mes, con los gastos fijos ya quitados. */
export function loQueNosQueda(
  c: Pick<LaCuentaDeUnMes, 'pagado' | 'comisiones' | 'ia' | 'stripe' | 'verifacti' | 'servidor'>,
  fijos: number,
): number {
  return c.pagado - c.comisiones - loQueNosCuesta(c) - fijos;
}

// ── Los gastos fijos ─────────────────────────────────────────────────────────

/** Un gasto que no depende de cuántos clientes hay. Lo escribe Richi. */
export interface GastoFijo {
  readonly nombre: string;
  readonly importe: number;
  /** Si sale otra vez, ya escrito, el mes que viene. Si no, es de una sola vez. */
  readonly cadaMes: boolean;
  /** Una pista de lo que cuesta: «De pago, 22,50 €». */
  readonly nota: string | null;
}

/** Los que vienen ya escritos el mes siguiente. */
export const losQueSiguen = (gastos: readonly GastoFijo[]): readonly GastoFijo[] =>
  gastos.filter((g) => g.cadaMes);
