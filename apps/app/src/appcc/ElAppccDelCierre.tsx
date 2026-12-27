import { useState } from 'react';
import {
  comoVaElDia,
  conSusMotivos,
  DarPorResuelto,
  deQuienEs,
  LoDelCierre,
  MedirDeNuevo,
  Nota,
  type Problema,
} from '@estook/appcc';
import type { usarElAppccDelCierre } from '../ganchos/usarElAppccDelCierre.ts';
import { LaPuerta } from './LaPuerta.tsx';

/**
 * El APPCC dentro de «Cerrar el día» (0236, lámina 15): lo hecho, lo que queda y qué pasa con lo que no está
 * bien. **No para la caja**: si a un problema no se le pone motivo, la caja se cierra igual y el APPCC del día
 * se queda sin cerrar.
 */
interface ComoVa {
  readonly como: ReturnType<typeof usarElAppccDelCierre>;
}

export function ElAppccDelCierre(suyo: ComoVa) {
  return (
    <LaPuerta>
      <LoDelAppcc {...suyo} />
    </LaPuerta>
  );
}

function LoDelAppcc({ como: { datos, motivos, setMotivos } }: ComoVa) {
  const [resolviendo, setResolviendo] = useState<Problema | null>(null);
  if (datos === undefined) return null;
  const { hechos, de } = comoVaElDia(datos);
  const cerrar = () => {
    setResolviendo(null);
  };
  return (
    <section className="flex flex-col gap-[14px]">
      <div>
        <h3 className="text-seccion font-semibold">APPCC del día</h3>
        <p className="text-secundario text-texto-suave">
          {String(hechos)} de {String(de)} hechos.
        </p>
      </div>
      <LoDelCierre
        datos={datos}
        motivos={motivos}
        alPonerMotivo={(id, motivo) => {
          setMotivos({ ...motivos, [id]: motivo });
        }}
        alResolver={setResolviendo}
      />
      {!conSusMotivos(datos, motivos) && (
        <Nota>
          Sin decir por qué se deja, la caja se cierra igual y el APPCC de hoy queda sin cerrar.
        </Nota>
      )}
      {resolviendo?.deQue === 'equipo' && (
        <MedirDeNuevo
          problema={{ ...resolviendo, nombre: deQuienEs(resolviendo, datos) }}
          bajoCero={(resolviendo.limite ?? 0) < 0}
          alAcabar={cerrar}
        />
      )}
      {resolviendo !== null && resolviendo.deQue !== 'equipo' && (
        <DarPorResuelto problema={resolviendo} alAcabar={cerrar} />
      )}
    </section>
  );
}
