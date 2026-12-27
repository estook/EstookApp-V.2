import { useMemo, type ReactNode } from 'react';
import { ProveedorDeLaPuerta, type LaPuertaDelAppcc } from '@estook/appcc';
import { CaraDe } from '../caras/CaraDe.tsx';
import { usarApuntarEnElAppcc } from '../ganchos/usarElAppcc.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/** En Gestión, las pantallas del APPCC apuntan con la sesión de quien está dentro (0238). */
export function LaPuerta({ children }: { readonly children: ReactNode }) {
  const { cliente, yo } = usarSesion();
  const apuntar = usarApuntarEnElAppcc();
  const personaId = yo?.personaId ?? null;
  const nombre = yo?.nombre ?? '';
  const puerta = useMemo<LaPuertaDelAppcc>(
    () => ({
      yo: personaId === null ? null : { personaId, nombre },
      CaraDe,
      async leer<T>(consulta: string, parametros: Readonly<Record<string, string>>) {
        const respuesta = await cliente.consultar<T>(consulta, { ...parametros });
        if (!respuesta.ok) throw new Error(respuesta.error.codigo);
        return respuesta.datos;
      },
      apuntar,
    }),
    [cliente, personaId, nombre, apuntar],
  );
  return <ProveedorDeLaPuerta value={puerta}>{children}</ProveedorDeLaPuerta>;
}
