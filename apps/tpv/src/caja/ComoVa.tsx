import { useState } from 'react';
import { LosDescuentos } from './LosDescuentosDeLaCaja.tsx';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { esUnMovimientoDelReparto, loQueDiceElDatafono } from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FalloDeLaSala } from '../ganchos/usarLaSala.ts';
import { usarComoVa, usarLaCaja } from '../ganchos/usarLaCaja.ts';
import { irAlPlano } from '../navegar.ts';
import { AvisoDeLaCaja } from './AbrirCaja.tsx';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { estamosSinInternet, segunLoQueFalla } from '../sinInternet/laConexion.ts';
import { RenglonDeLaCaja } from './CerrarCaja.tsx';
import type { UnMovimiento } from './tipos.ts';

function elMovimiento(m: UnMovimiento): string {
  // «Cambio · Iker», a secas (0255): con «Sacado» delante parecería una compra.
  if (m.motivo !== null && esUnMovimientoDelReparto(m.motivo)) return m.motivo;
  const que =
    m.tipo === 'sacar'
      ? 'Sacado'
      : m.tipo === 'meter'
        ? 'Metido'
        : m.tipo === 'devolucion'
          ? 'Devuelto'
          : 'Cajón';
  return [que, m.motivo, m.nota].filter((t) => t !== null && t !== '').join(' · ');
}

/**
 * **«Cómo va»**, el X (Anexo 11.6; maqueta del 9-nov, tramo 3): lo cobrado por forma de pago, lo
 * movido y lo que debería haber en el cajón, **sin cerrar nada**. Lo ve quien lleva la caja; y se
 * imprime para el cambio de turno (E4).
 */
export function ComoVa() {
  const { cliente } = usarSesion();
  const [impreso, setImpreso] = useState<string | null>(null);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  // Sin internet (0157), con lo cobrado aquí y por los comanderos a través de la caja.
  const x = usarComoVa();
  const caja = usarLaCaja();

  async function imprimir() {
    setFallo(null);
    if (estamosSinInternet()) {
      setImpreso(
        segunLoQueFalla('Sin internet. Imprímelo cuando vuelva: saldrá con todo lo cobrado.'),
      );
      return;
    }
    const r = await cliente.ejecutar<{ impreso: boolean }>('imprimir_como_va', {});
    if (!r.ok) setFallo(r.error);
    else setImpreso(r.datos.impreso ? 'Sale por la impresora.' : 'No hay impresora de caja.');
  }

  // **Con la caja cerrada, se dice así** (6-dic: salía «Falta algo por rellenar»), y se abre ahí.
  if (caja.data?.abierta === null && !estamosSinInternet()) {
    return (
      <AvisoDeLaCaja
        titulo="La caja no está abierta"
        frase="«Cómo va» cuenta lo cobrado desde que se abre la caja."
        conAbrirCaja
        alVolver={irAlPlano}
      />
    );
  }
  if (x.isLoading || x.cajaCargando) return <Cargando que="la caja" />;
  if (x.error instanceof FalloDeLaSala) return <ErrorEnCristiano error={x.error.error} />;
  const c = x.data;
  if (c === undefined || c === null) return null;
  const sacadoYMetido = c.movimientos.filter((m) => m.tipo !== 'cambio');
  const sinVenta = c.movimientos.filter((m) => m.tipo === 'cambio');

  return (
    <div className="flex max-w-[34rem] flex-col gap-e4">
      <div className="flex flex-wrap items-baseline justify-between gap-e3">
        <h2 className="text-pantalla font-bold">{c.cajon} · cómo va</h2>
        <button
          type="button"
          onClick={() => void imprimir()}
          className="min-h-toque rounded-redondo border-2 border-borde px-e4 font-bold"
        >
          Imprimir
        </button>
      </div>
      {impreso !== null && <p className="font-bold text-bien">{impreso}</p>}
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {c.sinInternet > 0 && (
        <p className="rounded-grande bg-info-suave p-e3 font-bold text-info">
          Con {c.sinInternet === 1 ? '1 cobro' : `${String(c.sinInternet)} cobros`} sin internet: se
          confirma{c.sinInternet === 1 ? '' : 'n'} al volver.
        </p>
      )}
      <section className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4">
        <RenglonDeLaCaja
          que={
            c.recibidaDe == null
              ? `Fondo · ${c.abiertaPor}, ${laHora(c.desde)}`
              : `Recibida de ${c.recibidaDe} · ${laHora(c.desde)}`
          }
          cuanto={c.fondo}
        />
        <RenglonDeLaCaja que="Cobrado en efectivo" cuanto={c.efectivo} />
        {(c.propinas ?? 0) > 0 && (
          <RenglonDeLaCaja que="Propinas en el cajón" cuanto={c.propinas ?? 0} />
        )}
        {sacadoYMetido.map((m, i) => (
          <RenglonDeLaCaja
            // Dos del mismo tipo en el mismo segundo no pueden compartir clave.
            key={`${m.en}-${m.tipo}-${String(i)}`}
            que={elMovimiento(m)}
            cuanto={m.tipo === 'meter' ? m.importe : -m.importe}
          />
        ))}
        <div className="border-t border-borde pt-e2">
          <RenglonDeLaCaja que="Debería haber en el cajón" cuanto={c.deberiaHaber} fuerte />
        </div>
        {(c.porTraer ?? []).map((p) => (
          <span key={p.nombre} className="text-secundario font-bold text-texto-suave">
            {p.nombre} tiene que traer {eurosConSimbolo(p.importe)}: aún no están en el cajón.
          </span>
        ))}
        {(c.propinasAlBote ?? 0) > 0 && (
          <span className="text-secundario text-texto-tenue">
            Propinas al bote: {eurosConSimbolo(c.propinasAlBote ?? 0)}. No cuentan en el cajón.
          </span>
        )}
      </section>
      <section className="flex flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e4">
        <RenglonDeLaCaja que="Con tarjeta" cuanto={c.tarjeta} />
        {(c.tarjetaDevuelta ?? 0) > 0 && (
          <RenglonDeLaCaja que="Devuelto con tarjeta" cuanto={-(c.tarjetaDevuelta ?? 0)} />
        )}
        {(c.enLaWeb ?? 0) !== 0 && (
          <RenglonDeLaCaja que="Pagado en la web" cuanto={c.enLaWeb ?? 0} />
        )}
        {((c.tarjetaDevuelta ?? 0) > 0 || (c.enLaWeb ?? 0) !== 0) && (
          <RenglonDeLaCaja que="En el datáfono" cuanto={loQueDiceElDatafono(c)} fuerte />
        )}
        {c.bizum > 0 && <RenglonDeLaCaja que="Bizum" cuanto={c.bizum} />}
        {c.cheque > 0 && <RenglonDeLaCaja que="Cheques" cuanto={c.cheque} />}
        <div className="flex justify-between">
          <span className="text-texto-suave">Tickets</span>
          <span className="font-bold tabular-nums">{c.tickets}</span>
        </div>
        <div className="flex justify-between gap-e3">
          <span className="text-texto-suave">Cajón sin venta</span>
          <span className="text-right font-bold">
            {sinVenta.length === 0
              ? '0'
              : `${String(sinVenta.length)} · ${[...new Set(sinVenta.map((m) => m.quien))].join(', ')}`}
          </span>
        </div>
      </section>
      <LosDescuentos {...(c.descuentos === undefined ? {} : { descuentos: c.descuentos })} />
      <p className="text-secundario text-texto-tenue">Nada se cierra al mirarlo.</p>
    </div>
  );
}
