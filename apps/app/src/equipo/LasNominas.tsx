import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { puedeVer } from '@estook/permisos';
import {
  Aviso,
  Boton,
  Botones,
  Cargando,
  ErrorEnCristiano,
  EstadoVacio,
  Hoja,
  Tarjeta,
  clases,
} from '@estook/ui';
import {
  IconoAtencion,
  IconoBien,
  IconoBorrar,
  IconoEquipo,
  IconoMas,
  IconoPersona,
  IconoSubir,
  IconoVer,
} from '@estook/iconos';
import { CaraDe } from '../caras/CaraDe.tsx';
import { usarAbrirUnDocumento } from '../ganchos/usarAbrirUnDocumento.ts';
import { usarComando } from '../ganchos/usarComando.ts';
import { usarEsMovil } from '../ganchos/usarEsMovil.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPersonaAbierta } from '../ganchos/usarPersonaAbierta.ts';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';
import { JuntoAlTitulo, OpcionDeHoja } from '../piezas/deColor.tsx';
import { LISO_EN_COCINA, deSuColor } from '../piezas/suColor.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FichaDePersona } from './FichaDePersona.tsx';
import {
  comoDinero,
  type LasNominasDelEquipo,
  type NominaDelEquipo,
  type QuienLlevaNomina,
  type UnMesDeNominas,
} from './contrato.ts';
import { mesConMayuscula } from './ficha/comoSeLee.ts';
import { SubirLasNominasDelMes } from './ficha/SubirLasNominasDelMes.tsx';
import { SubirUnaNomina } from './ficha/SubirUnaNomina.tsx';

/**
 * Equipo › Nóminas (0153; una a una y con todo el equipo desde la 0204).
 *
 * **Un mes a la vista: a quién le falta y quién la tiene.** Lo normal es subir una, así que es el botón
 * principal; el PDF de la gestoría con las de todos, al lado. Solo lo ve quien lleva los datos del
 * equipo: el destino pide ese permiso, y la consulta también. A quién se le puede subir lo decide la
 * base: a su gente y a uno mismo, nunca a quien manda igual o más.
 */
export function LasNominas() {
  const { permisos } = usarSesion();
  return puedeVer(permisos, 'dato.datos_del_equipo') ? (
    <LasDelMes />
  ) : (
    <NoEsTuyo frase="Las nóminas las lleva quien tiene los datos del equipo. Las tuyas están en Mi ficha." />
  );
}

function LasDelMes() {
  const cache = useQueryClient();
  const persona = usarPersonaAbierta();
  const { yo } = usarSesion();
  const esMovil = usarEsMovil();
  const lo = usarLectura<LasNominasDelEquipo>('las_nominas_del_equipo');
  const [elegido, setElegido] = useState<string | null>(null);
  const [subiendoDelMes, setSubiendoDelMes] = useState(false);
  const [subiendo, setSubiendo] = useState<{ readonly de: string | null } | null>(null);
  const [masDe, setMasDe] = useState<DeQuien | null>(null);

  async function refrescar() {
    await cache.invalidateQueries({ queryKey: ['las_nominas_del_equipo'] });
    await cache.invalidateQueries({ queryKey: ['una_persona'] });
  }

  if (lo.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer las nóminas">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }
  const datos = lo.data;
  if (datos === undefined) return <Cargando que="las nóminas" forma="lista-cara" lineas={4} />;

  const m = datos.meses.find((x) => x.mes === elegido) ?? datos.meses[0];
  const equipo = aQuienSeLeSube(datos, m);
  const noLlevan = new Set(datos.noLlevan ?? []);
  const sinNomina = equipo.filter((p) => noLlevan.has(p.personaId));
  // Primero a quien le falta la del mes que se mira,
  const faltan = new Set(m?.faltan.map((p) => p.personaId));
  // y la de uno mismo, al final.
  const enOrden = [
    ...equipo.filter((p) => faltan.has(p.personaId) && p.personaId !== yo?.personaId),
    ...equipo.filter((p) => !faltan.has(p.personaId) && p.personaId !== yo?.personaId),
    ...equipo.filter((p) => p.personaId === yo?.personaId),
  ];

  return (
    <div className="flex flex-col gap-e4">
      {equipo.length > 0 && (
        <JuntoAlTitulo debajoEnElMovil>
          <div className="flex flex-col gap-e1 lg:flex-row-reverse lg:gap-e3">
            <Boton
              tono="principal"
              ancho={esMovil}
              icono={<IconoSubir size={18} />}
              onClick={() => {
                setSubiendo({ de: null });
              }}
            >
              Subir una nómina
            </Boton>
            <Boton
              tono={esMovil ? 'texto' : 'secundario'}
              ancho={esMovil}
              icono={<IconoEquipo size={18} />}
              onClick={() => {
                setSubiendoDelMes(true);
              }}
            >
              {esMovil ? 'Subir las del mes, en un PDF' : 'Subir las del mes'}
            </Boton>
          </div>
        </JuntoAlTitulo>
      )}

      {m === undefined || equipo.length === 0 ? (
        <EstadoVacio
          dibujo="archivo"
          acento="var(--color-app-equipo)"
          titulo="Todavía no hay equipo"
          frase="Da de alta a tu equipo en Personas y sus nóminas saldrán aquí, mes a mes."
          sinAccionPorque="Se da de alta en Personas."
        />
      ) : (
        <>
          <LosMeses meses={datos.meses} mes={m.mes} alElegir={setElegido} />
          <div className="grid items-start gap-e4 lg:grid-cols-2">
            {m.faltan.length > 0 && (
              <Tarjeta
                titulo={`${m.faltan.length === 1 ? 'Le falta' : 'Les falta'} la de ${soloElMes(m.mes)}`}
                degradado="horas"
                icono={<IconoAtencion size={18} />}
                accion={<Cuantas>{String(m.faltan.length)}</Cuantas>}
              >
                <ul className="flex flex-col divide-y divide-borde">
                  {m.faltan.map((p) => (
                    <LaFila
                      key={p.personaId}
                      persona={p}
                      esMia={p.personaId === yo?.personaId}
                      debajo={
                        p.sinFicha === true ? 'Con la ficha sin rellenar' : (p.rolNombre ?? '')
                      }
                      alAbrirla={() => {
                        persona.abrir(p.personaId);
                      }}
                      {...(datos.noLlevan === undefined
                        ? {}
                        : {
                            alMas: () => {
                              setMasDe({ persona: p, nomina: null });
                            },
                          })}
                    >
                      <Boton
                        tamano="s"
                        icono={<IconoSubir size={16} />}
                        aria-label={`Subir la nómina de ${elNombre(p)}`}
                        onClick={() => {
                          setSubiendo({ de: p.personaId });
                        }}
                      >
                        Subir
                      </Boton>
                    </LaFila>
                  ))}
                </ul>
              </Tarjeta>
            )}
            {m.nominas.length > 0 && (
              <Tarjeta
                titulo={m.faltan.length === 0 ? 'Todo el equipo la tiene' : 'Ya la tienen'}
                degradado="contrato"
                icono={<IconoBien size={18} />}
                accion={
                  <Cuantas>
                    {`${String(cuantasTienen(m))} de ${String(cuantasTienen(m) + m.faltan.length)}`}
                  </Cuantas>
                }
              >
                <ul className="flex flex-col divide-y divide-borde">
                  {m.nominas.map((n) => (
                    <LaFila
                      key={n.documentoId}
                      persona={n}
                      esMia={n.personaId === yo?.personaId}
                      debajo={
                        n.netoCentimos === null
                          ? 'Sin el neto apuntado'
                          : `${comoDinero(n.netoCentimos)} netos`
                      }
                      alAbrirla={() => {
                        persona.abrir(n.personaId);
                      }}
                      {...(datos.noLlevan === undefined
                        ? {}
                        : {
                            alMas: () => {
                              setMasDe({ persona: n, nomina: n });
                            },
                          })}
                    >
                      <VerLaNomina nomina={n} />
                    </LaFila>
                  ))}
                </ul>
              </Tarjeta>
            )}
          </div>
          {sinNomina.length > 0 && <NoLlevanNomina gente={sinNomina} alCambiar={refrescar} />}
        </>
      )}

      {masDe !== null && m !== undefined && (
        <LoDemas
          de={masDe}
          mes={m.mes}
          gente={equipo}
          alCerrar={() => {
            setMasDe(null);
          }}
          alHecho={() => {
            setMasDe(null);
            void refrescar();
          }}
        />
      )}
      {subiendoDelMes && (
        <SubirLasNominasDelMes
          mesPropuesto={m?.mes ?? datos.mesPropuesto}
          alCerrar={() => {
            setSubiendoDelMes(false);
          }}
          alHecho={() => {
            setSubiendoDelMes(false);
            void refrescar();
          }}
        />
      )}
      {subiendo !== null && (
        <SubirUnaNomina
          gente={enOrden}
          de={subiendo.de}
          mesDeEntrada={m?.mes ?? datos.mesPropuesto}
          leFalta={(quien, mes) =>
            datos.meses.find((x) => x.mes === mes)?.faltan.some((p) => p.personaId === quien) ===
            true
          }
          alCerrar={() => {
            setSubiendo(null);
          }}
          alGuardar={() => {
            void refrescar();
          }}
        />
      )}

      <FichaDePersona personaId={persona.abierta} alCerrar={persona.cerrar} />
    </div>
  );
}

type UnaPersona = Pick<QuienLlevaNomina, 'personaId' | 'nombre' | 'apellidos'>;

interface DeQuien {
  readonly persona: UnaPersona;
  /** La que tiene ese mes, o nulo si le falta. */
  readonly nomina: NominaDelEquipo | null;
}

function elNombre(p: UnaPersona): string {
  return `${p.nombre} ${p.apellidos ?? ''}`.trim();
}

/** «noviembre». */
function soloElMes(mes: string): string {
  return mesConMayuscula(mes).split(' ')[0]?.toLowerCase() ?? '';
}

/** Personas, no papeles: quien tiene la del mes y la de la paga extra cuenta una vez. */
function cuantasTienen(m: UnMesDeNominas): number {
  return new Set(m.nominas.map((n) => n.personaId)).size;
}

/** La gente la dice la API; con la de antes, sale de quien tiene y de quien le falta. */
function aQuienSeLeSube(
  datos: LasNominasDelEquipo,
  m: UnMesDeNominas | undefined,
): readonly UnaPersona[] {
  if (datos.equipo !== undefined) return datos.equipo;
  const todos = new Map<string, UnaPersona>();
  for (const p of [...(m?.faltan ?? []), ...(m?.nominas ?? [])]) todos.set(p.personaId, p);
  return [...todos.values()].sort((a, b) => elNombre(a).localeCompare(elNombre(b), 'es'));
}

function Cuantas({ children }: { readonly children: string }) {
  return <span className="shrink-0 text-secundario tabular-nums text-texto-suave">{children}</span>;
}

/** Los meses, en fila: el que se mira, en su color; y cada uno con cuántos la tienen. */
function LosMeses({
  meses,
  mes,
  alElegir,
}: {
  readonly meses: readonly UnMesDeNominas[];
  readonly mes: string;
  readonly alElegir: (mes: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="De qué mes"
      className="flex gap-[10px] overflow-x-auto pb-e1 [scrollbar-width:none] max-lg:-mx-e1 max-lg:px-e1"
    >
      {meses.map((m) => {
        const tienen = cuantasTienen(m);
        const completa = m.faltan.length === 0;
        const puesto = m.mes === mes;
        const Dibujo = completa ? IconoBien : IconoAtencion;
        return (
          <button
            key={m.mes}
            type="button"
            aria-pressed={puesto}
            onClick={() => {
              alElegir(m.mes);
            }}
            className={clases(
              'flex min-h-[58px] shrink-0 flex-col items-start justify-center gap-[2px] rounded-[18px] border px-[15px] py-e2 text-left',
              puesto
                ? clases(
                    'border-transparent text-white [box-shadow:var(--sombra-tarjeta)]',
                    LISO_EN_COCINA,
                  )
                : 'border-borde bg-superficie hover:border-borde-fuerte',
            )}
            style={puesto ? deSuColor('horas') : undefined}
          >
            <b className="text-cuerpo font-semibold leading-tight">
              {mesConMayuscula(m.mes).split(' ')[0]}
            </b>
            <span
              className={clases(
                'flex items-center gap-[5px] whitespace-nowrap text-secundario font-medium tabular-nums',
                !puesto && (completa ? 'text-bien' : 'text-atencion'),
              )}
            >
              <Dibujo size={15} aria-hidden />
              {tienen} de {tienen + m.faltan.length}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LaFila({
  persona: p,
  esMia,
  debajo,
  alAbrirla,
  alMas,
  children,
}: {
  readonly persona: UnaPersona;
  readonly esMia: boolean;
  readonly debajo: string;
  readonly alAbrirla: () => void;
  /** La API de antes no sabe recolocarla ni quitarla: sin los tres puntos. */
  readonly alMas?: () => void;
  readonly children: ReactNode;
}) {
  const nombre = elNombre(p);
  const quien = (
    <>
      <b className="block font-semibold leading-snug [overflow-wrap:anywhere]">
        {nombre}
        {esMia && ' · tú'}
      </b>
      <small className="block text-secundario leading-snug tabular-nums text-texto-suave">
        {debajo}
      </small>
    </>
  );
  return (
    <li className="flex items-center gap-e3 py-[11px]">
      <CaraDe nombre={nombre} personaId={p.personaId} tamano={44} />
      {esMia ? (
        <span className="min-w-0 flex-1">{quien}</span>
      ) : (
        <button type="button" onClick={alAbrirla} className="min-w-0 flex-1 text-left">
          {quien}
        </button>
      )}
      <span className="flex shrink-0 items-center gap-e1">
        {children}
        {alMas !== undefined && (
          <button
            type="button"
            onClick={alMas}
            aria-label={`Más de ${nombre}`}
            className="-mr-e2 grid size-toque place-items-center rounded-redondo text-texto-suave hover:bg-fondo hover:text-texto"
          >
            <IconoMas size={20} />
          </button>
        )}
      </span>
    </li>
  );
}

function VerLaNomina({ nomina }: { readonly nomina: NominaDelEquipo }) {
  const { abrir, abriendo, error } = usarAbrirUnDocumento();
  return (
    <span className="flex flex-col items-end gap-e1">
      <Boton
        tamano="s"
        icono={<IconoVer size={16} />}
        cargando={abriendo}
        textoCargando="Abriendo"
        aria-label={`Ver la nómina de ${elNombre(nomina)}`}
        onClick={() => {
          void abrir(nomina.documentoId);
        }}
      >
        Ver
      </Boton>
      {error !== null && (
        <span role="alert" className="text-secundario text-mal">
          No se ha abierto
        </span>
      )}
    </span>
  );
}

/** Los tres puntos: si es de otro, si sobra, o si esa persona no lleva nómina. */
function LoDemas({
  de: { persona: p, nomina },
  mes,
  gente,
  alCerrar,
  alHecho,
}: {
  readonly de: DeQuien;
  readonly mes: string;
  readonly gente: readonly UnaPersona[];
  readonly alCerrar: () => void;
  readonly alHecho: () => void;
}) {
  const [paso, setPaso] = useState<'elegir' | 'otra' | 'quitar'>('elegir');
  const recolocar = usarComando('recolocar_una_nomina');
  const lleva = usarComando('poner_quien_lleva_nomina');
  const error = recolocar.error ?? lleva.error;
  const ocupado = recolocar.ejecutando || lleva.ejecutando;
  const volver = () => {
    setPaso('elegir');
  };

  async function ponerlaDe(personaId: string | null) {
    if (nomina === null) return;
    const hecho = await recolocar.ejecutar({
      documento_id: nomina.documentoId,
      persona_id: personaId,
    });
    if (hecho) alHecho();
  }

  if (paso === 'quitar') {
    return (
      <Hoja
        abierta
        ajustada
        alCerrar={alCerrar}
        alVolver={volver}
        titulo="Quitar la nómina"
        pie={
          <Botones>
            <Boton onClick={volver}>Dejarla</Boton>
            <Boton
              tono="peligro"
              icono={<IconoBorrar size={18} />}
              cargando={ocupado}
              textoCargando="Quitando"
              onClick={() => {
                void ponerlaDe(null);
              }}
            >
              Quitarla
            </Boton>
          </Botones>
        }
      >
        <div className="flex flex-col gap-e3 pt-e3">
          {error !== null && <ErrorEnCristiano error={error} />}
          <p>
            La nómina de {soloElMes(mes)} de <b>{elNombre(p)}</b> deja de verse, también en Mi
            ficha.
          </p>
        </div>
      </Hoja>
    );
  }

  if (paso === 'otra') {
    return (
      <Hoja abierta ajustada alCerrar={alCerrar} alVolver={volver} titulo="¿De quién es?">
        <div className="flex flex-col gap-e2">
          {error !== null && <ErrorEnCristiano error={error} />}
          <ul className="flex flex-col divide-y divide-borde">
            {gente
              .filter((o) => o.personaId !== p.personaId)
              .map((o) => (
                <li key={o.personaId}>
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => {
                      void ponerlaDe(o.personaId);
                    }}
                    className="flex w-full items-center gap-e3 py-[11px] text-left"
                  >
                    <CaraDe nombre={elNombre(o)} personaId={o.personaId} tamano={40} />
                    <b className="min-w-0 flex-1 font-semibold">{elNombre(o)}</b>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </Hoja>
    );
  }

  return (
    <Hoja abierta ajustada alCerrar={alCerrar} titulo={elNombre(p)}>
      <div className="flex flex-col gap-[10px] pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        {nomina !== null && (
          <>
            <OpcionDeHoja
              de="vacaciones"
              icono={<IconoPersona size={21} />}
              titulo="Es de otra persona"
              debajo="Se la pasas a quien le toca"
              alPulsar={() => {
                setPaso('otra');
              }}
            />
            <OpcionDeHoja
              de="incidencias"
              icono={<IconoBorrar size={21} />}
              titulo="Quitarla"
              debajo="Está mal o está repetida"
              alPulsar={() => {
                setPaso('quitar');
              }}
            />
          </>
        )}
        {nomina === null && (
          <OpcionDeHoja
            de="horas"
            icono={<IconoAtencion size={21} />}
            titulo="No lleva nómina"
            debajo="Es autónomo o la cobra en otra empresa: deja de salir aquí"
            alPulsar={() => {
              if (ocupado) return;
              void lleva.ejecutar({ persona_id: p.personaId, lleva: false }).then((hecho) => {
                if (hecho) alHecho();
              });
            }}
          />
        )}
      </div>
    </Hoja>
  );
}

/** Quien no lleva nómina no sale como que le falta. Se puede deshacer. */
function NoLlevanNomina({
  gente,
  alCambiar,
}: {
  readonly gente: readonly UnaPersona[];
  readonly alCambiar: () => Promise<void>;
}) {
  const lleva = usarComando('poner_quien_lleva_nomina');
  return (
    <section aria-label="No llevan nómina" className="flex flex-col gap-e2">
      {lleva.error !== null && <ErrorEnCristiano error={lleva.error} />}
      {gente.map((p) => (
        <p
          key={p.personaId}
          className="flex items-center gap-e3 px-e1 text-secundario text-texto-suave"
        >
          <CaraDe nombre={elNombre(p)} personaId={p.personaId} tamano={28} />
          <span className="min-w-0 flex-1">{elNombre(p)} no lleva nómina</span>
          <Boton
            tono="texto"
            disabled={lleva.ejecutando}
            aria-label={`${elNombre(p)} sí lleva nómina`}
            onClick={() => {
              void lleva.ejecutar({ persona_id: p.personaId, lleva: true }).then((hecho) => {
                if (hecho) void alCambiar();
              });
            }}
          >
            Sí la lleva
          </Boton>
        </p>
      ))}
    </section>
  );
}
