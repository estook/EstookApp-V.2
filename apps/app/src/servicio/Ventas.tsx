import { useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { alCentimo, ticketMedio } from '@estook/dominio';
import { Aviso, Boton, Cargando, EstadoVacio, Selector } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarAccion } from '../ganchos/usarAccion.ts';
import { BotonDeAccion } from '../acciones/BotonDeAccion.tsx';
import type { LoDeUnaPlataforma, MisCierres, UnCierre } from './contrato.ts';
import { comoDinero } from '../almacen/contrato.ts';
import { BarraDeCanales, EnlaceAAjustes, PastillaDelCuadre, Punto } from './LoVendido.tsx';
import {
  COLOR_DEL_CANAL,
  NOMBRE_DE_LA_PLATAFORMA,
  elDiaMini,
  elPorcentaje,
  enSuOrden,
  enEurosRedondos,
  laHora,
  laVariacion,
  loQueSeLlevan,
  loVendidoPorTodas,
  losCancelados,
  otroDia,
} from './loVendido.ts';

/**
 * Negocio · Ventas (M6½).
 *
 * «Si le das a "ver" en el cuadrado del Panel, te lleva a la app donde se explica
 * más a fondo las ganancias, que es Negocio.» Esto es esa pantalla, con lo único
 * que se puede decir de verdad hoy: **lo que ha entrado, y cuánto de eso se ha
 * ido en género**.
 *
 * ── El food cost, que es la cifra que no existía ────────────────────────────
 *
 * Con los cierres de caja y el libro de movimientos, Estook puede decir qué
 * porcentaje de lo que se factura se va en comida. Se calcula con **lo que se
 * gasta** —salidas y mermas, a coste medio— y no con lo que se compra: un día que
 * llega un pedido grande no tiene un food cost del 300 %, tiene el de siempre y
 * una compra.
 *
 * ── Lo de Uber Eats y Glovo (M29 · 2 · 3, 0193; maqueta aprobada el 18-dic) ──
 *
 * Lo vendido por las plataformas **es facturado**: suma en las cifras, en «Cómo se vendió», en el día a
 * día y en cada cierre, siempre separado por canal. **Lo que se llevan es un gasto** (Richi, 17-dic:
 * «muuuy importante»), en su tarjeta y aparte: no se resta de lo facturado.
 *
 * Y lo que **no** es: el margen entero, Pulse y la comparativa con el año pasado,
 * que son M21. Por eso este destino se llama «Ventas» y no «Resumen»: dice
 * exactamente lo que trae.
 */

/** Los cierres que se ven de cada vez en «Cada cierre» (0193): «Ver más cierres», de 30 en 30. */
const CIERRES_POR_VEZ = 30;

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function Ventas() {
  const { cliente, yo } = usarSesion();
  // Con Estook TPV, el día lo cierra la caja (0144): aquí no se ofrece cerrarlo. Lo que cerró la
  // caja abre su día en «Cierres de caja»; lo que se cerró a mano antes de tenerla, como siempre.
  const conEstookTpv = yo?.cuenta?.conEstookTpv === true;
  const navegar = useNavigate();
  const cerrarCaja = usarAccion('cerrar-caja');
  const [dias, setDias] = useState('30');
  const [cuantosCierres, setCuantosCierres] = useState(CIERRES_POR_VEZ);

  // **Cómo se cobró** (0145; Richi, 11-nov): con Estook TPV, de cada cobro, también lo de hoy sin
  // cerrar; sin él, de los cierres, con lo que se apuntó de efectivo y tarjeta.
  const cobros = useQuery({
    queryKey: ['los_cobros', 'resumen', dias],
    enabled: conEstookTpv,
    queryFn: async () => {
      const r = await cliente.consultar<{
        totales: {
          total: number;
          efectivo: number;
          tarjeta: number;
          bizum: number;
          cheque: number;
          cobros: number;
        };
      }>('los_cobros', { dias });
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos.totales;
    },
  });

  const consulta = useQuery({
    queryKey: ['mis_cierres', 'ventas', dias],
    queryFn: async (): Promise<MisCierres> => {
      // Los días y no la fecha: la fecha la pone el servidor (regla 10).
      const respuesta = await cliente.consultar<MisCierres>('mis_cierres', {
        dias,
        limite: '400',
      });
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
  const desde = consulta.data?.desde;
  const hasta = consulta.data?.hasta;

  // **Frente al periodo de antes** (0193): los mismos días, justo antes. Las fechas, las del servidor.
  const largo = Number(dias);
  const antes = useQuery({
    queryKey: ['mis_cierres', 'antes', desde],
    enabled: desde !== undefined,
    queryFn: async () => {
      const inicio = desde ?? '';
      const r = await cliente.consultar<MisCierres>('mis_cierres', {
        desde: otroDia(inicio, -largo),
        hasta: otroDia(inicio, -1),
        limite: '400',
      });
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
  });
  // **La previsión del mes** (0193): lo facturado desde el día 1, a este ritmo hasta el último.
  const primeroDelMes = hasta === undefined ? undefined : `${hasta.slice(0, 8)}01`;
  const delMes = useQuery({
    queryKey: ['mis_cierres', 'mes', hasta],
    enabled: hasta !== undefined,
    queryFn: async () => {
      const r = await cliente.consultar<MisCierres>('mis_cierres', {
        desde: primeroDelMes ?? '',
        hasta: hasta ?? '',
        limite: '400',
      });
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
  });

  if (consulta.isPending) {
    return (
      <div className="py-e6">
        <Cargando que="tus ventas" forma="cifra" alto />
      </div>
    );
  }

  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer tus ventas">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }

  const datos = consulta.data;
  const tickets = datos.cierres.reduce((suma, c) => suma + (c.tickets ?? 0), 0);
  // **Sin IVA, como todo Negocio** (la Auditoría 3, 16.3; Richi, 28-nov). Cómo se vendió es la caja y
  // lo que pagó el cliente: va con IVA, y lo dice.
  const conTickets = datos.cierres
    .filter((c) => c.tickets !== null)
    .reduce((suma, c) => suma + c.sinIvaCentimos, 0);
  const medio = ticketMedio(conTickets, tickets === 0 ? null : tickets);
  const facturado = datos.vendidoSinIvaDelPeriodoCentimos ?? datos.sinIvaDelPeriodoCentimos;
  const facturadoAntes =
    antes.data === undefined
      ? undefined
      : (antes.data.vendidoSinIvaDelPeriodoCentimos ?? antes.data.sinIvaDelPeriodoCentimos);
  const variacion = laVariacion(facturado, facturadoAntes);
  const plataformas = enSuOrden(datos.plataformasDelPeriodo);
  const porPlataformas = loVendidoPorTodas(plataformas);
  const gastos = datos.gastosDePlataformasCentimos ?? loQueSeLlevan(plataformas);

  // Lo de la caja, con IVA: con Estook TPV, de cada cobro; sin él, de lo apuntado al cerrar.
  const caja = conEstookTpv
    ? cobros.data === undefined
      ? null
      : {
          total: cobros.data.total,
          tarjeta: cobros.data.tarjeta,
          efectivo: cobros.data.efectivo,
          otros: cobros.data.bizum + cobros.data.cheque,
        }
    : {
        total: datos.cierres.reduce((suma, c) => suma + c.totalCentimos, 0),
        tarjeta: datos.cierres.reduce((suma, c) => suma + (c.tarjetaCentimos ?? 0), 0),
        efectivo: datos.cierres.reduce((suma, c) => suma + (c.efectivoCentimos ?? 0), 0),
        otros: datos.cierres.reduce((suma, c) => suma + (c.otrosCentimos ?? 0), 0),
      };

  // La previsión: lo que se lleva del mes, por los días que van, por los que tiene.
  const mes = delMes.data;
  const prevision =
    mes === undefined || hasta === undefined
      ? null
      : (() => {
          const van = Number(hasta.slice(8, 10));
          const [anio, numMes] = [Number(hasta.slice(0, 4)), Number(hasta.slice(5, 7))];
          const tiene = new Date(Date.UTC(anio, numMes, 0)).getUTCDate();
          const llevas = mes.vendidoSinIvaDelPeriodoCentimos ?? mes.sinIvaDelPeriodoCentimos;
          return {
            llevas,
            van,
            mes: MESES[numMes - 1] ?? '',
            total: van === 0 ? 0 : (llevas / van) * tiene,
          };
        })();

  const queAntes =
    largo === 1
      ? 'frente al día anterior'
      : largo === 7
        ? 'frente a la semana anterior'
        : `frente a los ${String(largo)} días anteriores`;
  const abrir = (c: UnCierre) => {
    void navegar(
      `/servicio/jornada/cierre?${conEstookTpv && c.origen === 'tpv' ? 'dia' : 'fecha'}=${c.fecha}`,
    );
  };

  return (
    <div className="lo-vendido">
      {/* «¿Cómo entran tus ventas?» ya no se pregunta aquí (26-sep): salía en cuatro
          sitios. Queda en el Panel, en Ajustes y al cerrar la caja. */}

      <div className="flex flex-wrap items-end justify-between gap-e3">
        <div className="min-w-[12rem]">
          <Selector
            etiqueta="Periodo"
            opciones={[
              { valor: '1', texto: 'Hoy' },
              { valor: '7', texto: 'Última semana' },
              { valor: '30', texto: 'Último mes' },
              { valor: '90', texto: 'Últimos tres meses' },
              { valor: '365', texto: 'Último año' },
            ]}
            value={dias}
            onChange={(e) => {
              setDias(e.currentTarget.value);
              setCuantosCierres(CIERRES_POR_VEZ);
            }}
          />
        </div>
        {datos.puedeCerrar && !datos.hoyEstaCerrado && !conEstookTpv && (
          <Boton
            tono="principal"
            onClick={() => {
              void navegar('/servicio/jornada/cierre');
            }}
          >
            Cerrar la caja de hoy
          </Boton>
        )}
      </div>

      <div className={datos.puedeVerCostes ? 'kpis cuatro' : 'kpis'}>
        <section className="kpi destacado neg">
          <span className="e">Facturado · sin IVA</span>
          <span className="v">{comoDinero(facturado)}</span>
          <span className="p">
            {variacion === null ? (
              `${String(datos.diasConVentas)} ${datos.diasConVentas === 1 ? 'día cerrado' : 'días cerrados'}`
            ) : (
              <>
                <span className={variacion.sube ? 'sube' : 'baja'}>{variacion.texto}</span>{' '}
                {queAntes}
              </>
            )}
          </span>
        </section>
        <section className="kpi">
          <span className="e">Ticket medio · sin IVA</span>
          <span className="v">{medio === null ? '—' : comoDinero(medio)}</span>
          <span className="p">
            {medio === null
              ? 'Apunta los tickets al cerrar'
              : `${String(tickets)} tickets de la caja`}
          </span>
        </section>
        {datos.puedeVerCostes && (
          <section className="kpi">
            <span className="e">Food cost</span>
            <span className="v">
              {datos.foodCost === null || datos.foodCost === undefined
                ? '—'
                : `${datos.foodCost.toLocaleString('es-ES')} %`}
            </span>
            <span className="p">Género gastado sobre todo lo facturado</span>
          </section>
        )}
        <section className="kpi">
          <span className="e">
            Previsión{prevision === null ? ' del mes' : ` de ${prevision.mes}`} · sin IVA
          </span>
          <span className="v">
            {prevision === null || prevision.llevas === 0
              ? '—'
              : `≈ ${enEurosRedondos(prevision.total)}`}
          </span>
          <span className="p">
            {prevision === null
              ? 'Calculando…'
              : prevision.llevas === 0
                ? 'Todavía no hay ventas este mes'
                : `Llevas ${enEurosRedondos(prevision.llevas)} en ${String(prevision.van)} ${prevision.van === 1 ? 'día' : 'días'}; a este ritmo`}
          </span>
        </section>
      </div>

      <div className="dos-col">
        <section className="tarjeta">
          <h3>Cómo se vendió · con IVA</h3>
          {caja === null ? (
            <Cargando que="los cobros" forma="cifra" />
          ) : (
            <ComoSeVendio caja={caja} tickets={tickets} plataformas={plataformas} />
          )}
        </section>
        {plataformas.length > 0 && (
          <section className="tarjeta">
            <h3>Gastos de las plataformas</h3>
            {plataformas.map((p) => (
              <div className="fila" key={p.plataforma}>
                <span className="q">
                  <Punto color={COLOR_DEL_CANAL[p.plataforma]} />{' '}
                  {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}
                </span>
                <span className="c">{comoDinero(p.comision + p.envase)}</span>
                <span className="dt">
                  {[
                    p.vendido > 0
                      ? `Comisión del ${elPorcentaje(p.comision, p.vendido).replace(',0 %', ' %')}, ${comoDinero(p.comision)}`
                      : `Comisión, ${comoDinero(p.comision)}`,
                    p.envase > 0 ? `${String(p.pedidos)} envases, ${comoDinero(p.envase)}` : null,
                  ]
                    .filter((x) => x !== null)
                    .join(' · ')}
                </span>
              </div>
            ))}
            <div className="fila fuerte" style={{ color: 'var(--neg)' }}>
              <span className="q">Total de gastos</span>
              <span className="c">{comoDinero(gastos)}</span>
            </div>
            {porPlataformas > 0 && (
              <div className="prevision" style={{ marginTop: 10, background: 'var(--negbg)' }}>
                <span>De cada 100 € que vendes con ellas, se llevan</span>
                <b>{comoDinero(alCentimo((gastos / porPlataformas) * 10_000))}</b>
              </div>
            )}
            <p className="aparte">
              Se calculan con la comisión y el envase de cada plataforma en <EnlaceAAjustes />. Es
              un gasto: no se resta de lo facturado.
            </p>
          </section>
        )}
      </div>

      <section className="tarjeta">
        <h3>Día a día · sin IVA</h3>
        {datos.cierres.length === 0 ? (
          <EstadoVacio
            compacto
            dibujo="caja"
            acento="var(--color-app-negocio)"
            titulo="Todavía no hay cajas cerradas"
            frase={
              conEstookTpv
                ? 'En cuanto se cierre la primera en Estook TPV, aquí verás lo que entra cada día.'
                : 'En cuanto cierres la primera, aquí verás lo que entra cada día.'
            }
            {...(cerrarCaja === null
              ? {
                  sinAccionPorque: conEstookTpv
                    ? 'La caja se cierra en Estook TPV.'
                    : 'La caja la cierra quien lleva el local o la sala.',
                }
              : { accion: <BotonDeAccion accion={cerrarCaja} texto="Cerrar la caja de hoy" /> })}
          />
        ) : (
          <DiaADia
            cierres={datos.cierres}
            desde={datos.desde}
            hasta={datos.hasta}
            alAbrir={abrir}
          />
        )}
      </section>

      {datos.cierres.length > 0 && (
        <section className="tarjeta">
          <h3>Cada cierre</h3>
          <div className="tabla-ancha">
            <table className="clic">
              <thead>
                <tr>
                  <th>Día</th>
                  <th>Abrió – cerró</th>
                  <th className="n">Caja</th>
                  <th className="n">Plataformas</th>
                  <th className="n">Vendido</th>
                  <th>Cajón</th>
                  {datos.puedeVerCostes && <th className="n">Food cost</th>}
                  <th />
                </tr>
              </thead>
              <tbody>
                {datos.cierres.slice(0, cuantosCierres).map((c) => {
                  const suyas = loVendidoPorTodas(c.plataformas ?? []);
                  return (
                    <tr
                      key={c.cierreId}
                      tabIndex={0}
                      onClick={() => {
                        abrir(c);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') abrir(c);
                      }}
                    >
                      <td>
                        <b>{elDiaMini(c.fecha)}</b>
                      </td>
                      <td>
                        {c.caja == null
                          ? '—'
                          : `${laHora(c.caja.abrioEn)} – ${c.caja.cerroEn === null ? 'abierta' : laHora(c.caja.cerroEn)}`}
                      </td>
                      <td className="n">{comoDinero(c.totalCentimos)}</td>
                      <td className="n">{suyas === 0 ? '—' : comoDinero(suyas)}</td>
                      <td className="n">
                        <b>{comoDinero(c.vendidoCentimos ?? c.totalCentimos + suyas)}</b>
                      </td>
                      <td>
                        {c.caja == null ? (
                          '—'
                        ) : (
                          <PastillaDelCuadre diferencia={c.caja.diferencia} chip />
                        )}
                      </td>
                      {datos.puedeVerCostes && (
                        <td className="n">
                          {c.foodCost === null || c.foodCost === undefined
                            ? '—'
                            : `${c.foodCost.toLocaleString('es-ES')} %`}
                        </td>
                      )}
                      <td className="ver">Ver ›</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {datos.cierres.length > cuantosCierres && (
            <button
              type="button"
              className="ver-mas"
              onClick={() => {
                setCuantosCierres((n) => n + CIERRES_POR_VEZ);
              }}
            >
              Ver más cierres
            </button>
          )}
        </section>
      )}
    </div>
  );
}

/** « · 26,3 %»; nada si no se vendió nada, para que no quede «Caja ·». */
function conSuParte(parte: number, todo: number): string {
  const cuanto = elPorcentaje(parte, todo);
  return cuanto === '' ? '' : ` · ${cuanto}`;
}

/**
 * **Cómo se vendió** (0193; antes «Cómo se cobró», 0145): la caja, con cómo se cobró, y cada
 * plataforma con sus pedidos; al final, lo vendido. Con IVA: es lo que pagó el cliente.
 */
function ComoSeVendio({
  caja,
  tickets,
  plataformas,
}: {
  readonly caja: {
    readonly total: number;
    readonly tarjeta: number;
    readonly efectivo: number;
    readonly otros: number;
  };
  readonly tickets: number;
  readonly plataformas: readonly LoDeUnaPlataforma[];
}) {
  const vendido = caja.total + loVendidoPorTodas(plataformas);
  return (
    <div role="group" aria-label="Cómo se vendió">
      <BarraDeCanales caja={caja.total} plataformas={plataformas} grande />
      <div className="fila" style={{ marginTop: 8 }}>
        <span className="q">
          <Punto color={COLOR_DEL_CANAL.caja} /> Caja{conSuParte(caja.total, vendido)}
        </span>
        <span className="c">{comoDinero(caja.total)}</span>
        <span className="dt">
          {[
            `Tarjeta ${comoDinero(caja.tarjeta)}`,
            `Efectivo ${comoDinero(caja.efectivo)}`,
            caja.otros > 0 ? `Bizum y cheques ${comoDinero(caja.otros)}` : null,
            tickets > 0 ? `${String(tickets)} tickets` : null,
          ]
            .filter((x) => x !== null)
            .join(' · ')}
        </span>
      </div>
      {plataformas.map((p) => (
        <div className="fila" key={p.plataforma}>
          <span className="q">
            <Punto color={COLOR_DEL_CANAL[p.plataforma]} /> {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}
            {conSuParte(p.vendido, vendido)}
          </span>
          <span className="c">{comoDinero(p.vendido)}</span>
          <span className="dt">
            {[
              p.pedidos === 1 ? '1 pedido' : `${String(p.pedidos)} pedidos`,
              p.pedidos > 0 ? `pedido medio ${comoDinero(p.vendido / p.pedidos)}` : null,
              p.cancelados === undefined || p.cancelados === 0
                ? null
                : losCancelados(p.cancelados, false),
            ]
              .filter((x) => x !== null)
              .join(' · ')}
          </span>
        </div>
      ))}
      <div className="fila fuerte">
        <span className="q">Vendido</span>
        <span className="c">{comoDinero(vendido)}</span>
      </div>
    </div>
  );
}

/**
 * **Día a día, sin IVA** (0193): cada día, la caja, Uber Eats y Glovo apilados. Al pasar el ratón, su
 * detalle; al tocarlo, su cierre. **Hasta tres meses, un hueco por día del periodo**: el día que no se
 * abrió se ve vacío, y el eje dice la verdad. Con el año, solo los días con cierre: 365 columnas no se
 * leen.
 */
const DIAS_CON_HUECO = 92;

function DiaADia({
  cierres,
  desde,
  hasta,
  alAbrir,
}: {
  readonly cierres: readonly UnCierre[];
  readonly desde: string;
  readonly hasta: string;
  readonly alAbrir: (c: UnCierre) => void;
}) {
  const [encima, setEncima] = useState<number | null>(null);
  const deCadaDia = new Map(
    cierres.map((c) => {
      const plataformas = c.plataformas ?? [];
      const uber = plataformas.find((p) => p.plataforma === 'uber_eats');
      const deUber = uber === undefined ? 0 : (uber.sinIva ?? 0);
      // Glovo no da el sin IVA de cada pedido: lo que queda de lo vendido sin IVA del día.
      const deGlovo = Math.max(
        0,
        (c.vendidoSinIvaCentimos ?? c.sinIvaCentimos) - c.sinIvaCentimos - deUber,
      );
      return [c.fecha, { cierre: c, caja: c.sinIvaCentimos, uber: deUber, glovo: deGlovo }];
    }),
  );
  const fechas: string[] = [];
  for (let f = desde; f <= hasta && fechas.length <= DIAS_CON_HUECO; f = otroDia(f, 1)) {
    fechas.push(f);
  }
  const huecos =
    fechas.length <= DIAS_CON_HUECO
      ? fechas.map((fecha) => ({ fecha, dia: deCadaDia.get(fecha) }))
      : [...cierres].reverse().map((c) => ({ fecha: c.fecha, dia: deCadaDia.get(c.fecha) }));
  const tope = Math.max(
    1,
    ...huecos.map(({ dia }) => (dia === undefined ? 0 : dia.caja + dia.uber + dia.glovo)),
  );
  const visto = encima === null ? undefined : huecos[encima]?.dia;
  const total = (d: { caja: number; uber: number; glovo: number }) => d.caja + d.uber + d.glovo;
  const hayUber = cierres.some((c) =>
    (c.plataformas ?? []).some((p) => p.plataforma === 'uber_eats'),
  );
  const hayGlovo = cierres.some((c) => (c.plataformas ?? []).some((p) => p.plataforma === 'glovo'));
  const ejes =
    huecos.length === 1
      ? [huecos[0]?.fecha]
      : [huecos[0]?.fecha, huecos[Math.floor(huecos.length / 2)]?.fecha, huecos.at(-1)?.fecha];
  return (
    <>
      <div className="grafica2" aria-label="Lo facturado cada día, sin IVA">
        {visto !== undefined && encima !== null && (
          <div
            className="globo si"
            style={{
              left: `clamp(110px, ${String(((encima + 0.5) / huecos.length) * 100)}%, calc(100% - 110px))`,
              top: `${String(100 - (total(visto) / tope) * 100)}%`,
            }}
          >
            <b>{elDiaMini(visto.cierre.fecha)}</b>
            <div>
              <span>Caja</span>
              <span>{comoDinero(visto.caja)}</span>
            </div>
            {visto.uber > 0 && (
              <div>
                <span>Uber Eats</span>
                <span>{comoDinero(visto.uber)}</span>
              </div>
            )}
            {visto.glovo > 0 && (
              <div>
                <span>Glovo</span>
                <span>{comoDinero(visto.glovo)}</span>
              </div>
            )}
            <div className="suma">
              <b>Total</b>
              <b>{comoDinero(total(visto))}</b>
            </div>
            <div className="ir">Toca para abrir su cierre ›</div>
          </div>
        )}
        {huecos.map(({ fecha, dia }, i) =>
          dia === undefined ? (
            <div key={fecha} className="col vacia" aria-hidden="true" />
          ) : (
            <div
              key={fecha}
              className="col"
              role="button"
              tabIndex={0}
              aria-label={`${elDiaMini(fecha)}: ${comoDinero(total(dia))}`}
              onMouseEnter={() => {
                setEncima(i);
              }}
              onFocus={() => {
                setEncima(i);
              }}
              onMouseLeave={() => {
                setEncima(null);
              }}
              onBlur={() => {
                setEncima(null);
              }}
              onClick={() => {
                alAbrir(dia.cierre);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') alAbrir(dia.cierre);
              }}
            >
              {(
                [
                  [dia.caja, COLOR_DEL_CANAL.caja],
                  [dia.uber, COLOR_DEL_CANAL.uber_eats],
                  [dia.glovo, COLOR_DEL_CANAL.glovo],
                ] as const
              )
                .filter(([v]) => v > 0)
                .map(([v, color]) => (
                  <i
                    key={color}
                    style={
                      {
                        height: `${String((v / tope) * 100)}%`,
                        background: color,
                        '--n': i,
                      } as CSSProperties
                    }
                  />
                ))}
            </div>
          ),
        )}
      </div>
      <div className={ejes.length === 1 ? 'ejes uno' : 'ejes'}>
        {ejes.map((f, i) => (
          <span key={`${f ?? ''}-${String(i)}`}>
            {f === undefined ? '' : elDiaMini(f).slice(4)}
          </span>
        ))}
      </div>
      <div className="leyenda">
        <span className="chip">
          <Punto color={COLOR_DEL_CANAL.caja} />
          Caja
        </span>
        {hayUber && (
          <span className="chip">
            <Punto color={COLOR_DEL_CANAL.uber_eats} />
            Uber Eats
          </span>
        )}
        {hayGlovo && (
          <span className="chip">
            <Punto color={COLOR_DEL_CANAL.glovo} />
            Glovo
          </span>
        )}
        <span className="suave" style={{ fontSize: 13, marginLeft: 'auto' }}>
          Pasa el ratón por un día para ver su detalle; tócalo para abrir su cierre
        </span>
      </div>
    </>
  );
}
