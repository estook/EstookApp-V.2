import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ALERGENOS,
  COLOR_DE_LA_TIENDA_DE_SERIE,
  DIRECCION_DE_ESTOOK,
  NOMBRE_CORTO_DEL_ALERGENO,
  NOMBRE_DEL_ALERGENO_EN_INGLES,
  SIN_FILTRO,
  centimos,
  conSimbolo,
  cuantoFiltra,
  elEnlaceDeLaTienda,
  elTextoSobreElColor,
  enEuros,
  esUnaBodega,
  laBodega,
  laFormaDelLogo,
  pasaElFiltro,
  type Alergeno,
  type Distintivo,
  type ElFiltroDeLaCarta,
  type IdiomaDeLaCarta,
  type LaCartaOnlineQueSeEnsena,
  type MenuDeLaCartaOnline,
  type PlatoDeLaCartaOnline,
  type SeccionDeLaCartaOnline,
} from '@estook/dominio';
import {
  ICONO_DEL_ALERGENO,
  IconoCerrar,
  IconoEstrella,
  IconoFiltros,
  IconoParaLlevar,
  IconoPicante,
  IconoVegano,
  IconoVegetariano,
} from '@estook/iconos';
import { EL_ICONO } from '../secciones/iconos.ts';

/**
 * **La carta online** (M12; la 0185, apartado 6; la 0194): lo que ve el cliente al abrir el QR, con
 * uno de los cuatro diseños de su maqueta aprobada. **La misma pieza** en la carta pública
 * (`apps/carta`) y en la vista previa de Carta › Carta online: lo que ve el dueño es lo que verá su
 * cliente. Los estilos, en `@estook/ui/estilos/carta-online`.
 *
 * Aquí no se pide nada a la API: lo agotado al momento lo trae quien la enseña (`agotadosAhora`).
 */
export interface LaCartaOnlineProps {
  readonly carta: LaCartaOnlineQueSeEnsena;
  /** Lo agotado ahora mismo, si quien la enseña lo pregunta cada poco; si no, lo de cuando se leyó. */
  readonly agotadosAhora?: ReadonlySet<string> | null;
  /** El idioma con que se abre (el del móvil); el cliente lo cambia con «ES · EN». */
  readonly idioma?: IdiomaDeLaCarta;
}

/** Los precios: con el euro detrás (`9,50 €`), o solo la cifra (la Clásica). */
const euros = (n: number): string => conSimbolo(centimos(n));
const cifra = (n: number): string => enEuros(centimos(n));

// ═══ Los textos, en los dos idiomas ═════════════════════════════════════════

const TEXTOS = {
  es: {
    abiertoHasta: (h: string) => `Abierto · hasta las ${h}`,
    abiertoHastaCorto: (h: string) => `Abierto hasta las ${h}`,
    abierto: 'Abierto ahora',
    abreA: (h: string) => `Cerrado · abre a las ${h}`,
    cerrado: 'Cerrado ahora',
    enGoogle: (v: string) => `★ ${v} en Google`,
    filtro: 'Alérgenos y dietas',
    sugerencias: 'Sugerencias del chef',
    sugerencia: 'Sugerencia del chef',
    destacados: 'Destacados',
    agotado: 'Agotado hoy',
    reservar: 'Reservar mesa',
    llamar: 'Llamar',
    web: 'Su web',
    paraLlevar: 'Para llevar',
    pedir: 'Pedir para llevar',
    envio: (e: string) => `Envío a domicilio ${e}`,
    envioGratis: 'Envío gratis',
    minimo: (e: string) => `Pedido mínimo ${e}`,
    ivaIncluido: 'IVA incluido',
    preciosIva: 'Precios en euros, IVA incluido',
    carta: 'Carta',
    bodega: 'Bodega',
    copa: 'COPA',
    botella: 'BOTELLA',
    alergenos: 'ALÉRGENOS',
    paraBeber: 'Para beber',
    laCarta: 'La carta',
    laCartaOElMenu: 'La carta o el menú del día',
    conPan: 'Con pan',
    conCafe: 'Con café',
    conPanYCafe: 'Con pan y café',
    filtroTitulo: 'Alérgenos y dietas',
    filtroFrase: 'Escondemos los platos que llevan lo que marques.',
    filtroAviso: 'Si tienes una alergia, díselo también al personal.',
    sinEsto: 'Sin',
    dieta: 'Dieta',
    vegetariano: 'Vegetariano',
    vegano: 'Vegano',
    quitar: 'Quitar filtro',
    ver: (n: number) => (n === 1 ? 'Ver 1 plato' : `Ver ${String(n)} platos`),
    nadaConElFiltro: 'Ningún plato de la carta pasa este filtro.',
    comoLlegar: 'Cómo llegar',
    hechaCon: 'Carta hecha con Estook',
    cerrar: 'Cerrar',
    picante: 'Picante',
    alergenosDelPlato: 'Alérgenos',
    sinAlergenos: 'No tiene alérgenos apuntados. Si tienes una alergia, pregunta al personal.',
  },
  en: {
    abiertoHasta: (h: string) => `Open · until ${h}`,
    abiertoHastaCorto: (h: string) => `Open until ${h}`,
    abierto: 'Open now',
    abreA: (h: string) => `Closed · opens at ${h}`,
    cerrado: 'Closed now',
    enGoogle: (v: string) => `★ ${v} on Google`,
    filtro: 'Allergens & diets',
    sugerencias: "Chef's suggestions",
    sugerencia: "Chef's suggestion",
    destacados: 'Featured',
    agotado: 'Sold out today',
    reservar: 'Book a table',
    llamar: 'Call',
    web: 'Website',
    paraLlevar: 'Takeaway',
    pedir: 'Order takeaway',
    envio: (e: string) => `Delivery ${e}`,
    envioGratis: 'Free delivery',
    minimo: (e: string) => `Minimum order ${e}`,
    ivaIncluido: 'VAT included',
    preciosIva: 'Prices in euros, VAT included',
    carta: 'Menu',
    bodega: 'Wine list',
    copa: 'GLASS',
    botella: 'BOTTLE',
    alergenos: 'ALLERGENS',
    paraBeber: 'Drinks',
    laCarta: 'Menu',
    laCartaOElMenu: 'The menu or the set menu',
    conPan: 'Bread included',
    conCafe: 'Coffee included',
    conPanYCafe: 'Bread and coffee included',
    filtroTitulo: 'Allergens & diets',
    filtroFrase: 'We hide the dishes that contain what you tick.',
    filtroAviso: 'If you have an allergy, please also tell our staff.',
    sinEsto: 'Without',
    dieta: 'Diet',
    vegetariano: 'Vegetarian',
    vegano: 'Vegan',
    quitar: 'Clear filter',
    ver: (n: number) => (n === 1 ? 'Show 1 dish' : `Show ${String(n)} dishes`),
    nadaConElFiltro: 'No dish on the menu passes this filter.',
    comoLlegar: 'Directions',
    hechaCon: 'Menu made with Estook',
    cerrar: 'Close',
    picante: 'Spicy',
    alergenosDelPlato: 'Allergens',
    sinAlergenos: 'No allergens listed. If you have an allergy, please ask our staff.',
  },
} as const;

type Textos = (typeof TEXTOS)[IdiomaDeLaCarta];

/** Las etiquetas de sección de la Desenfadada, por turnos (las de su maqueta: amarillo, verde, morado…). */
const ETIQUETAS: readonly (readonly [string, string, string])[] = [
  ['#f5b331', '#2b1d10', '-1.5deg'],
  ['#00a082', '#ffffff', '1.5deg'],
  ['#8b5cf6', '#ffffff', '-1deg'],
  ['#ff5c8a', '#ffffff', '1deg'],
  ['#2f7de1', '#ffffff', '-1.5deg'],
];

// ═══ Lo que se usa en los cuatro ════════════════════════════════════════════

interface ElContexto {
  readonly t: Textos;
  readonly idioma: IdiomaDeLaCarta;
  readonly carta: LaCartaOnlineQueSeEnsena;
  readonly estaAgotado: (p: PlatoDeLaCartaOnline) => boolean;
  readonly abrir: (p: PlatoDeLaCartaOnline) => void;
  readonly nombre: (p: PlatoDeLaCartaOnline) => string;
  readonly descripcion: (p: PlatoDeLaCartaOnline) => string | null;
  readonly seccion: (s: SeccionDeLaCartaOnline) => string;
  /** El menú del día que se está viendo en lugar de la carta (0195); nulo: la carta. */
  readonly menu: MenuDeLaCartaOnline | null;
  readonly verMenu: (id: string | null) => void;
}

/** Lo que va en el logo si el local no ha subido el suyo: el nombre corto entero (IKATZ) o sus iniciales (BC). */
function lasIniciales(nombre: string): string {
  const limpio = nombre.trim().toUpperCase();
  if (limpio.length <= 6) return limpio;
  const palabras = limpio.split(/\s+/).filter((x) => x.length > 0);
  return palabras.length > 1
    ? palabras
        .slice(0, 3)
        .map((x) => x[0])
        .join('')
    : limpio.slice(0, 5);
}

/** El logo del local en la carta; sin logo, o si no carga, su nombre corto o sus iniciales. */
function ElLogo({
  logo,
  nombre,
  clase,
  iniciales = true,
}: {
  readonly logo: string | null;
  readonly nombre: string;
  /** El marco de cada diseño: `logo`, `logo-c` o `lg`. */
  readonly clase: string;
  /** La Clásica, sin logo, no pone nada en su lugar. */
  readonly iniciales?: boolean;
}) {
  // La forma va con el logo que se midió: si cambia el logo, se vuelve a medir.
  const [medido, setMedido] = useState<{
    readonly logo: string;
    readonly forma: 'cuadrado' | 'libre' | 'roto';
  } | null>(null);
  const forma = medido !== null && medido.logo === logo ? medido.forma : 'midiendo';
  if (logo === null || forma === 'roto') {
    return iniciales ? <div className={clase}>{lasIniciales(nombre)}</div> : null;
  }
  const medir = (img: HTMLImageElement) => {
    setMedido({ logo, forma: laFormaDelLogo(img.naturalWidth, img.naturalHeight) });
  };
  return (
    <img
      key={logo}
      src={logo}
      alt={`Logo de ${nombre}`}
      className={`${clase} ${forma}`}
      draggable={false}
      ref={(img) => {
        // Si ya estaba en la caché, `load` pudo saltar antes de que React lo escuchara.
        if (img !== null && img.complete && img.naturalWidth > 0 && forma === 'midiendo')
          medir(img);
      }}
      onLoad={(e) => {
        medir(e.currentTarget);
      }}
      onError={() => {
        setMedido({ logo, forma: 'roto' });
      }}
    />
  );
}

/** Lo de llevar, sin céntimos si no los hay: «2 €», «2,50 €» (como su maqueta). */
function eurosCortos(n: number): string {
  return n % 100 === 0 ? `${String(n / 100)} €` : euros(n);
}

function laValoracion(v: number, idioma: IdiomaDeLaCarta): string {
  const texto = v.toFixed(1);
  return idioma === 'es' ? texto.replace('.', ',') : texto;
}

function elPrecio(centimos: number | null): string {
  return centimos === null ? '' : euros(centimos);
}

function comoEstaHoy(carta: LaCartaOnlineQueSeEnsena, t: Textos, corto: boolean) {
  const a = carta.local.abierto;
  if (a === null) return null;
  if (a.abierto) {
    if (a.hora === null) return { abierto: true, texto: t.abierto };
    return { abierto: true, texto: corto ? t.abiertoHastaCorto(a.hora) : t.abiertoHasta(a.hora) };
  }
  return { abierto: false, texto: a.hora === null ? t.cerrado : t.abreA(a.hora) };
}

/** Los iconos pequeños de un plato: sus alérgenos, si es vegano o vegetariano, y lo que pica. */
function LosIconos({ plato }: { readonly plato: PlatoDeLaCartaOnline }) {
  if (plato.alergenos.length === 0 && plato.distintivos.length === 0 && plato.picante === 0) {
    return null;
  }
  return (
    <span className="alg">
      {plato.distintivos.includes('vegano') ? (
        <IconoVegano size={15} titulo="Vegano" />
      ) : plato.distintivos.includes('vegetariano') ? (
        <IconoVegetariano size={15} titulo="Vegetariano" />
      ) : null}
      {plato.picante > 0 && <IconoPicante size={15} titulo="Picante" />}
      {plato.alergenos.map((a) => {
        const Icono = ICONO_DEL_ALERGENO[a];
        return Icono === undefined ? null : (
          <Icono key={a} size={15} titulo={NOMBRE_CORTO_DEL_ALERGENO[a]} />
        );
      })}
    </span>
  );
}

function ElIdioma({
  idioma,
  cambiar,
  className,
}: {
  readonly idioma: IdiomaDeLaCarta;
  readonly cambiar: () => void;
  readonly className?: string;
}) {
  return (
    <button
      type="button"
      className={`idioma-bt ${className ?? ''}`}
      onClick={cambiar}
      aria-label={idioma === 'es' ? 'Read in English' : 'Leer en español'}
    >
      <span className={idioma === 'es' ? '' : 'no'}>ES</span> ·{' '}
      <span className={idioma === 'en' ? '' : 'no'}>EN</span>
    </button>
  );
}

/** El final de los cuatro: los botones, Para llevar y dónde está. */
function ElPie({ c }: { readonly c: ElContexto }) {
  const { botones, paraLlevar, local } = c.carta;
  const { t } = c;
  const lineaDeLlevar =
    paraLlevar === null
      ? null
      : [
          paraLlevar.envioCentimos === null
            ? null
            : paraLlevar.envioCentimos === 0
              ? t.envioGratis
              : t.envio(eurosCortos(paraLlevar.envioCentimos)),
          paraLlevar.pedidoMinimoCentimos === null || paraLlevar.pedidoMinimoCentimos === 0
            ? null
            : t.minimo(eurosCortos(paraLlevar.pedidoMinimoCentimos)),
        ].filter((x): x is string => x !== null);
  const hayBotones = botones.reservar !== null || botones.llamar !== null || botones.web !== null;
  return (
    <footer>
      {hayBotones && (
        <div className="pie">
          {botones.reservar !== null && <a href={botones.reservar}>{t.reservar}</a>}
          {botones.llamar !== null && (
            <a href={`tel:${botones.llamar.replace(/[^0-9+]/g, '')}`}>{t.llamar}</a>
          )}
          {botones.web !== null && (
            <a href={botones.web} target="_blank" rel="noreferrer">
              {t.web}
            </a>
          )}
        </div>
      )}
      {lineaDeLlevar !== null && (
        <p className="llevar-c">
          <b>{t.paraLlevar}</b>
          {lineaDeLlevar.map((l) => ` · ${l}`).join('')}
        </p>
      )}
      {local.direccion !== null && (
        <p className="donde">
          {local.direccion}
          {local.mapa !== null && (
            <>
              {' · '}
              <a href={local.mapa} target="_blank" rel="noreferrer">
                {t.comoLlegar}
              </a>
            </>
          )}
        </p>
      )}
      <p className="hecho-con">
        <a href={DIRECCION_DE_ESTOOK}>{t.hechaCon}</a>
      </p>
    </footer>
  );
}

/** El otro botón que flota: «Pedir para llevar», del color del local, que abre su tienda online (0265). */
function ElBotonDePedir({ c }: { readonly c: ElContexto }) {
  const { botones, local } = c.carta;
  // Una API de antes no lo manda.
  const pedir = (botones as Partial<typeof botones>).pedir ?? null;
  if (pedir === null) return null;
  const color = pedir.color ?? local.colorDeMarca ?? COLOR_DE_LA_TIENDA_DE_SERIE;
  return (
    <a
      className="pedir-llevar"
      href={elEnlaceDeLaTienda(pedir.direccion, 'qr')}
      style={{ background: color, color: elTextoSobreElColor(color) }}
    >
      <IconoParaLlevar size={18} />
      {c.t.pedir}
    </a>
  );
}

/** El botón que flota: «Alérgenos y dietas», con cuántas cosas filtra. */
function ElBotonDelFiltro({
  c,
  filtro,
  abrir,
}: {
  readonly c: ElContexto;
  readonly filtro: ElFiltroDeLaCarta;
  readonly abrir: () => void;
}) {
  if (!c.carta.botones.filtro) return null;
  const cuantos = cuantoFiltra(filtro);
  return (
    <button type="button" className="filtro" onClick={abrir}>
      <IconoFiltros size={16} />
      {c.t.filtro}
      {cuantos > 0 && <span className="cuantos">{cuantos}</span>}
    </button>
  );
}

const NINGUNA: readonly SeccionDeLaCartaOnline[] = [];

/** El nombre del menú en el idioma que se ve. */
function elNombreDelMenu(menu: MenuDeLaCartaOnline, c: ElContexto): string {
  return c.idioma === 'en' && menu.en !== null ? menu.en : menu.nombre;
}

/**
 * **La carta o el menú del día** (0195): encima de las categorías, dos botones. El menú no va mezclado
 * con la carta: es otra cosa, con su precio cerrado. Sin menú hoy (o apagado), no sale nada.
 */
function ElCambio({ c }: { readonly c: ElContexto }) {
  const { carta, t, menu } = c;
  if (carta.menus.length === 0) return null;
  return (
    <div className="cambio" role="tablist" aria-label={t.laCartaOElMenu}>
      <button
        type="button"
        role="tab"
        aria-selected={menu === null}
        className={menu === null ? 'si' : ''}
        onClick={() => {
          c.verMenu(null);
        }}
      >
        {t.laCarta}
      </button>
      {carta.menus.map((m) => (
        <button
          key={m.id}
          type="button"
          role="tab"
          aria-selected={menu?.id === m.id}
          className={menu?.id === m.id ? 'si' : ''}
          onClick={() => {
            c.verMenu(m.id);
          }}
        >
          {elNombreDelMenu(m, c)}
          {m.precioCentimos !== null && <small>{eurosCortos(m.precioCentimos)}</small>}
        </button>
      ))}
    </div>
  );
}

/** El menú del día: su nombre y su precio arriba, y cada parte con su título (Primeros, Segundos…). */
function ElMenuDelDia({ menu, c }: { readonly menu: MenuDeLaCartaOnline; readonly c: ElContexto }) {
  const { t, idioma } = c;
  const incluye =
    menu.entraPan && menu.entraCafe
      ? t.conPanYCafe
      : menu.entraPan
        ? t.conPan
        : menu.entraCafe
          ? t.conCafe
          : null;
  return (
    <section className="menu-dia" aria-label={elNombreDelMenu(menu, c)}>
      <header className="cab-m">
        <h2>{elNombreDelMenu(menu, c)}</h2>
        {menu.precioCentimos !== null && <b className="precio-m">{euros(menu.precioCentimos)}</b>}
        {incluye !== null && <small>{incluye}</small>}
      </header>
      {menu.partes.map((parte) => (
        <div key={parte.nombre} className="parte-m">
          <h3>{idioma === 'en' && parte.en !== null ? parte.en : parte.nombre}</h3>
          <ul>
            {parte.platos.map((p, i) => (
              <li key={`${p.nombre}-${String(i)}`} className={p.agotado ? 'agotado' : ''}>
                <span>{idioma === 'en' && p.en !== null ? p.en : p.nombre}</span>
                {p.suplementoCentimos > 0 && <em>+{euros(p.suplementoCentimos)}</em>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

// ═══ La pieza ═══════════════════════════════════════════════════════════════

export function LaCartaOnline({ carta, agotadosAhora = null, idioma = 'es' }: LaCartaOnlineProps) {
  const [lengua, setLengua] = useState<IdiomaDeLaCarta>(carta.idiomas ? idioma : 'es');
  const [filtro, setFiltro] = useState<ElFiltroDeLaCarta>(SIN_FILTRO);
  const [hojaDelFiltro, setHojaDelFiltro] = useState(false);
  const [abierto, setAbierto] = useState<PlatoDeLaCartaOnline | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  // Si el menú deja de enseñarse (se apaga, o ya no es su día), vuelve la carta.
  const menu = carta.menus.find((m) => m.id === menuId) ?? null;

  useEffect(() => {
    setLengua(carta.idiomas ? idioma : 'es');
  }, [carta.idiomas, idioma]);

  const t = TEXTOS[lengua];
  const ingles = lengua === 'en';

  const estaAgotado = (p: PlatoDeLaCartaOnline): boolean =>
    agotadosAhora === null ? p.agotado : agotadosAhora.has(p.id);

  // Lo que se ve: con el filtro puesto y sin lo que se acaba de agotar, si el local no lo enseña.
  const secciones = useMemo(
    () =>
      carta.secciones
        .map((s) => ({
          ...s,
          platos: s.platos.filter(
            (p) =>
              pasaElFiltro(p, filtro) &&
              (carta.agotados || !(agotadosAhora === null ? p.agotado : agotadosAhora.has(p.id))),
          ),
        }))
        .filter((s) => s.platos.length > 0),
    [carta, filtro, agotadosAhora],
  );

  const c: ElContexto = {
    t,
    idioma: lengua,
    carta,
    estaAgotado,
    abrir: setAbierto,
    nombre: (p) => (ingles && p.en !== null ? p.en.nombre : p.nombre),
    descripcion: (p) => (ingles && p.en !== null ? p.en.descripcion : p.descripcion),
    seccion: (s) => (ingles && s.en !== null ? s.en : s.nombre),
    menu,
    verMenu: setMenuId,
  };

  const cambiarIdioma = carta.idiomas
    ? () => {
        setLengua((l) => (l === 'es' ? 'en' : 'es'));
      }
    : null;

  const filtrado = cuantoFiltra(filtro) > 0;
  const cuerpo = (() => {
    const comun = { c, secciones: menu === null ? secciones : NINGUNA, cambiarIdioma, filtrado };
    switch (carta.diseno) {
      case 'desenfadada':
        return <Desenfadada {...comun} />;
      case 'clasica':
        return (
          <Clasica
            {...comun}
            abrirFiltro={() => {
              setHojaDelFiltro(true);
            }}
          />
        );
      case 'de_noche':
        return <DeNoche {...comun} />;
      default:
        return <ConFotos {...comun} />;
    }
  })();

  const letra = { desenfadada: 'a', con_fotos: 'b', clasica: 'c', de_noche: 'd' }[carta.diseno];

  return (
    <div
      className={`co co-${letra} ${carta.botones.pedir == null ? '' : 'con-pedir'}`}
      lang={lengua}
    >
      <div className="co-pagina">
        {cuerpo}
        {carta.diseno !== 'clasica' && menu === null && (
          <ElBotonDelFiltro
            c={c}
            filtro={filtro}
            abrir={() => {
              setHojaDelFiltro(true);
            }}
          />
        )}
        {carta.diseno === 'clasica' && filtrado && (
          <ElBotonDelFiltro
            c={c}
            filtro={filtro}
            abrir={() => {
              setHojaDelFiltro(true);
            }}
          />
        )}
        <ElBotonDePedir c={c} />
        <ElPie c={c} />
      </div>

      {hojaDelFiltro && (
        <LaHojaDelFiltro
          t={t}
          idioma={lengua}
          filtro={filtro}
          carta={carta}
          cerrar={(nuevo) => {
            setFiltro(nuevo);
            setHojaDelFiltro(false);
          }}
        />
      )}
      {abierto !== null && (
        <ElPlatoAbierto
          plato={abierto}
          c={c}
          cerrar={() => {
            setAbierto(null);
          }}
        />
      )}
    </div>
  );
}

interface DisenoProps {
  readonly c: ElContexto;
  readonly secciones: readonly SeccionDeLaCartaOnline[];
  readonly cambiarIdioma: (() => void) | null;
  readonly filtrado: boolean;
}

/** Las pastillas de las secciones: la que se lee, marcada; al tocar una, se va a ella. */
function useLasSecciones(secciones: readonly { readonly id: string }[]) {
  const [activa, setActiva] = useState<string | null>(secciones[0]?.id ?? null);
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const nodo = raiz.current;
    if (nodo === null || typeof IntersectionObserver === 'undefined') return;
    const pantalla = nodo.closest('.co-pantalla');
    const observador = new IntersectionObserver(
      (entradas) => {
        const vista = entradas
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        const id = vista?.target.getAttribute('data-seccion');
        if (id !== null && id !== undefined) setActiva(id);
      },
      { root: pantalla, rootMargin: '-20% 0px -60% 0px' },
    );
    nodo.querySelectorAll('[data-seccion]').forEach((s) => {
      observador.observe(s);
    });
    return () => {
      observador.disconnect();
    };
  }, [secciones]);
  const ir = (id: string) => {
    setActiva(id);
    raiz.current
      ?.querySelector(`[data-seccion="${id}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return { activa, ir, raiz };
}

function SinNada({ c }: { readonly c: ElContexto }) {
  return <p className="donde">{c.t.nadaConElFiltro}</p>;
}

// ═══ A · Desenfadada ════════════════════════════════════════════════════════

function Desenfadada({ c, secciones, cambiarIdioma }: DisenoProps) {
  const { carta, t, idioma } = c;
  const { local } = carta;
  const { activa, ir, raiz } = useLasSecciones(secciones);
  const hoy = comoEstaHoy(carta, t, false);
  return (
    <div ref={raiz}>
      <ElLogo logo={local.logo} nombre={local.nombre} clase="logo" />
      <h1>{local.nombre}</h1>
      {local.poblacion !== null && <p className="lema">{local.poblacion}</p>}
      <div className="datos">
        {hoy !== null && <span className={hoy.abierto ? 'abierto' : 'cerrado'}>● {hoy.texto}</span>}
        {local.valoracion !== null && (
          <span>{t.enGoogle(laValoracion(local.valoracion, idioma))}</span>
        )}
        {cambiarIdioma !== null && <ElIdioma idioma={idioma} cambiar={cambiarIdioma} />}
      </div>
      <ElCambio c={c} />
      {secciones.length > 1 && (
        <nav className="secs">
          {secciones.map((s) => (
            <button
              key={s.id}
              type="button"
              className={activa === s.id ? 'si' : ''}
              onClick={() => {
                ir(s.id);
              }}
            >
              {c.seccion(s)}
            </button>
          ))}
        </nav>
      )}
      {c.menu !== null && <ElMenuDelDia menu={c.menu} c={c} />}
      {secciones.length === 0 && c.menu === null && <SinNada c={c} />}
      {secciones.map((s, i) => {
        const Icono = EL_ICONO[s.icono];
        return (
          <section key={s.id} className="seccion" data-seccion={s.id}>
            <h5 className="titsec" style={etiqueta(i)}>
              <span>
                <Icono size={17} />
              </span>
              {c.seccion(s)}
            </h5>
            {s.platos.map((p) => {
              const agotado = c.estaAgotado(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`plato ${agotado ? 'agotado' : ''}`}
                  onClick={() => {
                    c.abrir(p);
                  }}
                >
                  <b>{c.nombre(p)}</b>
                  {c.descripcion(p) !== null && <small>{c.descripcion(p)}</small>}
                  {agotado ? (
                    <em className="agotado-pas">{t.agotado}</em>
                  ) : (
                    <span className="pre">{elPrecio(p.precioCentimos)}</span>
                  )}
                  <LosIconos plato={p} />
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

function etiqueta(i: number): CSSProperties {
  const [fondo, letra, giro] = ETIQUETAS[i % ETIQUETAS.length] ?? ETIQUETAS[0] ?? ['', '', ''];
  return { '--co-sec': fondo, '--co-sec-tx': letra, '--co-giro': giro } as CSSProperties;
}

// ═══ B · Con fotos ══════════════════════════════════════════════════════════

function LaFoto({
  plato,
  grande = false,
  icono,
}: {
  readonly plato: PlatoDeLaCartaOnline;
  readonly grande?: boolean;
  readonly icono?: ReactNode;
}) {
  const url = grande ? (plato.foto ?? plato.miniatura) : (plato.miniatura ?? plato.foto);
  return (
    <div
      className="foto-b"
      style={url === null ? undefined : { backgroundImage: `url("${url}")` }}
      aria-hidden
    >
      {url === null ? icono : null}
    </div>
  );
}

function ConFotos({ c, secciones, cambiarIdioma }: DisenoProps) {
  const { carta, t, idioma } = c;
  const { local } = carta;
  const sugerencias = secciones
    .flatMap((s) => s.platos)
    .filter((p) => p.recomendado && !c.estaAgotado(p));
  const pestanas = [
    ...(sugerencias.length > 0 ? [{ id: 'destacados', nombre: t.destacados }] : []),
    ...secciones.map((s) => ({ id: s.id, nombre: c.seccion(s) })),
  ];
  const { activa, ir, raiz } = useLasSecciones(pestanas);
  const hoy = comoEstaHoy(carta, t, true);
  const portada =
    sugerencias.find((p) => p.foto !== null) ??
    secciones.flatMap((s) => s.platos).find((p) => p.foto !== null);
  const linea = [
    hoy === null ? null : `${hoy.abierto ? '● ' : ''}${hoy.texto}`,
    local.valoracion === null ? null : `★ ${laValoracion(local.valoracion, idioma)}`,
  ]
    .filter((x) => x !== null)
    .join(' · ');
  return (
    <div ref={raiz}>
      <header
        className="heroe"
        style={portada?.foto ? { backgroundImage: `url("${portada.foto}")` } : undefined}
      >
        {cambiarIdioma !== null && <ElIdioma idioma={idioma} cambiar={cambiarIdioma} />}
        <h1>{local.nombre}</h1>
        {linea !== '' && <small>{linea}</small>}
      </header>
      <ElCambio c={c} />
      {pestanas.length > 1 && (
        <nav className="tabs">
          {pestanas.map((p) => (
            <button
              key={p.id}
              type="button"
              className={activa === p.id ? 'si' : ''}
              onClick={() => {
                ir(p.id);
              }}
            >
              {p.nombre}
            </button>
          ))}
        </nav>
      )}
      <div className="bloque">
        {sugerencias.length > 0 && (
          <section className="seccion" data-seccion="destacados">
            <h5>
              <IconoEstrella size={17} />
              {t.sugerencias}
            </h5>
            <div className="destacados">
              {sugerencias
                .slice(
                  0,
                  sugerencias.length > 1
                    ? Math.min(4, sugerencias.length - (sugerencias.length % 2))
                    : 1,
                )
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="dest"
                    onClick={() => {
                      c.abrir(p);
                    }}
                  >
                    <LaFoto plato={p} grande icono={<IconoEstrella size={26} />} />
                    <div>
                      <b>{c.nombre(p)}</b>
                      <em>{elPrecio(p.precioCentimos)}</em>
                    </div>
                  </button>
                ))}
            </div>
          </section>
        )}
        {c.menu !== null && <ElMenuDelDia menu={c.menu} c={c} />}
        {secciones.length === 0 && c.menu === null && <SinNada c={c} />}
        {secciones.map((s) => {
          const Icono = EL_ICONO[s.icono];
          return (
            <section key={s.id} className="seccion" data-seccion={s.id}>
              <h5>{c.seccion(s)}</h5>
              <div className="lista">
                {s.platos.map((p) => {
                  const agotado = c.estaAgotado(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`item ${agotado ? 'agotado' : ''}`}
                      onClick={() => {
                        c.abrir(p);
                      }}
                    >
                      <LaFoto plato={p} icono={<Icono size={26} />} />
                      <div>
                        <b>{c.nombre(p)}</b>
                        {c.descripcion(p) !== null && <small>{c.descripcion(p)}</small>}
                        <div className="abajo">
                          {agotado ? (
                            <em className="agotado-pas">{t.agotado}</em>
                          ) : (
                            <em>{elPrecio(p.precioCentimos)}</em>
                          )}
                          <LosIconos plato={p} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ═══ C · Clásica ════════════════════════════════════════════════════════════

function Clasica({
  c,
  secciones,
  cambiarIdioma,
  abrirFiltro,
}: DisenoProps & { readonly abrirFiltro: () => void }) {
  const { carta, t, idioma } = c;
  const comida = secciones.filter((s) => !(s.esBebida && esUnaBodega(s.platos)));
  const bodega = secciones.filter((s) => s.esBebida && esUnaBodega(s.platos));
  const Cabecera = ({ titulo }: { readonly titulo: string }) => (
    <div className="cab">
      <ElLogo
        logo={carta.local.logo}
        nombre={carta.local.nombre}
        clase="logo-c"
        iniciales={false}
      />
      <h1 className="marca-c">{carta.local.nombre}</h1>
      <div className="orn">
        <i />
      </div>
      <h4>{titulo}</h4>
    </div>
  );
  return (
    <div>
      <Cabecera titulo={c.menu === null ? t.carta : elNombreDelMenu(c.menu, c)} />
      {(cambiarIdioma !== null || carta.botones.filtro) && (
        <div className="idi" style={{ marginTop: -8, marginBottom: 16 }}>
          {cambiarIdioma !== null && (
            <>
              <button
                type="button"
                className={idioma === 'es' ? 'si' : ''}
                onClick={idioma === 'es' ? undefined : cambiarIdioma}
              >
                ESPAÑOL
              </button>
              <span>·</span>
              <button
                type="button"
                className={idioma === 'en' ? 'si' : ''}
                onClick={idioma === 'en' ? undefined : cambiarIdioma}
              >
                ENGLISH
              </button>
            </>
          )}
          {cambiarIdioma !== null && carta.botones.filtro && <span>·</span>}
          {carta.botones.filtro && (
            <button type="button" onClick={abrirFiltro}>
              {t.alergenos}
            </button>
          )}
        </div>
      )}
      <ElCambio c={c} />
      {c.menu !== null && <ElMenuDelDia menu={c.menu} c={c} />}
      {secciones.length === 0 && c.menu === null && <SinNada c={c} />}
      {comida.map((s) => (
        <section key={s.id}>
          <h5>{c.seccion(s)}</h5>
          {s.platos.map((p) => {
            const agotado = c.estaAgotado(p);
            return (
              <button
                key={p.id}
                type="button"
                className={`pl ${agotado ? 'agotado' : ''}`}
                style={{ display: 'block', width: '100%', textAlign: 'left' }}
                onClick={() => {
                  c.abrir(p);
                }}
              >
                <div className="linea-c">
                  {c.nombre(p)}
                  <i />
                  <em>
                    {agotado ? t.agotado : p.precioCentimos === null ? '' : cifra(p.precioCentimos)}
                  </em>
                </div>
                {(c.descripcion(p) !== null || p.alergenos.length > 0) && (
                  <small>
                    {c.descripcion(p)}
                    <LosIconos plato={p} />
                  </small>
                )}
              </button>
            );
          })}
        </section>
      ))}
      {bodega.length > 0 && (
        <div className="bodega">
          <Cabecera titulo={t.bodega} />
          {bodega.map((s) => (
            <section key={s.id}>
              <h5>{c.seccion(s)}</h5>
              <div className="vino cab-v">
                <span />
                <span>{t.copa}</span>
                <span>{t.botella}</span>
              </div>
              {laBodega(s.platos).map((f) => {
                const uno = f.botella ?? f.copa;
                const agotado = uno !== null && c.estaAgotado(uno);
                return (
                  <button
                    key={f.clave}
                    type="button"
                    className={`vino ${agotado ? 'agotado' : ''}`}
                    style={{ width: '100%', textAlign: 'left' }}
                    onClick={() => {
                      if (uno !== null) c.abrir(uno);
                    }}
                  >
                    <span>
                      {idioma === 'en' && f.en !== null ? f.en.nombre : f.nombre}
                      {(idioma === 'en' && f.en !== null ? f.en.descripcion : f.descripcion) !==
                        null && (
                        <small>
                          {idioma === 'en' && f.en !== null ? f.en.descripcion : f.descripcion}
                        </small>
                      )}
                    </span>
                    <span>
                      {f.copa?.precioCentimos == null ? '—' : cifra(f.copa.precioCentimos)}
                    </span>
                    <span>
                      {f.botella?.precioCentimos == null ? '—' : cifra(f.botella.precioCentimos)}
                    </span>
                  </button>
                );
              })}
            </section>
          ))}
        </div>
      )}
      <div className="pie-c">{t.preciosIva}</div>
    </div>
  );
}

// ═══ D · De noche ═══════════════════════════════════════════════════════════

function DeNoche({ c, secciones, cambiarIdioma }: DisenoProps) {
  const { carta, t, idioma } = c;
  const { local } = carta;
  // De noche, lo de beber va delante (su maqueta: «las copas, lo primero»).
  const enOrden = [...secciones.filter((s) => s.esBebida), ...secciones.filter((s) => !s.esBebida)];
  const { activa, ir, raiz } = useLasSecciones(enOrden);
  const hoy = comoEstaHoy(carta, t, true);
  const titulo =
    c.menu !== null
      ? elNombreDelMenu(c.menu, c)
      : enOrden[0]?.esBebida === true
        ? t.paraBeber
        : t.laCarta;
  return (
    <div ref={raiz}>
      <header className="cab-d">
        <ElLogo logo={local.logo} nombre={local.nombre} clase="lg" />
        <div>
          <h1>{local.nombre}</h1>
          {hoy !== null && (
            <small>
              {hoy.abierto ? '● ' : ''}
              {hoy.texto}
            </small>
          )}
        </div>
        {cambiarIdioma !== null && <ElIdioma idioma={idioma} cambiar={cambiarIdioma} />}
      </header>
      <div className="titulo-d">{titulo}</div>
      <ElCambio c={c} />
      {enOrden.length > 1 && (
        <nav className="chips-d">
          {enOrden.map((s) => (
            <button
              key={s.id}
              type="button"
              className={activa === s.id ? 'si' : ''}
              onClick={() => {
                ir(s.id);
              }}
            >
              {c.seccion(s)}
            </button>
          ))}
        </nav>
      )}
      {c.menu !== null && <ElMenuDelDia menu={c.menu} c={c} />}
      {enOrden.length === 0 && c.menu === null && <SinNada c={c} />}
      {enOrden.map((s, i) => {
        const elMas = s.platos.find((p) => p.masPedido && !c.estaAgotado(p));
        return (
          <section key={s.id} className="seccion" data-seccion={s.id}>
            {i > 0 && <h5>{c.seccion(s)}</h5>}
            {s.platos.map((p) => {
              const agotado = c.estaAgotado(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`cc ${p === elMas ? 'top' : ''} ${agotado ? 'agotado' : ''}`}
                  style={{ width: '100%', textAlign: 'left' }}
                  onClick={() => {
                    c.abrir(p);
                  }}
                >
                  <b>
                    {c.nombre(p)}
                    <LosIconos plato={p} />
                  </b>
                  {c.descripcion(p) !== null && <small>{c.descripcion(p)}</small>}
                  {agotado ? (
                    <em>
                      <span className="agotado-pas">{t.agotado}</span>
                    </em>
                  ) : (
                    <em>{elPrecio(p.precioCentimos)}</em>
                  )}
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

// ═══ El plato abierto ═══════════════════════════════════════════════════════

function ElPlatoAbierto({
  plato,
  c,
  cerrar,
}: {
  readonly plato: PlatoDeLaCartaOnline;
  readonly c: ElContexto;
  readonly cerrar: () => void;
}) {
  const { t, idioma } = c;
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [cerrar]);
  const agotado = c.estaAgotado(plato);
  const hayFoto = plato.foto !== null || plato.miniatura !== null;
  // Con foto, a pantalla completa (la maqueta); sin foto, una hoja desde abajo, sin hueco vacío.
  return (
    <>
      {!hayFoto && <div className="velo" onClick={cerrar} aria-hidden />}
      <div
        className={`detalle ${hayFoto ? '' : 'sin-foto'}`}
        role="dialog"
        aria-modal="true"
        aria-label={c.nombre(plato)}
      >
        <button type="button" className="cerrar-b" onClick={cerrar} aria-label={t.cerrar}>
          <IconoCerrar size={17} />
        </button>
        {hayFoto && <LaFoto plato={plato} grande />}
        <div className="hoja-b">
          {plato.recomendado && (
            <span className="rec">
              <IconoEstrella size={13} />
              {t.sugerencia}
            </span>
          )}
          <h4>{c.nombre(plato)}</h4>
          {c.descripcion(plato) !== null && <p>{c.descripcion(plato)}</p>}
          {c.carta.alergenos && (
            <div className="algs">
              {plato.distintivos.map((d: Distintivo) => {
                const Icono = d === 'vegano' ? IconoVegano : IconoVegetariano;
                return (
                  <span key={d}>
                    <Icono size={15} />
                    {d === 'vegano' ? t.vegano : t.vegetariano}
                  </span>
                );
              })}
              {plato.picante > 0 && (
                <span>
                  <IconoPicante size={15} />
                  {t.picante}
                </span>
              )}
              {plato.alergenos.map((a) => {
                const Icono = ICONO_DEL_ALERGENO[a];
                return (
                  <span key={a}>
                    {Icono !== undefined && <Icono size={15} />}
                    {idioma === 'en'
                      ? NOMBRE_DEL_ALERGENO_EN_INGLES[a]
                      : NOMBRE_CORTO_DEL_ALERGENO[a]}
                  </span>
                );
              })}
              {plato.alergenos.length === 0 && <p style={{ margin: 0 }}>{t.sinAlergenos}</p>}
            </div>
          )}
          <div className="precio-g">
            <small>{t.ivaIncluido}</small>
            {agotado ? (
              <span className="agotado-pas">{t.agotado}</span>
            ) : (
              <b>{elPrecio(plato.precioCentimos)}</b>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ═══ El filtro de alérgenos y dietas ════════════════════════════════════════

function LaHojaDelFiltro({
  t,
  idioma,
  filtro,
  carta,
  cerrar,
}: {
  readonly t: Textos;
  readonly idioma: IdiomaDeLaCarta;
  readonly filtro: ElFiltroDeLaCarta;
  readonly carta: LaCartaOnlineQueSeEnsena;
  readonly cerrar: (filtro: ElFiltroDeLaCarta) => void;
}) {
  const [borrador, setBorrador] = useState<ElFiltroDeLaCarta>(filtro);
  const cuantos = carta.secciones
    .flatMap((s) => s.platos)
    .filter((p) => pasaElFiltro(p, borrador)).length;
  const conmutar = (a: Alergeno) => {
    setBorrador((f) => ({
      ...f,
      sin: f.sin.includes(a) ? f.sin.filter((x) => x !== a) : [...f.sin, a],
    }));
  };
  return (
    <>
      <div
        className="velo"
        onClick={() => {
          cerrar(filtro);
        }}
        aria-hidden
      />
      <div className="hoja-filtro" role="dialog" aria-modal="true" aria-label={t.filtroTitulo}>
        <h4>{t.filtroTitulo}</h4>
        <p>
          {t.filtroFrase} {t.filtroAviso}
        </p>
        <h5>{t.dieta}</h5>
        <div className="chips">
          {(['vegetariano', 'vegano'] as const).map((d) => {
            const Icono = d === 'vegano' ? IconoVegano : IconoVegetariano;
            return (
              <button
                key={d}
                type="button"
                className="chip"
                aria-pressed={borrador.dieta === d}
                onClick={() => {
                  setBorrador((f) => ({ ...f, dieta: f.dieta === d ? null : d }));
                }}
              >
                <Icono size={16} />
                {d === 'vegano' ? t.vegano : t.vegetariano}
              </button>
            );
          })}
        </div>
        <h5>{t.sinEsto}…</h5>
        <div className="chips">
          {ALERGENOS.map((a) => {
            const Icono = ICONO_DEL_ALERGENO[a];
            return (
              <button
                key={a}
                type="button"
                className="chip"
                aria-pressed={borrador.sin.includes(a)}
                onClick={() => {
                  conmutar(a);
                }}
              >
                {Icono !== undefined && <Icono size={16} />}
                {idioma === 'en' ? NOMBRE_DEL_ALERGENO_EN_INGLES[a] : NOMBRE_CORTO_DEL_ALERGENO[a]}
              </button>
            );
          })}
        </div>
        <div className="acciones">
          <button
            type="button"
            onClick={() => {
              cerrar(SIN_FILTRO);
            }}
          >
            {t.quitar}
          </button>
          <button
            type="button"
            className="principal"
            onClick={() => {
              cerrar(borrador);
            }}
          >
            {t.ver(cuantos)}
          </button>
        </div>
      </div>
    </>
  );
}

// ═══ La que subiste ═════════════════════════════════════════════════════════

/**
 * **La carta que subió el local** (la escena «La que subiste» de la maqueta): su logo, su nombre, su
 * valoración, las páginas a todo el ancho y los botones de abajo. Con la carta subida no hay filtro:
 * los alérgenos se preguntan al personal.
 */
export function LaCartaSubida({
  carta,
  idioma = 'es',
}: {
  readonly carta: LaCartaOnlineQueSeEnsena;
  readonly idioma?: IdiomaDeLaCarta;
}) {
  const lengua: IdiomaDeLaCarta = carta.idiomas ? idioma : 'es';
  const t = TEXTOS[lengua];
  const { local } = carta;
  const c: ElContexto = {
    t,
    idioma: lengua,
    carta,
    estaAgotado: (p) => p.agotado,
    abrir: () => undefined,
    nombre: (p) => p.nombre,
    descripcion: (p) => p.descripcion,
    seccion: (s) => s.nombre,
    menu: null,
    verMenu: () => undefined,
  };
  return (
    <div className="co co-s" lang={lengua}>
      <div className="co-pagina">
        <ElLogo logo={local.logo} nombre={local.nombre} clase="lg" />
        <h1>{local.nombre}</h1>
        {local.valoracion !== null && (
          <p className="val">
            {lengua === 'es'
              ? `★ ${laValoracion(local.valoracion, lengua)} de 5 en Google`
              : `★ ${laValoracion(local.valoracion, lengua)} out of 5 on Google`}
          </p>
        )}
        <div className="hojas-s">
          {carta.paginas.map((pagina, i) => (
            <img
              key={pagina}
              src={pagina}
              alt={
                lengua === 'es'
                  ? `La carta, página ${String(i + 1)} de ${String(carta.paginas.length)}`
                  : `Menu, page ${String(i + 1)} of ${String(carta.paginas.length)}`
              }
              loading={i === 0 ? 'eager' : 'lazy'}
            />
          ))}
        </div>
        <p className="aviso-alg">
          {lengua === 'es'
            ? 'Pregunta al personal por los alérgenos de cada plato.'
            : 'Please ask our staff about the allergens in each dish.'}
        </p>
        <ElBotonDePedir c={c} />
        <ElPie c={c} />
      </div>
    </div>
  );
}
