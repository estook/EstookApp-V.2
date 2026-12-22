import type { Indicador, PeriodoDelIndicador } from '@estook/dominio';
import { puedeTenerElIndicador, puedeVer } from '@estook/permisos';
import type { DatosDelIndicador } from '@estook/ui';
import { usarLectura } from './usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Dónde se mira el detalle de cada uno.
 *
 * Nulo si no tiene pantalla aparte: las horas propias no la tienen todavía —el
 * cuadrante es de Horarios, entrega H—.
 */
export const DONDE_SE_MIRA: Readonly<Record<Indicador, string | null>> = {
  ventas: '/servicio/jornada/cierre',
  'ticket-medio': '/servicio/jornada/cierre',
  'food-cost': '/servicio/jornada/cierre',
  merma: '/almacen/mermas',
  compras: '/almacen/compras/pedidos?ver=llegado',
  'mis-horas': null,
  'valor-camara': '/almacen/productos',
  'bajo-minimo': '/almacen/productos/bajo-minimo',
  cierres: '/servicio/jornada/cierre',
  // Las horas y el coste se miran persona a persona en el Resumen. Los retrasos y
  // las incidencias, una a una en Incidencias (repaso del 9-oct, 0081): «al pulsarlo
  // te abre la pestaña de esa info».
  'horas-equipo': '/equipo/fichajes',
  'coste-personal': '/equipo/fichajes',
  retrasos: '/equipo/fichajes?ver=incidencias&tipo=retrasos',
  incidencias: '/equipo/fichajes?ver=incidencias',
};

/**
 * Si esta persona puede tener el indicador aquí, y sus datos.
 *
 * Con un local elegido y con lo que pide el indicador: lo mismo que el servidor
 * vuelve a comprobar (regla 26). Sin permiso no se pregunta, y no se pinta.
 */
export function usarElIndicador(indicador: Indicador, dias: PeriodoDelIndicador) {
  const { permisos, yo } = usarSesion();
  const puede =
    yo?.local !== null &&
    yo?.local !== undefined &&
    puedeTenerElIndicador((permiso) => puedeVer(permisos, permiso), indicador);

  const consulta = usarLectura<DatosDelIndicador>(
    'un_indicador',
    { indicador, dias: String(dias) },
    puede,
  );
  return { puede, datos: consulta.data, fallo: consulta.isError };
}
