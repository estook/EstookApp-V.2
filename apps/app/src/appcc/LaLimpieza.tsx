import { useState } from 'react';
import { ErrorEnCristiano } from '@estook/ui';
import { IconoAtencion, IconoHecho } from '@estook/iconos';
import type { AppccDeHoy, ZonaDeLimpieza } from './contrato.ts';
import { cadaCuantoSeLimpia, deLaZona, type TareaDeLimpieza } from './comoSeDice.ts';
import { QueHaPasado } from './AlgoVaMal.tsx';
import {
  BotonDelAppcc,
  FilaDelControl,
  Nota,
  PantallaDeUnTiron,
  QuienYCuando,
  TarjetaDeFilas,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from '../ganchos/usarHacerEnElAppcc.ts';

/** La limpieza (0236, lámina 7): las zonas de hoy, cada una con su «Hecho», o todas de una vez. */

export function LaLimpieza({
  datos,
  alCerrar,
}: {
  readonly datos: AppccDeHoy;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [cual, setCual] = useState<string | null>(null);
  const [como, setComo] = useState<string | null>(null);
  const [mal, setMal] = useState<string | null>(null);

  const tareas = datos.tareas.filter((t): t is TareaDeLimpieza => t.tipo === 'limpieza');
  const quedan = tareas.filter((t) => !t.hecha);
  const zonaDe = (t: TareaDeLimpieza) => datos.zonas.find((z) => z.id === t.zonaId);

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

  if (mal !== null) {
    return (
      <QueHaPasado
        problema={{
          id: mal,
          deQue: 'limpieza',
          nombre: 'Algo no está bien',
          hora: null,
          grados: null,
          limite: null,
          equipoId: null,
        }}
        antes={async (causa) =>
          (await hacer(
            'apuntar_en_el_appcc',
            { cosas: [{ que: 'problema', titulo: causa, problema_id: mal }] },
            `APPCC · ${causa}`,
          )) !== null
        }
        alAcabar={() => {
          setMal(null);
        }}
      />
    );
  }

  const abierta = tareas.find((t) => t.zonaId === como);
  const zonaAbierta = abierta === undefined ? undefined : zonaDe(abierta);
  if (abierta !== undefined && zonaAbierta !== undefined) {
    return (
      <ComoSeLimpia
        zona={zonaAbierta}
        hecha={abierta.hecha}
        haciendo={haciendo}
        alCerrar={() => {
          setComo(null);
        }}
        alHacerla={() => {
          void (async () => {
            if (await hecha([zonaAbierta.id], zonaAbierta.nombre)) setComo(null);
          })();
        }}
      />
    );
  }

  return (
    <PantallaDeUnTiron
      nombre="Limpieza del cierre"
      paso={[Math.min(tareas.length - quedan.length + 1, tareas.length), tareas.length]}
      titulo="Limpieza del cierre"
      guia={`${String(tareas.length - quedan.length)} de ${String(tareas.length)}. Al pulsar una zona se ve cómo se limpia.`}
      alCerrar={alCerrar}
      pie={
        quedan.length === 0 ? (
          <BotonDelAppcc alto tono="verde" icono={<IconoHecho size={26} />} onClick={alCerrar}>
            Listo
          </BotonDelAppcc>
        ) : (
          <>
            <BotonDelAppcc
              alto
              tono="verde"
              icono={<IconoHecho size={26} />}
              cargando={haciendo && cual === 'todas'}
              disabled={haciendo}
              onClick={() => {
                void (async () => {
                  const todas = quedan.map((t) => t.zonaId);
                  if (await hecha(todas, 'todo limpio')) alCerrar();
                })();
              }}
            >
              {quedan.length === tareas.length ? 'Todo limpio' : 'Lo que queda, limpio'}
            </BotonDelAppcc>
            <BotonDelAppcc
              tono="rojo"
              medio
              icono={<IconoAtencion size={20} />}
              onClick={() => {
                setMal(crypto.randomUUID());
              }}
            >
              Algo va mal
            </BotonDelAppcc>
          </>
        )
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <TarjetaDeFilas>
        {tareas.map((t) => {
          const zona = zonaDe(t);
          if (zona === undefined) return null;
          return (
            <div key={t.clave} className="flex items-center">
              <div className="min-w-0 flex-1">
                <FilaDelControl
                  tipo={t.hecha ? 'bien' : 'limpio'}
                  titulo={zona.nombre}
                  debajo={deLaZona(zona, t, datos.dia)}
                  alPulsar={() => {
                    setComo(zona.id);
                  }}
                />
              </div>
              <span className="shrink-0 pr-[13px]">
                {t.hizo !== null ? (
                  <QuienYCuando hizo={t.hizo} />
                ) : (
                  <BotonDelAppcc
                    tono="verde"
                    icono={<IconoHecho size={18} />}
                    aria-label={`${zona.nombre}, hecho`}
                    cargando={haciendo && cual === zona.id}
                    disabled={haciendo}
                    onClick={() => {
                      void hecha([zona.id], zona.nombre);
                    }}
                  >
                    Hecho
                  </BotonDelAppcc>
                )}
              </span>
            </div>
          );
        })}
      </TarjetaDeFilas>
    </PantallaDeUnTiron>
  );
}

function ComoSeLimpia({
  zona,
  hecha,
  haciendo,
  alCerrar,
  alHacerla,
}: {
  readonly zona: ZonaDeLimpieza;
  readonly hecha: boolean;
  readonly haciendo: boolean;
  readonly alCerrar: () => void;
  readonly alHacerla: () => void;
}) {
  return (
    <PantallaDeUnTiron
      nombre="Cómo se limpia"
      paso={[1, 1]}
      titulo={zona.nombre}
      guia={`${cadaCuantoSeLimpia(zona)}, al cerrar.`}
      alCerrar={alCerrar}
      alVolver={alCerrar}
      pie={
        hecha ? null : (
          <BotonDelAppcc
            alto
            tono="verde"
            icono={<IconoHecho size={26} />}
            cargando={haciendo}
            onClick={alHacerla}
          >
            Hecho
          </BotonDelAppcc>
        )
      }
    >
      {zona.conQue !== null && (
        <TarjetaDeFilas>
          <FilaDelControl
            tipo="jabon"
            titulo={zona.conQue}
            debajo="La medida y el tiempo que dice el envase"
          />
        </TarjetaDeFilas>
      )}
      {zona.pasos.length > 0 ? (
        <ol className="overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)] [&>*+*]:border-t [&>*+*]:border-borde">
          {zona.pasos.map((p, i) => (
            <li
              key={`${String(i)}${p}`}
              className="flex items-center gap-[13px] px-[13px] py-[13px]"
            >
              <span className="grid size-[34px] shrink-0 place-items-center rounded-redondo bg-[color-mix(in_srgb,var(--color-app-servicio)_16%,var(--color-superficie))] font-extrabold text-[color-mix(in_oklab,var(--color-app-servicio)_70%,var(--color-texto))]">
                {i + 1}
              </span>
              <b className="min-w-0 flex-1 text-[0.96875rem] font-semibold">{p}</b>
            </li>
          ))}
        </ol>
      ) : (
        <Nota>Los pasos se escriben al configurar el APPCC, en su zona.</Nota>
      )}
    </PantallaDeUnTiron>
  );
}
