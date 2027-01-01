import { useQuery } from '@tanstack/react-query';
import type { TipoDeAviso } from '@estook/dominio';
import { usarSesion } from '../sesion/Sesion.tsx';

interface AvisoElegible {
  readonly tipo: TipoDeAviso;
  readonly nombre: string;
  readonly explica: string;
  readonly grupo: string;
  readonly enLaApp: boolean;
  readonly porCorreo: boolean;
  readonly alMovil: boolean;
}

export interface MisAvisosElegidos {
  readonly avisos: readonly AvisoElegible[];
  readonly correo: string | null;
  readonly hayCorreo: boolean;
  readonly subidaQueAvisa: number | null;
  /** Si los avisos al móvil están encendidos en Estook. Sin ellos, no hay columna. */
  readonly hayMovil: boolean;
}

export const CLAVE_DE_MIS_AVISOS = ['mis_avisos_elegidos'] as const;

/** La tabla y, en la fila de Ajustes, cuántos hay encendidos: un solo viaje. */
export function usarMisAvisosElegidos() {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: CLAVE_DE_MIS_AVISOS,
    queryFn: async (): Promise<MisAvisosElegidos> => {
      const respuesta = await cliente.consultar<MisAvisosElegidos>('mis_avisos_elegidos', {});
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
}
