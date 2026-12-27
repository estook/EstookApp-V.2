import { useEffect, useState } from 'react';
import { clases } from '@estook/ui';
import type { PersonaDeLaTablet } from '../contrato.ts';
import { CaraDe } from '../puerta.tsx';
import { CabeceraDeLaTablet, TecladoGrande } from './piezasDeLaTablet.tsx';

/** «¿Quién abre la cocina?» (0236, lámina 2): se toca la cara, sin PIN. Primero, quienes han fichado hoy. */
export function QuienEres({
  titulo,
  pregunta,
  hora,
  personas,
  soloQuienLleva,
  alElegir,
  alVolver,
}: {
  readonly titulo: string;
  readonly pregunta: string;
  readonly hora: string;
  readonly personas: readonly PersonaDeLaTablet[];
  /** Cerrar el día y dar por resuelto un problema. */
  readonly soloQuienLleva: boolean;
  readonly alElegir: (quien: PersonaDeLaTablet) => void;
  readonly alVolver: () => void;
}) {
  const pueden = personas.filter((p) => !soloQuienLleva || p.lleva);
  const fichados = pueden.filter((p) => p.fichado);
  const [todos, setTodos] = useState(false);
  const salen = todos || fichados.length === 0 ? pueden : fichados;
  return (
    <>
      <CabeceraDeLaTablet titulo={titulo} hora={hora} alVolver={alVolver} />
      <main className="flex flex-1 flex-col items-center justify-center gap-[22px] px-[20px] py-[28px] text-center">
        <div>
          <h2 className="text-balance text-[2rem] font-extrabold tracking-[-0.02em]">{pregunta}</h2>
          <p className="mt-[6px] text-[1.0625rem] text-[#c3cfd2]">
            {pueden.length === 0
              ? 'Nadie lo tiene a su cargo. Se pone en Estook, en «Cambiar el plan».'
              : salen === fichados
                ? 'Quienes han fichado hoy'
                : soloQuienLleva
                  ? 'Lo hace quien lleva el APPCC'
                  : 'Quienes llevan el APPCC en este local'}
          </p>
        </div>
        <ul className="flex max-w-[960px] flex-wrap justify-center gap-[18px]">
          {salen.map((p) => (
            <li key={p.personaId}>
              <button
                type="button"
                onClick={() => {
                  alElegir(p);
                }}
                className="flex min-h-[230px] w-[210px] flex-col items-center justify-center gap-[10px] rounded-[24px] border border-[#2a3a40] bg-[#19252a] p-[16px] hover:brightness-110 max-sm:min-h-[168px] max-sm:w-[150px]"
              >
                <CaraDe nombre={p.nombre} personaId={p.personaId} tamano={104} />
                <b className="text-[1.375rem] font-extrabold leading-tight">
                  {p.nombre.split(' ')[0]}
                </b>
                <small className="text-[0.9375rem] text-[#c3cfd2]">{p.rol}</small>
              </button>
            </li>
          ))}
        </ul>
        {salen === fichados && fichados.length < pueden.length && (
          <button
            type="button"
            onClick={() => {
              setTodos(true);
            }}
            className="min-h-toque rounded-redondo border border-[#3a4d54] px-[22px] text-[1rem] font-bold hover:brightness-110"
          >
            Otra persona
          </button>
        )}
      </main>
    </>
  );
}

const LARGO_DEL_PIN = 6;

/** El PIN de quien da por resuelto un problema: lo único que lo pide en la tablet. */
export function PedirElPin({
  nombre,
  alTenerlo,
  alDejarlo,
}: {
  readonly nombre: string;
  readonly alTenerlo: (pin: string) => void;
  readonly alDejarlo: () => void;
}) {
  const [pin, setPin] = useState('');
  useEffect(() => {
    if (pin.length === LARGO_DEL_PIN) alTenerlo(pin);
    // Solo cuando cambia lo tecleado: con seis cifras se manda una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);
  return (
    <div className="mx-auto flex w-full max-w-[380px] flex-col gap-[18px] text-center">
      <div>
        <h2 className="text-[1.5rem] font-extrabold">El PIN de {nombre.split(' ')[0]}</h2>
        <p className="mt-[4px] text-texto-suave">Dar por resuelto un problema lleva su PIN.</p>
      </div>
      <span
        role="status"
        aria-label={`${String(pin.length)} de ${String(LARGO_DEL_PIN)} cifras`}
        className="flex justify-center gap-[12px]"
      >
        {Array.from({ length: LARGO_DEL_PIN }, (_, i) => (
          <i
            key={i}
            className={clases(
              'size-[16px] rounded-redondo border-2 border-[#8fa3a9]',
              i < pin.length && 'border-[#6fdca4] bg-[#6fdca4]',
            )}
          />
        ))}
      </span>
      <TecladoGrande
        nombre="PIN"
        conComa={false}
        alPulsar={(t) => {
          setPin((antes) =>
            t === 'borrar' ? antes.slice(0, -1) : antes.length < LARGO_DEL_PIN ? antes + t : antes,
          );
        }}
      />
      <button
        type="button"
        onClick={alDejarlo}
        className="min-h-toque font-bold underline underline-offset-4"
      >
        Dejarlo
      </button>
    </div>
  );
}
