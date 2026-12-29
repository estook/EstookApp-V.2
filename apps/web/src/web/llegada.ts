import { crearCliente } from '@estook/cliente-api';
import {
  PLANES,
  conLaLlegada,
  elPrecioConOferta,
  elPrecioEnLetra,
  enMinuscula,
  laNotaDelPrecio,
  laOfertaEnPalabras,
  losEscalonesDelGeneral,
  type DescuentoGeneral,
  type LlegadaDelEnlace,
  type Oferta,
  type PrecioConOferta,
} from '@estook/dominio';
import { laLlegadaDeAqui } from '../laLlegada.ts';

/**
 * Lo que la web hacía y sigue haciendo (0042, A3 · 0076, A4 · 0077), ahora sobre la web nueva
 * (0174): el código del vendedor viaja en cada enlace, y la portada anuncia la oferta de
 * prueba y el descuento del vendedor cuando los hay. Desde la 0247, el descuento para todos sale en
 * todos los precios.
 */

const API = (import.meta.env['VITE_API_URL'] as string | undefined) ?? '';

/** Lo que hace falta de `como_se_entra`. Lo que no dice, es de una API de antes. */
interface ComoSeEntra {
  readonly oferta: { readonly activa: boolean; readonly dias: number };
  readonly seContratan?: readonly string[];
  readonly descuentoGeneral?: DescuentoGeneral | null;
}

const api = API === '' ? null : crearCliente({ base: API });
let laPregunta: Promise<ComoSeEntra | null> | undefined;
/** Una sola pregunta por página. Si la API no contesta, nulo: no se anuncia nada y todo se queda igual. */
const comoSeEntra = (): Promise<ComoSeEntra | null> =>
  (laPregunta ??=
    api === null
      ? Promise.resolve(null)
      : api
          .consultar<ComoSeEntra>('como_se_entra')
          .then((respuesta) => (respuesta.ok ? respuesta.datos : null)));

/** Lo que llevan los enlaces: lo de la llegada, y que esta visita ya se cuenta aquí. */
function loQueLlevan(): LlegadaDelEnlace {
  const llegada = laLlegadaDeAqui();
  return api === null || llegada.codigo === undefined ? llegada : { ...llegada, contada: true };
}

/**
 * El código del vendedor y las marcas de campaña, en cada enlace de la web y de la app.
 * Viajan en la dirección y no se guardan en el navegador (ver `laLlegada.ts`).
 */
export function llevarLaLlegada(): void {
  const llegada = laLlegadaDeAqui();
  if (api !== null && llegada.codigo !== undefined && llegada.contada !== true) {
    // Una visita más a ese enlace (A4 · 0077, 3B): solo un número por código y día. Una vez, aunque
    // después vaya de una página a otra o a la app (0247).
    void api.ejecutar('contar_la_visita', { codigo: llegada.codigo });
  }
  const lleva = loQueLlevan();
  for (const enlace of document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) {
    const destino = enlace.getAttribute('href');
    if (destino === null || destino.startsWith('//')) continue;
    // Un salto dentro de la misma página no lo necesita.
    if (destino.startsWith('/#') && location.pathname === '/') continue;
    enlace.setAttribute('href', conLaLlegada(destino, lleva));
  }
}

const enPalabras = (g: DescuentoGeneral) =>
  laOfertaEnPalabras({ tipo: 'fijo', escalones: losEscalonesDelGeneral(g), dias: null });

/**
 * La oferta de prueba y el descuento para todos (admin › Oferta general) y, si se llega con el código de
 * un vendedor, lo que da el código. Las dos no se suman: se anuncia la suya.
 */
export function anunciarLaOferta(): void {
  const aviso = document.querySelector<HTMLElement>('[data-oferta]');
  if (api === null || aviso === null) return;
  const { codigo } = laLlegadaDeAqui();

  let prueba: string | null = null;
  let general: string | null = null;
  let deSuCodigo: string | null = null;
  const pintar = () => {
    const partes = [prueba, deSuCodigo ?? general].filter((p): p is string => p !== null);
    if (partes.length === 0) return;
    aviso.textContent = partes.join(' · ');
    aviso.hidden = false;
  };

  void comoSeEntra().then((como) => {
    if (como === null) return;
    if (como.descuentoGeneral != null) general = enPalabras(como.descuentoGeneral);
    if (como.oferta.activa) {
      prueba = `Prueba ${String(como.oferta.dias)} días gratis`;
      // Con la prueba encendida, el botón lo dice (como en la portada de antes).
      for (const boton of document.querySelectorAll<HTMLElement>('[data-empezar]')) {
        const flecha = boton.querySelector('.flecha');
        boton.textContent = 'Empezar la prueba ';
        if (flecha !== null) boton.append(flecha);
      }
    }
    pintar();
  });

  if (codigo !== undefined) {
    void api
      .consultar<{ codigo: string; oferta?: Oferta }>('el_codigo_de_vendedor', { codigo })
      .then((respuesta) => {
        if (!respuesta.ok) return;
        const { oferta } = respuesta.datos;
        if (oferta === undefined || oferta.tipo === 'sin') return;
        deSuCodigo = `Con ${respuesta.datos.codigo}: ${enMinuscula(laOfertaEnPalabras(oferta))}`;
        pintar();
      });
  }
}

/**
 * Enciende los planes que ya se pueden contratar (0232). La web se publica sola al fusionar y la API la
 * despliega Richi: hasta que ella lo diga, Gestión sale como «Próximamente» y su botón no lleva a pagar.
 */
export function abrirLosPlanes(): void {
  if (document.querySelector('[data-plan]') === null) return;
  void comoSeEntra().then((como) => {
    for (const codigo of como?.seContratan ?? []) {
      for (const deEse of document.querySelectorAll<HTMLElement>(`[data-plan="${codigo}"]`)) {
        abrirUno(deEse);
      }
    }
  });
}

// ── El descuento para todos, en cada precio (0245, 0247) ─────────────────────

const DIA_Y_MES = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** Rebaja los precios del carrusel y de la tabla, con el normal tachado y lo que viene después. */
export function rebajarLosPrecios(): void {
  if (document.querySelector('[data-carrusel], .tarjeta-plan') === null) return;
  void comoSeEntra().then((como) => {
    const g = como?.descuentoGeneral ?? null;
    if (g === null) return;
    const escalones = losEscalonesDelGeneral(g);
    const deEse = (codigo: string | undefined) => {
      const plan = PLANES.find((p) => p.codigo === codigo);
      if (plan === undefined) return null;
      return {
        mes: elPrecioConOferta(escalones, plan.codigo, 'mes', plan.alMesPorLocal),
        ano: elPrecioConOferta(escalones, plan.codigo, 'ano', plan.alAnoPorLocal ?? 0),
      };
    };

    for (const aviso of document.querySelectorAll<HTMLElement>('[data-oferta-general]')) {
      aviso.textContent = `${enPalabras(g)}${
        g.hasta === null ? '' : ` · hasta el ${DIA_Y_MES.format(new Date(g.hasta))}`
      }`;
      aviso.hidden = false;
    }
    for (const tarjeta of document.querySelectorAll<HTMLElement>('.tarjeta-plan')) {
      const precio = deEse(tarjeta.dataset['plan']);
      if (precio !== null) rebajarLaTarjeta(tarjeta, precio);
    }
    for (const celda of document.querySelectorAll<HTMLElement>('td[data-precio]')) {
      const precio = deEse(celda.dataset['precio']);
      const cada = celda.dataset['cada'] === 'ano' ? 'ano' : 'mes';
      const suyo = precio?.[cada];
      if (suyo?.antes == null) continue;
      const tachado = document.createElement('s');
      tachado.textContent = `${elPrecioEnLetra(suyo.antes)} €`;
      const ahora = document.createElement('b');
      ahora.textContent = `${elPrecioEnLetra(suyo.precio)} €`;
      const nota = document.createElement('small');
      nota.textContent = laNotaDelPrecio(suyo, cada, null);
      celda.replaceChildren(tachado, ahora, nota);
    }
    // La tarjeta ha crecido una línea: el carrusel vuelve a medir su sitio.
    window.dispatchEvent(new Event('resize'));
  });
}

/** Lo que se ve al mes y al año va escrito en la tarjeta: el botón de «Al mes / Al año» lo cambia. */
function rebajarLaTarjeta(
  tarjeta: HTMLElement,
  precio: { readonly mes: PrecioConOferta; readonly ano: PrecioConOferta },
): void {
  const cifra = tarjeta.querySelector<HTMLElement>('.precio strong');
  const nota = tarjeta.querySelector<HTMLElement>('.nota[data-nota-mes]');
  if (cifra === null || nota === null) return;
  const tachado = document.createElement('s');
  const cual =
    document.querySelector<HTMLElement>('[data-periodo][aria-pressed="true"]')?.dataset[
      'periodo'
    ] === 'ano'
      ? 'ano'
      : 'mes';
  for (const cada of ['mes', 'ano'] as const) {
    const suyo = precio[cada];
    tachado.dataset[cada] = suyo.antes === null ? '' : `${elPrecioEnLetra(suyo.antes)} €`;
    if (suyo.antes === null) continue;
    cifra.dataset[cada] = String(suyo.precio / 100);
    nota.dataset[cada === 'mes' ? 'notaMes' : 'notaAno'] = `${laNotaDelPrecio(suyo, cada, null)}${
      suyo.despues.length === 0 ? '' : ', sin IVA.'
    }`;
  }
  tachado.textContent = tachado.dataset[cual] ?? '';
  cifra.textContent = elPrecioEnLetra(precio[cual].precio);
  nota.textContent = nota.dataset[cual === 'mes' ? 'notaMes' : 'notaAno'] ?? '';
  cifra.parentElement?.append(tachado);
  cifra.parentElement?.classList.toggle('con-descuento', precio[cual].antes !== null);
}

/** Su tarjeta del carrusel, o su columna de la tabla. */
function abrirUno(plan: HTMLElement): void {
  const comoEsta = plan.querySelector<HTMLElement>('.chapita, [data-como-esta]');
  if (comoEsta !== null) comoEsta.textContent = 'Disponible';
  comoEsta?.classList.toggle('viva', comoEsta.classList.contains('chapita'));
  const boton = plan.querySelector<HTMLAnchorElement>('a.boton[aria-disabled]');
  if (boton === null) return;
  boton.removeAttribute('aria-disabled');
  boton.className = 'boton principal';
  boton.href = conLaLlegada('/app/#/crear-cuenta', loQueLlevan());
  boton.tabIndex = plan.getAttribute('aria-hidden') === 'true' ? -1 : 0;
  boton.textContent = `Empezar con ${plan.querySelector('.nombre')?.textContent ?? ''}`;
}
