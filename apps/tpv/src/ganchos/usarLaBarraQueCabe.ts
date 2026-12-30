import { useLayoutEffect, useRef } from 'react';

/**
 * **Que la barra de arriba quepa en una fila con cualquier letra** (la entrega 4, 0162): mide y, si
 * no cabe, quita por orden lo que ya se ve de otra forma —el nombre junto a las iniciales, el título
 * junto al símbolo, los dibujos de los sitios y la palabra «Fichar» junto a su reloj—, nunca un
 * botón. Lo quitado se marca en la barra (`data-sin-nombre`…) y cada cosa se esconde con su
 * `group-data-[…]/barra:hidden`. Vuelve a medir al cambiar el tamaño o la letra.
 *
 * **El título del móvil** («Cómo va la caja») no se corta con «…»: si no cabe, se hace algo más pequeño
 * (`data-titulo-pequeno`); si aún no cabe, va en dos líneas enteras (`data-titulo-en-dos`), y si una
 * palabra sigue sin caber (con «Abrir caja» al lado queda muy poco sitio), más pequeño todavía
 * (`data-titulo-menor`). Y si ni así (un iPhone de 320 px con «Abrir caja» no le deja ni un píxel), **el
 * título no se pone** (`data-titulo-fuera`), como el título junto al símbolo en la tablet: dónde se está
 * ya lo dice la barra de abajo. Cortado, nunca. **Se vuelve a medir al cambiar el texto**: el título cambia con la pantalla
 * y la barra no cambia de tamaño, así que sin esto salía «Para» en vez de «Para llevar» (12-dic).
 */
const LO_QUE_SE_QUITA = [
  'sinNombre',
  'sinTitulo',
  'sinIconos',
  'sinFichar',
  // En el móvil, con «Abrir caja» al lado (0253): «+ Pedido» se queda en el «+», y luego el símbolo.
  'sinPalabra',
  'sinSimbolo',
] as const;
const EL_ATRIBUTO: Readonly<Record<(typeof LO_QUE_SE_QUITA)[number], string>> = {
  sinNombre: 'data-sin-nombre',
  sinTitulo: 'data-sin-titulo',
  sinIconos: 'data-sin-iconos',
  sinFichar: 'data-sin-fichar',
  sinPalabra: 'data-sin-palabra',
  sinSimbolo: 'data-sin-simbolo',
};

/** De más grande a más pequeño: cada paso se pone solo si con el anterior el título no cabe. */
const LOS_TAMANOS_DEL_TITULO = [
  'data-titulo-pequeno',
  'data-titulo-en-dos',
  'data-titulo-menor',
  'data-titulo-fuera',
];

export function usarLaBarraQueCabe() {
  const cabecera = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const h = cabecera.current;
    if (h === null) return;
    const elTituloNoCabe = () => {
      const t = h.querySelector<HTMLElement>('[data-titulo-del-movil]');
      return (
        t !== null &&
        t.offsetParent !== null &&
        (t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1)
      );
    };
    const medirElTitulo = () => {
      for (const a of LOS_TAMANOS_DEL_TITULO) h.removeAttribute(a);
      for (const a of LOS_TAMANOS_DEL_TITULO) {
        if (!elTituloNoCabe()) return;
        h.setAttribute(a, '');
        // Los dos tamaños, nunca a la vez: así no depende de cuál escriba antes el CSS.
        if (a === 'data-titulo-menor') h.removeAttribute('data-titulo-pequeno');
      }
    };
    const medir = () => {
      medirElTitulo();
      for (let n = 0; n <= LO_QUE_SE_QUITA.length; n++) {
        LO_QUE_SE_QUITA.forEach((paso, i) => {
          if (i < n) h.setAttribute(EL_ATRIBUTO[paso], '');
          else h.removeAttribute(EL_ATRIBUTO[paso]);
        });
        if (h.scrollWidth <= h.clientWidth + 1) return;
      }
    };
    medir();
    // La letra de la marca puede llegar después de medir: entonces, otra vez.
    void document.fonts.ready.then(medir);
    const tamano = new ResizeObserver(medir);
    tamano.observe(h);
    const letra = new MutationObserver(medir);
    letra.observe(document.documentElement, { attributes: true, attributeFilter: ['data-letra'] });
    // Lo que hay dentro (el título de cada pantalla, «Abrir caja» o no): sin mirar los atributos,
    // que son los que pone `medir`, para no medir sin fin.
    const dentro = new MutationObserver(medir);
    dentro.observe(h, { childList: true, subtree: true, characterData: true });
    return () => {
      tamano.disconnect();
      letra.disconnect();
      dentro.disconnect();
    };
  }, []);
  return cabecera;
}
