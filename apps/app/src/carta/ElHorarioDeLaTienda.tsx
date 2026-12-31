import { useState } from 'react';
import {
  DIAS_DEL_HORARIO,
  TURNOS_POR_DIA,
  elHorarioEsValido,
  type HorarioDeLaSemana,
  type Turno,
} from '@estook/dominio';
import { IconoAnadir, IconoCerrar } from '@estook/iconos';
import { Boton, Botones, Hoja, Interruptor } from '@estook/ui';
import type { MiTiendaOnline } from './laTiendaOnline.ts';
import type { Hacer } from '../ganchos/usarLosCambiosDeLaTienda.ts';

/**
 * **A qué horas se puede pedir online** (0265): el horario de Google, o el que ponga el local, con uno o dos
 * turnos al día. Sin ninguno de los dos, mientras la caja esté abierta. Fuera de él no se pide, aunque la caja
 * siga abierta.
 */
const SIN_HORARIO: HorarioDeLaSemana = [[], [], [], [], [], [], []];
const TURNO_NUEVO: readonly Turno[] = [
  { abre: '13:00', cierra: '16:00' },
  { abre: '20:00', cierra: '23:30' },
];

export function ElHorarioDeLaTienda({
  tienda,
  hacer,
  alCerrar,
}: {
  readonly tienda: MiTiendaOnline;
  readonly hacer: Hacer;
  readonly alCerrar: () => void;
}) {
  const { ajustes, hayHorarioDeGoogle } = tienda;
  const [deGoogle, setDeGoogle] = useState(ajustes.horarioDeGoogle);
  // Al apagar el de Google, el suyo sale ya puesto con él.
  const [semana, setSemana] = useState<HorarioDeLaSemana>(
    ajustes.horario ?? tienda.horario ?? SIN_HORARIO,
  );
  const [ocupado, setOcupado] = useState(false);
  const puede = tienda.puedeEditar && !ocupado;
  const vacio = semana.every((d) => d.length === 0);
  const sirve = deGoogle || (!vacio && elHorarioEsValido(semana));
  const cambiarElDia = (dia: number, turnos: readonly Turno[]) => {
    setSemana(semana.map((d, i) => (i === dia ? turnos : d)));
  };
  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo="Cuándo se puede pedir"
      pie={
        tienda.puedeEditar && (
          <Botones>
            <Boton tono="texto" disabled={ocupado} onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton
              tono="principal"
              disabled={!sirve || ocupado}
              onClick={() => {
                setOcupado(true);
                void hacer('guardar_la_tienda_online', {
                  horario: {
                    de_google: deGoogle,
                    propio: deGoogle ? null : semana.map((d) => d.map((t) => ({ ...t }))),
                  },
                }).then((hecho) => {
                  setOcupado(false);
                  if (hecho) alCerrar();
                });
              }}
            >
              Guardar
            </Boton>
          </Botones>
        )
      }
    >
      <div className="flex flex-col gap-e3 pt-e2">
        <Interruptor
          etiqueta={hayHorarioDeGoogle ? 'El horario de Google' : 'Mientras tu caja esté abierta'}
          ayuda={
            deGoogle
              ? 'Y siempre con tu caja abierta: sin ella no se puede pedir'
              : 'Apagado: vale el horario de abajo'
          }
          puesto={deGoogle}
          disabled={!puede}
          alCambiar={setDeGoogle}
        />
        {!deGoogle && (
          <ul
            aria-label="El horario de cada día"
            className="divide-y divide-borde rounded-grande border border-borde"
          >
            {DIAS_DEL_HORARIO.map((nombre, dia) => {
              const turnos = semana[dia] ?? [];
              return (
                <li
                  key={nombre}
                  className="flex min-h-[56px] flex-wrap items-center gap-e2 px-e3 py-e2"
                >
                  <b className="w-[92px] text-[14px] font-semibold">{nombre}</b>
                  <div className="flex flex-1 flex-wrap items-center gap-e2">
                    {turnos.map((t, i) => (
                      <span key={i} className="inline-flex items-center gap-[6px]">
                        {(['abre', 'cierra'] as const).map((cual) => (
                          <input
                            key={cual}
                            type="time"
                            required
                            aria-label={`${nombre}, turno ${String(i + 1)}: ${cual}`}
                            value={t[cual]}
                            disabled={!puede}
                            onChange={(e) => {
                              if (e.target.value === '') return;
                              cambiarElDia(
                                dia,
                                turnos.map((x, j) =>
                                  j === i ? { ...x, [cual]: e.target.value } : x,
                                ),
                              );
                            }}
                            className="h-11 rounded-[10px] border border-borde-fuerte bg-superficie px-e2 text-[16px] font-semibold tabular-nums sm:text-[14px]"
                          />
                        ))}
                        <button
                          type="button"
                          aria-label={`Quitar el turno ${String(i + 1)} del ${nombre.toLowerCase()}`}
                          disabled={!puede}
                          onClick={() => {
                            cambiarElDia(
                              dia,
                              turnos.filter((_, j) => j !== i),
                            );
                          }}
                          className="grid size-10 place-items-center rounded-full text-texto-tenue"
                        >
                          <IconoCerrar size={16} aria-hidden />
                        </button>
                      </span>
                    ))}
                    {turnos.length < TURNOS_POR_DIA && (
                      <button
                        type="button"
                        aria-label={`${nombre}: ${turnos.length === 0 ? 'cerrado. Abrir' : 'otro turno'}`}
                        disabled={!puede}
                        onClick={() => {
                          const nuevo = TURNO_NUEVO[turnos.length];
                          if (nuevo !== undefined) cambiarElDia(dia, [...turnos, nuevo]);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-[5px] rounded-redondo border border-dashed border-borde-fuerte px-e3 text-[13px] font-semibold"
                      >
                        <IconoAnadir size={14} aria-hidden />
                        {turnos.length === 0 ? 'Abrir' : 'Otro turno'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!deGoogle && !sirve && (
          <p role="alert" className="text-secundario font-semibold text-atencion">
            {vacio
              ? 'Abre algún día para poder guardar.'
              : 'Cada turno abre y cierra a una hora distinta.'}
          </p>
        )}
      </div>
    </Hoja>
  );
}
