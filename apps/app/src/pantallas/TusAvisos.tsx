import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { GRUPOS_DE_AVISOS, type TipoDeAviso } from '@estook/dominio';
import { Aviso, Cargando, ConMasInfo, ErrorEnCristiano, Interruptor, clases } from '@estook/ui';
import {
  CLAVE_DE_MIS_AVISOS,
  usarMisAvisosElegidos,
  type MisAvisosElegidos,
} from '../ganchos/usarMisAvisosElegidos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Ajustes → Avisos (entrega R · decisión 0052).
 *
 * «Puedes elegir cuáles sí y cuáles no desde Ajustes» (Richi, 27-sep). Como en
 * Slack o Linear: **una fila por aviso y dos interruptores**, la campana y el
 * correo, con las columnas rotuladas una vez arriba. Solo salen los que te pueden
 * llegar: a la sala no se le enseña la subida de un precio que no ve.
 *
 * Surte efecto al tocar, sin «Guardar» (es un interruptor). Apagar la campana
 * apaga el correo: un aviso que solo está en el correo no se da por visto en
 * ningún sitio.
 *
 * Desde I (0070), **una tercera columna, «Móvil»**, y arriba, este móvil y cuándo
 * suena. Lo que suena en el móvil no llega también por correo: el correo queda de
 * repuesto, por si el móvil no lo recibe.
 */
export function TusAvisos() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const consulta = usarMisAvisosElegidos();
  const datos = consulta.data;

  const conMovil = datos?.hayMovil === true;
  const columnas = conMovil ? 'grid-cols-[1fr_52px_52px_52px]' : 'grid-cols-[1fr_56px_56px]';

  async function guardar(
    tipo: TipoDeAviso,
    enLaApp: boolean,
    porCorreo: boolean,
    alMovil?: boolean,
  ) {
    setError(null);
    const antes = cache.getQueryData<MisAvisosElegidos>(CLAVE_DE_MIS_AVISOS);
    // Al momento en pantalla; si no se guarda, vuelve a como estaba.
    if (antes !== undefined) {
      cache.setQueryData<MisAvisosElegidos>(CLAVE_DE_MIS_AVISOS, {
        ...antes,
        avisos: antes.avisos.map((a) =>
          a.tipo === tipo
            ? {
                ...a,
                enLaApp,
                porCorreo: enLaApp && porCorreo,
                alMovil: enLaApp && (alMovil ?? a.alMovil),
              }
            : a,
        ),
      });
    }
    const respuesta = await cliente.ejecutar('guardar_mis_avisos', {
      tipo,
      en_la_app: enLaApp,
      por_correo: porCorreo,
      ...(alMovil === undefined ? {} : { al_movil: alMovil }),
    });
    if (!respuesta.ok) {
      setError(respuesta.error);
      if (antes !== undefined) cache.setQueryData(CLAVE_DE_MIS_AVISOS, antes);
    }
  }

  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No se han podido leer tus avisos">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }

  const dondeVaElCorreo =
    datos === undefined
      ? null
      : !datos.hayCorreo
        ? 'El correo todavía no está conectado: por ahora, todo llega a la campana.'
        : datos.correo === null
          ? null
          : `Los correos van a ${datos.correo}`;

  if (datos === undefined) return <Cargando que="tus avisos" forma="lista" lineas={3} />;

  return (
    <>
      <div className="flex flex-col gap-e4">
        {error !== null && <ErrorEnCristiano error={error} />}

        {/* Las dos columnas, rotuladas una vez. */}
        <div
          aria-hidden
          className={clases(
            'grid items-end gap-e2 text-etiqueta font-semibold text-texto-suave',
            columnas,
          )}
        >
          <span />
          <span className="text-center">Campana</span>
          {conMovil && <span className="text-center">Móvil</span>}
          <span className="text-center">Correo</span>
        </div>

        {GRUPOS_DE_AVISOS.map((grupo) => {
          const delGrupo = datos.avisos.filter((a) => a.grupo === grupo);
          if (delGrupo.length === 0) return null;
          return (
            <section key={grupo} aria-label={grupo} className="flex flex-col">
              <h4 className="pb-e1 text-secundario font-semibold text-texto-suave">{grupo}</h4>
              <ul className="flex flex-col divide-y divide-borde">
                {delGrupo.map((aviso) => (
                  <li
                    key={aviso.tipo}
                    className={clases('grid items-center gap-e2 py-e3', columnas)}
                  >
                    {/*
                          El porqué, plegado en la «i» (auditoría del 9-oct): con
                          treinta avisos y su línea debajo, en el móvil eran doce
                          pantallas de scroll para elegir tres interruptores.
                        */}
                    <ConMasInfo
                      className="min-w-0"
                      info={aviso.explica}
                      queExplica={`Qué es «${aviso.nombre}»`}
                    >
                      <span className="block text-cuerpo">{aviso.nombre}</span>
                    </ConMasInfo>
                    <span className="flex justify-center">
                      <Interruptor
                        etiquetaOculta
                        etiqueta={`${aviso.nombre}: en la campana`}
                        puesto={aviso.enLaApp}
                        alCambiar={(puesto) => {
                          void guardar(aviso.tipo, puesto, aviso.porCorreo);
                        }}
                      />
                    </span>
                    {conMovil && (
                      <span
                        className={clases('flex justify-center', !aviso.enLaApp && 'opacity-40')}
                      >
                        <Interruptor
                          etiquetaOculta
                          etiqueta={`${aviso.nombre}: en el móvil`}
                          puesto={aviso.alMovil}
                          disabled={!aviso.enLaApp}
                          alCambiar={(puesto) => {
                            void guardar(aviso.tipo, aviso.enLaApp, aviso.porCorreo, puesto);
                          }}
                        />
                      </span>
                    )}
                    <span className={clases('flex justify-center', !aviso.enLaApp && 'opacity-40')}>
                      <Interruptor
                        etiquetaOculta
                        etiqueta={`${aviso.nombre}: también por correo`}
                        puesto={aviso.porCorreo}
                        disabled={!aviso.enLaApp || !datos.hayCorreo}
                        alCambiar={(puesto) => {
                          void guardar(aviso.tipo, aviso.enLaApp, puesto);
                        }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {dondeVaElCorreo !== null && (
        <p className="text-etiqueta text-texto-tenue">{dondeVaElCorreo}</p>
      )}
    </>
  );
}
