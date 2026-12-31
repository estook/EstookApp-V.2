import { variable } from '@estook/utiles';

/**
 * El almacen de ficheros (M5).
 *
 * Hasta hoy Estook no guardaba un solo fichero: todo cabia en Postgres. El logo
 * del local es el primero, y detras vienen los PDF de M11, las fotos de albaran
 * de M7 y las de las visitas de M24.
 *
 * ── Que se guarda en la base de datos y que aqui ─────────────────────────────
 *
 * En `estook.local.logo_clave` va **la clave del objeto**, no la imagen ni una
 * direccion. La imagen no cabe en una fila sin hincharla, y una direccion caduca:
 * los enlaces van firmados y con hora de muerte, asi que guardarla seria guardar
 * algo que manana no sirve.
 *
 * ── Por que hay un puerto y no una llamada directa a Supabase ────────────────
 *
 * Por lo mismo que el despachador habla con `Puertos` y no con Postgres: para
 * que la capa de aplicacion no sepa donde acaban los bytes. Y por una razon muy
 * practica: la API de pruebas levanta el servidor entero contra un Postgres
 * efimero **sin credenciales de Supabase**, y sin puerto no habria forma de
 * probar el alta de extremo a extremo.
 *
 * Son dos implementaciones de **donde** se guarda, no dos fuentes de verdad: la
 * verdad es la clave que guarda la fila del local, y es una sola.
 */

/** Lo unico que la capa de aplicacion sabe del almacen. */
export interface AlmacenDeFicheros {
  /** Guarda o sustituye. `tipo` es el tipo de contenido: `image/png`. */
  guardar(clave: string, contenido: Uint8Array, tipo: string): Promise<void>;
  /**
   * Un enlace para ver el fichero, que **caduca**. Nunca se guarda: se pide cada
   * vez que hace falta enseñarlo.
   */
  enlace(clave: string, segundos: number): Promise<string | null>;
  /**
   * Muchos enlaces **de una vez** (entrega V, fotos de producto).
   *
   * Una lista de cincuenta productos con foto no puede costar cincuenta viajes al
   * almacén: Supabase firma una tanda entera en una sola petición. Devuelve un mapa
   * de clave a enlace; la que no se haya podido firmar, simplemente no está, y la
   * pantalla enseña la inicial en su lugar.
   */
  enlaces(claves: readonly string[], segundos: number): Promise<ReadonlyMap<string, string>>;
  borrar(clave: string): Promise<void>;
}

/**
 * Lo mas grande que se acepta como logo, ya reducido por el navegador.
 *
 * «La foto pesa 8 MB → se reduce antes de subir» (Auditoria, parte 5). El
 * navegador la reduce a 512 px de lado; esto es el tope duro que impide que un
 * cliente que no reduzca —o que no sea nuestro— llene el almacen.
 */
export const TOPE_DEL_LOGO = 512 * 1024;

/** Los tipos que se aceptan. Nada de SVG: un SVG puede llevar JavaScript dentro. */
export const TIPOS_DE_LOGO: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** El cubo donde vive la marca. Se crea con `pnpm almacen:preparar`. */
export const CUBO_DE_LA_MARCA = 'marca';

/**
 * La clave de un logo. Lleva el local dentro **y una marca de tiempo**.
 *
 * La marca de tiempo no es por orden: es porque los enlaces firmados se cachean
 * en el navegador, y sin ella, cambiar el logo dejaria el viejo en pantalla hasta
 * que a alguien se le ocurriera recargar sin cache.
 */
export function claveDelLogo(localId: string, extension: string, ahora: Date): string {
  return `${CUBO_DE_LA_MARCA}/${localId}/logo-${ahora.getTime()}.${extension}`;
}

/** La portada de la tienda online (0265), en el mismo cubo: es de la marca del local. */
export function claveDeLaPortada(localId: string, extension: string, ahora: Date): string {
  return `${CUBO_DE_LA_MARCA}/${localId}/portada-${ahora.getTime()}.${extension}`;
}

// ── Las fotos de producto (entrega V, punto 5) ───────────────────────────────

/** El cubo de las fotos de producto. Se crea con `pnpm almacen:preparar`, como el de la marca. */
export const CUBO_DE_LAS_FOTOS = 'fotos-de-producto';

/**
 * Lo más grande que se acepta como foto y como miniatura, ya reducidas.
 *
 * El navegador las deja en 800 y 160 px de lado, en WebP o JPG: unos 80 KB y unos
 * 8 KB. El tope da margen de sobra a una foto con mucho detalle, y es lo que impide
 * que quien llame a la API a pelo con una foto de 12 megas llene el almacén.
 */
export const TOPE_DE_LA_FOTO = 400 * 1024;
export const TOPE_DE_LA_MINIATURA = 40 * 1024;

/**
 * Los tipos que se aceptan para una foto: los dos en que el navegador sabe
 * reducir. WebP donde se puede; JPG en Safari, que no sabe escribir WebP desde un
 * lienzo. Ni PNG —una foto en PNG pesa diez veces más— ni SVG, que puede llevar
 * JavaScript dentro.
 */
export const TIPOS_DE_FOTO: Readonly<Record<string, string>> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

/** Cuánto vive el enlace de una foto: un turno largo, con la lista abierta en la tableta. */
export const SEGUNDOS_DEL_ENLACE_DE_LA_FOTO = 12 * 60 * 60;

/**
 * La clave de una foto o de su miniatura: el local, el producto y **una marca de
 * tiempo**, por lo mismo que el logo: el navegador guarda las imágenes, y sin ella
 * cambiar la foto dejaría la vieja en pantalla hasta recargar sin caché.
 */
export function claveDeLaFoto(
  localId: string,
  productoId: string,
  cual: 'foto' | 'miniatura',
  extension: string,
  ahora: Date,
): string {
  return `${CUBO_DE_LAS_FOTOS}/${localId}/${productoId}/${cual}-${ahora.getTime()}.${extension}`;
}

/**
 * La clave de la foto de un plato (M9 · 1, 0086): en el mismo cubo que las de
 * producto, bajo `platos/`, con la misma foto y la misma miniatura.
 */
export function claveDeLaFotoDePlato(
  localId: string,
  platoId: string,
  cual: 'foto' | 'miniatura',
  extension: string,
  ahora: Date,
): string {
  return `${CUBO_DE_LAS_FOTOS}/${localId}/platos/${platoId}/${cual}-${ahora.getTime()}.${extension}`;
}

/**
 * La clave de la foto de un paso de la ficha técnica (0090): con las del plato, bajo
 * `pasos/`. Una sola foto de 800 px: se ve en la ficha, no en una lista.
 */
export function claveDeLaFotoDelPaso(
  localId: string,
  platoId: string,
  extension: string,
  ahora: Date,
): string {
  return `${CUBO_DE_LAS_FOTOS}/${localId}/platos/${platoId}/pasos/${ahora.getTime()}.${extension}`;
}

/**
 * La clave de la foto de una merma (M8 · 0079): en el mismo cubo que las de producto,
 * que ya existe, bajo `mermas/`. Lleva el movimiento, que es de lo que es prueba.
 */
export function claveDeLaFotoDeMerma(
  localId: string,
  movimientoId: string,
  extension: string,
  ahora: Date,
): string {
  return `${CUBO_DE_LAS_FOTOS}/${localId}/mermas/${movimientoId}-${ahora.getTime()}.${extension}`;
}

/** La foto de un problema del APPCC, o de la etiqueta del marisco (0236): en el mismo cubo, bajo `appcc/`. */
export function claveDeLaFotoDelAppcc(
  localId: string,
  deQueEs: string,
  extension: string,
  ahora: Date,
): string {
  return `${CUBO_DE_LAS_FOTOS}/${localId}/appcc/${deQueEs}-${ahora.getTime()}.${extension}`;
}

/**
 * Los papeles del APPCC (0239): el certificado de plagas, la formación de cada persona… En su propio cubo,
 * privado, que crea la migración 0202. Se guardan tal como llegan.
 */
export const CUBO_DE_LOS_PAPELES_DEL_APPCC = 'papeles-del-appcc';

export const TIPOS_DEL_PAPEL_DEL_APPCC: Readonly<Record<string, string>> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const TOPE_DEL_PAPEL_DEL_APPCC = 10 * 1024 * 1024;

export function claveDelPapelDelAppcc(localId: string, papelId: string, extension: string): string {
  return `${CUBO_DE_LOS_PAPELES_DEL_APPCC}/${localId}/${papelId}.${extension}`;
}

/**
 * La foto de una persona (la experiencia, 0083): en el mismo cubo, bajo `personas/`,
 * con su marca de tiempo por lo mismo que las demás. Es una cara de 320 px, recortada
 * en cuadrado en el teléfono: unos 20 KB.
 */
export function claveDeLaCara(personaId: string, extension: string, ahora: Date): string {
  return `${CUBO_DE_LAS_FOTOS}/personas/${personaId}/cara-${ahora.getTime()}.${extension}`;
}

/** Lo más grande que se acepta como cara, ya reducida. */
export const TOPE_DE_LA_CARA = 80 * 1024;

// ── La carta del local, subida (repaso del 25-sep, 0049) ───────────────────

/** El cubo de las cartas. Lo crea la migración 0048, privado como los demás. */
export const CUBO_DE_LAS_CARTAS = 'cartas';

/**
 * Lo más grande que se acepta por página, ya pasada a imagen en el navegador (1600
 * px de ancho, en WebP o JPG). Una carta con mucha foto pesa más que una de texto,
 * y aun así cabe de sobra; es el tope que impide llenar el almacén a pelo.
 */
export const TOPE_DE_LA_PAGINA = 1536 * 1024;

/** Las páginas, como las fotos: WebP donde se puede, JPG en Safari. */
export const TIPOS_DE_PAGINA: Readonly<Record<string, string>> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

/** Cuánto vive el enlace de una página: lo que dura una comida larga. */
export const SEGUNDOS_DEL_ENLACE_DE_LA_CARTA = 3 * 60 * 60;

/**
 * La clave de una página de la carta: el local, **una marca de tiempo** —la de la
 * subida, que es la de toda la carta— y su número. Con la marca, subir una carta
 * nueva no deja la vieja en la caché de nadie.
 */
export function claveDeLaPagina(
  localId: string,
  subida: number,
  pagina: number,
  extension: string,
): string {
  return `${CUBO_DE_LAS_CARTAS}/${localId}/${String(subida)}-${String(pagina)}.${extension}`;
}

/** Si una clave es de una página de la carta de ese local: lo único que se deja publicar. */
export function esDeLaCartaDe(clave: string, localId: string): boolean {
  const prefijo = `${CUBO_DE_LAS_CARTAS}/${localId}/`;
  return (
    clave.startsWith(prefijo) && /^\d{10,}-\d{1,2}\.(webp|jpg)$/.test(clave.slice(prefijo.length))
  );
}

// ── Las hojas de una compra (0199, apartado 21; migración 0176) ─────────────

/** Privado: solo el servidor sube y firma, y solo para quien ve precios de ese local. */
export const CUBO_DE_LAS_COMPRAS = 'compras';

/** Lo justo para mirarla: el enlace caduca enseguida. */
export const SEGUNDOS_DEL_ENLACE_DE_LA_HOJA = 15 * 60;

/** Dentro de la carpeta de su local: la base comprueba que empiece por ella (0176). */
export function claveDeLaHoja(
  localId: string,
  lecturaId: string,
  pagina: number,
  extension: string,
): string {
  return `${CUBO_DE_LAS_COMPRAS}/${localId}/${lecturaId}/hoja-${String(pagina)}.${extension}`;
}

// ── El papel de una factura de compra (0199, apartado 25; migración 0177) ──────

/** Privado, y aparte del de las hojas: aquí se guarda 6 años, y allí 3 meses. */
export const CUBO_DE_LAS_FACTURAS = 'facturas-de-compra';

/** Lo que pesa como mucho cada fichero. El mismo tope que un documento del chat. */
export const TOPE_DEL_PAPEL_DE_FACTURA = 10 * 1024 * 1024;

/** El PDF **tal como llegó**, y las fotos en los tipos que se saben enseñar. */
export const TIPOS_DEL_PAPEL_DE_FACTURA: Readonly<Record<string, string>> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Dentro de la carpeta de su local: la base comprueba que empiece por ella (0177). */
export function claveDelPapelDeFactura(
  localId: string,
  envioId: string,
  pagina: number,
  extension: string,
): string {
  return `${CUBO_DE_LAS_FACTURAS}/${localId}/${envioId}/papel-${String(pagina)}.${extension}`;
}

// ── El contrato de un vendedor (0249; migración 0208) ───────────────────────

/** Privado: solo el servidor sube y firma, y solo para un administrador. */
export const CUBO_DE_LOS_CONTRATOS = 'contratos-de-vendedores';

/** Lo justo para mirarlo, como una nómina. */
export const SEGUNDOS_DEL_ENLACE_DEL_CONTRATO = 5 * 60;

/** Dentro de la carpeta de su comisión: la base comprueba que empiece por ella (0208). */
export function claveDelContrato(comisionId: string, contratoId: string): string {
  return `${CUBO_DE_LOS_CONTRATOS}/${comisionId}/${contratoId}.pdf`;
}

// ── Las fotos que se dan dos veces (0225) ────────────────────────────────────

/** Cuánto se firma el enlace que se guarda para darlo otra vez: el mismo durante medio día largo. */
export const SEGUNDOS_DEL_ENLACE_QUE_SE_REPITE = 24 * 60 * 60;

const CUBOS_DE_FOTOS = [CUBO_DE_LAS_FOTOS, CUBO_DE_LA_MARCA, CUBO_DE_LAS_CARTAS];

/**
 * Si el enlace de este fichero puede ser el mismo para varias peticiones: **solo las fotos**, el logo y las
 * páginas de la carta. Los papeles (nóminas, contratos, albaranes, facturas y lo del chat) se firman cada
 * vez, duran minutos y no los guarda ninguna red por el camino.
 */
export function seRepiteElEnlace(clave: string): boolean {
  return CUBOS_DE_FOTOS.some((cubo) => clave.startsWith(`${cubo}/`));
}

/**
 * Lo que se le dice al navegador al guardar el fichero. Una foto no cambia nunca (su clave lleva la hora),
 * así que no hace falta volver a preguntar por ella; sin esto, Supabase dice «pregunta siempre». `private`:
 * la guarda quien la ve, no la red de en medio.
 */
function loQueSeGuarda(clave: string): Record<string, string> {
  return seRepiteElEnlace(clave) ? { 'cache-control': 'private, max-age=31536000, immutable' } : {};
}

// ── El de verdad · Supabase Storage ──────────────────────────────────────────

/**
 * Supabase Storage, por su API REST.
 *
 * Se habla con la **clave de servicio**, que no sale nunca de la funcion. El
 * cubo es privado: nadie llega a un logo sin un enlace firmado por nosotros, y
 * quien lo tiene lo tiene una hora.
 *
 * No se usa la libreria oficial: son tres peticiones y cargarla entera en el
 * paquete de Deno por esto seria una dependencia sin justificar.
 */
export function almacenDeSupabase(opciones?: {
  readonly url?: string;
  readonly clave?: string;
  readonly pedir?: typeof fetch;
}): AlmacenDeFicheros | null {
  const url = opciones?.url ?? variable('SUPABASE_URL') ?? variable('VITE_SUPABASE_URL');
  const clave = opciones?.clave ?? variable('CLAVE_DE_SERVICIO');
  const pedir = opciones?.pedir ?? fetch;

  // Sin credenciales no hay almacen, y se dice devolviendo nulo en vez de
  // fallando al primer uso: quien lo enchufa decide con que se queda.
  if (!url || !clave) return null;

  const raiz = `${url.replace(/\/+$/, '')}/storage/v1`;
  const cabeceras = { authorization: `Bearer ${clave}`, apikey: clave };

  return {
    async guardar(claveDelObjeto, contenido, tipo) {
      const respuesta = await pedir(`${raiz}/object/${claveDelObjeto}`, {
        method: 'POST',
        headers: {
          ...cabeceras,
          'content-type': tipo,
          'x-upsert': 'true',
          ...loQueSeGuarda(claveDelObjeto),
        },
        // Los bytes tal cual. El tipo se afloja porque el servidor compila con la
        // biblioteca de Node (`lib: ES2023`), que no declara `BodyInit`; en Deno,
        // que es donde esto corre de verdad, un `Uint8Array` es un cuerpo válido.
        body: contenido as unknown as string,
      });
      if (!respuesta.ok) {
        throw new Error(`El almacen no acepto el fichero (${respuesta.status})`);
      }
    },

    async enlace(claveDelObjeto, segundos) {
      const respuesta = await pedir(`${raiz}/object/sign/${claveDelObjeto}`, {
        method: 'POST',
        headers: { ...cabeceras, 'content-type': 'application/json' },
        body: JSON.stringify({ expiresIn: segundos }),
      });
      if (!respuesta.ok) return null;

      const datos = (await respuesta.json()) as { signedURL?: string };
      return datos.signedURL ? `${url.replace(/\/+$/, '')}/storage/v1${datos.signedURL}` : null;
    },

    async enlaces(claves, segundos) {
      const firmados = new Map<string, string>();

      // La clave lleva el cubo delante (`fotos-de-producto/…`), y Supabase firma una
      // tanda **por cubo**: se agrupan y se pide una vez por cada uno.
      const porCubo = new Map<string, string[]>();
      for (const clave of new Set(claves)) {
        const barra = clave.indexOf('/');
        if (barra <= 0) continue;
        const cubo = clave.slice(0, barra);
        porCubo.set(cubo, [...(porCubo.get(cubo) ?? []), clave.slice(barra + 1)]);
      }

      for (const [cubo, caminos] of porCubo) {
        const respuesta = await pedir(`${raiz}/object/sign/${cubo}`, {
          method: 'POST',
          headers: { ...cabeceras, 'content-type': 'application/json' },
          body: JSON.stringify({ expiresIn: segundos, paths: caminos }),
        }).catch(() => null);
        // Si el almacén no contesta, la lista sale igual, con las iniciales: una
        // foto que no llega no puede dejar a nadie sin su lista de productos.
        if (respuesta === null || !respuesta.ok) continue;

        const datos = (await respuesta.json()) as readonly {
          path?: string;
          signedURL?: string | null;
          error?: string | null;
        }[];
        for (const firmado of datos) {
          if (!firmado.path || !firmado.signedURL) continue;
          firmados.set(
            `${cubo}/${firmado.path}`,
            `${url.replace(/\/+$/, '')}/storage/v1${firmado.signedURL}`,
          );
        }
      }

      return firmados;
    },

    async borrar(claveDelObjeto) {
      // Que falle no es un fallo del alta: el fichero ya no lo referencia nadie.
      // Se intenta y se sigue.
      await pedir(`${raiz}/object/${claveDelObjeto}`, {
        method: 'DELETE',
        headers: cabeceras,
      }).catch(() => undefined);
    },
  };
}

// ── El de las pruebas · en memoria, y el enlace es el fichero ────────────────

/**
 * Un almacen que vive en memoria y devuelve el fichero **dentro del enlace**,
 * como `data:`.
 *
 * Es lo que permite que la API de pruebas sirva el alta entera, subida de logo
 * incluida, sin credenciales y sin una ruta nueva que en produccion no existiria
 * —y un camino que solo existe en las pruebas es tan malo como uno que solo
 * existe en produccion (E4).
 *
 * En produccion no se usa jamas: `servidor/index.ts` coge este solo cuando no
 * hay credenciales de Supabase, y entonces tampoco habria a donde subir.
 */
export function almacenEnMemoria(): AlmacenDeFicheros & {
  /** Qué hay guardado, para que una prueba compruebe que lo viejo se borró. */
  readonly claves: () => readonly string[];
} {
  const guardados = new Map<string, { contenido: Uint8Array; tipo: string }>();

  function comoDireccion(clave: string): string | null {
    const fichero = guardados.get(clave);
    if (!fichero) return null;

    let binario = '';
    for (const byte of fichero.contenido) binario += String.fromCharCode(byte);
    return `data:${fichero.tipo};base64,${btoa(binario)}`;
  }

  return {
    claves: () => [...guardados.keys()],

    guardar(clave, contenido, tipo) {
      guardados.set(clave, { contenido, tipo });
      return Promise.resolve();
    },

    enlace(clave) {
      return Promise.resolve(comoDireccion(clave));
    },

    enlaces(claves) {
      const firmados = new Map<string, string>();
      for (const clave of claves) {
        const direccion = comoDireccion(clave);
        if (direccion !== null) firmados.set(clave, direccion);
      }
      return Promise.resolve(firmados);
    },

    borrar(clave) {
      guardados.delete(clave);
      return Promise.resolve();
    },
  };
}
