/* eslint-disable @typescript-eslint/require-await -- hace de Stripe, que contesta por la red: el puerto es asíncrono aunque aquí la respuesta esté en memoria */
import { centimos, conIva, conSuDescuento, porFraccion, sinIva } from '@estook/dominio';
import {
  StripeNoContesta,
  elIdDelCupon,
  loQueDescuentaElCupon,
  firmarComoStripe,
  traducirCobro,
  traducirSuscripcion,
  type CatalogoDeStripe,
  type DatosDeLaFactura,
  type DatosDelPago,
  type CambioDeLoQueSePaga,
  type Pagos,
} from './stripe.ts';

/**
 * Un Stripe de mentira, para la API de pruebas (entrega E2 · decisión 0048).
 *
 * Hace lo que hace Stripe **por fuera de la aplicación**: guarda clientes y
 * suscripciones en memoria, y cuando algo cambia **manda el aviso firmado** al mismo
 * sitio que el de verdad (`/api/stripe/aviso`). Así las pruebas pasan por la firma,
 * por el «no me creo lo que traes, te lo vuelvo a preguntar» y por el apunte de cada
 * aviso, igual que en producción.
 *
 * La página de pago es una dirección de la propia API de pruebas
 * (`/api/pruebas/stripe/pagar`): abrirla es pagar, y vuelve a la app como vuelve
 * Stripe. Y dos más para lo que en Stripe pasa solo: que falle un cobro y que se
 * cobre.
 */

/** El tipo de IVA de Canarias, Ceuta y Melilla (0281): un 0 %. */
export const SIN_IVA_DE_MENTIRA = 'txr_sin_iva_de_mentira';

export const SECRETO_DEL_AVISO_DE_MENTIRA = 'whsec_de_mentira_para_las_pruebas';

interface SuscripcionGuardada {
  id: string;
  status: string;
  customer: string;
  metadata: { organizacion_id: string };
  items: {
    data: {
      id: string;
      quantity: number;
      price: PrecioDeMentira;
      current_period_end: number;
    }[];
  };
  trial_end: number | null;
  start_date: number;
  cancel_at_period_end: boolean;
  cancel_at: null;
  default_payment_method: { card: { brand: string; last4: string } };
  /**
   * El cupón puesto. Uno de una vez se gasta en el primer cobro que lo encuentra; uno de unos meses, al
   * pasar los suyos; y uno de siempre sigue hasta que se cambie, como en Stripe.
   */
  discounts: { id: string; source: { type: 'coupon'; coupon: string }; quedan: number | null }[];
  /** Lo que descontó su última factura, en tanto por ciento: al cambiar, se abona lo pagado de verdad. */
  pagoConMenos: number;
  /** Sin prueba, el primer cobro es al pagar: su factura se avisa con el primer `cobrar`. */
  porAvisar: { cupon: string | null } | null;
  default_tax_rates: string[];
  /** Un cambio que el banco no ha aprobado: espera a que se pague (0223). */
  pending_update: object | null;
  /** El calendario, con la fase de ahora y la que viene (0227). */
  schedule: {
    id: string;
    status: 'active';
    current_phase: { start_date: number; end_date: number };
    phases: {
      start_date: number;
      end_date: number;
      items: { price: PrecioDeMentira; quantity: number }[];
      discounts: SuscripcionGuardada['discounts'];
      default_tax_rates?: string[];
    }[];
  } | null;
}

interface PrecioDeMentira {
  id: string;
  lookup_key: string;
  unit_amount: number | null;
  tax_behavior?: 'inclusive' | 'exclusive';
}

export interface PagosDeMentira extends Pagos {
  /** Donde se entregan los avisos: lo engancha la API de pruebas al arrancar. */
  enganchar(entregar: (cuerpo: string, firma: string) => Promise<unknown>): void;
  /** Abrir la página de pago es pagar. Devuelve a dónde vuelve. */
  pagar(sesion: string): Promise<string>;
  /** Un cobro que falla, como cuando caduca la tarjeta. */
  fallarElCobro(organizacionId: string): Promise<void>;
  /** El banco rechaza (o vuelve a aprobar) lo que se cobre al cambiar de plan o de locales (0223). */
  laTarjetaPasa(organizacionId: string, pasa: boolean): void;
  /** Pagar en «Tarjeta y facturas» el cambio que esperaba: entonces sí cambia. */
  pagarElCambio(organizacionId: string): Promise<void>;
  /**
   * Y uno que entra. Si había un cambio programado, es el de después: entra el cambio y se cobra ya con
   * él (0227). Devuelve el cupón que se gastó en él, si había.
   */
  cobrar(organizacionId: string): Promise<string | null>;
  /**
   * Devolver parte o todo de lo último cobrado a una organización (A4): Stripe avisa con
   * el cargo y lo devuelto **en total** hasta ahora.
   */
  devolver(organizacionId: string, centimos: number): Promise<void>;
  /**
   * La suscripción de una organización se acaba, y Stripe lo avisa. Devuelve cómo repetir ese aviso más
   * tarde, que es lo que hace Stripe cuando el primero no le llegó bien (0212).
   */
  acabar(organizacionId: string): Promise<{ readonly otraVez: () => Promise<void> }>;
  /** Lo que Stripe avisa tres días antes de que acabe una prueba (A3). */
  avisarDeQueAcabaLaPrueba(organizacionId: string): Promise<void>;
  /** Espera a que se lean los avisos que ya han salido, tarde lo que tarde el ordenador. */
  queLleguenLosAvisos(): Promise<void>;
  /** Los cupones creados, y el que lleva puesto la suscripción de una organización: el de la próxima. */
  readonly cupones: ReadonlySet<string>;
  /** Cambiar los datos de la factura en «Tarjeta y facturas», sin pasar por Estook (0281). */
  cambiarEnElPortal(cliente: string, datos: DatosDeLaFactura): Promise<void>;
  /** El tipo de IVA que lleva puesto la suscripción de una organización. */
  elIvaDe(organizacionId: string): string | null;
  /** Lo que se le pidió a una página de pago. */
  elPago(sesion: string): DatosDelPago | null;
  /** Con qué datos sale la factura de un cliente, si se han puesto (0231). */
  laFacturaDe(cliente: string): DatosDeLaFactura | null;
  elCuponDe(organizacionId: string): string | null;
  /** El cupón con que se abrió una página de pago. */
  elCuponDelPago(sesion: string): string | null;
}

export function pagosDeMentira(
  raiz: string,
  reloj: () => number = () => Date.now(),
  modo: 'prueba' | 'real' = 'prueba',
): PagosDeMentira {
  const sesiones = new Map<string, DatosDelPago>();
  const suscripciones = new Map<string, SuscripcionGuardada>();
  // Qué suscripción abrió cada página de pago: quien vuelve tiene más de una.
  const abiertaPor = new Map<string, string>();
  const cupones = new Set<string>();
  const conNif = new Map<string, DatosDeLaFactura>();
  // El importe de cada precio, como lo creó el catálogo: lo que dice `unit_amount`.
  const importes = new Map<string, number>();
  // Las facturas cobradas, con su cargo y lo devuelto de él.
  const facturas: {
    factura: Record<string, unknown>;
    organizacionId: string;
    cargo: string;
    devuelto: number;
  }[] = [];
  // Las tarjetas que no pasan y los cambios que esperan (0223).
  const noPasan = new Set<string>();
  const esperan = new Map<string, () => void>();
  let entregar: (cuerpo: string, firma: string) => Promise<unknown> = async () => undefined;
  let numero = 0;
  const nuevo = (prefijo: string) => {
    numero += 1;
    return `${prefijo}_mentira_${String(numero)}`;
  };
  // La hora de quien lo usa: la firma de un aviso caduca a los cinco minutos, y una
  // prueba que mueve el reloj tiene que firmar con su hora, no con la de verdad.
  const ahoraS = () => Math.floor(reloj() / 1000);

  async function avisar(tipo: string, objeto: unknown): Promise<void> {
    const cuerpo = JSON.stringify({ id: nuevo('evt'), type: tipo, data: { object: objeto } });
    await entregar(cuerpo, await firmarComoStripe(cuerpo, SECRETO_DEL_AVISO_DE_MENTIRA, ahoraS()));
  }

  const elTipo = (iva: string | undefined) => (iva === SIN_IVA_DE_MENTIRA ? 0 : 0.21);

  function deLaOrganizacion(organizacionId: string): SuscripcionGuardada {
    const suya = [...suscripciones.values()]
      .filter((s) => s.metadata.organizacion_id === organizacionId)
      .at(-1);
    if (suya === undefined)
      throw new Error(`Esa organización no tiene suscripción de mentira: ${organizacionId}`);
    return suya;
  }

  /**
   * Lo que saldría de un cambio, como lo cuenta Stripe: lo que queda del periodo a su precio nuevo,
   * menos lo que quedaba del de antes; y si cambia de cada cuánto se paga, el periodo entero.
   */
  function elImporte(s: SuscripcionGuardada, c: CambioDeLoQueSePaga): number {
    const partes = lasPartes(s, c);
    if (partes === null) return 0;
    const base = partes.nuevo - partes.descontado;
    // Estook nunca pide a Stripe que cobre una bajada: lo que baja espera a que acabe lo pagado (0227).
    if (base < 0) throw new Error('Esto dejaría un saldo a favor, y no los hay.');
    return conIva(centimos(base), elTipo(c.iva ?? s.default_tax_rates[0]));
  }

  /** Cómo quedan las líneas con ese cambio. Como Stripe: las que no se nombran, siguen; y ningún precio dos veces. */
  function lasQueQuedan(
    s: SuscripcionGuardada,
    cambio: CambioDeLoQueSePaga,
  ): SuscripcionGuardada['items']['data'] {
    const fin = s.items.data[0]?.current_period_end ?? ahoraS();
    let quedan = s.items.data.map((l) => ({ ...l }));
    for (const c of cambio.lineas ?? []) {
      if (!('id' in c)) {
        quedan.push({
          id: nuevo('si'),
          quantity: c.cantidad,
          price: elPrecio(c.precio),
          current_period_end: fin,
        });
        continue;
      }
      const suya = quedan.find((l) => l.id === c.id);
      if (suya === undefined) throw new Error(`Esa línea no es de la suscripción: ${c.id}`);
      if ('quitar' in c) {
        quedan = quedan.filter((l) => l !== suya);
        continue;
      }
      suya.quantity = c.cantidad;
      if (c.precio !== undefined) suya.price = elPrecio(c.precio);
    }
    if (quedan.length === 0) throw new Error('Una suscripción no se queda sin líneas.');
    if (new Set(quedan.map((l) => l.price.id)).size < quedan.length) {
      throw new Error('Dos líneas con el mismo precio: Stripe no las deja.');
    }
    if (new Set(quedan.map((l) => esAnual(l.price.lookup_key))).size > 1) {
      throw new Error('Una línea al mes y otra al año no van en la misma factura.');
    }
    return quedan;
  }
  const loQueSumanLasLineas = (
    lineas: readonly { readonly price: PrecioDeMentira; readonly quantity: number }[],
  ) => lineas.reduce((suma, l) => suma + (l.price.unit_amount ?? 0) * l.quantity, 0);

  /** Los dos renglones de la factura: el plan nuevo por lo que queda, y lo que quedaba del de antes. */
  function lasPartes(
    s: SuscripcionGuardada,
    c: CambioDeLoQueSePaga,
  ): { readonly nuevo: number; readonly descontado: number } | null {
    const linea = s.items.data[0];
    if (linea === undefined || s.status === 'trialing' || c.sinCobrar === true) return null;
    // Lo que queda de lo ya pagado, con el descuento con que se pagó; lo nuevo, con el que se pida.
    const cupon = c.cupon === undefined ? elPuesto(s) : c.cupon;
    const deAntes = conSuDescuento(loQueSumanLasLineas(s.items.data), s.pagoConMenos);
    const quedan = lasQueQuedan(s, c);
    const claveNueva = quedan[0]?.price.lookup_key ?? linea.price.lookup_key;
    const deAhora = conSuDescuento(
      loQueSumanLasLineas(quedan),
      cupon === null ? 0 : (loQueDescuentaElCupon(cupon) ?? 0),
    );
    const acaba = linea.current_period_end;
    const empezo = mueve(acaba, linea.price.lookup_key, -1);
    const queda = Math.min(1, Math.max(0, (acaba - (c.momento ?? ahoraS())) / (acaba - empezo)));
    const lleno = esAnual(claveNueva) !== esAnual(linea.price.lookup_key) ? 1 : queda;
    return {
      nuevo: porFraccion(centimos(deAhora), lleno),
      descontado: porFraccion(centimos(deAntes), queda),
    };
  }

  function elDesglose(s: SuscripcionGuardada, c: CambioDeLoQueSePaga, total: number) {
    const partes = lasPartes(s, c);
    if (partes === null || total <= 0) return null;
    return { ...partes, iva: total - (partes.nuevo - partes.descontado) };
  }

  const clavePorPrecio = (precio: string) => precio.replace(/^price_/, '');
  const elPrecio = (id: string): PrecioDeMentira => ({
    id,
    lookup_key: clavePorPrecio(id),
    unit_amount: importes.get(id) ?? null,
    tax_behavior: 'exclusive',
  });
  const esAnual = (clave: string) => clave.includes('-ano');
  /** Un periodo más, o uno menos, **por el calendario**: el que paga el 31 paga el 28 en febrero. */
  const mueve = (instante: number, clave: string, veces = 1) => {
    const d = new Date(instante * 1000);
    const dia = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + (esAnual(clave) ? 12 : 1) * veces);
    const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(dia, ultimo));
    return Math.floor(d.getTime() / 1000);
  };
  /** De qué es una factura (0248): cada producto, sus locales y el periodo que cubre, como lo dice Stripe. */
  const lasLineas = (
    s: SuscripcionGuardada,
    desde: number,
    base: number,
    deAntes: SuscripcionGuardada['items']['data'] = [],
  ) => {
    // En un cambio, solo lo que ha subido: lo que ya se había pagado no sale.
    const suben = s.items.data.filter(
      (l) => !deAntes.some((a) => a.price.id === l.price.id && a.quantity === l.quantity),
    );
    const lineas = suben.length === 0 ? s.items.data : suben;
    const todas = loQueSumanLasLineas(lineas);
    let falta = base;
    return {
      data: lineas.map((linea, i) => {
        const suyo =
          i === lineas.length - 1 || todas === 0
            ? falta
            : porFraccion(centimos(base), loQueSumanLasLineas([linea]) / todas);
        falta -= suyo;
        return {
          amount: suyo,
          quantity: linea.quantity,
          period: { start: desde, end: linea.current_period_end },
          pricing: {
            price_details: {
              product: `estook-${/^estook-([a-z]+)-/.exec(linea.price.lookup_key)?.[1] ?? 'pro'}`,
            },
          },
        };
      }),
    };
  };
  const elPuesto = (s: SuscripcionGuardada) => s.discounts[0]?.source.coupon ?? null;
  /** Cuántos cobros aguanta un cupón, por su nombre: `-1`, uno; `-3`, tres; `-siempre`, todos. */
  const puesto = (cupon: string | null): SuscripcionGuardada['discounts'] => {
    if (cupon === null) return [];
    const veces = Number(/-(\d+)$/.exec(cupon)?.[1]);
    return [
      {
        id: nuevo('di'),
        source: { type: 'coupon', coupon: cupon },
        quedan: Number.isNaN(veces) ? null : veces,
      },
    ];
  };
  /** Sale una factura: dice con qué descuento, y el cupón gasta un cobro. */
  const gastar = (s: SuscripcionGuardada): string | null => {
    const cupon = elPuesto(s);
    s.pagoConMenos = cupon === null ? 0 : (loQueDescuentaElCupon(cupon) ?? 0);
    s.discounts = s.discounts
      .map((d) => ({ ...d, quedan: d.quedan === null ? null : d.quedan - 1 }))
      .filter((d) => d.quedan === null || d.quedan > 0);
    return cupon;
  };
  /** Los que han salido y todavía no se han leído. */
  const porLlegar = new Set<Promise<void>>();
  /** Se mandan un momento después: quien ha pedido el cambio ya tiene su respuesta. */
  const mandarLuego = (mandar: () => Promise<void>) => {
    const llega = new Promise<void>((listo) => setTimeout(listo, 0))
      .then(mandar)
      .finally(() => porLlegar.delete(llega));
    porLlegar.add(llega);
  };
  /** Que ha cambiado algo, un momento después y por su cuenta, como Stripe (ver `cambiarSuscripcion`). */
  const avisarLuego = (s: SuscripcionGuardada) => {
    const copia = { object: 'subscription', ...structuredClone(s) };
    mandarLuego(() => avisar('customer.subscription.updated', copia));
  };

  return {
    modo,

    enganchar(entregarAqui) {
      entregar = entregarAqui;
    },

    async prepararCatalogo(hay, _en, precios): Promise<CatalogoDeStripe> {
      for (const p of precios) importes.set(`price_${p.clave}`, p.centimos);
      return {
        precios: Object.fromEntries(precios.map((p) => [p.clave, `price_${p.clave}`])),
        iva: hay?.iva ?? 'txr_iva_de_mentira',
        sinIva: hay?.sinIva ?? SIN_IVA_DE_MENTIRA,
        portal: hay?.portal ?? 'bpc_de_mentira',
        aviso: hay?.aviso ?? 'we_de_mentira',
        avisoSecreto: SECRETO_DEL_AVISO_DE_MENTIRA,
      };
    },

    async prepararElCupon(cupon) {
      const id = elIdDelCupon(cupon);
      cupones.add(id);
      return id;
    },

    cupones,

    elCuponDe(organizacionId) {
      return elPuesto(deLaOrganizacion(organizacionId));
    },

    elCuponDelPago(sesion) {
      return sesiones.get(sesion)?.cupon ?? null;
    },

    async crearCliente() {
      return nuevo('cus');
    },

    async tieneNif(cliente) {
      return conNif.has(cliente);
    },

    async ponerLaFactura(cliente, datos) {
      conNif.set(cliente, datos);
      mandarLuego(() => avisar('customer.updated', { id: cliente, object: 'customer' }));
    },

    async leerLaFactura(cliente) {
      return conNif.get(cliente) ?? null;
    },

    async cambiarEnElPortal(cliente, datos) {
      conNif.set(cliente, datos);
      await avisar('customer.updated', { id: cliente, object: 'customer' });
    },

    elIvaDe(organizacionId) {
      return deLaOrganizacion(organizacionId).default_tax_rates[0] ?? null;
    },

    elPago(sesion) {
      return sesiones.get(sesion) ?? null;
    },

    laFacturaDe(cliente) {
      return conNif.get(cliente) ?? null;
    },

    async crearPago(datos) {
      const id = nuevo('cs');
      sesiones.set(id, datos);
      return { id, url: `${raiz}/pruebas/stripe/pagar?sesion=${id}` };
    },

    async crearPortal(_cliente, _configuracion, vuelta) {
      return `${raiz}/pruebas/stripe/portal?vuelta=${encodeURIComponent(vuelta)}`;
    },

    async pagar(id) {
      const datos = sesiones.get(id);
      if (datos === undefined) throw new Error('Esa página de pago no existe.');
      const conPrueba = datos.diasDePrueba !== null;
      const suscripcion: SuscripcionGuardada = {
        id: nuevo('sub'),
        status: conPrueba ? 'trialing' : 'active',
        customer: datos.cliente,
        metadata: { organizacion_id: datos.organizacionId },
        items: {
          data: datos.lineas.map((l) => ({
            id: nuevo('si'),
            quantity: l.cantidad,
            price: elPrecio(l.precio),
            current_period_end: conPrueba
              ? ahoraS() + datos.diasDePrueba * 86_400
              : mueve(ahoraS(), clavePorPrecio(l.precio)),
          })),
        },
        trial_end: conPrueba ? ahoraS() + datos.diasDePrueba * 86_400 : null,
        start_date: ahoraS(),
        cancel_at_period_end: false,
        cancel_at: null,
        default_payment_method: { card: { brand: 'visa', last4: '4242' } },
        discounts: puesto(datos.cupon),
        pagoConMenos: 0,
        porAvisar: null,
        default_tax_rates: [datos.iva],
        pending_update: null,
        schedule: null,
      };
      // La primera factura sale ya: con prueba es de cero euros, y también gasta un cupón de una vez.
      const conEl = gastar(suscripcion);
      if (!conPrueba) suscripcion.porAvisar = { cupon: conEl };
      suscripciones.set(suscripcion.id, suscripcion);
      abiertaPor.set(id, suscripcion.id);
      await avisar('checkout.session.completed', {
        id,
        object: 'checkout.session',
        subscription: suscripcion.id,
        customer: datos.cliente,
        client_reference_id: datos.organizacionId,
      });
      return datos.exito.replace('{CHECKOUT_SESSION_ID}', id);
    },

    async fallarElCobro(organizacionId) {
      const s = deLaOrganizacion(organizacionId);
      s.status = 'past_due';
      await avisar('invoice.payment_failed', {
        object: 'invoice',
        subscription: s.id,
        customer: s.customer,
      });
    },

    laTarjetaPasa(organizacionId, pasa) {
      const { customer } = deLaOrganizacion(organizacionId);
      if (pasa) noPasan.delete(customer);
      else noPasan.add(customer);
    },

    async pagarElCambio(organizacionId) {
      const s = deLaOrganizacion(organizacionId);
      esperan.get(s.id)?.();
      esperan.delete(s.id);
      s.pending_update = null;
      await avisar('customer.subscription.updated', {
        object: 'subscription',
        ...structuredClone(s),
      });
    },

    async loQueSeCobraria(id, cambio) {
      const s = suscripciones.get(id);
      if (s === undefined) throw new Error('Esa suscripción no existe.');
      const total = elImporte(s, cambio);
      return { total, desglose: elDesglose(s, cambio, total) };
    },

    async programar({ id }, cambio) {
      const s = suscripciones.get(id);
      const linea = s?.items.data[0];
      if (s === undefined || linea === undefined) throw new Error('Esa suscripción no existe.');
      if (s.pending_update !== null) {
        throw new Error('Con un cambio esperando al banco, Stripe no deja programar otro.');
      }
      const acaba = linea.current_period_end;
      const empezo = mueve(acaba, linea.price.lookup_key, -1);
      s.schedule = {
        id: s.schedule?.id ?? nuevo('sub_sched'),
        status: 'active',
        current_phase: { start_date: empezo, end_date: acaba },
        phases: [
          {
            start_date: empezo,
            end_date: acaba,
            items: s.items.data.map((l) => ({ price: l.price, quantity: l.quantity })),
            discounts: s.discounts,
          },
          {
            start_date: acaba,
            end_date: mueve(acaba, clavePorPrecio(cambio.lineas[0]?.precio ?? '')),
            items: cambio.lineas.map((l) => ({ price: elPrecio(l.precio), quantity: l.cantidad })),
            discounts: cambio.cupon === undefined ? s.discounts : puesto(cambio.cupon),
            default_tax_rates: [cambio.iva],
          },
        ],
      };
      avisarLuego(s);
      return traducirSuscripcion(structuredClone(s) as unknown as Record<string, unknown>);
    },

    async soltar(calendario) {
      const s = [...suscripciones.values()].find((x) => x.schedule?.id === calendario);
      if (s === undefined) throw new Error('Ese calendario ya no está puesto.');
      s.schedule = null;
      avisarLuego(s);
    },

    async cobrar(organizacionId) {
      const s = deLaOrganizacion(organizacionId);
      s.status = 'active';
      // Lo programado entra al acabar lo pagado: el periodo nuevo ya es suyo.
      const viene = s.schedule?.phases[1];
      const suLinea = s.items.data[0];
      const { porAvisar } = s;
      const empieza = s.schedule !== null;
      // Lo que cubre esta factura: desde que acabó lo pagado, o desde hoy si es la primera.
      const desde =
        porAvisar !== null && s.schedule === null
          ? ahoraS()
          : (suLinea?.current_period_end ?? ahoraS());
      s.porAvisar = null;
      if (porAvisar !== null && s.schedule === null) {
        // La de cuando pagó: no empieza otro periodo.
      } else if (viene !== undefined) {
        s.items.data = viene.items.map((l) => ({
          id:
            s.items.data.find((x) => x.price.id === l.price.id)?.id ??
            (viene.items.length === 1 ? suLinea?.id : undefined) ??
            nuevo('si'),
          ...l,
          current_period_end: viene.end_date,
        }));
        s.discounts = viene.discounts;
        s.default_tax_rates = viene.default_tax_rates ?? s.default_tax_rates;
        s.schedule = null;
      } else if (suLinea !== undefined) {
        const acaba = mueve(suLinea.current_period_end, suLinea.price.lookup_key);
        for (const l of s.items.data) l.current_period_end = acaba;
      }
      const gastado = porAvisar === null || empieza ? gastar(s) : porAvisar.cupon;
      // La factura, con lo que dice la de Stripe (A4): el precio por los locales, el
      // descuento del cupón y **el IVA aparte** (0135), sumado como lo suma Stripe.
      const base = conSuDescuento(loQueSumanLasLineas(s.items.data), s.pagoConMenos);
      const total = conIva(centimos(base), elTipo(s.default_tax_rates[0]));
      const factura = {
        id: nuevo('in'),
        object: 'invoice',
        subscription: s.id,
        customer: s.customer,
        amount_paid: total,
        total,
        total_excluding_tax: base,
        billing_reason: facturas.some((x) => x.organizacionId === organizacionId)
          ? 'subscription_cycle'
          : 'subscription_create',
        status_transitions: { paid_at: ahoraS() },
        created: ahoraS(),
        lines: lasLineas(s, desde, base),
      };
      if (total > 0) {
        facturas.push({ factura, organizacionId, cargo: nuevo('ch'), devuelto: 0 });
      }
      await avisar('invoice.paid', factura);
      return gastado;
    },

    async devolver(organizacionId, centimos) {
      const suya = facturas.filter((x) => x.organizacionId === organizacionId).at(-1);
      if (suya === undefined)
        throw new Error(`Esa organización no tiene cobros de mentira: ${organizacionId}`);
      suya.devuelto += centimos;
      await avisar('charge.refunded', {
        id: suya.cargo,
        object: 'charge',
        customer: suya.factura['customer'],
        amount: suya.factura['amount_paid'],
        created: suya.factura['created'],
        amount_refunded: suya.devuelto,
        refunded: suya.devuelto >= Number(suya.factura['amount_paid']),
        livemode: false,
      });
    },

    async losCobros() {
      return facturas
        .map((x) => traducirCobro(x.factura))
        .filter((c): c is NonNullable<typeof c> => c !== null)
        .reverse();
    },

    async acabar(organizacionId) {
      const s = deLaOrganizacion(organizacionId);
      s.status = 'canceled';
      const otraVez = () =>
        avisar('customer.subscription.deleted', { ...structuredClone(s), object: 'subscription' });
      await otraVez();
      return { otraVez };
    },

    async queLleguenLosAvisos() {
      while (porLlegar.size > 0) await Promise.all(porLlegar);
    },

    async avisarDeQueAcabaLaPrueba(organizacionId) {
      const s = deLaOrganizacion(organizacionId);
      // Como lo manda Stripe: el objeto dice que es una suscripción, que es como la
      // API sabe de cuál habla el aviso (`laSuscripcionDelAviso`).
      await avisar('customer.subscription.trial_will_end', {
        ...structuredClone(s),
        object: 'subscription',
      });
    },

    async leerSuscripcion(id) {
      const s = suscripciones.get(id);
      if (s === undefined) throw new Error('Esa suscripción no existe.');
      return traducirSuscripcion(s as unknown as Record<string, unknown>);
    },

    async leerPago(id) {
      const s = suscripciones.get(abiertaPor.get(id) ?? '');
      return {
        suscripcion: s?.id ?? null,
        cliente: s?.customer ?? null,
        organizacionId: sesiones.get(id)?.organizacionId ?? null,
      };
    },

    async cambiarSuscripcion(id, cambios) {
      const s = suscripciones.get(id);
      if (s === undefined) throw new Error('Esa suscripción no existe.');
      const linea = s.items.data[0];
      if (cambios.cancelarAlAcabar !== undefined && s.schedule !== null) {
        throw new Error(
          'Con un calendario puesto, Stripe no deja cancelar: hay que soltarlo antes.',
        );
      }
      const deAntes = s.items.data;
      const cambiar = () => {
        if (linea === undefined) return;
        const quedan = lasQueQuedan(s, cambios);
        const nueva = quedan[0]?.price.lookup_key ?? linea.price.lookup_key;
        // Al cambiar de cada cuánto se paga, el periodo empieza hoy, como en Stripe. En la prueba, no.
        if (s.status !== 'trialing' && esAnual(nueva) !== esAnual(linea.price.lookup_key)) {
          for (const l of quedan) l.current_period_end = mueve(ahoraS(), nueva);
        }
        s.items.data = quedan;
        if (cambios.cupon !== undefined) s.discounts = puesto(cambios.cupon);
        // Lo que queda del periodo ya está pagado así.
        if (s.status !== 'trialing') {
          const suyo = elPuesto(s);
          s.pagoConMenos = suyo === null ? 0 : (loQueDescuentaElCupon(suyo) ?? 0);
        }
      };
      // Un cambio nuevo anula el que esperaba al banco, y su factura: solo se paga uno.
      const loCambia = (cambios.lineas ?? []).length > 0;
      if (loCambia || cambios.cupon !== undefined) {
        // También cambiar solo el descuento, como en Stripe: anula la subida que esperaba al banco.
        esperan.delete(s.id);
        s.pending_update = null;
      }
      if (cambios.iva !== undefined && s.schedule !== null && !loCambia) {
        // La fase de ahora del calendario lleva su IVA: Stripe lo volvería a poner encima.
        throw new Error('Con un calendario puesto, el IVA se cambia en el calendario.');
      }
      let cobrada: Record<string, unknown> | null = null;
      if (loCambia) {
        const importe = elImporte(s, cambios);
        const pasa = importe === 0 || !noPasan.has(s.customer);
        const quitaAlguna = cambios.lineas?.some((l) => 'quitar' in l) === true;
        if (
          !pasa &&
          (cambios.siNoPasa === 'nada' || quitaAlguna) &&
          cambios.siNoPasa !== 'impago'
        ) {
          throw new StripeNoContesta(402, 'Your card was declined.');
        }
        if (!pasa && cambios.siNoPasa !== 'impago') {
          // Como Stripe con `pending_if_incomplete`: no cambia nada, y su factura espera.
          esperan.set(s.id, cambiar);
          s.pending_update = { expires_at: ahoraS() + 23 * 3600 };
          return traducirSuscripcion(s as unknown as Record<string, unknown>);
        }
        if (!pasa) s.status = 'past_due';
        if (pasa && importe > 0) {
          cobrada = {
            id: nuevo('in'),
            object: 'invoice',
            subscription: s.id,
            customer: s.customer,
            amount_paid: importe,
            total: importe,
            total_excluding_tax: sinIva(
              centimos(importe),
              elTipo(cambios.iva ?? s.default_tax_rates[0]),
            ),
            billing_reason: 'subscription_update',
            status_transitions: { paid_at: ahoraS() },
            created: ahoraS(),
          };
          facturas.push({
            factura: cobrada,
            organizacionId: s.metadata.organizacion_id,
            cargo: nuevo('ch'),
            devuelto: 0,
          });
        }
      }
      if (cambios.iva !== undefined) s.default_tax_rates = [cambios.iva];
      if (loCambia) cambiar();
      else if (cambios.cupon !== undefined) s.discounts = puesto(cambios.cupon);
      // Con lo nuevo ya puesto: la factura dice de qué plan es y hasta cuándo.
      if (cobrada !== null) {
        cobrada['lines'] = lasLineas(s, ahoraS(), Number(cobrada['total_excluding_tax']), deAntes);
      }
      if (cambios.cancelarAlAcabar !== undefined) s.cancel_at_period_end = cambios.cancelarAlAcabar;
      if (cambios.pruebaHasta !== undefined) {
        s.trial_end = Math.trunc(cambios.pruebaHasta.getTime() / 1000);
        for (const l of s.items.data) l.current_period_end = s.trial_end;
      }
      // Después, por su cuenta, como Stripe: esto se llama dentro de un comando, y la
      // API de pruebas atiende de una en una. Esperar aquí al aviso sería esperarse a
      // sí mismo.
      // Con `object: 'subscription'`, como lo manda Stripe: sin él, el aviso no dice de qué
      // suscripción habla y la API lo deja pasar (0160).
      const copia = { object: 'subscription', ...structuredClone(s) };
      mandarLuego(async () => {
        if (cobrada !== null) await avisar('invoice.paid', cobrada);
        await avisar('customer.subscription.updated', copia);
      });
      return traducirSuscripcion(s as unknown as Record<string, unknown>);
    },
  };
}
