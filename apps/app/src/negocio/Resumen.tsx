import { useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { laCartaEnCuatro, plural } from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import {
  IconoAdelante,
  IconoCaja,
  IconoComiendo,
  IconoDinero,
  IconoDocumento,
  IconoEquipo,
  IconoEscandallos,
  IconoEstrella,
  IconoEtiqueta,
  IconoInspeccion,
  IconoMoto,
  IconoReloj,
} from '@estook/iconos';
import { Aviso, Avatar, Cargando, clases } from '@estook/ui';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarElAppccDeHoy } from '../ganchos/usarElAppcc.ts';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLaPista } from '../ganchos/usarLaPista.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarTodoEnSuSitio } from '../ganchos/usarTodoEnSuSitio.ts';
import { euros, eurosConCentimos } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { MiNotaEnGoogle } from './contrato.ts';
import type { ElResumen } from './contratoDelDinero.ts';
import {
  conMayuscula,
  deLoVendido,
  enCiento,
  enCientoCorto,
  enNumero,
  hayVentasQueDibujar,
  lasColumnasDe,
  losPasosDe,
  queCuenta,
} from './delDinero.ts';
import { conQueSeCompara, elDiaDeLaSemana, elPeriodoEnCorto } from './elPeriodo.ts';
import { ElRio } from './ElRio.tsx';
import { FotoDelPlato } from './FotoDelPlato.tsx';
import { LaLeyendaDeLosCanales, LaSuma, LasColumnas, Leyenda } from './graficas.tsx';
import { Caja, Carril, Cuenta, Enlace, Frente, LosMandos, Pagina } from './piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';

/**
 * **Negocio › Resumen** (0240 y 0242, con su maqueta aprobada el 28-dic): lo que queda y a dónde va cada euro,
 * lo que necesita atención, los objetivos, las ventas y un cuadro por cada parte del negocio. Todo sin IVA.
 *
 * Junta lo que estaba en Informes; el PDF y el correo de los lunes traen aquí.
 */
export function Resumen() {
  const { permisos } = usarSesion();
  const ve = puedeVer(permisos, 'dato.ventas');
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<ElResumen>(
    'el_resumen',
    { ...elPeriodo.parametros, con: elPeriodo.con },
    ve,
    true,
  );
  const [busqueda] = useSearchParams();
  const d = lectura.data;
  const quieto = usarTodoEnSuSitio(d !== undefined);

  if (!ve) return <NoEsTuyo frase="Cómo va el negocio lo ve quien ve las ventas del local." />;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="cómo va el negocio" forma="cifra" alto lineas={5} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido leer cómo va el negocio">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }
  const frente = conQueSeCompara(d.periodo, elPeriodo.con, d.antesDesde);
  // El periodo que se mira sigue puesto al entrar en Dinero.
  const aDinero = (parte?: string) => {
    const lleva = new URLSearchParams();
    for (const clave of ['periodo', 'del', 'con']) {
      const valor = busqueda.get(clave);
      if (valor !== null) lleva.set(clave, valor);
    }
    if (parte !== undefined) lleva.set('abre', parte);
    return `/negocio/dinero/lo-que-queda${lleva.size === 0 ? '' : `?${lleva.toString()}`}`;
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
      <Frente
        periodo={d.periodo}
        con={elPeriodo.con}
        frenteA={frente}
        enCurso={d.enCurso}
        alComparar={elPeriodo.comparar}
      />
      <LoQueTeQueda d={d} frente={frente} ir={aDinero} />
      {d.faltan.length > 0 && <LosQueFaltan dias={d.faltan} />}
      <div className="rejas">
        <NecesitaAtencion ancha={d.objetivos.length === 0} />
        {d.objetivos.length > 0 && <TusObjetivos d={d} />}
        {d.periodo !== 'dia' && <LasVentas d={d} />}
      </div>
      <ElMosaico d={d} />
      {/* Cuando ya nada lo empuja: si no, se mueve bajo el dedo y el toque se pierde (lección 412). */}
      {d.origen !== 'nada' && quieto && (
        <div className="mandos chicos">
          <BotonDelDocumento
            consulta={'el_resumen_en_pdf'}
            parametros={{ ...elPeriodo.parametros, con: elPeriodo.con }}
            texto="Descargar en PDF"
          />
          <span className="sub">El resumen de la semana te llega cada lunes por correo.</span>
        </div>
      )}
    </Pagina>
  );
}

// ── Lo que te queda ──────────────────────────────────────────────────────────

function LoQueTeQueda({
  d,
  frente,
  ir,
}: {
  readonly d: ElResumen;
  readonly frente: string;
  readonly ir: (parte?: string) => string;
}) {
  const queda = d.queda.ahora;
  const porCubrir = queda !== null && queda < 0;
  const deCien = deLoVendido(d.ahora, queda);
  const deCienAntes = d.antes === null ? null : deLoVendido(d.antes, d.queda.antes);
  const { cuenta, falta } = queCuenta(d);
  return (
    <section className="protagonista entra" aria-label="Lo que te queda">
      <div>
        <p className="que">
          {queda === null
            ? 'Vendido'
            : porCubrir
              ? d.enCurso
                ? 'Todavía por cubrir'
                : 'Sin cubrir'
              : 'Te queda'}
        </p>
        <p className="gorda">
          <Cuenta valor={Math.abs(queda ?? d.ahora.vendido)} como={euros} />
        </p>
        {queda === null && d.ahora.genero === 0 && d.ahora.personal === 0 && (
          <p className="frase">Para saber lo que te queda, falta apuntar lo que cuesta.</p>
        )}
        {queda !== null && (
          <p className="frase">
            {d.ahora.vendido <= 0 ? (
              'Todavía no hay ventas en este periodo.'
            ) : porCubrir ? (
              d.porVender === null ? (
                'Cada venta cuesta más de lo que deja.'
              ) : d.enCurso ? (
                <>
                  Vendiendo <b>{euros(d.porVender)}</b> más, {LO_CUBIERTO[d.periodo]}.
                </>
              ) : (
                <>
                  Han faltado <b>{euros(d.porVender)}</b> de ventas para cubrir los gastos.
                </>
              )
            ) : (
              <>
                De cada 100 € que vendes, te quedan <b>{`${enNumero(deCien ?? 0)}\u00a0€`}</b>.
              </>
            )}
          </p>
        )}
        {!porCubrir && deCien !== null && deCienAntes !== null && (
          <LosPuntos ahora={deCien} antes={deCienAntes} frente={frente} />
        )}
        <p className="nota">
          {cuenta}
          {falta !== null && ` ${falta}`}
        </p>
      </div>
      <ElRio d={d} ir={ir} />
    </section>
  );
}

/** «+0,9 puntos frente a noviembre», sobre lo oscuro. */
function LosPuntos({
  ahora,
  antes,
  frente,
}: {
  readonly ahora: number;
  readonly antes: number;
  readonly frente: string;
}) {
  const x = ahora - antes;
  const igual = Math.abs(x) < 0.15;
  return (
    <span className={clases('vs', !igual && (x > 0 ? 'bien' : 'mal'))}>
      {igual
        ? 'Igual que '
        : `${x > 0 ? '+' : '−'}${enCiento(Math.abs(x)).replace('\u00a0%', '')} puntos frente ${frente.startsWith('el ') ? 'al ' : 'a '}`}
      {igual || !frente.startsWith('el ') ? frente : frente.slice(3)}
    </span>
  );
}

const LO_CUBIERTO = {
  dia: 'el día está cubierto',
  semana: 'la semana está cubierta',
  mes: 'el mes está cubierto',
  anio: 'el año está cubierto',
} as const;

const dicho = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });

/** Sin Estook TPV: los días que esperan su cierre no cuentan, ni en ventas ni en gastos. */
export function LosQueFaltan({ dias }: { readonly dias: readonly string[] }) {
  return (
    <Aviso
      tono="info"
      titulo={
        dias.length === 1
          ? `Falta el cierre de caja del ${dicho(dias[0] ?? '')}`
          : `Faltan ${String(dias.length)} cierres de caja`
      }
      accion={<Enlace ir="/servicio/cierres">Ir a los cierres</Enlace>}
    >
      {dias.length === 1 ? 'Ese día no cuenta' : 'Esos días no cuentan'} en estas cifras hasta que
      se apunte.
    </Aviso>
  );
}

// ── Necesita atención ────────────────────────────────────────────────────────

interface UnaCosaQueAtender {
  readonly cual: 'caja' | 'precio' | 'cocina' | 'personal' | 'objetivo' | 'escandallo';
  readonly titulo: string;
  readonly debajo: string;
  readonly boton: string;
  readonly ir: string;
  readonly foto: string | null;
}

const SU_SIMBOLO: Readonly<
  Record<UnaCosaQueAtender['cual'], readonly [(p: { size: number }) => ReactNode, string]>
> = {
  caja: [IconoCaja, 'var(--mal)'],
  precio: [IconoEtiqueta, 'var(--genero)'],
  cocina: [IconoReloj, 'var(--genero)'],
  personal: [IconoEquipo, 'var(--personal)'],
  objetivo: [IconoDinero, 'var(--mal)'],
  escandallo: [IconoEscandallos, 'var(--merma)'],
};

function NecesitaAtencion({ ancha }: { readonly ancha: boolean }) {
  const navegar = useNavigate();
  const lectura = usarLectura<{ readonly cosas: readonly UnaCosaQueAtender[] }>(
    'lo_que_necesita_atencion',
  );
  const cosas = lectura.data?.cosas ?? [];
  return (
    <section
      className={`caja con-avisos entra ${ancha ? 'c12' : 'c8'}`}
      style={{ '--i': 1 } as CSSProperties}
      aria-label="Necesita atención"
    >
      <header>
        <h3>
          Necesita atención
          {cosas.length > 0 && <span className="cuantos">{cosas.length}</span>}
        </h3>
      </header>
      {cosas.length === 0 ? (
        <p className="sub relleno">
          {lectura.isPending
            ? 'Mirando las últimas cuatro semanas…'
            : lectura.isError
              ? 'No se ha podido mirar. Vuelve a intentarlo en un momento.'
              : 'Nada pendiente en las últimas cuatro semanas.'}
        </p>
      ) : (
        <ul className="avisos" style={{ marginTop: 6 }}>
          {cosas.map((c) => {
            const [Icono, color] = SU_SIMBOLO[c.cual];
            return (
              <li key={c.cual}>
                {c.foto === null ? (
                  <span className="simbolo" style={{ '--p': color } as CSSProperties} aria-hidden>
                    <Icono size={22} />
                  </span>
                ) : (
                  <img className="foto" src={c.foto} alt="" loading="lazy" />
                )}
                <div>
                  <b>{c.titulo}</b>
                  <p>{c.debajo}</p>
                </div>
                <button
                  type="button"
                  className="boton-chico"
                  onClick={() => {
                    void navegar(c.ir);
                  }}
                >
                  {c.boton}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ── Tus objetivos ────────────────────────────────────────────────────────────

const COLOR_DEL_OBJETIVO = {
  materia_prima: 'var(--genero)',
  personal: 'var(--personal)',
  merma: 'var(--merma)',
} as const;

function TusObjetivos({ d }: { readonly d: ElResumen }) {
  const pista = usarLaPista();
  return (
    <section
      className="caja relleno c4 sola entra"
      style={{ '--i': 2 } as CSSProperties}
      aria-label="Tus objetivos"
    >
      <h3>Tus objetivos</h3>
      <div className="metas" style={{ marginTop: 14 }}>
        {d.objetivos.map((o) => {
          // La raya, siempre a dos tercios: se ve de un vistazo si se pasa.
          const tope = o.objetivo === null ? Math.max(1, o.valor ?? 1) : o.objetivo * 1.5;
          const cumple = o.valor !== null && o.objetivo !== null && o.valor <= o.objetivo + 0.05;
          return (
            <div key={o.que} className="meta">
              <div className="linea">
                <span>{o.nombre}</span>
                <span>{o.valor === null ? '–' : enCiento(o.valor)}</span>
              </div>
              <div
                className="via"
                {...pista.de({
                  titulo: o.nombre,
                  filas: [
                    { que: 'Ahora', cuanto: o.valor === null ? '–' : enCiento(o.valor) },
                    ...(o.objetivo === null
                      ? []
                      : [{ que: 'Objetivo', cuanto: `menos del ${enCientoCorto(o.objetivo)}` }]),
                  ],
                })}
              >
                <i
                  style={
                    {
                      '--p': COLOR_DEL_OBJETIVO[o.que],
                      width: `${Math.min(100, (100 * (o.valor ?? 0)) / tope).toFixed(1)}%`,
                    } as CSSProperties
                  }
                />
                {o.objetivo !== null && (
                  <u style={{ left: `${((100 * o.objetivo) / tope).toFixed(1)}%` }} />
                )}
              </div>
              <div className="pie">
                <span>
                  {o.objetivo === null ? 'Sin objetivo' : `Menos del ${enCientoCorto(o.objetivo)}`}
                </span>
                {o.valor !== null && o.objetivo !== null && (
                  <span className={`cambio ${cumple ? 'bien' : 'mal'}`}>
                    {cumple ? 'Cumplido' : 'Por encima'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Enlace ir="/ajustes/costes#objetivos">Cambiarlos en Ajustes</Enlace>
      {pista.dibujo}
    </section>
  );
}

// ── Las ventas ───────────────────────────────────────────────────────────────

function LasVentas({ d }: { readonly d: ElResumen }) {
  const [como, setComo] = useState<'dias' | 'suma'>('dias');
  const alAno = d.periodo === 'anio';
  const elMes = new Date(`${d.desde}T12:00:00Z`).toLocaleDateString('es-ES', {
    timeZone: 'UTC',
    month: 'long',
  });
  const este = conMayuscula(
    alAno ? d.desde.slice(0, 4) : d.periodo === 'mes' ? elMes : 'esta semana',
  );
  const antes = conMayuscula(conQueSeCompara(d.periodo, 'antes', d.antesDesde));
  return (
    <Caja
      titulo={alAno ? 'Ventas mes a mes' : 'Ventas día a día'}
      {...(d.acabara === null
        ? {}
        : { debajo: `A este ritmo, ${elMes} acabará en unos ${euros(d.acabara)}.` })}
      orden={3}
      derecha={
        <Carril
          etiqueta="Cómo verlo"
          opciones={[
            { valor: 'dias' as const, texto: alAno ? 'Cada mes' : 'Cada día' },
            { valor: 'suma' as const, texto: 'Sumando' },
          ]}
          valor={como}
          alElegir={setComo}
        />
      }
    >
      <div className="relleno" style={{ paddingTop: 6 }}>
        {!hayVentasQueDibujar(d) ? (
          <p className="sub">Todavía no hay ventas en este periodo.</p>
        ) : como === 'dias' ? (
          <>
            <LasColumnas
              columnas={lasColumnasDe(d)}
              marca={alAno ? antes : 'Lo normal ese día'}
              color="var(--caja)"
            />
            <LaLeyendaDeLosCanales
              columnas={lasColumnasDe(d)}
              marca={alAno ? antes : 'Lo normal ese día'}
            />
          </>
        ) : (
          <>
            <LaSuma pasos={losPasosDe(d)} este={este} elDeAntes={antes} />
            <Leyenda>
              <span>
                <i className="raya" style={{ '--p': 'var(--caja)' } as CSSProperties} />
                {este}
              </span>
              {d.antes !== null && (
                <span>
                  <i className="raya" style={{ '--p': 'var(--antes)' } as CSSProperties} />
                  {antes}
                </span>
              )}
            </Leyenda>
          </>
        )}
      </div>
    </Caja>
  );
}

// ── Un cuadro por cada parte del negocio ─────────────────────────────────────

function Losa({
  orden,
  color,
  icono,
  titulo,
  ir,
  mini,
  dato,
  fin,
}: {
  readonly orden: number;
  readonly color: string;
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly ir: string;
  readonly mini?: ReactNode;
  readonly dato: ReactNode;
  readonly fin: string;
}) {
  const navegar = useNavigate();
  return (
    <button
      type="button"
      className="caja losa entra"
      style={{ '--i': orden, '--a': color } as CSSProperties}
      onClick={() => {
        void navegar(ir);
      }}
    >
      <span className="cima">
        <span className="pastilla">{icono}</span>
        {titulo}
        <IconoAdelante size={18} />
      </span>
      {mini}
      <span className="dato">{dato}</span>
      <span className="fin">{fin}</span>
    </button>
  );
}

function ElMosaico({ d }: { readonly d: ElResumen }) {
  const { permisos } = usarSesion();
  const [busqueda] = useSearchParams();
  const elPeriodo = busqueda.toString() === '' ? '' : `?${busqueda.toString()}`;
  const vePersonal =
    puedeVer(permisos, 'accion.poner_objetivos') && puedeVer(permisos, 'dato.coste_de_personal');
  const veAppcc = puedeVer(permisos, 'accion.apuntar_appcc');
  return (
    <div className="mosaico">
      <AhoraMismo d={d} />
      <LosPlatosQueDejan d={d} aqui={elPeriodo} />
      {vePersonal && <ElEquipo d={d} aqui={elPeriodo} />}
      <LaNota />
      {puedeVer(permisos, 'app.servicio') && <LosCierres d={d} />}
      {puedeVer(permisos, 'app.servicio') && (
        <Losa
          orden={8}
          color="#0094c6"
          icono={<IconoMoto size={18} />}
          titulo="Delivery"
          ir="/servicio/delivery"
          dato={
            <>
              {euros(d.ahora.uber + d.ahora.glovo)} <small>vendidos</small>
            </>
          }
          fin={
            (d.ahora.plataformas ?? 0) > 0
              ? `Las plataformas se quedan ${euros(d.ahora.plataformas ?? 0)}`
              : 'Uber Eats y Glovo'
          }
        />
      )}
      {veAppcc && <ElAppccDeHoy />}
      {/* A quien lleva la empresa, lo de su gestoría (0243); a los demás, lo emitido, como antes. */}
      {puedeVer(permisos, 'accion.exportar_contabilidad') ? (
        <Losa
          orden={10}
          color="#1a6fd0"
          icono={<IconoDocumento size={18} />}
          titulo="Gestoría"
          ir="/negocio/dinero/gestoria"
          dato={`Trimestre ${String(Math.ceil(Number(d.hoy.slice(5, 7)) / 3))}`}
          fin="IVA, cobros, compras y horas"
        />
      ) : puedeVer(permisos, 'accion.factura_de_un_ticket') ? (
        <Losa
          orden={10}
          color="#1a6fd0"
          icono={<IconoDocumento size={18} />}
          titulo="Tickets y facturas"
          ir="/negocio/dinero/tickets-y-facturas"
          dato="Lo emitido"
          fin="Buscar uno, hacer una factura o corregirla"
        />
      ) : null}
    </div>
  );
}

function AhoraMismo({ d }: { readonly d: ElResumen }) {
  const { ventas, normal } = d.hoyVa;
  const elDia = elDiaDeLaSemana(d.hoy);
  return (
    <Losa
      orden={4}
      color="#0f8b8d"
      icono={<IconoReloj size={18} />}
      titulo="Ahora mismo"
      ir="/servicio/jornada"
      {...(normal === null
        ? {}
        : {
            mini: (
              <span className="mini" aria-hidden>
                <span className="via">
                  <i
                    style={
                      {
                        '--p': '#0f8b8d',
                        width: `${Math.min(100, (100 * (ventas ?? 0)) / Math.max(1, normal)).toFixed(0)}%`,
                      } as CSSProperties
                    }
                  />
                </span>
              </span>
            ),
          })}
      dato={
        <>
          {euros(ventas ?? 0)} <small>vendidos hoy</small>
        </>
      }
      fin={normal === null ? `Hoy, ${elDia}` : `De ${euros(normal)}, un ${elDia} normal`}
    />
  );
}

interface UnPlatoVendido {
  readonly id: string;
  readonly nombre: string;
  readonly bebida: boolean;
  readonly uds: number;
  readonly margen: number | null;
  readonly margenPorUnidad: number | null;
  readonly foto: string | null;
}

function LosPlatosQueDejan({ d, aqui }: { readonly d: ElResumen; readonly aqui: string }) {
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<{ readonly platos: readonly UnPlatoVendido[] }>(
    'los_platos',
    elPeriodo.parametros,
    d.origen !== 'nada',
    true,
  );
  const comida = (lectura.data?.platos ?? []).filter((p) => !p.bebida);
  const porLoQueDejan = comida
    .filter((p) => (p.margen ?? 0) > 0)
    .sort((a, b) => (b.margen ?? 0) - (a.margen ?? 0));
  const conMargen = porLoQueDejan.length > 0;
  const primeros = (conMargen ? porLoQueDejan : comida).slice(0, 4);
  const [primero] = primeros;
  const cuadros = laCartaEnCuatro(
    comida.map((p) => ({ id: p.id, uds: p.uds, margenPorUnidad: p.margenPorUnidad })),
  )?.deCadaPlato;
  const puzzles = [...(cuadros?.values() ?? [])].filter((c) => c === 'puzzle').length;
  return (
    <Losa
      orden={4}
      color="#1f8f5f"
      icono={<IconoComiendo size={18} />}
      titulo="Platos"
      ir={`/negocio/platos${aqui}`}
      {...(primeros.length === 0
        ? {}
        : {
            mini: (
              <span className="caras" aria-hidden>
                {primeros.map((p) => (
                  <FotoDelPlato key={p.id} foto={p.foto} />
                ))}
              </span>
            ),
          })}
      dato={
        primero === undefined ? (
          lectura.isPending && d.origen !== 'nada' ? (
            '…'
          ) : (
            'Sin ventas'
          )
        ) : (
          <>
            {primero.nombre} <small>{conMargen ? 'es el que más deja' : 'es el más vendido'}</small>
          </>
        )
      }
      fin={
        primero === undefined
          ? 'Lo que se vende y lo que deja cada plato'
          : conMargen
            ? puzzles > 0
              ? plural(puzzles, 'plato deja mucho y sale poco', 'platos dejan mucho y salen poco')
              : `Ha dejado ${euros(primero.margen ?? 0)}`
            : `${enNumero(primero.uds)} vendidos`
      }
    />
  );
}

function ElEquipo({ d, aqui }: { readonly d: ElResumen; readonly aqui: string }) {
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<{
    readonly personas: readonly {
      readonly personaId: string;
      readonly nombre: string;
      readonly foto: string | null;
      readonly ventas: number;
    }[];
  }>('el_personal', { ...elPeriodo.parametros, con: elPeriodo.con }, true, true);
  const gente = [...(lectura.data?.personas ?? [])].sort((a, b) => b.ventas - a.ventas);
  const [primera] = gente;
  const de = deLoVendido(d.ahora, d.ahora.personal);
  return (
    <Losa
      orden={5}
      color="#6b4fbb"
      icono={<IconoEquipo size={18} />}
      titulo="Personal"
      ir={`/negocio/personal${aqui}`}
      {...(gente.length === 0
        ? {}
        : {
            mini: (
              <span className="caras" aria-hidden>
                {gente.slice(0, 5).map((p) => (
                  <Avatar key={p.personaId} nombre={p.nombre} tamano={40} foto={p.foto} />
                ))}
              </span>
            ),
          })}
      dato={
        de === null ? (
          'Sin ventas'
        ) : (
          <>
            {enCiento(de)} <small>de lo vendido</small>
          </>
        )
      }
      fin={
        primera === undefined || primera.ventas <= 0
          ? 'Lo que cuesta el equipo y lo que vende cada uno'
          : `Quien más ha vendido: ${primera.nombre}`
      }
    />
  );
}

function LaNota() {
  const lectura = usarLectura<MiNotaEnGoogle>('mi_nota_en_google');
  const nota = lectura.data?.nota ?? null;
  const media = nota?.valoracion ?? null;
  return (
    <Losa
      orden={6}
      color="#d08a00"
      icono={<IconoEstrella size={18} />}
      titulo="Reseñas"
      ir="/negocio/resenas"
      {...(media === null
        ? {}
        : {
            mini: (
              <span className="mini estrellas" aria-hidden>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={media >= n - 0.25 ? 'llena' : ''}>
                    <IconoEstrella size={24} />
                  </span>
                ))}
              </span>
            ),
          })}
      dato={
        media === null ? (
          'Sin nota'
        ) : (
          <>
            {media.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{' '}
            <small>en Google</small>
          </>
        )
      }
      fin={
        media === null
          ? 'Enlaza tu local con Google'
          : nota?.resenas === null || nota?.resenas === undefined
            ? 'Se mira sola cada tres días'
            : `De ${enNumero(nota.resenas)} reseñas`
      }
    />
  );
}

function LosCierres({ d }: { readonly d: ElResumen }) {
  const c = d.cajas;
  const peor = c?.laPeor ?? null;
  return (
    <Losa
      orden={7}
      color="#0f8b8d"
      icono={<IconoCaja size={18} />}
      titulo="Cierres de caja"
      ir="/servicio/cierres"
      dato={
        c === null ? (
          'Cada caja'
        ) : (
          <>
            {enNumero(c.cuadran)} de {enNumero(c.cerradas)}{' '}
            <small>{c.cerradas === 1 ? 'cuadra' : 'cuadran'}</small>
          </>
        )
      }
      fin={
        c === null
          ? 'Lo vendido cada día y si cuadra'
          : peor === null
            ? 'No ha faltado ni sobrado nada'
            : `El ${dicho(peor.dia)} ${peor.diferencia < 0 ? 'faltaron' : 'sobraron'} ${eurosConCentimos(Math.abs(peor.diferencia))}`
      }
    />
  );
}

function ElAppccDeHoy() {
  const { datos } = usarElAppccDeHoy();
  const tareas = datos?.plan == null ? [] : datos.tareas;
  const hechas = tareas.filter((t) => t.hecha).length;
  const problemas = datos?.problemas.length ?? 0;
  return (
    <Losa
      orden={9}
      color="#1e8e5a"
      icono={<IconoInspeccion size={18} />}
      titulo="APPCC"
      ir="/servicio/appcc"
      dato={
        datos === undefined ? (
          '…'
        ) : tareas.length === 0 ? (
          datos.plan == null ? (
            'Sin empezar'
          ) : (
            'Nada para hoy'
          )
        ) : (
          <>
            {enNumero(hechas)} de {enNumero(tareas.length)} <small>controles de hoy</small>
          </>
        )
      }
      fin={
        problemas > 0
          ? problemas === 1
            ? 'Hay un problema sin resolver'
            : `Hay ${String(problemas)} problemas sin resolver`
          : tareas.length > 0 && hechas === tareas.length
            ? 'Todo hecho por hoy'
            : 'Temperaturas, limpieza y pedidos'
      }
    />
  );
}
