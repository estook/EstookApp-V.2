import { useMemo, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MUCHO_FOOD_COST,
  QUE_ES_CADA_CUADRANTE,
  elPrecioQueHaceFalta,
  laCartaEnCuatro,
  type Cuadrante,
  type PeriodoDeNegocio,
} from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import { IconoCerrar, IconoCubiertos, IconoFlechaIzquierda } from '@estook/iconos';
import { Aviso, Boton, Cargando, EstadoVacio, PanelLateral } from '@estook/ui';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLaPista } from '../ganchos/usarLaPista.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { euros, eurosConCentimos } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { enCientoCorto, enNumero } from './delDinero.ts';
import { conQueSeCompara, elPeriodoEnCorto } from './elPeriodo.ts';
import { FotoDelPlato } from './FotoDelPlato.tsx';
import { Carril, Enlace, LosMandos, Pagina } from './piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';

/**
 * **Negocio › Platos** (0240 y 0242, con su maqueta aprobada el 28-dic): cada plato en su sitio según lo que se
 * vende y lo que deja, la lista entera y la ficha de cada uno al lado. Junta Información, «Por producto» y «Tu
 * carta en cuatro», que decían lo mismo en tres pantallas.
 *
 * Quien ve las ventas y no lleva Negocio (los jefes de sala y de cocina) la abre desde Jornadas (`volver`).
 */
interface UnPlato {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly bebida: boolean;
  readonly uds: number;
  readonly ventas: number;
  readonly margen: number | null;
  readonly margenPorUnidad: number | null;
  readonly foodCost: number | null;
  readonly foto: string | null;
}

interface LosPlatos {
  readonly periodo: PeriodoDeNegocio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly platos: readonly UnPlato[];
  readonly conMargen: boolean;
}

type Orden = 'uds' | 'menos' | 'ventas' | 'margen' | 'foodCost';

/** «Estrella», «Puzzle»: uno solo. */
const SU_NOMBRE = (cual: Cuadrante) => QUE_ES_CADA_CUADRANTE[cual].nombre.slice(0, -1);

export function Platos({ volver = false }: { readonly volver?: boolean }) {
  const { permisos } = usarSesion();
  const navegar = useNavigate();
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const ve = puedeVer(permisos, 'dato.ventas');
  const lectura = usarLectura<LosPlatos>('los_platos', elPeriodo.parametros, ve, true);
  const [busqueda, ponerBusqueda] = useSearchParams();
  const [elegido, setElegido] = useState<'comida' | 'bebida' | null>(null);
  const d = lectura.data;

  if (!ve) return <NoEsTuyo frase="Lo que se vende lo ve quien ve las ventas del local." />;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="lo que se vende" forma="cifra" alto lineas={5} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido leer lo que se vende">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }

  const abierto = d.platos.find((p) => p.id === busqueda.get('plato')) ?? null;
  // El cierre de caja no dice qué es comida y qué es bebida: va todo junto.
  const seSepara = d.platos.some((p) => p.bebida) && d.platos.some((p) => !p.bebida);
  const cual = elegido ?? (abierto?.bebida === true ? 'bebida' : 'comida');
  const vistos = seSepara ? d.platos.filter((p) => p.bebida === (cual === 'bebida')) : d.platos;
  const abrir = (id: string | null) => {
    const nuevos = new URLSearchParams(busqueda);
    if (id === null) nuevos.delete('plato');
    else nuevos.set('plato', id);
    ponerBusqueda(nuevos, { replace: true });
  };

  return (
    <Pagina
      mandos={
        <LosMandos
          conAnio
          periodo={d.periodo}
          titulo={elPeriodoEnCorto(d)}
          anteriorDel={d.anteriorDel}
          siguienteDel={d.siguienteDel}
          alElegir={elPeriodo.elegir}
          alIr={elPeriodo.irA}
        />
      }
    >
      {volver && (
        <div>
          <Boton
            tono="texto"
            icono={<IconoFlechaIzquierda size={18} />}
            onClick={() => {
              void navegar('/servicio/jornada');
            }}
          >
            Volver a Jornadas
          </Boton>
        </div>
      )}
      {d.origen === 'nada' ? (
        <EstadoVacio
          dibujo="platos"
          titulo="Todavía no hay ventas en este periodo"
          frase="Salen solas de las mesas de Estook TPV, o de tus cierres de caja."
          sinAccionPorque="Las ventas llegan del TPV o del cierre."
        />
      ) : (
        <LoVendido
          d={d}
          vistos={vistos}
          cual={seSepara ? cual : null}
          alElegir={setElegido}
          alAbrir={abrir}
        />
      )}
      <PanelLateral
        abierta={abierto !== null}
        alCerrar={() => {
          abrir(null);
        }}
        titulo={abierto?.nombre ?? ''}
        cabecera={
          abierto === null ? undefined : (
            <LaPortada
              plato={abierto}
              alCerrar={() => {
                abrir(null);
              }}
            />
          )
        }
      >
        {abierto !== null && <LaFicha key={abierto.id} plato={abierto} d={d} vistos={vistos} />}
      </PanelLateral>
    </Pagina>
  );
}

/** El cuadro de cada plato, comparado con los de su clase: la comida con la comida. */
const elCuadroDe = (platos: readonly UnPlato[]) =>
  laCartaEnCuatro(
    platos.map((p) => ({ id: p.id, uds: p.uds, margenPorUnidad: p.margenPorUnidad })),
  );

function LoVendido({
  d,
  vistos,
  cual,
  alElegir,
  alAbrir,
}: {
  readonly d: LosPlatos;
  readonly vistos: readonly UnPlato[];
  readonly cual: 'comida' | 'bebida' | null;
  readonly alElegir: (cual: 'comida' | 'bebida') => void;
  readonly alAbrir: (id: string) => void;
}) {
  const carta = useMemo(() => elCuadroDe(vistos), [vistos]);
  return (
    <>
      <div className="mandos">
        {cual !== null && (
          <Carril
            etiqueta="Qué se mira"
            opciones={[
              { valor: 'comida' as const, texto: 'Comida' },
              { valor: 'bebida' as const, texto: 'Bebida' },
            ]}
            valor={cual}
            alElegir={alElegir}
          />
        )}
        <span className="frente">
          Sin IVA.{' '}
          {d.origen === 'cierre'
            ? 'De tus cierres de caja: con Estook TPV sale también lo que deja cada plato.'
            : 'Pulsa un plato para ver su ficha.'}
        </span>
      </div>
      {d.conMargen && d.origen === 'tpv' && (
        <ElCuadro platos={vistos} carta={carta} alAbrir={alAbrir} />
      )}
      <TodosLosPlatos
        d={d}
        platos={vistos}
        cuadro={carta?.deCadaPlato ?? new Map()}
        alAbrir={alAbrir}
      />
    </>
  );
}

// ── Tu carta, plato a plato ──────────────────────────────────────────────────

const EN_CADA_ESQUINA: Readonly<Record<Cuadrante, string>> = {
  puzzle: 'Dejan mucho, salen poco',
  estrella: 'Dejan mucho y se venden mucho',
  perro: 'Ni dejan ni se venden',
  caballo: 'Se venden mucho, dejan poco',
};

function ElCuadro({
  platos,
  carta,
  alAbrir,
}: {
  readonly platos: readonly UnPlato[];
  readonly carta: ReturnType<typeof laCartaEnCuatro>;
  readonly alAbrir: (id: string) => void;
}) {
  const pista = usarLaPista();
  const conMargen = platos.flatMap((p) =>
    p.margenPorUnidad === null || p.uds <= 0 ? [] : [{ ...p, deja: p.margenPorUnidad }],
  );
  const maxUds = Math.max(1, carta?.corteDeUnidades ?? 0, ...conMargen.map((p) => p.uds)) * 1.12;
  const arriba = Math.max(1, carta?.corteDeMargen ?? 0, ...conMargen.map((p) => p.deja)) * 1.16;
  // Un plato que pierde dinero cabe dentro: el suelo baja hasta él.
  const abajo = Math.min(0, ...conMargen.map((p) => p.deja)) * 1.16;
  const x = (uds: number) => (100 * uds) / maxUds;
  const y = (deja: number) => (100 * (arriba - deja)) / (arriba - abajo);
  const cx = x(carta?.corteDeUnidades ?? 0);
  const cy = y(carta?.corteDeMargen ?? 0);
  const sitio: Readonly<Record<Cuadrante, CSSProperties>> = {
    puzzle: { left: 0, top: 0, width: `${String(cx)}%`, height: `${String(cy)}%` },
    estrella: { left: `${String(cx)}%`, top: 0, right: 0, height: `${String(cy)}%` },
    perro: { left: 0, top: `${String(cy)}%`, width: `${String(cx)}%`, bottom: 0 },
    caballo: { left: `${String(cx)}%`, top: `${String(cy)}%`, right: 0, bottom: 0 },
  };
  return (
    <section className="caja entra" aria-label="Tu carta, plato a plato">
      <header style={{ paddingBottom: 12 }}>
        <div>
          <h3>Tu carta, plato a plato</h3>
          <p>Cuanto más a la derecha, más se vende. Cuanto más arriba, más deja.</p>
        </div>
      </header>
      {carta === null ? (
        <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
          Hacen falta al menos cuatro platos vendidos con su escandallo para compararlos entre sí.
        </p>
      ) : (
        <div style={{ position: 'relative', paddingBottom: 20 }}>
          <span className="eje-y" aria-hidden>
            Lo que deja cada plato
          </span>
          <div className="cuatro">
            {(['puzzle', 'estrella', 'perro', 'caballo'] as const).map((c) => (
              <div key={c} className={`cuadrante ${c}`} style={sitio[c]}>
                <b>{QUE_ES_CADA_CUADRANTE[c].nombre}</b>
                {EN_CADA_ESQUINA[c]}
              </div>
            ))}
            {conMargen.map((p, i) => {
              const suPista = pista.de({
                titulo: p.nombre,
                filas: [
                  { que: 'Vendidos', cuanto: enNumero(p.uds) },
                  { que: 'Deja cada uno', cuanto: eurosConCentimos(p.deja) },
                  { que: 'Ha dejado', cuanto: euros(p.margen ?? 0) },
                ],
              });
              return (
                <button
                  key={p.id}
                  type="button"
                  className="bola"
                  style={
                    {
                      '--i': Math.min(i, 24),
                      left: `${x(p.uds).toFixed(1)}%`,
                      top: `${y(p.deja).toFixed(1)}%`,
                    } as CSSProperties
                  }
                  {...suPista}
                  role={undefined}
                  aria-label={p.nombre}
                  onClick={() => {
                    alAbrir(p.id);
                  }}
                >
                  <FotoDelPlato foto={p.foto} />
                  {i < 14 && <span>{enUnaPalabra(p.nombre)}</span>}
                </button>
              );
            })}
          </div>
          <p className="eje-x" aria-hidden>
            Los que se han vendido
          </p>
        </div>
      )}
      {pista.dibujo}
    </section>
  );
}

/** «Croquetas», y «Pizza marg.» no: la primera palabra que no es de las que se repiten. */
const enUnaPalabra = (nombre: string) => {
  const palabras = nombre.split(' ');
  const primera = palabras[0] ?? nombre;
  return /^(pizza|tarta|copa|ensalada|plato|ración|media)$/i.test(primera) && palabras.length > 1
    ? (palabras.filter((p) => p.length > 2)[1] ?? primera)
    : primera;
};

// ── Todos los platos ─────────────────────────────────────────────────────────

function TodosLosPlatos({
  d,
  platos,
  cuadro,
  alAbrir,
}: {
  readonly d: LosPlatos;
  readonly platos: readonly UnPlato[];
  readonly cuadro: ReadonlyMap<string, Cuadrante>;
  readonly alAbrir: (id: string) => void;
}) {
  const [orden, setOrden] = useState<Orden>('uds');
  const conMargen = d.conMargen && platos.some((p) => p.margen !== null);
  const lista = [...platos].sort((a, b) => {
    const nada = -Infinity;
    if (orden === 'menos') return a.uds - b.uds;
    if (orden === 'ventas') return b.ventas - a.ventas;
    if (orden === 'margen') return (b.margen ?? nada) - (a.margen ?? nada);
    if (orden === 'foodCost') return (b.foodCost ?? nada) - (a.foodCost ?? nada);
    return b.uds - a.uds;
  });
  const conEscandallo = platos.filter((p) => p.margen !== null);
  const sin = platos.filter((p) => p.margen === null && p.ventas > 0).length;
  const haDejado = conEscandallo.reduce((s, p) => s + (p.margen ?? 0), 0);
  const seAbre = d.origen === 'tpv';
  return (
    <section
      className="caja entra"
      style={{ '--i': 1 } as CSSProperties}
      aria-label="Todos los platos"
    >
      <header style={{ paddingBottom: 12 }}>
        <h3>Todos los platos</h3>
        <Carril
          etiqueta="Orden"
          opciones={[
            { valor: 'uds' as const, texto: 'Más vendidos' },
            { valor: 'menos' as const, texto: 'Menos vendidos' },
            { valor: 'ventas' as const, texto: 'Más ventas' },
            ...(conMargen
              ? [
                  { valor: 'margen' as const, texto: 'Más dejan' },
                  { valor: 'foodCost' as const, texto: 'Más food cost' },
                ]
              : []),
          ]}
          valor={orden}
          alElegir={setOrden}
        />
      </header>
      <table className="datos platos">
        <thead>
          <tr>
            <th>Plato</th>
            <th>Vendidos</th>
            <th className={conMargen ? 'no-tableta' : undefined}>Ventas</th>
            {conMargen && (
              <>
                <th className="no-estrecha">Food cost</th>
                <th>Deja cada uno</th>
                <th>Ha dejado</th>
                <th>Tipo</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {lista.map((p) => {
            const suyo = cuadro.get(p.id);
            const mucho = (p.foodCost ?? 0) > MUCHO_FOOD_COST;
            return (
              <tr
                key={p.id}
                {...(seAbre
                  ? {
                      'data-abre': '',
                      tabIndex: 0,
                      onClick: () => {
                        alAbrir(p.id);
                      },
                      onKeyDown: (e: { readonly key: string }) => {
                        if (e.key === 'Enter') alAbrir(p.id);
                      },
                    }
                  : {})}
              >
                <td>
                  <span className="plato">
                    <FotoDelPlato foto={p.foto} />
                    <span style={{ minWidth: 0 }}>
                      <b>{p.nombre}</b>
                      <small>
                        <span className="no-movil">
                          {p.seccion ??
                            (d.origen === 'cierre' ? 'Del cierre de caja' : 'Sin sección')}
                        </span>
                        <span className="solo-movil">
                          {enNumero(p.uds)} vendidos
                          {p.margenPorUnidad === null
                            ? ''
                            : ` · deja ${eurosConCentimos(p.margenPorUnidad)}`}
                        </span>
                      </small>
                    </span>
                  </span>
                </td>
                <td className="no">{enNumero(p.uds)}</td>
                <td className={conMargen ? 'no no-tableta' : undefined}>{euros(p.ventas)}</td>
                {conMargen && (
                  <>
                    <td className="no no-estrecha">
                      {p.foodCost === null ? (
                        '–'
                      ) : mucho ? (
                        <span className="cambio mal">{enCientoCorto(deEntero(p.foodCost))}</span>
                      ) : (
                        enCientoCorto(deEntero(p.foodCost))
                      )}
                    </td>
                    <td className="no">
                      {p.margenPorUnidad === null ? '–' : eurosConCentimos(p.margenPorUnidad)}
                    </td>
                    <td>
                      <b>{p.margen === null ? '–' : euros(p.margen)}</b>
                    </td>
                    <td>
                      <span className={`etiqueta-cuadro ${suyo ?? 'perro'}`}>
                        {suyo === undefined
                          ? p.margen === null
                            ? 'Sin escandallo'
                            : '–'
                          : SU_NOMBRE(suyo)}
                      </span>
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {(conMargen || sin > 0) && d.origen === 'tpv' && d.conMargen && (
        <p className="sub al-pie">
          {conEscandallo.length > 0 &&
            `${conEscandallo.length === 1 ? 'Este ha dejado' : `Estos ${enNumero(conEscandallo.length)} han dejado`} ${euros(haDejado)}. `}
          {sin > 0 && (
            <>
              {sin === 1
                ? 'Hay 1 plato sin escandallo: no se sabe lo que deja. '
                : `Hay ${enNumero(sin)} platos sin escandallo: no se sabe lo que dejan. `}
              <Enlace ir="/escandallos/escandallos">Hacer su escandallo</Enlace>
            </>
          )}
        </p>
      )}
      <PorSecciones platos={platos} />
    </section>
  );
}

const deEntero = (n: number) => Number(n.toFixed(0));

/** Lo vendido por secciones, plegado: estaba en Información y se mira de vez en cuando. */
function PorSecciones({ platos }: { readonly platos: readonly UnPlato[] }) {
  const juntas = new Map<string, number>();
  for (const p of platos) {
    if (p.seccion === null) continue;
    juntas.set(p.seccion, (juntas.get(p.seccion) ?? 0) + p.ventas);
  }
  const lista = [...juntas].sort((a, b) => b[1] - a[1]);
  if (lista.length < 2) return null;
  const mayor = Math.max(1, lista[0]?.[1] ?? 1);
  const todo = Math.max(
    1,
    platos.reduce((s, p) => s + p.ventas, 0),
  );
  return (
    <details className="por-secciones">
      <summary>Lo vendido por secciones</summary>
      <div className="compras" style={{ '--cuantos': 4 } as CSSProperties}>
        {lista.map(([nombre, ventas]) => (
          <div key={nombre} className="meta">
            <div className="linea">
              <span>{nombre}</span>
              <span>
                {euros(ventas)} · {enCientoCorto(deEntero((100 * ventas) / todo))}
              </span>
            </div>
            <div className="via" aria-hidden>
              <i
                style={
                  {
                    '--p': 'var(--caja)',
                    width: `${((100 * ventas) / mayor).toFixed(0)}%`,
                  } as CSSProperties
                }
              />
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

// ── La ficha de un plato ─────────────────────────────────────────────────────

interface LoDeSuFicha {
  readonly precio: number | null;
  readonly iva: number | null;
  readonly udsAntes: number;
  readonly subida: {
    readonly producto: string;
    readonly variacion: string;
    readonly deCuantoACuanto: string;
    readonly plato: {
      readonly cuesta: number;
      readonly dejaba: number;
      readonly deja: number;
    } | null;
  } | null;
}

const esDeLaCarta = (id: string) => /^[0-9a-f-]{36}$/.test(id);

function usarSuFicha(plato: UnPlato) {
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  return usarLectura<LoDeSuFicha>(
    'la_ficha_de_un_plato',
    { ...elPeriodo.parametros, plato_id: plato.id },
    esDeLaCarta(plato.id),
  );
}

function LaPortada({
  plato,
  alCerrar,
}: {
  readonly plato: UnPlato;
  readonly alCerrar: () => void;
}) {
  const precio = usarSuFicha(plato).data?.precio ?? null;
  return (
    <div className="syn">
      <div className="portada">
        {plato.foto === null ? (
          <span className="foto sin-foto" aria-hidden>
            <IconoCubiertos size={44} />
          </span>
        ) : (
          <img src={plato.foto} alt="" />
        )}
        <h3>
          {plato.nombre}
          <small>
            {[plato.seccion, precio === null ? null : `${eurosConCentimos(precio)} en la carta`]
              .filter((x) => x !== null)
              .join(' · ')}
          </small>
        </h3>
        <button type="button" className="cerrar" aria-label="Cerrar" onClick={alCerrar}>
          <IconoCerrar size={20} />
        </button>
      </div>
    </div>
  );
}

function LaFicha({
  plato: p,
  d,
  vistos,
}: {
  readonly plato: UnPlato;
  readonly d: LosPlatos;
  readonly vistos: readonly UnPlato[];
}) {
  const { permisos } = usarSesion();
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const suya = usarSuFicha(p).data;
  const cuadro = elCuadroDe(vistos)?.deCadaPlato.get(p.id);
  const neto = p.uds > 0 ? p.ventas / p.uds : 0;
  const deja = p.margenPorUnidad;
  const cuesta = deja === null ? null : neto - deja;
  const parteQueDeja =
    deja === null || neto <= 0 ? 0 : Math.min(100, Math.max(0, (100 * deja) / neto));
  return (
    <div className="syn">
      <div className="de-la-ficha" style={{ gap: 18 }}>
        <div className="cuadre">
          {(
            [
              ['Vendidos', enNumero(p.uds)],
              ['Deja', deja === null ? '–' : eurosConCentimos(deja)],
              ['Food cost', p.foodCost === null ? '–' : enCientoCorto(deEntero(p.foodCost))],
            ] as const
          ).map(([que, cuanto]) => (
            <div key={que}>
              <small>{que}</small>
              <b>{cuanto}</b>
            </div>
          ))}
        </div>
        {deja !== null && cuesta !== null && (
          <div>
            <h3>De los {eurosConCentimos(neto)} sin IVA</h3>
            <div
              className="canal"
              style={{ padding: '12px 0 0', '--p': 'var(--queda)' } as CSSProperties}
            >
              <div className="parte" aria-hidden>
                <i style={{ width: `${parteQueDeja.toFixed(0)}%` }} />
                <i style={{ flex: 1, background: 'var(--genero)' }} />
              </div>
            </div>
            <div className="leyenda" style={{ marginTop: 10 }}>
              <span>
                <i className="punto" style={{ '--p': 'var(--queda)' } as CSSProperties} />
                Deja {eurosConCentimos(deja)}
              </span>
              <span>
                <i className="punto" style={{ '--p': 'var(--genero)' } as CSSProperties} />
                Cuesta {eurosConCentimos(cuesta)}
              </span>
            </div>
          </div>
        )}
        {cuadro !== undefined && (
          <div className="mensaje">
            <span className={`etiqueta-cuadro ${cuadro}`}>{SU_NOMBRE(cuadro)}</span>
            <ElConsejo cual={cuadro} />
          </div>
        )}
        <ACuanto p={p} suya={suya} />
        {deja === null && (
          <p className="sub">Sin su escandallo no se sabe lo que cuesta ni lo que deja.</p>
        )}
        {suya !== undefined && suya.udsAntes > 0 && (
          <p className="sub">
            {comoVa(
              p.uds,
              suya.udsAntes,
              conQueSeCompara(d.periodo, 'antes', elPeriodoDeAntes(d)),
              elPeriodo.periodo,
            )}
          </p>
        )}
        {esDeLaCarta(p.id) && puedeVer(permisos, 'app.escandallos') && (
          <div>
            <Enlace ir={`/escandallos/escandallos?plato=${p.id}`}>
              {deja === null ? 'Hacer su escandallo' : 'Abrir su escandallo'}
            </Enlace>
          </div>
        )}
      </div>
    </div>
  );
}

/** El día en que empezó el periodo de antes: solo hace falta para nombrarlo. */
const elPeriodoDeAntes = (d: LosPlatos) => d.anteriorDel;

function comoVa(ahora: number, antes: number, frente: string, periodo: PeriodoDeNegocio): string {
  const x = deEntero((ahora / antes - 1) * 100);
  const frenteA = frente.startsWith('el ') ? frente : `${periodo === 'mes' ? 'en ' : ''}${frente}`;
  return x === 0
    ? `Se vende igual que ${frenteA}.`
    : `Se vende un ${enNumero(Math.abs(x))} % ${x > 0 ? 'más' : 'menos'} que ${frenteA}.`;
}

/** Lo que es en negrita y lo que conviene hacer debajo. */
function ElConsejo({ cual }: { readonly cual: Cuadrante }) {
  const [primera = '', ...resto] = QUE_ES_CADA_CUADRANTE[cual].queHacer.split('. ');
  return (
    <>
      <p style={{ marginTop: 10, fontWeight: 600 }}>{primera.replace(/\.$/, '')}.</p>
      <p className="sub">{resto.join('. ')}</p>
    </>
  );
}

/** Si le ha subido el género, o se lleva mucho: a cuánto habría que tenerlo. Lo decide el local. */
function ACuanto({ p, suya }: { readonly p: UnPlato; readonly suya: LoDeSuFicha | undefined }) {
  if (suya === undefined || suya.iva === null || suya.precio === null) return null;
  const { subida } = suya;
  if (subida?.plato != null) {
    const { cuesta, dejaba } = subida.plato;
    const meta = elPrecioQueHaceFalta(cuesta, { deje: dejaba }, suya.iva);
    return (
      <div className="mensaje ojo">
        <p style={{ fontWeight: 600 }}>
          {subida.producto} ha pasado de {subida.deCuantoACuanto}
        </p>
        <p className="sub">
          {meta <= suya.precio
            ? `Ahora deja ${eurosConCentimos(subida.plato.deja)}; antes, ${eurosConCentimos(dejaba)}.`
            : `Para que vuelva a dejar ${eurosConCentimos(dejaba)}, tendría que estar a ${eurosConCentimos(meta)} en la carta.`}
        </p>
      </div>
    );
  }
  if (p.foodCost === null || p.foodCost <= MUCHO_FOOD_COST || p.margenPorUnidad === null)
    return null;
  const cuesta = p.ventas / p.uds - p.margenPorUnidad;
  const meta = elPrecioQueHaceFalta(cuesta, 'food_cost', suya.iva);
  return meta <= suya.precio ? null : (
    <div className="mensaje ojo">
      <p style={{ fontWeight: 600 }}>Se lleva mucho género</p>
      <p className="sub">
        Para que el género no pase del {MUCHO_FOOD_COST} %, tendría que estar a{' '}
        {eurosConCentimos(meta)} en la carta.
      </p>
    </div>
  );
}
