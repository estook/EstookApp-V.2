import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { DIAS_QUE_SE_RECLAMAN, celdaDeCsv, fechaOperativa, masDias } from '@estook/dominio';
import { IconoDescargar, IconoFlechaDerecha } from '@estook/iconos';
import { Segmentado, clases } from '@estook/ui';
import { usarElHuecoDeLosBotones } from '../ganchos/laCabecera.ts';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarLasCuentas } from '../ganchos/usarLasCuentas.ts';
import { euros, porCiento } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { elDiaCorto, hastaCuando, loQueLoExplica } from './comoSeDice.ts';
import type { LasCuentas, UnDiaDeLasCuentas, UnaParte } from './contrato.ts';
import { DondeSeVa } from './DondeSeVa.tsx';
import { ElTotal, type QueTotal } from './ElTotal.tsx';
import { CargandoLasCuentas, NoSeHanLeido } from './Estados.tsx';
import '../centro/centro.css';
import './cuentas.css';

const LOS_PERIODOS = [
  { valor: 'semana', texto: 'Semana' },
  { valor: 'mes', texto: 'Mes' },
  { valor: 'ano', texto: 'Año' },
] as const;
type Periodo = (typeof LOS_PERIODOS)[number]['valor'];

/** Cuántos días se enseñan de una vez en el año: los demás, con «Ver más días». */
const DIAS_DE_UNA_VEZ = 31;

/**
 * **Cuentas** (0232, lámina 9): lo mismo que el Panel, día a día, para encontrar el que se salió. Está en el
 * sitio de Negocio en el plan de gestión.
 */
export function Cuentas() {
  const ancho = usarElAncho();
  const enMovil = ancho === 'movil';
  const { yo } = usarSesion();
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const [abre, setAbre] = useState<QueTotal | null>(null);
  const consulta = usarLasCuentas(periodo);
  const cuentas = consulta.data;
  const hueco = usarElHuecoDeLosBotones(true);
  const dias = cuentas === undefined ? [] : losDiasQueSeEnsenan(cuentas);
  const conAlgo = dias.some((d) => d.como !== 'sin_poner');

  const paraLaGestoria =
    cuentas === undefined || !conAlgo ? null : (
      <button
        type="button"
        className={clases('cc-boton', enMovil && 'ancho')}
        onClick={() => {
          descargar(cuentas, yo?.local?.nombre ?? '');
        }}
      >
        <IconoDescargar size={18} />
        Para la gestoría
      </button>
    );

  return (
    <div className="cc ct">
      {hueco !== null &&
        createPortal(
          <div className="cc ct ct-elegir">
            <Segmentado
              etiqueta="De cuándo"
              opciones={LOS_PERIODOS}
              valor={periodo}
              alElegir={setPeriodo}
              ancho={enMovil}
            />
            {!enMovil && paraLaGestoria}
          </div>,
          hueco,
        )}
      <p className="ct-hasta">{cuentas === undefined ? ' ' : hastaCuando(cuentas)}</p>

      {cuentas === undefined ? (
        consulta.isError ? (
          <NoSeHanLeido
            alReintentar={() => {
              void consulta.refetch();
            }}
          />
        ) : (
          <CargandoLasCuentas />
        )
      ) : (
        <>
          {cuentas.empezado || conAlgo ? (
            <DondeSeVa cuentas={cuentas} />
          ) : (
            <ElPrimero cuentas={cuentas} alAbrir={setAbre} />
          )}
          {dias.length > 0 && (
            <DiaADia
              key={periodo}
              cuentas={cuentas}
              losDias={dias}
              enMovil={enMovil}
              alAbrir={setAbre}
            />
          )}
          {enMovil && paraLaGestoria}
          {cuentas.conTickets && <LoDeOtroPlan />}
          <ElTotal
            abre={abre}
            cuentas={cuentas}
            alCerrar={() => {
              setAbre(null);
            }}
          />
        </>
      )}
    </div>
  );
}

/**
 * Los días de antes de empezar no son días que falten: «Sin poner» sale desde el primero que se puso, y
 * siempre los siete últimos, que son los que se reclaman.
 */
function losDiasQueSeEnsenan(cuentas: LasCuentas): readonly UnDiaDeLasCuentas[] {
  const primero = cuentas.dias.findLast((d) => d.como !== 'sin_poner')?.fecha;
  const hace7 = masDias(fechaOperativa(cuentas.hoy), -DIAS_QUE_SE_RECLAMAN);
  const desde = primero !== undefined && primero < hace7 ? primero : hace7;
  return cuentas.dias.filter((d) => d.fecha >= desde);
}

/** Sin ningún total todavía: qué sale aquí y cómo se empieza. */
function ElPrimero({
  cuentas,
  alAbrir,
}: {
  readonly cuentas: LasCuentas;
  readonly alAbrir: (que: QueTotal) => void;
}) {
  const falta = cuentas.faltan.at(-1);
  return (
    <section className="cc-tarjeta ct-pregunta" aria-label="Para empezar">
      <div>
        <h2>Pon el total de un día y empieza</h2>
        <p>Aquí verás, de lo que se vende, cuánto se va en género y en personal.</p>
      </div>
      {cuentas.puedePoner && falta !== undefined && (
        <button
          type="button"
          className="cc-boton principal"
          onClick={() => {
            alAbrir({ fecha: falta });
          }}
        >
          Poner el total
        </button>
      )}
    </section>
  );
}

/** Quien viene de Estook TPV sigue pudiendo ver y descargar lo que emitió. */
function LoDeOtroPlan() {
  const navegar = useNavigate();
  return (
    <button
      type="button"
      className="cc-tarjeta cc-fila"
      onClick={() => {
        void navegar('/cuentas/tickets-y-facturas');
      }}
    >
      <span className="cuerpo">
        <span className="que">Tickets y facturas</span>
        <span className="porque">Los que emitiste con Estook TPV. Se pueden ver y descargar.</span>
      </span>
      <IconoFlechaDerecha size={18} />
    </button>
  );
}

function DiaADia({
  cuentas,
  losDias,
  enMovil,
  alAbrir,
}: {
  readonly cuentas: LasCuentas;
  readonly losDias: readonly UnDiaDeLasCuentas[];
  readonly enMovil: boolean;
  readonly alAbrir: (que: QueTotal) => void;
}) {
  const [todos, setTodos] = useState(false);
  const dias = todos ? cuentas.dias : losDias.slice(0, DIAS_DE_UNA_VEZ);
  // También los de antes de empezar: quien quiera traer sus totales de otros meses los pone ahí.
  const quedan = cuentas.dias.length - dias.length;
  /** Lo de Estook TPV no se cambia aquí; lo demás, quien pone los totales. */
  const seAbre = (d: UnDiaDeLasCuentas) => cuentas.puedePoner && d.origen !== 'tpv';
  const pasaDe = (parte: UnaParte | null, objetivo: number | null | undefined) =>
    parte?.porciento != null && objetivo != null && Math.trunc(parte.porciento) > objetivo;
  /** Un día suelto se sale solo si se sale de verdad: 3 puntos o más. Las compras no van por días. */
  const seSale = (parte: UnaParte | null, objetivo: number | null | undefined) =>
    pasaDe(parte, objetivo == null ? objetivo : objetivo + 3);

  const verMas = quedan > 0 && (
    <button
      type="button"
      className="cc-boton suelto ancho"
      onClick={() => {
        setTodos(true);
      }}
    >
      Ver {quedan === 1 ? 'el día que falta' : `los otros ${String(quedan)} días`}
    </button>
  );

  if (enMovil) {
    return (
      <>
        <ul className="cc-tarjeta" aria-label="Día a día">
          {dias.map((d) => {
            const dentro = (
              <>
                <span className="cuerpo">
                  <span className="que">{elDiaCorto(d.fecha)}</span>
                  {d.como === 'con_total' && (
                    <span className="porque">
                      {d.genero !== null && (
                        <>
                          Género{' '}
                          <span
                            className={clases(seSale(d.genero, cuentas.genero?.objetivo) && 'mal')}
                          >
                            {enPuntos(d.genero)}
                          </span>
                        </>
                      )}
                      {d.genero !== null && d.personal !== null && ' · '}
                      {d.personal !== null && (
                        <>
                          Personal{' '}
                          <span
                            className={clases(
                              seSale(d.personal, cuentas.personal?.objetivo) && 'mal',
                            )}
                          >
                            {enPuntos(d.personal)}
                          </span>
                        </>
                      )}
                    </span>
                  )}
                </span>
                <span className="cifra">
                  {d.como === 'con_total' ? (
                    <b>{euros(d.vendido ?? 0)}</b>
                  ) : (
                    <span className={clases('ct-sin', d.como === 'sin_poner' && 'atencion')}>
                      {d.como === 'no_se_abrio' ? 'Cerrado' : 'Sin poner'}
                    </span>
                  )}
                </span>
              </>
            );
            return (
              <li key={d.fecha}>
                {seAbre(d) ? (
                  <button
                    type="button"
                    className="cc-fila"
                    onClick={() => {
                      alAbrir({ fecha: d.fecha });
                    }}
                  >
                    {dentro}
                  </button>
                ) : (
                  <div className="cc-fila">{dentro}</div>
                )}
              </li>
            );
          })}
        </ul>
        {verMas}
      </>
    );
  }

  return (
    <>
      <div className="cc-tarjeta">
        <table className="cc-tabla apretada ct-dias">
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="col" className="num">
                Vendido, sin IVA
              </th>
              {cuentas.genero !== null && (
                <th scope="col" colSpan={2} className="num">
                  Género comprado
                </th>
              )}
              {cuentas.personal !== null && (
                <th scope="col" colSpan={2} className="num">
                  Personal
                </th>
              )}
              <th scope="col">
                <span className="sr-only">Detalle</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {dias.map((d) => {
              const explica = loQueLoExplica(d);
              const conSuyo = d.como === 'con_total';
              return (
                <tr
                  key={d.fecha}
                  className={clases(seAbre(d) && 'se-toca')}
                  {...(seAbre(d)
                    ? {
                        onClick: () => {
                          alAbrir({ fecha: d.fecha });
                        },
                      }
                    : {})}
                >
                  <td className="font-semibold">{elDiaCorto(d.fecha)}</td>
                  <td className={clases('num', conSuyo ? 'font-bold' : 'suave')}>
                    {conSuyo ? (
                      euros(d.vendido ?? 0)
                    ) : (
                      <span className={clases(d.como === 'sin_poner' && 'atencion')}>
                        {d.como === 'no_se_abrio' ? 'Cerrado' : 'Sin poner'}
                      </span>
                    )}
                  </td>
                  {cuentas.genero !== null && (
                    <LaParte
                      parte={conSuyo ? d.genero : null}
                      seSale={seSale(d.genero, cuentas.genero.objetivo)}
                    />
                  )}
                  {cuentas.personal !== null && (
                    <LaParte
                      parte={conSuyo ? d.personal : null}
                      seSale={seSale(d.personal, cuentas.personal.objetivo)}
                    />
                  )}
                  <td>
                    <span className="ct-detalle">
                      {seAbre(d) && (
                        <button
                          type="button"
                          aria-label={`${elDiaCorto(d.fecha)}: ${
                            d.como === 'sin_poner' ? 'poner su total' : 'cambiar su total'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            alAbrir({ fecha: d.fecha });
                          }}
                        >
                          <IconoFlechaDerecha size={16} />
                        </button>
                      )}
                      {explica !== null && <span className="suave">{explica}</span>}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {verMas}
    </>
  );
}

function LaParte({ parte, seSale }: { readonly parte: UnaParte | null; readonly seSale: boolean }) {
  return (
    <>
      <td className="num suave">{parte === null ? '' : euros(parte.importe)}</td>
      <td className={clases('num font-bold', seSale && parte !== null && 'mal')}>
        {parte === null ? '' : enPuntos(parte)}
      </td>
    </>
  );
}

const enPuntos = (parte: UnaParte) =>
  parte.porciento === null ? '—' : porCiento(parte.porciento, 0);

// ── Para la gestoría ──────────────────────────────────────────────────────────────

const enCoste = (cuanto: number | null) =>
  cuanto === null ? '' : (cuanto / 100).toFixed(2).replace('.', ',');

/** Una hoja de cálculo con un día por fila. Con `;` y BOM, que es como la abre un Excel español. */
function descargar(cuentas: LasCuentas, local: string): void {
  const cabecera = [
    'Fecha',
    'Total de caja, con IVA (€)',
    'Vendido, sin IVA (€)',
    ...(cuentas.genero === null ? [] : ['Género comprado, sin IVA (€)', 'Albaranes']),
    ...(cuentas.personal === null ? [] : ['Personal (€)']),
    'De dónde sale',
    'Quién lo puso',
  ];
  const filas = [...cuentas.dias]
    .reverse()
    .map((d) => [
      d.fecha.split('-').reverse().join('/'),
      enCoste(d.totalConIva),
      enCoste(d.vendido),
      ...(cuentas.genero === null ? [] : [enCoste(d.genero?.importe ?? null), d.albaranes]),
      ...(cuentas.personal === null ? [] : [enCoste(d.personal?.importe ?? null)]),
      d.como === 'no_se_abrio'
        ? 'Cerrado'
        : d.como === 'sin_poner'
          ? 'Sin poner'
          : d.origen === 'tpv'
            ? 'Estook TPV'
            : 'Total del día',
      d.quien ?? '',
    ]);
  const csv = [cabecera, ...filas].map((fila) => fila.map(celdaDeCsv).join(';')).join('\r\n');
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  enlace.download = `cuentas-${local
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(
      /^-|-$/g,
      '',
    )}-${cuentas.desde}-a-${cuentas.hasta < cuentas.hoy ? cuentas.hasta : cuentas.hoy}.csv`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
