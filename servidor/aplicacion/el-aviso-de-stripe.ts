import { traducirCobro, traducirDevolucion } from '../infraestructura/stripe.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import type { Contexto } from './contrato.ts';
import {
  deLaFacturaDeStripe,
  guardarLosDatosFiscales,
  losDatosFiscales,
  sonLosMismos,
} from './datos-fiscales.ts';
import { ponerLaOfertaAlDia } from './la-oferta.ts';
import { ponerElIvaAlDia } from './lo-que-se-paga.ts';
import { deUnoEnUno } from './los-intentos.ts';
import {
  aplicarLoDeStripe,
  apuntarElCobro,
  apuntarLaDevolucion,
  conStripe,
  enNombreDelSistema,
  losPagos,
  sigueViva,
} from './pago.ts';

/**
 * Lo que pasa cuando Stripe avisa (0048): de quién habla, lo cobrado y lo devuelto, cómo queda su cuenta y
 * el descuento de su próxima factura.
 */

/** Si esa cuenta sigue en Estook. Lo que venga escrito en Stripe puede no ser ni un identificador. */
async function existeLaCuenta(contexto: Contexto, organizacionId: string): Promise<boolean> {
  const filas = await contexto.sql<{ organizacion_id: string }[]>`
    select organizacion_id from estook.los_clientes() where organizacion_id::text = ${organizacionId}
  `;
  return filas.length > 0;
}

/** De qué suscripción habla un aviso, sea cual sea su tipo. */
export function laSuscripcionDelAviso(objeto: Record<string, unknown>): string | null {
  if (objeto['object'] === 'subscription')
    return typeof objeto['id'] === 'string' ? objeto['id'] : null;
  if (typeof objeto['subscription'] === 'string') return objeto['subscription'];
  // Desde 2025, la factura dice su suscripción dentro de `parent`.
  const padre = objeto['parent'] as
    { subscription_details?: { subscription?: unknown } } | undefined;
  const suya = padre?.subscription_details?.subscription;
  return typeof suya === 'string' ? suya : null;
}

/** De qué cliente habla un aviso de sus datos: él mismo, o uno de sus NIF. Nulo si habla de otra cosa. */
function elClienteQueCambia(tipo: string, objeto: Record<string, unknown>): string | null {
  const suyo =
    tipo === 'customer.updated'
      ? objeto['id']
      : tipo.startsWith('customer.tax_id.')
        ? objeto['customer']
        : null;
  return typeof suyo === 'string' ? suyo : null;
}

/**
 * **Ha cambiado con qué datos sale su factura** (0281), en «Tarjeta y facturas» o en la página de pagar: se le
 * vuelven a preguntar a Stripe y van a la ficha de la empresa. Lo que ya está en trámite con Hacienda o con quien
 * cobra no se toca: eso se dice en la facturación. Y si se ha mudado, su cuota lleva o deja de llevar IVA.
 */
async function laFichaDeStripe(contexto: Contexto, cliente: string): Promise<boolean> {
  const pagos = losPagos(contexto);
  // Como el sistema, sin nadie dentro: `estook.suscripcion` no se ve, y esta lista sí.
  const [suya] = await contexto.sql<
    { organizacion_id: string; stripe_suscripcion: string | null; stripe_modo: string | null }[]
  >`
    select organizacion_id, stripe_suscripcion, stripe_modo
      from estook.los_clientes() where stripe_cliente = ${cliente} limit 1
  `;
  if (suya === undefined) return false;
  const organizacionId = suya.organizacion_id;
  const factura = await conStripe(contexto, () => pagos.leerLaFactura(cliente));
  const hay = await losDatosFiscales(contexto, organizacionId);
  const nueva = factura === null ? null : deLaFacturaDeStripe(factura, hay);
  if (nueva !== null && !sonLosMismos(nueva, hay)) {
    await guardarLosDatosFiscales(contexto, organizacionId, nueva);
  }
  const id = suya.stripe_suscripcion;
  if (id !== null && suya.stripe_modo === pagos.modo) {
    await ponerElIvaAlDia(
      contexto,
      organizacionId,
      await conStripe(contexto, () => pagos.leerSuscripcion(id)),
    );
  }
  return true;
}

/**
 * Un aviso de Stripe, ya con la firma comprobada: se apunta una vez, se vuelve a
 * leer la suscripción a Stripe y se guarda. Devuelve qué ha hecho, para el registro.
 */
export async function aplicarElAviso(
  contexto: Contexto,
  evento: {
    readonly id: string;
    readonly type: string;
    readonly data: { readonly object: Record<string, unknown> };
  },
): Promise<'repetido' | 'aplicado' | 'sin_suscripcion' | 'sin_organizacion'> {
  const pagos = losPagos(contexto);
  return enNombreDelSistema(contexto, async () => {
    const nuevo = await contexto.sql<{ id: string }[]>`
      insert into plataforma.aviso_de_stripe (id, tipo) values (${evento.id}, ${evento.type})
      on conflict (id) do nothing
      returning id
    `;
    if (nuevo.length === 0) return 'repetido';

    // Lo devuelto (A4 · 0077) no habla de ninguna suscripción: es de un cargo.
    if (evento.type === 'charge.refunded') {
      const devolucion = traducirDevolucion(evento.data.object);
      if (devolucion === null) return 'sin_organizacion';
      return (await apuntarLaDevolucion(contexto, devolucion, pagos.modo))
        ? 'aplicado'
        : 'sin_organizacion';
    }
    // Lo cobrado (A4 · 0077), con lo que dice la factura firmada; y después, como
    // siempre, el estado de la suscripción leído de Stripe.
    if (evento.type === 'invoice.paid') {
      const cobro = traducirCobro(evento.data.object);
      if (cobro !== null) await apuntarElCobro(contexto, cobro, pagos.modo);
    }

    const cliente = elClienteQueCambia(evento.type, evento.data.object);
    if (cliente !== null) {
      return (await laFichaDeStripe(contexto, cliente)) ? 'aplicado' : 'sin_organizacion';
    }

    const id = laSuscripcionDelAviso(evento.data.object);
    if (id === null) return 'sin_suscripcion';

    const deQuien = await conStripe(contexto, () => pagos.leerSuscripcion(id));
    const organizacionId =
      deQuien.organizacionId ??
      (typeof evento.data.object['client_reference_id'] === 'string'
        ? evento.data.object['client_reference_id']
        : null);
    if (organizacionId === null) return 'sin_organizacion';
    if (!(await existeLaCuenta(contexto, organizacionId))) {
      // Contestar con un error haría que Stripe lo repitiera días, y la cuenta no va a volver. Pero si
      // su suscripción sigue viva se le está cobrando a alguien que ya no está: se avisa a Estook.
      if (sigueViva(deQuien)) {
        await apuntarUnFallo(new Error('Stripe cobra a una cuenta que ya no existe'), {
          mensaje: 'hay que cancelar su suscripción en Stripe',
          correlacionId: contexto.correlacionId,
          extra: { organizacion: organizacionId, suscripcion: id },
        });
      }
      return 'sin_organizacion';
    }

    // Detrás de lo que se esté haciendo en esa cuenta, y leído después: con cada local en su plan (0286), lo de
    // Stripe a medio cambio no cuadraría con lo que tiene apuntado cada uno.
    await deUnoEnUno(contexto, 'suscripcion', organizacionId);
    const suscripcion = await conStripe(contexto, () => pagos.leerSuscripcion(id));
    await aplicarLoDeStripe(
      contexto,
      organizacionId,
      suscripcion,
      pagos.modo,
      'stripe',
      evento.type,
    );
    // Y el descuento de su próxima factura (0247): cada cobro, cada cambio de plan y el fin de la prueba
    // llegan por aquí, y es cuando toca mirar en qué mes está.
    await ponerLaOfertaAlDia(contexto, organizacionId, suscripcion);
    // Y el IVA: abrir un restaurante en la Península también lo cambia (0281).
    if (sigueViva(suscripcion)) await ponerElIvaAlDia(contexto, organizacionId, suscripcion);
    return 'aplicado';
  });
}
