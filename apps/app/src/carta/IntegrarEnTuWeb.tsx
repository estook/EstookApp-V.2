import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  COLORES_DE_LA_TIENDA,
  COLOR_DE_LA_TIENDA_DE_SERIE,
  NOMBRE_DE_LA_PUERTA,
  PUERTAS_DE_LA_TIENDA,
  TEXTOS_DEL_BOTON_DE_PEDIR,
  elCodigoParaSuWeb,
  elEnlaceDeLaTienda,
  elTextoSobreElColor,
  type FormaEnSuWeb,
  type PuertaDeLaTienda,
} from '@estook/dominio';
import {
  IconoCaja,
  IconoCamara,
  IconoDescargar,
  IconoEnviar,
  IconoHecho,
  IconoLocal,
  IconoMovil,
  IconoVincular,
} from '@estook/iconos';
import { Boton, ErrorEnCristiano, Hoja, clases } from '@estook/ui';
import { reducirFoto } from '@estook/ui/foto';
import { bajar, elPngDelQr, laMatriz, type MatrizDelQr } from '@estook/ui/qr';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { losPlatosDe, laPortadaDe, type MiTiendaOnline } from './laTiendaOnline.ts';
import { LaVistaDeTuTienda } from './LaVistaDeTuTienda.tsx';
import { usarLosCambiosDeLaTienda } from './usarLosCambiosDeLaTienda.ts';
import { CabeceraDeDentro, LogoDelLocal, Segmentos } from './piezasDeCartaOnline.tsx';

/**
 * **Carta online › Integrar en tu web** (0262, apartado 7; 0265), igual que su maqueta aprobada: tu marca,
 * dónde la pones y copiarlo, con la vista de cómo queda al lado. **Es la misma tienda en los cuatro sitios**;
 * cada uno lleva su enlace, y así se sabe por dónde entra cada pedido sin mirar quién lo hace.
 */
const NOMBRE_DEL_COLOR: Readonly<Record<string, string>> = {
  '#c0271a': 'Rojo',
  '#ff7a00': 'Naranja',
  '#1f7a4d': 'Verde',
  '#1d4ed8': 'Azul',
  '#7a3fb0': 'Morado',
  '#1b1512': 'Negro',
};

const LAS_PUERTAS: Readonly<
  Record<
    PuertaDeLaTienda,
    { readonly nota: string; readonly icono: ReactNode; readonly fondo: string }
  >
> = {
  web: {
    nota: 'Un botón, o la tienda dentro de una página',
    icono: <IconoCaja size={19} />,
    fondo: 'linear-gradient(145deg,#2fae6e,#136a40)',
  },
  enlace: {
    nota: '¿Sin web? Ponlo en Instagram o WhatsApp',
    icono: <IconoVincular size={19} />,
    fondo: 'linear-gradient(145deg,#ff9a3d,#e06000)',
  },
  google: {
    nota: 'El botón de pedir, en tu ficha',
    icono: <IconoLocal size={19} />,
    fondo: 'linear-gradient(145deg,#5b9fe0,#1f5fa8)',
  },
  qr: {
    nota: 'La puerta, la bolsa, la carta de tus mesas',
    icono: <IconoMovil size={19} />,
    fondo: 'linear-gradient(145deg,#a98ae8,#6340b8)',
  },
};

const COMO_SE_LLAMA_EL_PASO = {
  web: 'Copia el código',
  enlace: 'Cópialo',
  google: 'Pégalo en tu ficha',
  qr: 'Descárgalo',
} as const;

export function IntegrarEnTuWeb({
  tienda,
  direccion,
  alVolver,
}: {
  readonly tienda: MiTiendaOnline;
  readonly direccion: string;
  readonly alVolver: () => void;
}) {
  const { permisos } = usarSesion();
  const { hacer, error } = usarLosCambiosDeLaTienda();
  const [puerta, setPuerta] = useState<PuertaDeLaTienda>('web');
  const [forma, setForma] = useState<FormaEnSuWeb>('boton');
  const [donde, setDonde] = useState<'ordenador' | 'movil'>('ordenador');
  const [matriz, setMatriz] = useState<MatrizDelQr | null>(null);
  const { ajustes } = tienda;
  const puede = tienda.puedeEditar;
  // Lo que se acaba de tocar se ve ya, sin esperar a que se guarde.
  const [color, elegirElColor] = usarLoQueSeGuarda(
    ajustes.color ?? tienda.colorDelLocal ?? COLOR_DE_LA_TIENDA_DE_SERIE,
    (nuevo) => hacer('guardar_la_tienda_online', { color: nuevo }),
  );
  const [texto, elegirElTexto] = usarLoQueSeGuarda(ajustes.boton, (nuevo) =>
    hacer('guardar_la_tienda_online', { boton: nuevo }),
  );

  const elDelQr = elEnlaceDeLaTienda(direccion, 'qr');
  useEffect(() => {
    let vigente = true;
    void laMatriz(elDelQr).then((leida) => {
      if (vigente) setMatriz(leida);
    });
    return () => {
      vigente = false;
    };
  }, [elDelQr]);

  const colores = [
    ...(tienda.colorDelLocal === null ||
    COLORES_DE_LA_TIENDA.some((c) => c === tienda.colorDelLocal)
      ? []
      : [tienda.colorDelLocal]),
    ...COLORES_DE_LA_TIENDA,
    ...(COLORES_DE_LA_TIENDA.some((c) => c === color) || color === tienda.colorDelLocal
      ? []
      : [color]),
  ];
  const textos = TEXTOS_DEL_BOTON_DE_PEDIR.some((t) => t === texto)
    ? TEXTOS_DEL_BOTON_DE_PEDIR
    : [...TEXTOS_DEL_BOTON_DE_PEDIR, texto];
  const codigo =
    puerta === 'web'
      ? elCodigoParaSuWeb({ local: direccion, forma, texto, color })
      : elEnlaceDeLaTienda(direccion, puerta);
  const vista = (
    <LaVistaDeTuTienda
      tienda={tienda}
      color={color}
      puerta={puerta}
      forma={forma}
      texto={texto}
      enElMovil={donde === 'movil'}
      matriz={matriz}
    />
  );

  return (
    <div className="flex flex-col gap-e3">
      <CabeceraDeDentro titulo="Integrar en tu web" volverA="Pedidos online" alVolver={alVolver} />
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="grid items-start gap-e3 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div
          data-vista
          className="sticky top-[calc(var(--alto-barra-movil)+env(safe-area-inset-top))] z-[6] rounded-[20px] border border-borde bg-superficie p-e2 lg:order-last lg:top-[calc(var(--alto-barra-escritorio)+var(--spacing-e4))] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
        >
          {puerta === 'web' && (
            <Segmentos
              etiqueta="Dónde se ve"
              opciones={[
                ['ordenador', 'En el ordenador'],
                ['movil', 'En el móvil'],
              ]}
              valor={donde}
              alElegir={setDonde}
              className="mb-[10px] hidden lg:grid"
            />
          )}
          {vista}
        </div>

        <div className="flex min-w-0 flex-col gap-e3">
          <Paso titulo="1 · Tu marca">
            <Linea etiqueta="Logo">
              <LogoDelLocal logo={tienda.logo} nombre={tienda.nombre} color={color} />
              {puedeEditar(permisos, 'app.ajustes') && (
                <Link
                  to="/ajustes/local#tu-marca"
                  className="inline-flex min-h-[40px] items-center rounded-medio border border-borde-fuerte bg-superficie px-e3 text-[14px] font-semibold"
                >
                  Cambiar
                </Link>
              )}
            </Linea>
            <Linea etiqueta="Color">
              <div
                role="radiogroup"
                aria-label="Color de tu tienda"
                className="flex flex-wrap gap-[9px]"
              >
                {colores.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={c === color}
                    aria-label={
                      NOMBRE_DEL_COLOR[c] ??
                      (c === tienda.colorDelLocal ? 'El color de tu local' : 'Otro color')
                    }
                    disabled={!puede}
                    onClick={() => {
                      elegirElColor(c);
                    }}
                    className={clases(
                      'grid size-10 place-items-center rounded-[12px]',
                      c === color && 'ring-2 ring-texto ring-offset-2 ring-offset-superficie',
                    )}
                    style={{ background: c, color: elTextoSobreElColor(c) }}
                  >
                    {c === color && <IconoHecho size={18} strokeWidth={3} aria-hidden />}
                  </button>
                ))}
              </div>
            </Linea>
            <LaPortada tienda={tienda} puede={puede} hacer={hacer} />
          </Paso>

          <Paso
            titulo="2 · Dónde la pones"
            nota={`Pedidos de ${new Date().toLocaleDateString('es-ES', { month: 'long' })}`}
          >
            <div role="radiogroup" aria-label="Dónde la pones">
              {PUERTAS_DE_LA_TIENDA.map((p) => {
                const elegida = p === puerta;
                const pedidos = tienda.pedidosDelMes[p];
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={elegida}
                    onClick={() => {
                      setPuerta(p);
                    }}
                    className={clases(
                      'flex min-h-[56px] w-full items-center gap-e3 rounded-[14px] border-2 px-[10px] py-[6px] text-left',
                      elegida ? 'border-naranja bg-naranja-suave' : 'border-transparent',
                    )}
                  >
                    <span
                      aria-hidden
                      className="grid size-9 shrink-0 place-items-center rounded-[11px] text-white"
                      style={{ background: LAS_PUERTAS[p].fondo }}
                    >
                      {LAS_PUERTAS[p].icono}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[14.5px] font-semibold">{NOMBRE_DE_LA_PUERTA[p]}</b>
                      <small className="block text-[12.5px] leading-tight text-texto-tenue">
                        {LAS_PUERTAS[p].nota}
                      </small>
                    </span>
                    <span
                      className="text-[15px] font-bold tabular-nums"
                      aria-label={
                        pedidos === 1 ? '1 pedido este mes' : `${String(pedidos)} pedidos este mes`
                      }
                    >
                      {pedidos}
                    </span>
                    <span
                      aria-hidden
                      className={clases(
                        'size-[22px] shrink-0 rounded-full',
                        elegida ? 'border-[7px] border-naranja' : 'border-2 border-borde-fuerte',
                      )}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-e2 px-e1 text-[12.5px] text-texto-tenue">
              Es la misma tienda en todos: un cambio se ve en los cuatro a la vez.
            </p>
          </Paso>

          <Paso titulo={`3 · ${COMO_SE_LLAMA_EL_PASO[puerta]}`}>
            {puerta === 'web' && (
              <div className="grid gap-e2">
                <Segmentos
                  etiqueta="Cómo sale en tu web"
                  opciones={[
                    ['boton', 'Un botón'],
                    ['dentro', 'Dentro de una página'],
                  ]}
                  valor={forma}
                  alElegir={setForma}
                />
                {forma === 'boton' && (
                  <Segmentos
                    etiqueta="Lo que dice el botón"
                    opciones={textos.map((t) => [t, t] as const)}
                    valor={texto}
                    disabled={!puede}
                    alElegir={elegirElTexto}
                  />
                )}
              </div>
            )}
            {puerta === 'qr' ? (
              <Boton
                tono="principal"
                ancho
                icono={<IconoDescargar size={18} />}
                disabled={matriz === null}
                onClick={() => {
                  if (matriz === null) return;
                  void elPngDelQr(matriz).then((png) => {
                    bajar(png, `qr-pedir-${direccion}.png`);
                  });
                }}
              >
                Descargar el QR
              </Boton>
            ) : (
              <>
                <pre
                  data-codigo
                  className="my-[10px] whitespace-pre-wrap rounded-[12px] bg-[#0f1719] px-e3 py-[10px] font-mono text-[12px] leading-normal text-[#dfe8e9] [overflow-wrap:anywhere]"
                >
                  {puerta === 'web' ? codigo : codigo.replace('https://', '')}
                </pre>
                <LosBotonesDeCopiar
                  key={`${puerta} ${codigo}`}
                  codigo={codigo}
                  puerta={puerta}
                  nombre={tienda.nombre}
                />
              </>
            )}
          </Paso>
        </div>
      </div>
    </div>
  );
}

function LosBotonesDeCopiar({
  codigo,
  puerta,
  nombre,
}: {
  readonly codigo: string;
  readonly puerta: Exclude<PuertaDeLaTienda, 'qr'>;
  readonly nombre: string;
}) {
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);
  const [pasos, setPasos] = useState(false);
  const copiar = () => {
    // Sin permiso para copiar (o sin portapapeles), se dice y se copia a mano: el código está a la vista.
    const portapapeles = navigator.clipboard as Clipboard | undefined;
    void (portapapeles?.writeText(codigo) ?? Promise.reject(new Error('sin portapapeles'))).then(
      () => {
        setCopiado('si');
      },
      () => {
        setCopiado('no');
      },
    );
  };
  return (
    <>
      <div className="flex flex-wrap gap-e2 [&>:first-child]:flex-[1_0_120px] [&>:last-child]:flex-[1_0_auto]">
        <Boton
          tono="principal"
          icono={copiado === 'si' ? <IconoHecho size={18} /> : undefined}
          onClick={copiar}
        >
          {copiado === 'si' ? 'Copiado' : 'Copiar'}
        </Boton>
        {puerta === 'web' && (
          <EnlaceComoBoton href={elCorreoParaSuInformatico(nombre, codigo)}>
            Enviar a quien lleva mi web
          </EnlaceComoBoton>
        )}
        {puerta === 'google' && (
          <Boton
            onClick={() => {
              setPasos(true);
            }}
          >
            Ver los pasos
          </Boton>
        )}
        {puerta === 'enlace' && (
          <Boton
            icono={<IconoEnviar size={18} />}
            onClick={() => {
              const datos = { title: nombre, text: `Pide online en ${nombre}`, url: codigo };
              // En el ordenador casi nunca hay «Compartir»: entonces, por WhatsApp.
              if (typeof navigator.share === 'function') {
                void navigator.share(datos).catch(() => undefined);
              } else {
                window.open(
                  `https://wa.me/?text=${encodeURIComponent(`${datos.text}: ${codigo}`)}`,
                  '_blank',
                  'noopener',
                );
              }
            }}
          >
            Compartir
          </Boton>
        )}
      </div>
      {copiado === 'no' && (
        <p role="alert" className="mt-e2 text-[13px] font-semibold text-atencion">
          Tu navegador no deja copiar: selecciónalo arriba y cópialo.
        </p>
      )}
      {pasos && (
        <Hoja
          abierta
          alCerrar={() => {
            setPasos(false);
          }}
          titulo="Ponlo en tu ficha de Google"
        >
          <ol className="flex list-decimal flex-col gap-e3 py-e2 pl-e5 text-[15px] marker:font-bold">
            <li>
              Busca tu local en Google con la cuenta con la que llevas tu ficha. Tiene que estar
              verificada.
            </li>
            <li>
              Toca <b>Pedidos de comida</b>. En algunas fichas se llama <b>Reserva</b> o{' '}
              <b>Recogida y entrega</b>.
            </li>
            <li>
              Elige <b>Añadir enlace</b> y pega el que has copiado aquí.
            </li>
            <li>
              Márcalo como tu <b>enlace preferido</b> y guarda.
            </li>
          </ol>
          <p className="pb-e3 text-secundario text-texto-suave">
            Google puede tardar en enseñarlo.{' '}
            <a
              href="https://support.google.com/business/answer/10842217?hl=es"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              Su ayuda
            </a>
          </p>
        </Hoja>
      )}
    </>
  );
}

function elCorreoParaSuInformatico(nombre: string, codigo: string): string {
  const asunto = `Pedidos online de ${nombre}: el código para la web`;
  const cuerpo = [
    'Hola:',
    '',
    `Este es el código para poner los pedidos online de ${nombre} en su web:`,
    '',
    codigo,
    '',
    'Se pega como HTML en la página donde tenga que salir. En WordPress, en un bloque «HTML personalizado»; en otros editores, en su bloque de código o HTML incrustado.',
    'No hay que tocar nada más: los platos, los precios y el horario se cambian desde Estook y salen solos.',
  ].join('\n');
  return `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

/** Las fotos de los platos que se venden, hasta tres, y la cámara para poner otra. */
function LaPortada({
  tienda,
  puede,
  hacer,
}: {
  readonly tienda: MiTiendaOnline;
  readonly puede: boolean;
  readonly hacer: (nombre: string, entrada: Record<string, unknown>) => Promise<boolean>;
}) {
  const fichero = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [noSeLee, setNoSeLee] = useState(false);
  const conFoto = losPlatosDe(tienda).filter((p) => p.foto !== null);
  const puesta = laPortadaDe(tienda);
  const elegida =
    tienda.portada !== null
      ? null
      : (conFoto.find((p) => p.id === tienda.ajustes.portadaPlatoId) ??
        conFoto.find((p) => p.va) ??
        null);
  const lasDemas = [...conFoto.filter((p) => p.va), ...conFoto.filter((p) => !p.va)].filter(
    (p) => p.id !== elegida?.id,
  );
  const tres = [
    ...(elegida === null ? [] : [elegida]),
    ...lasDemas.slice(0, tienda.portada !== null ? 2 : elegida === null ? 3 : 2),
  ];
  const caja = 'h-11 w-16 rounded-[12px] bg-cover bg-center';
  const marcada = 'ring-2 ring-texto ring-offset-2 ring-offset-superficie';
  return (
    <Linea etiqueta="Portada">
      <div className="flex flex-wrap items-center gap-[9px]">
        <div role="radiogroup" aria-label="Portada de tu tienda" className="flex gap-[9px]">
          {tienda.portada !== null && (
            <button
              type="button"
              role="radio"
              aria-checked
              aria-label="Tu foto"
              className={clases(caja, marcada)}
              style={{ backgroundImage: `url("${puesta ?? ''}")` }}
            />
          )}
          {tres.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={p.id === elegida?.id}
              aria-label={`La foto de ${p.nombre}`}
              disabled={!puede || subiendo}
              onClick={() => {
                void hacer('guardar_la_tienda_online', { portada_plato_id: p.id });
              }}
              className={clases(caja, p.id === elegida?.id && marcada)}
              style={{ backgroundImage: `url("${p.miniatura ?? p.foto ?? ''}")` }}
            />
          ))}
        </div>
        {puede && (
          <button
            type="button"
            aria-label="Subir otra foto"
            disabled={subiendo}
            onClick={() => fichero.current?.click()}
            className="grid size-11 place-items-center rounded-[12px] border border-borde-fuerte bg-superficie disabled:opacity-55"
          >
            <IconoCamara size={19} aria-hidden />
          </button>
        )}
        <input
          ref={fichero}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="La foto de la portada"
          onChange={(e) => {
            const foto = e.target.files?.[0];
            e.target.value = '';
            if (foto === undefined) return;
            setSubiendo(true);
            setNoSeLee(false);
            void reducirFoto(foto)
              .then((r) => hacer('poner_la_portada_de_la_tienda', { tipo: r.tipo, foto: r.foto }))
              .catch(() => {
                setNoSeLee(true);
              })
              .finally(() => {
                setSubiendo(false);
              });
          }}
        />
      </div>
      {subiendo && <small className="w-full text-right text-texto-tenue">Subiendo…</small>}
      {noSeLee && (
        <small role="alert" className="w-full text-right font-semibold text-atencion">
          No hemos podido leer esa foto. Prueba con otra.
        </small>
      )}
    </Linea>
  );
}

/** Se ve lo elegido al momento; si no se guarda, vuelve lo de antes. */
function usarLoQueSeGuarda<T>(
  guardado: T,
  guardar: (nuevo: T) => Promise<boolean>,
): readonly [T, (nuevo: T) => void] {
  const [elegido, setElegido] = useState<{ readonly valor: T } | null>(null);
  return [
    elegido === null ? guardado : elegido.valor,
    (valor) => {
      const este = { valor };
      setElegido(este);
      void guardar(valor).finally(() => {
        // Si mientras se ha elegido otro, manda el último.
        setElegido((ahora) => (ahora === este ? null : ahora));
      });
    },
  ];
}

function Paso({
  titulo,
  nota,
  children,
}: {
  readonly titulo: string;
  readonly nota?: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-mayor border border-borde bg-superficie px-e4 py-e3 [background-image:var(--relleno-tarjeta)] [box-shadow:var(--sombra-tarjeta)]"
    >
      <header className="mb-e2 flex min-h-[30px] items-center gap-e2">
        <h3 className="text-[15px] font-semibold">{titulo}</h3>
        {nota !== undefined && (
          <small className="ml-auto text-[12px] text-texto-tenue">{nota}</small>
        )}
      </header>
      {children}
    </section>
  );
}

function Linea({
  etiqueta,
  children,
}: {
  readonly etiqueta: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-[60px] flex-wrap items-center gap-e2 border-t border-borde py-e2 text-[14px] first-of-type:border-t-0">
      <span className="mr-auto">{etiqueta}</span>
      {children}
    </div>
  );
}

function EnlaceComoBoton({
  href,
  children,
}: {
  readonly href: string;
  readonly children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="inline-flex min-h-[44px] items-center justify-center rounded-medio border border-borde-fuerte bg-superficie px-e4 text-center text-[15px] font-semibold"
    >
      {children}
    </a>
  );
}
