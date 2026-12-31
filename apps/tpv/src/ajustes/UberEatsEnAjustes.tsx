import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  IconoAtencion,
  IconoBien,
  IconoEnchufe,
  IconoPersona,
  IconoUbicacion,
} from '@estook/iconos';
import { ErrorEnCristiano, Hoja, Interruptor, LogoDePlataforma } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { UberEnLasIntegraciones } from '../datos/tipos.ts';
import { irA } from '../navegar.ts';

/**
 * **Uber Eats en Ajustes › Integraciones** (M29 · 1 · 2, decisión 0183; maqueta del 11-dic): la
 * tarjeta de la tienda conectada («Aceptar solos», desde cuándo y por quién, «Desconectar») y la hoja
 * de **conectar en tres pasos**: el aviso de que solo un programa acepta los pedidos, entrar en Uber
 * con la cuenta del dueño y elegir la tienda, ya marcada por la dirección del local.
 *
 * Entrar en Uber abre su página: en el navegador, en esta misma ventana, y en la caja para Windows,
 * en el navegador del ordenador. Al volver, Estook ya tiene sus tiendas: esta hoja las lee sola.
 */

const CADA_CUANTO_MIRA = 3_000;

/** «hoy», o «el 9 de diciembre»: solo para leerlo, la fecha que cuenta la guarda el servidor. */
function laFecha(iso: string, ahora: number): string {
  const fecha = new Date(iso);
  if (fecha.toDateString() === new Date(ahora).toDateString()) return 'hoy';
  return `el ${fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
}

export function LaTarjetaDeUber({
  uber,
  alCambiar,
  horario,
  loQueSeLleva,
}: {
  readonly uber: UberEnLasIntegraciones;
  readonly alCambiar: () => Promise<void>;
  /** El horario en Uber (M29 · 2): va tras «Aceptar solos», plegado. */
  readonly horario?: ReactNode;
  /** Su comisión y su envase (0190): van entre «Aceptar solos» y desde cuándo está conectada. */
  readonly loQueSeLleva?: ReactNode;
}) {
  const { cliente } = usarSesion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [seguro, setSeguro] = useState(false);
  const tienda = uber.tienda;
  if (tienda === null) return null;

  async function hacer(nombre: string, entrada: Record<string, unknown>) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar(nombre, entrada);
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alCambiar();
  }

  return (
    <section
      aria-label="Uber Eats"
      className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5"
    >
      <span className="flex items-center gap-e2 text-seccion font-bold">
        <LogoDePlataforma id="uber_eats" tam={26} />
        Uber Eats
      </span>
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="flex items-center gap-e3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[var(--info-tinte)] text-info">
          <IconoUbicacion size={18} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Tu tienda: {tienda.nombre}</span>
          <span className="text-secundario text-texto-tenue">
            Sus pedidos entran en Para llevar
          </span>
        </span>
        <span className="inline-flex items-center gap-[6px] letra-[13px] font-bold text-bien">
          <span aria-hidden className="punto-de-la-tienda" />
          Conectada
        </span>
      </div>
      <Interruptor
        etiqueta="Aceptar solos"
        ayuda="Entran aceptados con su tiempo, y suenan igual. Los acepta la caja encendida."
        puesto={tienda.aceptarSolos}
        disabled={ocupado}
        alCambiar={(puesto) => void hacer('guardar_lo_de_uber', { aceptar_solos: puesto })}
      />
      {horario}
      {loQueSeLleva}
      <div className="flex flex-wrap items-center gap-e3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[var(--relieve-fuerte)]">
          <IconoEnchufe size={18} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">
            Conectado desde {laFecha(tienda.conectadaEn, Date.now())}
          </span>
          {tienda.conectadaPor !== null && (
            <span className="text-secundario text-texto-tenue">Por {tienda.conectadaPor}</span>
          )}
        </span>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            if (seguro) void hacer('desconectar_uber', {});
            else setSeguro(true);
          }}
          className="rounded-[10px] px-e3 py-e2 letra-[14px] font-bold text-mal disabled:opacity-60"
        >
          {seguro ? '¿Seguro? Desconectar' : 'Desconectar'}
        </button>
      </div>
    </section>
  );
}

type Paso = 'aviso' | 'esperando' | 'elige' | 'hecho';

/** «Conectar Uber Eats», en tres pasos (la hoja de la maqueta). */
export function HojaDeConectarUber({
  uber,
  alCerrar,
  alCambiar,
}: {
  readonly uber: UberEnLasIntegraciones;
  readonly alCerrar: () => void;
  readonly alCambiar: () => Promise<unknown>;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const conexion = uber.conexion;
  const [paso, setPaso] = useState<Paso>(conexion === null ? 'aviso' : 'elige');
  const [elegida, setElegida] = useState<string | null>(conexion?.propuesta ?? null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);

  // De vuelta de Uber: llegan las tiendas, con la del local marcada.
  useEffect(() => {
    if (conexion === null || paso === 'hecho') return;
    setPaso('elige');
    setElegida((ya) => ya ?? conexion.propuesta ?? conexion.tiendas[0]?.id ?? null);
  }, [conexion, paso]);

  // Mientras se entra en Uber (en otra ventana, o en el navegador), se mira cada poco si volvió.
  useEffect(() => {
    if (paso !== 'esperando') return;
    const reloj = window.setInterval(() => {
      void cache.invalidateQueries({ queryKey: ['sala', 'las_integraciones'] });
    }, CADA_CUANTO_MIRA);
    return () => {
      window.clearInterval(reloj);
    };
  }, [paso, cache]);

  async function entrar() {
    setOcupado(true);
    setError(null);
    const volverA = `${window.location.origin}${window.location.pathname}#/ajustes/integraciones`;
    const respuesta = await cliente.ejecutar<{ direccion: string }>('empezar_a_conectar_uber', {
      volver_a: volverA,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setPaso('esperando');
    window.location.assign(respuesta.datos.direccion);
  }

  async function conectar() {
    if (elegida === null) return;
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ nombre: string }>('conectar_la_tienda_de_uber', {
      tienda_id: elegida,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setNombre(respuesta.datos.nombre);
    setPaso('hecho');
    await alCambiar();
  }

  const numero = paso === 'aviso' || paso === 'esperando' ? 1 : paso === 'elige' ? 2 : 3;
  // **Sin tiendas no hay botón muerto** (0187): se vuelve a entrar, con la cuenta que la lleva.
  const sinTiendas = conexion !== null && conexion.tiendas.length === 0;
  const boton =
    'min-h-[3.25rem] w-full rounded-[14px] letra-[16px] font-extrabold disabled:opacity-60';

  return (
    <Hoja
      abierta
      enMedio
      titulo="Conectar Uber Eats"
      alCerrar={alCerrar}
      pie={
        paso === 'aviso' || paso === 'esperando' || (paso === 'elige' && sinTiendas) ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void entrar()}
            className={`${boton} inline-flex items-center justify-center gap-e2 bg-black text-white`}
          >
            <LogoDePlataforma id="uber_eats" tam={30} />
            {paso === 'elige'
              ? 'Entrar con otra cuenta'
              : paso === 'esperando'
                ? 'Volver a entrar en Uber Eats'
                : 'Entrar en Uber Eats'}
          </button>
        ) : paso === 'elige' ? (
          <button
            type="button"
            disabled={ocupado || elegida === null}
            onClick={() => void conectar()}
            className={`${boton} boton-naranja`}
          >
            Conectar esta tienda
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              alCerrar();
              irA('llevar');
            }}
            className={`${boton} boton-naranja`}
          >
            Ir a Para llevar
          </button>
        )
      }
    >
      <p className="mb-e3 letra-[13px] font-semibold text-texto-tenue">Paso {numero} de 3</p>
      <div aria-hidden className="mb-e4 grid grid-cols-3 gap-e2">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`h-[5px] rounded-redondo ${n <= numero ? 'bg-naranja' : 'bg-[var(--relieve-fuerte)]'}`}
          />
        ))}
      </div>
      {error !== null && (
        <div className="mb-e3">
          <ErrorEnCristiano error={error} />
        </div>
      )}
      {conexion?.fallo != null && paso === 'elige' && (
        <p role="alert" className="mb-e3 letra-[13.5px] font-bold text-mal">
          {conexion.fallo}
        </p>
      )}

      {(paso === 'aviso' || paso === 'esperando') && (
        <div className="flex flex-col gap-e3">
          <div className="flex items-start gap-e3 rounded-[14px] bg-[var(--relieve)] p-e3">
            <span className="grid size-[36px] shrink-0 place-items-center rounded-[11px] bg-[var(--info-tinte)] text-info">
              <IconoPersona size={18} aria-hidden />
            </span>
            <span className="leading-[1.3]">
              <b className="block letra-[14.5px]">Lo hace quien lleva la cuenta de Uber Eats</b>
              <span className="letra-[13px] text-texto-suave">
                Con el correo y la contraseña de Uber Eats Manager.
              </span>
            </span>
          </div>
          <div className="flex items-start gap-e3 rounded-[14px] bg-atencion-suave p-e3">
            <span className="grid size-[36px] shrink-0 place-items-center rounded-[11px] bg-[var(--naranja-tinte)] text-atencion">
              <IconoAtencion size={18} aria-hidden />
            </span>
            <span className="leading-[1.3]">
              <b className="block letra-[14.5px]">Solo un programa acepta tus pedidos</b>
              <span className="letra-[13px] text-texto-suave">
                Si hoy los aceptas con otro TPV o programa, al conectar deja de hacerlo ese.
              </span>
            </span>
          </div>
          {paso === 'esperando' && (
            <p role="status" className="letra-[13px] font-semibold text-texto-suave">
              Esperando a Uber Eats… Cuando aceptes allí, tus tiendas salen aquí solas.
            </p>
          )}
        </div>
      )}

      {paso === 'elige' && sinTiendas && (
        <div className="flex items-start gap-e3 rounded-[14px] bg-[var(--relieve)] p-e3">
          <span className="grid size-[36px] shrink-0 place-items-center rounded-[11px] bg-[var(--info-tinte)] text-info">
            <IconoPersona size={18} aria-hidden />
          </span>
          <span className="leading-[1.3]">
            <b className="block letra-[14.5px]">Con la cuenta que lleva la tienda</b>
            <span className="letra-[13px] text-texto-suave">
              La del dueño o la de un administrador en Uber Eats Manager. Si no la tienes a mano,
              cierra esta ventana y vuelve cuando la tengas.
            </span>
          </span>
        </div>
      )}

      {paso === 'elige' && conexion !== null && !sinTiendas && (
        <div className="flex flex-col gap-e2">
          <p className="letra-[13.5px] text-texto-suave">Las tiendas de tu cuenta de Uber Eats:</p>
          <div role="radiogroup" aria-label="Tu tienda" className="flex flex-col gap-e2">
            {conexion.tiendas.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={elegida === t.id}
                onClick={() => {
                  setElegida(t.id);
                }}
                className={[
                  'flex items-center gap-e3 rounded-[14px] border-2 p-e3 text-left',
                  elegida === t.id
                    ? 'border-naranja bg-[var(--naranja-tinte)]'
                    : 'border-transparent bg-[var(--relieve-fuerte)]',
                ].join(' ')}
              >
                <span
                  aria-hidden
                  className={`size-[18px] shrink-0 rounded-redondo border-2 ${elegida === t.id ? 'border-[6px] border-naranja' : 'border-borde-fuerte'}`}
                />
                <span className="leading-[1.25]">
                  <b className="block letra-[15px]">{t.nombre}</b>
                  {t.id === conexion.propuesta ? (
                    <span className="inline-flex items-center gap-1 letra-[12.5px] font-bold text-bien">
                      <IconoBien size={14} aria-hidden />
                      Misma dirección que tu local
                    </span>
                  ) : (
                    t.calle !== null && (
                      <span className="letra-[12.5px] text-texto-tenue">{t.calle}</span>
                    )
                  )}
                </span>
              </button>
            ))}
          </div>
          <p className="letra-[13px] text-texto-suave">
            Con más de un local en Estook, cada uno conecta la suya.
          </p>
          {/* Si Uber no deja conectar con esta cuenta, se prueba con otra sin salir (0189). */}
          {error?.codigo === 'uber_no_acepta' && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void entrar()}
              className="self-start rounded-[10px] py-e1 letra-[14px] font-bold text-naranja underline-offset-2 hover:underline disabled:opacity-60"
            >
              Entrar con otra cuenta
            </button>
          )}
        </div>
      )}

      {paso === 'hecho' && (
        <div className="flex flex-col items-center gap-e2 py-e3 text-center">
          <span className="grid size-[56px] place-items-center rounded-redondo bg-bien-suave text-bien">
            <IconoBien size={28} aria-hidden />
          </span>
          <b className="letra-[18px] font-extrabold">Uber Eats conectado</b>
          <p className="letra-[13.5px] text-texto-suave">
            Los pedidos de {nombre ?? 'tu tienda'} sonarán en Para llevar.
          </p>
        </div>
      )}
    </Hoja>
  );
}
