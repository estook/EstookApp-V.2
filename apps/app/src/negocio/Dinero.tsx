import { useEffect, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { LasHorasFuertes, ParteDelDinero } from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import { IconoFlechaAbajo, IconoAdelante } from '@estook/iconos';
import { Aviso, Cargando, clases } from '@estook/ui';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLaPista } from '../ganchos/usarLaPista.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { euros, eurosConCentimos } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { DeQueSeCompone, ElResumen, LoQueQuedaPorDentro } from './contratoDelDinero.ts';
import {
  CANALES,
  conMayuscula,
  deLoVendido,
  enCiento,
  enNumero,
  hayVentasQueDibujar,
  lasColumnasDe,
  lasLineas,
  queCuenta,
  type UnaLineaDelDinero,
} from './delDinero.ts';
import { conQueSeCompara, elDiaDeLaSemana, elMesCorto, elPeriodoEnCorto } from './elPeriodo.ts';
import { GastosFijos } from './GastosFijos.tsx';
import { LaLeyendaDeLosCanales, LasColumnas } from './graficas.tsx';
import { Caja, Cambio, Cuenta, Enlace, Frente, LosMandos, Pagina, UnaCifra } from './piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';
import { LosQueFaltan } from './Resumen.tsx';

/**
 * **Negocio › Dinero** (0240 y 0242, con su maqueta aprobada el 28-dic): de lo vendido a lo que queda, y las
 * ventas. Los cobros y los tickets son otras dos vistas del mismo sitio. Todo sin IVA y antes de impuestos.
 *
 * Las dos vistas leen lo mismo que el Resumen (`el_resumen`): no pueden decir otra cifra.
 */
export function Dinero({ vista }: { readonly vista: 'lo-que-queda' | 'ventas' }) {
  const { permisos } = usarSesion();
  const ve = puedeVer(permisos, 'dato.ventas');
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<ElResumen>(
    'el_resumen',
    { ...elPeriodo.parametros, con: elPeriodo.con },
    ve,
    true,
  );
  const d = lectura.data;
  if (!ve) return <NoEsTuyo frase="El dinero del local lo ve quien ve sus ventas." />;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="el dinero" forma="cifra" alto lineas={6} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido leer el dinero">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }
  const frente = conQueSeCompara(d.periodo, elPeriodo.con, d.antesDesde);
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
      <Frente
        periodo={d.periodo}
        con={elPeriodo.con}
        frenteA={frente}
        enCurso={d.enCurso}
        alComparar={elPeriodo.comparar}
      />
      {d.faltan.length > 0 && <LosQueFaltan dias={d.faltan} />}
      {vista === 'ventas' ? (
        <LasVentas d={d} frente={frente} />
      ) : (
        <LoQueQueda d={d} frente={frente} />
      )}
    </Pagina>
  );
}

// ── Lo que queda ─────────────────────────────────────────────────────────────

const QUE_ES: Readonly<Record<ParteDelDinero, string>> = {
  genero: 'Lo que cuesta la comida y la bebida vendidas',
  merma: 'Lo que se tira',
  personal: 'Las horas fichadas, con la Seguridad Social',
  plataformas: 'Lo que se quedan de cada pedido',
  fijos: 'Alquiler, luz, seguros…',
};

const DE_DONDE: Readonly<Record<Exclude<ParteDelDinero, 'fijos'>, string>> = {
  genero: 'Sale de tus escandallos y de lo que se ha vendido.',
  merma: 'Sale de las mermas que apunta la cocina.',
  personal: 'Sale de las horas fichadas y de lo que cuesta cada persona.',
  plataformas: 'Sale de la comisión y el envase que pusiste en cada plataforma.',
};

function LoQueQueda({ d, frente }: { readonly d: ElResumen; readonly frente: string }) {
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const dentro = usarLectura<LoQueQuedaPorDentro>('lo_que_queda', elPeriodo.parametros, true, true);
  const [conFijos, setConFijos] = useState(false);
  return (
    <>
      <LaCascada
        d={d}
        frente={frente}
        alPonerFijos={() => {
          setConFijos(true);
        }}
      />
      {dentro.data === undefined ? (
        dentro.isPending ? (
          <Cargando que="lo que ha quedado cada mes" lineas={4} />
        ) : (
          <Aviso tono="mal" titulo="No se ha podido leer lo de cada mes">
            Vuelve a intentarlo en un momento.
          </Aviso>
        )
      ) : (
        <div className="rejas">
          {dentro.data.necesitas !== null && <LoQueNecesitas l={dentro.data} d={d} />}
          {dentro.data.meses.some((m) => m.queda !== null) && (
            <CadaMes l={dentro.data} ancho={dentro.data.necesitas === null} />
          )}
          {dentro.data.compras !== null && dentro.data.compras.total > 0 && (
            <LoComprado compras={dentro.data.compras} />
          )}
        </div>
      )}
      {conFijos && (
        <GastosFijos
          alCerrar={() => {
            setConFijos(false);
          }}
        />
      )}
    </>
  );
}

function LaCascada({
  d,
  frente,
  alPonerFijos,
}: {
  readonly d: ElResumen;
  readonly frente: string;
  readonly alPonerFijos: () => void;
}) {
  const [busqueda, ponerBusqueda] = useSearchParams();
  const abierta = busqueda.get('abre');
  const lineas = lasLineas(d);
  const { falta } = queCuenta(d);
  // Al llegar desde el Resumen con una parte pedida, se baja hasta ella.
  useEffect(() => {
    if (abierta === null) return;
    document.getElementById(`parte-${abierta}`)?.scrollIntoView({ block: 'nearest' });
  }, [abierta]);
  const abrir = (id: string) => {
    const nuevos = new URLSearchParams(busqueda);
    if (abierta === id) nuevos.delete('abre');
    else nuevos.set('abre', id);
    ponerBusqueda(nuevos, { replace: true });
  };
  let queda = 100;
  return (
    <section className="caja entra" aria-label="De lo vendido a lo que queda">
      <header style={{ paddingBottom: 14 }}>
        <div>
          <h3>De lo vendido a lo que queda</h3>
          <p>Pulsa una línea para ver de qué se compone.</p>
        </div>
      </header>
      <div className="cascada">
        <div>
          <div className="linea">
            <b>Vendido</b>
            <span className="via" aria-hidden>
              <i
                style={{ '--i': 0, '--p': 'var(--caja)', left: 0, width: '100%' } as CSSProperties}
              />
            </span>
            <span className="eur">{euros(d.ahora.vendido)}</span>
            <span className="pct">100 %</span>
            <span />
          </div>
        </div>
        {lineas.map((l, i) => {
          const ancho = d.ahora.vendido <= 0 ? 0 : (100 * Math.abs(l.valor)) / d.ahora.vendido;
          const alFinal = l.id === 'queda';
          if (!alFinal) queda -= ancho;
          const cabe = Math.min(100, ancho);
          return (
            <UnaLinea
              key={l.id}
              l={l}
              d={d}
              frente={frente}
              orden={i + 1}
              izquierda={alFinal ? 0 : Math.max(0, queda)}
              ancho={alFinal ? cabe : Math.min(cabe, 100 - Math.max(0, queda))}
              abierta={abierta === l.id}
              alAbrir={() => {
                abrir(l.id);
              }}
              alPonerFijos={alPonerFijos}
            />
          );
        })}
      </div>
      {(falta !== null || d.ahora.fijos === null) && (
        <p className="sub al-pie">
          {falta}{' '}
          {!d.fijos.puestos && d.fijos.puedePonerlos && (
            <button type="button" className="enlace" onClick={alPonerFijos}>
              Poner los gastos fijos
              <IconoAdelante size={16} />
            </button>
          )}
        </p>
      )}
    </section>
  );
}

function UnaLinea({
  l,
  d,
  frente,
  orden,
  izquierda,
  ancho,
  abierta,
  alAbrir,
  alPonerFijos,
}: {
  readonly l: UnaLineaDelDinero;
  readonly d: ElResumen;
  readonly frente: string;
  readonly orden: number;
  readonly izquierda: number;
  readonly ancho: number;
  readonly abierta: boolean;
  readonly alAbrir: () => void;
  readonly alPonerFijos: () => void;
}) {
  const de = deLoVendido(d.ahora, l.valor);
  const dibujo = (
    <>
      <b>
        {l.nombre}
        <small>{l.id === 'queda' ? 'Antes de impuestos' : QUE_ES[l.id]}</small>
      </b>
      <span className="via" aria-hidden>
        <i
          style={
            {
              '--i': orden,
              '--p': l.valor < 0 ? 'var(--mal)' : `var(--${l.id})`,
              left: `${izquierda.toFixed(1)}%`,
              width: `${Math.max(0.6, ancho).toFixed(1)}%`,
            } as CSSProperties
          }
        />
        {l.id !== 'queda' && <u style={{ left: `${izquierda.toFixed(1)}%` }} />}
      </span>
      <span className="eur">
        {l.id === 'queda' ? '' : '−'}
        {euros(l.valor)}
      </span>
      <span className="pct">{de === null ? '–' : enCiento(de)}</span>
    </>
  );
  if (l.id === 'queda') {
    return (
      <div>
        <div className={clases('linea', 'total', l.valor < 0 && 'en-rojo')}>
          {dibujo}
          <span />
        </div>
      </div>
    );
  }
  return (
    <div id={`parte-${l.id}`}>
      <button type="button" aria-expanded={abierta} onClick={alAbrir}>
        {dibujo}
        <span className="flecha">
          <IconoFlechaAbajo size={18} />
        </span>
      </button>
      {abierta && (
        <ElDetalle parte={l.id} l={l} d={d} frente={frente} alPonerFijos={alPonerFijos} />
      )}
    </div>
  );
}

function ElDetalle({
  parte,
  l,
  d,
  frente,
  alPonerFijos,
}: {
  readonly parte: ParteDelDinero;
  readonly l: UnaLineaDelDinero;
  readonly d: ElResumen;
  readonly frente: string;
  readonly alPonerFijos: () => void;
}) {
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<DeQueSeCompone>('de_que_se_compone', {
    ...elPeriodo.parametros,
    parte,
  });
  const lineas = lectura.data?.lineas ?? [];
  const sinEscandallo = lectura.data?.sinEscandallo ?? 0;
  return (
    <div className="detalle">
      {lectura.isPending && <p>Un momento…</p>}
      {lectura.isError && <p>No se ha podido leer. Vuelve a intentarlo en un momento.</p>}
      {lineas.map((x) => (
        <div key={x.nombre}>
          <span>{x.nombre}</span>
          <b>
            {euros(x.importe)}
            {parte === 'fijos' ? ' al mes' : ''}
          </b>
        </div>
      ))}
      {lectura.data !== undefined && lineas.length === 0 && <p>Nada en este periodo.</p>}
      {parte === 'fijos' ? (
        <p>
          Los pones tú una vez y se reparten por días.{' '}
          {d.fijos.puedePonerlos && (
            <button type="button" className="enlace" onClick={alPonerFijos}>
              Cambiar los gastos fijos
              <IconoAdelante size={16} />
            </button>
          )}
        </p>
      ) : (
        <p>
          {l.antes === null ? '' : `${conMayuscula(frente)}: ${enCiento(l.antes)} de lo vendido. `}
          {DE_DONDE[parte]}
          {parte === 'personal' &&
            d.ahora.sinSueldo > 0 &&
            ` Falta el sueldo de ${enNumero(d.ahora.sinSueldo)}.`}{' '}
          {parte === 'genero' && sinEscandallo > 0 && (
            <>
              {sinEscandallo === 1
                ? 'Falta el de un plato sin escandallo.'
                : `Falta el de ${enNumero(sinEscandallo)} platos sin escandallo.`}{' '}
              <Enlace ir="/escandallos/escandallos">Hacerlos</Enlace>
            </>
          )}
          {parte === 'personal' && <Enlace ir="/negocio/personal">Ver el personal</Enlace>}
          {parte === 'merma' && <Enlace ir="/almacen/mermas">Ver las mermas</Enlace>}
        </p>
      )}
    </div>
  );
}

function LoQueNecesitas({ l, d }: { readonly l: LoQueQuedaPorDentro; readonly d: ElResumen }) {
  const n = l.necesitas;
  if (n === null) return null;
  const mesEntero = l.periodo === 'mes' && l.enCurso;
  const cubierto = n.llevas >= n.punto;
  const costes = [
    ...((d.ahora.genero ?? 0) > 0 ? ['el género'] : []),
    ...((d.ahora.personal ?? 0) > 0 ? ['el personal'] : []),
    ...(n.conFijos ? ['los gastos fijos'] : []),
  ];
  const lista =
    costes.length < 2
      ? (costes[0] ?? 'los gastos')
      : `${costes.slice(0, -1).join(', ')} y ${costes.at(-1) ?? ''}`;
  return (
    <section
      className="caja relleno c5 entra"
      style={{ '--i': 1 } as CSSProperties}
      aria-label="Lo que necesitas vender"
    >
      <h3>Lo que necesitas vender</h3>
      <p className="sub">
        Para pagar {lista}
        {mesEntero ? ' del mes entero' : ''}.
      </p>
      <p className="nota-gorda" style={{ margin: '16px 0 4px' }}>
        <b style={{ fontSize: 38 }}>
          <Cuenta valor={n.punto} como={euros} />
        </b>
      </p>
      <div className="meta">
        {/* La raya, siempre a cuatro quintos: es lo que hay que vender. */}
        <div className="via gruesa" aria-hidden>
          <i
            style={
              {
                '--p':
                  'linear-gradient(90deg, color-mix(in srgb, var(--caja) 70%, #fff), var(--caja))',
                width: `${Math.min(100, (80 * n.llevas) / n.punto).toFixed(1)}%`,
              } as CSSProperties
            }
          />
          <u style={{ left: '80%' }} />
        </div>
        <div className="pie">
          <span>Llevas {euros(n.llevas)}</span>
          <span>Cubierto en {euros(n.punto)}</span>
        </div>
      </div>
      <p style={{ marginTop: 14, fontWeight: 600 }}>
        {!cubierto
          ? `Faltan ${euros(n.punto - n.llevas)} para cubrirlo.`
          : n.cubiertoEl === null
            ? 'Cubierto. Lo vendido de más ya deja dinero.'
            : `Cubierto desde el día ${String(Number(n.cubiertoEl.slice(8)))}. Lo vendido después ya deja dinero.`}
      </p>
    </section>
  );
}

function CadaMes({ l, ancho }: { readonly l: LoQueQuedaPorDentro; readonly ancho: boolean }) {
  const pista = usarLaPista();
  const valores = l.meses.map((m) => m.queda ?? 0);
  const arriba = Math.max(0, ...valores) * 1.1 || 1;
  // Un mes que perdió baja de la línea: el dibujo deja sitio para él.
  const abajo = Math.min(0, ...valores) * 1.1;
  const todo = arriba - abajo;
  const cero = (100 * arriba) / todo;
  const largo = (dia: string) =>
    conMayuscula(
      new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC', month: 'long' }),
    );
  return (
    <section
      className={clases('caja relleno entra', ancho ? 'c12' : 'c7')}
      style={{ '--i': 2 } as CSSProperties}
      aria-label="Lo que ha quedado cada mes"
    >
      <h3>Lo que ha quedado cada mes</h3>
      <p className="sub">
        {l.meses[0]?.desde.slice(0, 4)}, antes de impuestos.
        {l.media === null ? '' : ` La raya es la media: ${euros(l.media)}.`}
      </p>
      <div className="columnas" style={{ gridTemplateColumns: 'minmax(0,1fr)', marginTop: 20 }}>
        <div className="plano" style={{ height: 170 }}>
          <div className="barras">
            {l.meses.map((m, i) => (
              <div
                key={m.desde}
                className="dia"
                {...pista.de({
                  titulo: `${largo(m.desde)}${m.enCurso ? ', hasta hoy' : ''}`,
                  filas:
                    m.queda === null
                      ? [{ que: m.desde > l.hoy ? 'Aún no ha llegado' : 'Sin ventas', cuanto: '' }]
                      : [
                          { que: 'Vendido', cuanto: euros(m.vendido) },
                          {
                            que: m.queda < 0 ? 'Faltó' : 'Quedó',
                            cuanto: euros(Math.abs(m.queda)),
                            color: m.queda < 0 ? 'var(--mal)' : 'var(--queda)',
                          },
                          ...(m.vendido > 0 && m.queda > 0
                            ? [
                                {
                                  que: 'De cada 100 €',
                                  cuanto: `${enNumero((100 * m.queda) / m.vendido)} €`,
                                },
                              ]
                            : []),
                        ],
                })}
              >
                {m.queda !== null && m.queda !== 0 && (
                  <span
                    className="pila de-mes"
                    style={
                      {
                        '--i': i * 2,
                        top: m.queda > 0 ? 'auto' : `${cero.toFixed(1)}%`,
                        bottom: m.queda > 0 ? `${(100 - cero).toFixed(1)}%` : 'auto',
                        height: `${((100 * Math.abs(m.queda)) / todo).toFixed(1)}%`,
                      } as CSSProperties
                    }
                  >
                    <i
                      style={
                        {
                          '--p': m.queda < 0 ? 'var(--mal)' : 'var(--queda)',
                          opacity: m.enCurso ? 1 : 0.62,
                          height: '100%',
                        } as CSSProperties
                      }
                    />
                  </span>
                )}
              </div>
            ))}
          </div>
          {l.media !== null && l.media > 0 && (
            <hr
              className="la-media"
              style={{ top: `${((100 * (arriba - l.media)) / todo).toFixed(1)}%` }}
            />
          )}
        </div>
        <div className="pies" style={{ gridColumn: 1 }}>
          {l.meses.map((m) => (
            <span key={m.desde}>{elMesCorto(m.desde)}</span>
          ))}
        </div>
      </div>
      {pista.dibujo}
    </section>
  );
}

function LoComprado({
  compras: c,
}: {
  readonly compras: NonNullable<LoQueQuedaPorDentro['compras']>;
}) {
  const { permisos } = usarSesion();
  const resto = c.total - c.vendido - c.tirado;
  const mayor = Math.max(1, ...c.proveedores.map((p) => p.importe));
  return (
    <Caja
      titulo="Lo que has comprado"
      debajo={`${euros(c.total)} en género: ${euros(c.vendido)} se han vendido, ${euros(c.tirado)} se han tirado y ${
        resto >= 0
          ? `${euros(resto)} siguen en el almacén.`
          : `${euros(-resto)} han salido de lo que ya había en el almacén.`
      }`}
      orden={3}
      {...(puedeVer(permisos, 'app.almacen')
        ? { derecha: <Enlace ir="/almacen/compras/pedidos">Ver las compras</Enlace> }
        : {})}
    >
      <div
        className="relleno compras"
        style={{ '--cuantos': Math.max(3, c.proveedores.length) } as CSSProperties}
      >
        {c.proveedores.map((p) => (
          <div key={p.nombre} className="meta">
            <div className="linea">
              <span>{p.nombre}</span>
              <span>{euros(p.importe)}</span>
            </div>
            <div className="via" aria-hidden>
              <i
                style={
                  {
                    '--p': 'var(--genero)',
                    width: `${((100 * p.importe) / mayor).toFixed(0)}%`,
                  } as CSSProperties
                }
              />
            </div>
          </div>
        ))}
      </div>
    </Caja>
  );
}

// ── Las ventas ───────────────────────────────────────────────────────────────

function LasVentas({ d, frente }: { readonly d: ElResumen; readonly frente: string }) {
  const { ahora, antes } = d;
  const alAno = d.periodo === 'anio';
  const marca = alAno
    ? conMayuscula(conQueSeCompara(d.periodo, 'antes', d.antesDesde))
    : 'Lo normal ese día';
  const columnas = lasColumnasDe(d);
  const una = (que: string, cuanto: number | null, deAntes: number | null, como: typeof euros) => (
    <UnaCifra que={que} debajo={<Cambio ahora={cuanto} antes={deAntes} frente={frente} />}>
      {cuanto === null ? '–' : <Cuenta valor={cuanto} como={como} />}
    </UnaCifra>
  );
  const hayPersonas = ahora.personas !== null || (antes?.personas ?? null) !== null;
  return (
    <>
      <section className="caja cifras entra" aria-label="Las cifras">
        {una('Vendido', ahora.vendido, antes?.vendido ?? null, euros)}
        {hayPersonas && una('Personas', ahora.personas, antes?.personas ?? null, enNumero)}
        {una('Ticket medio', ahora.ticketMedio, antes?.ticketMedio ?? null, eurosConCentimos)}
        {hayPersonas &&
          una('Por persona', ahora.porPersona, antes?.porPersona ?? null, eurosConCentimos)}
      </section>
      {d.periodo !== 'dia' && (
        <Caja
          titulo={alAno ? 'Ventas mes a mes' : 'Ventas día a día'}
          orden={1}
          {...(d.acabara === null
            ? {}
            : { debajo: `A este ritmo, el mes acabará en unos ${euros(d.acabara)}.` })}
        >
          <div className="relleno" style={{ paddingTop: 6 }}>
            {hayVentasQueDibujar(d) ? (
              <>
                <LasColumnas columnas={columnas} marca={marca} color="var(--caja)" />
                <LaLeyendaDeLosCanales columnas={columnas} marca={marca} />
              </>
            ) : (
              <p className="sub">Todavía no hay ventas en este periodo.</p>
            )}
          </div>
        </Caja>
      )}
      <div className="rejas">
        <LasHoras />
        <PorDondeEntra d={d} />
      </div>
    </>
  );
}

function LasHoras() {
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<LasHorasFuertes>(
    'las_horas_fuertes',
    elPeriodo.parametros,
    true,
    true,
  );
  const [numeros, setNumeros] = useState(false);
  const pista = usarLaPista();
  const h = lectura.data;
  const mayor = Math.max(1, ...(h?.dias ?? []).flatMap((x) => x.ventas));
  const vacio = h !== undefined && (h.horas.length === 0 || h.dias.length === 0);
  return (
    <Caja
      titulo="Las horas fuertes"
      debajo="Lo que se vende de media en cada hora."
      clase="c7"
      orden={2}
      {...(h === undefined || vacio
        ? {}
        : {
            derecha: (
              <button
                type="button"
                className="enlace no-movil"
                onClick={() => {
                  setNumeros(!numeros);
                }}
              >
                {numeros ? 'Ver el dibujo' : 'Ver los números'}
              </button>
            ),
          })}
    >
      {h === undefined || vacio ? (
        <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
          {h === undefined && lectura.isPending
            ? 'Un momento…'
            : lectura.isError
              ? 'No se ha podido leer. Vuelve a intentarlo en un momento.'
              : 'Sale con las ventas de Estook TPV: un cierre de caja no dice a qué hora se vendió.'}
        </p>
      ) : (
        <div className="relleno" style={{ paddingTop: 4 }}>
          <div className="calor horas" style={{ '--horas': h.horas.length } as CSSProperties}>
            <span />
            {h.horas.map((x, i) => (
              <span key={x} className={trasUnaPausa(h.horas, i) ? 'corte' : undefined}>
                {x}
              </span>
            ))}
            {h.dias.map((fila, r) => {
              const nombre = conMayuscula(elDiaDeLaSemana(`2024-01-0${String(fila.dia)}`));
              return [
                <span key={`d${String(fila.dia)}`}>{nombre.slice(0, 3)}</span>,
                ...fila.ventas.map((v, i) => {
                  const fuerza = 0.08 + 0.92 * (v / mayor) ** 0.9;
                  const hora = h.horas[i] ?? 0;
                  return (
                    <i
                      key={`${String(fila.dia)}-${String(hora)}`}
                      className={clases(
                        trasUnaPausa(h.horas, i) && 'corte',
                        fuerza > 0.82 && 'fuerte',
                      )}
                      style={
                        {
                          '--i': r * h.horas.length + i,
                          background: `rgba(var(--calor), ${fuerza.toFixed(2)})`,
                        } as CSSProperties
                      }
                      {...pista.de({
                        titulo: `${nombre}, de ${String(hora)} a ${String((hora + 1) % 24)}`,
                        filas: [{ que: 'De media', cuanto: euros(v) }],
                      })}
                    >
                      {v > 0 && (numeros || v / mayor > 0.86) ? enNumero(v / 100) : ''}
                    </i>
                  );
                }),
              ];
            })}
          </div>
        </div>
      )}
      {pista.dibujo}
    </Caja>
  );
}

/** Entre la última hora de las comidas y la primera de las cenas, un hueco. */
const trasUnaPausa = (horas: readonly number[], i: number) =>
  i > 0 && horas[i] !== ((horas[i - 1] ?? 0) + 1) % 24;

function PorDondeEntra({ d }: { readonly d: ElResumen }) {
  const { permisos } = usarSesion();
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const conPlataformas = d.ahora.uber + d.ahora.glovo > 0;
  const suyo = usarLectura<DeQueSeCompone>(
    'de_que_se_compone',
    { ...elPeriodo.parametros, parte: 'plataformas' },
    conPlataformas,
    true,
  );
  const seQueda = (cual: string) =>
    (suyo.data?.lineas ?? [])
      .filter((l) => l.nombre.endsWith(cual))
      .reduce((s, l) => s + l.importe, 0);
  return (
    <section
      className="caja relleno c5 entra"
      style={{ '--i': 3 } as CSSProperties}
      aria-label="Por dónde entra"
    >
      <h3>Por dónde entra</h3>
      <div className="metas" style={{ marginTop: 14 }}>
        {CANALES.map((c) => {
          const valor = d.ahora[c.id];
          const de = deLoVendido(d.ahora, valor);
          const fee = c.id === 'caja' ? 0 : seQueda(c.nombre);
          return (
            <div key={c.id} className="meta">
              <div className="linea">
                <span>{c.nombre}</span>
                <span>{euros(valor)}</span>
              </div>
              <div className="via" aria-hidden>
                <i style={{ '--p': c.color, width: `${(de ?? 0).toFixed(1)}%` } as CSSProperties} />
              </div>
              <div className="pie">
                <span>{de === null ? 'Sin ventas' : `${enCiento(de)} de lo vendido`}</span>
                <span>{fee > 0 ? `Se quedan ${euros(fee)}` : ''}</span>
              </div>
            </div>
          );
        })}
      </div>
      {puedeVer(permisos, 'app.servicio') && (
        <Enlace ir="/servicio/delivery">Ver el delivery</Enlace>
      )}
    </section>
  );
}
