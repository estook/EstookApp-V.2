import { useLayoutEffect, useRef } from 'react';

/**
 * **Que la barra de arriba quepa en una fila con cualquier letra** (la entrega 4, 0162): mide y, si
 * no cabe, quita por orden lo que ya se ve de otra forma —el nombre junto a las iniciales, el título
 * junto al símbolo, los dibujos de los sitios y la palabra «Fichar» junto a su reloj—, nunca un
 * botón. Lo quitado se marca en la barra (`data-sin-nombre`…) y cada cosa se esconde con su
 * `group-data-[…]/barra:hidden`. Vuelve a medir al cambiar el tamaño o la letra.
 *
 * **El título del móvil** («Cómo va la caja») no se corta con «…»: si no cabe, se hace algo más pequeño
 * (`data-titulo-pequeno`) y, si aún no cabe, va en dos líneas enteras (`data-titulo-en-dos`).
 */
const LO_QUE_SE_QUITA = ['sinNombre', 'sinTitulo', 'sinIconos', 'sinFichar'] as const;
const EL_ATRIBUTO: Readonly<Record<(typeof LO_QUE_SE_QUITA)[number], string>> = {
  sinNombre: 'data-sin-nombre',
  sinTitulo: 'data-sin-titulo',
  sinIconos: 'data-sin-iconos',
  sinFichar: 'data-sin-fichar',
};

export function usarLaBarraQueCabe() {
  const cabecera = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const h = cabecera.current;
    if (h === null) return;
    const elTituloNoCabe = () => {
      const t = h.querySelector<HTMLElement>('[data-titulo-del-movil]');
      return t !== null && t.offsetParent !== null && t.scrollWidth > t.clientWidth + 1;
    };
    const medirElTitulo = () => {
      h.removeAttribute('data-titulo-pequeno');
      h.removeAttribute('data-titulo-en-dos');
      if (!elTituloNoCabe()) return;
      h.setAttribute('data-titulo-pequeno', '');
      if (elTituloNoCabe()) h.setAttribute('data-titulo-en-dos', '');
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
    return () => {
      tamano.disconnect();
      letra.disconnect();
    };
  }, []);
  return cabecera;
}
