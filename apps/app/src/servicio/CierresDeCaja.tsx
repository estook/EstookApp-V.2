import { useState, type ReactNode } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA,
  enDinero,
  laCajaDeOtroDia,
  laDiferenciaEnTexto,
  type MotivoDeLaDiferencia,
} from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import { Cargando, EstadoVacio, Tarjeta } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import type { LoDeUnaPlataforma, Plataforma } from './contrato.ts';
import { comoSeLeeElDia } from './contrato.ts';
import { BarraDeCanales, EnlaceAAjustes, PastillaDelCuadre, Punto } from './LoVendido.tsx';
import {
  CLASE_DEL_CANAL,
  COLOR_DEL_CANAL,
  NOMBRE_DE_LA_PLATAFORMA,
  claseDelCuadre,
  cuantoDuro,
  elDiaCorto,
  elDiaDeLaSemana,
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
import { usarEsMovil } from '../ganchos/usarEsMovil.ts';

/**
 * **Servicio › Jornada › Cierres de caja** (0142 y 0144; maqueta del 9-nov, tramo 5): con Estook TPV,
 * **solo para ver**. La caja se abre y se cierra en el TPV, y aquí llegan sus cierres:
 *
 *   · **hoy, en vivo**: lo vendido hasta ahora con las plataformas, lo que hay en cada cajón y la
 *     previsión al cierre, la del Panel (0193)
 *   · **un día por fila**, con sus horas, lo vendido por canal y si cuadra («Con diferencia» y «Buscar
 *     un día»), **de 30 en 30 días** con «Ver más días» (0193)
 *   · al tocarlo, **el día entero**: lo vendido y de dónde sale, el cuadre de cada caja con su Z (como
 *     Toast; Richi, 9-nov), lo que se llevan las plataformas y sus pedidos, de 25 en 25 (0193)
 *
 * **Lo de Uber Eats y Glovo** (M29 · 2 · 3, 0193; maqueta aprobada el 18-dic): lo cobran ellas, así que
 * suma en lo vendido y **no en el cajón**: el arqueo no cambia. Lo que se llevan es un gasto, aparte.
 *
 * **R3 · 2 · 1** (0152): una caja entregada a media tarde sale en dos tarjetas, la de quien la entregó
 * con su arqueo y la de quien la recibió; y las propinas en efectivo. Desde la 0140, las del cajón
 * suman en lo que debería haber y las del bote salen aparte, sin sumar; el reparto se fue.
 *
 * **Cada día por separado** (0170): una caja del sábado cerrada el lunes va a su cierre día a día,
 * con el corte de la jornada. El día en que se abrió lleva su Z entero (el recuento, la diferencia);
 * los demás, solo lo cobrado ese día. Mientras sigue abierta, «Hoy, en vivo» lo dice en ámbar.
 */

interface UnaCajaDeHoy {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abiertaPor: string;
  readonly desde: string;
  readonly enElCajon: number;
  readonly tarjeta: number;
  readonly tickets: number;
  /** 0170. Una API de antes no los dice. */
  readonly fecha?: string;
  readonly deOtroDia?: boolean;
}
interface UnDia {
  readonly fecha: string;
  readonly total: number;
  readonly diferencia: number;
  readonly cajas: number;
  readonly ultimaCerro: string;
  readonly ultimaHora: string;
  readonly abierto: boolean;
  /** 0170: alguna de sus cajas fue de varios días. */
  readonly conCajaDeVariosDias?: boolean;
  /** 0193. Una API de antes no los dice. */
  readonly abrioEn?: string | null;
  readonly abrioPor?: string;
  readonly plataformas?: readonly LoDeUnaPlataforma[];
  readonly vendido?: number;
}
interface LosCierres {
  readonly hoy: readonly UnaCajaDeHoy[];
  readonly dias: readonly UnDia[];
  /** 0193: «Ver más días». Una API de antes no lo dice. */
  readonly hayMas?: boolean;
  readonly desde?: string;
}
interface UnMovimiento {
  readonly tipo: 'cambio' | 'sacar' | 'meter' | 'devolucion' | 'propina';
  readonly importe: number;
  readonly motivo: string | null;
  readonly nota: string | null;
  readonly quien: string;
}
interface UnaCaja {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abrio: string;
  readonly abiertaEn: string;
  readonly abiertaContando: boolean;
  readonly alAbrirHabia: number | null;
  readonly cerro: string | null;
  readonly cerradaEn: string | null;
  readonly fondo: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. Una API de antes no lo dice. */
  readonly tarjetaDevuelta?: number;
  readonly datafono: number | null;
  readonly bizum: number;
  readonly cheque: number;
  readonly movimientos: readonly UnMovimiento[];
  readonly deberiaHaber: number;
  readonly contado: number | null;
  readonly diferencia: number | null;
  readonly motivo: MotivoDeLaDiferencia | null;
  readonly paraManana: number | null;
  readonly tickets: number;
  readonly cajonSinVenta: number;
  /** R3 · 2 · 1 (0152). Una API de antes no los dice. */
  readonly propinas?: number;
  /** 0140: las que fueron al bote. No suman en lo que debería haber. */
  readonly propinasAlBote?: number;
  readonly entregadaA?: string | null;
  readonly recibidaDe?: string | null;
  /** 0170: una caja de varios días, del día en que se abrió al último. */
  readonly variosDias?: { readonly desde: string; readonly hasta: string } | null;
  /** 0170: de una caja de varios días, solo lo cobrado este día (su Z, en el día en que se abrió). */
  readonly soloEsteDia?: boolean;
}
interface ElDia {
  readonly fecha: string;
  readonly total: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly tickets: number;
  readonly diferencia: number;
  readonly cajonSinVenta: number;
  readonly devuelto: number;
  readonly propinas?: number;
  readonly propinasAlBote?: number;
  readonly cajas: readonly UnaCaja[];
  /** 0193. Una API de antes no los dice. */
  readonly plataformas?: readonly LoDeUnaPlataforma[];
  readonly vendido?: number;
}
interface UnPedido {
  readonly id: string;
  readonly plataforma: Plataforma;
  readonly codigo: string;
  readonly hora: string;
  readonly vendido: number;
  readonly seLleva: number | null;
  readonly como: 'entregado' | 'en_curso' | 'cancelado';
  readonly mermaCentimos: number | null;
}
interface LosPedidos {
  readonly pedidos: readonly UnPedido[];
  readonly hayMas: boolean;
  readonly quedan: number;
}
interface ComoVaHoy {
  readonly prevision: number | null;
}

export function CierresDeCaja() {
  const { permisos } = usarSesion();
  const [parametros, ponerParametros] = useSearchParams();
  const fecha = parametros.get('dia');

  if (!puedeVer(permisos, 'dato.ventas')) {
    return (
      <Tarjeta titulo="Cierres de caja">
        <EstadoVacio
          compacto
          dibujo="candado"
          titulo="Los ve quien ve las ventas"
          frase="La caja se abre y se cierra en Estook TPV. Sus cierres los ve quien lleva el local."
          sinAccionPorque="No hay nada que hacer aquí."
        />
      </Tarjeta>
    );
  }
  if (fecha !== null) {
    return (
      <UnDiaDeCaja
        key={fecha}
        fecha={fecha}
        alVolver={() => {
          ponerParametros({});
        }}
      />
    );
  }
  return (
    <LaLista
      alAbrir={(dia) => {
        ponerParametros({ dia });
      }}
    />
  );
}

// ── La lista ─────────────────────────────────────────────────────────────────────────────────────

function LaLista({ alAbrir }: { readonly alAbrir: (fecha: string) => void }) {
  const { cliente } = usarSesion();
  const [soloConDiferencia, setSoloConDiferencia] = useState(false);
  const [buscar, setBuscar] = useState('');
  // **De 30 en 30 días** (0193): «Ver más días» pide los de antes del primero que ya está.
  const lista = useInfiniteQuery({
    queryKey: ['cierres_de_caja'],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const r = await cliente.consultar<LosCierres>(
        'cierres_de_caja',
        pageParam === undefined ? {} : { antes: pageParam },
      );
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
    getNextPageParam: (ultima) => (ultima.hayMas === true ? ultima.desde : undefined),
    refetchInterval: 60_000,
  });
  // La previsión al cierre, la del Panel (0193).
  const comoVa = useQuery({
    queryKey: ['como_va_hoy', 'cierres'],
    queryFn: async () => {
      const r = await cliente.consultar<ComoVaHoy>('como_va_hoy', {});
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
    refetchInterval: 60_000,
  });
  if (lista.isLoading || lista.data === undefined) return <Cargando que="los cierres de caja" />;
  const [primera] = lista.data.pages;
  const hoy = primera?.hoy ?? [];
  const dias = lista.data.pages.flatMap((p) => p.dias);
  const conDiferencia = dias.filter((d) => d.diferencia !== 0);
  const vistos = soloConDiferencia ? conDiferencia : dias;
  const deHoy = hoy.length === 0 ? undefined : dias.find((d) => d.abierto);

  return (
    <div className="lo-vendido">
      {hoy.length > 0 && (
        <HoyEnVivo hoy={hoy} dia={deHoy} prevision={comoVa.data?.prevision ?? null} />
      )}

      <div className="flex flex-wrap items-center gap-e2">
        <button
          type="button"
          aria-pressed={!soloConDiferencia}
          onClick={() => {
            setSoloConDiferencia(false);
          }}
          className={`min-h-toque rounded-redondo border px-e4 font-semibold ${!soloConDiferencia ? 'border-texto bg-texto text-fondo' : 'border-borde'}`}
        >
          Todos
        </button>
        <button
          type="button"
          aria-pressed={soloConDiferencia}
          onClick={() => {
            setSoloConDiferencia(true);
          }}
          className={`min-h-toque rounded-redondo border px-e4 font-semibold ${soloConDiferencia ? 'border-texto bg-texto text-fondo' : 'border-borde'}`}
        >
          Con diferencia · {conDiferencia.length}
        </button>
        <label className="flex min-h-toque items-center gap-e2 rounded-redondo border border-borde px-e3">
          <span className="text-secundario font-semibold">Buscar un día</span>
          <input
            type="date"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.currentTarget.value);
              if (e.currentTarget.value !== '') alAbrir(e.currentTarget.value);
            }}
            className="bg-transparent text-secundario"
          />
        </label>
      </div>

      {vistos.length === 0 && !lista.hasNextPage ? (
        <EstadoVacio
          compacto
          dibujo="caja"
          titulo={
            soloConDiferencia
              ? 'Ningún día con diferencia'
              : 'Todavía no se ha cerrado ninguna caja'
          }
          frase="La caja se abre y se cierra en Estook TPV. Cada cierre llega aquí solo."
          sinAccionPorque="Se hace en la caja."
        />
      ) : (
        <section className="tarjeta">
          <h3>Cada día · con IVA</h3>
          {vistos.length === 0 ? (
            <p className="suave">
              {soloConDiferencia
                ? 'Ningún día con diferencia en estos días.'
                : 'En estos días no se abrió la caja.'}
            </p>
          ) : (
            <ul className="lista2">
              {vistos.map((d) => (
                <FilaDelDia
                  key={d.fecha}
                  dia={d}
                  alAbrir={() => {
                    alAbrir(d.fecha);
                  }}
                />
              ))}
            </ul>
          )}
          {lista.hasNextPage && (
            <button
              type="button"
              className="ver-mas"
              disabled={lista.isFetchingNextPage}
              onClick={() => void lista.fetchNextPage()}
            >
              {lista.isFetchingNextPage ? 'Cargando…' : 'Ver más días'}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function HoyEnVivo({
  hoy,
  dia,
  prevision,
}: {
  readonly hoy: readonly UnaCajaDeHoy[];
  readonly dia: UnDia | undefined;
  readonly prevision: number | null;
}) {
  const plataformas = enSuOrden(dia?.plataformas);
  const fecha = hoy[0]?.fecha ?? dia?.fecha;
  return (
    <section className="tarjeta">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className="latido" />
        Hoy, en vivo{fecha === undefined ? '' : ` · ${comoSeLeeElDia(fecha)}`}
      </h3>
      <div className="vivo">
        {dia !== undefined && (
          <div>
            <div className="fila">
              <span className="q">Vendido hasta ahora, con IVA</span>
              <span className="c" style={{ fontSize: 22 }}>
                {enDinero(dia.vendido ?? dia.total)}
              </span>
            </div>
            <BarraDeCanales caja={dia.total} plataformas={plataformas} />
            <div className="lista2" style={{ marginTop: 8 }}>
              <div className="chips">
                <span>
                  <Punto color={COLOR_DEL_CANAL.caja} />
                  Caja {enDinero(dia.total)}
                </span>
                {plataformas.map((p) => (
                  <span key={p.plataforma}>
                    <Punto color={COLOR_DEL_CANAL[p.plataforma]} />
                    {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]} {enDinero(p.vendido)} ·{' '}
                    {p.pedidos === 1 ? '1 pedido' : `${String(p.pedidos)} pedidos`}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
        <div>
          {hoy.map((c) => (
            <div key={c.turnoId}>
              <div className="fila">
                <span className="q">
                  {c.cajon} · {c.deOtroDia === true ? 'de otro día' : 'abierta'}
                </span>
                <span className="c">desde {laHora(c.desde)}</span>
                <span className="dt">{c.abiertaPor}</span>
              </div>
              <div className="fila">
                <span className="q">Efectivo en el cajón ahora</span>
                <span className="c">{enDinero(c.enElCajon)}</span>
              </div>
              <div className="fila">
                <span className="q">Tarjeta, con IVA · tickets</span>
                <span className="c">
                  {enDinero(c.tarjeta)} · {c.tickets}
                </span>
              </div>
              {c.deOtroDia === true && c.fecha !== undefined && (
                <p className="rounded-grande bg-atencion-suave p-e3 text-secundario font-bold text-atencion">
                  {laCajaDeOtroDia(c.fecha, laHora(c.desde))}. Ciérrala en el TPV contando el cajón:
                  cada día irá por separado a su cierre. Nunca se cierra sola.
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
      {prevision !== null && fecha !== undefined && (
        <div className="prevision" style={{ marginTop: 10 }}>
          <span>Previsión al cierre · sin IVA</span>
          <b>≈ {enEurosRedondos(prevision)}</b>
          <span className="suave" style={{ fontSize: 13 }}>
            con lo que suele vender a estas horas un {elDiaDeLaSemana(fecha)}
          </span>
        </div>
      )}
    </section>
  );
}

function FilaDelDia({ dia: d, alAbrir }: { readonly dia: UnDia; readonly alAbrir: () => void }) {
  const plataformas = enSuOrden(d.plataformas).filter((p) => p.vendido > 0);
  const horas =
    d.abrioEn == null
      ? null
      : `${laHora(d.abrioEn)} – ${d.abierto || d.ultimaHora === '' ? 'abierta' : laHora(d.ultimaHora)}`;
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={alAbrir}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          alAbrir();
        }
      }}
    >
      <span className="dia">
        {elDiaCorto(d.fecha)}
        <span className="horas">
          {[
            horas,
            d.cajas > 1 ? `${String(d.cajas)} cajas` : d.ultimaCerro,
            d.conCajaDeVariosDias === true ? 'caja de varios días' : null,
          ]
            .filter((x) => x !== null && x !== '')
            .join(' · ')}
        </span>
      </span>
      <span className="reparto">
        <BarraDeCanales caja={d.total} plataformas={plataformas} />
        <span className="chips">
          <span>
            <Punto color={COLOR_DEL_CANAL.caja} />
            {enDinero(d.total)}
          </span>
          {plataformas.map((p) => (
            <span key={p.plataforma}>
              <Punto color={COLOR_DEL_CANAL[p.plataforma]} />
              {enDinero(p.vendido)}
            </span>
          ))}
        </span>
      </span>
      {d.abierto ? (
        <span className="pill cuadra">Abierta</span>
      ) : (
        <PastillaDelCuadre diferencia={d.diferencia} />
      )}
      <b className="tot">{enDinero(d.vendido ?? d.total)}</b>
      <span className="flecha" aria-hidden="true">
        ›
      </span>
    </li>
  );
}

// ── Un día ───────────────────────────────────────────────────────────────────────────────────────

function UnDiaDeCaja({
  fecha,
  alVolver,
}: {
  readonly fecha: string;
  readonly alVolver: () => void;
}) {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const movil = usarEsMovil();
  const elDia = (que: string) => async () => {
    const r = await cliente.consultar<ElDia>('un_dia_de_caja', { fecha: que });
    if (!r.ok) throw new Error(r.error.codigo);
    return r.datos;
  };
  const dia = useQuery({
    queryKey: ['un_dia_de_caja', fecha],
    queryFn: elDia(fecha),
    retry: false,
  });
  // **Frente al mismo día de la semana pasada** (0193): «▲ 6,4 % frente al jueves pasado».
  const semanaPasada = otroDia(fecha, -7);
  const antes = useQuery({
    queryKey: ['un_dia_de_caja', semanaPasada],
    queryFn: elDia(semanaPasada),
    retry: false,
    enabled: dia.data !== undefined,
  });

  const cabeceraSola = (
    <div className="cab2">
      <button type="button" className="volver" onClick={alVolver} aria-label="Volver a los cierres">
        ←
      </button>
      <div className="titulo">
        <h2>{elDiaCorto(fecha)}</h2>
      </div>
    </div>
  );
  if (dia.isLoading) return <Cargando que="el día" />;
  const d = dia.data;
  if (d === undefined) {
    return (
      <div className="lo-vendido">
        {cabeceraSola}
        <EstadoVacio
          compacto
          dibujo="caja"
          titulo="Ese día no se abrió la caja"
          frase="Elige otro día en «Buscar un día»."
          sinAccionPorque="No hay nada que ver."
        />
      </div>
    );
  }

  const plataformas = enSuOrden(d.plataformas);
  const conVentas = plataformas.filter((p) => p.vendido > 0 || (p.cancelados ?? 0) > 0);
  const vendido = d.vendido ?? d.total + loVendidoPorTodas(plataformas);
  const gastos = loQueSeLlevan(plataformas);
  const porPlataformas = loVendidoPorTodas(plataformas);
  const ordenadas = [...d.cajas].sort((a, b) => a.abiertaEn.localeCompare(b.abiertaEn));
  const primera = ordenadas[0];
  const cerradas = ordenadas.filter((c) => c.cerradaEn !== null);
  const abierta = ordenadas.some((c) => c.cerradaEn === null);
  const ultima = abierta
    ? undefined
    : [...cerradas].sort((a, b) => (a.cerradaEn ?? '').localeCompare(b.cerradaEn ?? '')).at(-1);
  const contadas = d.cajas.filter((c) => c.contado !== null && c.soloEsteDia !== true);
  const contado = contadas.reduce((s, c) => s + (c.contado ?? 0), 0);
  const deberia = contadas.reduce((s, c) => s + c.deberiaHaber, 0);
  const variacion = laVariacion(vendido, antes.data?.vendido ?? antes.data?.total);
  const unaSola = d.cajas.length === 1 ? d.cajas[0] : undefined;

  const cabecera = (
    <div className="cab2">
      <button type="button" className="volver" onClick={alVolver} aria-label="Volver a los cierres">
        ←
      </button>
      <div className="titulo">
        <h2>{movil ? elDiaCorto(fecha) : mayuscula(comoSeLeeElDia(fecha))}</h2>
        <div className="sub">
          {movil ? (
            <span>
              {primera === undefined ? '' : `${laHora(primera.abiertaEn)} – `}
              {ultima?.cerradaEn == null ? '' : `${laHora(ultima.cerradaEn)} · `}
              {abierta ? 'Abierto' : 'Cerrado'}
            </span>
          ) : (
            <>
              <span className="estado">● {abierta ? 'Abierto' : 'Cerrado'}</span>
              {primera !== undefined && (
                <span>
                  Abrió <b>{laHora(primera.abiertaEn)}</b> · {primera.abrio}
                </span>
              )}
              {ultima?.cerradaEn != null && (
                <span>
                  Cerró <b>{laHora(ultima.cerradaEn)}</b> · {ultima.cerro ?? ''}
                </span>
              )}
              {primera !== undefined && ultima?.cerradaEn != null && (
                <span>{cuantoDuro(primera.abiertaEn, ultima.cerradaEn)}</span>
              )}
            </>
          )}
        </div>
      </div>
      {!movil && unaSola !== undefined && unaSola.soloEsteDia !== true && (
        <div className="acciones">
          {unaSola.cerradaEn !== null && (
            <BotonDelDocumento
              consulta={'el_z_en_pdf'}
              parametros={{ turno_id: unaSola.turnoId }}
              texto="Descargar el Z"
            />
          )}
          <button
            type="button"
            className="boton"
            onClick={() => {
              void navegar(`/negocio/ventas/cobros?caja=${unaSola.turnoId}`);
            }}
          >
            Sus tickets
          </button>
        </div>
      )}
    </div>
  );

  const kpis = (
    <div className="kpis">
      <section className="kpi destacado serv">
        <span className="e">Vendido · con IVA</span>
        <span className="v">{enDinero(vendido)}</span>
        <BarraDeCanales caja={d.total} plataformas={plataformas} grande />
        {movil ? (
          <>
            <div className="fila" style={{ marginTop: 6 }}>
              <span className="q">
                <Punto color={COLOR_DEL_CANAL.caja} /> Caja
              </span>
              <span className="c">{enDinero(d.total)}</span>
            </div>
            {conVentas.map((p) => (
              <div className="fila" key={p.plataforma}>
                <span className="q">
                  <Punto color={COLOR_DEL_CANAL[p.plataforma]} />{' '}
                  {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]} · {p.pedidos}
                </span>
                <span className="c">{enDinero(p.vendido)}</span>
              </div>
            ))}
          </>
        ) : (
          variacion !== null && (
            <span className="p">
              <span className={variacion.sube ? 'sube' : 'baja'}>{variacion.texto}</span> frente al{' '}
              {elDiaDeLaSemana(semanaPasada)} pasado (
              {enDinero(antes.data?.vendido ?? antes.data?.total ?? 0)})
            </span>
          )
        )}
      </section>
      <section className="kpi">
        <span className="e">Diferencia en efectivo</span>
        {contadas.length === 0 ? (
          <span className="v" style={movil ? { fontSize: 22 } : undefined}>
            Sin contar
          </span>
        ) : (
          <span
            className="v"
            style={{
              color: `var(--${claseDelCuadre(d.diferencia) === 'cuadra' ? 'bien' : claseDelCuadre(d.diferencia) === 'descuadra' ? 'atencion' : 'neg'})`,
              ...(movil ? { fontSize: 22 } : {}),
            }}
          >
            {laDiferenciaEnTexto(d.diferencia)}
          </span>
        )}
        <span className="p">
          {contadas.length === 0
            ? 'La caja sigue abierta'
            : `Contados ${enDinero(contado)} de ${enDinero(deberia)}`}
        </span>
      </section>
      <section className="kpi gasto-kpi">
        <span className="e">Gastos de las plataformas</span>
        <span className="v gasto" style={movil ? { fontSize: 22 } : undefined}>
          {enDinero(gastos)}
        </span>
        <span className="p">
          {movil ? (
            <>
              Comisión y envases, con lo de <EnlaceAAjustes />
            </>
          ) : porPlataformas > 0 ? (
            `El ${elPorcentaje(gastos, porPlataformas)} de lo vendido por Uber Eats y Glovo`
          ) : (
            'Sin pedidos de Uber Eats ni Glovo este día'
          )}
        </span>
      </section>
    </div>
  );

  const deDondeSale = (
    <section className="tarjeta">
      <h3>De dónde sale lo vendido</h3>
      <div className="origen">
        <div className={`canal ${CLASE_DEL_CANAL.caja}`}>
          <div className="t">
            <Punto color={COLOR_DEL_CANAL.caja} />
            Caja <span className="pc">{elPorcentaje(d.total, vendido)}</span>
          </div>
          <span className="n">{enDinero(d.total)}</span>
          <span className="d">
            {[
              `Tarjeta ${enDinero(d.tarjeta)}`,
              `Efectivo ${enDinero(d.efectivo)}`,
              d.bizum > 0 ? `Bizum ${enDinero(d.bizum)}` : null,
              d.cheque > 0 ? `Cheques ${enDinero(d.cheque)}` : null,
            ]
              .filter((x) => x !== null)
              .join(' · ')}
          </span>
          <span className="d">
            {d.tickets} tickets
            {d.tickets > 0 ? ` · ticket medio ${enDinero(d.total / d.tickets)}` : ''}
          </span>
          {(d.devuelto > 0 || (d.propinas ?? 0) + (d.propinasAlBote ?? 0) > 0) && (
            <span className="d">
              {[
                d.devuelto > 0 ? `Devuelto ${enDinero(d.devuelto)}` : null,
                (d.propinas ?? 0) + (d.propinasAlBote ?? 0) > 0
                  ? `Propinas ${enDinero((d.propinas ?? 0) + (d.propinasAlBote ?? 0))}`
                  : null,
              ]
                .filter((x) => x !== null)
                .join(' · ')}
            </span>
          )}
        </div>
        {conVentas.map((p) => (
          <div key={p.plataforma} className={`canal ${CLASE_DEL_CANAL[p.plataforma]}`}>
            <div className="t">
              <Punto color={COLOR_DEL_CANAL[p.plataforma]} />
              {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}{' '}
              <span className="pc">{elPorcentaje(p.vendido, vendido)}</span>
            </div>
            <span className="n">{enDinero(p.vendido)}</span>
            <span className="d">
              {p.pedidos === 1 ? '1 pedido' : `${String(p.pedidos)} pedidos`}
              {p.pedidos > 0 ? ` · pedido medio ${enDinero(p.vendido / p.pedidos)}` : ''}
            </span>
            {p.cancelados !== undefined && <span className="d">{losCancelados(p.cancelados)}</span>}
          </div>
        ))}
      </div>
      <p className="aparte">
        Todo con IVA.
        {conVentas.length > 0
          ? ' Lo de Uber Eats y Glovo lo cobran ellas: no entra en el cajón.'
          : ''}
      </p>
    </section>
  );

  const cuadres = d.cajas.map((c) =>
    movil ? (
      <section key={c.turnoId} className="tarjeta">
        <details className="plegado">
          <summary>
            {d.cajas.length > 1 ? `El cuadre · ${c.cajon}` : 'El cuadre de la caja'}{' '}
            <span className="suave">▾</span>
          </summary>
          <ElCuadre caja={c} conSusBotones />
        </details>
      </section>
    ) : (
      <section key={c.turnoId} className="tarjeta">
        <h3>
          El cuadre de la caja · {c.cajon} · con IVA
          {c.entregadaA != null || c.recibidaDe != null ? ` · ${c.abrio}` : ''}
        </h3>
        <ElCuadre caja={c} conSusBotones={d.cajas.length > 1} />
      </section>
    ),
  );

  const losGastos =
    conVentas.length === 0 || movil ? null : (
      <section className="tarjeta">
        <h3>Gastos de las plataformas</h3>
        {conVentas.flatMap((p) => [
          <div className="fila" key={`${p.plataforma}-c`}>
            <span className="q">
              <Punto color={COLOR_DEL_CANAL[p.plataforma]} />{' '}
              {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]} · comisión
            </span>
            <span className="c">{enDinero(p.comision)}</span>
            {p.vendido > 0 && (
              <span className="dt">
                El {elPorcentaje(p.comision, p.vendido)} de {enDinero(p.vendido)}, con IVA
              </span>
            )}
          </div>,
          ...(p.envase > 0
            ? [
                <div className="fila" key={`${p.plataforma}-e`}>
                  <span className="q">
                    <Punto color={COLOR_DEL_CANAL[p.plataforma]} />{' '}
                    {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]} · envases
                  </span>
                  <span className="c">{enDinero(p.envase)}</span>
                  {p.pedidos > 0 && (
                    <span className="dt">
                      {p.pedidos === 1 ? '1 pedido' : `${String(p.pedidos)} pedidos`} ×{' '}
                      {enDinero(p.envase / p.pedidos)}
                    </span>
                  )}
                </div>,
              ]
            : []),
        ])}
        <div className="fila fuerte" style={{ color: 'var(--neg)' }}>
          <span className="q">Total de gastos</span>
          <span className="c">{enDinero(gastos)}</span>
        </div>
        <p className="aparte">
          Se calculan con la comisión y el envase de cada plataforma en <EnlaceAAjustes />. Es un
          gasto: no se resta de lo vendido.
        </p>
      </section>
    );

  return (
    <div className="lo-vendido">
      {cabecera}
      {kpis}
      {!movil && deDondeSale}
      {movil ? (
        cuadres
      ) : (
        <div className="dos-col">
          {cuadres}
          {losGastos}
        </div>
      )}
      {conVentas.length > 0 && (
        <LosPedidosDelDia
          fecha={fecha}
          movil={movil}
          plataformas={conVentas}
          totalVendido={porPlataformas}
          totalGastos={gastos}
        />
      )}
    </div>
  );
}

function mayuscula(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
}

/** **El cuadre de una caja**, como hoy: del fondo a lo contado. Las plataformas no entran. */
function ElCuadre({
  caja: c,
  conSusBotones,
}: {
  readonly caja: UnaCaja;
  readonly conSusBotones: boolean;
}) {
  const navegar = useNavigate();
  if (c.soloEsteDia === true) return <SoloEsteDia caja={c} />;
  return (
    <>
      {c.variosDias != null && (
        <p className="mb-e2 rounded-grande bg-info-suave p-e3 text-secundario font-bold text-info">
          Toda la caja, del {elDiaCorto(c.variosDias.desde)} al {elDiaCorto(c.variosDias.hasta)}: el
          recuento es de todo el cajón. Arriba, solo lo cobrado este día.
        </p>
      )}
      <Linea
        que={c.recibidaDe == null ? 'Abrió' : `La recibió de ${c.recibidaDe}`}
        detalle={`${c.abrio} · ${laHora(c.abiertaEn)}${
          c.abiertaContando && c.recibidaDe == null ? ' · contando' : ' · el fondo'
        }`}
        cuanto={enDinero(c.fondo)}
      />
      {c.recibidaDe == null && c.alAbrirHabia !== null && c.alAbrirHabia !== 0 && (
        <Linea
          que="Al abrir había"
          detalle="frente a lo que se dejó"
          cuanto={`${c.alAbrirHabia > 0 ? '+' : '−'}${enDinero(Math.abs(c.alAbrirHabia))}`}
        />
      )}
      <Linea que="Cobrado en efectivo" cuanto={`+${enDinero(c.efectivo)}`} />
      {(c.propinas ?? 0) > 0 && (
        <Linea que="Propinas en el cajón" cuanto={`+${enDinero(c.propinas ?? 0)}`} />
      )}
      {c.movimientos
        .filter((m) => m.tipo !== 'cambio' && m.tipo !== 'propina')
        .map((m, i) => (
          <Linea
            key={`${m.tipo}-${String(i)}`}
            que={m.tipo === 'sacar' ? 'Sacado' : m.tipo === 'meter' ? 'Metido' : 'Devuelto'}
            detalle={[m.motivo, m.nota, m.quien].filter(Boolean).join(' · ')}
            cuanto={`${m.tipo === 'meter' ? '+' : '−'}${enDinero(m.importe)}`}
          />
        ))}
      <Linea que="Debería haber" cuanto={enDinero(c.deberiaHaber)} fuerte />
      {c.contado !== null && (
        <Linea
          que={c.entregadaA == null ? 'Contado' : `Contado al entregarla a ${c.entregadaA}`}
          detalle={`${c.cerro ?? ''} · ${c.cerradaEn === null ? '' : laHora(c.cerradaEn)}`}
          cuanto={enDinero(c.contado)}
        />
      )}
      {c.diferencia !== null && (
        <div
          className="resultado"
          style={
            c.diferencia === 0
              ? undefined
              : {
                  background: 'var(--atencionbg)',
                  color: 'var(--atencion)',
                  borderColor: 'transparent',
                }
          }
        >
          <span>Diferencia</span>
          <span>
            ● {laDiferenciaEnTexto(c.diferencia)}
            {c.motivo !== null ? ` · ${NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA[c.motivo]}` : ''}
          </span>
        </div>
      )}
      <div style={{ marginTop: 8 }}>
        <Linea que="Con tarjeta" cuanto={enDinero(c.tarjeta)} />
        {(c.tarjetaDevuelta ?? 0) > 0 && (
          <>
            <Linea que="Devuelto con tarjeta" cuanto={`−${enDinero(c.tarjetaDevuelta ?? 0)}`} />
            <Linea
              que="En el datáfono"
              cuanto={enDinero(c.tarjeta - (c.tarjetaDevuelta ?? 0))}
              fuerte
            />
          </>
        )}
        {c.bizum > 0 && <Linea que="Bizum" cuanto={enDinero(c.bizum)} />}
        {c.cheque > 0 && <Linea que="Cheques" cuanto={enDinero(c.cheque)} />}
        {c.paraManana !== null && c.entregadaA == null && (
          <Linea que="Se quedó para mañana" cuanto={enDinero(c.paraManana)} />
        )}
        {(c.propinasAlBote ?? 0) > 0 && (
          <Linea
            que="Propinas al bote"
            detalle="no cuentan en el cajón"
            cuanto={enDinero(c.propinasAlBote ?? 0)}
          />
        )}
        <Linea
          que="Tickets · cajón sin venta"
          cuanto={`${String(c.tickets)} · ${String(c.cajonSinVenta)}`}
        />
      </div>
      {c.cerradaEn === null && (
        <p className="pt-e2 text-secundario font-bold text-bien">Sigue abierta</p>
      )}
      {/* **Su Z y sus tickets** (0145; la maqueta de R3): con una sola caja, arriba; con varias, aquí.
          En el móvil, siempre aquí, dentro del cuadre plegado: arriba no caben. */}
      {conSusBotones && (
        <div className="flex flex-wrap gap-e2 pt-e3">
          {c.cerradaEn !== null && (
            <BotonDelDocumento
              consulta={'el_z_en_pdf'}
              parametros={{ turno_id: c.turnoId }}
              texto="Descargar su Z"
            />
          )}
          <button
            type="button"
            className="boton"
            onClick={() => {
              void navegar(`/negocio/ventas/cobros?caja=${c.turnoId}`);
            }}
          >
            Sus tickets
          </button>
        </div>
      )}
    </>
  );
}

/**
 * **Un día de una caja de varios días** (0170) que no es el de abrirla: lo cobrado ese día y nada más.
 * El recuento, la diferencia y su Z están en el día en que se abrió.
 */
function SoloEsteDia({ caja: c }: { readonly caja: UnaCaja }) {
  const navegar = useNavigate();
  return (
    <>
      {c.variosDias != null && (
        <p className="mb-e2 rounded-grande bg-info-suave p-e3 text-secundario font-bold text-info">
          Caja del {elDiaCorto(c.variosDias.desde)} al {elDiaCorto(c.variosDias.hasta)}: aquí, lo
          cobrado este día. El recuento, en el {elDiaCorto(c.variosDias.desde)}.
        </p>
      )}
      <Linea que="Abrió" detalle={`${c.abrio} · ${laHora(c.abiertaEn)}`} cuanto="" />
      <Linea que="Cobrado en efectivo" cuanto={enDinero(c.efectivo)} />
      <Linea que="Con tarjeta" cuanto={enDinero(c.tarjeta)} />
      {c.bizum > 0 && <Linea que="Bizum" cuanto={enDinero(c.bizum)} />}
      {c.cheque > 0 && <Linea que="Cheques" cuanto={enDinero(c.cheque)} />}
      <Linea que="Tickets" cuanto={String(c.tickets)} />
      {c.cerradaEn === null && (
        <p className="pt-e2 text-secundario font-bold text-bien">Sigue abierta</p>
      )}
      <div className="flex flex-wrap gap-e2 pt-e3">
        {c.variosDias != null && (
          <button
            type="button"
            className="boton"
            onClick={() => {
              void navegar(`?dia=${c.variosDias?.desde ?? ''}`);
            }}
          >
            Ver su recuento
          </button>
        )}
        <button
          type="button"
          className="boton"
          onClick={() => {
            void navegar(`/negocio/ventas/cobros?caja=${c.turnoId}`);
          }}
        >
          Sus tickets
        </button>
      </div>
    </>
  );
}

const COMO_VA: Readonly<Record<UnPedido['como'], string>> = {
  entregado: 'Entregado',
  en_curso: 'En curso',
  cancelado: 'Cancelado',
};

/**
 * **Los pedidos de las plataformas de un día** (0193), **de 25 en 25**: con 200 pedidos al día la
 * pantalla abre igual de rápido. El total de abajo, siempre el del día entero.
 */
function LosPedidosDelDia({
  fecha,
  movil,
  plataformas,
  totalVendido,
  totalGastos,
}: {
  readonly fecha: string;
  readonly movil: boolean;
  readonly plataformas: readonly LoDeUnaPlataforma[];
  readonly totalVendido: number;
  readonly totalGastos: number;
}) {
  const { cliente } = usarSesion();
  const pedidos = useInfiniteQuery({
    queryKey: ['pedidos_de_las_plataformas', fecha],
    initialPageParam: undefined as { hora: string; id: string } | undefined,
    queryFn: async ({ pageParam }) => {
      const r = await cliente.consultar<LosPedidos>('pedidos_de_las_plataformas', {
        fecha,
        ...(pageParam === undefined
          ? {}
          : { despues_hora: pageParam.hora, despues_id: pageParam.id }),
      });
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
    getNextPageParam: (ultima) => {
      const p = ultima.pedidos.at(-1);
      return ultima.hayMas && p !== undefined ? { hora: p.hora, id: p.id } : undefined;
    },
  });
  const todos = pedidos.data?.pages.flatMap((p) => p.pedidos) ?? [];
  const quedan = pedidos.data?.pages.at(-1)?.quedan ?? 0;
  const cuantos = plataformas.reduce((s, p) => s + p.pedidos, 0);
  const verMas = pedidos.hasNextPage ? (
    <button
      type="button"
      className="ver-mas"
      disabled={pedidos.isFetchingNextPage}
      onClick={() => void pedidos.fetchNextPage()}
    >
      {pedidos.isFetchingNextPage
        ? 'Cargando…'
        : `Ver ${String(Math.min(quedan, 25))} ${Math.min(quedan, 25) === 1 ? 'pedido' : 'pedidos'} más`}
      {quedan > 25 && <small>de {quedan}</small>}
    </button>
  ) : null;
  const estado = (p: UnPedido): ReactNode => (
    <span className={p.como === 'cancelado' ? 'chip-estado no' : 'chip-estado'}>
      {COMO_VA[p.como]}
      {p.como === 'cancelado' && (p.mermaCentimos ?? 0) > 0
        ? ` · ${enDinero(p.mermaCentimos ?? 0)} a merma`
        : ''}
    </span>
  );

  if (movil) {
    return (
      <section className="tarjeta">
        <details className="plegado">
          <summary>
            Los pedidos de las plataformas <span className="suave">▾</span>
          </summary>
          {pedidos.isLoading && <Cargando que="los pedidos" />}
          {todos.map((p) => (
            <div className="fila" key={p.id}>
              <span
                className="q"
                style={p.como === 'cancelado' ? { color: 'var(--neg)' } : undefined}
              >
                {laHora(p.hora)} · {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}
                {p.como === 'cancelado' ? ' · cancelado' : ''}
              </span>
              <span
                className="c"
                style={p.como === 'cancelado' ? { textDecoration: 'line-through' } : undefined}
              >
                {enDinero(p.vendido)}
              </span>
            </div>
          ))}
          {verMas}
        </details>
      </section>
    );
  }
  return (
    <section className="tarjeta">
      <h3>Los pedidos de las plataformas</h3>
      {pedidos.isLoading ? (
        <Cargando que="los pedidos" />
      ) : (
        <div className="tabla-ancha">
          <table className="pedidos">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Plataforma</th>
                <th>Pedido</th>
                <th className="n">Vendido, con IVA</th>
                <th className="n">Comisión y envase</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {todos.map((p) => (
                <tr key={p.id} className={p.como === 'cancelado' ? 'cancelado' : undefined}>
                  <td>{laHora(p.hora)}</td>
                  <td>{NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}</td>
                  <td>#{p.codigo}</td>
                  <td className={p.como === 'cancelado' ? 'n tach' : 'n'}>{enDinero(p.vendido)}</td>
                  <td className="n">{p.seLleva === null ? '—' : enDinero(p.seLleva)}</td>
                  <td>{estado(p)}</td>
                </tr>
              ))}
              <tr className="pie-tabla">
                <td colSpan={3}>
                  Total del día · {cuantos === 1 ? '1 pedido' : `${String(cuantos)} pedidos`}
                </td>
                <td className="n">{enDinero(totalVendido)}</td>
                <td className="n">{enDinero(totalGastos)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {verMas}
    </section>
  );
}

function Linea({
  que,
  detalle,
  cuanto,
  fuerte = false,
}: {
  readonly que: string;
  readonly detalle?: string;
  readonly cuanto: string;
  readonly fuerte?: boolean;
}) {
  return (
    <div className={fuerte ? 'fila fuerte' : 'fila'}>
      <span className="q">{que}</span>
      <span className="c">{cuanto}</span>
      {detalle !== undefined && detalle !== '' && <span className="dt">{detalle}</span>}
    </div>
  );
}
