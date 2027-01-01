import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  COLOR_DE_LA_TIENDA_DE_SERIE,
  FORMAS_EN_LA_PUERTA,
  NOMBRE_DE_COMO_SE_COBRA_EL_ENVASE,
  NOMBRE_DE_LA_FORMA_DE_PAGO,
  COMO_SE_COBRA_EL_ENVASE,
  REDONDEOS_EN_LA_PLATAFORMA,
  elEnlaceDeLaTienda,
  elHorarioEnCorto,
  losCodigosPostalesDe,
  type LoDeQuienVende,
} from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import {
  IconoAlmacen,
  IconoAnadir,
  IconoCaja,
  IconoCobrar,
  IconoCopiar,
  IconoDinero,
  IconoFlechaDerecha,
  IconoHecho,
  IconoLeido,
  IconoLibre,
  IconoReparto,
} from '@estook/iconos';
import {
  Aviso,
  Boton,
  ErrorEnCristiano,
  LogoDePlataforma,
  aCentimos,
  clases,
  comoEuros,
  SenalDeOnline,
} from '@estook/ui';
import { ElHorarioDeLaTienda } from './ElHorarioDeLaTienda.tsx';
import { usarLosCambiosDeLaTienda, type Hacer } from '../ganchos/usarLosCambiosDeLaTienda.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  comoSeDiceLaTienda,
  enEurosParaEscribir,
  loQueFaltaPorDecir,
  losPlatosDe,
  type MiTiendaOnline,
  type PlatoOnline,
} from './laTiendaOnline.ts';
import {
  CajaDeAjustes,
  Euros,
  Franja,
  Interr,
  LogoDelLocal,
  Segmentos,
} from './piezasDeCartaOnline.tsx';

/**
 * **Carta online › Pedidos online** (0262 y 0265), igual que su maqueta aprobada
 * (`docs/maquetas/pedidos-online.html`): la tienda del local en `estook.com/pedir/<local>`.
 *
 *   · **La primera vez**, con qué platos se empieza: nada se pone a la venta sin decirlo el local.
 *   · **La lista**, solo con lo que se vende online, y su precio, que se cambia tocándolo.
 *   · **Al lado**, el logo y el color, la regla del precio, cómo se entrega, el envase y cómo se paga.
 *
 * Cada cosa se guarda al tocarla. La tienda **abre y cierra sola con la caja**.
 */
export function PedidosOnline({
  tienda,
  alElegir,
  alIntegrar,
}: {
  readonly tienda: MiTiendaOnline;
  readonly alElegir: () => void;
  readonly alIntegrar: () => void;
}) {
  const { hacer, error } = usarLosCambiosDeLaTienda();
  const [parte, setParte] = useState<'platos' | 'ajustes'>('platos');
  if (tienda.ajustes.empezadaEn === null) {
    return <LaPrimeraVez tienda={tienda} hacer={hacer} error={error} alElegir={alElegir} />;
  }
  const como = comoSeDiceLaTienda(tienda.ahora);
  return (
    <div className="flex flex-col gap-e3">
      <Franja
        etiqueta="Tu tienda online"
        color="online"
        icono={<SenalDeOnline tam={46} />}
        titulo="Tu tienda online"
        botones={
          <>
            <Boton icono={<IconoLeido size={18} />} onClick={alElegir}>
              Elegir platos
            </Boton>
            <Boton tono="principal" onClick={alIntegrar}>
              <span className="hidden sm:inline-flex">
                <IconoCaja size={18} aria-hidden />
              </span>
              Integrar en tu web
            </Boton>
          </>
        }
      >
        <span
          className={clases(
            'font-bold',
            como.tono === 'bien'
              ? 'text-bien'
              : como.tono === 'atencion'
                ? 'text-atencion'
                : 'text-texto',
          )}
        >
          {como.estado}
        </span>{' '}
        · {como.mas} {tienda.direccion !== null && <CopiarElEnlace local={tienda.direccion} />}
      </Franja>
      <LoQueFaltaParaAbrir falta={tienda.faltaDeQuienVende ?? []} />
      {error !== null && <ErrorEnCristiano error={error} />}
      <Segmentos
        etiqueta="Qué miras de tu tienda"
        opciones={[
          ['platos', 'Platos y precios'],
          ['ajustes', 'Entrega, envase y pago'],
        ]}
        valor={parte}
        alElegir={setParte}
        className="lg:hidden"
      />
      <div className="grid items-start gap-e3 lg:grid-cols-[minmax(0,1fr)_318px]">
        <div className={clases('min-w-0', parte !== 'platos' && 'hidden lg:block')}>
          <LaLista tienda={tienda} hacer={hacer} alElegir={alElegir} />
        </div>
        <div className={clases('grid gap-e3', parte !== 'ajustes' && 'hidden lg:grid')}>
          <LosAjustes tienda={tienda} hacer={hacer} alIntegrar={alIntegrar} />
        </div>
      </div>
    </div>
  );
}

/**
 * **Sin quien vende, la tienda no abre** (0275; Ley 34/2002, art. 10): qué falta y dónde se pone. Quien no puede
 * cambiar los Ajustes lo lee y sabe a quién decírselo.
 */
function LoQueFaltaParaAbrir({ falta }: { readonly falta: readonly LoDeQuienVende[] }) {
  const navegar = useNavigate();
  const { permisos } = usarSesion();
  if (falta.length === 0) return null;
  const { frase, boton, ruta } = loQueFaltaPorDecir(falta);
  const puede = puedeEditar(permisos, 'app.ajustes');
  return (
    <Aviso
      tono="atencion"
      titulo="Tu tienda no puede abrir todavía"
      {...(puede
        ? {
            accion: (
              <Boton
                onClick={() => {
                  void navegar(ruta);
                }}
              >
                {boton}
              </Boton>
            ),
          }
        : {})}
    >
      {frase} La ley pide que quien compra sepa quién vende.
      {!puede && ' Lo pone quien lleva el local, en Ajustes.'}
    </Aviso>
  );
}

function CopiarElEnlace({ local }: { readonly local: string }) {
  const enlace = elEnlaceDeLaTienda(local);
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copiar el enlace de tu tienda"
      onClick={() => {
        void navigator.clipboard.writeText(enlace).then(
          () => {
            setCopiado(true);
          },
          () => {
            setCopiado(false);
          },
        );
      }}
      className="hidden max-w-full items-center gap-[6px] align-bottom font-semibold text-texto hover:underline md:inline-flex"
    >
      <span className="truncate">{enlace.replace('https://', '')}</span>
      {copiado ? (
        <IconoHecho size={15} className="shrink-0 text-bien" aria-hidden />
      ) : (
        <IconoCopiar size={15} className="shrink-0 text-texto-tenue" aria-hidden />
      )}
    </button>
  );
}

// ═══ La primera vez ══════════════════════════════════════════════════════════

function LaPrimeraVez({
  tienda,
  hacer,
  error,
  alElegir,
}: {
  readonly tienda: MiTiendaOnline;
  readonly hacer: Hacer;
  readonly error: ErrorDeLaApi | null;
  readonly alElegir: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const cuantos = losPlatosDe(tienda).filter((p) => p.como !== 'al_peso').length;
  const platos = (n: number) => (n === 1 ? '1 plato' : `${String(n)} platos`);
  async function empezar(con: 'todo' | 'uber' | 'uno_a_uno') {
    setOcupado(true);
    const hecho = await hacer('empezar_la_tienda_online', { con });
    setOcupado(false);
    if (hecho && con === 'uno_a_uno') alElegir();
  }
  const opcion = (
    con: 'todo' | 'uber' | 'uno_a_uno',
    icono: ReactNode,
    titulo: string,
    nota: string,
  ) => (
    <button
      type="button"
      disabled={!tienda.puedeEditar || ocupado}
      onClick={() => void empezar(con)}
      className="flex min-h-[64px] w-full items-center gap-e3 rounded-[14px] px-[10px] py-e2 text-left hover:bg-fondo disabled:opacity-55"
    >
      {icono}
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] font-semibold">{titulo}</b>
        <small className="text-[13px] text-texto-suave">{nota}</small>
      </span>
      <IconoFlechaDerecha size={18} aria-hidden className="shrink-0 text-texto-tenue" />
    </button>
  );
  const dibujo = (icono: ReactNode, fondo: string) => (
    <span
      aria-hidden
      className="grid size-[38px] shrink-0 place-items-center rounded-[11px] text-white"
      style={{ background: fondo }}
    >
      {icono}
    </span>
  );
  return (
    <div className="flex flex-col gap-e3">
      <Franja
        etiqueta="Tu tienda online"
        color="online"
        icono={<SenalDeOnline tam={46} />}
        titulo="Tu tienda online"
      >
        Tus clientes piden con tu enlace, tengas web o no, y el pedido entra en tu caja
      </Franja>
      {error !== null && <ErrorEnCristiano error={error} />}
      <section
        aria-label="Con qué platos empiezas"
        className="mx-auto w-full max-w-[640px] rounded-mayor border border-borde bg-superficie p-e4 [box-shadow:var(--sombra-tarjeta)]"
      >
        <h2 className="mb-e2 px-[10px] text-[17px] font-semibold">¿Con qué platos empiezas?</h2>
        {opcion(
          'todo',
          dibujo(<IconoLeido size={20} />, 'linear-gradient(145deg,#ff9a3d,#e06000)'),
          'Con toda la carta',
          `${platos(cuantos)}. Luego quitas los que no quieras`,
        )}
        {tienda.enUber !== null &&
          tienda.enUber > 0 &&
          opcion(
            'uber',
            <LogoDePlataforma id="uber_eats" tam={38} />,
            'Con los mismos que en Uber Eats',
            platos(tienda.enUber),
          )}
        {opcion(
          'uno_a_uno',
          dibujo(<IconoLibre size={20} />, 'linear-gradient(145deg,#8a979b,#5a676b)'),
          'Los elijo uno a uno',
          'Empieza sin ninguno',
        )}
        <p className="mt-e2 px-[10px] text-[12.5px] text-texto-tenue">
          {tienda.puedeEditar
            ? 'Puedes cambiarlo cuando quieras en «Elegir platos».'
            : 'La abre quien puede cambiar la carta de este local.'}
        </p>
      </section>
    </div>
  );
}

// ═══ La lista ════════════════════════════════════════════════════════════════

const LO_QUE_SE_VE: Readonly<
  Record<PlatoOnline['como'], { readonly texto: string; readonly tono: string }>
> = {
  a_la_venta: { texto: 'A la venta', tono: 'bg-bien-suave text-bien' },
  agotado: { texto: 'Agotado', tono: 'bg-mal-suave text-mal' },
  sin_precio: { texto: 'Sin precio', tono: 'bg-atencion-suave text-atencion' },
  sin_alergenos: { texto: 'No se vende', tono: 'bg-atencion-suave text-atencion' },
  fuera: { texto: 'Fuera', tono: 'bg-fondo text-texto-suave' },
  al_peso: { texto: 'Al peso', tono: 'bg-fondo text-texto-suave' },
};
const COLUMNAS =
  'grid-cols-[minmax(0,1fr)_auto] @min-[34rem]:grid-cols-[minmax(0,1fr)_72px_116px_92px]';

function LaLista({
  tienda,
  hacer,
  alElegir,
}: {
  readonly tienda: MiTiendaOnline;
  readonly hacer: Hacer;
  readonly alElegir: () => void;
}) {
  const secciones = tienda.secciones
    .map((s) => ({ ...s, platos: s.platos.filter((p) => p.va && p.como !== 'al_peso') }))
    .filter((s) => s.platos.length > 0);
  const todos = losPlatosDe(tienda);
  const fuera = todos.length - secciones.reduce((n, s) => n + s.platos.length, 0);
  return (
    <section
      aria-label="Lo que vendes online"
      className="@container overflow-hidden rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
    >
      <div
        aria-hidden
        className={clases(
          'hidden min-h-[38px] items-center gap-e3 px-e4 text-[12px] font-semibold text-texto-tenue @min-[34rem]:grid',
          COLUMNAS,
        )}
      >
        <span>Plato</span>
        <span className="text-right">En sala</span>
        <span className="text-right">Online</span>
        <span className="text-center">Ahora</span>
      </div>
      {secciones.map((s) => (
        <div key={s.id} role="group" aria-label={s.nombre}>
          <h3 className="flex min-h-[42px] items-center border-t border-borde bg-fondo px-e4 text-[14px] font-bold">
            {s.nombre}
            <small className="ml-e2 text-[12.5px] font-medium text-texto-tenue">
              {s.platos.length}
            </small>
          </h3>
          {s.platos.map((p) => {
            const estado = LO_QUE_SE_VE[p.como];
            return (
              <div
                key={p.id}
                className={clases(
                  'grid min-h-[56px] items-center gap-e3 border-t border-borde px-e4 text-[14px]',
                  COLUMNAS,
                )}
              >
                <div className="flex min-w-0 items-center gap-e3 py-[6px]">
                  {p.miniatura !== null && (
                    <img
                      src={p.miniatura}
                      alt=""
                      loading="lazy"
                      className="size-10 shrink-0 rounded-[11px] object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <b className="line-clamp-2 font-semibold leading-tight">{p.nombre}</b>
                    {p.faltanAlergenos ? (
                      <Link
                        to={`/carta/carta?plato=${p.id}&ver=alergenos`}
                        className="-my-[6px] inline-flex min-h-[32px] items-center text-[12px] font-semibold text-atencion underline-offset-2 hover:underline"
                      >
                        Faltan sus alérgenos
                      </Link>
                    ) : (
                      <small
                        className={clases(
                          'block text-[12px] @min-[34rem]:hidden',
                          p.como === 'agotado'
                            ? 'font-semibold text-mal'
                            : p.como === 'sin_precio'
                              ? 'font-semibold text-atencion'
                              : 'text-texto-tenue',
                        )}
                      >
                        {p.como === 'a_la_venta'
                          ? `${comoEuros(p.precioSala)} en sala`
                          : estado.texto}
                      </small>
                    )}
                  </div>
                </div>
                <span className="hidden text-right tabular-nums text-texto-suave @min-[34rem]:block">
                  {comoEuros(p.precioSala)}
                </span>
                <ElPrecio
                  plato={p}
                  puede={tienda.puedeEditar}
                  alCambiar={(precio) =>
                    void hacer('poner_precio_online', { plato_id: p.id, precio_centimos: precio })
                  }
                />
                <span className="hidden justify-center @min-[34rem]:flex">
                  <span
                    className={clases(
                      'whitespace-nowrap rounded-redondo px-[9px] py-[3px] text-[12px] font-semibold',
                      estado.tono,
                    )}
                  >
                    {estado.texto}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      ))}
      {secciones.length === 0 && (
        <p className="border-t border-borde px-e4 py-e4 text-texto-suave">
          Todavía no vendes ningún plato online. Márcalos en «Elegir platos».
        </p>
      )}
      <button
        type="button"
        onClick={alElegir}
        className="flex min-h-[54px] w-full flex-wrap items-center gap-x-[10px] border-t border-borde px-e4 py-e2 text-left text-[14px] font-semibold hover:bg-fondo"
      >
        <IconoAnadir size={18} aria-hidden />
        Elegir platos
        {fuera > 0 && (
          <small className="ml-auto text-[13px] font-medium text-texto-tenue">
            {fuera} de tu carta {fuera === 1 ? 'no se vende' : 'no se venden'} aquí
          </small>
        )}
      </button>
    </section>
  );
}

/** El precio online: se toca y se escribe. Vacío, vuelve a la regla. En naranja, el puesto a mano. */
function ElPrecio({
  plato,
  puede,
  alCambiar,
}: {
  readonly plato: PlatoOnline;
  readonly puede: boolean;
  readonly alCambiar: (precio: number | null) => void;
}) {
  const [escribiendo, setEscribiendo] = useState<string | null>(null);
  if (escribiendo !== null) {
    return (
      <input
        // Se abre para escribir: el foco va a él.
        autoFocus
        aria-label={`Precio de ${plato.nombre} online`}
        inputMode="decimal"
        placeholder={enEurosParaEscribir(plato.precio)}
        value={escribiendo}
        onChange={(e) => {
          setEscribiendo(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setEscribiendo(null);
        }}
        onBlur={() => {
          const texto = escribiendo.trim();
          setEscribiendo(null);
          if (texto === '') {
            if (plato.aMano) alCambiar(null);
            return;
          }
          const precio = aCentimos(texto);
          // Tocarlo y salir no lo deja puesto a mano.
          if (precio === null || Number(precio) === plato.precio) return;
          alCambiar(Number(precio));
        }}
        className="h-11 w-[104px] justify-self-end rounded-[11px] border border-naranja bg-fondo px-e2 text-right text-[16px] font-bold tabular-nums"
      />
    );
  }
  return (
    <button
      type="button"
      disabled={!puede}
      aria-label={`${plato.nombre}: ${comoEuros(plato.precio)}${plato.aMano ? ', fijo' : ''}. Cambiar el precio`}
      onClick={() => {
        setEscribiendo(plato.aMano ? enEurosParaEscribir(plato.precio) : '');
      }}
      className={clases(
        'min-h-[44px] justify-self-end whitespace-nowrap text-right text-[15px] font-bold tabular-nums disabled:cursor-default',
        plato.aMano && 'text-naranja',
      )}
    >
      {plato.precio === null ? 'Ponlo' : comoEuros(plato.precio)}
    </button>
  );
}

// ═══ Los ajustes ═════════════════════════════════════════════════════════════

/** Debajo de «Online, con tarjeta»: qué hace, o qué le falta para poder encenderlo. */
const LO_DE_COBRAR_POR_INTERNET = {
  activado: 'Con Estook Pay. Se cobra cuando aceptas el pedido.',
  revisando: 'Se está revisando tu alta para cobrar por internet.',
  falta_algo: 'Falta algo de tu alta. Míralo en Ajustes, en Cobro con tarjeta.',
  sin_facturacion: 'Acaba antes tu facturación, en Ajustes: cada cobro lleva su ticket.',
  sin_alta: 'Activa antes el cobro con tarjeta, en Ajustes.',
  no_pedido: 'Tu cobro con tarjeta es solo para el local. Escríbenos a info@estook.com.',
  rechazado: 'No se ha aprobado cobrar por internet. Escríbenos a info@estook.com.',
} as const;

const PORCENTAJES = [0, 5, 10, 15, 20, 25, 30] as const;

function LosAjustes({
  tienda,
  hacer,
  alIntegrar,
}: {
  readonly tienda: MiTiendaOnline;
  readonly hacer: Hacer;
  readonly alIntegrar: () => void;
}) {
  const { ajustes, envio } = tienda;
  const puede = tienda.puedeEditar;
  const [horario, setHorario] = useState(false);
  const internet = tienda.cobroPorInternet ?? 'sin_plan';
  const pagaAqui = internet === 'sin_plan' || (ajustes.pagaAqui ?? true);
  const pagaOnline = ajustes.pagaOnline ?? true;
  const guardar = (entrada: Record<string, unknown>) =>
    void hacer('guardar_la_tienda_online', entrada);
  const { porcentaje, redondeo } = ajustes.regla;
  const porcentajes = PORCENTAJES.some((p) => p === porcentaje)
    ? PORCENTAJES
    : [...PORCENTAJES, porcentaje].sort((a, b) => a - b);
  const lista =
    'h-[42px] min-w-0 flex-1 rounded-[11px] border border-borde-fuerte bg-fondo px-e2 text-[14px] font-bold disabled:opacity-60';
  const nota = 'text-[12.5px] leading-snug text-texto-tenue';
  const color = ajustes.color ?? tienda.colorDelLocal ?? COLOR_DE_LA_TIENDA_DE_SERIE;
  const enCorto =
    tienda.horario === null
      ? 'Mientras tu caja esté abierta'
      : elHorarioEnCorto(tienda.horario).join(' · ');
  return (
    <>
      <CajaDeAjustes
        titulo="Logo y color"
        fondo={null}
        icono={<LogoDelLocal logo={tienda.logo} nombre={tienda.nombre} color={color} tam={34} />}
        accion={
          <Boton tono="secundario" onClick={alIntegrar}>
            Cambiar
          </Boton>
        }
      />
      <CajaDeAjustes
        titulo="Precio online"
        icono={<IconoDinero size={16} />}
        fondo="linear-gradient(145deg,#2fae6e,#136a40)"
      >
        <div className="flex gap-e2">
          <select
            aria-label="Lo que sube el precio online"
            value={porcentaje}
            disabled={!puede}
            onChange={(e) => {
              guardar({ regla: { porcentaje: Number(e.target.value), redondeo } });
            }}
            className={lista}
          >
            {porcentajes.map((p) => (
              <option key={p} value={p}>
                Sala + {String(p).replace('.', ',')} %
              </option>
            ))}
          </select>
          <select
            aria-label="A cuánto se redondea"
            value={redondeo}
            disabled={!puede}
            onChange={(e) => {
              guardar({ regla: { porcentaje, redondeo: Number(e.target.value) } });
            }}
            className={lista}
          >
            {REDONDEOS_EN_LA_PLATAFORMA.map((r) => (
              <option key={r} value={r}>
                a {comoEuros(r)}
              </option>
            ))}
          </select>
        </div>
        <p className={clases('mt-e2', nota)}>
          Para todos a la vez. El que cambies en la lista queda fijo, en naranja.
        </p>
      </CajaDeAjustes>

      <CajaDeAjustes
        titulo="Entrega"
        icono={<IconoReparto size={16} />}
        fondo="linear-gradient(145deg,#5b9fe0,#1f5fa8)"
      >
        <Interr
          etiqueta="Para recoger"
          nota={`Listo en ${String(tienda.listoEn)} minutos`}
          puesto={ajustes.recoger}
          disabled={!puede}
          alCambiar={(recoger) => {
            guardar({ recoger });
          }}
        />
        <div className="mt-e1 border-t border-borde pt-e1">
          <Interr
            etiqueta="A domicilio"
            puesto={ajustes.aDomicilio}
            disabled={!puede}
            alCambiar={(aDomicilio) => {
              guardar({ a_domicilio: aDomicilio });
            }}
          />
          {ajustes.aDomicilio && (
            <div className="grid gap-e2 pb-e1 pt-e1 [&>span]:justify-between">
              <Euros
                etiqueta="Precio del envío"
                valor={envio.envioCentimos}
                disabled={!puede}
                alCambiar={(envioCentimos) => {
                  guardar({
                    envio: {
                      envio_centimos: envioCentimos,
                      pedido_minimo_centimos: envio.pedidoMinimoCentimos,
                    },
                  });
                }}
              />
              <Euros
                etiqueta="Pedido mínimo"
                valor={envio.pedidoMinimoCentimos}
                disabled={!puede}
                alCambiar={(minimo) => {
                  guardar({
                    envio: {
                      envio_centimos: envio.envioCentimos,
                      pedido_minimo_centimos: minimo,
                    },
                  });
                }}
              />
              <LosCodigosPostales
                codigos={ajustes.codigosPostales}
                disabled={!puede}
                alGuardar={(codigos) => {
                  guardar({ codigos_postales: codigos });
                }}
              />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setHorario(true);
          }}
          className="mt-e1 flex min-h-[46px] w-full items-center gap-e2 border-t border-borde pt-e1 text-left text-[13.5px]"
        >
          <span className="min-w-0 flex-1">
            Horario
            <small className="block text-[11.5px] leading-tight text-texto-tenue">{enCorto}</small>
          </span>
          <IconoFlechaDerecha size={16} aria-hidden className="shrink-0 text-texto-tenue" />
        </button>
      </CajaDeAjustes>

      <CajaDeAjustes
        titulo="Envase"
        icono={<IconoAlmacen size={16} />}
        fondo="linear-gradient(145deg,#a98ae8,#6340b8)"
      >
        <Segmentos
          etiqueta="Cómo cobras el envase"
          opciones={COMO_SE_COBRA_EL_ENVASE.map(
            (c) => [c, NOMBRE_DE_COMO_SE_COBRA_EL_ENVASE[c]] as const,
          )}
          valor={ajustes.envase.como}
          disabled={!puede}
          alElegir={(como) => {
            guardar({ envase: { como, centimos: ajustes.envase.centimos } });
          }}
        />
        {ajustes.envase.como !== 'no' && (
          <div className="mt-e2 grid [&>span]:justify-between">
            <Euros
              etiqueta="Precio del envase"
              valor={ajustes.envase.centimos === 0 ? null : ajustes.envase.centimos}
              disabled={!puede}
              alCambiar={(centimos) => {
                guardar({ envase: { como: ajustes.envase.como, centimos: centimos ?? 0 } });
              }}
            />
            <p className={clases('mt-e1', nota)}>
              {ajustes.envase.centimos === 0
                ? 'Pon su precio para que se cobre.'
                : ajustes.envase.como === 'plato'
                  ? 'Uno por cada plato. Las bebidas, no. También en Para llevar, en tu caja.'
                  : 'Uno por pedido. También en Para llevar, en tu caja.'}
            </p>
          </div>
        )}
      </CajaDeAjustes>

      <CajaDeAjustes
        titulo="Cómo se paga"
        icono={<IconoCobrar size={16} />}
        fondo="linear-gradient(145deg,#f28a4a,#c44a12)"
      >
        {internet === 'sin_plan' ? (
          <p className="text-[13.5px]">Al recogerlo, en tu local, como cualquier otro cliente.</p>
        ) : (
          <>
            <Interr
              etiqueta="Al recogerlo o en la puerta"
              puesto={pagaAqui}
              // Una de las dos, siempre: si no, nadie podría pedir.
              disabled={!puede || (pagaAqui && !(pagaOnline && internet === 'activado'))}
              alCambiar={(paga_aqui) => {
                guardar({ paga_aqui });
              }}
            />
            <Interr
              etiqueta="Online, con tarjeta"
              nota={LO_DE_COBRAR_POR_INTERNET[internet]}
              puesto={pagaOnline && internet === 'activado'}
              disabled={!puede || internet !== 'activado' || (pagaOnline && !pagaAqui)}
              alCambiar={(paga_online) => {
                guardar({ paga_online });
              }}
            />
          </>
        )}
        {ajustes.aDomicilio && pagaAqui && (
          <div className="mt-e2 border-t border-borde pt-e2">
            <p className="mb-e2 text-[13.5px]">En la puerta</p>
            <div
              role="group"
              aria-label="Cómo se paga en la puerta"
              className="flex flex-wrap gap-e2"
            >
              {FORMAS_EN_LA_PUERTA.map((f) => {
                const puesta = ajustes.formasEnLaPuerta.includes(f);
                const unica = puesta && ajustes.formasEnLaPuerta.length === 1;
                return (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={puesta}
                    disabled={!puede || unica}
                    onClick={() => {
                      guardar({
                        formas_en_la_puerta: FORMAS_EN_LA_PUERTA.filter((x) =>
                          x === f ? !puesta : ajustes.formasEnLaPuerta.includes(x),
                        ),
                      });
                    }}
                    className={clases(
                      'inline-flex min-h-[40px] items-center gap-[6px] rounded-redondo border px-[13px] text-[13px] font-semibold',
                      puesta
                        ? 'border-bien bg-bien-suave text-bien'
                        : 'border-borde-fuerte text-texto-suave',
                    )}
                  >
                    {puesta && <IconoHecho size={15} aria-hidden />}
                    {NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </CajaDeAjustes>

      {horario && (
        <ElHorarioDeLaTienda
          tienda={tienda}
          hacer={hacer}
          alCerrar={() => {
            setHorario(false);
          }}
        />
      )}
    </>
  );
}

/** Dónde se reparte: los códigos postales, escritos o pegados de una vez. */
function LosCodigosPostales({
  codigos,
  disabled,
  alGuardar,
}: {
  readonly codigos: readonly string[];
  readonly disabled: boolean;
  readonly alGuardar: (codigos: readonly string[]) => void;
}) {
  const [texto, setTexto] = useState(codigos.join(', '));
  useEffect(() => {
    setTexto(codigos.join(', '));
  }, [codigos]);
  return (
    <label className="block text-[13px] text-texto-suave">
      Códigos postales donde repartes
      <input
        inputMode="text"
        value={texto}
        disabled={disabled}
        placeholder="48001, 48002"
        onChange={(e) => {
          setTexto(e.target.value);
        }}
        onBlur={() => {
          const leidos = losCodigosPostalesDe(texto);
          setTexto(leidos.join(', '));
          if (leidos.join() !== codigos.join()) alGuardar(leidos);
        }}
        className="mt-[5px] block h-[42px] w-full rounded-[11px] border border-borde-fuerte bg-superficie px-e2 text-[14px] font-semibold text-texto tabular-nums disabled:opacity-55"
      />
      {codigos.length === 0 && (
        <small className="mt-[5px] block text-[12.5px] font-semibold text-atencion">
          Sin ninguno no se puede pedir a domicilio.
        </small>
      )}
    </label>
  );
}
