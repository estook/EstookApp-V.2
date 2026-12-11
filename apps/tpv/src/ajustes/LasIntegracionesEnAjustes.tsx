import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  TOPES_DE_LOS_MINUTOS_DE_PREPARACION,
  TOPES_DE_LOS_MINUTOS_DEL_AMBAR,
} from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLasIntegraciones } from '../ganchos/usarLoDeLlevar.ts';
import type { LasIntegraciones } from '../datos/tipos.ts';
import { LogoDePlataforma } from '../llevar/ElTableroDeLlevar.tsx';
import { Minutos } from './PinYBloqueo.tsx';

const LOS_NOMBRES: Readonly<Record<LasIntegraciones['plataformas'][number]['id'], string>> = {
  uber_eats: 'Uber Eats',
  glovo: 'Glovo',
  just_eat: 'Just Eat',
};

/**
 * **Ajustes del TPV › Integraciones** (M29 · 1 · 1, decisión 0181; maqueta del 11-dic). Arriba, las
 * plataformas: **Uber Eats llega en la siguiente entrega** (M29 · 1 · 2), Glovo y Just Eat después; hasta
 * entonces, «Próximamente». Debajo, lo que vale **para todos los pedidos para llevar**, también los del
 * local:
 *
 *   - **El tiempo de preparación**: de él sale la hora de cada pedido («Sale a las 21:49») y, en la
 *     pantalla de cocina, cuándo empieza a hacerse lo programado.
 *   - **Los colores del tiempo**: en ámbar cuando quedan esos minutos para su hora; en rojo, si se pasa.
 *
 * Se guarda solo, como Cocina y barra; el tablero y la cocina lo cogen al momento.
 */
export function LasIntegracionesEnAjustes() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const leido = usarLasIntegraciones();
  const [ajustes, setAjustes] = useState<LasIntegraciones | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [guardado, setGuardado] = useState(false);
  useEffect(() => {
    if (leido.data !== undefined) setAjustes(leido.data);
  }, [leido.data]);

  async function guardar(nuevos: LasIntegraciones) {
    setAjustes(nuevos);
    setOcupado(true);
    setError(null);
    setGuardado(false);
    const respuesta = await cliente.ejecutar<LasIntegraciones>('guardar_las_integraciones', {
      minutos_de_preparacion: nuevos.minutosDePreparacion,
      minutos_del_ambar: nuevos.minutosDelAmbar,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      setAjustes(leido.data ?? null);
      return;
    }
    setAjustes(respuesta.datos);
    setGuardado(true);
    cache.setQueryData(['sala', 'las_integraciones'], respuesta.datos);
    await cache.invalidateQueries({ queryKey: ['sala', 'lo_de_llevar'] });
  }

  if (ajustes === null) return <Cargando que="las integraciones" />;
  return (
    <div className="flex max-w-[46rem] flex-col gap-e5">
      <div className="flex flex-col gap-e1">
        <h1 className="text-cifra-media font-bold">Integraciones</h1>
        <span className="text-secundario text-texto-tenue">
          Lo que pidan en cada plataforma entra en Para llevar.
        </span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}

      <ul aria-label="Las plataformas" className="grid grid-cols-1 gap-e3 @min-[38em]:grid-cols-3">
        {ajustes.plataformas.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-e3 rounded-[18px] border border-borde bg-superficie p-e3"
          >
            <LogoDePlataforma id={p.id} tam={46} apagado={p.estado === 'proximamente'} />
            <span className="flex min-w-0 flex-col leading-[1.2]">
              <b className="letra-[15px] font-bold">{LOS_NOMBRES[p.id]}</b>
              <span className="letra-[12.5px] font-semibold text-texto-tenue">
                {p.estado === 'conectada'
                  ? 'Conectada'
                  : p.estado === 'sin_conectar'
                    ? 'Sin conectar'
                    : 'Próximamente'}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5">
        <span className="text-seccion font-bold">Para todos los pedidos</span>
        <Minutos
          titulo="Tiempo de preparación"
          frase="Con él sale la hora de cada pedido"
          valor={ajustes.minutosDePreparacion}
          desde={Math.max(TOPES_DE_LOS_MINUTOS_DE_PREPARACION.minimo, ajustes.minutosDelAmbar + 1)}
          hasta={TOPES_DE_LOS_MINUTOS_DE_PREPARACION.maximo}
          paso={5}
          ocupado={ocupado}
          alCambiar={(minutosDePreparacion) => void guardar({ ...ajustes, minutosDePreparacion })}
        />
        <Minutos
          titulo="En ámbar cuando quedan"
          frase="Para su hora; en rojo, si se pasa"
          valor={ajustes.minutosDelAmbar}
          desde={TOPES_DE_LOS_MINUTOS_DEL_AMBAR.minimo}
          hasta={Math.min(TOPES_DE_LOS_MINUTOS_DEL_AMBAR.maximo, ajustes.minutosDePreparacion - 1)}
          paso={1}
          ocupado={ocupado}
          alCambiar={(minutosDelAmbar) => void guardar({ ...ajustes, minutosDelAmbar })}
        />
      </section>

      <p role="status" className="text-secundario text-texto-tenue">
        {guardado ? 'Guardado. El tablero y la cocina lo cogen al momento.' : 'Se guarda solo.'}
      </p>
    </div>
  );
}
