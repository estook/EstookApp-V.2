import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  REDONDEOS_EN_LA_PLATAFORMA,
  type CambioEnLaPlataforma,
  type CategoriaFiscal,
} from '@estook/dominio';
import {
  IconoAgotado,
  IconoAnadir,
  IconoAvisos,
  IconoCamara,
  IconoDescargar,
  IconoDinero,
  IconoEditar,
  IconoLeido,
  IconoQuitar,
  IconoReloj,
  IconoSubir,
} from '@estook/iconos';
import {
  Boton,
  Botones,
  Cargando,
  ErrorEnCristiano,
  Hoja,
  LogoDePlataforma,
  aCentimos,
  clases,
  comoEuros,
  elColorDelTipo,
  usarElReloj,
} from '@estook/ui';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import { usarLasFotosPequenas } from '../ganchos/usarLasFotosPequenas.ts';
import { Segmentos } from './piezasDeCartaOnline.tsx';
import {
  LO_QUE_SE_VE_DEL_ESTADO,
  elDia,
  elMomento,
  loQueDiceElPlato,
  losCambiosEnUnaFrase,
  type LaCartaEnUber,
  type LaCartaQueHayEnUber,
  type PlatoEnUber,
} from './laCartaEnUber.ts';

/**
 * **Carta › Carta online › Uber Eats** (M29 · 2, la 0192; 0190, apartados 4 y 8; la maqueta aprobada
 * `la-carta-en-su-sitio-y-a-domicilio.html`, escenas «Uber Eats», «Traer», «Subir» y «Móvil»).
 *
 * El plato es el de tu carta: su nombre, su foto, sus opciones y sus alérgenos salen de Estook. Aquí
 * solo se elige **si va a Uber y a cuánto** (la regla del tanto por ciento, o un precio fijo escrito en
 * la lista, en naranja). La carta se sube cuando tú dices, con **un botón**: «Subir a Uber Eats», con
 * los cambios que faltan. Lo agotado va solo, al momento. La comisión se enseña («se cambia en Estook
 * TPV») y cada precio dice lo que te queda.
 */
export function UberEatsEnLaCarta({
  carta,
  alElegir,
}: {
  readonly carta: LaCartaEnUber;
  readonly alElegir: () => void;
}) {
  const { permisos, cliente } = usarSesion();
  const puede = puedeEditar(permisos, 'app.carta');
  const refrescarLaCarta = usarRefrescarLaCarta();
  const cache = useQueryClient();
  const [traer, setTraer] = useState(!carta.empezada && puede);
  const [subir, setSubir] = useState(false);
  const [parte, setParte] = useState<'platos' | 'ajustes'>('platos');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const ahora = new Date(usarElReloj(60_000));
  const pequenas = usarLasFotosPequenas(carta);

  async function releer() {
    await cache.invalidateQueries({ queryKey: ['la_carta_en_uber'] });
  }

  async function hacer(nombre: string, entrada: Record<string, unknown>): Promise<boolean> {
    setError(null);
    const respuesta = await cliente.ejecutar(nombre, entrada);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return false;
    }
    await releer();
    return true;
  }

  const cambios = carta.cambios.length;
  const tienda = carta.tienda?.nombre ?? 'Tu tienda';
  const desde =
    carta.tienda === null ? '' : ` · en Uber desde ${elDia(carta.tienda.conectadaEn, ahora)}`;
  const botonDeSubir = puede && carta.empezada && (
    <Boton
      tono="principal"
      icono={<IconoSubir size={18} />}
      disabled={cambios === 0}
      aria-label={`Subir a Uber Eats${cambios > 0 ? `: ${losCambiosEnUnaFrase(cambios)}` : ''}`}
      onClick={() => {
        setSubir(true);
      }}
    >
      <span>
        Subir a Uber<span className="hidden sm:inline"> Eats</span>
      </span>
      {cambios > 0 && (
        <span className="ml-e1 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-charcoal/15 px-[6px] text-[12px] font-extrabold">
          {cambios}
        </span>
      )}
    </Boton>
  );

  return (
    <div className="flex flex-col gap-e4">
      <section
        aria-label="La subida a Uber Eats"
        className="flex flex-wrap items-center gap-e3 rounded-grande border border-borde bg-superficie px-e4 py-e3 [background-image:linear-gradient(100deg,rgba(6,193,103,0.13),transparent_60%)]"
      >
        <LogoDePlataforma id="uber_eats" tam={46} />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[16px]">
            <span className="hidden sm:inline">
              {tienda}
              {desde}
            </span>
            <span className="sm:hidden">
              {carta.subida === null
                ? 'Sin subir todavía'
                : `Subida ${elMomento(carta.subida.en, ahora)}`}
            </span>
          </b>
          <small className="text-[13px] text-texto-suave">
            <span className="hidden sm:inline">
              {carta.subida === null
                ? 'Sin subir todavía'
                : `Subida ${elMomento(carta.subida.en, ahora)}`}
              {cambios > 0 && ' · '}
            </span>
            {cambios > 0 ? (
              <b className="font-bold text-naranja">{losCambiosEnUnaFrase(cambios)}</b>
            ) : (
              carta.subida !== null && <span className="sm:hidden">Todo subido</span>
            )}
          </small>
        </div>
        {carta.empezada ? (
          <div className="grid w-full grid-cols-2 gap-e2 sm:ml-auto sm:flex sm:w-auto">
            <Boton icono={<IconoLeido size={18} />} onClick={alElegir}>
              Elegir platos
            </Boton>
            {botonDeSubir}
          </div>
        ) : (
          puede && (
            <Boton
              tono="principal"
              icono={<IconoDescargar size={18} />}
              onClick={() => {
                setTraer(true);
              }}
            >
              Empezar
            </Boton>
          )
        )}
      </section>

      {error !== null && <ErrorEnCristiano error={error} />}

      <Segmentos
        etiqueta="Qué miras de Uber Eats"
        opciones={[
          ['platos', 'Platos y precios'],
          ['ajustes', 'Precio y horario'],
        ]}
        valor={parte}
        alElegir={setParte}
        className="lg:hidden"
      />
      <div className="grid items-start gap-e3 lg:grid-cols-[minmax(0,1fr)_318px]">
        <div className={clases('min-w-0', parte !== 'platos' && 'hidden lg:block')}>
          <LaLista
            carta={carta}
            pequenas={pequenas}
            puede={puede}
            hacer={hacer}
            alCambiarElPrecio={refrescarLaCarta}
            alElegir={alElegir}
          />
        </div>
        <div className={clases('grid gap-[9px]', parte !== 'ajustes' && 'hidden lg:grid')}>
          <CajaDeLado
            titulo="Precio en Uber"
            icono={<IconoDinero size={16} />}
            fondo="linear-gradient(145deg,#3cc07f,#06934e)"
          >
            <p>
              Con IVA: el de sala más lo que digas. <b>Un plato con su precio</b> se escribe en la
              lista: queda fijo, en naranja.
            </p>
            <LaRegla carta={carta} puede={puede} hacer={hacer} />
            <p className="mt-e3 border-t border-borde pt-e3">
              Uber se lleva un{' '}
              <b className="text-texto">
                {carta.comision === null ? '—' : `${String(carta.comision).replace('.', ',')} %`}
              </b>{' '}
              {carta.envase !== undefined && carta.envase !== null && carta.envase > 0 && (
                <>
                  {' '}
                  y el envase, <b className="text-texto">{comoEuros(carta.envase)}</b>
                </>
              )}{' '}
              · se cambia en Estook TPV
            </p>
          </CajaDeLado>
          <CajaDeLado
            titulo="Lo agotado, solo"
            icono={<IconoAgotado size={16} />}
            fondo="linear-gradient(145deg,#ff7d6a,#c43a22)"
          >
            <p>Lo que agotas en Estook o en la caja se agota en Uber al momento, sin subir nada.</p>
          </CajaDeLado>
          <CajaDeLado
            titulo="Horario en Uber"
            icono={<IconoReloj size={16} />}
            fondo="linear-gradient(145deg,#6fb7e8,#2f6fb0)"
          >
            <p>El de Google o el tuyo, en Estook TPV › Integraciones. Sube con la carta.</p>
            {carta.horario !== null && (
              <p className="mt-e2 font-semibold text-texto">
                {carta.horario.enCorto.map((linea) => (
                  <span key={linea} className="block tabular-nums">
                    {linea}
                  </span>
                ))}
              </p>
            )}
          </CajaDeLado>
          <p className="flex items-center gap-e2 border-t border-borde pt-e2 text-[12.5px] text-texto-tenue">
            <IconoAvisos size={16} aria-hidden className="shrink-0" />
            <span>
              Estook sustituye la carta de Uber al subir:{' '}
              <b className="text-texto">no la cambies en la web de Uber.</b>
            </span>
          </p>
        </div>
      </div>

      {traer && (
        <HojaDeTraer
          alCerrar={() => {
            setTraer(false);
          }}
          alAcabar={async () => {
            setTraer(false);
            await Promise.all([releer(), refrescarLaCarta()]);
          }}
        />
      )}
      {subir && (
        <HojaDeSubir
          carta={carta}
          pequenas={pequenas}
          ahora={ahora}
          alCerrar={() => {
            setSubir(false);
          }}
          alAcabar={async () => {
            setSubir(false);
            await releer();
          }}
        />
      )}
    </div>
  );
}

function CajaDeLado({
  titulo,
  icono,
  fondo,
  children,
}: {
  readonly titulo: string;
  readonly icono: ReactNode;
  readonly fondo: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-grande border border-borde bg-superficie px-[15px] py-e3 text-[13px] leading-[1.45] text-texto-suave"
    >
      <h3 className="mb-e2 flex items-center gap-[9px] text-[14.5px] font-bold text-texto">
        <i
          aria-hidden
          className="grid size-[30px] shrink-0 place-items-center rounded-[10px] text-white"
          style={{ background: fondo }}
        >
          {icono}
        </i>
        {titulo}
      </h3>
      {children}
    </section>
  );
}

const PORCENTAJES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 50] as const;

function LaRegla({
  carta,
  puede,
  hacer,
}: {
  readonly carta: LaCartaEnUber;
  readonly puede: boolean;
  readonly hacer: (nombre: string, entrada: Record<string, unknown>) => Promise<boolean>;
}) {
  const { porcentaje, redondeo } = carta.regla;
  const porcentajes = PORCENTAJES.some((p) => p === porcentaje)
    ? PORCENTAJES
    : [...PORCENTAJES, porcentaje].sort((a, b) => a - b);
  const caja =
    'h-10 min-w-0 flex-1 rounded-[12px] border border-borde bg-fondo px-e3 text-[14px] font-bold text-texto disabled:opacity-60';
  return (
    <div className="mt-e3 flex items-center gap-e2">
      <select
        aria-label="Lo que sube el precio en Uber"
        value={porcentaje}
        disabled={!puede}
        onChange={(evento) => {
          void hacer('guardar_la_regla_de_uber', {
            porcentaje: Number(evento.target.value),
            redondeo,
          });
        }}
        className={caja}
      >
        {porcentajes.map((p) => (
          <option key={p} value={p}>
            + {String(p).replace('.', ',')} %
          </option>
        ))}
      </select>
      <select
        aria-label="A cuánto se redondea"
        value={redondeo}
        disabled={!puede}
        onChange={(evento) => {
          void hacer('guardar_la_regla_de_uber', {
            porcentaje,
            redondeo: Number(evento.target.value),
          });
        }}
        className={caja}
      >
        {REDONDEOS_EN_LA_PLATAFORMA.map((r) => (
          <option key={r} value={r}>
            a {comoEuros(r)}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── La lista ────────────────────────────────────────────────────────────────

const COLUMNAS = '@min-[36rem]:grid-cols-[minmax(0,1fr)_64px_116px_44px_84px]';

function LaLista({
  carta,
  pequenas,
  puede,
  hacer,
  alCambiarElPrecio,
  alElegir,
}: {
  readonly carta: LaCartaEnUber;
  readonly pequenas: ReadonlySet<string>;
  readonly puede: boolean;
  readonly hacer: (nombre: string, entrada: Record<string, unknown>) => Promise<boolean>;
  readonly alCambiarElPrecio: () => Promise<void>;
  readonly alElegir: () => void;
}) {
  const fuera = carta.secciones.flatMap((s) => s.platos).filter((p) => !p.va).length;
  const secciones = carta.secciones
    .map((s) => ({ ...s, platos: s.platos.filter((p) => p.va) }))
    .filter((s) => s.platos.length > 0);
  if (carta.secciones.every((s) => s.platos.length === 0)) {
    return (
      <p className="rounded-grande border border-borde bg-superficie p-e4 text-texto-suave">
        Tu carta no tiene platos todavía: los que crees en Comida y Bebidas salen aquí.
      </p>
    );
  }
  return (
    <section
      aria-label="Tu carta en Uber Eats"
      className="@container rounded-grande border border-borde bg-superficie px-e4 pb-[10px] pt-[6px]"
    >
      <div
        aria-hidden
        className={`hidden gap-[10px] pb-[6px] pt-e2 text-[11.5px] font-bold text-texto-tenue @min-[36rem]:grid ${COLUMNAS}`}
      >
        <span>Plato</span>
        <span className="text-right">En sala</span>
        <span className="text-right">En Uber</span>
        <span className="text-right">IVA</span>
        <span className="text-center">Ahora</span>
      </div>
      {secciones.map((seccion, i) => (
        <div key={seccion.id} role="group" aria-label={seccion.nombre}>
          <div
            className={`flex items-center gap-e2 pb-1 pt-[10px] text-[13.5px] font-extrabold ${i === 0 ? 'border-t-0 @min-[36rem]:border-t' : 'border-t'} border-borde`}
          >
            {seccion.nombre}
            <small className="text-[12px] font-semibold text-texto-tenue">
              {seccion.platos.length}
            </small>
          </div>
          {seccion.platos.map((plato) => (
            <FilaDelPlato
              key={plato.id}
              plato={plato}
              fotoPequena={pequenas.has(plato.id)}
              puede={puede}
              hacer={hacer}
              alCambiarElPrecio={alCambiarElPrecio}
            />
          ))}
        </div>
      ))}
      {secciones.length === 0 && (
        <p className="py-e3 text-texto-suave">
          Todavía no vendes ningún plato en Uber Eats. Márcalos en «Elegir platos».
        </p>
      )}
      {carta.empezada && (
        <button
          type="button"
          onClick={alElegir}
          className="flex min-h-[54px] w-full flex-wrap items-center gap-x-[10px] border-t border-borde py-e2 text-left text-[14px] font-semibold"
        >
          <IconoAnadir size={18} aria-hidden />
          Elegir platos
          {fuera > 0 && (
            <small className="ml-auto text-[13px] font-medium text-texto-tenue">
              {fuera} de tu carta {fuera === 1 ? 'no se vende' : 'no se venden'} aquí
            </small>
          )}
        </button>
      )}
    </section>
  );
}

function FilaDelPlato({
  plato,
  fotoPequena,
  puede,
  hacer,
  alCambiarElPrecio,
}: {
  readonly plato: PlatoEnUber;
  readonly fotoPequena: boolean;
  readonly puede: boolean;
  readonly hacer: (nombre: string, entrada: Record<string, unknown>) => Promise<boolean>;
  readonly alCambiarElPrecio: () => Promise<void>;
}) {
  const fuera = plato.como === 'fuera';
  const dice = loQueDiceElPlato(plato, fotoPequena);
  const estado = LO_QUE_SE_VE_DEL_ESTADO[plato.como];
  const color = elColorDelTipo(plato.categoria as CategoriaFiscal);
  const tonoDelDicho =
    dice.tono === 'mal' ? 'font-bold text-mal' : dice.tono === 'atencion' ? 'text-atencion' : '';
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[10px] border-t border-borde py-e2 text-[14px] tabular-nums @min-[36rem]:border-t-0 @min-[36rem]:py-[6px] ${COLUMNAS}`}
    >
      <span className="min-w-0">
        <b className={`block truncate font-semibold ${fuera ? 'opacity-45' : ''}`}>
          {plato.nombre}
        </b>
        <small className={`block text-[12px] leading-snug text-texto-tenue ${tonoDelDicho}`}>
          <span className="hidden @min-[36rem]:inline">{dice.texto}</span>
          <span className="@min-[36rem]:hidden">
            {plato.como === 'agotado' || dice.tono === 'atencion' || fuera ? (
              dice.texto
            ) : (
              <>
                En sala {comoEuros(plato.precioSala)}
                {plato.teQueda !== null && (
                  <span className="font-semibold text-bien">
                    {' '}
                    · te quedan {comoEuros(plato.teQueda)}
                  </span>
                )}
              </>
            )}
          </span>
        </small>
      </span>
      <span
        className={`hidden text-right text-texto-tenue @min-[36rem]:block ${fuera ? 'opacity-45' : ''}`}
      >
        {comoEuros(plato.precioSala)}
      </span>
      <PrecioEnUber
        plato={plato}
        puede={puede}
        estado={estado.texto}
        alCambiar={async (precio) => {
          const hecho = await hacer('cambiar_plato', {
            plato_id: plato.id,
            version: plato.version,
            precios: { uber_eats: precio },
          });
          if (hecho) await alCambiarElPrecio();
        }}
      />
      <span className="hidden text-right @min-[36rem]:block">
        {!fuera && plato.iva !== null && (
          <i
            className="rounded-[7px] px-[6px] py-[2px] text-[11.5px] font-extrabold not-italic"
            style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
          >
            {plato.iva} %
          </i>
        )}
      </span>
      <span className="hidden justify-center @min-[36rem]:flex">
        <i
          className={`inline-flex h-6 items-center whitespace-nowrap rounded-full px-[9px] text-[11.5px] font-extrabold not-italic ${estado.tono}`}
        >
          {estado.texto}
        </i>
      </span>
    </div>
  );
}

/**
 * **El precio en Uber**, que se escribe en la lista (0190: «un plato con su precio se escribe en la
 * lista: queda fijo, en naranja»). Vacío, vuelve a la regla.
 */
function PrecioEnUber({
  plato,
  puede,
  estado,
  alCambiar,
}: {
  readonly plato: PlatoEnUber;
  readonly puede: boolean;
  readonly estado: string;
  readonly alCambiar: (precio: number | null) => Promise<void>;
}) {
  const [escribiendo, setEscribiendo] = useState<string | null>(null);
  const fuera = plato.como === 'fuera';
  if (escribiendo !== null) {
    return (
      <input
        // Se abre para escribir: el foco va a él.
        autoFocus
        aria-label={`Precio de ${plato.nombre} en Uber Eats`}
        inputMode="decimal"
        placeholder={comoEuros(plato.precio)}
        value={escribiendo}
        onChange={(evento) => {
          setEscribiendo(evento.target.value);
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') evento.currentTarget.blur();
          if (evento.key === 'Escape') setEscribiendo(null);
        }}
        onBlur={() => {
          const texto = escribiendo;
          setEscribiendo(null);
          const precio = texto.trim() === '' ? null : aCentimos(texto);
          if (texto.trim() !== '' && precio === null) return;
          if (precio === plato.precioAMano) return;
          void alCambiar(precio);
        }}
        className="h-9 w-[104px] justify-self-end rounded-[10px] border border-naranja bg-fondo px-e2 text-right font-extrabold"
      />
    );
  }
  return (
    <button
      type="button"
      disabled={!puede || fuera}
      aria-label={`Precio de ${plato.nombre} en Uber Eats: ${comoEuros(plato.precio)}${plato.aMano ? ', fijo' : ''}. Cambiarlo`}
      onClick={() => {
        setEscribiendo(
          plato.precioAMano === null ? '' : comoEuros(plato.precioAMano).replace(/\s?€/, ''),
        );
      }}
      className={`flex flex-col items-end text-right font-extrabold disabled:cursor-default ${plato.aMano ? 'text-naranja' : ''} ${fuera ? 'opacity-45' : ''}`}
    >
      {fuera ? '—' : comoEuros(plato.precio)}
      <small className="text-[12px] font-semibold">
        <span className="text-bien">
          {!fuera && plato.teQueda !== null && (
            <span className="hidden whitespace-nowrap @min-[36rem]:inline">
              te quedan {comoEuros(plato.teQueda)}
            </span>
          )}
        </span>
        <span className="font-medium text-texto-tenue @min-[36rem]:hidden">{estado}</span>
      </small>
    </button>
  );
}

// ─── Traer la carta de Uber (la primera vez) ─────────────────────────────────

const CREAR = 'crear';

function HojaDeTraer({
  alCerrar,
  alAcabar,
}: {
  readonly alCerrar: () => void;
  readonly alAcabar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const lectura = usarLectura<LaCartaQueHayEnUber>('la_carta_que_hay_en_uber', {});
  const [elegidos, setElegidos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const datos = lectura.data;

  useEffect(() => {
    if (datos === undefined) return;
    setElegidos(Object.fromEntries(datos.platos.map((p) => [p.id, p.platoId ?? CREAR])));
  }, [datos]);

  async function empezar(de: 'plataforma' | 'cero') {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar('empezar_la_carta_en_uber', {
      de,
      platos:
        de === 'cero' || datos === undefined
          ? []
          : datos.platos.map((p) => {
              const elegido = elegidos[p.id] ?? CREAR;
              return {
                nombre: p.nombre,
                seccion: p.seccion,
                precio: p.precio,
                plato_id: elegido === CREAR ? null : elegido,
              };
            }),
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alAcabar();
  }

  const platos = datos?.platos ?? [];
  const cuantos = (como: 'igual' | 'dudoso' | 'nuevo') =>
    platos.filter((p) => p.como === como).length;
  const pie = (
    <Botones>
      <Boton tono="texto" disabled={ocupado} onClick={() => void empezar('cero')}>
        Empezar de cero
      </Boton>
      {platos.length > 0 && (
        <Boton
          tono="principal"
          icono={<IconoDescargar size={18} />}
          disabled={ocupado}
          onClick={() => void empezar('plataforma')}
        >
          Traer {platos.length} platos
        </Boton>
      )}
    </Botones>
  );
  return (
    <Hoja abierta alCerrar={alCerrar} titulo="Trae tu carta de Uber Eats" amplia pie={pie}>
      <div className="flex flex-col gap-e3 pt-e2">
        {error !== null && <ErrorEnCristiano error={error} />}
        {lectura.isError && (
          <ErrorEnCristiano error={{ codigo: lectura.error.message } as ErrorDeLaApi} />
        )}
        {datos === undefined ? (
          !lectura.isError && <Cargando que="tu carta de Uber Eats" lineas={4} />
        ) : platos.length === 0 ? (
          <p className="text-texto-suave">
            Tu tienda de Uber todavía no tiene platos. Empieza de cero: tu carta de Estook sube
            entera.
          </p>
        ) : (
          <>
            <p className="flex items-center gap-e3 text-secundario text-texto-suave">
              <LogoDePlataforma id="uber_eats" tam={44} />
              Ya tienes {platos.length} platos en Uber. Estook los junta con los tuyos.
            </p>
            <div className="flex flex-wrap gap-e2">
              {cuantos('igual') > 0 && (
                <Pastilla tono="bg-bien-suave text-bien">
                  {cuantos('igual')} {cuantos('igual') === 1 ? 'juntado solo' : 'juntados solos'}
                </Pastilla>
              )}
              {cuantos('dudoso') > 0 && (
                <Pastilla tono="bg-atencion-suave text-atencion">
                  {cuantos('dudoso')} para mirar
                </Pastilla>
              )}
              {cuantos('nuevo') > 0 && (
                <Pastilla tono="bg-naranja-suave text-naranja">
                  {cuantos('nuevo')} {cuantos('nuevo') === 1 ? 'nuevo' : 'nuevos'} en Estook
                </Pastilla>
              )}
            </div>
            <div className="@container">
              <div
                aria-hidden
                className="hidden grid-cols-[1fr_26px_1fr_66px] gap-[10px] pb-1 text-[11.5px] font-bold text-texto-tenue @min-[36rem]:grid"
              >
                <span>En Uber Eats</span>
                <span />
                <span>En tu carta de Estook</span>
                <span className="text-right">Precio Uber</span>
              </div>
              {platos.map((p) => {
                const elegido = elegidos[p.id] ?? CREAR;
                return (
                  <div
                    key={p.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[10px] border-t border-borde py-e2 text-[14px] @min-[36rem]:grid-cols-[minmax(0,1fr)_26px_minmax(0,1fr)_66px]"
                  >
                    <span className="min-w-0">
                      <b className="block truncate font-semibold">{p.nombre}</b>
                      {p.seccion !== null && (
                        <small className="text-[12px] text-texto-tenue">{p.seccion}</small>
                      )}
                    </span>
                    <span aria-hidden className="hidden text-texto-tenue @min-[36rem]:block">
                      →
                    </span>
                    <span className="order-last col-span-full flex items-center gap-e2 @min-[36rem]:order-none @min-[36rem]:col-span-1">
                      <select
                        aria-label={`${p.nombre}, en tu carta de Estook`}
                        value={elegido}
                        onChange={(evento) => {
                          setElegidos({ ...elegidos, [p.id]: evento.target.value });
                        }}
                        className={`h-10 min-w-0 flex-1 rounded-[12px] border bg-fondo px-e2 text-[14px] font-semibold ${
                          elegido === CREAR
                            ? 'border-dashed border-borde-fuerte text-naranja'
                            : p.como === 'dudoso' && elegido === p.platoId
                              ? 'border-atencion'
                              : 'border-borde'
                        }`}
                      >
                        <option value={CREAR}>+ Crear en Estook</option>
                        {datos.deEstook.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nombre}
                          </option>
                        ))}
                      </select>
                      {p.como === 'igual' && elegido === p.platoId && (
                        <Pastilla tono="bg-bien-suave text-bien">Igual</Pastilla>
                      )}
                    </span>
                    <span className="text-right font-extrabold tabular-nums">
                      {comoEuros(p.precio)}
                    </span>
                  </div>
                );
              })}
            </div>
            <AvisoSuave
              icono={<IconoDinero size={17} />}
              fondo="linear-gradient(145deg,#3cc07f,#06934e)"
            >
              <b className="text-texto">Los precios de Uber se quedan</b> como precio de cada plato
              en Uber. Los de sala no cambian.
            </AvisoSuave>
          </>
        )}
      </div>
    </Hoja>
  );
}

function Pastilla({ tono, children }: { readonly tono: string; readonly children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-[9px] text-[11.5px] font-extrabold ${tono}`}
    >
      {children}
    </span>
  );
}

function AvisoSuave({
  icono,
  fondo,
  children,
}: {
  readonly icono: ReactNode;
  readonly fondo: string;
  readonly children: ReactNode;
}) {
  return (
    <p className="flex items-center gap-e3 rounded-[16px] border border-borde bg-fondo px-e3 py-e3 text-[13.5px] text-texto-suave">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-[11px] text-white"
        style={{ background: fondo }}
      >
        {icono}
      </span>
      <span>{children}</span>
    </p>
  );
}

// ─── Subir a Uber Eats ───────────────────────────────────────────────────────

const COMO_SE_VE_EL_CAMBIO: Readonly<
  Record<CambioEnLaPlataforma['tipo'], { readonly icono: ReactNode; readonly fondo: string }>
> = {
  nuevo: { icono: <IconoAnadir size={17} />, fondo: 'linear-gradient(145deg,#ffa24a,#c25e00)' },
  precio: { icono: <IconoDinero size={17} />, fondo: 'linear-gradient(145deg,#3cc07f,#06934e)' },
  sale: { icono: <IconoQuitar size={17} />, fondo: 'linear-gradient(145deg,#ff7d6a,#c43a22)' },
  otro: { icono: <IconoEditar size={17} />, fondo: 'linear-gradient(145deg,#b498ff,#6a3fc9)' },
  horario: { icono: <IconoReloj size={17} />, fondo: 'linear-gradient(145deg,#6fb7e8,#2f6fb0)' },
};

function HojaDeSubir({
  carta,
  pequenas,
  ahora,
  alCerrar,
  alAcabar,
}: {
  readonly carta: LaCartaEnUber;
  readonly pequenas: ReadonlySet<string>;
  readonly ahora: Date;
  readonly alCerrar: () => void;
  readonly alAcabar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const platos = carta.secciones.flatMap((s) => s.platos.map((p) => ({ ...p, seccion: s.nombre })));
  // Sin foto, o con una que Uber no enseña por pequeña: para Uber es lo mismo.
  const sinFoto = platos.filter(
    (p) => p.va && p.como !== 'fuera' && (!p.conFoto || pequenas.has(p.id)),
  );
  const nombreDe = new Map(platos.map((p) => [p.id, p]));

  async function subir() {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar('subir_la_carta_a_uber', {});
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alAcabar();
  }

  const pie = (
    <Botones>
      <Boton tono="texto" disabled={ocupado} onClick={alCerrar}>
        Ahora no
      </Boton>
      <Boton
        tono="principal"
        icono={<IconoSubir size={18} />}
        disabled={ocupado}
        onClick={() => void subir()}
      >
        {ocupado ? 'Subiendo…' : 'Subir ahora'}
      </Boton>
    </Botones>
  );
  return (
    <Hoja abierta alCerrar={alCerrar} titulo="Subir a Uber Eats" pie={pie}>
      <div className="flex flex-col gap-e3 pt-e2">
        <p className="flex items-center gap-e3 text-secundario text-texto-suave">
          <LogoDePlataforma id="uber_eats" tam={44} />
          {carta.subida === null
            ? `${losCambiosEnUnaFrase(carta.cambios.length).replace(' sin subir', '')} · la primera subida`
            : `${losCambiosEnUnaFrase(carta.cambios.length).replace(' sin subir', '')} desde ${elMomento(carta.subida.en, ahora)}`}
        </p>
        {error !== null && <ErrorEnCristiano error={error} />}
        <ul aria-label="Lo que cambia" className="grid gap-e2">
          {carta.cambios.map((cambio) => {
            const como = COMO_SE_VE_EL_CAMBIO[cambio.tipo];
            const plato = cambio.tipo === 'horario' ? undefined : nombreDe.get(cambio.platoId);
            return (
              <li
                key={cambio.tipo === 'horario' ? 'horario' : cambio.platoId}
                className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-e3 rounded-[15px] border border-borde px-e3 py-[10px] text-[14px]"
              >
                <span
                  aria-hidden
                  className="grid size-9 place-items-center rounded-[11px] text-white"
                  style={{ background: como.fondo }}
                >
                  {como.icono}
                </span>
                <span className="min-w-0">
                  <b className="block truncate">
                    {cambio.tipo === 'horario' ? 'El horario' : cambio.nombre}
                  </b>
                  <small className="text-[12.5px] text-texto-tenue">
                    {cambio.tipo === 'nuevo'
                      ? [
                          'Nuevo en Uber',
                          plato?.seccion,
                          plato?.alcohol === true ? 'con alcohol' : undefined,
                          // El IVA llega como fracción (0,1): se enseña en tanto por ciento.
                          `${(cambio.iva * 100).toLocaleString('es-ES', { maximumFractionDigits: 2 })} %`,
                        ]
                          .filter((x) => x !== undefined)
                          .join(' · ')
                      : cambio.tipo === 'precio'
                        ? 'Precio en Uber'
                        : cambio.tipo === 'sale'
                          ? 'Sale de Uber'
                          : cambio.tipo === 'otro'
                            ? 'Su nombre, su foto, sus opciones o su IVA'
                            : (carta.horario?.enCorto.join(' · ') ?? 'En Uber')}
                  </small>
                </span>
                <span className="font-extrabold tabular-nums">
                  {cambio.tipo === 'precio' && (
                    <>
                      <span className="mr-[6px] font-medium text-texto-tenue line-through">
                        {comoEuros(cambio.antes)}
                      </span>
                      {comoEuros(cambio.ahora)}
                    </>
                  )}
                  {cambio.tipo === 'nuevo' && comoEuros(cambio.precio)}
                </span>
              </li>
            );
          })}
        </ul>
        {sinFoto.length > 0 && (
          <AvisoSuave icono={<IconoCamara size={17} />} fondo="var(--color-atencion)">
            <b className="text-texto">
              {sinFoto.length === 1
                ? `${sinFoto[0]?.nombre ?? ''} sube sin foto o con la foto pequeña.`
                : `${String(sinFoto.length)} platos suben sin foto o con la foto pequeña.`}
            </b>{' '}
            Uber {sinFoto.length === 1 ? 'lo' : 'los'} enseña sin ella; con una de 320 px o más se
            vende más.
          </AvisoSuave>
        )}
        <AvisoSuave
          icono={<IconoReloj size={17} />}
          fondo="linear-gradient(145deg,#6fb7e8,#2f6fb0)"
        >
          Tarda unos segundos.{' '}
          <b className="text-texto">Los pedidos que están en marcha no se tocan.</b>
        </AvisoSuave>
      </div>
    </Hoja>
  );
}
