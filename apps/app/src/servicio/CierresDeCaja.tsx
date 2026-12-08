import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA,
  comoCuadra,
  enDinero,
  laCajaDeOtroDia,
  laDiferenciaEnTexto,
  type MotivoDeLaDiferencia,
} from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import { Cargando, EstadoVacio, Tarjeta } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';

/**
 * **Servicio › Jornada › Cierres de caja** (0142 y 0144; maqueta del 9-nov, tramo 5): con Estook TPV,
 * **solo para ver**. La caja se abre y se cierra en el TPV, y aquí llegan sus cierres:
 *
 *   · **hoy, en vivo**: lo que hay ahora en cada cajón
 *   · **un día por fila**, con su total y si cuadra («Con diferencia» y «Buscar un día»)
 *   · al tocarlo, **el día entero arriba** y **cada caja con su Z** (como Toast; Richi, 9-nov)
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
}
interface LosCierres {
  readonly hoy: readonly UnaCajaDeHoy[];
  readonly dias: readonly UnDia[];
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
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «2026-11-08» → «Dom 8 nov». */
function elDia(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  const dia = DIAS[d.getUTCDay()] ?? '';
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${String(d.getUTCDate())} ${MESES[d.getUTCMonth()] ?? ''}`;
}

function laHora(instante: string): string {
  return new Date(instante).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function Pastilla({ diferencia }: { readonly diferencia: number }) {
  const como = comoCuadra(diferencia);
  const tono =
    como === 'cuadra'
      ? 'bg-bien-suave text-bien'
      : como === 'poco'
        ? 'bg-atencion-suave text-atencion'
        : 'bg-mal-suave text-mal';
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-redondo px-e3 py-e1 text-secundario font-bold ${tono}`}
    >
      {diferencia === 0
        ? 'Cuadra'
        : `${diferencia < 0 ? 'Falta' : 'Sobra'} ${enDinero(Math.abs(diferencia))}`}
    </span>
  );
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

function LaLista({ alAbrir }: { readonly alAbrir: (fecha: string) => void }) {
  const { cliente } = usarSesion();
  const [soloConDiferencia, setSoloConDiferencia] = useState(false);
  const [buscar, setBuscar] = useState('');
  const lista = useQuery({
    queryKey: ['cierres_de_caja'],
    queryFn: async () => {
      const r = await cliente.consultar<LosCierres>('cierres_de_caja', {});
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
    refetchInterval: 60_000,
  });
  if (lista.isLoading || lista.data === undefined) return <Cargando que="los cierres de caja" />;
  const { hoy, dias } = lista.data;
  const conDiferencia = dias.filter((d) => d.diferencia !== 0);
  const vistos = soloConDiferencia ? conDiferencia : dias;

  return (
    <div className="flex flex-col gap-e4">
      {hoy.length > 0 && (
        <Tarjeta titulo="Hoy, en vivo">
          <div className="flex flex-col gap-e3">
            {hoy.map((c) => (
              <div key={c.turnoId} className="flex flex-col gap-e1">
                <div className="flex items-center gap-e2">
                  {c.deOtroDia === true ? (
                    <span className="rounded-redondo bg-atencion-suave px-e3 py-e1 text-secundario font-bold text-atencion">
                      ● De otro día
                    </span>
                  ) : (
                    <span className="rounded-redondo bg-bien-suave px-e3 py-e1 text-secundario font-bold text-bien">
                      ● Abierta
                    </span>
                  )}
                  <b className="flex-1">{c.cajon}</b>
                  <span className="text-secundario text-texto-tenue">
                    {c.abiertaPor} · desde {laHora(c.desde)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-e3">
                  <span className="text-texto-suave">Efectivo en el cajón ahora</span>
                  <b className="text-cifra-larga tabular-nums">{enDinero(c.enElCajon)}</b>
                </div>
                <div className="flex flex-wrap gap-e3 text-secundario text-texto-suave">
                  <span>Tarjeta {enDinero(c.tarjeta)}</span>
                  <span>{c.tickets} tickets</span>
                </div>
                {c.deOtroDia === true && c.fecha !== undefined && (
                  <p className="rounded-grande bg-atencion-suave p-e3 text-secundario font-bold text-atencion">
                    {laCajaDeOtroDia(c.fecha, laHora(c.desde))}. Ciérrala en el TPV contando el
                    cajón: cada día irá por separado a su cierre. Nunca se cierra sola.
                  </p>
                )}
              </div>
            ))}
          </div>
        </Tarjeta>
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

      {vistos.length === 0 ? (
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
        <Tarjeta>
          <ul className="flex flex-col">
            {vistos.map((d) => (
              <li key={d.fecha} className="border-b border-borde last:border-b-0">
                <button
                  type="button"
                  onClick={() => {
                    alAbrir(d.fecha);
                  }}
                  className="flex min-h-[3.75rem] w-full items-center gap-e3 py-e2 text-left"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b>{elDia(d.fecha)}</b>
                    <span className="truncate text-secundario text-texto-tenue">
                      {enDinero(d.total)} con IVA ·{' '}
                      {d.cajas > 1 ? `${String(d.cajas)} cajas · la última, ` : 'Cerró '}
                      {d.ultimaCerro} {d.ultimaHora === '' ? '' : laHora(d.ultimaHora)}
                      {d.abierto ? ' · alguna sigue abierta' : ''}
                      {d.conCajaDeVariosDias === true ? ' · caja de varios días' : ''}
                    </span>
                  </span>
                  <Pastilla diferencia={d.diferencia} />
                </button>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  );
}

function UnDiaDeCaja({
  fecha,
  alVolver,
}: {
  readonly fecha: string;
  readonly alVolver: () => void;
}) {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const dia = useQuery({
    queryKey: ['un_dia_de_caja', fecha],
    queryFn: async () => {
      const r = await cliente.consultar<ElDia>('un_dia_de_caja', { fecha });
      if (!r.ok) throw new Error(r.error.codigo);
      return r.datos;
    },
    retry: false,
  });

  const cabecera = (
    <div className="flex items-center gap-e3">
      <button
        type="button"
        onClick={alVolver}
        aria-label="Volver a los cierres"
        className="min-h-toque min-w-toque rounded-grande border border-borde px-e3 font-bold"
      >
        ←
      </button>
      <h2 className="text-pantalla font-bold">{elDia(fecha)}</h2>
    </div>
  );
  if (dia.isLoading) return <Cargando que="el día" />;
  const d = dia.data;
  if (d === undefined) {
    return (
      <div className="flex flex-col gap-e4">
        {cabecera}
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

  return (
    <div className="flex flex-col gap-e4">
      {cabecera}
      <Tarjeta
        titulo={
          new Set(d.cajas.map((c) => c.cajon)).size > 1
            ? 'Todo el día · las dos cajas'
            : 'Todo el día'
        }
      >
        <div className="flex flex-col gap-e2">
          <div className="flex items-baseline justify-between gap-e3">
            <span className="text-texto-suave">Cobrado</span>
            <b className="text-cifra-media tabular-nums">{enDinero(d.total)}</b>
          </div>
          <div className="flex flex-wrap gap-e3 text-secundario text-texto-suave">
            <span>Efectivo {enDinero(d.efectivo)}</span>
            <span>Tarjeta {enDinero(d.tarjeta)}</span>
            {d.bizum > 0 && <span>Bizum {enDinero(d.bizum)}</span>}
            {d.cheque > 0 && <span>Cheques {enDinero(d.cheque)}</span>}
            <span>{d.tickets} tickets</span>
          </div>
          <div className="flex items-center justify-between gap-e3 border-t border-borde pt-e2">
            <span className="text-texto-suave">Diferencia en efectivo</span>
            <Pastilla diferencia={d.diferencia} />
          </div>
          <div className="flex flex-wrap gap-e3 text-secundario text-texto-suave">
            <span>Cajón sin venta {d.cajonSinVenta}</span>
            {d.devuelto > 0 && <span>Devuelto {enDinero(d.devuelto)}</span>}
            {(d.propinas ?? 0) + (d.propinasAlBote ?? 0) > 0 && (
              <span>Propinas {enDinero((d.propinas ?? 0) + (d.propinasAlBote ?? 0))}</span>
            )}
          </div>
        </div>
      </Tarjeta>
      {d.cajas.map((c) => (
        <Tarjeta
          key={c.turnoId}
          titulo={
            c.entregadaA != null || c.recibidaDe != null ? `${c.cajon} · ${c.abrio}` : c.cajon
          }
        >
          {c.soloEsteDia === true ? (
            <SoloEsteDia caja={c} />
          ) : (
            <div className="flex flex-col">
              {c.variosDias != null && (
                <p className="mb-e2 rounded-grande bg-info-suave p-e3 text-secundario font-bold text-info">
                  Toda la caja, del {elDia(c.variosDias.desde)} al {elDia(c.variosDias.hasta)}: el
                  recuento es de todo el cajón. Arriba, en «Todo el día», solo lo cobrado este día.
                </p>
              )}
              {c.diferencia !== null && (
                <div className="flex items-center justify-between gap-e3 pb-e2">
                  <span className="font-bold">{laDiferenciaEnTexto(c.diferencia)}</span>
                  {c.motivo !== null && (
                    <span className="rounded-redondo bg-fondo px-e3 py-e1 text-secundario">
                      {NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA[c.motivo]}
                    </span>
                  )}
                </div>
              )}
              <Linea
                que={c.recibidaDe == null ? 'Abrió' : `La recibió de ${c.recibidaDe}`}
                detalle={`${c.abrio} · ${laHora(c.abiertaEn)}${
                  c.abiertaContando && c.recibidaDe == null ? ' · contando' : ''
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
              <Linea que="Cobrado en efectivo" cuanto={enDinero(c.efectivo)} />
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
              <Linea que="Debería haber" cuanto={enDinero(c.deberiaHaber)} />
              {c.contado !== null && (
                <Linea
                  que={c.entregadaA == null ? 'Contado' : `Contado al entregarla a ${c.entregadaA}`}
                  detalle={`${c.cerro ?? ''} · ${c.cerradaEn === null ? '' : laHora(c.cerradaEn)}`}
                  cuanto={enDinero(c.contado)}
                />
              )}
              <Linea que="Con tarjeta" cuanto={enDinero(c.tarjeta)} />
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
              <Linea que="Tickets" cuanto={String(c.tickets)} />
              <Linea que="Cajón sin venta" cuanto={String(c.cajonSinVenta)} />
              {c.cerradaEn === null && (
                <p className="pt-e2 text-secundario font-bold text-bien">Sigue abierta</p>
              )}
              {/* **Su Z y sus tickets** (0145; la maqueta de R3): el cierre en PDF, y lo que cobró. */}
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
                  onClick={() => {
                    navegar(`/negocio/ventas/cobros?caja=${c.turnoId}`);
                  }}
                  className="min-h-toque rounded-redondo border border-borde px-e4 font-semibold"
                >
                  Sus tickets
                </button>
              </div>
            </div>
          )}
        </Tarjeta>
      ))}
    </div>
  );
}

/**
 * **Un día de una caja de varios días** (0170) que no es el de abrirla: lo cobrado ese día y nada más.
 * El recuento, la diferencia y su Z están en el día en que se abrió.
 */
function SoloEsteDia({ caja: c }: { readonly caja: UnaCaja }) {
  const navegar = useNavigate();
  return (
    <div className="flex flex-col">
      {c.variosDias != null && (
        <p className="mb-e2 rounded-grande bg-info-suave p-e3 text-secundario font-bold text-info">
          Caja del {elDia(c.variosDias.desde)} al {elDia(c.variosDias.hasta)}: aquí, lo cobrado este
          día. El recuento, en el {elDia(c.variosDias.desde)}.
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
            onClick={() => {
              navegar(`?dia=${c.variosDias?.desde ?? ''}`);
            }}
            className="min-h-toque rounded-redondo border border-borde px-e4 font-semibold"
          >
            Ver su recuento
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            navegar(`/negocio/ventas/cobros?caja=${c.turnoId}`);
          }}
          className="min-h-toque rounded-redondo border border-borde px-e4 font-semibold"
        >
          Sus tickets
        </button>
      </div>
    </div>
  );
}

function Linea({
  que,
  detalle,
  cuanto,
}: {
  readonly que: string;
  readonly detalle?: string;
  readonly cuanto: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-e3 border-b border-borde py-e2 last:border-b-0">
      <span className="flex min-w-0 flex-col">
        <span className="text-texto-suave">{que}</span>
        {detalle !== undefined && detalle !== '' && (
          <span className="text-secundario text-texto-tenue">{detalle}</span>
        )}
      </span>
      <b className="shrink-0 tabular-nums">{cuanto}</b>
    </div>
  );
}
