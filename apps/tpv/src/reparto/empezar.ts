import type { ClienteApi, ErrorDeLaApi } from '@estook/cliente-api';
import type { MiReparto } from '../datos/tipos.ts';
import {
  cambiarElReparto,
  clienteDelReparto,
  elRepartoDeAqui,
  empezarAqui,
  type RepartoDeAqui,
} from './elRepartoDeAqui.ts';

/** Si el reparto guardado en este aparato sigue: con pedidos, con dinero, o con algo sin mandar. */
async function comoSigue(aqui: RepartoDeAqui): Promise<'vivo' | 'vacio' | 'acabado'> {
  if (aqui.acabado) return 'acabado';
  const respuesta = await clienteDelReparto(aqui.turno)?.consultar<MiReparto>('mi_reparto', {});
  if (respuesta === undefined) return 'acabado';
  if (!respuesta.ok) return respuesta.error.codigo === 'sin_sesion' ? 'acabado' : 'vivo';
  const { lleva, enLaCalle, devuelve } = respuesta.datos;
  return lleva === null && enLaCalle.length === 0 && devuelve.length === 0 && aqui.cola.length === 0
    ? 'vacio'
    : 'vivo';
}

/**
 * **«Lo llevo yo»** (0255): este comandero pasa a ser el móvil del reparto, con el pedido ya marcado. Si ya
 * estaba repartiendo, se sigue donde estaba. **Con el reparto de otro a medias no se empieza**: su dinero y
 * lo que le queda por entregar están en este aparato.
 */
export async function empezarOSeguir(
  cliente: ClienteApi,
  yo: { readonly personaId: string; readonly nombre: string },
  elegidos: readonly string[],
): Promise<ErrorDeLaApi | null> {
  const aqui = elRepartoDeAqui();
  if (aqui !== null) {
    const como = await comoSigue(aqui);
    // La caja lo cerró con algo sin mandar: antes de empezar otro, que se vea qué quedó.
    if (como === 'acabado' && aqui.cola.length > 0) {
      cambiarElReparto(() => ({ acabado: true, abierto: true }));
      return null;
    }
    if (como !== 'acabado' && aqui.personaId === yo.personaId) {
      cambiarElReparto((antes) => ({
        abierto: true,
        elegidos: [...new Set([...antes.elegidos, ...elegidos])],
      }));
      return null;
    }
    if (como === 'vivo') {
      return {
        codigo: 'ya_hecho',
        quePasa: `${aqui.nombre} está repartiendo con este aparato.`,
        queSePuedeHacer:
          'Sal con otro, o espera a que entregue su dinero en la caja: con eso queda libre.',
        boton: null,
      };
    }
  }
  const respuesta = await cliente.ejecutar<{ turno: string }>('empezar_el_reparto', {});
  if (!respuesta.ok) return respuesta.error;
  empezarAqui({
    turno: respuesta.datos.turno,
    personaId: yo.personaId,
    nombre: yo.nombre,
    elegidos,
  });
  return null;
}
