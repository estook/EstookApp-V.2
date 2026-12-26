/* eslint-disable @typescript-eslint/require-await -- hace de Stripe, que contesta por la red: el puerto es asíncrono aunque aquí la respuesta esté en memoria */
import { centimos, conIva, laCuotaSinIva, porFraccion } from '@estook/dominio';
import {
  elCuponDelPorcentaje,
  firmarComoStripe,
  traducirCobro,
  traducirSuscripcion,
  type CatalogoDeStripe,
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
      price: {
        id: string;
        lookup_key: string;
        unit_amount: number | null;
        tax_behavior?: 'inclusive' | 'exclusive';
      };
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
  /** Y uno que entra. Devuelve el cupón que se gastó en él, si había. */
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
  /** Los cupones creados, y el que lleva puesto la suscripción de una organización. */
  readonly cupones: ReadonlySet<string>;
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
  // El importe de cada precio, como lo creó el catálogo: lo que dice `unit_amount`.
  const importes = new Map<string, number>();
  // Las facturas cobradas, con su cargo y lo devuelto de él.
  const facturas: {
    factura: Record<string, unknown>;
    organizacionId: string;
    cargo: string;
    devuelto: number;
  }[] = [];
  // Lo que cada cliente tiene a favor, las tarjetas que no pasan y los cambios que esperan (0223).
  const aFavor = new Map<string, number>();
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
    const linea = s.items.data[0];
    if (linea === undefined || s.status === 'trialing') return 0;
    const cadaCuanto = (clave: string) => (clave.includes('-ano') ? 365 : 30) * 86_400;
    const deAntes = (linea.price.unit_amount ?? 0) * linea.quantity;
    const claveNueva = c.precio === undefined ? linea.price.lookup_key : clavePorPrecio(c.precio);
    const deAhora =
      (c.precio === undefined ? (linea.price.unit_amount ?? 0) : (importes.get(c.precio) ?? 0)) *
      (c.cantidad ?? linea.quantity);
    const dura = cadaCuanto(linea.price.lookup_key);
    const queda = Math.min(
      1,
      Math.max(0, (linea.current_period_end - (c.momento ?? ahoraS())) / dura),
    );
    const lleno = cadaCuanto(claveNueva) !== dura ? 1 : queda;
    const base = porFraccion(centimos(deAhora), lleno) - porFraccion(centimos(deAntes), queda);
    return Math.sign(base) * conIva(centimos(Math.abs(base)), 0.21);
  }

  const clavePorPrecio = (precio: string) => precio.replace(/^price_/, '');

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
              price: {
                id: datos.precio,
                lookup_key: clavePorPrecio(datos.precio),
                unit_amount: importes.get(datos.precio) ?? null,
                tax_behavior: 'exclusive',
              },
              current_period_end: ahoraS() + (conPrueba ? datos.diasDePrueba : 30) * 86_400,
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
      const habia = aFavor.get(s.customer) ?? 0;
      const linea = s.items.data[0];
      // Si no se cobra hoy, la factura es la siguiente: lleva también el periodo que empieza.
      const elPeriodo =
        cambio.cobrarHoy === true
          ? 0
          : conIva(
              centimos(
                (importes.get(cambio.precio ?? linea?.price.id ?? '') ?? 0) *
                  (cambio.cantidad ?? linea?.quantity ?? 1),
              ),
              0.21,
            );
      const total = elImporte(s, cambio) + elPeriodo;
      return { importe: Math.max(0, total - habia), aFavor: Math.max(0, habia - total) };
    },

    async elSaldoAFavor(cliente) {
      return aFavor.get(cliente) ?? 0;
    },

    async cobrar(organizacionId) {
      const s = deLaOrganizacion(organizacionId);
      s.status = 'active';
      s.trial_end = null;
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
      const cambiar = () => {
        if (linea === undefined) return;
        if (cambios.precio !== undefined) {
          const nueva = clavePorPrecio(cambios.precio);
          // Al cambiar de cada cuánto se paga, el periodo empieza hoy, como en Stripe.
          if (nueva.includes('-ano') !== linea.price.lookup_key.includes('-ano')) {
            linea.current_period_end = ahoraS() + (nueva.includes('-ano') ? 365 : 30) * 86_400;
          }
          linea.price = {
            id: cambios.precio,
            lookup_key: clavePorPrecio(cambios.precio),
            unit_amount: importes.get(cambios.precio) ?? null,
            tax_behavior: 'exclusive',
          };
        }
        if (cambios.cantidad !== undefined) linea.quantity = cambios.cantidad;
      };
      // Un cambio nuevo anula el que esperaba al banco, y su factura: solo se paga uno.
      esperan.delete(s.id);
      s.pending_update = null;
      let cobrada: Record<string, unknown> | null = null;
      if (cambios.cobrarHoy === true) {
        const total = elImporte(s, cambios);
        const habia = aFavor.get(s.customer) ?? 0;
        const importe = Math.max(0, total - habia);
        const pasa = importe === 0 || !noPasan.has(s.customer);
        if (!pasa && cambios.siNoPasa !== 'impago') {
          // Como Stripe con `pending_if_incomplete`: no cambia nada, y su factura espera.
          esperan.set(s.id, cambiar);
          s.pending_update = { expires_at: ahoraS() + 23 * 3600 };
          return traducirSuscripcion(s as unknown as Record<string, unknown>);
        }
        if (pasa) aFavor.set(s.customer, Math.max(0, habia - total));
        else s.status = 'past_due';
        if (pasa && importe > 0) {
          cobrada = {
            id: nuevo('in'),
            object: 'invoice',
            subscription: s.id,
            customer: s.customer,
            amount_paid: importe,
            total,
            total_excluding_tax: laCuotaSinIva(total),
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
      setTimeout(() => {
        void (async () => {
          if (cobrada !== null) await avisar('invoice.paid', cobrada);
          await avisar('customer.subscription.updated', copia);
        })();
      }, 0);
      return traducirSuscripcion(s as unknown as Record<string, unknown>);
    },
  };
}
