import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { centimos, conSimbolo, plural, type CodigoDePlan, type Intervalo } from '@estook/dominio';
import { Boton, Cargando, ErrorEnCristiano, Hoja, MarcaDelRestaurante } from '@estook/ui';
import { IconoCerrar } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Que } from '../ajustes/piezas.tsx';
import { Marca, TarjetaDelCentro } from '../centro/Piezas.tsx';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarCuantoSeCobra } from '../ganchos/usarCuantoSeCobra.ts';
import { usarMiSuscripcion } from '../ganchos/usarMiSuscripcion.ts';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LoQueSeCobraHoy } from './CuantoSeCobra.tsx';
import {
  elPlanEntero,
  type LoQueSeVaAPagar,
  type MiSuscripcion,
  type QuePasaAlCerrar,
  type UnRestaurante,
} from './contrato.ts';
import { elDiaCorto, laVispera } from './elDia.ts';
import './restaurantes.css';

/** El gris de un restaurante cerrado, en vez de su color. */
const CERRADO = '#8b8274';

const euros = (importe: number) => conSimbolo(centimos(importe));

/**
 * **Tus restaurantes** (0234; maqueta `docs/maquetas/cerrar-un-local.html`): los de la cuenta, con «Cerrar»
 * en cada uno, y aparte los cerrados, con lo suyo guardado. Con uno solo no se cierra: cerrar el único es
 * darse de baja, que tiene su fila.
 */
export function TusRestaurantes({
  s,
  ocupado,
  error,
  alHacer,
  alCancelarTodo,
  alEmpezar,
}: {
  readonly s: MiSuscripcion;
  readonly ocupado: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alHacer: (
    nombre: string,
    entrada: Record<string, unknown>,
    alAcabar: () => void,
  ) => void;
  /** «Cancelar la suscripción», para quien quiere cerrar el único que le queda. */
  readonly alCancelarTodo: () => void;
  /** Se empieza otra cosa, o se deja: lo que falló antes ya no se enseña. */
  readonly alEmpezar: () => void;
}) {
  const entrarEn = usarEntrarEn();
  // Se pulsa abajo del todo, y arriba está lo que dice que se mira un restaurante cerrado.
  const entrar = async (id: string) => {
    await entrarEn(id);
    window.scrollTo(0, 0);
  };
  const [cerrando, setCerrando] = useState<UnRestaurante | null>(null);
  const [abriendo, setAbriendo] = useState<UnRestaurante | null>(null);
  /** El que se está dejando de cerrar, para que el botón que espera sea el suyo. */
  const [dejando, setDejando] = useState<string | null>(null);
  const todos = s.restaurantes ?? [];
  const abiertos = todos.filter((r) => r.como !== 'cerrado');
  const cerrados = todos.filter((r) => r.como === 'cerrado');
  if (abiertos.length < 2 && cerrados.length === 0) return <UnoSolo r={abiertos[0]} s={s} />;

  return (
    <>
      <TarjetaDelCentro titulo="Tus restaurantes" cuantos={abiertos.length}>
        <ul>
          {abiertos.map((r) => (
            <li key={r.id} className="cc-fila">
              <Marca id={r.id} nombre={r.nombre} tamano={38} />
              <span className="cuerpo">
                <span className="que">{r.nombre}</span>
                <ComoVa r={r} plan={s.plan} />
              </span>
              {r.como === 'abierto' && !s.cancelaAlAcabar && (
                <button
                  type="button"
                  className="cc-boton chico suelto"
                  aria-label={`Cerrar ${r.nombre}`}
                  onClick={() => {
                    alEmpezar();
                    setCerrando(r);
                  }}
                >
                  Cerrar
                </button>
              )}
              {r.como === 'se_cierra' && (
                <button
                  type="button"
                  className="cc-boton chico"
                  aria-label={`No cerrar ${r.nombre}`}
                  disabled={ocupado}
                  onClick={() => {
                    alEmpezar();
                    setDejando(r.id);
                    alHacer('no_cerrar_un_local', { local_id: r.id }, () => {
                      setDejando(null);
                    });
                  }}
                >
                  {ocupado && dejando === r.id ? 'Un momento…' : 'No cerrarlo'}
                </button>
              )}
              {r.como === 'terminando' && (
                <button
                  type="button"
                  className="cc-boton chico"
                  aria-label={`Entrar en ${r.nombre}`}
                  onClick={() => {
                    void entrar(r.id);
                  }}
                >
                  Entrar
                </button>
              )}
            </li>
          ))}
        </ul>
      </TarjetaDelCentro>

      {cerrados.length > 0 && (
        <TarjetaDelCentro titulo="Cerrados">
          <ul>
            {cerrados.map((r) => (
              <li key={r.id} className="cc-fila cerrado">
                <MarcaDelRestaurante nombre={r.nombre} color={CERRADO} tamano={38} />
                <span className="cuerpo">
                  <span className="que">{r.nombre}</span>
                  <span className="de">
                    {r.dia === null ? 'Cerrado' : `Cerrado el ${elDiaCorto(r.dia)}`}. Sus tickets,
                    facturas, fichajes y nóminas siguen guardados
                  </span>
                </span>
                <span className="botones">
                  <button
                    type="button"
                    className="cc-boton chico"
                    aria-label={`Ver lo de ${r.nombre}`}
                    onClick={() => {
                      void entrar(r.id);
                    }}
                  >
                    Ver lo suyo
                  </button>
                  <button
                    type="button"
                    className="cc-boton chico suelto"
                    aria-label={`Volver a abrir ${r.nombre}`}
                    onClick={() => {
                      alEmpezar();
                      setAbriendo(r);
                    }}
                  >
                    Volver a abrirlo
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </TarjetaDelCentro>
      )}

      <AnadirUno />

      {cerrando !== null && (
        <AntesDeCerrarlo
          r={cerrando}
          ocupado={ocupado}
          error={error}
          alCerrarlo={() => {
            alHacer('cerrar_un_local', { local_id: cerrando.id }, () => {
              setCerrando(null);
            });
          }}
          alCancelarTodo={() => {
            setCerrando(null);
            alCancelarTodo();
          }}
          alDejarlo={() => {
            alEmpezar();
            setCerrando(null);
          }}
        />
      )}
      {abriendo !== null && (
        <AntesDeAbrirlo
          r={abriendo}
          tarjeta={s.tarjeta}
          seCobra={s.conStripe && !s.deLaCasa}
          ocupado={ocupado}
          error={error}
          alAbrirlo={(momento) => {
            alHacer(
              'volver_a_abrir_un_local',
              { local_id: abriendo.id, ...(momento === undefined ? {} : { momento }) },
              () => {
                setAbriendo(null);
              },
            );
          }}
          alDejarlo={() => {
            alEmpezar();
            setAbriendo(null);
          }}
        />
      )}
    </>
  );
}

/** Con un solo restaurante: cuál es, y el sitio de los que vengan. */
function UnoSolo({ r, s }: { readonly r: UnRestaurante | undefined; readonly s: MiSuscripcion }) {
  return (
    <>
      {r !== undefined && (
        <TarjetaDelCentro titulo="Abiertos" cuantos={1}>
          <ul>
            <li className="cc-fila">
              <Marca id={r.id} nombre={r.nombre} tamano={38} />
              <span className="cuerpo">
                <span className="que">{r.nombre}</span>
                <ComoVa r={r} plan={s.plan} />
              </span>
            </li>
          </ul>
        </TarjetaDelCentro>
      )}
      <AnadirUno />
    </>
  );
}

/** El sitio de «Añadir un local», para que se sepa que va aquí. Todavía no se puede. */
function AnadirUno() {
  return (
    <ul className="aj-enlista">
      <li>
        <Que titulo="Añadir un local" debajo="Con su propio equipo, su carta y su caja" />
        <span className="aj-chip pronto">Próximamente</span>
      </li>
    </ul>
  );
}

/** Debajo del nombre: su plan, o en qué punto está su cierre. */
function ComoVa({ r, plan }: { readonly r: UnRestaurante; readonly plan: CodigoDePlan | null }) {
  if (r.como === 'se_cierra' && r.dia !== null) {
    return (
      <span className="de">
        <span className="atencion">Se cierra el {elDiaCorto(r.dia)}.</span> Hasta entonces, todo
        igual
      </span>
    );
  }
  if (r.como === 'terminando') {
    return (
      <span className="de">
        <span className="atencion">Se cierra en cuanto terminéis.</span> {r.queda}
      </span>
    );
  }
  return plan === null ? null : <span className="de">{elPlanEntero(plan)}</span>;
}

// ── Antes de cerrarlo ────────────────────────────────────────────────────────

function AntesDeCerrarlo({
  r,
  ocupado,
  error,
  alCerrarlo,
  alCancelarTodo,
  alDejarlo,
}: {
  readonly r: UnRestaurante;
  readonly ocupado: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alCerrarlo: () => void;
  readonly alCancelarTodo: () => void;
  readonly alDejarlo: () => void;
}) {
  const { cliente } = usarSesion();
  const que = useQuery<QuePasaAlCerrar, FalloDeLaApi>({
    queryKey: ['mi_suscripcion', 'que_pasa_al_cerrar', r.id],
    retry: false,
    // Es dinero de ahora mismo: no se enseña uno de hace un rato.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const respuesta = await cliente.consultar<QuePasaAlCerrar>('que_pasa_al_cerrar', {
        local_id: r.id,
      });
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  const pasa = que.data;
  const dia = pasa === undefined || pasa.dia === null ? null : elDiaCorto(pasa.dia);
  const sePuede = pasa !== undefined && pasa.noSePuede === null;

  return (
    <LaHoja
      titulo={`Cerrar ${r.nombre}`}
      marca={<Marca id={r.id} nombre={r.nombre} tamano={36} />}
      alCerrar={alDejarlo}
      pie={
        sePuede ? (
          <Botones ocupado={ocupado} alDejarlo={alDejarlo}>
            <button
              type="button"
              className="cc-boton principal"
              disabled={ocupado}
              onClick={alCerrarlo}
            >
              <span className="texto">
                {ocupado
                  ? 'Un momento…'
                  : dia === null
                    ? `Cerrar ${r.nombre} hoy`
                    : `Cerrar ${r.nombre} el ${dia}`}
              </span>
            </button>
          </Botones>
        ) : pasa?.esElUnico === true ? (
          <Botones ocupado={ocupado} alDejarlo={alDejarlo}>
            <button type="button" className="cc-boton" onClick={alCancelarTodo}>
              Cancelar la suscripción
            </button>
          </Botones>
        ) : (
          <Botones ocupado={ocupado} alDejarlo={alDejarlo} />
        )
      }
    >
      {que.error !== null ? (
        <>
          <ErrorEnCristiano error={que.error.error} />
          <div>
            <Boton
              tono="secundario"
              onClick={() => {
                void que.refetch();
              }}
            >
              Volver a probar
            </Boton>
          </div>
        </>
      ) : pasa === undefined ? (
        <Cargando que="lo que pasa al cerrarlo" lineas={4} />
      ) : pasa.noSePuede !== null ? (
        <p className="frase">{pasa.noSePuede}</p>
      ) : (
        <>
          <ol className="puntos">
            {pasa.dia !== null && (
              <Punto numero={1} titulo={`Hasta el ${laVispera(pasa.dia)}, todo sigue igual`}>
                Ya está pagado: se trabaja, se cobra y se ficha como siempre.
              </Punto>
            )}
            <Punto
              numero={pasa.dia === null ? 1 : 2}
              titulo={dia === null ? 'Hoy se cierra en Estook' : `El ${dia} se cierra en Estook`}
            >
              {dia === null ? 'Si queda algo abierto, se cierra en cuanto terminéis. ' : ''}
              Sus cajas y su carta online dejan de funcionar. Quien solo trabaja ahí ya no entra;
              quien trabaja en otro, sí.
            </Punto>
            <Punto numero={pasa.dia === null ? 2 : 3} titulo="No se borra nada">
              Sus tickets, facturas, fichajes y nóminas se quedan guardados para verlos y
              descargarlos. Ya no cuenta en las medias.
            </Punto>
          </ol>
          {pasa.reservas > 0 && (
            <p className="reservas">
              Tiene {plural(pasa.reservas, 'reserva', 'reservas')} para{' '}
              {dia === null ? 'hoy o más adelante' : 'ese día o después'}. Avisa a esa gente antes.
            </p>
          )}
          {pasa.ahora !== null && pasa.despues !== null && (
            <LaCuota ahora={pasa.ahora} despues={pasa.despues} dia={dia} enPrueba={pasa.enPrueba} />
          )}
        </>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
    </LaHoja>
  );
}

const cada = (i: Intervalo) => (i === 'ano' ? 'al año' : 'al mes');

/** Lo que se paga y lo que se pagará, con la cuenta de verdad. */
function LaCuota({
  ahora,
  despues,
  dia,
  enPrueba,
}: {
  readonly ahora: LoQueSeVaAPagar;
  readonly despues: LoQueSeVaAPagar;
  readonly dia: string | null;
  readonly enPrueba: boolean;
}) {
  const iva = usarMiSuscripcion().data?.llevaIva !== false;
  if (ahora.cuota === null || despues.cuota === null) return null;
  const otraCosa = ahora.intervalo !== despues.intervalo;
  // Con un cambio de plan pedido, ese día entran los dos: se dice a cuál.
  const otroPlan = ahora.plan !== despues.plan ? `, en ${elPlanEntero(despues.plan)}` : '';
  const pierdeElDelGrupo = ahora.locales >= 3 && despues.locales < 3;
  return (
    <>
      <div className="cuota">
        <div>
          <span className="de">
            Ahora, {plural(ahora.locales, 'restaurante', 'restaurantes').replace(' ', '\u00a0')}
          </span>
          <b>{euros(ahora.cuota)}</b>
          {otraCosa && <span className="de">{cada(ahora.intervalo)}</span>}
        </div>
        <span aria-hidden className="flecha">
          →
        </span>
        <div>
          <span className="de">
            {dia === null ? 'Después' : `Desde el ${dia}`},&nbsp;{despues.locales}
            {otroPlan}
          </span>
          <b className={despues.cuota < ahora.cuota || otraCosa ? 'bien' : ''}>
            {euros(despues.cuota)}
          </b>
          {otraCosa && <span className="de">{cada(despues.intervalo)}</span>}
        </div>
      </div>
      <p className="nota">
        {otraCosa
          ? iva && 'Más IVA.'
          : `${ahora.intervalo === 'ano' ? 'Al año' : 'Al mes'}${iva ? ', más IVA' : ''}.`}{' '}
        {enPrueba
          ? 'Se empieza a pagar cuando acaben tus días gratis.'
          : 'Hoy no se cobra ni se devuelve nada.'}
        {pierdeElDelGrupo ? ' El 5 % de descuento es desde tres restaurantes.' : ''}
      </p>
    </>
  );
}

// ── Antes de volver a abrirlo ────────────────────────────────────────────────

function AntesDeAbrirlo({
  r,
  tarjeta,
  seCobra,
  ocupado,
  error,
  alAbrirlo,
  alDejarlo,
}: {
  readonly r: UnRestaurante;
  readonly tarjeta: string | null;
  readonly seCobra: boolean;
  readonly ocupado: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alAbrirlo: (momento: number | undefined) => void;
  readonly alDejarlo: () => void;
}) {
  const costaria = usarCuantoSeCobra({ que: 'un_local_mas' }, seCobra);
  // Nulo es que ya está pagado: no hay nada que enseñar, y se puede.
  const listo = !seCobra || costaria.data !== undefined;
  return (
    <LaHoja
      titulo={`Volver a abrir ${r.nombre}`}
      marca={<MarcaDelRestaurante nombre={r.nombre} color={CERRADO} tamano={36} />}
      alCerrar={alDejarlo}
      pie={
        <Botones ocupado={ocupado} alDejarlo={alDejarlo}>
          <button
            type="button"
            className="cc-boton principal"
            disabled={ocupado || !listo}
            onClick={() => {
              alAbrirlo(costaria.data?.momento);
            }}
          >
            <span className="texto">
              {ocupado ? 'Un momento…' : `Volver a abrir ${r.nombre} hoy`}
            </span>
          </button>
        </Botones>
      }
    >
      <p className="frase">
        Vuelve como estaba: su carta, su almacén, su gente y sus cajas, que siguen vinculadas.
      </p>
      {seCobra && costaria.data !== null ? (
        <div className="cuota texto">
          <LoQueSeCobraHoy de={costaria} tarjeta={tarjeta} />
        </div>
      ) : (
        <p className="frase">
          <strong>Hoy no se cobra nada.</strong>
        </p>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
    </LaHoja>
  );
}

// ── Las piezas de la hoja ────────────────────────────────────────────────────

function LaHoja({
  titulo,
  marca,
  alCerrar,
  pie,
  children,
}: {
  readonly titulo: string;
  readonly marca: ReactNode;
  readonly alCerrar: () => void;
  readonly pie: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Hoja
      abierta
      ajustada
      estrecha
      titulo={titulo}
      alCerrar={alCerrar}
      cabecera={
        <header className="cc rs-cabeza">
          {marca}
          <h2>{titulo}</h2>
          <button type="button" aria-label="Cerrar esta ventana" onClick={alCerrar}>
            <IconoCerrar size={18} />
          </button>
        </header>
      }
      pie={<div className="cc rs-pie">{pie}</div>}
    >
      <div className="cc rs-hoja">{children}</div>
    </Hoja>
  );
}

function Punto({
  numero,
  titulo,
  children,
}: {
  readonly numero: number;
  readonly titulo: string;
  readonly children: ReactNode;
}) {
  return (
    <li>
      <i aria-hidden>{numero}</i>
      <div>
        <b>{titulo}</b>
        <p>{children}</p>
      </div>
    </li>
  );
}

function Botones({
  ocupado,
  alDejarlo,
  children,
}: {
  readonly ocupado: boolean;
  readonly alDejarlo: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <div className="rs-botones">
      {children}
      <button type="button" className="cc-boton suelto" disabled={ocupado} onClick={alDejarlo}>
        {children === undefined ? 'Cerrar la ventana' : 'No'}
      </button>
    </div>
  );
}
