import { useEffect, useRef, useState } from 'react';
import { clases } from '@estook/ui';
import { IconoAdelante, IconoAtencion, IconoHecho } from '@estook/iconos';
import type { ElProblemaDeAhora, EquipoDeFrio } from '../contrato.ts';
import { oMenos, tipoDelEquipo } from '../comoSeDice.ts';
import { losGrados } from '../losGrados.ts';
import { QueHaPasado } from '../AlgoVaMal.tsx';
import { MosaicoDelControl, teclearGrados } from '../piezas.tsx';
import { usarHacerEnElAppcc } from '../puerta.tsx';
import {
  CabeceraDeLaTablet,
  LoQueFalla,
  TecladoGrande,
  type LoDeArriba,
} from './piezasDeLaTablet.tsx';

/**
 * Las temperaturas en la tablet (0236, lámina 2): las neveras a la izquierda y el teclado a la derecha. El
 * número lo pone siempre quien mira el visor.
 *
 * Lo escrito sube junto al acabar, y también si alguien se va a medias: nada de lo apuntado se pierde.
 */
export function TemperaturasDeLaTablet({
  equipos,
  arriba,
  alAcabar,
}: {
  readonly equipos: readonly EquipoDeFrio[];
  readonly arriba: LoDeArriba;
  readonly alAcabar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [cual, setCual] = useState(0);
  const [escrito, setEscrito] = useState('');
  const [puestos, setPuestos] = useState<ReadonlyMap<string, number | null>>(new Map());
  const [problema, setProblema] = useState<ElProblemaDeAhora | null>(null);

  const subir = (cosas: readonly unknown[]) =>
    hacer('apuntar_en_el_appcc', { cosas }, 'APPCC · Abrir la cocina');
  // Lo que aún no ha subido, por si la pantalla se va sola.
  const sinSubir = useRef<readonly { equipo_id: string; grados: number }[]>([]);
  const alIrse = useRef(subir);
  alIrse.current = subir;
  useEffect(
    () => () => {
      const quedan = sinSubir.current;
      sinSubir.current = [];
      if (quedan.length > 0) {
        void alIrse.current(quedan.map((q) => ({ que: 'temperatura', ...q })));
      }
    },
    [],
  );

  const equipo = equipos[cual];
  if (equipo === undefined) return null;
  const grados = losGrados(escrito);
  const alta = grados !== null && grados > equipo.limite;
  const ultimo = cual === equipos.length - 1;

  function seguir() {
    setEscrito('');
    setProblema(null);
    if (ultimo) alAcabar();
    else setCual(cual + 1);
  }

  async function guardar(numero: number | null) {
    if (equipo === undefined) return;
    const antes = sinSubir.current;
    if (numero === null || numero > equipo.limite) {
      const id = crypto.randomUUID();
      sinSubir.current = [];
      const hecho = await subir([
        ...antes.map((q) => ({ que: 'temperatura', ...q })),
        {
          que: 'temperatura',
          equipo_id: equipo.id,
          ...(numero === null ? { bien: false } : { grados: numero }),
          problema_id: id,
        },
      ]);
      if (hecho === null) {
        sinSubir.current = antes;
        return;
      }
      setPuestos(new Map(puestos).set(equipo.id, numero));
      setProblema({
        id,
        deQue: 'equipo',
        nombre: equipo.nombre,
        hora: null,
        grados: numero,
        limite: equipo.limite,
        equipoId: equipo.id,
      });
      return;
    }
    const estas = [...sinSubir.current, { equipo_id: equipo.id, grados: numero }];
    if (ultimo) {
      sinSubir.current = [];
      if ((await subir(estas.map((q) => ({ que: 'temperatura', ...q })))) === null) {
        sinSubir.current = estas.slice(0, -1);
        return;
      }
    } else sinSubir.current = estas;
    setPuestos(new Map(puestos).set(equipo.id, numero));
    seguir();
  }

  return (
    <>
      <CabeceraDeLaTablet
        titulo="Temperaturas"
        cuenta={`${String(cual + 1)} de ${String(equipos.length)}`}
        {...arriba}
      />
      <main className="grid flex-1 grid-cols-1 content-start gap-[20px] p-[20px] min-[900px]:grid-cols-2">
        <ol className="flex flex-col gap-[12px] max-[899px]:hidden">
          {equipos.map((e, i) => (
            <UnaNevera
              key={e.id}
              equipo={e}
              grados={i === cual ? grados : (puestos.get(e.id) ?? null)}
              ahora={i === cual}
            />
          ))}
        </ol>
        <div className="flex flex-col gap-[14px]">
          {error !== null && <LoQueFalla error={error} />}
          <div
            role="status"
            className="flex min-h-[94px] items-center gap-[14px] rounded-[24px] px-[22px] py-[12px]"
            style={{
              background: alta
                ? 'linear-gradient(110deg, #c93a2d, #7c1a12)'
                : 'linear-gradient(110deg, #1b4a63, #12303f)',
            }}
          >
            <span className="min-w-0 flex-1">
              <b className="block text-[1.25rem] leading-tight">{equipo.nombre}</b>
              <small className="text-[0.90625rem] text-white/90">
                {alta
                  ? `${(grados - equipo.limite).toLocaleString('es-ES', { maximumFractionDigits: 1 })} °C por encima`
                  : oMenos(equipo.limite)}
              </small>
            </span>
            <span
              className={clases(
                'text-[4rem] font-extrabold leading-none max-[479px]:text-[2.75rem] tracking-[-0.05em] tabular-nums',
                alta ? 'text-white' : grados === null ? 'text-white/40' : 'text-[#8ff0bd]',
              )}
            >
              {escrito === '' ? '–' : escrito}°
            </span>
            {grados !== null && (
              <span
                className={clases(
                  'flex items-center gap-[6px] rounded-redondo bg-[#eaf3ee] px-[12px] py-[6px] text-[0.875rem] font-bold',
                  alta ? 'text-[#7c1a12]' : 'text-[#126a40]',
                )}
              >
                {alta ? <IconoAtencion size={15} /> : <IconoHecho size={15} />}
                {alta ? 'Alta' : 'Bien'}
              </span>
            )}
          </div>
          <TecladoGrande
            nombre={`Temperatura de ${equipo.nombre}`}
            alPulsar={(t) => {
              setEscrito(teclearGrados(escrito, t, { enteros: 2, bajoCero: equipo.limite < 0 }));
            }}
          />
          <button
            type="button"
            disabled={grados === null || haciendo}
            aria-busy={haciendo || undefined}
            onClick={() => {
              if (grados !== null) void guardar(grados);
            }}
            className={clases(
              'flex min-h-[78px] items-center justify-center gap-[12px] rounded-[22px] text-[1.375rem] font-extrabold text-white hover:brightness-110 disabled:opacity-50',
              alta ? 'bg-[#c4372b]' : 'bg-[linear-gradient(180deg,#1a8552,#126a40)]',
            )}
          >
            {alta ? '¿Qué ha pasado?' : ultimo ? 'Guardar' : 'Siguiente'}
            {!alta && ultimo ? <IconoHecho size={24} /> : <IconoAdelante size={24} />}
          </button>
          <span className="flex flex-wrap justify-center gap-x-[28px]">
            <button
              type="button"
              disabled={haciendo}
              onClick={() => {
                void guardar(null);
              }}
              className="min-h-toque text-[1rem] font-semibold text-[#c3cfd2] underline underline-offset-4"
            >
              No marca nada
            </button>
            <button
              type="button"
              disabled={grados === null}
              onClick={() => {
                setEscrito(escrito.startsWith('–') ? escrito.slice(1) : `–${escrito}`);
              }}
              className="min-h-toque text-[1rem] font-semibold text-[#c3cfd2] underline underline-offset-4 disabled:opacity-40"
            >
              {escrito.startsWith('–') ? 'Es sobre cero' : 'Es bajo cero'}
            </button>
          </span>
        </div>
      </main>
      {problema !== null && <QueHaPasado key={problema.id} problema={problema} alAcabar={seguir} />}
    </>
  );
}

/** Dónde cae en la barra: de 10 grados por debajo del límite a 10 por encima, y el límite, en medio. */
const enLaBarra = (grados: number, limite: number) =>
  Math.min(97, Math.max(3, 43 + (grados - limite) * 7));

function UnaNevera({
  equipo: e,
  grados,
  ahora,
}: {
  readonly equipo: EquipoDeFrio;
  readonly grados: number | null;
  readonly ahora: boolean;
}) {
  const alta = grados !== null && grados > e.limite;
  return (
    <li
      aria-current={ahora ? 'step' : undefined}
      className={clases(
        'flex gap-[14px] rounded-[22px] border-2 px-[17px] py-[13px]',
        alta
          ? 'border-[#e2685a] bg-[#3a1b19]'
          : ahora
            ? 'border-[#45c9c6] bg-[#16323a] shadow-[0_0_0_4px_rgb(69_201_198/0.16)]'
            : 'border-[#2a3a40] bg-[#19252a]',
      )}
    >
      <MosaicoDelControl tipo={tipoDelEquipo(e)} tamano={46} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-[10px]">
          <span className="min-w-0">
            <b className="block text-[1.0625rem] leading-tight">{e.nombre}</b>
            <small className="text-[0.84375rem] text-[#c3cfd2]">{oMenos(e.limite)}</small>
          </span>
          {grados !== null && (
            <span
              className={clases(
                'text-[1.75rem] font-extrabold tabular-nums',
                alta ? 'text-[#ff9d90]' : ahora ? 'text-white' : 'text-[#6fdca4]',
              )}
            >
              {String(grados).replace('-', '–').replace('.', ',')}°
            </span>
          )}
        </span>
        <span aria-hidden className="relative mt-[10px] mb-[4px] flex h-[10px]">
          <span className="w-[43%] rounded-l-redondo bg-[linear-gradient(90deg,#7ab8ee,#2fa56e)]" />
          <span className="w-[3px] bg-[#101819]" />
          <span className="flex-1 rounded-r-redondo bg-[linear-gradient(90deg,#f08b7f,#e2553f)]" />
          {grados !== null && (
            <span
              className={clases(
                'absolute top-1/2 size-[20px] -translate-x-1/2 -translate-y-1/2 rounded-redondo border-[5px] bg-white',
                alta ? 'border-[#c4372b]' : 'border-[#137247]',
              )}
              style={{ left: `${String(enLaBarra(grados, e.limite))}%` }}
            />
          )}
        </span>
      </span>
    </li>
  );
}
