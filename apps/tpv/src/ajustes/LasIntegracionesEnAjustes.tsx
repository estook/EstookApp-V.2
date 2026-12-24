import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  TOPES_DE_LOS_MINUTOS_DE_PREPARACION,
  TOPES_DE_LOS_MINUTOS_DEL_AMBAR,
} from '@estook/dominio';
import { ErrorEnCristiano, Interruptor } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLasIntegraciones } from '../ganchos/usarLoDeLlevar.ts';
import type { LasIntegraciones } from '../datos/tipos.ts';
import { LogoDePlataforma } from '../llevar/ElTableroDeLlevar.tsx';
import { tocarLaCampanada } from '../cocina/sonidos.ts';
import { Minutos } from './PinYBloqueo.tsx';
import { HojaDeConectarUber, LaTarjetaDeUber } from './UberEatsEnAjustes.tsx';
import { HojaDeConectarGlovo, LaTarjetaDeGlovo } from './GlovoEnAjustes.tsx';
import { elEstadoDeGlovo } from '../llevar/logica.ts';
import { LoQueSeLleva } from './LoQueSeLleva.tsx';
import { ElHorarioEnUber } from './ElHorarioEnUber.tsx';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';

const LOS_NOMBRES: Readonly<Record<LasIntegraciones['plataformas'][number]['id'], string>> = {
  uber_eats: 'Uber Eats',
  glovo: 'Glovo',
  just_eat: 'Just Eat',
};

/**
 * **Ajustes del TPV › Integraciones** (M29 · 1 · 1 y 1 · 2, decisiones 0181 y 0183; maqueta del
 * 11-dic). Arriba, las plataformas: **Uber Eats** (0183) y **Glovo** (0184) se conectan aquí; Just Eat,
 * después («Próximamente»). Con cada una conectada, su tarjeta: «Aceptar solos» y «Desconectar».
 * Debajo, lo que vale **para todos los pedidos para llevar**, también los del local:
 *
 *   - **El tiempo de preparación**: de él sale la hora de cada pedido («Sale a las 21:49»), en la
 *     cocina cuándo empieza lo programado y, con Uber, cuándo manda al repartidor.
 *   - **Los colores del tiempo**: en ámbar cuando quedan esos minutos para su hora; en rojo, si se pasa.
 *   - **El aviso** de lo que entra de una plataforma: «Probar», dónde suena y si se imprime al aceptar.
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
  const [conectando, setConectando] = useState(false);
  const [conectandoGlovo, setConectandoGlovo] = useState(false);
  useEffect(() => {
    if (leido.data !== undefined) setAjustes(leido.data);
  }, [leido.data]);

  // De vuelta de Uber (`#/ajustes/integraciones?uber=…`): la hoja se abre en «Elige tu tienda»,
  // **una vez** (0187). Antes se abría cada vez que se releían los ajustes (cada segundo) y la «X» no
  // la cerraba: Richi se quedó atrapado en «no tiene ninguna tienda».
  const [deVueltaDeUber] = useState(() => window.location.hash.includes('uber='));
  const hayConexion = (ajustes?.uber?.conexion ?? null) !== null;
  const sinTienda = ajustes?.uber?.tienda === null;
  useEffect(() => {
    // Lo de detrás del `?` se quita sin dejar rastro: atrás no vuelve a Uber.
    if (window.location.hash.includes('?')) {
      window.history.replaceState(null, '', '#/ajustes/integraciones');
    }
  }, []);
  useEffect(() => {
    if (deVueltaDeUber && hayConexion && sinTienda) setConectando(true);
  }, [deVueltaDeUber, hayConexion, sinTienda]);

  async function releer() {
    await cache.invalidateQueries({ queryKey: ['sala', 'las_integraciones'] });
    await cache.invalidateQueries({ queryKey: ['sala', 'lo_de_llevar'] });
  }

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

  async function guardarElAviso(suenaEn: 'todos' | 'caja', imprimirAlAceptar: boolean) {
    if (ajustes === null) return;
    setAjustes({ ...ajustes, suenaEn, imprimirAlAceptar });
    setOcupado(true);
    setError(null);
    setGuardado(false);
    const respuesta = await cliente.ejecutar<LasIntegraciones>('guardar_el_aviso_de_llevar', {
      suena_en: suenaEn,
      imprimir_al_aceptar: imprimirAlAceptar,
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

  if (ajustes === null) return <CargandoOFallo que="las integraciones" error={leido.error} />;
  const uber = ajustes.uber;
  const glovo = ajustes.glovo;
  const deGlovo = elEstadoDeGlovo(glovo);
  const suenaEn = ajustes.suenaEn ?? 'todos';
  const imprimir = ajustes.imprimirAlAceptar ?? true;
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
          // Con «Conectar», el botón va debajo y a todo lo ancho, como en la maqueta: al lado no
          // cabía y cortaba «Uber Eats» y «Sin conectar» (12-dic).
          <li
            key={p.id}
            className="flex flex-wrap items-center gap-[10px] rounded-[18px] border border-borde bg-superficie p-e3"
          >
            <LogoDePlataforma id={p.id} tam={46} apagado={p.estado === 'proximamente'} />
            <span className="flex min-w-0 flex-1 flex-col leading-[1.2]">
              <b className="truncate whitespace-nowrap letra-[15px] font-bold">
                {LOS_NOMBRES[p.id]}
              </b>
              <span
                title={
                  p.id === 'uber_eats' && uber?.tienda != null ? uber.tienda.nombre : undefined
                }
                className={`truncate whitespace-nowrap letra-[12.5px] font-semibold ${p.id === 'glovo' && deGlovo !== null ? deGlovo.clase : p.estado === 'conectada' ? 'text-bien' : p.estado === 'sin_conectar' ? 'text-mal' : 'text-texto-tenue'}`}
              >
                {p.id === 'glovo' && deGlovo !== null
                  ? deGlovo.texto
                  : p.estado === 'conectada'
                    ? p.id === 'uber_eats' && uber?.tienda != null
                      ? `Conectado · ${uber.tienda.nombre}`
                      : 'Conectada'
                    : p.estado === 'sin_conectar'
                      ? 'Sin conectar'
                      : 'Próximamente'}
              </span>
            </span>
            {(p.id === 'uber_eats' || p.id === 'glovo') && p.estado === 'sin_conectar' && (
              <button
                type="button"
                onClick={() => {
                  if (p.id === 'glovo') setConectandoGlovo(true);
                  else setConectando(true);
                }}
                className="min-h-11 basis-full rounded-[12px] px-e3 py-e2 letra-[14px] font-extrabold boton-naranja"
              >
                Conectar
              </button>
            )}
          </li>
        ))}
      </ul>

      {/* Lo que se lleva cada una, en su tarjeta (0190: antes, Carta › Canales). Una API de antes no
          lo manda: entonces no sale. */}
      {uber?.tienda != null && (
        <LaTarjetaDeUber
          uber={uber}
          alCambiar={releer}
          {...(ajustes.horarioEnUber === undefined || ajustes.horarioEnUber === null
            ? {}
            : {
                horario: <ElHorarioEnUber horario={ajustes.horarioEnUber} alCambiar={releer} />,
              })}
          {...(ajustes.loQueSeLleva === undefined
            ? {}
            : {
                loQueSeLleva: (
                  <LoQueSeLleva
                    canal="uber_eats"
                    nombre="Uber Eats"
                    {...ajustes.loQueSeLleva.uber_eats}
                    alCambiar={releer}
                  />
                ),
              })}
        />
      )}
      {glovo?.tienda != null && (
        <LaTarjetaDeGlovo
          glovo={glovo}
          alCambiar={releer}
          {...(ajustes.loQueSeLleva === undefined
            ? {}
            : {
                loQueSeLleva: (
                  <LoQueSeLleva
                    canal="glovo"
                    nombre="Glovo"
                    {...ajustes.loQueSeLleva.glovo}
                    alCambiar={releer}
                  />
                ),
              })}
        />
      )}

      <section className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5">
        <span className="text-seccion font-bold">Para todos los pedidos</span>
        <Minutos
          titulo="Tiempo de preparación"
          frase="Con él sale la hora de cada pedido, y Uber manda al repartidor"
          valor={ajustes.minutosDePreparacion}
          desde={Math.max(TOPES_DE_LOS_MINUTOS_DE_PREPARACION.minimo, ajustes.minutosDelAmbar + 1)}
          hasta={TOPES_DE_LOS_MINUTOS_DE_PREPARACION.maximo}
          paso={5}
          ocupado={ocupado}
          alCambiar={(minutosDePreparacion) => void guardar({ ...ajustes, minutosDePreparacion })}
        />
        {(uber?.abierto === true || glovo?.abierto === true) && (
          <>
            <div className="flex flex-wrap items-center gap-e4">
              <span className="flex min-w-[12rem] flex-1 flex-col">
                <span className="font-bold">El aviso</span>
                <span className="text-secundario text-texto-tenue">
                  Suena hasta que lo aceptas o lo rechazas
                </span>
              </span>
              <button
                type="button"
                onClick={tocarLaCampanada}
                className="rounded-[10px] px-e3 py-e2 letra-[14px] font-bold text-[var(--naranja-letra)]"
              >
                Probar
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-e4">
              <span className="flex min-w-[12rem] flex-1 flex-col">
                <span className="font-bold">Suena en</span>
              </span>
              <div
                role="group"
                aria-label="Dónde suena"
                className="grid grid-cols-2 gap-[3px] rounded-[14px] bg-[var(--relieve-fuerte)] p-1"
              >
                {(
                  [
                    ['todos', 'Todos los aparatos'],
                    ['caja', 'Solo la caja'],
                  ] as const
                ).map(([id, texto]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={suenaEn === id}
                    disabled={ocupado}
                    onClick={() => void guardarElAviso(id, imprimir)}
                    className={`h-10 rounded-[11px] px-e3 letra-[13.5px] font-bold ${suenaEn === id ? 'bg-superficie text-texto shadow-s1' : 'text-texto-suave'}`}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            </div>
            <Interruptor
              etiqueta="Imprimir al aceptar"
              ayuda="En la impresora de cocina"
              puesto={imprimir}
              disabled={ocupado}
              alCambiar={(puesto) => void guardarElAviso(suenaEn, puesto)}
            />
          </>
        )}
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

      {conectandoGlovo && (
        <HojaDeConectarGlovo
          alCerrar={() => {
            setConectandoGlovo(false);
          }}
          alCambiar={releer}
        />
      )}
      {conectando && uber !== undefined && (
        <HojaDeConectarUber
          uber={uber}
          alCerrar={() => {
            setConectando(false);
          }}
          alCambiar={releer}
        />
      )}
    </div>
  );
}
