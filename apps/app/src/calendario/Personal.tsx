import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Aviso,
  Boton,
  Cargando,
  ErrorEnCristiano,
  Etiqueta,
  Tarjeta,
  clases,
  fondoDegradado,
} from '@estook/ui';
import { IconoHecho, IconoPalmera, IconoReloj } from '@estook/iconos';
import { delAl, diasDeVacaciones, diasEnLetra } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { Baldosa } from '../equipo/ficha/Baldosas.tsx';
import { comoSeLeenMinutos, type UnaPersona } from '../equipo/contrato.ts';
import { AntesYDespues } from '../piezas/deColor.tsx';
import { LISO_EN_COCINA, deSuColor } from '../piezas/suColor.ts';
import { PedirVacaciones } from './PedirVacaciones.tsx';
import { cuantosDias, deTalATal, enCorto } from './comoSeDicen.ts';
import { LoQueDice, Placa } from './piezasDeVacaciones.tsx';
import { TusNotas } from './TusNotas.tsx';
import type { EstadoDeLaSolicitud, MisVacaciones, UnaSolicitud } from './contrato.ts';

/**
 * Calendario › Personal (la Ampliación 4 · 2, 0153; maqueta, «Lo tuyo, en una pantalla que da gusto
 * abrir»). Lo de cada uno: **sus vacaciones** (lo que le queda, con la barra del año), **sus horas**,
 * **«Pedir vacaciones»**, sus notas y lo del equipo que le toca (4 · 3), y sus peticiones con cómo van. **Si le proponen otras fechas, una tarjeta
 * azul arriba del todo** con Aceptar, Otras fechas y Rechazar (Richi, pregunta 8).
 */

const COMO_VA: Readonly<
  Record<
    EstadoDeLaSolicitud,
    { readonly texto: string; readonly tono: 'bien' | 'atencion' | 'mal' | 'info' | 'neutro' }
  >
> = {
  pedida: { texto: 'Esperando respuesta', tono: 'atencion' },
  aprobada: { texto: 'Aprobadas', tono: 'bien' },
  rechazada: { texto: 'Rechazadas', tono: 'mal' },
  contrapropuesta: { texto: 'Te proponen otras', tono: 'info' },
  retirada: { texto: 'Retiradas', tono: 'neutro' },
  anulada: { texto: 'Anuladas', tono: 'neutro' },
};

function saludo(): string {
  const hora = new Date(Date.now()).getHours();
  return hora < 14 ? 'Buenos días' : hora < 21 ? 'Buenas tardes' : 'Buenas noches';
}

export function Personal() {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const lo = usarLectura<MisVacaciones>('mis_vacaciones');
  const yoEnLaFicha = usarLectura<UnaPersona>(
    'una_persona',
    { persona_id: yo?.personaId ?? '' },
    yo !== null,
  );
  const [pidiendo, setPidiendo] = useState(false);
  const [pidiendoOtras, setPidiendoOtras] = useState<UnaSolicitud | null>(null);
  const [haciendo, setHaciendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [noticia, setNoticia] = useState<string | null>(null);

  async function refrescar(frase: string) {
    setNoticia(frase);
    await cache.invalidateQueries({ queryKey: ['mis_vacaciones'] });
    await cache.invalidateQueries({ queryKey: ['una_persona'] });
  }

  async function hacer(nombre: string, entrada: Record<string, unknown>, frase: string) {
    setHaciendo(
      `${nombre}${typeof entrada['solicitud_id'] === 'string' ? entrada['solicitud_id'] : ''}`,
    );
    setError(null);
    const respuesta = await cliente.ejecutar(nombre, entrada);
    setHaciendo(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar(frase);
  }

  if (lo.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer tus vacaciones">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }
  const datos = lo.data;
  if (datos === undefined) return <Cargando que="tus vacaciones" forma="lista" lineas={4} />;
  const propuestas = datos.solicitudes.filter(
    (s) => s.estado === 'contrapropuesta' || (s.cambio ?? null) !== null,
  );
  const saldo = datos.saldo;
  const total = saldo === null ? 0 : saldo.delAno + saldo.pendientes;
  const persona = yoEnLaFicha.data;
  const hoyEnLetra = new Date(`${datos.hoy}T12:00:00Z`).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-e4">
      <header>
        <p className="text-[1.25rem] font-extrabold tracking-[-0.02em]">
          {saludo()}, {yo?.nombre}
        </p>
        <p className="text-secundario text-texto-suave first-letter:uppercase">{hoyEnLetra}</p>
      </header>

      {error !== null && <ErrorEnCristiano error={error} />}
      {noticia !== null && (
        <Aviso
          tono="bien"
          titulo={noticia}
          esNoticia
          alCerrar={() => {
            setNoticia(null);
          }}
        />
      )}

      {/* Lo que te proponen, arriba del todo y en azul (pregunta 8): no se pasa por alto. */}
      {propuestas.map((s) => (
        <LoQueTeProponen
          key={s.id}
          solicitud={s}
          ocupado={haciendo !== null}
          alContestar={(respuesta) => {
            void hacer(
              'contestar_la_propuesta',
              { solicitud_id: s.id, respuesta },
              respuesta === 'aceptar'
                ? s.cambio === 'anular'
                  ? 'Vacaciones anuladas: recuperas los días'
                  : 'Vacaciones aprobadas con las nuevas fechas'
                : s.estado === 'aprobada'
                  ? 'Sigues con las tuyas'
                  : 'Propuesta rechazada: esas vacaciones quedan retiradas',
            );
          }}
          alPedirOtras={() => {
            setPidiendoOtras(s);
          }}
        />
      ))}

      <section aria-label="Tus vacaciones y tus horas" className="grid grid-cols-2 gap-e2">
        <Baldosa
          degradado="vacaciones"
          icono={(t) => <IconoPalmera size={t} />}
          etiqueta="Vacaciones"
          valor={saldo === null ? 'Sin poner' : `${diasEnLetra(saldo.disponibles)} días`}
          detalle={
            saldo === null
              ? 'Falta tu ficha'
              : `te quedan de ${diasEnLetra(total)}${datos.pedidas > 0 ? ` · ${diasEnLetra(datos.pedidas)} pedidos` : ''}`
          }
        />
        <Baldosa
          degradado="horas"
          icono={(t) => <IconoReloj size={t} />}
          etiqueta="Últimos 30 días"
          valor={persona === undefined ? '—' : comoSeLeenMinutos(persona.minutosDelMes)}
          detalle={
            persona === undefined
              ? 'trabajadas'
              : `trabajadas · ${comoSeLeenMinutos(persona.minutosDeLaSemana)} esta semana`
          }
        />
      </section>

      {saldo !== null && total > 0 && (
        <div aria-hidden className="flex h-[10px] gap-[2px] overflow-hidden rounded-[6px] bg-borde">
          {[
            { dias: saldo.disfrutadas, color: 'var(--color-texto-suave)' },
            { dias: saldo.aprobadas, color: 'var(--color-bien)' },
            { dias: datos.pedidas, color: 'var(--color-atencion)' },
            { dias: Math.max(datos.sePuedenPedir ?? 0, 0), color: 'var(--base-vacaciones)' },
          ]
            .filter((p) => p.dias > 0)
            .map((p, i) => (
              <span key={i} style={{ flex: p.dias / total, background: p.color }} />
            ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-e3">
        <button
          type="button"
          disabled={datos.sePuedenPedir === null || datos.sePuedenPedir <= 0}
          onClick={() => {
            setPidiendo(true);
          }}
          className="inline-flex min-h-toque items-center gap-e2 rounded-[12px] px-e4 font-extrabold text-white disabled:opacity-50"
          style={{
            ...fondoDegradado('vacaciones'),
            boxShadow: '0 10px 20px -12px rgba(37, 99, 235, 0.7)',
          }}
        >
          <IconoPalmera size={18} aria-hidden />
          Pedir vacaciones
        </button>
        <span className="text-secundario text-texto-suave">
          {datos.sePuedenPedir === null
            ? 'Tu ficha no dice tus días al año: la rellena quien lleva el local.'
            : `Puedes pedir ${diasEnLetra(Math.max(datos.sePuedenPedir, 0))} ${datos.vacacionesEn === 'naturales' ? 'días naturales' : 'días laborables'}.`}
        </span>
      </div>

      <TusNotas />

      <Tarjeta titulo="Tus vacaciones" degradado="vacaciones" icono={<IconoPalmera size={18} />}>
        {datos.solicitudes.length === 0 ? (
          <p className="text-secundario text-texto-suave">Todavía no has pedido ninguna.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {datos.solicitudes.map((s) => (
              <FilaDeSolicitud
                key={s.id}
                solicitud={s}
                haciendo={haciendo === `retirar_vacaciones${s.id}`}
                alRetirar={() => {
                  void hacer('retirar_vacaciones', { solicitud_id: s.id }, 'Petición retirada');
                }}
              />
            ))}
          </ul>
        )}
      </Tarjeta>

      {pidiendoOtras !== null && (
        <PedirVacaciones
          hoy={datos.hoy}
          cuenta={{ vacacionesEn: datos.vacacionesEn, libra: datos.libra }}
          libraFija={pidiendoOtras.libra}
          // Los días de esta misma petición ya están apartados: vuelven a contar.
          sePuedenPedir={
            datos.sePuedenPedir === null ? null : datos.sePuedenPedir + pidiendoOtras.dias
          }
          titulo="Otras fechas"
          boton="Proponerlas"
          desdeDeEntrada={pidiendoOtras.desde}
          hastaDeEntrada={pidiendoOtras.hasta}
          alCerrar={() => {
            setPidiendoOtras(null);
          }}
          alEnviar={async ({ desde, hasta, texto }) => {
            const respuesta = await cliente.ejecutar('contestar_la_propuesta', {
              solicitud_id: pidiendoOtras.id,
              respuesta: 'otras',
              desde,
              hasta,
              ...(texto === null ? {} : { nota: texto }),
            });
            if (!respuesta.ok) return respuesta.error;
            setPidiendoOtras(null);
            await refrescar(
              `Has propuesto ${delAl(desde, hasta)}: te avisamos cuando te contesten`,
            );
            return null;
          }}
        />
      )}

      {pidiendo && (
        <PedirVacaciones
          hoy={datos.hoy}
          cuenta={{ vacacionesEn: datos.vacacionesEn, libra: datos.libra }}
          sePuedenPedir={datos.sePuedenPedir}
          titulo="Pedir vacaciones"
          boton="Pedirlas"
          alCerrar={() => {
            setPidiendo(false);
          }}
          alEnviar={async ({ desde, hasta, texto, libra }) => {
            const respuesta = await cliente.ejecutar('pedir_vacaciones', {
              desde,
              hasta,
              ...(texto === null ? {} : { nota: texto }),
              ...(libra === null ? {} : { libra: [...libra] }),
            });
            if (!respuesta.ok) return respuesta.error;
            setPidiendo(false);
            await refrescar(
              `Vacaciones pedidas ${delAl(desde, hasta)}: te avisamos cuando te contesten`,
            );
            return null;
          }}
        />
      )}
    </div>
  );
}

/**
 * Otras fechas para lo que pediste, o un cambio sobre unas ya aprobadas (0204): las tuyas y las que
 * propone, una al lado de otra. En unas aprobadas, las tuyas siguen hasta que contestes.
 */
function LoQueTeProponen({
  solicitud: s,
  ocupado,
  alContestar,
  alPedirOtras,
}: {
  readonly solicitud: UnaSolicitud;
  readonly ocupado: boolean;
  readonly alContestar: (respuesta: 'aceptar' | 'rechazar') => void;
  readonly alPedirOtras: () => void;
}) {
  const quien = s.decididaPor ?? 'Quien lleva el local';
  const aprobadas = s.estado === 'aprobada';
  const anular = s.cambio === 'anular';
  const desde = s.propuestaDesde ?? s.desde;
  const hasta = s.propuestaHasta ?? s.hasta;
  return (
    <section
      aria-label={anular ? 'Te proponen anular tus vacaciones' : 'Te proponen otras fechas'}
      className="overflow-hidden rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
    >
      <Placa
        nombre={quien}
        titulo={
          anular ? `${quien} te propone anular tus vacaciones` : `${quien} te propone otras fechas`
        }
        debajo={
          aprobadas
            ? 'Las tuyas siguen hasta que contestes'
            : `Pediste ${enCorto(s.desde, s.hasta)}`
        }
      />
      <div className="flex flex-col gap-e3 p-e4">
        {anular ? (
          <p>
            <b className="block first-letter:uppercase">{deTalATal(s.desde, s.hasta)}</b>
            <span className="text-secundario text-texto-suave">
              {cuantosDias(s.dias)}. Si aceptas, los recuperas para pedirlos otra vez.
            </span>
          </p>
        ) : (
          <AntesYDespues
            antes={{
              que: 'Las tuyas',
              valor: enCorto(s.desde, s.hasta),
              debajo: cuantosDias(s.dias),
            }}
            despues={{
              que: 'Las que propone',
              valor: enCorto(desde, hasta),
              debajo: cuantosDias(diasDeVacaciones(desde, hasta, s.libra)),
            }}
          />
        )}
        {s.motivo !== null && <LoQueDice>{s.motivo}</LoQueDice>}
        <div className="flex flex-wrap items-center gap-e2">
          <button
            type="button"
            disabled={ocupado}
            className={clases(
              'inline-flex min-h-toque items-center gap-[7px] rounded-medio px-e4 font-semibold text-white disabled:opacity-50',
              LISO_EN_COCINA,
            )}
            style={deSuColor('contrato')}
            onClick={() => {
              alContestar('aceptar');
            }}
          >
            <IconoHecho size={18} aria-hidden />
            Aceptar
          </button>
          {aprobadas ? (
            <Boton
              disabled={ocupado}
              onClick={() => {
                alContestar('rechazar');
              }}
            >
              Seguir con las mías
            </Boton>
          ) : (
            <>
              <Boton disabled={ocupado} onClick={alPedirOtras}>
                Otras fechas
              </Boton>
              <Boton
                tono="texto"
                disabled={ocupado}
                onClick={() => {
                  alContestar('rechazar');
                }}
              >
                Rechazar
              </Boton>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function FilaDeSolicitud({
  solicitud: s,
  haciendo,
  alRetirar,
}: {
  readonly solicitud: UnaSolicitud;
  readonly haciendo: boolean;
  readonly alRetirar: () => void;
}) {
  const como = COMO_VA[s.estado];
  return (
    <li className="flex flex-wrap items-center gap-x-e3 gap-y-e1 py-[11px]">
      <span className="min-w-0 flex-1">
        <b className="block font-semibold leading-snug first-letter:uppercase">
          {deTalATal(s.desde, s.hasta)}
        </b>
        <small className="block text-secundario leading-snug text-texto-suave">
          {cuantosDias(s.dias)}
          {s.decididaPor !== null && s.estado !== 'pedida' ? ` · ${s.decididaPor}` : ''}
          {s.motivo !== null && s.estado === 'rechazada' ? ` · «${s.motivo}»` : ''}
        </small>
      </span>
      <Etiqueta tono={como.tono}>{como.texto}</Etiqueta>
      {s.estado === 'pedida' && (
        <Boton tono="texto" cargando={haciendo} textoCargando="Retirando" onClick={alRetirar}>
          Retirar
        </Boton>
      )}
    </li>
  );
}
