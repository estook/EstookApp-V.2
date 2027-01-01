import { expect, test, type Page } from '@playwright/test';
import { abrirConTema, entrarEnLaApp, irA, type TemaDePrueba } from './en-la-app.ts';

/**
 * V · punto 5 · el oscuro, repasado: **todo el texto se lee**, en los dos temas.
 *
 * Las fichas ya se miden solas (`contraste.prueba.ts`): cada pareja de colores de
 * la paleta, en claro y en oscuro, llega a su mínimo. Pero **cumplir en la ficha no
 * es cumplir en la pantalla** (regla 29): basta un texto «tenue» sobre un fondo
 * que no es el suyo, una etiqueta encima de un tinte, o un color puesto a mano para
 * que en oscuro salga gris sobre gris. Eso solo se ve preguntándole al navegador.
 *
 * Esta prueba recorre pantallas de verdad —con datos, las de Rosa; vacías, las de
 * Vera— y mide **cada texto visible contra el fondo que tiene debajo de verdad**,
 * componiendo los fondos semitransparentes de sus antepasados hasta llegar a uno
 * opaco. El mínimo es el de B8, el de WCAG AA: 4,5:1, y 3:1 para el texto grande
 * (24 px, o 18,66 px en negrita).
 *
 * Lo que no cuenta, como en WCAG: lo apagado (un botón que no se puede pulsar), lo
 * que un lector de pantalla no lee (`aria-hidden`) y lo que está escondido.
 */
const ROSA = 'rosa@ejemplo.estook.com';
const VERA = 'vera@ejemplo.estook.com';
const TEMAS: readonly TemaDePrueba[] = ['claro', 'oscuro'];

// En Chromium, en el ordenador y en el móvil: el móvil tiene piezas que solo salen
// ahí —la barra de abajo— y fue donde apareció la mitad de lo que no se leía. Safari
// no añade nada: los colores los decide la aplicación, no el navegador.
test.skip(({ browserName }) => browserName !== 'chromium', 'El contraste se mide en Chromium');

const PANTALLAS = [
  { quien: ROSA, direccion: '' },
  { quien: ROSA, direccion: 'almacen/resumen' },
  { quien: ROSA, direccion: 'almacen/productos/todo' },
  { quien: ROSA, direccion: 'almacen/movimientos/todo' },
  { quien: ROSA, direccion: 'almacen/mermas' },
  { quien: ROSA, direccion: 'almacen/compras/pedidos' },
  { quien: ROSA, direccion: 'almacen/compras/pedidos?registrar=que' },
  { quien: ROSA, direccion: 'almacen/compras/pedidos?registrar=mano' },
  { quien: ROSA, direccion: 'almacen/compras/pedidos?ver=todo' },
  { quien: ROSA, direccion: 'almacen/compras/facturas' },
  { quien: ROSA, direccion: 'almacen/compras/facturas?adjuntar=datos' },
  { quien: ROSA, direccion: 'almacen/compras/precios' },
  { quien: ROSA, direccion: 'almacen/compras/proveedores' },
  { quien: ROSA, direccion: 'servicio' },
  { quien: ROSA, direccion: 'negocio/resumen' },
  { quien: ROSA, direccion: 'negocio/dinero/lo-que-queda' },
  { quien: ROSA, direccion: 'negocio/dinero/ventas' },
  { quien: ROSA, direccion: 'negocio/dinero/cobros' },
  { quien: ROSA, direccion: 'negocio/platos' },
  { quien: ROSA, direccion: 'equipo/resumen' },
  { quien: ROSA, direccion: 'equipo/fichajes' },
  { quien: ROSA, direccion: 'equipo/fichajes?ver=incidencias' },
  { quien: ROSA, direccion: 'equipo/fichajes?ver=horas' },
  { quien: ROSA, direccion: 'equipo/nominas' },
  { quien: ROSA, direccion: 'calendario/calendario/propuestas' },
  { quien: ROSA, direccion: 'equipo/personas/con-acceso' },
  { quien: ROSA, direccion: 'calendario' },
  { quien: ROSA, direccion: 'ajustes/puesta-en-marcha' },
  { quien: ROSA, direccion: 'ajustes/cuenta' },
  { quien: ROSA, direccion: 'ajustes/aparato' },
  { quien: ROSA, direccion: 'ajustes/avisos#mis-avisos' },
  { quien: ROSA, direccion: 'ajustes/local#tu-marca' },
  { quien: ROSA, direccion: 'ajustes/costes#objetivos' },
  { quien: ROSA, direccion: 'ajustes/canales' },
  { quien: VERA, direccion: 'almacen/resumen' },
  { quien: VERA, direccion: 'almacen/productos/todo' },
] as const;

interface TextoQueNoSeLee {
  readonly texto: string;
  readonly donde: string;
  readonly razon: number;
  readonly minimo: number;
}

/** Cada texto visible, medido contra lo que tiene debajo. Corre en el navegador. */
async function loQueNoSeLee(page: Page): Promise<readonly TextoQueNoSeLee[]> {
  // Lo que está entrando todavía no tiene su color: se mide cuando ha terminado de entrar (la
  // puerta, 0175, hace entrar sus líneas una a una). Lo que se mueve sin fin no se espera.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animacion) => animacion.effect?.getTiming().iterations !== Infinity)
        .map((animacion) => animacion.finished.catch(() => undefined)),
    ),
  );
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];

    // Se pinta el color en un lienzo de un píxel y se lee: así se entiende
    // cualquier color que entienda CSS, `oklab()` y `color-mix()` incluidos, que
    // es como llegan los de Tailwind 4 con transparencia.
    const lienzo = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    });
    function comoColor(texto: string): Rgba {
      if (lienzo === null || texto === 'transparent') return [0, 0, 0, 0];
      lienzo.clearRect(0, 0, 1, 1);
      lienzo.fillStyle = texto;
      lienzo.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = lienzo.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    }

    function encima(arriba: Rgba, abajo: Rgba): Rgba {
      const a = arriba[3] + abajo[3] * (1 - arriba[3]);
      if (a === 0) return [0, 0, 0, 0];
      const canal = (i: 0 | 1 | 2) =>
        (arriba[i] * arriba[3] + abajo[i] * abajo[3] * (1 - arriba[3])) / a;
      return [canal(0), canal(1), canal(2), a];
    }

    const pagina = comoColor(getComputedStyle(document.body).backgroundColor);
    function fondoDe(elemento: Element): Rgba {
      let color: Rgba = [0, 0, 0, 0];
      for (let nodo: Element | null = elemento; nodo !== null; nodo = nodo.parentElement) {
        color = encima(color, comoColor(getComputedStyle(nodo).backgroundColor));
        if (color[3] >= 0.999) return color;
      }
      return encima(color, pagina[3] > 0 ? pagina : [255, 255, 255, 1]);
    }

    function opacidadDe(elemento: Element): number {
      let total = 1;
      for (let nodo: Element | null = elemento; nodo !== null; nodo = nodo.parentElement) {
        total *= Number(getComputedStyle(nodo).opacity);
      }
      return total;
    }

    function luz([r, g, b]: Rgba): number {
      const lineal = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
    }

    const fallos: TextoQueNoSeLee[] = [];
    for (const elemento of Array.from(document.body.querySelectorAll('*'))) {
      const suyo = Array.from(elemento.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join('')
        .trim();
      if (suyo === '' || elemento.closest('svg, [aria-hidden="true"], [inert]') !== null) continue;

      const caja = elemento.getBoundingClientRect();
      const estilo = getComputedStyle(elemento);
      if (caja.width <= 1 || caja.height <= 1) continue;
      if (estilo.visibility === 'hidden' || estilo.display === 'none') continue;
      const apagado =
        elemento.closest(
          'button:disabled, [aria-disabled="true"], fieldset:disabled, input:disabled, select:disabled',
        ) !== null;
      if (apagado) continue;
      // Las letras con degradado (`background-clip: text`, el «en marcha.» de la puerta) tienen la
      // tinta transparente a propósito: el color es el degradado de detrás, naranja sobre negro.
      if (
        estilo.backgroundClip === 'text' ||
        estilo.getPropertyValue('-webkit-background-clip') === 'text'
      )
        continue;

      const fondo = fondoDe(elemento);
      const tinta = comoColor(estilo.color);
      const visto = encima([tinta[0], tinta[1], tinta[2], tinta[3] * opacidadDe(elemento)], fondo);
      const [clara, oscura] = [luz(visto), luz(fondo)].sort((x, y) => y - x) as [number, number];
      const razon = (clara + 0.05) / (oscura + 0.05);

      const tamano = Number.parseFloat(estilo.fontSize);
      const negrita = Number(estilo.fontWeight) >= 600;
      const minimo = tamano >= 24 || (tamano >= 18.66 && negrita) ? 3 : 4.5;
      if (razon < minimo) {
        fallos.push({
          texto: suyo.slice(0, 40),
          donde: `${elemento.tagName.toLowerCase()}.${(elemento.getAttribute('class') ?? '').slice(0, 70)}`,
          razon: Math.floor(razon * 100) / 100,
          minimo,
        });
      }
    }
    return fallos;
  });
}

for (const tema of TEMAS) {
  test(`en ${tema}, entrar se lee entero`, async ({ page }) => {
    await abrirConTema(page, tema);
    await expect(page.getByLabel('Tu correo')).toBeVisible();
    const fallos = await loQueNoSeLee(page);
    expect(fallos, JSON.stringify(fallos, null, 2)).toEqual([]);
  });

  // **Una entrada por persona y tema**, y se recorren sus pantallas. Una por
  // pantalla eran setenta entradas contra la API de pruebas, que atiende de una en
  // una: el Safari de las pruebas, que va más lento, se quedaba esperando al entrar
  // en otras pruebas (24-sep). Con `expect.soft`, un fallo no esconde los de las
  // pantallas de después.
  for (const quien of [ROSA, VERA]) {
    test(`en ${tema}, las pantallas de ${quien.split('@')[0] ?? ''} se leen enteras`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await entrarEnLaApp(page, quien, tema);

      for (const pantalla of PANTALLAS.filter((p) => p.quien === quien)) {
        await irA(page, pantalla.direccion);
        await page.waitForLoadState('networkidle');
        const fallos = await loQueNoSeLee(page);
        expect
          .soft(fallos, `${pantalla.direccion || 'el Panel'}: ${JSON.stringify(fallos, null, 2)}`)
          .toEqual([]);
      }
    });
  }
}
