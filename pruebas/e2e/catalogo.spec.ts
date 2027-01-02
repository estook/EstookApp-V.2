import { expect, test, type Page } from '@playwright/test';
import { entrarEnElAdmin, irALaSeccion } from './entrar-en-el-admin.ts';

/**
 * M3 · el catálogo del sistema de diseño.
 *
 * Al cerrar M3, **once de los veinte componentes de B4 no se habían pintado ni
 * una sola vez**: estaban escritos y tipados, pero sus pantallas llegan de M6 en
 * adelante. Un componente que no se ha renderizado nunca no está terminado.
 *
 * Y M3 enseñó cinco veces que los fallos de esta capa **no los ve el
 * compilador**: Montserrat que no se aplicaba, una clase que Tailwind entendía al
 * revés, un campo de dinero que no sabía leer su propio separador de miles. Todos
 * se vieron pintando.
 *
 * Esta prueba pinta los veinte y exige que ninguno rompa, que ninguno desborde y
 * que la tabla se convierta en tarjetas por debajo de 768 px. Es la red que hace
 * que el catálogo sirva para algo más que para mirarlo.
 */

/** Las seis familias, con lo que tiene que salir en cada una. */
const FAMILIAS = [
  { nombre: 'Botones', piezas: ['Boton', 'Botones', 'Etiqueta'] },
  { nombre: 'Campos', piezas: ['Campo', 'CampoMoneda', 'Selector', 'Interruptor'] },
  { nombre: 'Datos', piezas: ['Cifra', 'Tabla', 'Lista', 'Grafica', 'Paginador'] },
  {
    nombre: 'Avisos y vacíos',
    piezas: [
      'Aviso',
      'ErrorEnCristiano',
      'EstadoVacio',
      'NadaConEso',
      'Dibujo',
      'TodaviaNo',
      'Cargando',
    ],
  },
  { nombre: 'Capas', piezas: ['Hoja', 'PanelLateral', 'Tarjeta', 'Deshacer'] },
  { nombre: 'Navegar', piezas: ['Migas', 'RuedaDeApps'] },
];

/**
 * Desde la 0041 el catálogo va **detrás de la puerta del admin**: estaba suelto y
 * a la vista de cualquiera. Así que se entra como una persona, y se abre.
 */
async function abrir(page: Page) {
  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Sistema de diseño');
}

async function irA(page: Page, familia: string) {
  await page.getByRole('button', { name: familia, exact: true }).click();
  await page.getByRole('heading', { level: 2 }).first().waitFor();
}

async function desborda(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
}

test.describe('el catálogo', () => {
  test('pinta los veinte componentes, sin un solo error de consola', async ({ page }) => {
    const errores: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errores.push(m.text());
    });
    page.on('pageerror', (f) => errores.push(f.message));

    await abrir(page);

    for (const familia of FAMILIAS) {
      await irA(page, familia.nombre);

      for (const pieza of familia.piezas) {
        await expect(
          page.getByRole('heading', { level: 2, name: pieza, exact: true }),
          `falta ${pieza} en «${familia.nombre}»`,
        ).toBeVisible();
      }

      expect(await desborda(page), `«${familia.nombre}» desborda a lo ancho`).toBe(false);
    }

    expect(errores, `La consola no puede tener errores: ${errores.join(' · ')}`).toEqual([]);
  });

  test('la tabla se convierte en tarjetas por debajo de 768 px', async ({ page }) => {
    // «Tabla (que se convierte en tarjetas por debajo de 768 px)» (B4). Una tabla
    // con desplazamiento lateral en un móvil es una tabla que nadie lee entera.
    await abrir(page);
    await irA(page, 'Datos');

    const comoSeVe = () =>
      page.evaluate(() => {
        const tabla = document.querySelector('main table');
        const tarjetas = Array.from(document.querySelectorAll('main ul')).find((u) =>
          u.className.includes('md:hidden'),
        );
        return {
          tabla: tabla ? getComputedStyle(tabla).display : 'no hay',
          tarjetas: tarjetas ? getComputedStyle(tarjetas).display : 'no hay',
        };
      });

    await page.setViewportSize({ width: 1200, height: 800 });
    expect(await comoSeVe()).toEqual({ tabla: 'table', tarjetas: 'none' });

    await page.setViewportSize({ width: 375, height: 812 });
    expect(await comoSeVe()).toEqual({ tabla: 'none', tarjetas: 'flex' });
  });

  test('la hoja y el panel atrapan el foco y se cierran con Esc', async ({ page }) => {
    // Es lo que `<dialog>` trae de serie, y la razón de haberlo usado en vez de
    // pintar una capa a mano. Si alguien lo cambia, esto lo caza.
    await abrir(page);
    await irA(page, 'Capas');

    for (const [boton, titulo] of [
      ['Abrir la hoja', 'Registrar una merma'],
      ['Abrir el panel', 'Rosa Iglesias'],
    ] as const) {
      await page.getByRole('button', { name: boton }).click();

      const dialogo = page.getByRole('dialog', { name: titulo });
      await expect(dialogo).toBeVisible();

      // El foco no se sale: tabulando diez veces sigue dentro.
      for (let i = 0; i < 10; i++) await page.keyboard.press('Tab');
      const dentro = await page.evaluate(() => document.activeElement?.closest('dialog') !== null);
      expect(dentro, `el foco se ha escapado de «${titulo}»`).toBe(true);

      await page.keyboard.press('Escape');
      await expect(dialogo).toBeHidden();
    }
  });

  test('el campo de moneda trabaja en céntimos, no en coma flotante', async ({ page }) => {
    // Regla 9. Se teclea lo que rompió la primera versión: un importe con
    // separador de miles.
    await abrir(page);
    await irA(page, 'Campos');

    const campo = page.getByLabel('Precio de compra');
    await campo.fill('10.000,50');
    await expect(page.getByText('1000050 céntimos')).toBeVisible();

    await campo.fill('');
    await expect(page.getByText('null · no es lo mismo que cero')).toBeVisible();
  });

  test('los errores del catálogo se pintan todos, y ninguno enseña su código', async ({ page }) => {
    // «Ningún mensaje enseña un código ni un error de base de datos» (Auditoría
    // de flujos). Se comprueba sobre los diecinueve a la vez.
    //
    // Doce eran el catálogo cerrado de M2. M4 añadió seis, y **esta prueba falló
    // al añadirlos**, que es justo para lo que está: que añadir un error sea una
    // decisión y no un descuido. Los seis de M4 son las puertas del login:
    // no_cuadra, demasiados_intentos, falta_doble_factor, clave_por_cambiar,
    // pin_ocupado y se_queda_sin_administrador.
    //
    // Y M5 añade el diecinueve, `solo_lectura`: la visita de demostración, que
    // no es un fallo ni una falta de permiso sino lo que se prometió. Volvió a
    // fallar al añadirlo, que es exactamente lo que tenía que pasar.
    //
    // Y la 0041 añade dos, las puertas del admin: `falta_activar_doble_factor` y
    // `se_queda_sin_admin`. Son veintiuno.
    //
    // Y la 0042 añade cinco, los de crear cuenta: `codigo_incorrecto`,
    // `espera_un_momento`, `demasiadas_cuentas`, `sin_cuenta` y
    // `todavia_no_disponible`. Son veintiséis.
    //
    // Y la entrega V añade `sin_negocio`: la cuenta que acierta la contraseña pero
    // no tiene ningún negocio —la del admin, tecleada en la app— se para antes de
    // pedir el código. Son veintisiete, y esta prueba volvió a fallar al añadirlo.
    //
    // Y `mas_de_lo_que_hay`: una merma no tira más de lo que hay (23-sep). Veintiocho.
    //
    // Y la 0048 añade cuatro, los del pago: `cuenta_sin_pagar`, `cuenta_en_solo_lectura`,
    // `pago_sin_abrir` y `pago_no_disponible`. Son treinta y dos, y volvió a fallar.
    //
    // Y H1 (0068) añade seis: los del aparato para fichar (`pin_desconocido`,
    // `aparato_parado`, `aparato_retirado`), `correo_de_otra_persona` y los dos del
    // PDF (`pdf_sin_encender`, `pdf_no_disponible`). Treinta y ocho, y falló otra vez.
    //
    // Y I (0070) añade dos: `hecho_hace_demasiado` (lo hecho sin conexión hace más de
    // una semana) y `movil_sin_encender` (los avisos al móvil sin sus claves). Cuarenta,
    // y falló otra vez, como tenía que pasar.
    //
    // Y el repaso del 3-oct (0072) añade dos: `no_consta_tanto` (sale más de lo que
    // hay sin confirmarlo) y `no_se_puede_anular`. Cuarenta y dos, y falló otra vez.
    //
    // Y M16a (0105) añade dos: `jornada_cerrada` (un día cerrado no se cambia sin
    // reabrirlo) y `jornada_abierta` (no se reabre lo que no está cerrado). Cuarenta y
    // cuatro, y falló otra vez en GitHub, que es para lo que está.
    //
    // Y T1 · La puerta (0107) añade cinco, los de vincular y entrar en Estook TPV:
    // `codigo_no_vale`, `demasiados_codigos`, `lo_aprueba_un_encargado`,
    // `aparato_de_otra_persona` y `falta_fichar`. Cuarenta y nueve, y falló en GitHub.
    //
    // Y la 0109 añade `demasiados_enlaces`: los enlaces al correo de «He olvidado mi
    // contraseña» y «He olvidado mi PIN» tienen su tope por dirección. Cincuenta.
    //
    // Y la 0120 añade `estook_tpv_es_de_pro`: el aparato de un local sin Pro espera, sin
    // borrar nada. Cincuenta y uno, y falló en GitHub, que es para lo que está.
    //
    // Y T6 · 1 (0126) añade dieciocho, los del alta de facturación: la facturación sin
    // conectar y Verifacti que no contesta, los cuatro del NIF, el titular, las tres de las
    // series, el alta parada, la empresa de pruebas, la firma sin cobrar y los cuatro del admin
    // (`faltan_condiciones`, `empresa_sin_terminar`, `no_es_de_la_casa` y `falta_la_empresa`).
    // Sesenta y nueve, y falló en local, como tenía que pasar. Y la 0127 añade dos, los de cómo
    // factura: `sin_envio_todavia_no` y `fuera_solo_con_el_sii`. Setenta y uno. Y la 0128
    // añade tres, los de quién la lleva: `solo_la_direccion`, `no_puede_llevarla` y
    // `es_el_titular`. Setenta y cuatro. Y la 0129 añade uno, quitar la empresa en real:
    // `empresa_en_real`. Setenta y cinco. Y la Auditoría 3 (M4) añade `demasiado_grande`: lo que
    // llega a la API no pasa de 16 MB. Setenta y seis, y falló en GitHub, como tenía que pasar.
    // Y la 0160 añade `plan_proximamente`: Esencial y Pay se ven, pero aún no se contratan.
    // Setenta y ocho. Y la 0161 añade tres, los del cobro con tarjeta: `tarjeta_sin_abrir`,
    // `tarjeta_no_contesta` y `tarjeta_no_acepta`. Ochenta y uno. Y `tarjeta_sin_preparar` (3-dic):
    // lo que falla de nuestro lado ya no se hace pasar por «no ha contestado». Ochenta y dos.
    // Y la 0183 añade tres, los de Uber Eats: `uber_sin_abrir`, `uber_no_contesta` y
    // `uber_no_acepta`. Ochenta y cinco. Y la 0184 añade otros tres, los de Glovo: `glovo_sin_abrir`,
    // `glovo_no_contesta` y `glovo_no_acepta`. Ochenta y ocho. Y la 0198 añade `plato_ya_vendido`: un
    // plato con ventas no se borra, se archiva. Ochenta y nueve. Y la 0200 añade cinco, los de entrar
    // con PIN: `pin_incorrecto`, `pin_bloqueado`, `aparato_sin_confirmar`, `entra_con_contrasena` y
    // `correo_no_sale`. Noventa y cuatro. Y la lectura del albarán (0199) añade `ya_registrado`: el
    // mismo papel no entra dos veces. Noventa y cinco. Y la 0223 añade `pago_no_pasa`: la tarjeta no
    // pasa justo al cambiar de plan. Noventa y seis. Y la 0228 quita `entra_con_contrasena`: quien
    // lleva un local también entra con su PIN. Noventa y cinco. Y la 0231 añade `gestion_no_lo_lleva`:
    // lo que el plan de gestión no lleva. Noventa y seis. Y la 0234 añade dos: `local_cerrado` y
    // `local_se_cierra`. Noventa y ocho. Y la 0275 añade `falta_la_facturacion`: sin poder hacer su
    // ticket no se cobra. Noventa y nueve. Y la 0281 añade dos: `sin_tickets_ahi` y
    // `hay_una_caja_abierta`, los de mudar la empresa donde no hay tickets. Ciento uno.
    await abrir(page);
    await irA(page, 'Avisos y vacíos');

    const seccion = page.locator('section', {
      has: page.getByRole('heading', { name: 'ErrorEnCristiano' }),
    });
    const avisos = seccion.getByRole('alert');
    await expect(avisos).toHaveCount(101);

    const texto = (await seccion.innerText()).toLowerCase();
    for (const codigo of [
      'sin_sesion',
      'local_ajeno',
      'fallo_nuestro',
      'faltan_datos',
      'no_cuadra',
      'falta_doble_factor',
      'solo_lectura',
    ]) {
      expect(texto, `se ha colado el código ${codigo}`).not.toContain(codigo);
    }
  });

  test('deshacer funciona también aquí', async ({ page }) => {
    await abrir(page);
    await irA(page, 'Capas');

    await page.getByRole('button', { name: 'Hacer algo que se pueda deshacer' }).click();
    await expect(page.getByText('Merma registrada · 2 kg de tomate')).toBeVisible();

    await page.getByRole('button', { name: /Deshacer/ }).click();
    await expect(page.getByText('Merma registrada · 2 kg de tomate')).toBeHidden();
  });
});
