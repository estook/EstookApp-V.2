/* eslint-disable @typescript-eslint/require-await -- hace de Stripe, que contesta por la red: el puerto es asíncrono aunque aquí la respuesta esté en memoria */
import { centimos, conIva, laCuotaSinIva, porFraccion } from '@estook/dominio';
import {
  StripeNoContesta,
  elCuponDelPorcentaje,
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
  cancel_at_period_end: boolean;
  cancel_at: null;
  default_payment_method: { card: { brand: string; last4: string } };
  /** El cupón puesto, como los `discounts` de Stripe: se gasta en el primer cobro. */
  cupon: string | null;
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
  /** Los cupones creados, y el que lleva puesto la suscripción de una organización. */
  readonly cupones: ReadonlySet<string>;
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
    return conIva(centimos(base), 0.21);
  }

  /** Los dos renglones de la factura: el plan nuevo por lo que queda, y lo que quedaba del de antes. */
  function lasPartes(
    s: SuscripcionGuardada,
    c: CambioDeLoQueSePaga,
  ): { readonly nuevo: number; readonly descontado: number } | null {
    const linea = s.items.data[0];
    if (linea === undefined || s.status === 'trialing' || c.sinCobrar === true) return null;
    const deAntes = (linea.price.unit_amount ?? 0) * linea.quantity;
    const claveNueva = c.precio === undefined ? linea.price.lookup_key : clavePorPrecio(c.precio);
    const deAhora =
      (c.precio === undefined ? (linea.price.unit_amount ?? 0) : (importes.get(c.precio) ?? 0)) *
      (c.cantidad ?? linea.quantity);
    const deAntesDura = dura(linea.price.lookup_key);
    const queda = Math.min(
      1,
      Math.max(0, (linea.current_period_end - (c.momento ?? ahoraS())) / deAntesDura),
    );
    const lleno = dura(claveNueva) !== deAntesDura ? 1 : queda;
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
  const dura = (clave: string) => (clave.includes('-ano') ? 365 : 30) * 86_400;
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
        portal: hay?.portal ?? 'bpc_de_mentira',
        aviso: hay?.aviso ?? 'we_de_mentira',
        avisoSecreto: SECRETO_DEL_AVISO_DE_MENTIRA,
      };
    },

    async prepararElCupon(porcentaje) {
      const id = elCuponDelPorcentaje(porcentaje);
      cupones.add(id);
      return id;
    },

    cupones,

    elCuponDe(organizacionId) {
      return deLaOrganizacion(organizacionId).cupon;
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
          data: [
            {
              id: nuevo('si'),
              quantity: datos.cantidad,
              price: elPrecio(datos.precio),
              current_period_end:
                ahoraS() +
                (conPrueba ? datos.diasDePrueba * 86_400 : dura(clavePorPrecio(datos.precio))),
            },
          ],
        },
        trial_end: conPrueba ? ahoraS() + datos.diasDePrueba * 86_400 : null,
        cancel_at_period_end: false,
        cancel_at: null,
        default_payment_method: { card: { brand: 'visa', last4: '4242' } },
        // Sin prueba, el cupón de la página se gasta en el primer cobro, que es ya.
        cupon: conPrueba ? null : datos.cupon,
        default_tax_rates: [datos.iva],
        pending_update: null,
        schedule: null,
      };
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
      const empezo = acaba - dura(linea.price.lookup_key);
      s.schedule = {
        id: s.schedule?.id ?? nuevo('sub_sched'),
        status: 'active',
        current_phase: { start_date: empezo, end_date: acaba },
        phases: [
          {
            start_date: empezo,
            end_date: acaba,
            items: [{ price: linea.price, quantity: linea.quantity }],
          },
          {
            start_date: acaba,
            end_date: acaba + dura(clavePorPrecio(cambio.precio)),
            items: [{ price: elPrecio(cambio.precio), quantity: cambio.cantidad }],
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
      s.trial_end = null;
      // Lo programado entra al acabar lo pagado: el periodo nuevo ya es suyo.
      const viene = s.schedule?.phases[1];
      const suLinea = s.items.data[0];
      if (viene?.items[0] !== undefined && suLinea !== undefined) {
        suLinea.price = viene.items[0].price;
        suLinea.quantity = viene.items[0].quantity;
        suLinea.current_period_end = viene.end_date;
        s.schedule = null;
      }
      // Un cupón `once` se gasta en el primer cobro que lo encuentra puesto.
      const gastado = s.cupon;
      s.cupon = null;
      // La factura, con lo que dice la de Stripe (A4): el precio por los locales, el
      // descuento del cupón y **el IVA aparte** (0135), sumado como lo suma Stripe.
      const linea = s.items.data[0];
      const bruto = (linea?.price.unit_amount ?? 0) * (linea?.quantity ?? 1);
      const porcentaje = Number(/(\d+)$/.exec(gastado ?? '')?.[1] ?? 0);
      const base = porFraccion(centimos(bruto), (100 - porcentaje) / 100);
      const total = conIva(base, 0.21);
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
      const cambiar = () => {
        if (linea === undefined) return;
        if (cambios.precio !== undefined) {
          const nueva = clavePorPrecio(cambios.precio);
          // Al cambiar de cada cuánto se paga, el periodo empieza hoy, como en Stripe. En la prueba, no.
          if (s.status !== 'trialing' && dura(nueva) !== dura(linea.price.lookup_key)) {
            linea.current_period_end = ahoraS() + dura(nueva);
          }
          linea.price = elPrecio(cambios.precio);
        }
        if (cambios.cantidad !== undefined) linea.quantity = cambios.cantidad;
      };
      // Un cambio nuevo anula el que esperaba al banco, y su factura: solo se paga uno.
      const loCambia = cambios.precio !== undefined || cambios.cantidad !== undefined;
      if (loCambia) {
        esperan.delete(s.id);
        s.pending_update = null;
      }
      let cobrada: Record<string, unknown> | null = null;
      if (loCambia) {
        const importe = elImporte(s, cambios);
        const pasa = importe === 0 || !noPasan.has(s.customer);
        if (!pasa && cambios.siNoPasa === 'nada') {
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
            total_excluding_tax: laCuotaSinIva(importe),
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
      cambiar();
      if (cambios.cancelarAlAcabar !== undefined) s.cancel_at_period_end = cambios.cancelarAlAcabar;
      if (cambios.pruebaHasta !== undefined) {
        s.trial_end = Math.trunc(cambios.pruebaHasta.getTime() / 1000);
      }
      if (cambios.cupon !== undefined) s.cupon = cambios.cupon;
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
