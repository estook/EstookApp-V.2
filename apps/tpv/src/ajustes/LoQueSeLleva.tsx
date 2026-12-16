import { useEffect, useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { desdeEuros } from '@estook/dominio';
import { IconoCaja, IconoDinero } from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Lo que se lleva la plataforma** (0190, la parte 2; 0185, 5.5): su comisión y el envase por pedido,
 * en la tarjeta de cada una en Ajustes › Integraciones. Antes estaban en Carta › Canales, que se va de
 * la Carta. Con ellos, «lo que te deja» cada plato en Uber Eats o en Glovo es de verdad. Se ponen una
 * vez y se guardan solos, al salir del campo, como el resto de Integraciones.
 */

/** «30» o «12,5»: el número como se escribe en España. Vacío, sin poner. */
function comoSeEscribe(valor: number | null): string {
  return valor === null ? '' : String(valor).replace('.', ',');
}

/** Lo escrito, como número; vacío es nulo y lo que no se entiende, `undefined`. */
function loEscrito(texto: string): number | null | undefined {
  const limpio = texto.trim().replace(',', '.');
  if (limpio === '') return null;
  const numero = Number(limpio);
  return Number.isFinite(numero) && numero >= 0 ? numero : undefined;
}

export function LoQueSeLleva({
  canal,
  nombre,
  comisionPorcentaje,
  envaseCentimos,
  alCambiar,
}: {
  readonly canal: 'uber_eats' | 'glovo';
  readonly nombre: string;
  readonly comisionPorcentaje: number | null;
  readonly envaseCentimos: number | null;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [comision, setComision] = useState(comoSeEscribe(comisionPorcentaje));
  const [envase, setEnvase] = useState(
    comoSeEscribe(envaseCentimos === null ? null : envaseCentimos / 100),
  );
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [mal, setMal] = useState<string | null>(null);

  // Lo que llega de la API manda, salvo mientras se escribe.
  useEffect(() => {
    setComision(comoSeEscribe(comisionPorcentaje));
  }, [comisionPorcentaje]);
  useEffect(() => {
    setEnvase(comoSeEscribe(envaseCentimos === null ? null : envaseCentimos / 100));
  }, [envaseCentimos]);

  async function guardar() {
    const laComision = loEscrito(comision);
    const elEnvase = loEscrito(envase);
    if (laComision === undefined || (laComision !== null && laComision > 100)) {
      setMal('La comisión va de 0 a 100 %.');
      return;
    }
    if (elEnvase === undefined) {
      setMal('El envase, en euros: 0,20.');
      return;
    }
    const envaseNuevo: number | null = elEnvase === null ? null : desdeEuros(elEnvase);
    setMal(null);
    if (laComision === comisionPorcentaje && envaseNuevo === envaseCentimos) return;
    setError(null);
    const respuesta = await cliente.ejecutar('configurar_canal', {
      canal,
      activo: true,
      comision_porcentaje: laComision,
      envase_centimos: envaseNuevo,
    });
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alCambiar();
  }

  const campo =
    'h-10 w-[5.5rem] rounded-[10px] border border-borde bg-[var(--relieve-fuerte)] px-e2 text-right font-bold tabular-nums';
  return (
    <>
      <div className="flex flex-wrap items-center gap-e3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[#d6618a] text-white">
          <IconoDinero size={18} aria-hidden />
        </span>
        <span className="flex min-w-[10rem] flex-1 flex-col">
          <span className="font-bold">Lo que se lleva {nombre}</span>
          <span className="text-secundario text-texto-tenue">
            Su comisión, para saber lo que te deja
          </span>
        </span>
        <label className="flex items-center gap-[6px] font-bold">
          <input
            aria-label={`Comisión de ${nombre}, en %`}
            inputMode="decimal"
            value={comision}
            onChange={(evento) => {
              setComision(evento.target.value);
            }}
            onBlur={() => void guardar()}
            className={campo}
          />
          %
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-e3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[#7a4fd6] text-white">
          <IconoCaja size={18} aria-hidden />
        </span>
        <span className="flex min-w-[10rem] flex-1 flex-col">
          <span className="font-bold">Envase por pedido</span>
          <span className="text-secundario text-texto-tenue">
            Se resta en lo que te deja, en {nombre}
          </span>
        </span>
        <label className="flex items-center gap-[6px] font-bold">
          <input
            aria-label={`Envase por pedido en ${nombre}, en euros`}
            inputMode="decimal"
            placeholder="0,00"
            value={envase}
            onChange={(evento) => {
              setEnvase(evento.target.value);
            }}
            onBlur={() => void guardar()}
            className={campo}
          />
          €
        </label>
      </div>
      {mal !== null && (
        <p role="alert" className="text-secundario font-semibold text-mal">
          {mal}
        </p>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
    </>
  );
}
