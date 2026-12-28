import { useState } from 'react';
import { clases } from '@estook/ui';
import { IconoAtencion, IconoHecho } from '@estook/iconos';
import type { AppccDeHoy } from '../contrato.ts';
import { deLaZona, type TareaDeLimpieza } from '../comoSeDice.ts';
import { ComoSeLimpia } from '../LaLimpieza.tsx';
import { CaraDe, usarHacerEnElAppcc } from '../puerta.tsx';
import { MosaicoDelControl } from '../piezas.tsx';
import { CabeceraDeLaTablet, LoQueFalla, type LoDeArriba } from './piezasDeLaTablet.tsx';

/** La limpieza en la tablet (0236, lámina 7): las zonas de hoy de un vistazo, y cada una con su «Hecho». */
export function LimpiezaDeLaTablet({
  datos,
  arriba,
  alIrMal,
  alAcabar,
}: {
  readonly datos: AppccDeHoy;
  readonly arriba: LoDeArriba;
  readonly alIrMal: () => void;
  readonly alAcabar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [cual, setCual] = useState<string | null>(null);
  const [como, setComo] = useState<string | null>(null);
  const tareas = datos.tareas.filter((t): t is TareaDeLimpieza => t.tipo === 'limpieza');
  const quedan = tareas.filter((t) => !t.hecha);
  const hechas = tareas.length - quedan.length;
  const abierta = tareas.find((t) => t.zonaId === como);
  const laAbierta = datos.zonas.find((z) => z.id === como);

  async function hecha(ids: readonly string[], nombre: string) {
    setCual(ids.length === 1 ? (ids[0] ?? null) : 'todas');
    const salio = await hacer(
      'apuntar_en_el_appcc',
      { cosas: ids.map((id) => ({ que: 'limpieza', zona_id: id })) },
      `APPCC · Limpieza: ${nombre}`,
    );
    setCual(null);
    return salio !== null;
  }

  return (
    <>
      <CabeceraDeLaTablet
        titulo="Limpieza del cierre"
        cuenta={`${String(hechas)} de ${String(tareas.length)}`}
        {...arriba}
      />
      <main className="flex flex-1 flex-col gap-[16px] p-[20px]">
        <span
          role="progressbar"
          aria-label="Limpieza"
          aria-valuemin={0}
          aria-valuemax={tareas.length}
          aria-valuenow={hechas}
          className="h-[14px] overflow-hidden rounded-redondo bg-[#24333a]"
        >
          <i
            className="block h-full rounded-redondo bg-[linear-gradient(90deg,#14a0a2,#4cc98a)]"
            style={{ width: `${String((hechas / Math.max(1, tareas.length)) * 100)}%` }}
          />
        </span>
        {error !== null && <LoQueFalla error={error} />}
        <ul className="grid grid-cols-1 gap-[14px] min-[900px]:grid-cols-2">
          {tareas.map((t) => {
            const zona = datos.zonas.find((z) => z.id === t.zonaId);
            if (zona === undefined) return null;
            const atrasada = !t.hecha && t.tocaba < datos.dia;
            return (
              <li
                key={t.clave}
                className={clases(
                  'flex min-h-[98px] items-center gap-[12px] rounded-[22px] border pr-[17px] max-[479px]:flex-wrap max-[479px]:justify-end max-[479px]:gap-y-0 max-[479px]:pb-[14px]',
                  t.hecha
                    ? 'border-[#2f8f63]/70 bg-[#13271f]'
                    : atrasada
                      ? 'border-[#f59a3c] bg-[#2b2115]'
                      : 'border-[#2a3a40] bg-[#19252a]',
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setComo(zona.id);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-[14px] self-stretch max-[479px]:basis-full rounded-[22px] py-[12px] pl-[17px] text-left"
                >
                  <MosaicoDelControl tipo={t.hecha ? 'bien' : 'limpio'} tamano={52} />
                  <span className="min-w-0 flex-1">
                    <b className="block text-[1.1875rem] leading-tight">{zona.nombre}</b>
                    <small className="mt-[3px] block text-[0.875rem] text-[#c3cfd2]">
                      {deLaZona(zona, t, datos.dia)}
                    </small>
                  </span>
                </button>
                {t.hizo !== null ? (
                  <span className="flex shrink-0 items-center gap-[9px]">
                    <CaraDe nombre={t.hizo.quien ?? '·'} personaId={t.hizo.personaId} tamano={34} />
                    <span className="text-[1rem] font-bold tabular-nums text-[#6fdca4]">
                      {t.hizo.hora}
                      {t.hizo.porSubir === true && (
                        <small className="block text-[0.75rem] text-[#ffc27a]">Por subir</small>
                      )}
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`${zona.nombre}, hecho`}
                    disabled={haciendo}
                    aria-busy={(haciendo && cual === zona.id) || undefined}
                    onClick={() => {
                      void hecha([zona.id], zona.nombre);
                    }}
                    className="flex min-h-[64px] shrink-0 items-center justify-center gap-[10px] rounded-redondo bg-[linear-gradient(180deg,#1a8552,#126a40)] px-[24px] max-[479px]:ml-[17px] max-[479px]:flex-1 text-[1.125rem] font-extrabold hover:brightness-110 disabled:opacity-60"
                  >
                    <IconoHecho size={20} /> Hecho
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-wrap justify-end gap-[12px] pt-[8px]">
          <button
            type="button"
            onClick={alIrMal}
            className="flex min-h-[60px] items-center gap-[9px] rounded-redondo border-2 border-[#e2685a]/70 px-[22px] text-[1.0625rem] font-bold text-[#ff9d90]"
          >
            <IconoAtencion size={20} /> Algo va mal
          </button>
          <button
            type="button"
            disabled={haciendo}
            aria-busy={(haciendo && cual === 'todas') || undefined}
            onClick={() => {
              if (quedan.length === 0) {
                alAcabar();
                return;
              }
              void (async () => {
                if (
                  await hecha(
                    quedan.map((t) => t.zonaId),
                    'todo limpio',
                  )
                )
                  alAcabar();
              })();
            }}
            className="flex min-h-[60px] items-center gap-[9px] rounded-redondo bg-[linear-gradient(180deg,#1a8552,#126a40)] px-[26px] text-[1.0625rem] font-extrabold hover:brightness-110 disabled:opacity-60"
          >
            <IconoHecho size={20} />
            {quedan.length === 0 ? 'Listo' : hechas === 0 ? 'Todo limpio' : 'Lo que queda, limpio'}
          </button>
        </div>
      </main>
      {abierta !== undefined && laAbierta !== undefined && (
        <ComoSeLimpia
          zona={laAbierta}
          hecha={abierta.hecha}
          haciendo={haciendo}
          alCerrar={() => {
            setComo(null);
          }}
          alHacerla={() => {
            void (async () => {
              if (await hecha([laAbierta.id], laAbierta.nombre)) setComo(null);
            })();
          }}
        />
      )}
    </>
  );
}
