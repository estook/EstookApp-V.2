import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { puedeEditar } from '@estook/permisos';
import { Boton, ErrorEnCristiano, LogoDePlataforma } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Uber Eats, desde Estook** (M29 · 1 · 2, decisión 0183): el dueño conecta su tienda desde el
 * móvil, en Ajustes › Conexiones, igual que en la caja (Ajustes › Integraciones). Entra en Uber con
 * su cuenta, vuelve aquí y elige la tienda, ya marcada por la dirección del local. Lo del servicio
 * («Aceptar solos», el aviso) se ajusta en la caja, donde suena.
 */

interface LaTienda {
  readonly id: string;
  readonly nombre: string;
  readonly calle: string | null;
}

interface UberDelLocal {
  readonly uber?: {
    readonly abierto: boolean;
    readonly tienda: {
      readonly nombre: string;
      readonly conectadaEn: string;
      readonly conectadaPor: string | null;
    } | null;
    readonly conexion: {
      readonly tiendas: readonly LaTienda[];
      readonly propuesta: string | null;
      readonly fallo: string | null;
    } | null;
  };
}

export function UberEatsEnEstook() {
  const { cliente, permisos, yo } = usarSesion();
  const cache = useQueryClient();
  const puede =
    puedeEditar(permisos, 'accion.ajustes_del_tpv') && yo?.cuenta?.conEstookTpv === true;
  const lectura = usarLectura<UberDelLocal>('uber_eats_del_local', {}, puede);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [seguro, setSeguro] = useState(false);

  const uber = lectura.data?.uber;
  if (!puede || uber?.abierto !== true) return null;
  const conexion = uber.conexion;
  const marcada = elegida ?? conexion?.propuesta ?? conexion?.tiendas[0]?.id ?? null;

  async function hacer<T>(nombre: string, entrada: Record<string, unknown>) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<T>(nombre, entrada);
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return null;
    }
    await cache.invalidateQueries({ queryKey: ['uber_eats_del_local'] });
    return respuesta.datos;
  }

  async function entrar() {
    const volverA = window.location.href.split('?')[0] ?? window.location.href;
    const datos = await hacer<{ direccion: string }>('empezar_a_conectar_uber', {
      volver_a: volverA,
    });
    if (datos !== null) window.location.assign(datos.direccion);
  }

  return (
    <section
      aria-labelledby="uber-eats-en-estook"
      className="flex flex-col gap-e3 rounded-mayor border border-borde bg-superficie p-e4 [box-shadow:var(--sombra-tarjeta)]"
    >
      <div className="flex items-center gap-e3">
        <LogoDePlataforma id="uber_eats" tam={44} />
        <div className="min-w-0">
          <h2 id="uber-eats-en-estook" className="text-seccion font-semibold">
            Uber Eats
          </h2>
          <p className="text-secundario text-texto-suave">
            {uber.tienda === null
              ? 'Sus pedidos entran solos en Para llevar, en Estook TPV.'
              : `Conectado · ${uber.tienda.nombre}`}
          </p>
        </div>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}

      {uber.tienda !== null ? (
        <div className="flex flex-wrap items-center gap-e3">
          <span className="flex-1 text-secundario text-texto-suave">
            Desde el{' '}
            {new Date(uber.tienda.conectadaEn).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'long',
            })}
            {uber.tienda.conectadaPor === null ? '' : ` · Por ${uber.tienda.conectadaPor}`}
          </span>
          <Boton
            tono="secundario"
            disabled={ocupado}
            onClick={() => {
              if (seguro) void hacer('desconectar_uber', {});
              else setSeguro(true);
            }}
          >
            {seguro ? '¿Seguro? Desconectar' : 'Desconectar'}
          </Boton>
        </div>
      ) : conexion !== null && conexion.tiendas.length > 0 ? (
        <div className="flex flex-col gap-e2">
          <p className="text-secundario">Las tiendas de tu cuenta de Uber Eats:</p>
          <div role="radiogroup" aria-label="Tu tienda" className="flex flex-col gap-e2">
            {conexion.tiendas.map((t) => (
              <label
                key={t.id}
                className="flex min-h-toque cursor-pointer items-center gap-e3 rounded-grande border border-borde p-e3"
              >
                <input
                  type="radio"
                  name="tienda-de-uber"
                  checked={marcada === t.id}
                  onChange={() => {
                    setElegida(t.id);
                  }}
                />
                <span className="flex flex-col">
                  <span className="font-semibold">{t.nombre}</span>
                  <span className="text-secundario text-texto-suave">
                    {t.id === conexion.propuesta ? 'Misma dirección que tu local' : (t.calle ?? '')}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <Boton
            disabled={ocupado || marcada === null}
            onClick={() => void hacer('conectar_la_tienda_de_uber', { tienda_id: marcada })}
          >
            Conectar esta tienda
          </Boton>
        </div>
      ) : (
        <div className="flex flex-col gap-e2">
          {conexion?.fallo != null && (
            <p role="alert" className="text-secundario font-semibold text-mal">
              {conexion.fallo}
            </p>
          )}
          <p className="text-secundario text-texto-suave">
            Lo hace quien lleva la cuenta de Uber Eats. Solo un programa acepta tus pedidos: si hoy
            los aceptas con otro, al conectar deja de hacerlo ese.
          </p>
          <Boton disabled={ocupado} onClick={() => void entrar()}>
            Entrar en Uber Eats
          </Boton>
        </div>
      )}
    </section>
  );
}
