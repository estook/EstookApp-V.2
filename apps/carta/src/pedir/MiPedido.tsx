import { useCallback, useEffect, useRef, useState } from 'react';
import type { crearCliente } from '@estook/cliente-api';
import type { FraseDeLaTienda } from '@estook/dominio';
import {
  IconoAbrirFuera,
  IconoAdelante,
  IconoHecho,
  IconoLocal,
  IconoOlla,
  IconoParaLlevar,
  IconoReparto,
  IconoReloj,
  IconoTelefono,
} from '@estook/iconos';
import {
  elEnlaceDeMiPedido,
  type LaLlave,
  type LaTienda,
  type MiPedido as ElPedido,
  SE_ACABO,
  vaAPagar,
} from './laTienda.ts';
import { guardarElEnMarcha, guardarLoQuePaga, olvidarElEnMarcha } from './elCarrito.ts';
import { LaPortada } from './LaCartaDePedir.tsx';
import { usarElHabla } from './ganchos/usarElHabla.ts';
import { euros } from './piezas.tsx';

type Cliente = ReturnType<typeof crearCliente>;

/** Mientras el local decide, se mira más a menudo; después, con calma. */
const SEGUNDOS_ESPERANDO = 6;
const SEGUNDOS_DESPUES = 20;
/** Recién vuelto de pagar, se pregunta seguido: el pago tarda unos segundos en saberse. */
const SEGUNDOS_COMPROBANDO = 2;
/** Pasado esto sin saberse, se deja pagar otra vez en vez de seguir esperando. */
const SEGUNDOS_DE_PACIENCIA = 45;

const ICONO_DEL_PASO = {
  recibido: IconoReloj,
  aceptado: IconoHecho,
  en_la_cocina: IconoOlla,
  listo_recoger: IconoParaLlevar,
  en_camino: IconoReparto,
  entregado: IconoHecho,
} as const;
type UnPaso = keyof typeof ICONO_DEL_PASO;

/** Los pasos de cada forma de llevárselo, y en cuál está. */
function losPasos(p: ElPedido): { readonly pasos: readonly UnPaso[]; readonly va: number } {
  const pasos: readonly UnPaso[] =
    p.como === 'recoge'
      ? ['recibido', 'aceptado', 'en_la_cocina', 'listo_recoger']
      : ['recibido', 'aceptado', 'en_la_cocina', 'en_camino', 'entregado'];
  const va =
    p.paso === 'recibido'
      ? 0
      : p.paso === 'en_la_cocina' || (p.paso === 'listo' && p.como === 'domicilio')
        ? 2
        : p.paso === 'listo' || p.paso === 'en_camino'
          ? 3
          : pasos.length;
  return { pasos, va };
}

/** **Cómo va el pedido**: se pone al día solo. Con su enlace se vuelve a abrir en cualquier momento. */
export function MiPedido({
  llave,
  cliente,
  direccion,
  tienda,
  incrustada,
  vieneDePagar,
  alSaberQueEntro,
  otraVez,
}: {
  readonly llave: LaLlave;
  readonly cliente: Cliente;
  readonly direccion: string;
  /** Nula si la tienda ya no está abierta al público: el pedido se sigue viendo. */
  readonly tienda: LaTienda | null;
  readonly incrustada: boolean;
  /** Acaba de volver de la página de pago (0267). */
  readonly vieneDePagar: boolean;
  /** Ya está pagado: lo que llevaba y sus datos dejan de guardarse. */
  readonly alSaberQueEntro: () => void;
  readonly otraVez: () => void;
}) {
  const { lengua, di } = usarElHabla();
  const [pedido, setPedido] = useState<ElPedido | null>(null);
  const [fallo, setFallo] = useState<'no_existe' | 'sin_red' | null>(null);
  const [cancelar, setCancelar] = useState<'no' | 'seguro' | 'cancelando'>('no');

  const leer = useCallback(async () => {
    const r = await cliente.ejecutar<ElPedido>('mi_pedido_online', llave);
    if (r.ok) {
      setPedido(r.datos);
      setFallo(null);
    } else {
      setFallo(r.error.codigo === 'no_existe' ? 'no_existe' : 'sin_red');
    }
  }, [cliente, llave]);

  const acabado = pedido !== null && SE_ACABO.includes(pedido.paso);
  const esperando = pedido === null || pedido.paso === 'recibido' || pedido.paso === 'sin_pagar';
  const [paciencia, setPaciencia] = useState(vieneDePagar);
  const comprobando = paciencia && pedido?.paso === 'sin_pagar';
  useEffect(() => {
    if (!vieneDePagar) return undefined;
    const t = window.setTimeout(() => {
      setPaciencia(false);
    }, SEGUNDOS_DE_PACIENCIA * 1000);
    return () => {
      window.clearTimeout(t);
    };
  }, [vieneDePagar]);
  // Mientras siga en marcha, la tienda sabe volver a él aunque se cierre esta página (0268).
  const enMarcha = pedido === null ? null : !acabado;
  useEffect(() => {
    if (enMarcha === true) guardarElEnMarcha(direccion, { llave, sinSaber: false });
    if (enMarcha === false || fallo === 'no_existe') olvidarElEnMarcha(direccion, llave.id);
  }, [direccion, enMarcha, fallo, llave]);
  const pagado = pedido?.pago === 'retenido' || pedido?.pago === 'cobrado';
  const entro = useRef(alSaberQueEntro);
  entro.current = alSaberQueEntro;
  useEffect(() => {
    if (pagado) entro.current();
  }, [pagado]);

  /** A la página de pago, con lo que hace falta para volver. */
  const pagar = pedido?.pagar ?? null;
  const irAPagar = useCallback(
    (a: string) => {
      guardarLoQuePaga(direccion, { llave, datos: null, como: pedido?.como ?? 'recoge' });
      window.location.assign(a);
    },
    [direccion, llave, pedido?.como],
  );
  useEffect(() => {
    // El botón «Pagar» de dentro de otra web abre esta página, y sigue sola a la de pago.
    if (pagar === null || !vaAPagar(window.location.hash)) return;
    window.history.replaceState(null, '', window.location.pathname + elEnlaceDeMiPedido(llave));
    irAPagar(pagar);
  }, [irAPagar, llave, pagar]);
  useEffect(() => {
    void leer();
  }, [leer]);
  useEffect(() => {
    if (acabado || fallo === 'no_existe') return undefined;
    const mirar = () => {
      if (document.visibilityState === 'visible') void leer();
    };
    const reloj = window.setInterval(
      mirar,
      (comprobando ? SEGUNDOS_COMPROBANDO : esperando ? SEGUNDOS_ESPERANDO : SEGUNDOS_DESPUES) *
        1000,
    );
    document.addEventListener('visibilitychange', mirar);
    window.addEventListener('online', mirar);
    return () => {
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', mirar);
      window.removeEventListener('online', mirar);
    };
  }, [leer, acabado, comprobando, esperando, fallo]);

  if (pedido === null) {
    return (
      <section className="to-estado">
        {fallo === null ? (
          <p role="status">…</p>
        ) : (
          <>
            <h1>{fallo === 'no_existe' ? di('no_hay_tienda_mas') : di('sin_conexion')}</h1>
            <button
              type="button"
              className="to-principal"
              onClick={() => {
                if (fallo === 'no_existe') otraVez();
                else void leer();
              }}
            >
              {di(fallo === 'no_existe' ? 'seguir' : 'reintentar')}
            </button>
          </>
        )}
      </section>
    );
  }

  const { pasos, va } = losPasos(pedido);
  const sinPagar = pedido.paso === 'sin_pagar';
  const noSale =
    pedido.paso === 'no' ||
    pedido.paso === 'cancelado' ||
    pedido.paso === 'anulado' ||
    pedido.paso === 'no_pagado';
  const conTarjeta = (pedido.pago ?? null) !== null;
  /** Qué pasa con su dinero cuando el pedido no sale. */
  const suDinero = di(
    !conTarjeta
      ? 'no_se_cobra'
      : pedido.pago === 'cobrado' || pedido.pago === 'devuelto'
        ? 'se_devuelve'
        : 'no_se_ha_cobrado',
  );
  const titulo = sinPagar
    ? di(comprobando ? 'comprobando' : 'falta_pagar')
    : pedido.paso === 'no_pagado'
      ? di('no_pagado')
      : pedido.paso === 'no'
        ? di('no_se_pudo')
        : pedido.paso === 'cancelado'
          ? di('cancelado')
          : pedido.numero !== null
            ? di('pedido', { numero: pedido.numero })
            : di('pedido_de');
  const debajo: string = sinPagar
    ? di(comprobando ? 'comprobando_mas' : 'falta_pagar_mas')
    : pedido.paso === 'no_pagado'
      ? di('no_pagado_mas')
      : pedido.paso === 'no'
        ? di(pedido.porque ?? 'otro')
        : pedido.paso === 'anulado'
          ? di('anulado')
          : pedido.paso === 'cancelado'
            ? suDinero
            : pedido.paso === 'recibido'
              ? di('esperando')
              : pedido.paso === 'listo' && pedido.como === 'recoge'
                ? di('ya_esta')
                : pedido.paso === 'entregado' || pedido.hora === null
                  ? ''
                  : di(pedido.como === 'recoge' ? 'recogelo' : 'llega', { hora: pedido.hora });

  return (
    <article className="to-mi-pedido">
      {tienda !== null && <LaPortada tienda={tienda} nombre={<b>{tienda.nombre}</b>} />}
      {fallo === 'sin_red' && !acabado && (
        <p className="to-aviso" role="status">
          {di('sin_red_mirando')}
        </p>
      )}
      <header className="to-que-pasa">
        <h1 aria-live="polite">{titulo}</h1>
        {debajo !== '' && <p className="to-suave">{debajo}</p>}
        {(pedido.paso === 'no' || (pedido.paso === 'anulado' && conTarjeta)) && (
          <p className="to-suave">{suDinero}</p>
        )}
        {!noSale && !sinPagar && pedido.pago === 'soltado' && (
          <p className="to-suave">{di('banco_no')}</p>
        )}
      </header>

      {sinPagar && !comprobando && pagar !== null && (
        <div className="to-pagar">
          {incrustada ? (
            // La página de pago no se abre dentro de otra web: va en la suya.
            <a
              className="to-principal"
              href={`${window.location.origin}/pedir/${encodeURIComponent(direccion)}${elEnlaceDeMiPedido(llave, true)}`}
              target="_blank"
              rel="noreferrer"
            >
              {di('pagar_ahora', { importe: euros(pedido.totalCentimos) })}
            </a>
          ) : (
            <button
              type="button"
              className="to-principal"
              onClick={() => {
                irAPagar(pagar);
              }}
            >
              {di('pagar_ahora', { importe: euros(pedido.totalCentimos) })}
            </button>
          )}
        </div>
      )}
      {comprobando && <span className="to-girando" role="status" aria-label={di('comprobando')} />}

      {!noSale && !sinPagar && (
        <ol className="to-pasos">
          {pasos.map((paso, i) => {
            const Icono = i < va ? IconoHecho : ICONO_DEL_PASO[paso];
            return (
              <li
                key={paso}
                className={i < va ? 'si' : i === va ? 'ya' : ''}
                {...(i === va ? { 'aria-current': 'step' as const } : {})}
              >
                <i aria-hidden>
                  <Icono size={16} />
                </i>
                {di(
                  paso === 'aceptado' && pedido.pago === 'cobrado'
                    ? 'aceptado_y_cobrado'
                    : (paso satisfies FraseDeLaTienda),
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="to-pagos">
        {pedido.como === 'recoge' && tienda?.mapa != null && !noSale && (
          <a href={tienda.mapa} target="_blank" rel="noreferrer">
            <IconoLocal size={20} aria-hidden />
            {di('como_llegar')}
          </a>
        )}
        {tienda?.telefono != null && (
          <a href={`tel:${tienda.telefono.replace(/[^0-9+]/g, '')}`}>
            <IconoTelefono size={20} aria-hidden />
            {di('llamar')}
          </a>
        )}
      </div>

      <section className="to-caja" aria-label={di('tu_pedido')}>
        {pedido.calle !== null && (
          <div className="to-linea to-suelta">
            <span>
              <small>{di('para_casa')}</small>
              {pedido.calle}
            </span>
          </div>
        )}
        {pedido.platos.map((p, i) => (
          <div key={String(i)} className="to-linea to-suelta">
            <span>
              {p.cantidad} × {lengua === 'es' ? p.nombre : (p.enSuIdioma ?? p.nombre)}
              {p.opciones.length > 0 && (
                <small>
                  {(lengua === 'es' ? p.opciones : (p.opcionesEnSuIdioma ?? p.opciones)).join(', ')}
                </small>
              )}
            </span>
            <b>{euros(p.importeCentimos)}</b>
          </div>
        ))}
        {pedido.envaseCentimos > 0 && (
          <div className="to-linea to-suelta">
            <span>{di('envase')}</span>
            <b>{euros(pedido.envaseCentimos)}</b>
          </div>
        )}
        {pedido.envioCentimos > 0 && (
          <div className="to-linea to-suelta">
            <span>{di('envio')}</span>
            <b>{euros(pedido.envioCentimos)}</b>
          </div>
        )}
        <div className="to-total">
          <span>
            {di('total')}
            {!noSale && pedido.paso !== 'entregado' && (
              <small>
                {pedido.pago === 'cobrado'
                  ? di('pagado_con_tarjeta')
                  : pedido.pago === 'retenido' || pedido.pago === 'abierto'
                    ? di('se_cobra_al_aceptar')
                    : pedido.como === 'recoge'
                      ? di('al_recogerlo')
                      : di(pedido.forma ?? 'efectivo')}
              </small>
            )}
          </span>
          <b>{euros(pedido.totalCentimos)}</b>
        </div>
      </section>

      {!acabado &&
        !sinPagar &&
        (incrustada ? (
          // Dentro de otra web no hay página que guardar: se abre en la suya, y esa sí.
          <a
            className="to-texto"
            href={`${window.location.origin}/pedir/${encodeURIComponent(direccion)}${elEnlaceDeMiPedido(llave)}`}
            target="_blank"
            rel="noreferrer"
          >
            {di('ver_como_va')}
            <IconoAbrirFuera size={16} aria-hidden />
          </a>
        ) : (
          <p className="to-nota">{di('guardala')}</p>
        ))}

      {(pedido.paso === 'recibido' || (sinPagar && !comprobando)) &&
        (cancelar === 'no' ? (
          <button
            type="button"
            className="to-texto"
            onClick={() => {
              setCancelar('seguro');
            }}
          >
            {di('cancelar')}
          </button>
        ) : (
          <div className="to-seguro" role="alertdialog" aria-label={di('cancelar_seguro')}>
            <b>{di('cancelar_seguro')}</b>
            <div>
              <button
                type="button"
                className="to-segundo"
                onClick={() => {
                  setCancelar('no');
                }}
              >
                {di('no_cancelar')}
              </button>
              <button
                type="button"
                className="to-segundo mal"
                disabled={cancelar === 'cancelando'}
                onClick={() => {
                  setCancelar('cancelando');
                  void cliente.ejecutar('cancelar_mi_pedido_online', llave).then(async () => {
                    // Si el local lo aceptó en ese momento, se ve que ya está en la cocina.
                    await leer();
                    setCancelar('no');
                  });
                }}
              >
                {di('cancelar')}
              </button>
            </div>
          </div>
        ))}

      {acabado && (
        <button type="button" className="to-principal" onClick={otraVez}>
          {di('pedir_otra_vez')}
        </button>
      )}
      {!incrustada && tienda?.web != null && (
        <a className="to-texto" href={tienda.web} rel="noreferrer">
          {di('volver_a_su_web')}
          <IconoAdelante size={16} aria-hidden />
        </a>
      )}
    </article>
  );
}
