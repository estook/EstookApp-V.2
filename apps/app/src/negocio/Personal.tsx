import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MUCHO_PERSONAL,
  deCadaCien,
  type ObjetivoDeVenta,
  type PeriodoDeNegocio,
  type UnDicho,
  type UnServicioDelPersonal,
} from '@estook/dominio';
import { puedeEditar, puedeVer } from '@estook/permisos';
import { IconoCerrar, IconoCubiertos } from '@estook/iconos';
import { Aviso, Avatar, Cargando, PanelLateral } from '@estook/ui';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLaPista } from '../ganchos/usarLaPista.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { entero, euros, eurosConCentimos } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { conQueSeCompara, elDiaDeLaSemana, elPeriodoEnCorto } from './elPeriodo.ts';
import {
  Caja,
  Cambio,
  Carril,
  Cuenta,
  Enlace,
  Frente,
  LosMandos,
  Pagina,
  UnaCifra,
} from './piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';

/**
 * **Negocio › Personal** (0240, con su maqueta aprobada el 28-dic): lo que cuesta el personal y lo que deja. Lo
 * que vende cada uno viene de Servicio › Empleados; los objetivos se ponen en Equipo › Personas.
 */
interface Cifra {
  readonly ahora: number | null;
  readonly antes: number | null;
}
interface UnaPersona {
  readonly personaId: string;
  readonly nombre: string;
  readonly puesto: string;
  readonly foto: string | null;
  readonly ventas: number;
  readonly mesas: number;
  readonly porHora: number | null;
  readonly porMesa: number | null;
  readonly minutos: number;
  readonly deMas: number | null;
  readonly objetivo: ObjetivoDeVenta | null;
  readonly meta: number | null;
  readonly metaHastaHoy: number | null;
  readonly platos: readonly {
    readonly nombre: string;
    readonly uds: number;
    readonly foto: string | null;
  }[];
}
interface ElPersonal {
  readonly periodo: PeriodoDeNegocio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly antesDesde: string;
  readonly coste: {
    readonly importe: Cifra;
    readonly deLoVendido: Cifra;
    readonly sinSueldo: number;
    readonly objetivo: number | null;
  } | null;
  readonly minutos: number;
  readonly ventasPorHora: Cifra;
  readonly personas: readonly UnaPersona[];
  readonly servicios: readonly UnServicioDelPersonal[] | null;
  readonly dichos: readonly UnDicho[];
}

const enNumero = (n: number) => entero(n).toLocaleString('es-ES', { useGrouping: 'always' });
const enCiento = (n: number) =>
  `${n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const enHoras = (minutos: number) => enNumero(minutos / 60);
/** 2024-01-01 fue lunes: para nombrar el día de la semana, de 1 a 7. */
const elNombreDelDia = (dia: number) => {
  const nombre = elDiaDeLaSemana(`2024-01-0${String(dia)}`);
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
};
const alMes = (periodo: ObjetivoDeVenta['periodo']) =>
  periodo === 'mes' ? 'Al mes' : 'A la semana';

export function Personal() {
  const { permisos } = usarSesion();
  const ve = puedeVer(permisos, 'dato.ventas') && puedeVer(permisos, 'accion.poner_objetivos');
  const elPeriodo = usarElPeriodoDeNegocio('mes', { conAnio: true });
  const lectura = usarLectura<ElPersonal>(
    'el_personal',
    { ...elPeriodo.parametros, con: elPeriodo.con },
    ve,
    true,
  );
  const [abierta, setAbierta] = useState<string | null>(null);
  const d = lectura.data;

  if (!ve) return <NoEsTuyo frase="Lo que vende cada persona lo ve quien lleva el local." />;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="el personal" forma="cifra" alto lineas={5} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido leer el personal">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }
  const frente = conQueSeCompara(d.periodo, elPeriodo.con, d.antesDesde);
  const quien = d.personas.find((p) => p.personaId === abierta) ?? null;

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
      <LasCifras d={d} frente={frente} />
      <LoQueVendeCadaUno d={d} alAbrir={setAbierta} />
      {d.servicios !== null && <LosServicios d={d} servicios={d.servicios} />}
      <PanelLateral
        abierta={quien !== null}
        alCerrar={() => {
          setAbierta(null);
        }}
        titulo={quien?.nombre ?? ''}
        cabecera={
          quien === null ? undefined : (
            <LaCabeceraDe
              quien={quien}
              periodo={elPeriodoEnCorto(d)}
              alCerrar={() => {
                setAbierta(null);
              }}
            />
          )
        }
      >
        {quien !== null && <SuFicha quien={quien} periodo={d.periodo} />}
      </PanelLateral>
    </Pagina>
  );
}

function LasCifras({ d, frente }: { readonly d: ElPersonal; readonly frente: string }) {
  return (
    <section
      className={d.coste === null ? 'caja cifras dos entra' : 'caja cifras entra'}
      aria-label="Las cifras"
    >
      {d.coste !== null && (
        <>
          <UnaCifra
            que="Coste del personal"
            debajo={
              <span className="sub">
                {d.coste.sinSueldo === 0
                  ? 'Con la Seguridad Social'
                  : `Falta el sueldo de ${enNumero(d.coste.sinSueldo)}`}
              </span>
            }
          >
            <Cuenta valor={d.coste.importe.ahora ?? 0} como={euros} />
          </UnaCifra>
          <UnaCifra
            que="De lo vendido"
            debajo={<Cambio {...d.coste.deLoVendido} puntos alReves frente={frente} />}
          >
            {d.coste.deLoVendido.ahora === null ? (
              '–'
            ) : (
              <Cuenta valor={d.coste.deLoVendido.ahora} como={enCiento} />
            )}
          </UnaCifra>
        </>
      )}
      <UnaCifra
        que="Horas trabajadas"
        debajo={<span className="sub">Fichadas, sala y cocina</span>}
      >
        <Cuenta valor={d.minutos} como={enHoras} />
      </UnaCifra>
      <UnaCifra que="Ventas por hora" debajo={<Cambio {...d.ventasPorHora} frente={frente} />}>
        {d.ventasPorHora.ahora === null ? (
          '–'
        ) : (
          <Cuenta valor={d.ventasPorHora.ahora} como={eurosConCentimos} />
        )}
      </UnaCifra>
    </section>
  );
}

function LoQueVendeCadaUno({
  d,
  alAbrir,
}: {
  readonly d: ElPersonal;
  readonly alAbrir: (personaId: string) => void;
}) {
  const navegar = useNavigate();
  const { permisos } = usarSesion();
  const [por, setPor] = useState<'ventas' | 'hora'>('ventas');
  const cuanto = (p: UnaPersona) => (por === 'ventas' ? p.ventas : (p.porHora ?? 0));
  const gente = [...d.personas].sort((a, b) => cuanto(b) - cuanto(a));
  const mayor = Math.max(1, ...gente.map(cuanto));
  return (
    <Caja
      titulo="Lo que vende cada uno"
      debajo="De las mesas que ha llevado, sin IVA. Pulsa a alguien para ver sus platos y sus horas."
      orden={1}
      derecha={
        <div className="mandos">
          <Carril
            etiqueta="Orden"
            opciones={[
              { valor: 'ventas' as const, texto: 'Por ventas' },
              { valor: 'hora' as const, texto: 'Por hora' },
            ]}
            valor={por}
            alElegir={setPor}
          />
          {puedeEditar(permisos, 'accion.poner_objetivos') && (
            <button
              type="button"
              className="boton-chico"
              onClick={() => {
                void navegar('/equipo/personas');
              }}
            >
              Poner objetivos
            </button>
          )}
        </div>
      }
    >
      {gente.length === 0 ? (
        <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
          Sin ventas en este periodo. Salen de las mesas que lleva cada uno en Estook TPV.
        </p>
      ) : (
        <ul className="vendedores" style={{ paddingBottom: 6 }}>
          <li className="cabecera" aria-hidden>
            <span>Persona</span>
            <span />
            <span>Ventas</span>
            <span>Por hora</span>
            <span className="mesas">Por mesa</span>
            <span>Objetivo</span>
          </li>
          {gente.map((p, i) => (
            <li
              key={p.personaId}
              data-persona={p.personaId}
              role="button"
              tabIndex={0}
              aria-label={`${p.nombre}, ${euros(p.ventas)}. Ver sus platos y sus horas`}
              onClick={() => {
                alAbrir(p.personaId);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                alAbrir(p.personaId);
              }}
            >
              <span className="quien">
                <Avatar nombre={p.nombre} tamano={42} foto={p.foto} />
                <span>
                  <b>{p.nombre}</b>
                  <small>{p.puesto}</small>
                </span>
              </span>
              <span className="via" aria-hidden>
                <i
                  style={
                    {
                      '--i': i,
                      width: `${((100 * cuanto(p)) / mayor).toFixed(1)}%`,
                    } as CSSProperties
                  }
                />
              </span>
              <span className="num">
                <b>{euros(p.ventas)}</b>
                <small className="solo-movil">
                  {p.porHora === null ? 'Sin fichar' : `${eurosConCentimos(p.porHora)} por hora`}
                </small>
              </span>
              <span className="num hora">
                <b>{p.porHora === null ? '–' : eurosConCentimos(p.porHora)}</b>
              </span>
              <span className="num hora mesas">
                <b>{p.porMesa === null ? '–' : eurosConCentimos(p.porMesa)}</b>
              </span>
              <SuAro quien={p} periodo={d.periodo} />
            </li>
          ))}
        </ul>
      )}
    </Caja>
  );
}

const VUELTA = 2 * Math.PI * 16;

/** Cuánto lleva de su objetivo, mirando el mismo periodo que el objetivo: en otro, qué objetivo es. */
function SuAro({
  quien: p,
  periodo,
}: {
  readonly quien: UnaPersona;
  readonly periodo: PeriodoDeNegocio;
}) {
  if (p.objetivo === null || p.meta === null || p.meta <= 0) {
    return (
      <span className="aro obj">
        <span className="sub">Sin objetivo</span>
      </span>
    );
  }
  if (p.objetivo.periodo !== periodo) {
    return (
      <span className="aro obj">
        <span className="sub">
          {euros(p.objetivo.centimos)} {alMes(p.objetivo.periodo).toLowerCase()}
        </span>
      </span>
    );
  }
  const va = p.ventas / p.meta;
  const bien = p.ventas >= (p.metaHastaHoy ?? p.meta);
  const dicho = `${enNumero(100 * va)} %`;
  return (
    <span className="aro obj">
      {dicho}
      <span className="solo-movil" style={{ fontWeight: 500, color: 'var(--suave)' }}>
        de su objetivo
      </span>
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        role="img"
        aria-label={`${dicho} de su objetivo`}
      >
        <circle cx="20" cy="20" r="16" stroke="var(--rejilla)" />
        <circle
          className="va"
          cx="20"
          cy="20"
          r="16"
          stroke={bien ? 'var(--queda)' : 'var(--personal)'}
          transform="rotate(-90 20 20)"
          style={
            {
              '--l': VUELTA.toFixed(2),
              '--f': (VUELTA * (1 - Math.min(1, va))).toFixed(2),
            } as CSSProperties
          }
        />
      </svg>
    </span>
  );
}

function LosServicios({
  d,
  servicios,
}: {
  readonly d: ElPersonal;
  readonly servicios: readonly UnServicioDelPersonal[];
}) {
  const pista = usarLaPista();
  const dias = [1, 2, 3, 4, 5, 6, 7].filter((dia) => servicios.some((s) => s.dia === dia));
  const objetivo = d.coste?.objetivo ?? null;
  return (
    <div className="rejas">
      <Caja
        titulo="Lo que se lleva el personal en cada servicio"
        debajo={`De cada 100 € vendidos.${objetivo === null ? '' : ` Tu objetivo: menos de ${enNumero(objetivo)} €.`}`}
        clase="c7"
        orden={2}
      >
        {dias.length === 0 ? (
          <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
            Sale con las ventas de Estook TPV y las horas fichadas.
          </p>
        ) : (
          <div className="relleno" style={{ paddingTop: 2 }}>
            <div className="calor">
              <span />
              <span>Comidas</span>
              <span>Cenas</span>
              {dias.map((dia, fila) => (
                <UnDiaDeServicios
                  key={dia}
                  dia={dia}
                  fila={fila}
                  servicios={servicios}
                  pista={pista.de}
                />
              ))}
            </div>
          </div>
        )}
        {pista.dibujo}
      </Caja>
      <section className="caja relleno c5 entra" style={{ '--i': 3 } as CSSProperties}>
        <h3>Lo que dicen estos números</h3>
        {d.dichos.length === 0 ? (
          <p className="sub" style={{ margin: '10px 0' }}>
            Nada que destacar. Hacen falta al menos tres servicios iguales para decir algo.
          </p>
        ) : (
          <ul className="lista sangra" style={{ marginTop: 10 }}>
            {d.dichos.map((x) => (
              <li key={x.titulo}>
                <span>
                  <b style={{ whiteSpace: 'normal' }}>{x.titulo}</b>
                  <small>{x.debajo}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 8 }}>
          <Enlace ir="/calendario/turnos">Abrir el horario</Enlace>
        </div>
      </section>
    </div>
  );
}

function UnDiaDeServicios({
  dia,
  fila,
  servicios,
  pista,
}: {
  readonly dia: number;
  readonly fila: number;
  readonly servicios: readonly UnServicioDelPersonal[];
  readonly pista: ReturnType<typeof usarLaPista>['de'];
}) {
  const nombre = elNombreDelDia(dia);
  return (
    <>
      <span className="dia">{nombre}</span>
      {(['comidas', 'cenas'] as const).map((cual, i) => {
        const s = servicios.find((x) => x.dia === dia && x.cual === cual);
        const cien = s === undefined ? null : deCadaCien(s);
        if (s === undefined || cien === null) {
          return (
            <i key={cual} className="nada" aria-label={`${nombre}, ${cual}: sin ventas`}>
              –
            </i>
          );
        }
        const mucho = cien > MUCHO_PERSONAL;
        const fuerza = mucho ? 22 : 10 + Math.min(40, cien) * 0.55;
        return (
          <i
            key={cual}
            style={
              {
                '--i': fila * 4 + i,
                background: `color-mix(in srgb, ${mucho ? 'var(--mal)' : 'var(--personal)'} ${fuerza.toFixed(0)}%, var(--superficie))`,
              } as CSSProperties
            }
            {...pista({
              titulo: `${nombre}, ${cual}`,
              filas: [
                { que: 'Personal', cuanto: euros(s.coste) },
                { que: 'Vendido', cuanto: euros(s.vendido) },
                { que: 'De cada 100 €', cuanto: `${enNumero(cien)} €` },
              ],
            })}
          >
            {enNumero(cien)} €
          </i>
        );
      })}
    </>
  );
}

function LaCabeceraDe({
  quien,
  periodo,
  alCerrar,
}: {
  readonly quien: UnaPersona;
  readonly periodo: string;
  readonly alCerrar: () => void;
}) {
  return (
    <div className="syn">
      <div className="cabecera-p">
        <Avatar nombre={quien.nombre} tamano={56} foto={quien.foto} />
        <div>
          <h3>{quien.nombre}</h3>
          <p>{[quien.puesto, periodo.toLowerCase()].filter((x) => x !== '').join(' · ')}</p>
        </div>
        <button type="button" className="cerrar" aria-label="Cerrar" onClick={alCerrar}>
          <IconoCerrar size={20} />
        </button>
      </div>
    </div>
  );
}

function SuFicha({
  quien: p,
  periodo,
}: {
  readonly quien: UnaPersona;
  readonly periodo: PeriodoDeNegocio;
}) {
  const { permisos } = usarSesion();
  const suMismoPeriodo = p.objetivo?.periodo === periodo && p.meta !== null && p.meta > 0;
  return (
    <div className="syn">
      <div className="de-la-ficha">
        <div className="cuadre">
          {(
            [
              ['Ventas', euros(p.ventas)],
              ['Por hora', p.porHora === null ? '–' : eurosConCentimos(p.porHora)],
              ['Mesas', enNumero(p.mesas)],
            ] as const
          ).map(([que, cuanto]) => (
            <div key={que}>
              <small>{que}</small>
              <b>{cuanto}</b>
            </div>
          ))}
        </div>
        <div className="meta">
          <div className="linea">
            <span>Su objetivo</span>
            <span>
              {p.objetivo === null
                ? 'Sin poner'
                : `${euros(p.objetivo.centimos)} ${alMes(p.objetivo.periodo).toLowerCase()}`}
            </span>
          </div>
          {suMismoPeriodo && (
            <div className="via" aria-hidden>
              <i
                style={
                  {
                    '--p': 'var(--personal)',
                    width: `${Math.min(100, (100 * p.ventas) / p.meta).toFixed(1)}%`,
                  } as CSSProperties
                }
              />
            </div>
          )}
          <div className="pie">
            <span>{suMismoPeriodo ? `Lleva el ${enNumero((100 * p.ventas) / p.meta)} %` : ''}</span>
            {puedeEditar(permisos, 'accion.poner_objetivos') && (
              <Enlace ir={`/equipo/personas?objetivos=${p.personaId}`}>
                {p.objetivo === null ? 'Ponerlo' : 'Cambiarlo'}
              </Enlace>
            )}
          </div>
        </div>
        {p.platos.length > 0 && (
          <div>
            <h3>Lo que más vende</h3>
            <ul className="lista sangra" style={{ marginTop: 8 }}>
              {p.platos.map((plato) => (
                <li key={plato.nombre}>
                  <span className="plato">
                    {plato.foto === null ? (
                      <span className="foto sin-foto" aria-hidden>
                        <IconoCubiertos size={18} />
                      </span>
                    ) : (
                      <img className="foto" src={plato.foto} alt="" loading="lazy" />
                    )}
                    <b>{plato.nombre}</b>
                  </span>
                  <b>{enNumero(plato.uds)}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h3>Sus horas</h3>
          <ul className="lista sangra" style={{ marginTop: 8 }}>
            <li>
              <span>Fichadas</span>
              <b>{enHoras(p.minutos)} h</b>
            </li>
            {p.deMas !== null && p.deMas >= 30 && (
              <li>
                <span>
                  De más<small>Por encima de su contrato</small>
                </span>
                <b>{enHoras(p.deMas)} h</b>
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
