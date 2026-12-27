import { crearCliente } from '@estook/cliente-api';
import { conLaLlegada, elDescuentoEnPalabras } from '@estook/dominio';
import { laLlegadaDeAqui } from '../laLlegada.ts';

/**
 * Lo que la web hacía y sigue haciendo (0042, A3 · 0076, A4 · 0077), ahora sobre la web nueva
 * (0174): el código del vendedor viaja en cada enlace, y la portada anuncia la oferta de
 * prueba y el descuento del vendedor cuando los hay.
 */

const API = (import.meta.env['VITE_API_URL'] as string | undefined) ?? '';

/**
 * El código del vendedor y las marcas de campaña, en cada enlace de la web y de la app.
 * Viajan en la dirección y no se guardan en el navegador (ver `laLlegada.ts`).
 */
export function llevarLaLlegada(): void {
  const llegada = laLlegadaDeAqui();
  for (const enlace of document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) {
    const destino = enlace.getAttribute('href');
    if (destino === null || destino.startsWith('//')) continue;
    // Un salto dentro de la misma página no lo necesita.
    if (destino.startsWith('/#') && location.pathname === '/') continue;
    enlace.setAttribute('href', conLaLlegada(destino, llegada));
  }
}

/**
 * La oferta de prueba (admin › Oferta) y, si se llega con el código de un vendedor, lo que da.
 * Si la API no contesta, no se anuncia nada y la portada se queda como está.
 */
export function anunciarLaOferta(): void {
  if (API === '') return;
  const aviso = document.querySelector<HTMLElement>('[data-oferta]');
  if (aviso === null) return;
  const llegada = laLlegadaDeAqui();
  const api = crearCliente({ base: API });

  let prueba: string | null = null;
  let descuento: string | null = null;
  const pintar = () => {
    const partes = [prueba, descuento].filter((p): p is string => p !== null);
    if (partes.length === 0) return;
    aviso.textContent = partes.join(' · ');
    aviso.hidden = false;
  };

  void api
    .consultar<{ oferta: { activa: boolean; dias: number } }>('como_se_entra')
    .then((respuesta) => {
      if (!respuesta.ok || !respuesta.datos.oferta.activa) return;
      prueba = `Prueba ${String(respuesta.datos.oferta.dias)} días gratis`;
      // Con la prueba encendida, el botón lo dice (como en la portada de antes).
      for (const boton of document.querySelectorAll<HTMLElement>('[data-empezar]')) {
        const flecha = boton.querySelector('.flecha');
        boton.textContent = 'Empezar la prueba ';
        if (flecha !== null) boton.append(flecha);
      }
      pintar();
    });

  if (llegada.codigo !== undefined) {
    // Una visita más a ese enlace (A4 · 0077, 3B): solo un número por código y día.
    void api.ejecutar('contar_la_visita', { codigo: llegada.codigo });
    void api
      .consultar<{ codigo: string; descuento: number }>('el_codigo_de_vendedor', {
        codigo: llegada.codigo,
      })
      .then((respuesta) => {
        if (!respuesta.ok) return;
        const enPalabras = elDescuentoEnPalabras(respuesta.datos.descuento);
        if (enPalabras === null) return;
        descuento = `Con ${respuesta.datos.codigo}: ${enPalabras.charAt(0).toLowerCase()}${enPalabras.slice(1)}`;
        pintar();
      });
  }
}

/**
 * Enciende los planes que ya se pueden contratar (0232). La web se publica sola al fusionar y la API la
 * despliega Richi: hasta que ella lo diga, Gestión sale como «Próximamente» y su botón no lleva a pagar.
 */
export function abrirLosPlanes(): void {
  if (API === '' || document.querySelector('[data-plan]') === null) return;
  void crearCliente({ base: API })
    .consultar<{ seContratan?: readonly string[] }>('como_se_entra')
    .then((respuesta) => {
      if (!respuesta.ok) return;
      for (const codigo of respuesta.datos.seContratan ?? []) {
        for (const deEse of document.querySelectorAll<HTMLElement>(`[data-plan="${codigo}"]`)) {
          abrirUno(deEse);
        }
      }
    });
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
  boton.href = conLaLlegada('/app/#/crear-cuenta', laLlegadaDeAqui());
  boton.tabIndex = plan.getAttribute('aria-hidden') === 'true' ? -1 : 0;
  boton.textContent = `Empezar con ${plan.querySelector('.nombre')?.textContent ?? ''}`;
}
