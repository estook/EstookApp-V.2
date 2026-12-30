import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { puedeEditar } from '@estook/permisos';
import {
  IconoBorrar,
  IconoCandado,
  IconoComiendo,
  IconoCuaderno,
  IconoDevolver,
  IconoHecho,
  IconoModoCocina,
  IconoMoto,
  IconoMover,
  IconoReloj,
  IconoRefresco,
  type Icono,
} from '@estook/iconos';
import { Boton, CAJA, Envoltorio, ErrorEnCristiano, Hoja } from '@estook/ui';
import {
  LA_MESA_QUE_SE_MIRA,
  usarAcciones,
  usarAlSegundo,
  usarLaCarta,
  usarLasImpresoras,
} from '../ganchos/usarLaSala.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LoApruebaUnEncargado } from './LoApruebaUnEncargado.tsx';
import { CambiarElPlato } from './CambiarElPlato.tsx';
import { cambiarLinea, quitarLinea, type Borrador } from '../logica/comanda.ts';
import {
  elPase,
  losDeDentro,
  type GrupoDeLaCuenta,
  type LineaALaVista,
} from '../logica/laCuenta.ts';
import { comoSeVenLosPlatos, SIN_FOTO_NI_COLOR } from '../logica/comoSeVeElPlato.ts';
import {
  comoSeManda,
  cuantasHechas,
  elMotivoDicho,
  ERA_DE_OTRA_MESA,
  lasQueVienenHechas,
  loQueEstabaHecho,
  MOTIVOS_DE_QUITAR,
  siSePregunta,
} from '../logica/loHecho.ts';
import { euros, laHora, losNombres } from '../logica/texto.ts';
import { LaCabeceraDelPlato } from './LaCabeceraDelPlato.tsx';
import { CuantoEstabaHecho, ElBotonQueQuita, LaListaDeLoHecho, PorQue } from './LoHecho.tsx';
import { Pagado } from './Pagado.tsx';

/**
 * La cuenta de la mesa, por grupos (`laCuenta.ts`): bebidas, menús, el 1.º y el 2.º con
 * cómo van, y lo nuevo. Tocar un plato abre lo que se puede hacer con él (0106, «Nota»):
 *
 *   · **sin mandar**: cuántos, la nota, en qué pase sale, o quitarlo sin más
 *   · **ya en cocina**: cambiar la nota (la cocina ve CAMBIO), **cambiarlo por otro** sin PIN
 *     (0132: la cocina ve «CAMBIO · Croquetas → Bravas»), devolverlo si salió (VUELVE) o
 *     quitarlo con su motivo, que lo aprueba un jefe (la cocina ve ANULADO)
 */
export function LaCuenta({
  grupos,
  borrador,
  alCambiarElBorrador,
  porPases,
  pases,
  tocaMarchar,
  alMarchar,
  sinPreguntarAlMarchar = false,
  marchandose,
}: {
  readonly grupos: readonly GrupoDeLaCuenta[];
  readonly borrador: Borrador;
  readonly alCambiarElBorrador: (b: Borrador) => void;
  readonly porPases: boolean;
  readonly pases: readonly number[];
  /**
   * Marchar un pase que espera, cuando el camarero quiera: la cocina no ve si la mesa va
   * acabando, y a veces se marcha antes de que salga todo lo de antes (0106).
   */
  readonly alMarchar: (pase: number) => void;
  /** El pase que ya toca marchar (lo de antes ha salido entero), o nulo. */
  readonly tocaMarchar: number | null;
  /**
   * Sin pantalla de cocina (la cocina solo en papel, 0119) nadie tacha: la sala nunca sabe si lo
   * de antes ha salido, así que marchar va directo, sin preguntar.
   */
  readonly sinPreguntarAlMarchar?: boolean;
  /** Los pases que se están marchando (0215): su botón ya no sale. */
  readonly marchandose?: ReadonlySet<number>;
}) {
  const [tocada, setTocada] = useState<LineaALaVista | null>(null);
  // Marchar no tiene vuelta atrás: si lo de antes aún no ha salido, se pregunta.
  const [antesDeTiempo, setAntesDeTiempo] = useState<number | null>(null);

  if (grupos.length === 0) {
    return (
      <p className="py-e6 text-center text-texto-suave">Aún no han pedido. Primero, las bebidas.</p>
    );
  }

  return (
    <div className="flex flex-col gap-e4 py-e4">
      {grupos.map((g) => (
        <div key={g.clave} className="flex flex-col gap-e1">
          <div className="flex items-center justify-between gap-e2">
            <h2
              className={[
                'text-etiqueta font-bold uppercase tracking-wide',
                g.como === 'ha_salido'
                  ? 'text-bien'
                  : g.como === 'en_marcha'
                    ? 'text-info'
                    : g.como === 'en_espera'
                      ? 'text-atencion'
                      : g.clave === 'nuevo'
                        ? 'text-naranja'
                        : 'text-texto-suave',
              ].join(' ')}
            >
              {g.titulo}
            </h2>
            {/* Si ya toca, lo dice el botón grande: aquí sobraría. */}
            {marchandose?.has(Number(g.clave.replace('pase-', ''))) === true ? (
              <span className="text-etiqueta font-bold text-[var(--naranja-letra)]">Enviando</span>
            ) : null}
            {g.como === 'en_espera' &&
              g.clave !== `pase-${String(tocaMarchar)}` &&
              marchandose?.has(Number(g.clave.replace('pase-', ''))) !== true && (
                <Boton
                  tono="secundario"
                  tamano="s"
                  onClick={() => {
                    const pase = Number(g.clave.replace('pase-', ''));
                    if (pase === tocaMarchar || sinPreguntarAlMarchar) alMarchar(pase);
                    else setAntesDeTiempo(pase);
                  }}
                >
                  Marchar ya
                </Boton>
              )}
          </div>
          {g.lineas.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => {
                setTocada(l);
              }}
              className={[
                'flex min-h-toque items-start justify-between gap-e3 rounded-medio px-e2 py-e1 text-left',
                l.nueva ? 'bg-naranja-suave' : 'hover:bg-fondo',
                l.quitada !== null ? 'text-texto-tenue line-through' : '',
                // Lo pagado, atenuado (0167).
                l.quitada === null && (l.pagadas ?? 0) >= l.cantidad ? 'opacity-60' : '',
              ].join(' ')}
            >
              <span className="flex min-w-0 flex-col">
                <span>
                  <b>{l.cantidad}</b> {l.nombre}
                  {l.delMenu && (
                    <span className="text-secundario text-texto-suave"> · del menú</span>
                  )}
                  {/* El pase, solo si la mesa va por pases: todo junto (y la venta rápida, 0148), no. */}
                  {porPases && l.nueva && l.pase !== null && g.clave === 'nuevo' && (
                    <span className="text-secundario text-texto-suave"> · {elPase(l.pase)}</span>
                  )}
                </span>
                {l.detalle !== null && (
                  <span className="text-secundario text-texto-suave">{l.detalle}</span>
                )}
                {l.nota !== null && (
                  <span className="text-secundario text-atencion no-underline">{l.nota}</span>
                )}
                {l.lleva.length > 0 && l.quitada === null && (
                  <span className="text-secundario font-bold text-mal no-underline">
                    ⚠ Lleva {losNombres(l.lleva).toLowerCase()}
                  </span>
                )}
                {l.cambioDe !== null && l.quitada === null && (
                  <span className="text-secundario font-semibold text-naranja">
                    En lugar de {l.cambioDe}
                  </span>
                )}
                {l.vuelve !== null && l.quitada === null && (
                  <span className="text-secundario font-semibold text-mal">Vuelve: {l.vuelve}</span>
                )}
                {l.quitada !== null && (
                  <span className="text-secundario">
                    Quitado{l.quitada === '' ? '' : `: ${l.quitada}`}
                    {loQueEstabaHecho(l) !== null && ` · ${loQueEstabaHecho(l) ?? ''}`}
                  </span>
                )}
                {l.quitada === null && l.pagadas !== undefined && l.pagadas > 0 && (
                  <span className="mt-1 flex">
                    {l.pagadas >= l.cantidad ? (
                      <Pagado />
                    ) : (
                      <Pagado pagadas={l.pagadas} de={l.cantidad} />
                    )}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">
                {l.salio && l.quitada === null && (
                  <span className="mr-e2 text-secundario font-bold text-bien">
                    ✓{l.salioEn === null ? '' : ` ${laHora(l.salioEn)}`}
                  </span>
                )}
                {l.importeCentimos === null ? '' : euros(l.importeCentimos)}
              </span>
            </button>
          ))}
        </div>
      ))}

      {antesDeTiempo !== null && (
        <Hoja
          abierta
          titulo={`¿Marchar ya ${elPase(antesDeTiempo)}?`}
          alCerrar={() => {
            setAntesDeTiempo(null);
          }}
        >
          <div className="flex flex-col gap-e4 pb-e4">
            <p>
              Lo de antes aún no ha salido entero de cocina. Si la mesa ya va acabando, márchalo: la
              cocina empieza con {elPase(antesDeTiempo)} ahora.
            </p>
            <div className="flex flex-wrap justify-end gap-e2">
              <Boton
                tono="texto"
                onClick={() => {
                  setAntesDeTiempo(null);
                }}
              >
                No, esperar
              </Boton>
              <Boton
                tono="principal"
                onClick={() => {
                  alMarchar(antesDeTiempo);
                  setAntesDeTiempo(null);
                }}
              >
                Marchar {elPase(antesDeTiempo)}
              </Boton>
            </div>
          </div>
        </Hoja>
      )}

      {tocada !== null && (
        <ElPlato
          linea={tocada}
          suyos={losDeDentro(grupos, tocada)}
          borrador={borrador}
          alCambiarElBorrador={alCambiarElBorrador}
          porPases={porPases}
          pases={pases}
          alCerrar={() => {
            setTocada(null);
          }}
        />
      )}
    </div>
  );
}

const EJEMPLO_DE_NOTA = 'Lo que necesite la cocina: sin cebolla, poco hecho, el pan aparte…';

export function ElPlato({
  linea,
  suyos = [],
  borrador,
  alCambiarElBorrador,
  porPases,
  pases,
  alCerrar,
}: {
  readonly linea: LineaALaVista;
  /** Si es un menú, sus platos. */
  readonly suyos?: readonly LineaALaVista[];
  readonly borrador: Borrador;
  readonly alCambiarElBorrador: (b: Borrador) => void;
  readonly porPases: boolean;
  readonly pases: readonly number[];
  readonly alCerrar: () => void;
}) {
  const ejecutar = usarAcciones();
  const { yo } = usarSesion();
  const esJefe = puedeEditar(yo.permisos, 'accion.quitar_de_cocina');
  const enElBorrador = borrador.find((l) => l.id === linea.id);
  const [cantidad, setCantidad] = useState(linea.cantidad);
  const [nota, setNota] = useState(linea.nota ?? '');
  const [pase, setPase] = useState(linea.pase);
  const [motivo, setMotivo] = useState('');
  // Lo que ya salió no se cambia de nota (está en la mesa): se devuelve si hace falta.
  const soloSeQuita = linea.esMenu || linea.esEnvio === true;
  const sinNota = soloSeQuita || linea.salio;
  const [modo, setModo] = useState<'cambiar' | 'otro' | 'quitar' | 'devolver'>(
    soloSeQuita ? 'quitar' : linea.salio ? 'devolver' : 'cambiar',
  );
  const paraQuien = linea.destino === 'barra' ? 'Nota para la barra' : 'Nota para cocina';
  const [haciendo, setHaciendo] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const carta = usarLaCarta();
  const comoSeVen = comoSeVenLosPlatos(carta.data);
  // ── Quitarlo: por qué, y cuánto estaba hecho (0199, 27) ──
  const cocinaEnPapel = usarLasImpresoras(usarAlSegundo()).data?.cocinaSaleEn === 'papel';
  const [porQue, setPorQue] = useState('');
  const [escrito, setEscrito] = useState('');
  const [tocadas, setTocadas] = useState<ReadonlyMap<string, number>>(new Map());
  const esMenu = enElBorrador?.menuId != null;
  // Los pases abiertos (0163), y el suyo aunque ya no lo esté, para que se vea dónde estaba.
  const opcionesDePase = [...new Set([...pases, linea.pase ?? 1])].sort((a, b) => a - b);

  async function hacer(nombre: string, entrada: unknown) {
    setHaciendo(true);
    setFallo(null);
    const hecho = await ejecutar(nombre, entrada, undefined, undefined, LA_MESA_QUE_SE_MIRA);
    setHaciendo(false);
    if (hecho.ok) alCerrar();
    else setFallo(hecho.error);
  }

  if (linea.quitada !== null) {
    return (
      <Hoja abierta alCerrar={alCerrar} titulo={linea.nombre}>
        <p className="pb-e4">Quitado{linea.quitada === '' ? '.' : `: «${linea.quitada}».`}</p>
      </Hoja>
    );
  }

  // Lo nuevo, aún en la tablet: se cambia todo sin preguntar a nadie.
  if (enElBorrador !== undefined) {
    return (
      <Hoja
        abierta
        alCerrar={alCerrar}
        titulo={linea.nombre}
        pie={
          <div className="flex gap-e2">
            <Boton
              tono="peligro"
              onClick={() => {
                alCambiarElBorrador(quitarLinea(borrador, linea.id));
                alCerrar();
              }}
            >
              Quitar
            </Boton>
            <div className="flex-1">
              <Boton
                tono="principal"
                ancho
                onClick={() => {
                  alCambiarElBorrador(
                    cambiarLinea(borrador, linea.id, {
                      cantidad,
                      nota,
                      ...(pase === null ? {} : { pase }),
                    }),
                  );
                  alCerrar();
                }}
              >
                Guardar
              </Boton>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-e5 pt-e2">
          {!esMenu && !linea.delMenu && <Contador valor={cantidad} alCambiar={setCantidad} />}
          {!esMenu && (
            <Envoltorio id="nota-del-plato" etiqueta={paraQuien}>
              <textarea
                id="nota-del-plato"
                rows={2}
                maxLength={200}
                className={[CAJA, 'min-h-[5rem] py-e2'].join(' ')}
                placeholder={EJEMPLO_DE_NOTA}
                value={nota}
                onChange={(e) => {
                  setNota(e.target.value);
                }}
              />
            </Envoltorio>
          )}
          {porPases && linea.pase !== null && (
            <ElegirPase opciones={opcionesDePase} elegido={pase ?? 1} alElegir={setPase} />
          )}
        </div>
      </Hoja>
    );
  }

  // Ya en la API: guardado sin mandar, o en cocina.
  const enCocina = !linea.guardada;
  /** Lo que pudo hacerse: él o, si es un menú, sus platos. */
  const pudieron = (linea.esMenu ? suyos.filter((l) => l.quitada === null) : [linea]).filter(
    (l) => siSePregunta(l) !== 'no',
  );
  const deOtraMesa = porQue === ERA_DE_OTRA_MESA;
  const deEntrada = (l: LineaALaVista) => tocadas.get(l.id) ?? lasQueVienenHechas(l, cocinaEnPapel);
  const hechas = new Map(
    pudieron.map((l) => [l.id, deOtraMesa ? 0 : Math.min(deEntrada(l) ?? 0, l.cantidad)]),
  );
  // Un plato con la cocina en papel: Estook no sabe si salió, y lo dice quien lo quita.
  const sinContestar = !linea.esMenu && !deOtraMesa && pudieron.some((l) => deEntrada(l) === null);
  const motivoDeQuitar = elMotivoDicho(porQue, escrito);
  const quitar = (motivoDicho: string) => ({
    linea_id: linea.id,
    motivo: motivoDicho,
    ...comoSeManda(hechas),
  });

  // **En lugar de la hoja, y no debajo**: la hoja va por encima de todo lo demás de la página, y con ella
  // abierta el PIN no se veía.
  if (pidiendo && motivoDeQuitar !== null) {
    return (
      <LoApruebaUnEncargado
        que={`Quitar ${String(linea.cantidad)} ${linea.nombre}`}
        pide={yo.nombre}
        motivo={motivoDeQuitar}
        alCancelar={() => {
          setPidiendo(false);
        }}
        alAprobar={async (pin) => {
          const hecho = await ejecutar(
            'quitar_plato',
            { ...quitar(motivoDeQuitar), pin_del_encargado: pin },
            undefined,
            undefined,
            LA_MESA_QUE_SE_MIRA,
          );
          if (!hecho.ok) return hecho.error;
          setPidiendo(false);
          alCerrar();
          return null;
        }}
      />
    );
  }

  return (
    <Hoja
      abierta
      ajustada
      alCerrar={alCerrar}
      titulo={`${linea.cantidad} ${linea.nombre}`}
      cabecera={
        <LaCabeceraDelPlato
          nombre={linea.nombre}
          cantidad={linea.cantidad}
          seVe={comoSeVen.get(linea.platoId ?? '') ?? SIN_FOTO_NI_COLOR}
          estado={<ComoVa linea={linea} />}
          alCerrar={alCerrar}
        />
      }
      {...(modo === 'quitar'
        ? {
            pie: (
              <>
                <ElBotonQueQuita
                  texto="Quitar"
                  aMerma={cuantasHechas(hechas)}
                  apagado={enCocina && (motivoDeQuitar === null || sinContestar)}
                  haciendo={haciendo}
                  alPulsar={() => {
                    if (!enCocina) void hacer('quitar_plato', { linea_id: linea.id });
                    else if (motivoDeQuitar === null) return;
                    // Quien no puede quitarlo solo lo pide, y lo aprueba un encargado (0107).
                    else if (esJefe) void hacer('quitar_plato', quitar(motivoDeQuitar));
                    else setPidiendo(true);
                  }}
                />
                {enCocina && !esJefe && (
                  <p className="mt-e2 flex items-center justify-center gap-[6px] text-secundario font-semibold text-texto-suave">
                    <IconoCandado size={15} aria-hidden />
                    Con el PIN de un encargado
                  </p>
                )}
              </>
            ),
          }
        : {})}
    >
      <div className="flex flex-col gap-[18px] pt-e4">
        {linea.esEnvio === true ? (
          <p className="text-texto-suave">Se quita de este pedido, y se cobra solo lo que lleva.</p>
        ) : (
          <div className="pestanas-del-plato" role="tablist" aria-label="Qué hacer con el plato">
            {!sinNota && (
              <Pestana
                icono={IconoCuaderno}
                puesta={modo === 'cambiar'}
                onClick={() => {
                  setModo('cambiar');
                }}
              >
                Nota
              </Pestana>
            )}
            {linea.salio && !soloSeQuita && (
              <Pestana
                icono={IconoDevolver}
                puesta={modo === 'devolver'}
                onClick={() => {
                  setModo('devolver');
                }}
              >
                Devolver
              </Pestana>
            )}
            {/* **Cambiar por otro** (0132): sin PIN. Un menú entero no: se cambia su plato. */}
            {!linea.esMenu && linea.platoId !== null && (
              <Pestana
                icono={IconoMover}
                puesta={modo === 'otro'}
                onClick={() => {
                  setModo('otro');
                }}
              >
                Cambiar
              </Pestana>
            )}
            <Pestana
              icono={IconoBorrar}
              quita
              puesta={modo === 'quitar'}
              onClick={() => {
                setModo('quitar');
              }}
            >
              Quitar
            </Pestana>
          </div>
        )}

        {modo === 'cambiar' && (
          <>
            <Envoltorio
              id="nota-en-cocina"
              etiqueta={paraQuien}
              {...(enCocina && !linea.salio && linea.destino !== 'ninguno'
                ? {
                    ayuda: `${linea.destino === 'barra' ? 'La barra' : 'La cocina'} lo verá marcado como CAMBIO.`,
                  }
                : {})}
            >
              <textarea
                id="nota-en-cocina"
                rows={2}
                maxLength={200}
                className={[CAJA, 'min-h-[5rem] py-e2'].join(' ')}
                placeholder={EJEMPLO_DE_NOTA}
                value={nota}
                onChange={(e) => {
                  setNota(e.target.value);
                }}
              />
            </Envoltorio>
            <Boton
              tono="principal"
              cargando={haciendo}
              onClick={() => {
                void hacer('cambiar_plato_de_la_mesa', {
                  linea_id: linea.id,
                  nota: nota.trim() === '' ? null : nota.trim(),
                });
              }}
            >
              Guardar la nota
            </Boton>
          </>
        )}

        {modo === 'otro' && <CambiarElPlato linea={linea} alCambiar={alCerrar} />}

        {modo === 'devolver' && (
          <>
            <Envoltorio
              id="motivo-de-vuelve"
              etiqueta="¿Qué le pasa?"
              ayuda="Vuelve a cocina arriba del todo, marcado VUELVE."
            >
              <input
                id="motivo-de-vuelve"
                className={CAJA}
                maxLength={200}
                placeholder="Más hecho, está frío…"
                value={motivo}
                onChange={(e) => {
                  setMotivo(e.target.value);
                }}
              />
            </Envoltorio>
            <Boton
              tono="principal"
              disabled={motivo.trim() === ''}
              cargando={haciendo}
              onClick={() => {
                void hacer('devolver_a_cocina', { linea_id: linea.id, motivo: motivo.trim() });
              }}
            >
              Devolver a cocina
            </Boton>
          </>
        )}

        {modo === 'quitar' && enCocina && (
          <>
            <PorQue
              motivos={MOTIVOS_DE_QUITAR}
              elegido={porQue}
              escrito={escrito}
              alElegir={setPorQue}
              alEscribir={setEscrito}
            />
            {deOtraMesa ? (
              <p className="era-de-otra-mesa">
                <i aria-hidden="true">
                  <IconoComiendo size={20} />
                </i>
                Apúntalo en la mesa buena
              </p>
            ) : linea.esMenu ? (
              pudieron.length > 0 && (
                <LaListaDeLoHecho
                  platos={pudieron}
                  hechas={hechas}
                  comoSeVen={comoSeVen}
                  alCambiar={setTocadas}
                />
              )
            ) : (
              siSePregunta(linea) === 'si' && (
                <CuantoEstabaHecho
                  cantidad={linea.cantidad}
                  hechas={deEntrada(linea)}
                  esBebida={linea.destino !== 'cocina'}
                  alElegir={(n) => {
                    setTocadas(new Map([[linea.id, n]]));
                  }}
                />
              )
            )}
          </>
        )}

        {fallo !== null && <ErrorEnCristiano error={fallo} />}
      </div>
    </Hoja>
  );
}

/** Cómo va el plato, en la cabecera: con su icono y su color. */
function ComoVa({ linea }: { readonly linea: LineaALaVista }) {
  const [Dibujo, texto, clase]: readonly [Icono, string, string] = linea.esMenu
    ? [IconoComiendo, 'Menú', '']
    : linea.esEnvio === true
      ? [IconoMoto, 'Se cobra con el pedido', '']
      : linea.salio
        ? [
            IconoHecho,
            linea.salioEn === null ? 'Salió' : `Salió a las ${laHora(linea.salioEn)}`,
            'salio',
          ]
        : linea.estado === 'en_marcha'
          ? [IconoModoCocina, 'En cocina', 'va']
          : linea.estado === 'en_la_barra'
            ? [IconoRefresco, 'En la barra', 'va']
            : linea.estado === 'en_espera'
              ? [IconoReloj, 'Espera a «Marchar»', 'espera']
              : [IconoReloj, 'Sin mandar', 'espera'];
  return (
    <span className={clase}>
      <Dibujo size={16} aria-hidden />
      {texto}
    </span>
  );
}

function Pestana({
  puesta,
  onClick,
  icono: Dibujo,
  quita = false,
  children,
}: {
  readonly puesta: boolean;
  readonly onClick: () => void;
  readonly icono: Icono;
  /** La que quita, en rojo. */
  readonly quita?: boolean;
  readonly children: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={puesta}
      onClick={onClick}
      className={quita ? 'quita' : ''}
    >
      <Dibujo size={17} aria-hidden />
      {children}
    </button>
  );
}

export function Contador({
  valor,
  alCambiar,
  etiqueta = 'Cuántos',
  minimo = 1,
}: {
  readonly valor: number;
  readonly alCambiar: (n: number) => void;
  readonly etiqueta?: string;
  readonly minimo?: number;
}) {
  return (
    <div className="flex items-center gap-e4">
      <span className="font-semibold">{etiqueta}</span>
      <div className="flex items-center gap-e2">
        <button
          type="button"
          aria-label="Uno menos"
          disabled={valor <= minimo}
          onClick={() => {
            alCambiar(Math.max(minimo, valor - 1));
          }}
          className="size-toque-cocina rounded-grande border border-borde bg-superficie text-seccion font-bold disabled:opacity-40"
        >
          −
        </button>
        <span
          className="min-w-[2ch] text-center text-seccion font-bold tabular-nums"
          aria-live="polite"
        >
          {valor}
        </span>
        <button
          type="button"
          aria-label="Uno más"
          onClick={() => {
            alCambiar(valor + 1);
          }}
          className="size-toque-cocina rounded-grande border border-borde bg-superficie text-seccion font-bold"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function ElegirPase({
  opciones,
  elegido,
  alElegir,
  etiqueta = 'Sale en el',
}: {
  readonly opciones: readonly number[];
  readonly elegido: number;
  readonly alElegir: (n: number) => void;
  readonly etiqueta?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-e2" role="group" aria-label={etiqueta}>
      <span className="font-semibold">{etiqueta}</span>
      {opciones.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={elegido === n}
          onClick={() => {
            alElegir(n);
          }}
          className={[
            'min-h-toque min-w-[3.5rem] rounded-medio px-e3 font-bold',
            elegido === n ? 'bg-texto text-superficie' : 'border border-borde bg-superficie',
          ].join(' ')}
        >
          {elPase(n)}
        </button>
      ))}
    </div>
  );
}
