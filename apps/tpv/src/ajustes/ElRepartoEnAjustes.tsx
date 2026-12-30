import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { TOPES_DE_LOS_MINUTOS_DE_REPARTO } from '@estook/dominio';
import { IconoAnadir } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { Aviso, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLosAparatos } from '../ganchos/usarLosAparatos.ts';
import { usarElReparto } from '../ganchos/usarLoDeLlevar.ts';
import type { ElReparto } from '../datos/tipos.ts';
import { IconoDelAparato, type Dibujo } from '../iconos.tsx';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';
import type { ColorDelAparato } from '../logica/comoSeVeElAparato.ts';
import { AnadirUnAparato } from './AnadirUnAparato.tsx';
import { Interruptor } from './LaCajaEnAjustes.tsx';
import { Minutos } from './PinYBloqueo.tsx';

/**
 * **Ajustes del TPV › Reparto** (0253; maqueta aprobada el 30-dic): lo que lleva la gente del local a casa
 * del cliente. Dos cosas: **si se apunta quién lleva cada pedido** (0255), que cambia «Cobrar» por «¿Quién lo
 * lleva?», y lo que se tarda en llegar: con ello se le dice al cliente a qué hora llega, y lo programado sale
 * a tiempo. Se guarda solo, y el tablero lo coge al momento. **Con el reparto encendido, desde aquí se añade
 * el móvil de quien solo reparte** (0256), si quien está puede vincular aparatos.
 */
export function ElRepartoEnAjustes() {
  const { cliente, yo } = usarSesion();
  const aparatos = usarLosAparatos(puedeEditar(yo.permisos, 'accion.vincular_aparatos'));
  const [anadiendo, setAnadiendo] = useState(false);
  const cache = useQueryClient();
  const leido = usarElReparto();
  /** Lo que se acaba de tocar, mientras se guarda. */
  const [puesto, setPuesto] = useState<number | null>(null);
  const [apunta, setApunta] = useState<boolean | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [guardado, setGuardado] = useState(false);

  async function guardar(minutos: number, apuntar?: boolean) {
    setPuesto(minutos);
    if (apuntar !== undefined) setApunta(apuntar);
    setError(null);
    setGuardado(false);
    const respuesta = await cliente.ejecutar<ElReparto>('guardar_el_reparto', {
      minutos_de_reparto: minutos,
      ...(apuntar === undefined ? {} : { apuntar_el_reparto: apuntar }),
    });
    if (respuesta.ok) {
      cache.setQueryData(['sala', 'el_reparto'], respuesta.datos);
      setGuardado(true);
      await cache.invalidateQueries({ queryKey: ['sala', 'lo_de_llevar'] });
    } else setError(respuesta.error);
    setPuesto(null);
    setApunta(null);
  }

  if (leido.data === undefined) return <CargandoOFallo que="el reparto" error={leido.error} />;
  const minutos = puesto ?? leido.data.minutosDeReparto;
  const seApunta = apunta ?? leido.data.apuntarElReparto ?? null;
  return (
    <div className="flex max-w-[46rem] flex-col gap-e5">
      <div className="flex flex-col gap-e1">
        <h1 className="text-cifra-media font-bold">Reparto</h1>
        <span className="text-secundario text-texto-tenue">
          Los pedidos a domicilio que lleva la gente del local.
        </span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      {minutos === null ? (
        <Aviso tono="info" titulo="Estook se está actualizando">
          Este ajuste estará listo en un rato.
        </Aviso>
      ) : (
        <>
          {seApunta !== null && (
            <section className="rounded-mayor bg-superficie p-e5">
              <Renglon dibujo="reparto" color="naranja">
                <Interruptor
                  nombre="Apuntar quién lleva cada pedido"
                  detalle="Apagado, se cobra desde la caja como hasta ahora"
                  fuerte
                  encendido={seApunta}
                  alCambiar={(si) => void guardar(minutos, si)}
                />
              </Renglon>
            </section>
          )}
          <section className="rounded-mayor bg-superficie p-e5">
            <Renglon dibujo="reloj" color="azul">
              <Minutos
                titulo="Lo que se tarda en llegar"
                frase="Se suma a la preparación para decir al cliente a qué hora llega"
                valor={minutos}
                desde={TOPES_DE_LOS_MINUTOS_DE_REPARTO.minimo}
                hasta={TOPES_DE_LOS_MINUTOS_DE_REPARTO.maximo}
                paso={5}
                ocupado={puesto !== null}
                alCambiar={(m) => void guardar(m)}
              />
            </Renglon>
          </section>
          <p role="status" className="text-secundario text-texto-tenue">
            {guardado ? 'Guardado. Para llevar lo coge al momento.' : 'Se guarda solo.'}
          </p>
          {seApunta === true && (aparatos.data?.reparten ?? null) !== null && (
            <button
              type="button"
              onClick={() => {
                setAnadiendo(true);
              }}
              className="boton-del-reparto de-naranja !flex-none self-start !px-e5"
            >
              <IconoAnadir size={20} aria-hidden />
              Añadir un móvil que solo reparte
            </button>
          )}
          {anadiendo && aparatos.data !== undefined && (
            <AnadirUnAparato
              datos={aparatos.data}
              empiezaEn="reparto"
              alCerrar={() => {
                setAnadiendo(false);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

/** Cada ajuste, con su dibujo en su color delante (la maqueta del reparto). */
function Renglon({
  dibujo,
  color,
  children,
}: {
  readonly dibujo: Dibujo;
  readonly color: ColorDelAparato;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-e3">
      <IconoDelAparato dibujo={dibujo} color={color} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
