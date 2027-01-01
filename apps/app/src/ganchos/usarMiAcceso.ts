import { useQuery } from '@tanstack/react-query';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Cómo entra quien mira (`mi_acceso`, M4): lo lee cada fila de Ajustes › Tu cuenta, en un solo viaje. */
export interface DatosDeMiAcceso {
  readonly contrasena: {
    readonly puesta: boolean;
    readonly cambiadaEn: string | null;
    readonly laPusoOtraPersona: boolean;
  };
  readonly pines: readonly {
    readonly localId: string;
    readonly local: string;
    /** Nulo si todavía no tiene PIN en ese local (0109). */
    readonly creadoEn: string | null;
    readonly bloqueadoHasta: string | null;
  }[];
  /** El PIN abre también Estook (0200, 0228). Opcional mientras la API no esté desplegada. */
  readonly elPinAbreEstook?: boolean;
  /** Con el código del correo cada vez que entra, por su puesto (0228). */
  readonly codigoCadaVez?: boolean;
  readonly dobleFactor: {
    readonly activo: boolean;
    readonly empezadoSinTerminar: boolean;
    readonly codigosDeRespaldoQueQuedan: number;
    readonly loExigeLaOrganizacion: boolean;
  };
  readonly sesiones: readonly {
    readonly id: string;
    readonly esLaDeAhora: boolean;
    readonly entroCon: string;
    readonly creadaEn: string;
    readonly ultimaActividadEn: string;
    readonly local: string | null;
  }[];
}

export function usarMiAcceso() {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['mi_acceso'],
    queryFn: async (): Promise<DatosDeMiAcceso> => {
      const respuesta = await cliente.consultar<DatosDeMiAcceso>('mi_acceso');
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
}
