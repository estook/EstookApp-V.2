import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  Cargando,
  EstadoVacio,
  ErrorEnCristiano,
  Etiqueta,
  Hoja,
  Tarjeta,
  clases,
  type TonoDeEtiqueta,
} from '@estook/ui';
import {
  IconoAtencion,
  IconoCalendario,
  IconoEditar,
  IconoFlechaAbajo,
  IconoHecho,
  IconoHistorial,
  IconoPalmera,
  IconoPersona,
  IconoTarda,
} from '@estook/iconos';
import { delAl, diasDeLaSemanaEnLetra, diasEnLetra } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { CaraDe } from '../caras/CaraDe.tsx';
import { usarComando } from '../ganchos/usarComando.ts';
import { usarEsMovil } from '../ganchos/usarEsMovil.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { COMO_SE_LLAMA_LA_ZONA } from '../horario/contrato.ts';
import { JuntoAlTitulo } from '../piezas/deColor.tsx';
import { LISO_EN_COCINA, deSuColor } from '../piezas/suColor.ts';
import { FilaDePastillas, PastillaQueSeToca } from '../piezas/pastillas.tsx';
import { CambiarLasVacaciones } from './CambiarLasVacaciones.tsx';
import { PedirVacaciones } from './PedirVacaciones.tsx';
import { cuantosDias, deTalATal, enCorto } from './comoSeDicen.ts';
import type { LasVacacionesDelEquipo, UnaDelEquipo, UnaPeticionDelEquipo } from './contrato.ts';
import { ElCruce, LoQueDice, Placa } from './piezasDeVacaciones.tsx';

/**
 * Calendario › Propuestas (0153; en tres montones desde la 0204). Para quien gestiona las vacaciones
 * de su gente.
 *
 *   · **Abiertas**: lo que falta por contestar, con lo que importa para decidir —con cuánta gente se
 *     queda su zona el peor día, con quién coincide y si empiezan con menos de dos meses— y tres
 *     botones: Aprobar, Otras fechas y Rechazar (con motivo).
 *   · **En negociación**: falta la respuesta de la persona. Se ve cada fecha que se ha cruzado.
 *   · **Cerradas**: las aprobadas, con «Cambiar», y las anteriores.
 */
type Monton = 'abiertas' | 'negociacion' | 'cerradas';

export function Propuestas() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const esMovil = usarEsMovil();
  const lo = usarLectura<LasVacacionesDelEquipo>('las_vacaciones_del_equipo');
  const [monton, setMonton] = useState<Monton>('abiertas');
  const [proponiendo, setProponiendo] = useState<UnaPeticionDelEquipo | null>(null);
  const [rechazando, setRechazando] = useState<UnaPeticionDelEquipo | null>(null);
  const [cambiando, setCambiando] = useState<UnaDelEquipo | null>(null);
  const [poniendo, setPoniendo] = useState(false);
  const [haciendo, setHaciendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [noticia, setNoticia] = useState<string | null>(null);

  async function refrescar(frase: string | null) {
    setNoticia(frase);
    await cache.invalidateQueries({ queryKey: ['las_vacaciones_del_equipo'] });
    await cache.invalidateQueries({ queryKey: ['el_horario_en_borrador'] });
    await cache.invalidateQueries({ queryKey: ['el_horario'] });
  }

  async function responder(
    p: UnaPeticionDelEquipo,
    entrada: Record<string, unknown>,
    frase: string,
  ): Promise<ErrorDeLaApi | null> {
    setHaciendo(p.id);
    setError(null);
    const respuesta = await cliente.ejecutar('responder_vacaciones', {
      solicitud_id: p.id,
      ...entrada,
    });
    setHaciendo(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return respuesta.error;
    }
    await refrescar(frase);
    return null;
  }

  if (lo.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer las vacaciones del equipo">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }
  const datos = lo.data;
  if (datos === undefined)
    return <Cargando que="las vacaciones del equipo" forma="lista-cara" lineas={4} />;

  const enNegociacion = datos.enNegociacion ?? [];
  const montones = [
    { id: 'abiertas', nombre: 'Abiertas', cuantas: datos.pendientes.length },
    {
      id: 'negociacion',
      nombre: esMovil ? 'Negociando' : 'En negociación',
      cuantas: enNegociacion.length,
    },
    { id: 'cerradas', nombre: 'Cerradas', cuantas: 0 },
  ] as const;

  return (
    <div className="flex w-full flex-col gap-e4">
      {datos.equipo.length > 0 && (
        <JuntoAlTitulo>
          <Boton
            icono={<IconoPalmera size={18} />}
            aria-label="Poner vacaciones a alguien"
            onClick={() => {
              setPoniendo(true);
            }}
          >
            {esMovil ? 'Poner' : 'Poner vacaciones a alguien'}
          </Boton>
        </JuntoAlTitulo>
      )}

      <FilaDePastillas etiqueta="Qué propuestas">
        {montones.map((m) => (
          <PastillaQueSeToca
            key={m.id}
            puesta={monton === m.id}
            alPulsar={() => {
              setMonton(m.id);
            }}
          >
            {m.nombre}
            {m.cuantas > 0 && <b className="tabular-nums">{m.cuantas}</b>}
          </PastillaQueSeToca>
        ))}
      </FilaDePastillas>

      {error !== null && <ErrorEnCristiano error={error} />}
      {noticia !== null && (
        <Aviso
          tono="bien"
          titulo={noticia}
          esNoticia
          alCerrar={() => {
            setNoticia(null);
          }}
        >
          A la persona le llega su aviso.
        </Aviso>
      )}

      {monton === 'abiertas' &&
        (datos.pendientes.length === 0 ? (
          <Nada
            titulo="Nada que contestar"
            frase="Cuando alguien de tu equipo pida vacaciones, sale aquí y te llega un aviso."
          />
        ) : (
          <DeDosEnDos>
            {datos.pendientes.map((p) => (
              <UnaPeticion
                key={p.id}
                peticion={p}
                haciendo={haciendo}
                alAprobar={() => {
                  void responder(
                    p,
                    { respuesta: 'aprobar' },
                    `Vacaciones de ${p.nombre} aprobadas: ya salen en Turnos`,
                  );
                }}
                alProponer={() => {
                  setProponiendo(p);
                }}
                alRechazar={() => {
                  setRechazando(p);
                }}
              />
            ))}
          </DeDosEnDos>
        ))}

      {monton === 'negociacion' &&
        (enNegociacion.length === 0 ? (
          <Nada
            titulo="Nada en negociación"
            frase="Cuando propongas otras fechas, aquí ves qué se ha dicho y a quién le toca contestar."
          />
        ) : (
          <DeDosEnDos>
            {enNegociacion.map((v) => (
              <EnNegociacion
                key={v.id}
                vacaciones={v}
                alRetirar={() => {
                  void refrescar(null);
                }}
              />
            ))}
          </DeDosEnDos>
        ))}

      {monton === 'cerradas' && (
        <Cerradas
          datos={datos}
          {...(datos.anteriores === undefined ? {} : { alCambiar: setCambiando })}
        />
      )}

      {cambiando !== null && (
        <CambiarLasVacaciones
          vacaciones={cambiando}
          hoy={datos.hoy}
          alCerrar={() => {
            setCambiando(null);
          }}
          alHecho={() => {
            void refrescar(null);
          }}
        />
      )}

      {proponiendo !== null && (
        <PedirVacaciones
          hoy={datos.hoy}
          cuenta={{ vacacionesEn: 'naturales', libra: null }}
          libraFija={proponiendo.libra}
          sePuedenPedir={null}
          titulo={`Otras fechas para ${proponiendo.nombre}`}
          boton="Proponérselas"
          conMotivo
          conNota={false}
          desdeDeEntrada={proponiendo.desde}
          hastaDeEntrada={proponiendo.hasta}
          alCerrar={() => {
            setProponiendo(null);
          }}
          alEnviar={async ({ desde, hasta, texto }) => {
            const p = proponiendo;
            const fallo = await responder(
              p,
              { respuesta: 'proponer', desde, hasta, ...(texto === null ? {} : { motivo: texto }) },
              `Le has propuesto a ${p.nombre} ${delAl(desde, hasta)}`,
            );
            if (fallo === null) setProponiendo(null);
            return fallo;
          }}
        />
      )}

      {rechazando !== null && (
        <Rechazar
          peticion={rechazando}
          alCerrar={() => {
            setRechazando(null);
          }}
          alRechazar={async (motivo) => {
            const p = rechazando;
            const fallo = await responder(
              p,
              { respuesta: 'rechazar', motivo },
              `Vacaciones de ${p.nombre} rechazadas`,
            );
            if (fallo === null) setRechazando(null);
            return fallo;
          }}
        />
      )}

      {poniendo && (
        <PedirVacaciones
          hoy={datos.hoy}
          cuenta={{ vacacionesEn: 'naturales', libra: null }}
          sePuedenPedir={null}
          titulo="Poner vacaciones"
          boton="Ponérselas"
          conNota={false}
          personas={datos.equipo.map((e) => ({
            personaId: e.personaId,
            nombre: `${e.nombre} ${e.apellidos ?? ''}`.trim(),
            vacacionesEn: e.vacacionesEn,
            libra: e.libra,
          }))}
          alCerrar={() => {
            setPoniendo(false);
          }}
          alEnviar={async ({ desde, hasta, personaId, libra }) => {
            const respuesta = await cliente.ejecutar('pedir_vacaciones', {
              desde,
              hasta,
              ...(personaId === null ? {} : { persona_id: personaId }),
              ...(libra === null ? {} : { libra: [...libra] }),
            });
            if (!respuesta.ok) return respuesta.error;
            setPoniendo(false);
            await refrescar(`Vacaciones puestas ${delAl(desde, hasta)}`);
            return null;
          }}
        />
      )}
    </div>
  );
}

function Nada({ titulo, frase }: { readonly titulo: string; readonly frase: string }) {
  return (
    <EstadoVacio
      compacto
      dibujo="todo-en-orden"
      acento="var(--color-app-calendario)"
      titulo={titulo}
      frase={frase}
      sinAccionPorque="Las vacaciones las pide cada uno desde Personal."
    />
  );
}

function DeDosEnDos({ children }: { readonly children: ReactNode }) {
  return <div className="grid items-start gap-e4 lg:grid-cols-2">{children}</div>;
}

const TARJETA =
  'overflow-hidden rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]';

/** De cuánta gente se dibuja cada uno: con más, se lee el número. */
const MONIGOTES_COMO_MUCHO = 8;

function UnaPeticion({
  peticion: p,
  haciendo,
  alAprobar,
  alProponer,
  alRechazar,
}: {
  readonly peticion: UnaPeticionDelEquipo;
  readonly haciendo: string | null;
  readonly alAprobar: () => void;
  readonly alProponer: () => void;
  readonly alRechazar: () => void;
}) {
  const nombre = `${p.nombre} ${p.apellidos ?? ''}`.trim();
  const { quedan } = p;
  return (
    <article aria-label={`${p.nombre}, ${delAl(p.desde, p.hasta)}`} className={TARJETA}>
      <Placa
        nombre={nombre}
        personaId={p.personaId}
        titulo={deTalATal(p.desde, p.hasta)}
        debajo={`${nombre} · ${cuantosDias(p.dias)}${
          p.leQuedarian === null ? '' : ` · le quedarían ${diasEnLetra(p.leQuedarian)}`
        }`}
      />
      <div className="flex flex-col gap-e3 p-e4">
        {quedan !== null && (
          <p className="flex flex-wrap items-center gap-x-e3 gap-y-e1 text-secundario">
            {quedan.de <= MONIGOTES_COMO_MUCHO && (
              <span aria-hidden className="flex">
                {Array.from({ length: quedan.de }, (_, i) => (
                  <IconoPersona
                    key={i}
                    size={20}
                    className={i < quedan.quedan ? 'text-bien' : 'text-texto-tenue opacity-50'}
                  />
                ))}
              </span>
            )}
            <span>
              <b>
                {quedan.quedan} de {quedan.de}
              </b>{' '}
              en {COMO_SE_LLAMA_LA_ZONA[p.zona]} el peor día
            </span>
          </p>
        )}
        {(p.coincidencias.length > 0 || p.conPocoMargen) && (
          <div className="flex flex-wrap gap-e2">
            {p.conPocoMargen && (
              <Etiqueta tono="atencion" icono={<IconoTarda size={13} />}>
                Empiezan en menos de dos meses
              </Etiqueta>
            )}
            {p.coincidencias.map((c) => (
              <Etiqueta
                key={`${c.nombre}${c.desde}`}
                tono="atencion"
                icono={<IconoAtencion size={13} />}
              >
                Coincide con {c.nombre}, {enCorto(c.desde, c.hasta)}
                {c.estado === 'pedida' ? ' (sin aprobar)' : ''}
              </Etiqueta>
            ))}
          </div>
        )}
        {p.libra !== null && (
          <p className="text-secundario text-texto-suave">
            Sin contar sus libres: {diasDeLaSemanaEnLetra(p.libra)}
          </p>
        )}
        {/* Si ya se han cruzado fechas, se ve todo; si no, basta con lo que dice. */}
        {(p.pasos?.length ?? 0) > 1 ? (
          <ElCruce
            solicitud={p}
            nombre={p.nombre}
            entero={nombre}
            personaId={p.personaId}
            esperando={null}
          />
        ) : (
          p.nota !== null && <LoQueDice>{p.nota}</LoQueDice>
        )}
        <div className="flex flex-wrap items-center gap-e2 [&>button]:max-lg:px-[11px]">
          <button
            type="button"
            disabled={haciendo !== null}
            className={clases(
              'inline-flex min-h-toque items-center gap-[7px] rounded-medio px-e4 font-semibold text-white disabled:opacity-50',
              LISO_EN_COCINA,
            )}
            style={deSuColor('contrato')}
            onClick={alAprobar}
          >
            <IconoHecho size={18} aria-hidden />
            {haciendo === p.id ? 'Guardando…' : 'Aprobar'}
          </button>
          <Boton onClick={alProponer}>
            <IconoCalendario size={18} aria-hidden className="max-lg:hidden" />
            Otras fechas
          </Boton>
          <Boton tono="texto" onClick={alRechazar}>
            Rechazar
          </Boton>
        </div>
      </div>
    </article>
  );
}

function EnNegociacion({
  vacaciones: v,
  alRetirar,
}: {
  readonly vacaciones: UnaDelEquipo;
  readonly alRetirar: () => void;
}) {
  const nombre = `${v.nombre} ${v.apellidos ?? ''}`.trim();
  const retirar = usarComando('cambiar_vacaciones');
  const aprobadas = v.estado === 'aprobada';
  return (
    <article aria-label={`${v.nombre}, en negociación`} className={TARJETA}>
      <Placa
        de="fechas"
        nombre={nombre}
        personaId={v.personaId}
        titulo={nombre}
        debajo={
          aprobadas
            ? `Aprobadas, ${enCorto(v.desde, v.hasta)} · falta su respuesta`
            : `${cuantosDias(v.dias)} · falta su respuesta`
        }
      />
      <div className="flex flex-col gap-e3 p-e4">
        {retirar.error !== null && <ErrorEnCristiano error={retirar.error} />}
        <ElCruce
          solicitud={v}
          nombre={v.nombre}
          entero={nombre}
          personaId={v.personaId}
          esperando={v.nombre}
        />
        <div>
          <Boton
            tono="texto"
            cargando={retirar.ejecutando}
            textoCargando="Retirando"
            onClick={() => {
              void retirar.ejecutar({ solicitud_id: v.id, que: 'dejarlo' }).then((hecho) => {
                if (hecho !== null) alRetirar();
              });
            }}
          >
            Retirar la propuesta
          </Boton>
        </div>
      </div>
    </article>
  );
}

/** Cómo acabaron unas que ya no están por venir. */
function comoAcabaron(v: UnaDelEquipo): {
  readonly texto: string;
  readonly tono: TonoDeEtiqueta;
  readonly debajo: string;
} {
  const dicho = v.motivo === null ? null : `«${v.motivo}»`;
  switch (v.estado) {
    case 'rechazada':
      return { texto: 'Rechazadas', tono: 'mal', debajo: dicho ?? cuantosDias(v.dias) };
    case 'retirada':
      return { texto: 'Retiradas', tono: 'neutro', debajo: `Las retiró ${v.nombre}` };
    case 'anulada':
      return {
        texto: 'Anuladas',
        tono: 'neutro',
        debajo:
          v.pasos?.some((p) => p.que === 'baja') === true
            ? 'Estuvo de baja y recuperó los días'
            : (dicho ?? 'Recuperó los días'),
      };
    default:
      return {
        texto: 'Disfrutadas',
        tono: 'bien',
        debajo: `${cuantosDias(v.dias)}${v.decididaPor === null ? '' : ` · aprobadas por ${v.decididaPor}`}`,
      };
  }
}

function Cerradas({
  datos,
  alCambiar,
}: {
  readonly datos: LasVacacionesDelEquipo;
  /** La API de antes no sabe cambiarlas: sin su botón. */
  readonly alCambiar?: (v: UnaDelEquipo) => void;
}) {
  const [todas, setTodas] = useState(false);
  const anteriores = datos.anteriores ?? [];
  const deEsteAno = anteriores.filter((v) => v.hasta.slice(0, 4) >= datos.hoy.slice(0, 4));
  const aLaVista = todas ? anteriores : deEsteAno;
  const quien = (v: UnaDelEquipo) => `${v.nombre} ${v.apellidos ?? ''}`.trim();

  if (datos.proximas.length === 0 && anteriores.length === 0) {
    return (
      <Nada
        titulo="Todavía no hay ninguna"
        frase="Aquí salen las vacaciones aprobadas y las que ya han pasado."
      />
    );
  }
  return (
    <DeDosEnDos>
      <Tarjeta
        titulo="Aprobadas"
        degradado="vacaciones"
        icono={<IconoPalmera size={18} />}
        accion={
          <span className="text-secundario tabular-nums text-texto-suave">
            {datos.proximas.length}
          </span>
        }
      >
        {datos.proximas.length === 0 ? (
          <p className="text-secundario text-texto-suave">Nadie tiene vacaciones por delante.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {datos.proximas.map((v) => (
              <Fila
                key={v.id}
                vacaciones={v}
                debajo={`${cuantosDias(v.dias)}${v.desde <= datos.hoy ? ' · está de vacaciones' : ''}`}
              >
                {(v.cambio ?? null) !== null ? (
                  <Etiqueta tono="info">En negociación</Etiqueta>
                ) : (
                  alCambiar !== undefined && (
                    <Boton
                      tamano="s"
                      icono={<IconoEditar size={16} />}
                      aria-label={`Cambiar las vacaciones de ${quien(v)}`}
                      onClick={() => {
                        alCambiar(v);
                      }}
                    >
                      Cambiar
                    </Boton>
                  )
                )}
              </Fila>
            ))}
          </ul>
        )}
      </Tarjeta>
      {anteriores.length > 0 && (
        <Tarjeta titulo="Anteriores" degradado="fechas" icono={<IconoHistorial size={18} />}>
          <ul className="flex flex-col divide-y divide-borde">
            {aLaVista.map((v) => {
              const como = comoAcabaron(v);
              return (
                <Fila key={v.id} vacaciones={v} debajo={como.debajo}>
                  <Etiqueta tono={como.tono}>{como.texto}</Etiqueta>
                </Fila>
              );
            })}
          </ul>
          {anteriores.length > deEsteAno.length && (
            <button
              type="button"
              aria-expanded={todas}
              onClick={() => {
                setTodas(!todas);
              }}
              className="flex min-h-toque w-full items-center justify-center gap-e2 text-secundario font-semibold text-texto-suave hover:text-texto"
            >
              {todas ? 'Solo las de este año' : 'Ver las de otros años'}
              <IconoFlechaAbajo size={18} aria-hidden className={clases(todas && 'rotate-180')} />
            </button>
          )}
        </Tarjeta>
      )}
    </DeDosEnDos>
  );
}

function Fila({
  vacaciones: v,
  debajo,
  children,
}: {
  readonly vacaciones: UnaDelEquipo;
  readonly debajo: string;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-e3 py-[11px]">
      <CaraDe
        nombre={`${v.nombre} ${v.apellidos ?? ''}`.trim()}
        personaId={v.personaId}
        tamano={44}
      />
      <span className="min-w-0 flex-1">
        <b className="block font-semibold leading-snug">
          {v.nombre} · {enCorto(v.desde, v.hasta)}
        </b>
        <small className="block text-secundario leading-snug text-texto-suave [overflow-wrap:anywhere]">
          {debajo}
        </small>
      </span>
      <span className="shrink-0">{children}</span>
    </li>
  );
}

function Rechazar({
  peticion,
  alCerrar,
  alRechazar,
}: {
  readonly peticion: UnaPeticionDelEquipo;
  readonly alCerrar: () => void;
  readonly alRechazar: (motivo: string) => Promise<ErrorDeLaApi | null>;
}) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo={`Rechazar las vacaciones de ${peticion.nombre}`}
      pie={
        <Botones>
          <Boton tono="texto" onClick={alCerrar}>
            Dejarlo
          </Boton>
          <Boton
            tono="principal"
            disabled={motivo.trim().length < 3 || enviando}
            cargando={enviando}
            textoCargando="Rechazando"
            onClick={() => {
              setEnviando(true);
              void alRechazar(motivo.trim()).then(() => {
                setEnviando(false);
              });
            }}
          >
            Rechazarlas
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e3">
        <p className="text-secundario text-texto-suave">
          {delAl(peticion.desde, peticion.hasta)}. Si puedes, mejor «Otras fechas»: así no se queda
          sin vacaciones.
        </p>
        <Campo
          etiqueta="Por qué"
          obligatorio
          ayuda="Lo lee quien las pidió."
          value={motivo}
          onChange={(e) => {
            setMotivo(e.currentTarget.value);
          }}
        />
      </div>
    </Hoja>
  );
}
