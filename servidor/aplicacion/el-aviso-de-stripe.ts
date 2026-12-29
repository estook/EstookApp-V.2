import { traducirCobro, traducirDevolucion } from '../infraestructura/stripe.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import type { Contexto } from './contrato.ts';
import { ponerLaOfertaAlDia } from './la-oferta.ts';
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

    const id = laSuscripcionDelAviso(evento.data.object);
    if (id === null) return 'sin_suscripcion';

    const suscripcion = await conStripe(contexto, () => pagos.leerSuscripcion(id));
    const organizacionId =
      suscripcion.organizacionId ??
      (typeof evento.data.object['client_reference_id'] === 'string'
        ? evento.data.object['client_reference_id']
        : null);
    if (organizacionId === null) return 'sin_organizacion';
    if (!(await existeLaCuenta(contexto, organizacionId))) {
      // Contestar con un error haría que Stripe lo repitiera días, y la cuenta no va a volver. Pero si
      // su suscripción sigue viva se le está cobrando a alguien que ya no está: se avisa a Estook.
      if (sigueViva(suscripcion)) {
        await apuntarUnFallo(new Error('Stripe cobra a una cuenta que ya no existe'), {
          mensaje: 'hay que cancelar su suscripción en Stripe',
          correlacionId: contexto.correlacionId,
          extra: { organizacion: organizacionId, suscripcion: id },
        });
      }
      return 'sin_organizacion';
    }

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
    return 'aplicado';
  });
}
