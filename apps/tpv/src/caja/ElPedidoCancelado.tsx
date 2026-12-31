import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano, LogoDePlataforma } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLaCaja, usarRecargarLaCaja } from '../ganchos/usarLaCaja.ts';
import { irAlPlano } from '../navegar.ts';
import { eurosConSimbolo, laHora } from '../logica/texto.ts';
import { LaVentanaDeCobrar } from './LaVentanaDeCobrar.tsx';
import type { PedidoCanceladoPorDecir, PlatoCancelado } from './tipos.ts';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';

/**
 * **El pedido que canceló la plataforma, en la caja** (M29 · 2 · 3, decisión 0193; maqueta aprobada
 * el 18-dic): «¿Se llegó a hacer algo?». Lo que la cocina ya sacó sale marcado «Hecho»; lo hecho va a
 * merma, «Pedido cancelado», y lo demás vuelve al almacén. Se abre desde el aviso de la campana; nada
 * para el servicio, y si nadie lo guarda, al cerrar la caja se guarda tal como está.
 */
export function ElPedidoCancelado({ cuentaId }: { readonly cuentaId: string }) {
  const caja = usarLaCaja();
  // **Lo encontrado se queda** mientras se mira: al guardarlo deja de estar en la caja, y la hoja no
  // puede irse con él (como el cobro pendiente, lección 268).
  const [encontrado, setEncontrado] = useState<PedidoCanceladoPorDecir | null>(null);
  const ahora = caja.data?.cancelados?.find((c) => c.cuentaId === cuentaId);
  if (encontrado === null && ahora !== undefined) setEncontrado(ahora);
  const pedido = encontrado ?? ahora;
  if (pedido !== undefined) return <LaHoja pedido={pedido} />;
  if (caja.data === undefined) {
    return (
      <LaVentanaDeCobrar que="Pedido cancelado" titulo="" alVolver={irAlPlano}>
        <CargandoOFallo que="el pedido cancelado" error={caja.error} />
      </LaVentanaDeCobrar>
    );
  }
  return (
    <LaVentanaDeCobrar que="Pedido cancelado" titulo="" alVolver={irAlPlano}>
      <div className="flex flex-col items-start gap-e4">
        <p className="text-texto-suave">
          Este pedido cancelado ya está guardado: desde otra caja o al cerrar.
        </p>
        <button
          type="button"
          onClick={irAlPlano}
          className="min-h-toque-cocina rounded-[16px] boton-naranja-grande px-e6 letra-[17px] font-bold"
        >
          Volver a la sala
        </button>
      </div>
    </LaVentanaDeCobrar>
  );
}

function LaHoja({ pedido }: { readonly pedido: PedidoCanceladoPorDecir }) {
  const { cliente } = usarSesion();
  const recargar = usarRecargarLaCaja();
  // Sale marcado «Hecho» lo que la cocina ya sacó.
  const [hechas, setHechas] = useState<ReadonlySet<string>>(
    () => new Set(pedido.platos.filter((p) => p.salioEn !== null).map((p) => p.lineaId)),
  );
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);

  const marcar = (lineaId: string, hecho: boolean) => {
    setHechas((antes) => {
      const despues = new Set(antes);
      if (hecho) despues.add(lineaId);
      else despues.delete(lineaId);
      return despues;
    });
  };

  const aMerma = pedido.platos.filter((p) => hechas.has(p.lineaId));
  const vuelven = pedido.platos.filter((p) => !hechas.has(p.lineaId));
  const coste = aMerma.reduce((suma, p) => suma + (p.costeCentimos ?? 0), 0);
  const plataforma = pedido.plataforma === 'uber_eats' ? 'Uber Eats' : 'Glovo';

  async function guardar() {
    setOcupado(true);
    setFallo(null);
    const respuesta = await cliente.ejecutar<{ guardado: boolean }>('guardar_el_pedido_cancelado', {
      cuenta_id: pedido.cuentaId,
      hechas: [...hechas],
    });
    setOcupado(false);
    // Ya guardado (otra caja, o el cierre): no hay nada más que decir, se vuelve.
    if (respuesta.ok || respuesta.error.codigo === 'ya_hecho') {
      await recargar();
      irAlPlano();
      return;
    }
    setFallo(respuesta.error);
  }

  return (
    <LaVentanaDeCobrar que="Pedido cancelado" titulo={plataforma} alVolver={irAlPlano}>
      <p className="-mt-e2 flex items-center gap-e2 text-secundario text-texto-suave">
        <LogoDePlataforma id={pedido.plataforma} tam={30} />
        <span>
          #{pedido.codigo}
          {pedido.titulo === pedido.codigo ? '' : ` · ${pedido.titulo}`}
          {' · '}
          {pedido.motivo === '' ? 'Cancelado' : pedido.motivo.replace(/\.$/, '')} a las{' '}
          {laHora(pedido.canceladoEn)}
        </span>
      </p>
      <div className="flex flex-col">
        <p className="font-bold">¿Se llegó a hacer algo?</p>
        {pedido.platos.map((p) => (
          <ElPlato
            key={p.lineaId}
            plato={p}
            hecho={hechas.has(p.lineaId)}
            alMarcar={(hecho) => {
              marcar(p.lineaId, hecho);
            }}
          />
        ))}
      </div>
      <div className="flex flex-col gap-e2 text-cuerpo">
        <p className="flex flex-wrap items-baseline justify-between gap-e2">
          <span className="inline-flex items-center gap-e2">
            <i aria-hidden className="size-[9px] rounded-full bg-mal" />A merma, «Pedido cancelado»
          </span>
          <b className="tabular-nums">
            {aMerma.length === 0 ? 'Nada' : `${eurosConSimbolo(coste)} de género`}
          </b>
        </p>
        <p className="flex flex-wrap items-baseline justify-between gap-e2">
          <span className="inline-flex items-center gap-e2">
            <i aria-hidden className="size-[9px] rounded-full bg-bien" />
            Vuelve al almacén
          </span>
          <b className="min-w-0 text-right">
            {vuelven.length === 0 ? 'Nada' : vuelven.map((p) => p.nombre).join(', ')}
          </b>
        </p>
      </div>
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      <button
        type="button"
        disabled={ocupado}
        onClick={() => void guardar()}
        className="min-h-[54px] w-full rounded-[16px] boton-naranja-grande letra-[17px] font-bold disabled:opacity-50"
      >
        Guardar
      </button>
      <p className="text-secundario text-texto-suave">
        Sale marcado como «Hecho» lo que la cocina ya sacó. Si nadie lo guarda, al cerrar la caja se
        guarda tal como está.
      </p>
    </LaVentanaDeCobrar>
  );
}

function ElPlato({
  plato: p,
  hecho,
  alMarcar,
}: {
  readonly plato: PlatoCancelado;
  readonly hecho: boolean;
  readonly alMarcar: (hecho: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-1 items-center gap-x-e3 gap-y-e2 border-b border-borde py-e3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <span className="min-w-0">
        <b>
          {p.cantidad} × {p.nombre}
        </b>
        <span className="block text-secundario text-texto-suave">
          {p.salioEn !== null
            ? `Salió de cocina a las ${laHora(p.salioEn)}`
            : p.mandado
              ? 'En marcha'
              : 'Sin servir'}
        </span>
      </span>
      <span
        role="group"
        aria-label={`${p.nombre}: ¿se hizo?`}
        className="inline-flex justify-self-start overflow-hidden rounded-full border border-borde sm:justify-self-end"
      >
        <button
          type="button"
          aria-pressed={hecho}
          onClick={() => {
            alMarcar(true);
          }}
          className={`min-h-[44px] px-e3 text-secundario font-bold ${hecho ? 'bg-mal text-fondo' : ''}`}
        >
          Hecho
        </button>
        <button
          type="button"
          aria-pressed={!hecho}
          onClick={() => {
            alMarcar(false);
          }}
          className={`min-h-[44px] px-e3 text-secundario font-bold ${!hecho ? 'bg-bien text-fondo' : ''}`}
        >
          No se empezó
        </button>
      </span>
    </div>
  );
}
