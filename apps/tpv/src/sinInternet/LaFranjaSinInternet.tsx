import { useEffect, useState, useSyncExternalStore } from 'react';
import { Boton, Hoja } from '@estook/ui';
import { IconoSinConexion, IconoSubir } from '@estook/iconos';
import { BotonDeLaFranja, LaFranja } from '../inicio/LaFranja.tsx';
import { deQueMesas } from './deQueMesas.ts';
import { laHora } from '../logica/texto.ts';
import {
  elTicketFirmadoDe,
  escucharLaCola,
  laCola,
  loQueEspera,
  loQueFaltaPasar,
  quitarDeLaCola,
  seEnsena,
} from './laCola.ts';
import { escucharLaCaja, llegamosALaCaja } from './laCaja.ts';
import {
  avisarDeLaVuelta,
  escucharLaConexion,
  estamosSinInternet,
  laVuelta,
  loQueFalla,
  sinInternetDesde,
} from './laConexion.ts';

/**
 * **Lo que se ve sin internet** (T5 · 2 · 1; Anexo 10.9, maquetas de T5 · 2), siempre con texto:
 *
 *   · sin conexión, en ámbar: «Sin conexión. Se guarda aquí: la cocina aún no lo recibe ·
 *     3 por subir», y «Ver» abre lo que espera
 *   · **si lo caído es Estook** y no el internet del local (0220), lo dice, para que nadie reinicie el router:
 *     con la caja de centro se sigue trabajando; sin ella, la cocina aún no lo recibe
 *   · al volver, una vez, en azul: «Conexión recuperada · 12 cosas subidas, ninguna repetida»
 *   · lo que Estook no aceptó al subir, en ámbar, hasta que alguien lo mira
 *   · **con la caja de centro** (T5 · 2 · 2, 0123), sin internet pero llegando a la caja y con
 *     todo lo de la cocina ya en ella: «Sin internet. Todo sigue funcionando en el local»
 */
const LA_VUELTA_SE_VE_MS = 8_000;

function cosas(cuantas: number): string {
  return cuantas === 1 ? '1 cosa' : `${String(cuantas)} cosas`;
}

/** «· 3 tickets emitidos» (0157): lo cobrado sin internet que ya tiene su ticket. */
function losTickets(cuantos: number | undefined): string {
  if (cuantos === undefined || cuantos === 0) return '';
  return cuantos === 1 ? ' · 1 ticket emitido' : ` · ${String(cuantos)} tickets emitidos`;
}

/** Sin márgenes propios: los pone quien la coloca (debajo de la barra de arriba, o en la mesa). */
export function LaFranjaSinInternet() {
  const cola = useSyncExternalStore(escucharLaCola, laCola);
  const sinInternet = useSyncExternalStore(escucharLaConexion, estamosSinInternet);
  const vuelta = useSyncExternalStore(escucharLaConexion, laVuelta);
  const llega = useSyncExternalStore(escucharLaCaja, llegamosALaCaja);
  const desde = useSyncExternalStore(escucharLaConexion, sinInternetDesde);
  const falla = useSyncExternalStore(escucharLaConexion, loQueFalla);
  const [viendo, setViendo] = useState(false);
  /** Quitar un cobro de la lista pide confirmarlo: sin él, su ticket no se emite (0157). */
  const [quitando, setQuitando] = useState<string | null>(null);

  useEffect(() => {
    if (vuelta === null) return undefined;
    const reloj = window.setTimeout(() => {
      avisarDeLaVuelta(null);
    }, LA_VUELTA_SE_VE_MS);
    return () => {
      window.clearTimeout(reloj);
    };
  }, [vuelta]);

  const visibles = cola.filter(seEnsena);
  const esperan = loQueEspera(visibles).length;
  const fallidas = visibles.length - esperan;

  const porLaCaja = llega === true && loQueFaltaPasar(cola).length === 0;

  let franja: { readonly tono: 'ambar' | 'azul' | 'tranquila'; readonly texto: string } | null =
    null;
  if (sinInternet && falla === 'estook') {
    const dice = porLaCaja
      ? 'Estook no responde. Sigue trabajando: todo se guarda y se sube después'
      : 'Estook no responde. Todo se guarda y se sube después, pero la cocina aún no lo recibe';
    franja = {
      tono: porLaCaja ? 'tranquila' : 'ambar',
      texto: `${dice}${esperan > 0 ? ` · ${String(esperan)} por subir` : '.'}`,
    };
  } else if (sinInternet && porLaCaja) {
    franja = {
      tono: 'tranquila',
      texto: `Sin internet${desde === null ? '' : ` desde las ${laHora(new Date(desde).toISOString())}`}. Todo sigue funcionando en el local${esperan > 0 ? ` · ${String(esperan)} por subir` : ''}`,
    };
  } else if (sinInternet) {
    franja = {
      tono: 'ambar',
      texto: `Sin conexión. Se guarda aquí: la cocina aún no lo recibe${esperan > 0 ? ` · ${String(esperan)} por subir` : ''}`,
    };
  } else if (vuelta !== null && vuelta.subidas > 0) {
    franja = {
      tono: vuelta.fallidas > 0 ? 'ambar' : 'azul',
      texto:
        vuelta.fallidas > 0
          ? `Conexión recuperada · ${cosas(vuelta.subidas)} subidas · ${cosas(vuelta.fallidas)} hay que mirarla`
          : `Conexión recuperada · ${cosas(vuelta.subidas)} subidas, ninguna repetida${losTickets(vuelta.tickets)}`,
    };
  } else if (fallidas > 0) {
    // Con su mesa delante (0217): el camarero sabe a cuál ir sin abrir la lista.
    const mesas = deQueMesas(visibles.filter((c) => c.fallo !== undefined));
    franja = {
      tono: 'ambar',
      texto:
        mesas === null
          ? `${cosas(fallidas)} sin subir: hay que mirarlo`
          : `${mesas}: ${cosas(fallidas)} sin subir`,
    };
  } else if (esperan > 0) {
    franja = { tono: 'azul', texto: `Subiendo lo guardado · ${String(esperan)} por subir` };
  }

  return (
    <>
      {franja !== null && (
        // De cristal y debajo de la barra de arriba, como todas las del aparato (la auditoría del
        // TPV, 6-dic). En la mesa va en su sitio, con el pedido.
        <LaFranja
          tono={
            franja.tono === 'ambar'
              ? 'atencion'
              : franja.tono === 'tranquila'
                ? 'tranquila'
                : 'info'
          }
          icono={franja.tono === 'azul' ? IconoSubir : IconoSinConexion}
          titulo={franja.texto}
        >
          {visibles.length > 0 && (
            <BotonDeLaFranja
              onClick={() => {
                setViendo(true);
              }}
            >
              Ver
            </BotonDeLaFranja>
          )}
        </LaFranja>
      )}
      {viendo && (
        <Hoja
          abierta
          titulo={`Por subir · ${cosas(visibles.length)}`}
          alCerrar={() => {
            setViendo(false);
          }}
        >
          <ul className="flex flex-col">
            {visibles.map((cosa) => (
              <li
                key={cosa.id}
                className="flex flex-wrap items-center gap-e3 border-b border-borde py-e3 last:border-b-0"
              >
                <span className="flex min-w-[12rem] flex-1 flex-col">
                  <span className="font-bold">{cosa.que}</span>
                  <span className="text-secundario text-texto-suave">
                    {cosa.fallo ??
                      cosa.espera ??
                      (cosa.nombre === 'fichar_en_la_caja'
                        ? 'Fichado en la caja'
                        : cosa.enLaCaja === true
                          ? `${cosa.quien.nombre} · en cocina`
                          : cosa.quien.nombre)}
                  </span>
                  {cosa.fallo !== undefined && cosa.cobro !== undefined && (
                    <span className="text-secundario font-bold text-atencion">
                      {elTicketFirmadoDe(cosa) !== null
                        ? `Cobrado con el ticket ${elTicketFirmadoDe(cosa) ?? ''}, ya firmado: el cobro no ha entrado en Estook. Díselo a quien lleva el local.`
                        : `Cobrado con el justificante ${cosa.cobro.justificante}: hasta que se resuelva, su ticket no se emite. Díselo a quien lleva el local.`}
                    </span>
                  )}
                </span>
                <span className="text-secundario tabular-nums text-texto-suave">
                  {laHora(new Date(cosa.hechoEn).toISOString())}
                </span>
                {cosa.fallo === undefined ? (
                  // Lo fichado ya lo comprobó la caja (0124): solo falta que lo sepa Estook.
                  cosa.nombre === 'fichar_en_la_caja' ? (
                    <span className="text-secundario font-bold text-bien">Apuntado</span>
                  ) : (
                    <span className="text-secundario font-bold text-atencion">En este aparato</span>
                  )
                ) : quitando === cosa.id ? (
                  <span className="flex flex-wrap items-center gap-e2">
                    <span className="text-secundario font-bold text-mal">¿Resuelto ya a mano?</span>
                    <Boton
                      tono="peligro"
                      onClick={() => {
                        setQuitando(null);
                        quitarDeLaCola(cosa.id);
                      }}
                    >
                      Sí, quitar
                    </Boton>
                    <Boton
                      tono="secundario"
                      onClick={() => {
                        setQuitando(null);
                      }}
                    >
                      No
                    </Boton>
                  </span>
                ) : (
                  <Boton
                    tono="secundario"
                    onClick={() => {
                      // Un cobro no se quita de un toque: con él se va su ticket (0157).
                      if (cosa.cobro !== undefined) setQuitando(cosa.id);
                      else quitarDeLaCola(cosa.id);
                    }}
                  >
                    Ya está mirado
                  </Boton>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-e4 text-secundario text-texto-suave">
            Sube solo {falla === 'estook' ? 'cuando Estook vuelva' : 'al volver internet'}, en orden
            y una sola vez. No hace falta hacer nada.
          </p>
        </Hoja>
      )}
    </>
  );
}
