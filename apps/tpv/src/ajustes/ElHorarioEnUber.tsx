import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  DIAS_DEL_HORARIO,
  TURNOS_POR_DIA,
  elHorarioEsValido,
  type HorarioDeLaSemana,
  type Turno,
} from '@estook/dominio';
import {
  IconoAnadir,
  IconoAtencion,
  IconoCerrar,
  IconoFlechaAbajo,
  IconoHecho,
  IconoReloj,
} from '@estook/iconos';
import { Boton, ErrorEnCristiano, Interruptor } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { ElHorarioEnUber as ElHorario } from '../datos/tipos.ts';

/**
 * **El horario en Uber Eats** (M29 · 2, la 0192; maqueta `m29-2-el-horario-en-uber.html`): un
 * desplegable en la tarjeta de Uber de Ajustes › Integraciones. De serie, **el de Google**, que no se
 * toca (los días se ven opacos). Apagando «Usar el horario de Google», cada día es tuyo: uno o dos
 * turnos, o cerrado. Sale ya puesto con el de Google, para cambiar solo lo que haga falta.
 *
 * **Con «Guardar»** (0199, parte 2): nada se guarda mientras se toca. «Guardar» lo guarda en Estook y
 * lo sube a Uber, cambiando solo el horario. Si Uber falla, lo dice, deja «Reintentar» y escribe la
 * ruta para subirlo desde Estook, que sirve también con el TPV bloqueado. Sin la carta subida
 * todavía, va con la primera.
 */

const SIN_HORARIO: HorarioDeLaSemana = [[], [], [], [], [], [], []];
/** Lo que se está tocando, sin guardar. */
interface Borrador {
  readonly deGoogle: boolean;
  readonly semana: HorarioDeLaSemana;
}
/** Con el de Google, los días no cuentan: los pone Google. */
const comoTexto = (b: Borrador) => JSON.stringify([b.deGoogle, b.deGoogle ? null : b.semana]);
/** Lo que se pone al abrir un día o añadirle el segundo turno: lo de una comida y una cena. */
const TURNO_NUEVO: readonly Turno[] = [
  { abre: '13:00', cierra: '16:00' },
  { abre: '20:00', cierra: '23:30' },
];

export function ElHorarioEnUber({
  horario,
  alCambiar,
}: {
  readonly horario: ElHorario;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** Por qué no llegó a Uber la última vez que se guardó aquí. */
  const [porque, setPorque] = useState<string | null>(null);

  // Lo que llega de la API manda (otro aparato pudo cambiarlo), salvo lo que se está tocando aquí.
  const guardado: Borrador = {
    deGoogle: horario.deGoogle,
    semana: horario.vale ?? horario.propio ?? SIN_HORARIO,
  };
  const { deGoogle, semana } = borrador ?? guardado;
  const hayCambios = borrador !== null && comoTexto(borrador) !== comoTexto(guardado);
  const valido = deGoogle || elHorarioEsValido(semana);

  async function guardar(deGoogle: boolean, nueva: HorarioDeLaSemana | null) {
    setOcupado(true);
    setError(null);
    setPorque(null);
    const respuesta = await cliente.ejecutar<{ noHaSubido?: string | null }>(
      'guardar_el_horario_de_uber',
      {
        de_google: deGoogle,
        horario: nueva === null ? null : nueva.map((d) => d.map((t) => ({ ...t }))),
      },
    );
    // También si ha fallado: pudo guardarse y no llegar la respuesta. Lo que manda es lo que hay.
    await alCambiar();
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setPorque(respuesta.datos.noHaSubido ?? null);
    setBorrador(null);
  }

  function cambiarElDia(dia: number, turnos: readonly Turno[]) {
    setBorrador({ deGoogle: false, semana: semana.map((d, i) => (i === dia ? turnos : d)) });
  }

  const editable = !deGoogle && !ocupado;
  const [primera, ...resto] = horario.vale === null ? [] : horario.enCorto;
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => {
          setAbierto(!abierto);
        }}
        className="flex items-center gap-e3 text-left"
      >
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[linear-gradient(140deg,#6fb7e8,#2f6fb0)] text-white">
          <IconoReloj size={18} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Horario en Uber</span>
          <span className="text-secundario text-texto-tenue">
            {deGoogle ? 'El de Google' : 'El tuyo'} ·{' '}
            {hayCambios
              ? 'sin guardar'
              : horario.enUber === 'al_dia'
                ? 'en Uber'
                : horario.enUber === 'sin_subir'
                  ? 'no ha llegado a Uber'
                  : 'sube con la carta'}
          </span>
        </span>
        <span className="hidden flex-col text-right letra-[13.5px] font-bold leading-tight text-texto-suave @min-[34em]:flex">
          {primera === undefined ? (
            <>
              <span className="text-texto">Sin poner</span>
              Uber no abre sin horario
            </>
          ) : (
            <>
              <span className="text-texto">{primera}</span>
              {resto.join(' · ')}
            </>
          )}
        </span>
        <span
          aria-hidden
          className={`grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--relieve-fuerte)] transition-transform ${abierto ? 'rotate-180' : ''}`}
        >
          <IconoFlechaAbajo size={18} />
        </span>
      </button>

      {abierto && (
        <div className="flex flex-col gap-e3 pt-e3 @min-[34em]:pl-[50px]">
          {error !== null && <ErrorEnCristiano error={error} />}
          <div className="flex items-center gap-e3 rounded-[14px] bg-[var(--info-tinte)] px-e3 py-e3">
            <span
              aria-hidden
              className="grid size-[30px] shrink-0 place-items-center rounded-full bg-white letra-[16px] font-extrabold text-[#4285f4] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
            >
              G
            </span>
            <div className="min-w-0 flex-1">
              <Interruptor
                etiqueta="Usar el horario de Google"
                ayuda={
                  !horario.hayGoogle
                    ? 'Tu local no está en Google: ponlo en Estook › Ajustes › Datos y marca'
                    : deGoogle
                      ? 'El que tienes puesto en Google'
                      : 'Apagado: el horario de abajo es el tuyo'
                }
                puesto={deGoogle}
                disabled={ocupado || (!horario.hayGoogle && !deGoogle)}
                alCambiar={(puesto) => {
                  // Al apagarlo, el tuyo sale ya puesto con el de Google.
                  setBorrador({
                    deGoogle: puesto,
                    semana: puesto ? (horario.google ?? semana) : semana,
                  });
                }}
              />
            </div>
          </div>

          <ul
            aria-label="El horario de cada día"
            className={`flex flex-col divide-y divide-borde overflow-hidden rounded-[14px] border border-borde transition-opacity ${deGoogle ? 'pointer-events-none opacity-50' : ''}`}
          >
            {DIAS_DEL_HORARIO.map((nombre, dia) => {
              const turnos = semana[dia] ?? [];
              return (
                <li
                  key={nombre}
                  className="grid min-h-[56px] grid-cols-[1fr_auto] items-center gap-x-e3 gap-y-e2 px-e3 py-[9px] @min-[34em]:grid-cols-[96px_1fr_auto]"
                >
                  <b className="letra-[14.5px]">{nombre}</b>
                  <div className="col-span-full row-start-2 flex flex-wrap items-center gap-e2 @min-[34em]:col-span-1 @min-[34em]:row-start-auto">
                    {turnos.length === 0 && !editable && (
                      <span className="letra-[14px] font-bold text-texto-tenue">
                        Cerrado todo el día
                      </span>
                    )}
                    {turnos.map((turno, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-[6px] font-bold text-texto-tenue"
                      >
                        <CampoDeHora
                          etiqueta={`${nombre}, turno ${String(i + 1)}: abre`}
                          valor={turno.abre}
                          editable={editable}
                          alEscribir={(abre) => {
                            cambiarElDia(
                              dia,
                              turnos.map((t, j) => (j === i ? { ...t, abre } : t)),
                            );
                          }}
                        />
                        –
                        <CampoDeHora
                          etiqueta={`${nombre}, turno ${String(i + 1)}: cierra`}
                          valor={turno.cierra}
                          editable={editable}
                          alEscribir={(cierra) => {
                            cambiarElDia(
                              dia,
                              turnos.map((t, j) => (j === i ? { ...t, cierra } : t)),
                            );
                          }}
                        />
                        {editable && i > 0 && (
                          <button
                            type="button"
                            aria-label={`Quitar el turno ${String(i + 1)} del ${nombre.toLowerCase()}`}
                            onClick={() => {
                              cambiarElDia(
                                dia,
                                turnos.filter((_, j) => j !== i),
                              );
                            }}
                            className="grid size-[30px] place-items-center rounded-full text-texto-tenue"
                          >
                            <IconoCerrar size={14} aria-hidden />
                          </button>
                        )}
                      </span>
                    ))}
                    {editable && turnos.length < TURNOS_POR_DIA && (
                      <button
                        type="button"
                        onClick={() => {
                          const nuevo = TURNO_NUEVO[turnos.length] ?? TURNO_NUEVO[0];
                          if (nuevo !== undefined) cambiarElDia(dia, [...turnos, nuevo]);
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-full border-[1.5px] border-dashed border-borde px-e3 letra-[13px] font-bold text-[var(--naranja-letra)]"
                      >
                        <IconoAnadir size={14} aria-hidden />
                        {turnos.length === 0 ? 'Abrir' : 'Turno'}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!editable}
                    aria-label={
                      turnos.length === 0
                        ? `${nombre}: cerrado. Abrir`
                        : `${nombre}: abierto. Cerrar todo el día`
                    }
                    onClick={() => {
                      const primerTurno = TURNO_NUEVO[0];
                      cambiarElDia(
                        dia,
                        turnos.length === 0 && primerTurno !== undefined ? [primerTurno] : [],
                      );
                    }}
                    className={`inline-flex h-8 items-center rounded-full px-e3 letra-[12.5px] font-extrabold disabled:cursor-default ${
                      turnos.length === 0
                        ? 'bg-[var(--relieve-fuerte)] text-texto-suave'
                        : 'bg-[var(--bien-tinte)] text-bien'
                    }`}
                  >
                    {turnos.length === 0 ? 'Cerrado' : 'Abierto'}
                  </button>
                </li>
              );
            })}
          </ul>

          {hayCambios ? (
            <div className="flex flex-col gap-e2">
              {!valido && (
                <p role="alert" className="letra-[13.5px] font-semibold text-mal">
                  Cada turno abre y cierra a una hora distinta.
                </p>
              )}
              <Boton
                tono="principal"
                ancho
                cargando={ocupado}
                textoCargando={
                  horario.enUber === 'sin_carta' ? 'Guardando…' : 'Guardando y subiendo a Uber…'
                }
                disabled={!valido}
                onClick={() => void guardar(deGoogle, deGoogle ? null : semana)}
              >
                Guardar
              </Boton>
            </div>
          ) : (
            <ComoEstaEnUber
              horario={horario}
              porque={porque}
              ocupado={ocupado}
              alReintentar={() => void guardar(horario.deGoogle, null)}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** La ruta para subirlo desde Estook: se lee y se sigue aunque el TPV esté bloqueado. */
const LA_RUTA = 'Carta › Carta online › Uber Eats › Subir a Uber Eats';

/** Guardado: si Uber ya lo tiene, si irá con la primera carta o si no ha llegado, con qué hacer. */
function ComoEstaEnUber({
  horario,
  porque,
  ocupado,
  alReintentar,
}: {
  readonly horario: ElHorario;
  readonly porque: string | null;
  readonly ocupado: boolean;
  readonly alReintentar: () => void;
}) {
  if (horario.enUber === 'al_dia') {
    return (
      <p role="status" className="flex items-center gap-e2 letra-[14px] font-bold text-bien">
        <IconoHecho size={18} aria-hidden className="shrink-0" />
        Guardado y en Uber
      </p>
    );
  }
  if (horario.enUber === 'sin_subir') {
    return (
      <div
        role="status"
        className="flex flex-col gap-e3 rounded-[14px] bg-atencion-suave p-e3 @min-[34em]:flex-row @min-[34em]:items-center"
      >
        <IconoAtencion
          size={20}
          aria-hidden
          className="hidden shrink-0 text-atencion @min-[34em]:block"
        />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-atencion">Guardado, pero no ha llegado a Uber</p>
          <p className="letra-[13.5px] font-semibold text-texto-suave">
            {porque !== null && `${porque} `}También puedes subirlo en Estook: <b>{LA_RUTA}</b>.
          </p>
        </div>
        <Boton
          tono="secundario"
          cargando={ocupado}
          textoCargando="Subiendo…"
          onClick={alReintentar}
        >
          Reintentar
        </Boton>
      </div>
    );
  }
  if (horario.vale === null) {
    return (
      <p className="letra-[13.5px] font-semibold text-texto-suave">
        Pon el horario de cada día y guárdalo: Uber no abre sin horario.
      </p>
    );
  }
  // Sin la carta subida todavía (o una API de antes, que solo lo sube con la carta).
  return (
    <p className="letra-[13.5px] font-semibold text-texto-suave">
      Guardado. Subirá a Uber con la carta, en Estook: <b>{LA_RUTA}</b>.
    </p>
  );
}

function CampoDeHora({
  etiqueta,
  valor,
  editable,
  alEscribir,
}: {
  readonly etiqueta: string;
  readonly valor: string;
  readonly editable: boolean;
  readonly alEscribir: (hora: string) => void;
}) {
  const caja =
    'inline-grid h-10 min-w-[76px] place-items-center rounded-[10px] border border-borde bg-[var(--relieve-fuerte)] px-[10px] font-extrabold tabular-nums text-texto';
  if (!editable) return <span className={caja}>{valor}</span>;
  return (
    <input
      type="time"
      aria-label={etiqueta}
      value={valor}
      onChange={(evento) => {
        if (evento.target.value !== '') alEscribir(evento.target.value);
      }}
      className={caja}
    />
  );
}
