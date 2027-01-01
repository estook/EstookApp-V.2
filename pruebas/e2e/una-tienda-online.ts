import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, CLAVE_PROPIA, consultarEnLaApi, ejecutarEnLaApi, tokenDe } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';

/**
 * **Un local nuevo con todo para vender online** (0265): su carta de dos secciones, con un plato con opciones,
 * la caja vinculada, abierta y encendida. La tienda, sin empezar: la empieza quien lo pide.
 */
export interface UnaTienda {
  readonly token: string;
  /** Con lo que habla la caja, ya con el PIN puesto. */
  readonly enLaCaja: string;
  readonly llave: string;
  readonly pin: string;
  /** La de su enlace: `estook.com/pedir/<dirección>`. */
  readonly direccion: string;
  /** El id de cada plato, por su nombre. */
  readonly platos: Readonly<Record<string, string>>;
  /** La caja da señales: sin ellas, a los dos minutos la tienda se cierra. */
  readonly laCajaDaSenales: () => Promise<void>;
}

const LA_CARTA = [
  {
    seccion: 'Para empezar',
    platos: [
      { nombre: 'Empanadillas caseras', precio_centimos: 950 },
      { nombre: 'Croquetas de jamón', precio_centimos: 900 },
    ],
  },
  { seccion: 'Hamburguesas', platos: [{ nombre: 'Hamburguesa', precio_centimos: 1250 }] },
] as const;

export async function unLocalParaVenderOnline(
  page: Page,
  info: TestInfo,
  nombre: string,
  /** `false`: sin lo que pide la ley para vender por internet, para ver qué se dice (0275). */
  conLoDeLaLey = true,
): Promise<UnaTienda> {
  const { request } = page;
  const correo = `online-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, nombre);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const admin = await elAdmin(request, info);
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba de los pedidos online',
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: yo.local.id,
  });
  await ejecutarEnLaApi(request, token, 'poner_las_series', {
    ticket: 'T-ON',
    factura: 'F-ON',
    rectificativa: 'R-ON',
    otro_programa: false,
  });

  const platos: Record<string, string> = {};
  for (const { seccion, platos: suyos } of LA_CARTA) {
    const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
      request,
      token,
      'crear_seccion',
      { nombre: seccion },
    );
    const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
      request,
      token,
      'crear_platos',
      { seccion_id: seccionId, platos: suyos },
    );
    suyos.forEach((p, i) => {
      platos[p.nombre] = creados[i]?.platoId ?? '';
    });
  }

  // Lo que pide la ley para vender por internet (0275): quién vende, y los alérgenos de cada plato.
  if (conLoDeLaLey) {
    await ejecutarEnLaApi(request, token, 'guardar_donde_esta', {
      nombre,
      direccion: 'Calle Mayor, 1',
      codigo_postal: '48001',
      poblacion: 'Bilbao',
      provincia: 'Bizkaia',
      telefono: '944 000 001',
      correo_para_clientes: 'hola@casa-lola.example',
    });
    const carta = await consultarEnLaApi<{ platos: { id: string; version: number }[] }>(
      request,
      token,
      'mi_carta',
    );
    for (const plato of carta.platos) {
      await ejecutarEnLaApi(request, token, 'cambiar_plato', {
        plato_id: plato.id,
        version: plato.version,
        sin_alergenos: true,
      });
    }
  }

  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    // Vincular cierra la sesión con la que se hace: se usa otra, y la de la app sigue abierta.
    await tokenDe(request, correo, CLAVE_PROPIA),
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const conPin = await request.post(`${API}/v1/comandos/entrar_con_pin`, {
    headers: { 'x-idempotencia': `pin-${unico(info)}` },
    data: { llave, pin },
  });
  const enLaCaja = `tpv.${((await conPin.json()) as { datos: { turno: string } }).datos.turno}.${llave}`;
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_caja', {
    turno_id: crypto.randomUUID(),
    contado: { '5000': 2 },
  });
  const laCajaDaSenales = async () => {
    const latido = await request.post(`${API}/v1/comandos/latir_el_aparato`, {
      headers: { 'x-idempotencia': `latido-${unico(info)}-${crypto.randomUUID()}` },
      data: { llave },
    });
    expect(latido.ok(), await latido.text()).toBe(true);
  };
  await laCajaDaSenales();
  const { direccion } = await consultarEnLaApi<{ direccion: string }>(
    request,
    token,
    'mi_tienda_online',
  );
  return { token, enLaCaja, llave, pin, direccion, platos, laCajaDaSenales };
}

export async function elAdmin(request: APIRequestContext, info: TestInfo): Promise<string> {
  const entrada = await request.post(`${API}/v1/comandos/entrar_en_admin`, {
    headers: { 'x-idempotencia': `admin-${unico(info)}` },
    data: { correo: ADMIN_DE_EJEMPLO, contrasena: CLAVE_DE_EJEMPLO },
  });
  const admin = ((await entrada.json()) as { datos: { token: string } }).datos.token;
  await ejecutarEnLaApi(request, admin, 'superar_doble_factor', { codigo: codigoAhora() });
  return admin;
}

/** Nada a lo ancho por fuera de la pantalla: tiene que salir una lista vacía. */
export function loQueSeSale(page: Page) {
  return page.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    const dentroDeUnoQueSeDesliza = (e: Element): boolean => {
      for (let p = e.parentElement; p !== null; p = p.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    return Array.from(document.querySelectorAll<HTMLElement>('main *, .co *, dialog[open] *'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          (r.right > ancho + 1 || r.left < -1) &&
          !dentroDeUnoQueSeDesliza(e)
        );
      })
      .map((e) => `${e.className}: ${e.textContent.slice(0, 40)}`);
  });
}
