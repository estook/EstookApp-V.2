import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Link, useNavigate } from 'react-router-dom';
import { BotonDePausa } from './BotonDePausa.tsx';
import { puedeEditar } from '@estook/permisos';
import { cuandoCae, type FechaOperativa } from '@estook/dominio';
import {
  Aviso,
  Boton,
  Cargando,
  ErrorEnCristiano,
  EstadoVacio,
  Etiqueta,
  Mosaico,
  Tarjeta,
  clases,
  laDiferenciaConElServidor,
  usarConElReloj,
} from '@estook/ui';
import {
  IconoCalendario,
  IconoEntrar,
  IconoEquipo,
  IconoFlechaDerecha,
  IconoReloj,
  IconoSalir,
} from '@estook/iconos';
import { DONDE_ESTA_EL_HORARIO } from '../horario/contrato.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { AL_DIA } from '../datos/alDia.ts';
import { quienEstaDentroAhora } from './fichajeVivo.ts';
import { CifrasDeLaApp } from '../panel/CifrasDeLaApp.tsx';
import { FichaDePersona } from './FichaDePersona.tsx';
import { usarFichar } from '../ganchos/usarFichar.ts';
import { usarAccion } from '../ganchos/usarAccion.ts';
import { BotonDeAccion } from '../acciones/BotonDeAccion.tsx';
import { usarPersonaAbierta } from '../ganchos/usarPersonaAbierta.ts';
import {
  comoSeLeeDonde,
  comoSeLeeLaHora,
  comoSeLeenMinutos,
  ultimaVez,
  type FichajePorRevisar,
  type FichajesDeHoy,
  type QuienEstaTrabajando,
} from './contrato.ts';
import { CaraDe } from '../caras/CaraDe.tsx';

/**
 * Equipo · Resumen (M6½; «Hoy» hasta la entrega V, 0045).
 *
 * «¿Quién está hoy, quién falta y qué hay que resolver?» Llevaba desde M3 con su
 * cartel de «llega en M13», y lo que hacía falta para contestarla no era el módulo
 * entero de Equipo: eran los fichajes.
 *
 * ── Tres bloques, en el orden en el que se mira ─────────────────────────────
 *
 *   1. **Lo tuyo**, si fichas: estás dentro o no, y el botón.
 *   2. **Quién está dentro**, desde cuándo y desde dónde fichó.
 *   3. **Quién no ha fichado**, con su hora de entrada si tiene horario.
 *
 * Y lo que hay que resolver sale **marcado en la fila**, no en una lista aparte:
 * un turno abierto de más de doce horas o un fichaje lejos del local se ven al
 * lado del nombre, que es donde alguien los va a buscar.
 */
export function EquipoHoy() {
  const { cliente, permisos, yo } = usarSesion();
  const navegar = useNavigate();
  const persona = usarPersonaAbierta();
  const fichar = usarFichar();
  const invitar = usarAccion('invitar');

  const consulta = useQuery({
    queryKey: ['fichajes_de_hoy'],
    enabled: yo?.local !== null && yo?.local !== undefined,
    queryFn: async (): Promise<FichajesDeHoy> => {
      const respuesta = await cliente.consultar<FichajesDeHoy>('fichajes_de_hoy');
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
    staleTime: 60_000,
    // Quién entra y quién sale lo hacen otros: al día solo (`datos/alDia.ts`).
    ...AL_DIA,
  });
  // **En vivo** (0171): los minutos de quien está dentro se mueven solos.
  const recibido = consulta.dataUpdatedAt;
  const diferencia = laDiferenciaConElServidor(consulta.data?.leidoEn, recibido);
  const vivo = usarConElReloj(
    (ahora) =>
      consulta.data === undefined
        ? undefined
        : {
            base: consulta.data,
            gente: consulta.data.gente.map((q) =>
              quienEstaDentroAhora(q, ahora + diferencia, recibido + diferencia),
            ),
          },
    (a, b) =>
      a === b ||
      (a !== undefined &&
        b !== undefined &&
        a.base === b.base &&
        a.gente.every(
          (q, i) =>
            q.minutos === b.gente.at(i)?.minutos && q.minutosDeHoy === b.gente.at(i)?.minutosDeHoy,
        )),
  );

  if (consulta.isPending) {
    return (
      <div className="py-e6">
        <Cargando que="quién está hoy" forma="lista-cara" lineas={4} />
      </div>
    );
  }

  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer los fichajes">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }

  const datos = { ...consulta.data, gente: vivo?.gente ?? consulta.data.gente };
  const dentro = datos.gente.filter((quien) => quien.dentro);
  const fuera = datos.gente.filter((quien) => !quien.dentro);
  const mio = fichar.mio;
  const puedeMarcarElLocal = puedeEditar(permisos, 'app.ajustes');

  return (
    <div className="flex flex-col gap-e5">
      {/* ── 1 · Lo tuyo ─────────────────────────────────────────────────── */}
      {mio !== undefined && mio.puedoFichar && (
        <section className="flex flex-wrap items-center justify-between gap-e3 rounded-mayor border border-borde bg-superficie px-e4 py-e3 [box-shadow:var(--sombra-tarjeta)] sm:px-e5">
          <div>
            <p className="text-cuerpo font-semibold">
              {mio.abierto === null
                ? 'No estás fichado'
                : mio.enPausaDesde !== null && mio.enPausaDesde !== undefined
                  ? `En tu pausa desde las ${comoSeLeeLaHora(mio.enPausaDesde)}`
                  : `Dentro desde las ${comoSeLeeLaHora(mio.abierto.entroEn)}`}
            </p>
            <p className="text-secundario text-texto-suave">
              Hoy llevas {comoSeLeenMinutos(mio.minutosDeHoy)} · esta semana{' '}
              {comoSeLeenMinutos(mio.minutosDeLaSemana)} ·{' '}
              <Link to="/mis-fichajes" className="underline underline-offset-2">
                Mis fichajes
              </Link>
            </p>
            {fichar.error !== null && (
              <p className="text-secundario text-mal">{fichar.error.quePasa}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-e2">
            <BotonDePausa fichar={fichar} />
            <Boton
              tono={mio.abierto === null ? 'principal' : 'secundario'}
              icono={mio.abierto === null ? <IconoEntrar size={18} /> : <IconoSalir size={18} />}
              cargando={fichar.fichando}
              textoCargando={
                fichar.paso === 'buscando_ubicacion' ? 'Buscando dónde estás' : 'Apuntando'
              }
              onClick={mio.abierto === null ? fichar.entrar : fichar.salir}
            >
              {mio.abierto === null ? 'Fichar la entrada' : 'Fichar la salida'}
            </Boton>
          </div>
        </section>
      )}

      {/*
        «Cómo va» · las horas, el coste y los retrasos de la gente que llevas, con su
        flecha, **justo debajo de fichar** (23-sep). Hasta hoy iba al final, debajo de
        quién está; Richi: «en Equipo, debajo de fichar, por importancia». El detalle,
        persona a persona, en Fichajes.
      */}
      <CifrasDeLaApp app="equipo" />

      {/*
        El horario vive en un solo sitio, Calendario › Turnos (repaso del 10-oct, 0082):
        desde aquí, a un toque.
      */}
      <Link
        to={DONDE_ESTA_EL_HORARIO}
        className="flex min-h-toque items-center gap-e3 rounded-mayor border border-borde bg-superficie px-e4 py-e3 text-cuerpo font-medium [box-shadow:var(--sombra-tarjeta)] hover:bg-fondo sm:px-e5"
      >
        <span aria-hidden className="text-[var(--color-app-calendario)]">
          <IconoCalendario size={20} />
        </span>
        <span className="min-w-0 flex-1">Horario de la semana</span>
        <span aria-hidden className="text-texto-suave">
          <IconoFlechaDerecha size={18} />
        </span>
      </Link>

      {/* Lo fichado con más de doce horas sin señal, por revisar (0070). */}
      {(datos.porRevisar ?? []).length > 0 && (
        <PorRevisar
          fichajes={datos.porRevisar ?? []}
          hoy={datos.jornada as FechaOperativa}
          alAbrir={(id) => {
            persona.abrir(id);
          }}
        />
      )}

      {mio !== undefined && !mio.elLocalSabeDondeEsta && puedeMarcarElLocal && (
        <Aviso
          tono="info"
          titulo="Marca dónde está el local"
          accion={
            <Boton
              tono="secundario"
              onClick={() => {
                void navegar('/ajustes/fichajes#donde-esta-el-local');
              }}
            >
              Ir a Ajustes
            </Boton>
          }
        >
          Así cada fichaje dice si se hizo en el local o lejos.
        </Aviso>
      )}

      {datos.gente.length === 0 ? (
        <Tarjeta>
          <EstadoVacio
            compacto
            dibujo="equipo"
            acento="var(--color-app-equipo)"
            titulo="Llevas el local solo"
            frase="Cuando des acceso a alguien, aquí verás si ha fichado y desde cuándo."
            {...(invitar === null
              ? { sinAccionPorque: 'Da los accesos quien lleva el local.' }
              : { accion: <BotonDeAccion accion={invitar} texto="Dar acceso a alguien" /> })}
          />
        </Tarjeta>
      ) : (
        <Mosaico columnas="lg:grid-cols-2">
          {/* ── 2 · Quién está dentro ─────────────────────────────────── */}
          <Tarjeta
            titulo={dentro.length === 1 ? '1 persona dentro' : `${dentro.length} personas dentro`}
            origen={`Son las ${datos.horaDelLocal} en el local`}
            icono={<IconoEquipo size={18} />}
            acento="var(--color-app-equipo)"
            pegado
          >
            {dentro.length === 0 ? (
              <p className="px-e4 pb-e4 text-secundario text-texto-suave @min-[22rem]:px-e5">
                Nadie ha fichado todavía.
              </p>
            ) : (
              <ul>
                {dentro.map((quien) => (
                  <Fila
                    key={quien.personaId}
                    quien={quien}
                    alAbrir={() => {
                      persona.abrir(quien.personaId);
                    }}
                  />
                ))}
              </ul>
            )}
          </Tarjeta>

          {/* ── 3 · Quién no ha fichado ────────────────────────────────── */}
          <Tarjeta
            titulo={fuera.length === 1 ? '1 sin fichar' : `${fuera.length} sin fichar`}
            origen="Con su hora de entrada, si tienen horario"
            icono={<IconoReloj size={18} />}
            acento="var(--color-texto-suave)"
            pegado
          >
            {fuera.length === 0 ? (
              <p className="px-e4 pb-e4 text-secundario text-texto-suave @min-[22rem]:px-e5">
                Han fichado todos.
              </p>
            ) : (
              <ul>
                {fuera.map((quien) => (
                  <Fila
                    key={quien.personaId}
                    quien={quien}
                    alAbrir={() => {
                      persona.abrir(quien.personaId);
                    }}
                  />
                ))}
              </ul>
            )}
          </Tarjeta>
        </Mosaico>
      )}

      <FichaDePersona personaId={persona.abierta} alCerrar={persona.cerrar} />
    </div>
  );
}

/** Una persona, con lo que hay que saber de ella hoy. Se pulsa y abre su ficha. */
function Fila({
  quien,
  alAbrir,
}: {
  readonly quien: QuienEstaTrabajando;
  readonly alAbrir: () => void;
}) {
  const nombre = `${quien.nombre} ${quien.apellidos ?? ''}`.trim();
  const lejos = quien.dentro && quien.enElLocal === false;

  return (
    <li className="border-b border-borde last:border-b-0">
      <button
        type="button"
        onClick={alAbrir}
        className="flex w-full min-h-toque items-center gap-e3 px-e4 py-e2 text-left hover:bg-fondo @min-[22rem]:px-e5"
      >
        <CaraDe nombre={nombre} personaId={quien.personaId} tamano={32} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-e2">
            <span className="truncate text-cuerpo font-medium">{nombre}</span>
            {quien.enLinea && <Etiqueta tono="bien">en línea</Etiqueta>}
            {quien.turnoSospechoso && <Etiqueta tono="atencion">revisar</Etiqueta>}
          </span>
          <span
            className={clases(
              'block text-secundario',
              lejos ? 'text-atencion' : 'text-texto-suave',
            )}
          >
            {quien.dentro
              ? `Desde las ${comoSeLeeLaHora(quien.desde ?? '')} · ${comoSeLeeDonde(quien.metros, quien.enElLocal, null)}`
              : quien.entraHoyALas !== null
                ? `Entra a las ${quien.entraHoyALas}`
                : // «En línea» ya lo dice la etiqueta de al lado: no se repite (26-sep).
                  quien.enLinea
                  ? quien.rolNombre
                  : `${quien.rolNombre} · ${ultimaVez(quien.ultimoAccesoEn)}`}
          </span>
        </span>
        {quien.dentro && (
          <span className="shrink-0 text-cuerpo font-medium tabular-nums">
            {comoSeLeenMinutos(quien.minutos ?? 0)}
          </span>
        )}
      </button>
    </li>
  );
}

/**
 * **Hechos sin conexión, por revisar** (0070, mejora 15): con más de doce horas sin
 * señal, la hora la contó Estook con lo que dijo el móvil. Quien lleva el equipo lo
 * mira: si está bien, «Está bien»; si no, lo corrige en la ficha de esa persona.
 */
function PorRevisar({
  fichajes,
  hoy,
  alAbrir,
}: {
  readonly fichajes: readonly FichajePorRevisar[];
  readonly hoy: FechaOperativa;
  readonly alAbrir: (personaId: string) => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function estaBien(fichajeId: string) {
    setError(null);
    const respuesta = await cliente.ejecutar('dar_por_bueno_el_fichaje', { fichaje_id: fichajeId });
    if (!respuesta.ok) setError(respuesta.error);
    await cache.invalidateQueries({ queryKey: ['fichajes_de_hoy'] });
  }

  return (
    <Tarjeta
      titulo={
        fichajes.length === 1
          ? '1 fichaje sin conexión, por revisar'
          : `${String(fichajes.length)} fichajes sin conexión, por revisar`
      }
      origen="Más de doce horas sin señal: la hora la contó Estook"
      icono={<IconoReloj size={18} />}
      acento="var(--color-atencion)"
      pegado
    >
      {error !== null && (
        <div className="px-e4 pb-e2 @min-[22rem]:px-e5">
          <ErrorEnCristiano error={error} />
        </div>
      )}
      <ul>
        {fichajes.map((f) => (
          <li
            key={f.fichajeId}
            className="flex flex-wrap items-center justify-between gap-e2 border-b border-borde px-e4 py-e2 last:border-b-0 @min-[22rem]:px-e5"
          >
            <span className="min-w-0">
              <span className="block text-cuerpo font-medium">{f.nombre}</span>
              <span className="block text-secundario text-texto-suave">
                {/* «Ayer · 21:00–03:00», no «2026-09-30» (repaso con capturas, 1-oct). */}
                {primeraEnMayuscula(cuandoCae(f.fecha as FechaOperativa, hoy))} ·{' '}
                {comoSeLeeLaHora(f.entroEn)}–
                {f.salioEn === null ? 'sin salir' : comoSeLeeLaHora(f.salioEn)}
              </span>
            </span>
            <span className="flex gap-e2">
              <Boton
                tono="texto"
                onClick={() => {
                  alAbrir(f.personaId);
                }}
              >
                Abrir su ficha
              </Boton>
              <Boton tono="secundario" onClick={() => void estaBien(f.fichajeId)}>
                Está bien
              </Boton>
            </span>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

function primeraEnMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
