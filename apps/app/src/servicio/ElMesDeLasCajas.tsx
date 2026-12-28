import { useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { enDinero, laCajaDeOtroDia, laDiferenciaEnTexto } from '@estook/dominio';
import { IconoAdelante } from '@estook/iconos';
import { Aviso, Cargando, clases } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { elDiaDeLaSemana, elDiaEntero, elPeriodoEnCorto } from '../negocio/elPeriodo.ts';
import { Carril, Cuenta, LasFechas, Pagina } from '../negocio/piezas.tsx';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import type { LoDeUnaPlataforma } from './contrato.ts';
import { NOMBRE_DE_LA_PLATAFORMA, enSuOrden, laHora } from './loVendido.ts';

/**
 * **Servicio › Cierres de caja** (0240, con su maqueta aprobada el 28-dic): la caja de hoy, el mes en un
 * calendario —verde lo que cuadra, rojo lo que falta y ámbar lo que sobra— y, al lado, el día que se elige.
 * «Ver el día entero» lleva a todo lo de ese día: cada caja con su cuadre, y sus pedidos.
 *
 * Con IVA, porque es lo que se cobra y lo que se cuenta en el cajón. Se abre y se cierra en Estook TPV.
 */
interface UnaCajaDeHoy {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abiertaPor: string;
  readonly desde: string;
  readonly enElCajon: number;
  readonly fondo?: number;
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
  readonly vendido?: number;
}
interface LosCierres {
  readonly hoy: readonly UnaCajaDeHoy[];
  readonly dias: readonly UnDia[];
  readonly hayMas?: boolean;
  readonly elDeHoy?: string;
}
interface UnaCaja {
  readonly turnoId: string;
  readonly cerro: string | null;
  readonly cerradaEn: string | null;
  readonly deberiaHaber: number;
  readonly contado: number | null;
  readonly soloEsteDia?: boolean;
}
interface ElDia {
  readonly total: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly diferencia: number;
  readonly cajas: readonly UnaCaja[];
  readonly plataformas?: readonly LoDeUnaPlataforma[];
  readonly vendido?: number;
}

const otroMes = (mes: string, cuantos: number) => {
  const [a = 0, m = 1] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + cuantos, 1)).toISOString().slice(0, 7);
};

/** «+4,20», «−4,20» o «Bien»: lo que cabe en la casilla de un día. */
const enLaCasilla = (diferencia: number) =>
  diferencia === 0
    ? 'Bien'
    : `${diferencia > 0 ? '+' : '−'}${enDinero(Math.abs(diferencia)).replace(/\s?€$/, '')}`;

export function ElMesDeLasCajas({ alAbrir }: { readonly alAbrir: (fecha: string) => void }) {
  const [parametros, ponerParametros] = useSearchParams();
  // La caja de hoy se mira siempre, se esté en el mes que se esté.
  const ahora = usarLectura<LosCierres>('cierres_de_caja', {}, true, true);
  const hoy = ahora.data?.elDeHoy;
  const pedido = parametros.get('mes');
  const mes = pedido !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : hoy?.slice(0, 7);
  const lectura = usarLectura<LosCierres>(
    'cierres_de_caja',
    { mes: mes ?? '' },
    mes !== undefined,
    true,
  );
  const [comoVerlo, setComoVerlo] = useState<'todos' | 'dif'>('todos');
  const [elegido, setElegido] = useState<string | null>(null);
  const elPanel = useRef<HTMLElement>(null);

  if (ahora.isError || lectura.isError) {
    return (
      <Aviso tono="mal" titulo="No se han podido leer los cierres">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }
  if (hoy === undefined || mes === undefined || lectura.data === undefined) {
    return <Cargando que="los cierres de caja" forma="cifra" alto lineas={5} />;
  }

  const dias = lectura.data.dias.filter((d) => d.fecha.startsWith(mes));
  const cerrados = dias.filter((d) => !d.abierto && d.cajas > 0);
  const conDiferencia = cerrados.filter((d) => d.diferencia !== 0);
  const cuadran = cerrados.length - conDiferencia.length;
  // El que se ha pulsado; si no, el último que se cerró.
  const elDia = dias.find((d) => d.fecha === elegido) ?? cerrados[0] ?? dias[0];
  const titulo = elPeriodoEnCorto({ periodo: 'mes', desde: `${mes}-01`, hasta: `${mes}-28`, hoy });
  const irAlMes = (cual: string) => {
    setElegido(null);
    const nuevos = new URLSearchParams(parametros);
    if (cual === hoy.slice(0, 7)) nuevos.delete('mes');
    else nuevos.set('mes', cual);
    ponerParametros(nuevos, { replace: true });
  };
  const elegir = (fecha: string) => {
    setElegido(fecha);
    // En el móvil el día va debajo del calendario: se lleva a la vista, sin saltar si ya se ve.
    requestAnimationFrame(() => {
      elPanel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  return (
    <Pagina
      mandos={
        <div className="mandos">
          <span className="chip">Con IVA</span>
          <LasFechas
            que="mes"
            titulo={titulo}
            anteriorDel={lectura.data.hayMas === true ? otroMes(mes, -1) : null}
            siguienteDel={mes < hoy.slice(0, 7) ? otroMes(mes, 1) : null}
            alIr={(cual) => {
              if (cual !== null) irAlMes(cual);
            }}
          />
        </div>
      }
    >
      <LaCajaDeHoy
        cajas={ahora.data?.hoy ?? []}
        dia={ahora.data?.dias.find((d) => d.fecha === hoy)}
      />
      <div className="rejas">
        <section className="caja c7 entra" style={{ '--i': 1 } as CSSProperties}>
          <header>
            <div>
              <h3>{titulo}</h3>
              <p>
                {cerrados.length === 0
                  ? 'Todavía no se ha cerrado ninguna caja este mes.'
                  : `${cuadran === 1 ? '1 día cuadra' : `${String(cuadran)} días cuadran`} y ${String(conDiferencia.length)} no. Pulsa un día para verlo.`}
              </p>
            </div>
            <Carril
              etiqueta="Cómo verlo"
              opciones={[
                { valor: 'todos', texto: 'Calendario' },
                { valor: 'dif', texto: 'Con diferencia' },
              ]}
              valor={comoVerlo}
              alElegir={setComoVerlo}
            />
          </header>
          {comoVerlo === 'todos' ? (
            <ElCalendario
              mes={mes}
              hoy={hoy}
              dias={dias}
              elegido={elDia?.fecha}
              alElegir={elegir}
            />
          ) : conDiferencia.length === 0 ? (
            <p className="relleno sub">Este mes no hay ningún día con diferencia.</p>
          ) : (
            <ul className="lista" style={{ marginTop: 12 }}>
              {conDiferencia.map((d) => (
                <li key={d.fecha}>
                  <span>
                    {elDiaEntero(d.fecha).split(' de ')[0]}
                    <small>Vendido: {enDinero(d.vendido ?? d.total)}</small>
                  </span>
                  <button
                    type="button"
                    className="enlace"
                    onClick={() => {
                      elegir(d.fecha);
                    }}
                  >
                    <span className={clases('cambio', d.diferencia < 0 ? 'mal' : 'ojo')}>
                      {d.diferencia < 0 ? 'Faltan' : 'Sobran'} {enDinero(Math.abs(d.diferencia))}
                    </span>
                    <IconoAdelante size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          ref={elPanel}
          className="caja relleno c5 entra"
          style={{ '--i': 2 } as CSSProperties}
          aria-live="polite"
        >
          {elDia === undefined ? (
            <>
              <h3>El cierre de cada día</h3>
              <p className="sub">
                La caja se abre y se cierra en Estook TPV, y su cierre llega aquí solo.
              </p>
            </>
          ) : (
            <ElDiaElegido key={elDia.fecha} dia={elDia} alAbrir={alAbrir} />
          )}
        </section>
      </div>
    </Pagina>
  );
}

function LaCajaDeHoy({
  cajas,
  dia,
}: {
  readonly cajas: readonly UnaCajaDeHoy[];
  readonly dia: UnDia | undefined;
}) {
  const comoVa = usarLectura<{ readonly previsionConIva?: number | null }>(
    'como_va_hoy',
    {},
    cajas.length > 0,
  );
  const primera = cajas[0];
  if (primera === undefined) return null;
  const deOtroDia = cajas.filter((c) => c.deOtroDia === true && c.fecha !== undefined);
  const enElCajon = cajas.reduce((s, c) => s + c.enElCajon, 0);
  const fondo = cajas.reduce((s, c) => s + (c.fondo ?? 0), 0);
  const prevision = comoVa.data?.previsionConIva ?? null;
  return (
    <>
      <section className="envivo tres-datos entra" aria-label="La caja de hoy">
        <div>
          <b className="estado">
            {deOtroDia.length > 0
              ? 'Caja de otro día, abierta'
              : cajas.length > 1
                ? `Hoy, ${String(cajas.length)} cajas abiertas`
                : 'Caja de hoy, abierta'}
          </b>
          <span>
            Desde las {laHora(primera.desde)}, por {primera.abiertaPor}
          </span>
        </div>
        <div>
          <b>
            <Cuenta valor={dia?.vendido ?? dia?.total ?? 0} como={enDinero} />
          </b>
          {/* Lo de Uber Eats y Glovo lo cobran ellas: con ellas, es lo vendido. */}
          <span>
            {(dia?.vendido ?? dia?.total) === dia?.total ? 'cobrado' : 'vendido'} hasta ahora
          </span>
        </div>
        <div>
          <b>
            <Cuenta valor={enElCajon} como={enDinero} />
          </b>
          <span>
            {cajas.length > 1 ? 'en los cajones' : 'en el cajón'}, con {enDinero(fondo)} de fondo
          </span>
        </div>
        <div>
          <b>{prevision === null ? '–' : <Cuenta valor={prevision} como={enEurosJustos} />}</b>
          <span>
            {prevision === null ? 'previsión: aún es pronto para darla' : 'previsto al cierre'}
          </span>
        </div>
      </section>
      {deOtroDia.map((c) => (
        <Aviso
          key={c.turnoId}
          tono="atencion"
          titulo={laCajaDeOtroDia(c.fecha ?? '', laHora(c.desde))}
        >
          Ciérrala en Estook TPV contando el cajón: cada día irá por separado a su cierre. Nunca se
          cierra sola.
        </Aviso>
      ))}
    </>
  );
}

const JUSTOS = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' });
const enEurosJustos = (centimos: number) => `${JUSTOS.format(centimos / 100)} €`;

function ElCalendario({
  mes,
  hoy,
  dias,
  elegido,
  alElegir,
}: {
  readonly mes: string;
  readonly hoy: string;
  readonly dias: readonly UnDia[];
  readonly elegido: string | undefined;
  readonly alElegir: (fecha: string) => void;
}) {
  const [a = 0, m = 1] = mes.split('-').map(Number);
  const huecos = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7;
  const cuantos = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return (
    <div className="calendario">
      {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => (
        <span key={x} aria-hidden>
          {x}
        </span>
      ))}
      {Array.from({ length: huecos }, (_, i) => (
        <i key={`hueco-${String(i)}`} />
      ))}
      {Array.from({ length: cuantos }, (_, i) => {
        const fecha = `${mes}-${String(i + 1).padStart(2, '0')}`;
        const d = dias.find((x) => x.fecha === fecha);
        if (d === undefined) {
          return (
            <button
              key={fecha}
              type="button"
              disabled
              aria-label={`${elDiaEntero(fecha)}, sin caja`}
            >
              {i + 1}
              {fecha <= hoy && (
                <small>
                  <span className="no-movil">Sin caja</span>
                  <span className="solo-movil">–</span>
                </small>
              )}
            </button>
          );
        }
        const sinCaja = !d.abierto && d.cajas === 0;
        const texto = d.abierto ? 'Abierta' : sinCaja ? 'Pedidos' : enLaCasilla(d.diferencia);
        return (
          <button
            key={fecha}
            type="button"
            aria-pressed={fecha === elegido}
            aria-label={`${elDiaEntero(fecha)}, ${d.abierto ? 'la caja está abierta' : sinCaja ? 'pedidos sin caja' : laDiferenciaEnTexto(d.diferencia)}`}
            className={clases(
              !d.abierto &&
                !sinCaja &&
                (d.diferencia < 0 ? 'falta' : d.diferencia > 0 ? 'sobra' : 'ok'),
            )}
            onClick={() => {
              alElegir(fecha);
            }}
          >
            {i + 1}
            <small>{texto}</small>
          </button>
        );
      })}
    </div>
  );
}

function ElDiaElegido({
  dia,
  alAbrir,
}: {
  readonly dia: UnDia;
  readonly alAbrir: (fecha: string) => void;
}) {
  const navegar = useNavigate();
  const lectura = usarLectura<ElDia>('un_dia_de_caja', { fecha: dia.fecha });
  const d = lectura.data;
  const contadas = d?.cajas.filter((c) => c.contado !== null && c.soloEsteDia !== true) ?? [];
  const unaSola = d?.cajas.length === 1 ? d.cajas[0] : undefined;
  const conQue =
    d === undefined
      ? []
      : [
          d.tarjeta > 0 ? 'tarjeta' : null,
          d.efectivo > 0 ? 'efectivo' : null,
          d.bizum > 0 ? 'Bizum' : null,
          d.cheque > 0 ? 'cheques' : null,
        ].filter((x) => x !== null);
  const juntas = new Intl.ListFormat('es-ES').format(conQue);
  const dif = d?.diferencia ?? dia.diferencia;
  return (
    <>
      <h3>{elDiaEntero(dia.fecha)}</h3>
      <p className="sub">
        {dia.abierto
          ? 'La caja sigue abierta.'
          : dia.ultimaCerro === ''
            ? 'Ese día no se abrió la caja.'
            : `La cerró ${dia.ultimaCerro} a las ${laHora(dia.ultimaHora)}.`}
      </p>
      {d === undefined ? (
        lectura.isError ? (
          <p className="sub" style={{ marginTop: 16 }}>
            No se ha podido leer ese día. Vuelve a intentarlo en un momento.
          </p>
        ) : (
          <Cargando que="el día" lineas={4} />
        )
      ) : (
        <>
          {contadas.length > 0 && (
            <div className="cuadre" style={{ margin: '16px 0' }}>
              <div>
                <small>Debía haber</small>
                <b>{enDinero(contadas.reduce((s, c) => s + c.deberiaHaber, 0))}</b>
              </div>
              <div>
                <small>Se contó</small>
                <b>{enDinero(contadas.reduce((s, c) => s + (c.contado ?? 0), 0))}</b>
              </div>
              <div className={dif < 0 ? 'mal' : dif > 0 ? 'sobra' : 'bien'}>
                <small>{dif < 0 ? 'Falta' : dif > 0 ? 'Sobra' : 'Diferencia'}</small>
                <b>{dif === 0 ? 'Cuadra' : enDinero(Math.abs(dif))}</b>
              </div>
            </div>
          )}
          <ul className="lista sangra" style={contadas.length > 0 ? undefined : { marginTop: 16 }}>
            <li>
              <span>
                Sala y barra
                <small>
                  {juntas === ''
                    ? 'Sin cobros'
                    : `${juntas.charAt(0).toUpperCase()}${juntas.slice(1)}`}
                </small>
              </span>
              <b>{enDinero(d.total)}</b>
            </li>
            {enSuOrden(d.plataformas)
              .filter((p) => p.vendido > 0)
              .map((p) => (
                <li key={p.plataforma}>
                  <span>
                    {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}
                    <small>Lo cobra {NOMBRE_DE_LA_PLATAFORMA[p.plataforma]}</small>
                  </span>
                  <b>{enDinero(p.vendido)}</b>
                </li>
              ))}
            <li style={{ background: 'var(--hundido)' }}>
              <span>
                <b>Total</b>
              </span>
              <b>{enDinero(d.vendido ?? d.total)}</b>
            </li>
          </ul>
          <div className="mandos chicos" style={{ marginTop: 16 }}>
            {unaSola !== undefined &&
              unaSola.cerradaEn !== null &&
              unaSola.soloEsteDia !== true && (
                <BotonDelDocumento
                  consulta={'el_z_en_pdf'}
                  parametros={{ turno_id: unaSola.turnoId }}
                  texto="Informe Z"
                  chico
                />
              )}
            {unaSola !== undefined && (
              <button
                type="button"
                className="boton-chico"
                onClick={() => {
                  void navegar(`/negocio/dinero/cobros?caja=${unaSola.turnoId}`);
                }}
              >
                Sus tickets
              </button>
            )}
            <button
              type="button"
              className="enlace"
              onClick={() => {
                alAbrir(dia.fecha);
              }}
            >
              Ver el {elDiaDeLaSemana(dia.fecha)} entero
              <IconoAdelante size={16} />
            </button>
          </div>
        </>
      )}
    </>
  );
}
