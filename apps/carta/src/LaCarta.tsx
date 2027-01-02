import { useEffect, useState } from 'react';
import { crearCliente } from '@estook/cliente-api';
import {
  DIRECCION_DE_ESTOOK,
  laLenguaDelCliente,
  lasLenguasDe,
  laCartaDeLaDireccion,
  laFormaDelLogo,
  tieneAlgoQueEnsenar,
  type LaCartaOnlineQueSeEnsena,
} from '@estook/dominio';
import { Cargando, EstadoVacio, Logo } from '@estook/ui';
import { AlgoRaro } from '@estook/ui/algo-raro';
import { LaCartaOnline, LaCartaSubida } from '@estook/ui/carta-online';
import { IconoAbrirFuera, IconoLocal, IconoReloj } from '@estook/iconos';

/**
 * La carta de un local, la que abre el QR de la mesa (entrega O, punto 20 · 0047).
 *
 * `estook.com/carta/<dirección>`: sin sesión, sin almohadilla y para siempre. Hasta
 * M12 enseña lo que el local ya enseña al mundo —su nombre, su valoración, dónde
 * está, su teléfono y su horario de Google— y **la carta que haya subido** (repaso
 * del 25-sep, 0049); el día que haya platos con precio y alérgenos, **el mismo QR ya
 * impreso** los enseñará.
 *
 * ── Y por qué esta página también es la de «no existe» del sitio ────────────
 *
 * GitHub Pages solo sirve ficheros, y `/carta/ikatz` no es ninguno. Lo que sí hace es
 * servir **una** página para lo que no existe, la `404.html` de la raíz. Esa página
 * es esta (\`publicar.yml\`): si la dirección es la de una carta, la enseña; si no,
 * dice que no existe y lleva a estook.com, que es mejor que la portada suelta que
 * salía antes para cualquier errata.
 */
const API = (import.meta.env['VITE_API_URL'] as string | undefined) ?? '';

interface LaCartaDelLocal {
  readonly nombre: string;
  readonly direccion: string | null;
  readonly telefono: string | null;
  readonly web: string | null;
  readonly mapa: string | null;
  readonly valoracion: number | null;
  readonly resenas: number | null;
  readonly horario: readonly string[];
  readonly colorDeMarca: string | null;
  readonly logo: string | null;
  /** La carta que subió el local, página a página (repaso del 25-sep, 0049). */
  readonly paginas: readonly string[];
  /**
   * **La carta online** (M12, la 0194): lo que eligió el local en Carta › Carta online, ya recortado
   * a lo que se enseña. Nula sin la migración 0170 o si no se pudo leer: entonces, la vista de antes.
   */
  readonly online: LaCartaOnlineQueSeEnsena | null;
  /** Su enlace de ahora (0196); falta en una API de antes. */
  readonly enlace?: string;
}

/** Cada cuánto se pregunta qué se ha agotado, con la carta abierta (la 0194). */
const SEGUNDOS_ENTRE_AGOTADOS = 20;

/** Lo que enseña el QR: la carta de Estook, la que subió el local o la vista de antes. */
function queSeEnsena(carta: LaCartaDelLocal): 'estook' | 'subida' | 'antes' {
  const { online } = carta;
  if (online === null) return 'antes';
  if (online.abre === 'subida' && online.paginas.length > 0) return 'subida';
  // Sin la subida (se quitó), la de Estook: lo mismo que enseña la vista previa de la app.
  if (tieneAlgoQueEnsenar(online)) return 'estook';
  return 'antes';
}

type ComoVa =
  | { readonly que: 'cargando' }
  | { readonly que: 'lista'; readonly carta: LaCartaDelLocal }
  | { readonly que: 'no_existe' }
  | { readonly que: 'sin_red' };

/**
 * **El icono de la pestaña, el del local** (0195): si tiene logo, carga y es casi cuadrado. Uno
 * apaisado, como el de IKATZ, se aplastaría en el cuadradito de la pestaña: entonces se queda el
 * de Estook, igual que si no tiene logo o no carga.
 */
function elLogoEnLaPestana(logo: string | null): void {
  if (logo === null) return;
  const imagen = new Image();
  imagen.onload = () => {
    if (laFormaDelLogo(imagen.naturalWidth, imagen.naturalHeight) !== 'cuadrado') return;
    const icono = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icono === null) return;
    icono.removeAttribute('type');
    icono.href = logo;
  };
  imagen.src = logo;
}

/**
 * **Con un enlace de antes, el de ahora en la barra** (0196): quien escanea un QR viejo ve la carta y,
 * si la guarda o la comparte, se lleva el enlace que tiene hoy el local. Sin recargar nada.
 */
function elEnlaceDeAhora(llegada: string, ahora: string | undefined): void {
  if (ahora === undefined || ahora === llegada) return;
  const camino = window.location.pathname.replace(`/carta/${llegada}`, `/carta/${ahora}`);
  window.history.replaceState(window.history.state, '', `${camino}${window.location.search}`);
}

/** La dirección de la carta, de la barra del navegador. Nula si no es una carta. */
function laDeEstaPagina(): string | null {
  return laCartaDeLaDireccion(window.location.pathname);
}

export function LaCarta() {
  const direccion = laDeEstaPagina();
  const [como, setComo] = useState<ComoVa>({ que: 'cargando' });

  useEffect(() => {
    if (direccion === null || API === '') return;
    let vigente = true;
    void crearCliente({ base: API })
      .consultar<LaCartaDelLocal>('la_carta', { direccion })
      .then((respuesta) => {
        if (!vigente) return;
        if (respuesta.ok) {
          setComo({ que: 'lista', carta: respuesta.datos });
          document.title = `${respuesta.datos.nombre} · Carta`;
          elLogoEnLaPestana(respuesta.datos.logo);
          elEnlaceDeAhora(direccion, respuesta.datos.enlace);
        } else {
          setComo({ que: respuesta.error.codigo === 'no_existe' ? 'no_existe' : 'sin_red' });
        }
      });
    return () => {
      vigente = false;
    };
  }, [direccion]);

  if (direccion === null) return <NoEsUnaCarta />;

  if (como.que === 'lista' && como.carta.online !== null) {
    const que = queSeEnsena(como.carta);
    if (que !== 'antes') {
      return (
        <LaDeEstook direccion={direccion} carta={como.carta} online={como.carta.online} que={que} />
      );
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[36rem] flex-col gap-e5 px-e4 pb-e7 pt-[calc(env(safe-area-inset-top)+var(--spacing-e6))]">
      {como.que === 'cargando' && <Cargando que="la carta" lineas={4} />}
      {como.que === 'no_existe' && (
        <EstadoVacio
          esLaPagina
          dibujo="perdido"
          titulo="Esta carta no existe"
          frase="Puede que el local ya no use Estook, o que la dirección tenga una errata."
        />
      )}
      {como.que === 'sin_red' && (
        <EstadoVacio
          esLaPagina
          dibujo="sin-conexion"
          titulo="No llego a la carta"
          frase="Puede ser la conexión del móvil. Vuelve a escanear el código dentro de un momento."
        />
      )}
      {como.que === 'lista' && <ElLocal carta={como.carta} />}

      <footer className="mt-auto flex items-center justify-center gap-e2 pt-e5 text-etiqueta text-texto-tenue">
        <span>Carta hecha con</span>
        <a href={DIRECCION_DE_ESTOOK} aria-label="Estook">
          <Logo alto={16} />
        </a>
      </footer>
      <div className="-mt-[28px] text-texto-suave">
        <AlgoRaro />
      </div>
    </main>
  );
}

/**
 * **La carta online**, a todo el móvil: con el idioma del móvil, lo agotado al momento (se pregunta
 * cada 20 segundos, solo con la página a la vista) y los datos para Google
 * (JSON-LD). Sin cookies: no se guarda nada en el móvil del cliente.
 */
function LaDeEstook({
  direccion,
  carta,
  online,
  que,
}: {
  readonly direccion: string;
  readonly carta: LaCartaDelLocal;
  readonly online: LaCartaOnlineQueSeEnsena;
  readonly que: 'estook' | 'subida';
}) {
  const [agotados, setAgotados] = useState<ReadonlySet<string> | null>(null);
  const idioma = laLenguaDelCliente(navigator.languages, lasLenguasDe(online));

  useEffect(() => {
    if (que !== 'estook' || API === '') return;
    let vigente = true;
    const cliente = crearCliente({ base: API });
    const preguntar = () => {
      if (document.visibilityState !== 'visible') return;
      void cliente
        .consultar<{ readonly agotados: readonly string[] }>('los_agotados_de_la_carta', {
          direccion,
        })
        .then((respuesta) => {
          if (vigente && respuesta.ok) setAgotados(new Set(respuesta.datos.agotados));
        });
    };
    const reloj = window.setInterval(preguntar, SEGUNDOS_ENTRE_AGOTADOS * 1000);
    document.addEventListener('visibilitychange', preguntar);
    return () => {
      vigente = false;
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', preguntar);
    };
  }, [direccion, que]);

  return (
    <>
      <script
        type="application/ld+json"
        // Lo que lee Google: el restaurante y su carta (schema.org). Solo lo que ya se enseña.
        dangerouslySetInnerHTML={{ __html: losDatosParaGoogle(carta, online) }}
      />
      {que === 'subida' ? (
        <LaCartaSubida carta={online} idioma={idioma} />
      ) : (
        <LaCartaOnline carta={online} agotadosAhora={agotados} idioma={idioma} />
      )}
    </>
  );
}

/**
 * **Los datos para Google** (schema.org `Restaurant` con su `Menu`): así un buscador sabe qué es
 * la página, y la carta puede salir en sus resultados. El `<` se escapa para que ningún texto de la
 * carta cierre la etiqueta.
 */
function losDatosParaGoogle(carta: LaCartaDelLocal, online: LaCartaOnlineQueSeEnsena): string {
  const datos = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: carta.nombre,
    ...(carta.direccion === null ? {} : { address: carta.direccion }),
    ...(carta.telefono === null ? {} : { telephone: carta.telefono }),
    ...(online.local.web === null ? {} : { sameAs: online.local.web }),
    url: window.location.href,
    ...(online.abre === 'estook'
      ? {
          hasMenu: {
            '@type': 'Menu',
            hasMenuSection: online.secciones.map((s) => ({
              '@type': 'MenuSection',
              name: s.nombre,
              hasMenuItem: s.platos.map((p) => ({
                '@type': 'MenuItem',
                name: p.nombre,
                ...(p.descripcion === null ? {} : { description: p.descripcion }),
                ...(p.precioCentimos === null
                  ? {}
                  : {
                      offers: {
                        '@type': 'Offer',
                        price: (p.precioCentimos / 100).toFixed(2),
                        priceCurrency: 'EUR',
                      },
                    }),
              })),
            })),
          },
        }
      : {}),
  };
  return JSON.stringify(datos).replace(/</g, '\\u003c');
}

function ElLocal({ carta }: { readonly carta: LaCartaDelLocal }) {
  const acento = carta.colorDeMarca ?? undefined;
  return (
    <>
      <header className="flex flex-col items-center gap-e3 text-center">
        {carta.logo !== null && (
          <img
            src={carta.logo}
            alt={`Logo de ${carta.nombre}`}
            className="size-[88px] rounded-grande border border-borde bg-superficie object-contain p-e2"
          />
        )}
        <h1 className="text-pantalla font-semibold leading-tight">{carta.nombre}</h1>
        {carta.valoracion !== null && (
          <p className="text-secundario text-texto-suave">
            <span className="font-semibold text-texto">
              {carta.valoracion.toFixed(1).replace('.', ',')}
            </span>{' '}
            de 5 en Google
            {carta.resenas !== null ? ` · ${String(carta.resenas)} reseñas` : ''}
          </p>
        )}
        <div
          aria-hidden
          className="h-[3px] w-e7 rounded-redondo bg-naranja"
          style={acento === undefined ? undefined : { backgroundColor: acento }}
        />
      </header>

      {carta.paginas.length > 0 ? (
        // La carta que subió el local, página a página y a todo el ancho: se lee
        // deslizando, y se amplía con dos dedos, sin abrir ningún visor aparte.
        <section aria-label="La carta" className="-mx-e4 flex flex-col gap-e2 sm:mx-0">
          {carta.paginas.map((pagina, i) => (
            <img
              key={pagina}
              src={pagina}
              alt={`La carta, página ${String(i + 1)} de ${String(carta.paginas.length)}`}
              loading={i === 0 ? 'eager' : 'lazy'}
              className="block h-auto w-full bg-white sm:rounded-grande sm:border sm:border-borde"
            />
          ))}
          <p className="px-e4 text-center text-etiqueta text-texto-suave sm:px-0">
            Pregunta al personal por los alérgenos de cada plato.
          </p>
        </section>
      ) : (
        <section
          aria-label="La carta"
          className="rounded-grande border border-borde bg-superficie p-e4 text-center shadow-s1"
        >
          <p className="font-semibold">La carta, muy pronto aquí</p>
          <p className="mt-e1 text-secundario text-texto-suave">
            Pregunta al personal por los platos del día y los alérgenos.
          </p>
        </section>
      )}

      <section aria-label="El local" className="flex flex-col gap-e3">
        {carta.direccion !== null && (
          <Fila icono={<IconoLocal size={20} />} titulo="Dónde estamos" texto={carta.direccion}>
            {carta.mapa !== null && (
              <a
                href={carta.mapa}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-toque items-center gap-e1 font-semibold underline"
              >
                Cómo llegar <IconoAbrirFuera size={14} />
              </a>
            )}
          </Fila>
        )}
        {carta.horario.length > 0 && (
          <Fila icono={<IconoReloj size={20} />} titulo="Horario" texto={null}>
            <ul className="text-secundario text-texto-suave">
              {carta.horario.map((linea) => (
                <li key={linea} className="first-letter:uppercase">
                  {linea}
                </li>
              ))}
            </ul>
          </Fila>
        )}
      </section>

      <div className="flex flex-wrap justify-center gap-e2">
        {carta.telefono !== null && (
          <a
            href={`tel:${carta.telefono.replace(/[^0-9+]/g, '')}`}
            className="inline-flex min-h-toque items-center rounded-redondo bg-naranja px-e5 font-semibold text-sobre-naranja"
          >
            Llamar
          </a>
        )}
        {carta.web !== null && (
          <a
            href={carta.web}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-toque items-center gap-e1 rounded-redondo border border-borde-fuerte px-e5 font-semibold"
          >
            Su web <IconoAbrirFuera size={14} />
          </a>
        )}
      </div>
    </>
  );
}

function Fila({
  icono,
  titulo,
  texto,
  children,
}: {
  readonly icono: React.ReactNode;
  readonly titulo: string;
  readonly texto: string | null;
  readonly children?: React.ReactNode;
}) {
  return (
    <div className="flex gap-e3 rounded-grande border border-borde bg-superficie p-e4">
      <span className="mt-[2px] shrink-0 text-texto-suave">{icono}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{titulo}</p>
        {texto !== null && <p className="text-secundario text-texto-suave">{texto}</p>}
        {children}
      </div>
    </div>
  );
}

/**
 * Lo que no es una carta: la raíz de `/carta/` o cualquier dirección del sitio que
 * no existe (esta página es la `404.html` de estook.com).
 */
function NoEsUnaCarta() {
  const enLaCarta = window.location.pathname.replace(/\/+$/, '') === '/carta';
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[32rem] flex-col items-center justify-center gap-e4 px-e4 py-e7 text-center">
      <Logo alto={32} />
      <EstadoVacio
        esLaPagina
        dibujo={enLaCarta ? 'platos' : 'perdido'}
        titulo={enLaCarta ? 'La carta de cada local' : 'Esta página no existe'}
        frase={
          enLaCarta
            ? 'Cada local tiene su dirección y su código QR. Escanéalo en la mesa para ver su carta.'
            : 'Puede que la dirección tenga una errata, o que la página ya no esté.'
        }
        accion={
          <a
            href={DIRECCION_DE_ESTOOK}
            className="inline-flex min-h-toque items-center rounded-redondo bg-naranja px-e5 font-semibold text-sobre-naranja"
          >
            Ir a estook.com
          </a>
        }
      />
    </main>
  );
}
