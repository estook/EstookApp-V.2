import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano } from '@estook/ui';
import { CLAVE_DE_COMO_VAN } from '../ganchos/usarLosAjustes.ts';
import { usarMisAvisosElegidos } from '../ganchos/usarMisAvisosElegidos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { Pastillas } from './Opciones.tsx';

/** Lo que se ofrece: de lo que se nota a lo que ya duele. */
const UMBRALES = [3, 5, 8, 10, 15] as const;

/**
 * Desde cuánto avisa una subida de precio (0052). Es de todo el local y no de quien mira: por eso está en
 * Costes y objetivos desde la 0272, y no en Avisos, donde parecía suyo.
 */
export function LaSubidaQueAvisa() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const consulta = usarMisAvisosElegidos();
  const [guardando, setGuardando] = useState<number | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const puesta = consulta.data?.subidaQueAvisa ?? null;

  async function poner(porcentaje: number) {
    setError(null);
    setGuardando(porcentaje);
    const respuesta = await cliente.ejecutar('guardar_la_subida_que_avisa', { porcentaje });
    if (!respuesta.ok) setError(respuesta.error);
    else {
      await Promise.all(
        ['mis_avisos_elegidos', CLAVE_DE_COMO_VAN].map((clave) =>
          cache.invalidateQueries({ queryKey: [clave] }),
        ),
      );
    }
    setGuardando(null);
  }

  return (
    <div className="flex flex-col gap-e3">
      {error !== null && <ErrorEnCristiano error={error} />}
      <p className="text-cuerpo font-semibold">Avisar si un producto sube</p>
      <Pastillas
        etiqueta="Desde cuánto avisa una subida de precio"
        opciones={[...new Set([...UMBRALES, ...(puesta === null ? [] : [puesta])])]
          .sort((a, b) => a - b)
          .map((umbral) => ({ valor: umbral, nombre: `${umbral.toLocaleString('es-ES')} %` }))}
        valor={guardando ?? puesta}
        disabled={puesta === null || guardando !== null}
        alElegir={(umbral) => {
          void poner(umbral);
        }}
      />
      <p className="text-secundario text-texto-suave">
        Vale para todo el local. Sin IVA, y comparando lo que cuesta cada kilo, litro o unidad.
      </p>
    </div>
  );
}
