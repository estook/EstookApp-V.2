import { useSearchParams } from 'react-router-dom';
import { esPeriodoDeNegocio, type ConQueSeCompara, type PeriodoDeNegocio } from '@estook/dominio';

/**
 * El periodo de Servicio y de Negocio (0240): `?periodo=mes&del=2026-11-02&con=anio`. Va en la dirección, como
 * en Informes: un enlace guardado sigue enseñando esa semana, y al cambiar de pantalla no se pierde.
 */
export function usarElPeriodoDeNegocio(
  deFabrica: PeriodoDeNegocio,
  { conAnio = false }: { readonly conAnio?: boolean } = {},
) {
  const [busqueda, ponerBusqueda] = useSearchParams();
  const pedido = busqueda.get('periodo');
  const periodo = esPeriodoDeNegocio(pedido) && (conAnio || pedido !== 'anio') ? pedido : deFabrica;
  const del = busqueda.get('del');
  const con: ConQueSeCompara =
    busqueda.get('con') === 'anio' && periodo !== 'anio' ? 'anio' : 'antes';
  const poner = (cambios: Readonly<Record<string, string | null>>) => {
    const nuevos = new URLSearchParams(busqueda);
    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor === null) nuevos.delete(clave);
      else nuevos.set(clave, valor);
    }
    ponerBusqueda(nuevos, { replace: true });
  };
  return {
    periodo,
    del,
    con,
    parametros: { periodo, ...(del === null ? {} : { del }) } as Readonly<Record<string, string>>,
    elegir: (nuevo: PeriodoDeNegocio) => {
      poner({ periodo: nuevo, del: null });
    },
    irA: (fecha: string | null) => {
      poner({ del: fecha });
    },
    comparar: (conQue: ConQueSeCompara) => {
      poner({ con: conQue === 'anio' ? 'anio' : null });
    },
  };
}
