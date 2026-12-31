import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  PASO_DEL_ENVIO,
  PASO_DEL_PEDIDO_MINIMO,
  TOPES_DE_LOS_MINUTOS_DE_REPARTO,
  TOPE_DE_LO_DE_LLEVAR,
  losCodigosPostalesDe,
} from '@estook/dominio';
import { IconoAnadir, IconoCerrar } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { Aviso, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLosAparatos } from '../ganchos/usarLosAparatos.ts';
import { usarElReparto } from '../ganchos/usarLoDeLlevar.ts';
import type { ElEnvioDeLlevar, ElReparto, HastaDondeSeReparte } from '../datos/tipos.ts';
import { IconoDelAparato, type Dibujo } from '../iconos.tsx';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';
import type { ColorDelAparato } from '../logica/comoSeVeElAparato.ts';
import { eurosConSimbolo } from '../logica/texto.ts';
import { AnadirUnAparato } from './AnadirUnAparato.tsx';
import { Interruptor } from './LaCajaEnAjustes.tsx';
import { Minutos } from './PinYBloqueo.tsx';

/**
 * **Ajustes del TPV › Reparto** (0253; maqueta aprobada el 30-dic): lo que lleva la gente del local a casa
 * del cliente. **Si se apunta quién lleva cada pedido** (0255), que cambia «Cobrar» por «¿Quién lo lleva?»; lo
 * que se tarda en llegar: con ello se le dice al cliente a qué hora llega, y lo programado sale a tiempo; y **el
 * envío y el pedido mínimo** (0257), los mismos de los pedidos online: aquí o allí, se cambian los dos; y con la
 * tienda online empezada, **hasta dónde se llega** y desde cuánto es gratis el envío (0265). Se guarda
 * solo, y el tablero lo coge al momento. **Con el reparto encendido, desde aquí se añade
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
  const [envioPuesto, setEnvioPuesto] = useState<ElEnvioDeLlevar | null>(null);
  const [onlinePuesto, setOnlinePuesto] = useState<HastaDondeSeReparte | null>(null);
  /** Lo que falta por guardar del envío y el mínimo: se espera a que acabe de tocar. */
  const porGuardar = useRef<{ readonly reloj: number; readonly guarda: () => void } | null>(null);
  useEffect(
    () => () => {
      // Si se va antes de que pase ese momento, se guarda igual.
      if (porGuardar.current === null) return;
      window.clearTimeout(porGuardar.current.reloj);
      porGuardar.current.guarda();
    },
    [],
  );

  async function guardar(
    minutos: number,
    apuntar?: boolean,
    envio?: ElEnvioDeLlevar,
    online?: HastaDondeSeReparte,
  ) {
    setPuesto(minutos);
    if (apuntar !== undefined) setApunta(apuntar);
    setError(null);
    setGuardado(false);
    const respuesta = await cliente.ejecutar<ElReparto>('guardar_el_reparto', {
      minutos_de_reparto: minutos,
      ...(apuntar === undefined ? {} : { apuntar_el_reparto: apuntar }),
      ...(envio === undefined
        ? {}
        : {
            envio: {
              envio_centimos: envio.envioCentimos,
              pedido_minimo_centimos: envio.pedidoMinimoCentimos,
            },
          }),
      ...(online === undefined
        ? {}
        : {
            online: {
              codigos_postales: online.codigosPostales,
              envio_gratis_desde: online.envioGratisDesde,
            },
          }),
    });
    if (respuesta.ok) {
      cache.setQueryData(['sala', 'el_reparto'], respuesta.datos);
      setGuardado(true);
      await cache.invalidateQueries({ queryKey: ['sala', 'lo_de_llevar'] });
    } else setError(respuesta.error);
    setPuesto(null);
    setApunta(null);
    // Si ha seguido tocando mientras se guardaba, lo suyo manda hasta que se guarde.
    if (porGuardar.current === null) {
      setEnvioPuesto(null);
      setOnlinePuesto(null);
    }
  }

  /** El envío, el mínimo y hasta dónde se llega: van juntos, y se espera a que acabe de tocar. */
  function cambiarElEnvio(
    minutos: number,
    envio: ElEnvioDeLlevar,
    online: HastaDondeSeReparte | null,
  ) {
    setEnvioPuesto(envio);
    setOnlinePuesto(online);
    setGuardado(false);
    if (porGuardar.current !== null) window.clearTimeout(porGuardar.current.reloj);
    const guarda = () => {
      porGuardar.current = null;
      void guardar(minutos, undefined, envio, online ?? undefined);
    };
    porGuardar.current = { guarda, reloj: window.setTimeout(guarda, 700) };
  }

  if (leido.data === undefined) return <CargandoOFallo que="el reparto" error={leido.error} />;
  const minutos = puesto ?? leido.data.minutosDeReparto;
  const seApunta = apunta ?? leido.data.apuntarElReparto ?? null;
  const envio = envioPuesto ?? leido.data.envio ?? null;
  const online = onlinePuesto ?? leido.data.online ?? null;
  return (
    <div className="flex max-w-[46rem] flex-col gap-e5">
      <div className="flex flex-col gap-e1">
        <h1 className="text-cifra-media font-bold">Reparto</h1>
        <span className="text-secundario text-texto-tenue">
          Lo que lleva tu gente a casa del cliente. Uber Eats y Glovo van aparte.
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
          <section className="flex flex-col gap-e5 rounded-mayor bg-superficie p-e5">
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
            {envio !== null && (
              <>
                <Renglon dibujo="reparto" color="naranja">
                  <Euros
                    titulo="Envío a domicilio"
                    frase={
                      online === null
                        ? 'El mismo de tu carta online'
                        : 'El mismo de tus pedidos online'
                    }
                    valor={envio.envioCentimos}
                    sinPoner="Sin envío"
                    enCero="Gratis"
                    paso={PASO_DEL_ENVIO}
                    empieza={EMPIEZA_EL_ENVIO}
                    alCambiar={(envioCentimos) => {
                      cambiarElEnvio(minutos, { ...envio, envioCentimos }, online);
                    }}
                  />
                </Renglon>
                {online !== null && (envio.envioCentimos ?? 0) > 0 && (
                  <Renglon dibujo="reparto" color="verde">
                    <Euros
                      titulo="Envío gratis"
                      frase="Desde este importe"
                      valor={online.envioGratisDesde}
                      sinPoner="Nunca"
                      enCero="Nunca"
                      paso={PASO_DEL_GRATIS}
                      empieza={EMPIEZA_EL_GRATIS}
                      alCambiar={(envioGratisDesde) => {
                        cambiarElEnvio(minutos, envio, { ...online, envioGratisDesde });
                      }}
                    />
                  </Renglon>
                )}
                <Renglon dibujo="bolsa" color="dorado">
                  <Euros
                    titulo="Pedido mínimo"
                    frase={
                      online === null
                        ? 'Si no llega, avisa y deja seguir'
                        : 'Online, no se puede pedir por menos'
                    }
                    valor={envio.pedidoMinimoCentimos}
                    sinPoner="Sin mínimo"
                    enCero="Sin mínimo"
                    paso={PASO_DEL_PEDIDO_MINIMO}
                    empieza={EMPIEZA_EL_MINIMO}
                    alCambiar={(pedidoMinimoCentimos) => {
                      cambiarElEnvio(minutos, { ...envio, pedidoMinimoCentimos }, online);
                    }}
                  />
                </Renglon>
              </>
            )}
          </section>
          {envio !== null && online !== null && (
            <section className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5">
              <Renglon dibujo="ubicacion" color="azul">
                <span className="flex flex-col">
                  <span className="font-bold">Hasta dónde llegas</span>
                  <span className="text-secundario text-texto-tenue">
                    Tus códigos postales. Online, solo se pide desde ellos
                  </span>
                </span>
              </Renglon>
              <LosCodigosPostales
                codigos={online.codigosPostales}
                alCambiar={(codigosPostales) => {
                  cambiarElEnvio(minutos, envio, { ...online, codigosPostales });
                }}
              />
            </section>
          )}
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

/** El primer «+», cuando no hay nada puesto: lo que se suele poner, para no llegar a base de toques. */
const EMPIEZA_EL_ENVIO = 200;
const EMPIEZA_EL_MINIMO = 1000;
const EMPIEZA_EL_GRATIS = 3000;
const PASO_DEL_GRATIS = 500;

/** Los códigos postales, en pastillas: se quita uno tocándolo, y se añaden de uno en uno o pegados. */
function LosCodigosPostales({
  codigos,
  alCambiar,
}: {
  readonly codigos: readonly string[];
  readonly alCambiar: (codigos: readonly string[]) => void;
}) {
  const [escribiendo, setEscribiendo] = useState<string | null>(null);
  const leidos = losCodigosPostalesDe(escribiendo ?? '');
  const anadir = () => {
    if (leidos.length > 0) alCambiar([...new Set([...codigos, ...leidos])].sort());
    setEscribiendo(null);
  };
  return (
    <div className="flex flex-wrap gap-e2 sm:pl-[50px]">
      {codigos.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Quitar ${c}`}
          onClick={() => {
            alCambiar(codigos.filter((x) => x !== c));
          }}
          className="inline-flex h-11 items-center gap-e2 rounded-grande bg-[var(--relieve-fuerte)] px-e3 font-bold tabular-nums"
        >
          {c}
          <IconoCerrar size={16} aria-hidden className="text-texto-tenue" />
        </button>
      ))}
      {escribiendo === null ? (
        <button
          type="button"
          onClick={() => {
            setEscribiendo('');
          }}
          className="inline-flex h-11 items-center gap-e2 rounded-grande border-2 border-[var(--linea-vidrio-fuerte)] px-e3 font-bold"
        >
          <IconoAnadir size={18} aria-hidden />
          Añadir
        </button>
      ) : (
        <form
          className="flex gap-e2"
          onSubmit={(e) => {
            e.preventDefault();
            anadir();
          }}
        >
          <input
            autoFocus
            inputMode="numeric"
            aria-label="Código postal"
            placeholder="48001"
            value={escribiendo}
            onChange={(e) => {
              setEscribiendo(e.currentTarget.value);
            }}
            className="h-11 w-32 rounded-grande border-2 border-naranja bg-fondo px-e3 font-bold tabular-nums"
          />
          <button
            type="submit"
            disabled={leidos.length === 0 && escribiendo !== ''}
            className="h-11 rounded-grande px-e4 font-bold boton-naranja disabled:opacity-50"
          >
            {escribiendo === '' ? 'Dejarlo' : 'Añadir'}
          </button>
        </form>
      )}
      {codigos.length === 0 && escribiendo === null && (
        <p className="w-full text-secundario font-bold text-atencion">
          Sin ninguno, no se puede pedir a domicilio.
        </p>
      )}
    </div>
  );
}

/** Un importe con − y +, como los minutos. Por debajo del primer paso, se queda sin poner. */
function Euros({
  titulo,
  frase,
  valor,
  sinPoner,
  enCero,
  paso,
  empieza,
  alCambiar,
}: {
  readonly titulo: string;
  readonly frase: string;
  readonly valor: number | null;
  readonly sinPoner: string;
  readonly enCero: string;
  readonly paso: number;
  readonly empieza: number;
  readonly alCambiar: (centimos: number | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-e4">
      <span className="flex min-w-[min(12rem,100%)] flex-1 flex-col">
        <span className="font-bold">{titulo}</span>
        <span className="text-secundario text-texto-tenue">{frase}</span>
      </span>
      <span className="paso-a-paso flex items-center gap-e2">
        <button
          type="button"
          aria-label={`${titulo}: menos`}
          disabled={valor === null}
          onClick={() => {
            alCambiar(valor === null || valor <= paso ? null : valor - paso);
          }}
          className="size-12 rounded-grande bg-charcoal text-pantalla font-bold disabled:opacity-50"
        >
          −
        </button>
        <span
          className={`w-24 whitespace-nowrap text-center font-bold tabular-nums ${valor === null || valor === 0 ? 'text-secundario text-texto-tenue' : 'text-pantalla'}`}
          aria-live="polite"
        >
          {valor === null ? sinPoner : valor === 0 ? enCero : eurosConSimbolo(valor)}
        </span>
        <button
          type="button"
          aria-label={`${titulo}: más`}
          disabled={(valor ?? 0) + paso > TOPE_DE_LO_DE_LLEVAR}
          onClick={() => {
            alCambiar(valor === null || valor === 0 ? empieza : valor + paso);
          }}
          className="size-12 rounded-grande bg-charcoal text-pantalla font-bold disabled:opacity-50"
        >
          +
        </button>
      </span>
    </div>
  );
}

/**
 * Cada ajuste, con su dibujo en su color delante (la maqueta del reparto). En el móvil, los − y + van debajo
 * y a todo lo ancho: al lado del dibujo no caben, y se salían de la tarjeta.
 */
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
    <div className="flex items-center gap-e3 max-sm:has-[.paso-a-paso]:items-start max-sm:[&_.paso-a-paso]:-ml-[50px]">
      <IconoDelAparato dibujo={dibujo} color={color} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
