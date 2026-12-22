import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano, Hoja } from '@estook/ui';
import { IconoEnviar } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { AyudaConElPedido } from './contrato.ts';
import { MosaicoDe, Opcion, Pastilla } from './piezas.tsx';

/**
 * «¿Quién lo rellena?» (0199, 24; la invitación es de la 0052).
 *
 * «Que se pueda invitar en casos urgentes a un cocinero y que éste pueda verlo en ese momento para
 *  hacer la compra» (Richi, 27-sep). Un toque en la persona y ya está pedido: le llega al chat, a la
 * campana y al móvil. **No da permisos a nadie**: rellena ese pedido, y lo envía quien lo pidió.
 */
export function QuienLoRellena({
  pedidoId,
  ayuda,
  guardar,
  alCerrar,
  alPedir,
}: {
  readonly pedidoId: string;
  readonly ayuda: AyudaConElPedido;
  readonly guardar: () => Promise<ErrorDeLaApi | null>;
  readonly alCerrar: () => void;
  readonly alPedir: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [pidiendo, setPidiendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const yaLoTienen = new Set(ayuda.invitados.filter((i) => !i.terminada).map((i) => i.personaId));

  async function pedirselo(personaId: string) {
    setPidiendo(personaId);
    setError(null);
    // Que abra lo que hay ahora, no lo de hace un momento.
    const sinGuardar = await guardar();
    const respuesta =
      sinGuardar === null
        ? await cliente.ejecutar('pedir_ayuda_con_el_pedido', {
            pedido_id: pedidoId,
            personas: [personaId],
          })
        : ({ ok: false, error: sinGuardar } as const);
    if (!respuesta.ok) {
      setPidiendo(null);
      setError(respuesta.error);
      return;
    }
    await alPedir();
    alCerrar();
  }

  return (
    <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo="¿Quién lo rellena?">
      <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
        <p className="mb-e1 text-[0.90625rem] text-texto-suave">
          Le llega al chat, con un aviso. Lo envías tú.
        </p>
        {error !== null && <ErrorEnCristiano error={error} />}
        {ayuda.aQuien.map((q) => {
          const debajo = [
            ...(q.puesto === undefined || q.puesto === '' ? [] : [q.puesto]),
            ...(q.trabajando === true
              ? ['trabajando ahora']
              : q.entraALas === undefined || q.entraALas === null
                ? []
                : [`entra a las ${q.entraALas}`]),
          ].join(' · ');
          const yaLoTiene = yaLoTienen.has(q.personaId);
          return (
            <Opcion
              key={q.personaId}
              mosaico={<MosaicoDe nombre={q.nombre} />}
              titulo={q.nombre}
              {...(debajo === '' ? {} : { debajo })}
              ocupada={pidiendo === q.personaId}
              disabled={yaLoTiene || pidiendo !== null}
              aLaDerecha={
                yaLoTiene ? (
                  <Pastilla>Ya lo tiene</Pastilla>
                ) : (
                  <span aria-hidden className="shrink-0 text-texto-tenue">
                    <IconoEnviar size={20} />
                  </span>
                )
              }
              alPulsar={() => {
                void pedirselo(q.personaId);
              }}
            />
          );
        })}
      </div>
    </Hoja>
  );
}
