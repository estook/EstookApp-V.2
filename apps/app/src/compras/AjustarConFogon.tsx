import { useState } from 'react';
import { LETRAS_PARA_FOGON, comoSePide } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLoQueGasta } from '../ganchos/usarLoQueGasta.ts';
import { type CambioDelPedido, type PedidoAjustado } from '../fogon/contrato.ts';
import { Dictar } from '../fogon/Dictar.tsx';
import { BotonRedondo } from './piezas.tsx';

/**
 * «Ajustar con Fogón» (Fogón 1 · 3, decisión 0098), en un pedido sin enviar.
 *
 * El pedido sugerido ya lo calcula Estook con lo que se gasta y el reparto. Lo que no sabe es lo de
 * fuera: «el sábado hay una boda de 60», «el puente cerramos el lunes». Se le cuenta y **cambia las
 * cantidades**, con su porqué debajo y un «Deshacer» (0199, 24): nada sale del local hasta que una
 * persona lo revisa y lo envía.
 */
export function AjustarConFogon({
  pedidoId,
  lineas,
  alPoner,
  alDeshacer,
  alCerrar,
}: {
  readonly pedidoId: string;
  /** Lo que hay ahora en la pantalla, aunque no esté guardado. */
  readonly lineas: readonly { readonly productoId: string; readonly cantidad: number }[];
  readonly alPoner: (cambios: readonly CambioDelPedido[]) => void;
  readonly alDeshacer: (cambios: readonly CambioDelPedido[]) => void;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const gasta = usarLoQueGasta();
  const [quePasa, setQuePasa] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [puesto, setPuesto] = useState<PedidoAjustado | null>(null);

  async function ajustar() {
    setPidiendo(true);
    setError(null);
    const respuesta = await cliente.ejecutar<PedidoAjustado>('ajustar_el_pedido_con_fogon', {
      pedido_id: pedidoId,
      que_pasa: quePasa.trim(),
      lineas: lineas.map((l) => ({ producto_id: l.productoId, cantidad: l.cantidad })),
    });
    setPidiendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    alPoner(respuesta.datos.cambios);
    setPuesto(respuesta.datos);
  }

  if (puesto !== null) {
    const { cambios, resumen } = puesto;
    return (
      <section
        aria-label="Lo que ha cambiado Fogón"
        className="flex flex-col gap-[10px] rounded-[18px] bg-naranja-suave p-[14px]"
      >
        <p className="text-[0.9375rem] font-semibold">
          {cambios.length === 0
            ? 'Con lo que le has contado, el pedido está bien así.'
            : cambios.length === 1
              ? 'Fogón ha cambiado un producto'
              : `Fogón ha cambiado ${String(cambios.length)} productos`}
        </p>
        {resumen !== '' && <p className="text-[0.875rem] text-texto-suave">{resumen}</p>}
        {cambios.length > 0 && (
          <ul className="flex flex-col gap-[8px]">
            {cambios.map((c) => (
              <li key={c.productoId} className="text-[0.875rem] leading-[1.4]">
                <b className="font-semibold">{c.producto}:</b>{' '}
                {c.antes === 0 ? 'nada' : comoSePide(c.antes, c.formato, c.factor, c.unidadDeUso)} →{' '}
                {c.ahora === 0
                  ? 'quitado'
                  : comoSePide(c.ahora, c.formato, c.factor, c.unidadDeUso)}
                <span className="block text-texto-suave">{c.porque}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-[10px]">
          {cambios.length > 0 && (
            <BotonRedondo
              onClick={() => {
                alDeshacer(cambios);
                alCerrar();
              }}
            >
              Deshacer
            </BotonRedondo>
          )}
          <BotonRedondo onClick={alCerrar}>Vale</BotonRedondo>
        </div>
        {cambios.length > 0 && (
          <p className="text-[0.8125rem] text-texto-suave">
            La IA no es precisa: revísalo antes de enviarlo.
          </p>
        )}
      </section>
    );
  }

  return (
    <form
      aria-label="Ajustar con Fogón"
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[10px] gap-y-[8px] rounded-[18px] bg-naranja-suave p-[14px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (quePasa.trim().length >= 3 && !pidiendo) void ajustar();
      }}
    >
      {error !== null && (
        <div className="col-span-2">
          <ErrorEnCristiano error={error} />
        </div>
      )}
      <div className="flex min-h-[46px] items-center rounded-[14px] border border-borde-fuerte/60 bg-superficie pl-[14px] pr-[2px] focus-within:border-naranja [[data-cocina=si]_&]:min-h-toque">
        <input
          aria-label="Qué cambia"
          placeholder="Boda de 40 el sábado"
          maxLength={LETRAS_PARA_FOGON}
          value={quePasa}
          onChange={(e) => {
            setQuePasa(e.currentTarget.value);
          }}
          className="h-[44px] min-w-0 flex-1 bg-transparent text-cuerpo text-texto placeholder:text-texto-tenue"
        />
        <Dictar
          soloIcono
          alDecir={(dicho) => {
            setQuePasa((antes) => `${antes.trim()} ${dicho}`.trim().slice(0, LETRAS_PARA_FOGON));
          }}
        />
      </div>
      <BotonRedondo
        type="submit"
        tono="principal"
        disabled={quePasa.trim().length < 3}
        cargando={pidiendo}
      >
        Ajustar
      </BotonRedondo>
      <small className="col-span-2 text-[0.8125rem] text-texto-suave">
        Cambia las cantidades y tú las revisas · {gasta('ajustar_pedido')}
      </small>
    </form>
  );
}
