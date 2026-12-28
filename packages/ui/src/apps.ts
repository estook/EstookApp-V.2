import {
  IconoBorrar,
  IconoCalendario,
  IconoCarta,
  IconoCoctel,
  IconoCubiertos,
  IconoDocumento,
  IconoEquipo,
  IconoEscandallos,
  IconoInspeccion,
  IconoAlmacen,
  IconoNegocio,
  IconoOrganizacion,
  IconoInicio,
  IconoMovil,
  IconoPanel,
  IconoPersona,
  IconoReloj,
  IconoReparto,
  IconoServicio,
  type Icono,
} from '@estook/iconos';
import { ORDEN_DE_LA_RUEDA, type Permiso, type PermisoDeApp } from '@estook/permisos';

/** Solo las ocho de la rueda. El Panel, Fogon, Ajustes y la gestoria no lo son. */
type AppDeLaRueda = (typeof ORDEN_DE_LA_RUEDA)[number];

/**
 * Las ocho apps · tablas de B3 y B5 del Plan.
 *
 * **Este fichero es el unico dueno de «que apps hay y por donde se navegan».**
 * El icono, el acento, la forma, los destinos y las vistas de cada una salen de
 * aqui y de ningun otro sitio: es la regla 6 (un calculo, un unico dueno)
 * aplicada a la navegacion. Si el acento de Almacén se cambia aqui, cambia en
 * la rueda, en la cabecera y en el Panel a la vez, porque no esta escrito en
 * ningun otro lado.
 *
 * El orden es el de la rueda, y viene de `@estook/permisos`, que es quien sabe
 * cuales se ensenan a cada rol.
 *
 * ── Destinos y vistas, y por que no son lo mismo ─────────────────────────────
 *
 * Hasta M6 cada app tenia una lista plana de «pestanas», y salio mal de tres
 * maneras a la vez:
 *
 *   · **Pestanas muertas.** Almacén gastaba una de sus cuatro posiciones en
 *     «Pedidos», que es M7 y no hacia nada, y otra en un «Mas» que era el cajon
 *     donde vivia Proveedores. **Dos de cuatro no llevaban a ningun sitio.**
 *   · **Pestanas que eran la misma pantalla.** Calendario gastaba tres
 *     posiciones en «Mes», «Semana» y «Dia», que no son tres sitios: son el
 *     mismo sitio con otro aumento.
 *   · **Y un cajon de sastre por app.** Un «Mas» no responde a ninguna pregunta,
 *     asi que nadie sabe que hay dentro hasta que lo abre.
 *
 * Ahora hay dos niveles y cada uno tiene un trabajo:
 *
 *   **Destino** · un sitio de la app que responde a **una pregunta**. Va en la
 *   barra de abajo en movil y en el menu lateral en escritorio. Como mucho
 *   cuatro, y **solo entran los que existen de verdad**: un destino que todavia
 *   no se ha construido lleva su `modulo` puesto, no ocupa posicion y se
 *   ensena aparte diciendo cuando llega.
 *
 *   **Vista** · la misma pantalla mirada de otra forma. Va en un control
 *   segmentado arriba, dentro del destino. «Mes / Semana / Dia» son vistas.
 *   «Todo / Bajo minimo / Sin precio» son vistas. Cambiar de vista **no es
 *   entrar en ningun sitio**: no gasta un nivel de profundidad y el boton de
 *   volver sigue llevando al destino.
 *
 * Asi la regla de profundidad de B5 sigue intacta: **app -> destino -> ficha**,
 * tres niveles. La vista es un filtro de la pantalla del medio, no un piso mas.
 */

/**
 * La forma de una app: que esqueleto usa su contenido.
 *
 * ── Por que esto existe ──────────────────────────────────────────────────────
 *
 * Hasta M6 las ocho apps se pintaban con **la misma pantalla**: cabecera, migas
 * y una fila de pestanas, y lo unico que cambiaba entre una y otra era el color
 * del icono. Eso hace que ocho aplicaciones distintas se sientan una sola con
 * ocho temas, que es justo lo contrario de lo que promete el Manifiesto: «cada
 * app se siente una app».
 *
 * Un calendario no es una lista con otro acento. La forma decide el ancho, la
 * rejilla y donde se abre la ficha, y cada app declara la suya aqui.
 *
 * | Forma        | Como se pinta                                              |
 * | ------------ | ---------------------------------------------------------- |
 * | `panel`      | Rejilla de tarjetas, la cifra manda                        |
 * | `lista`      | Lista acotada con su ficha en panel lateral, sin taparla   |
 * | `calendario` | A todo lo ancho, sin tope de anchura: la rejilla es el eje |
 */
export type FormaDeApp = 'panel' | 'lista' | 'calendario';

export interface Vista {
  /** El trozo de la ruta: `/almacen/productos/bajo-minimo`. */
  readonly id: string;
  readonly nombre: string;
  /**
   * Si la vista todavia no existe, el modulo que la trae.
   *
   * Se ensena apagada y con su nombre, porque una vista que falta es
   * informacion; una vista que promete algo y no lo hace, no.
   */
  readonly modulo?: string;
  /**
   * **Solo para quien tiene este permiso** (0145): en Negocio › Ventas, el Resumen y los Cobros son de
   * quien ve las ventas, y Tickets y facturas de quien hace facturas. Sin él, la pestaña no sale.
   */
  readonly permiso?: Permiso;
  /**
   * Solo sale si tiene algo (repaso del 9-oct y del 10-oct): «Sin precio», «Congelados» y
   * «Desactivados» vacías son opciones que no sirven y hacen la fila larga. **Mientras
   * no se sabe, no sale**: si saliera y luego se fuera, parpadea al entrar.
   */
  readonly soloSiTieneAlgo?: true;
  /**
   * **Se entra por ella solo si se puede editar este permiso** (la Ampliación 4 · 3, 0153): el
   * Calendario se abre en Equipo para el gerente y los jefes, y en Personal para el equipo. Sin
   * él, se entra por la siguiente construida.
   */
  readonly entraQuienEdita?: Permiso;
  /**
   * **En rojo** (Richi, 11-nov; 0146, 1.5): «Agotados» solo sale si hay algún plato agotado, y
   * entonces en rojo, para que se vea que algo no se puede vender.
   */
  readonly enRojo?: true;
}

export interface Destino {
  /** El trozo de la ruta: `/almacen/productos`. */
  readonly id: string;
  readonly nombre: string;
  readonly icono: Icono;
  /**
   * La pregunta que contesta, en una frase.
   *
   * «Cada app tiene que responder a una pregunta concreta y su pantalla de
   * inicio se ordena por esa pregunta» (Evolucion 1.0, capitulo 4). Lo mismo,
   * un piso mas abajo: si un destino no sabe que pregunta contesta, es un cajon.
   */
  readonly queContesta: string;
  /** Sus vistas. Vacio quiere decir que el destino es una sola pantalla. */
  readonly vistas: readonly Vista[];
  /**
   * Si el destino entero todavia no existe, el modulo que lo trae.
   *
   * **Un destino con modulo no ocupa posicion en la barra de abajo.** Es la regla
   * que arregla las pestanas muertas: lo que no esta construido se cuenta en su
   * sitio —el menu lateral y la pantalla «lo que llega»— y no le quita el hueco a
   * lo que si funciona.
   */
  readonly modulo?: string;
  /**
   * Construido, pero **no va en la barra ni en el menú**: se llega desde otra
   * pantalla y desde el buscador (la experiencia, 0083: Movimientos, desde el
   * Resumen de Almacén). Su dirección sigue valiendo.
   */
  readonly fueraDeLaBarra?: true;
  /**
   * El permiso que hay que tener, además del de la app, para que salga en la barra y en
   * el menú (19-oct). Compras es de quien manda pedidos, y Mermas de quien ve lo que
   * cuesta: «los cocineros ni camareros deben tener acceso a compras si no se les
   * invita; cuidado con los datos de dinero» (Richi). Su dirección sigue valiendo: el
   * cocinero al que le piden ayuda llega al pedido por el aviso.
   */
  readonly permiso?: Permiso;
}

export interface App {
  /** El trozo de la ruta: `/almacen`. */
  readonly id: string;
  readonly nombre: string;
  /** El permiso que hay que tener para verla. Sin el, no aparece en ningun sitio. */
  readonly permiso: PermisoDeApp;
  readonly icono: Icono;
  /** La variable de color, no el color: el valor vive en las fichas de B1. */
  readonly acento: string;
  readonly forma: FormaDeApp;
  /**
   * Sus destinos, tal cual la tabla de B5. Como mucho cuatro **construidos**.
   * El primero construido es su pantalla de inicio.
   */
  readonly destinos: readonly Destino[];
  /** La pregunta que contesta la app entera (Evolucion 1.0, capitulo 4). */
  readonly queHace: string;
}

/**
 * Como se llama cada modulo · parte D del Plan de desarrollo.
 *
 * ── Por que esto vive aqui y no en cada pantalla ─────────────────────────────
 *
 * Porque cuando vivia en cada pantalla **habia dos duenos y dos valores**. La
 * pantalla de una app tenia su tabla, con los ocho numeros bien; y el Panel
 * escribia los suyos a mano en el texto de cada tarjeta, con dos mal: decia que
 * las ventas del TPV las traia «M13», que es Equipo, y que Negocio era «M17»,
 * que es Cuaderno. Los dos textos estaban en la primera pantalla que se ve cada
 * manana, y ninguna prueba los miraba.
 *
 * Es la regla 6 —un dato, un unico dueno— aplicada a algo que no parece un dato.
 * Ahora el numero se escribe una vez, en el catalogo de navegacion, y el nombre
 * sale de aqui. Y hay una prueba que lo cuadra **leyendo el Plan**, no una copia
 * del Plan escrita en la prueba: esa copia es la que dejaba pasar que las
 * pestanas de Negocio no fueran las de B5.
 */
export const MODULOS: Readonly<Record<string, string>> = {
  M6: 'M6 · Almacén',
  M9: 'M9 · Escandallos',
  M29: 'M29 · Canales de reparto e integraciones',
};

/** El nombre entero de un modulo, para decirlo en pantalla. */
export function comoSeLlamaElModulo(modulo: string): string {
  return MODULOS[modulo] ?? modulo;
}

/** Pasa «Bajo mínimo» a `bajo-minimo`, que es lo que va en la direccion. */
function comoRuta(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Unas vistas, escritas con sus nombres.
 *
 * `vistas('Todo', 'Bajo mínimo')` da los identificadores hechos. Con un modulo
 * detras, `vistas(['Mes', 'M14'])`, la vista queda apuntada como pendiente.
 */
/** Marca las vistas que solo salen si tienen algo. */
function soloSiTienenAlgo(lista: readonly Vista[], ids: readonly string[]): readonly Vista[] {
  return lista.map((v) => (ids.includes(v.id) ? { ...v, soloSiTieneAlgo: true } : v));
}

function vistas(...nombres: readonly (string | readonly [string, string])[]): readonly Vista[] {
  return nombres.map((nombre) =>
    typeof nombre === 'string'
      ? { id: comoRuta(nombre), nombre }
      : { id: comoRuta(nombre[0]), nombre: nombre[0], modulo: nombre[1] },
  );
}

const CATALOGO: Record<AppDeLaRueda, App> = {
  // ── Almacén · M6, construida ────────────────────────────────────────────
  'app.almacen': {
    id: 'almacen',
    nombre: 'Almacén',
    permiso: 'app.almacen',
    icono: IconoAlmacen,
    acento: 'var(--color-app-almacen)',
    forma: 'lista',
    queHace: 'Qué hay, qué cuesta, qué se acaba y qué caduca',
    destinos: [
      {
        // **«Resumen» desde la entrega V** (antes «Hoy»): es la pantalla con la que
        // se abre la app, y lleva lo urgente **y** «Cómo va». «Hoy» decía solo la
        // mitad. Lo pidió Richi: «cambia hoy a resumen, para que sea más claro que
        // ahí va a estar todo el resumen de la aplicación» (0045).
        id: 'resumen',
        nombre: 'Resumen',
        icono: IconoPanel,
        queContesta: '¿Qué tengo que atender y cómo va?',
        vistas: [],
      },
      {
        id: 'productos',
        nombre: 'Productos',
        icono: IconoAlmacen,
        queContesta: '¿Qué hay en cámara, cuánto cuesta y cuánto dura?',
        // Los cuatro filtros que antes eran un interruptor suelto en mitad de la
        // pantalla y dos casillas de buscar. Son la misma lista mirada de otra
        // forma, asi que son vistas y no destinos.
        // «Congelados» (M7, repaso): lo que hay en la cámara de congelados, para
        // tenerlo en mente sin abrir la puerta.
        // «Valor» (M8 · 0078): lo que vale el almacén en cualquier fecha, para quien ve
        // precios. La misma lista, mirada en dinero y en un día.
        // Y las tres de en medio, solo si tienen algo (repaso del 9-oct y del 10-oct).
        vistas: soloSiTienenAlgo(
          vistas('Todo', 'Bajo mínimo', 'Sin precio', 'Congelados', 'Desactivados', 'Valor'),
          ['sin-precio', 'congelados', 'desactivados'],
        ),
      },
      {
        id: 'compras',
        nombre: 'Compras',
        icono: IconoOrganizacion,
        permiso: 'accion.enviar_pedidos',
        queContesta: '¿Qué pido, qué ha llegado y a qué precio?',
        // M7 construyó cinco: Pedidos, Albaranes, Facturas, Proveedores y Precios.
        // **Tres desde la experiencia (0083)**, en el orden del día: se pide, llega y
        // se paga; y a quién. Richi: «hay demasiadas y no tiene sentido el orden,
        // nadie acabaría aprendiendo a manejar todo». Lo que ha llegado (los
        // albaranes) es «Llegado» dentro de Pedidos, que es donde acaba un pedido, y su
        // dirección de antes (`/compras/albaranes`) lleva ahí.
        // **Precios vuelve a verse (0199, 26)**: lo que sube, lo que baja y dónde ahorrar, solo
        // para quien ve los precios.
        vistas: vistas('Pedidos', 'Precios', 'Facturas', 'Proveedores').map((v) =>
          v.id === 'precios' ? { ...v, permiso: 'dato.precio_de_compra' as const } : v,
        ),
      },
      {
        // **Las mermas, a la vista** (Richi, 26-sep: «las mermas son importantes y
        // están algo escondidas»). Eran una vista de Movimientos; ahora son un
        // destino, con su papelera. `/almacen/movimientos/mermas` lleva aquí.
        id: 'mermas',
        nombre: 'Mermas',
        icono: IconoBorrar,
        permiso: 'dato.precio_de_compra',
        queContesta: '¿Qué se ha tirado, cuánto ha costado y por qué?',
        vistas: [],
      },
      {
        id: 'movimientos',
        nombre: 'Movimientos',
        icono: IconoDocumento,
        // «El stock es un libro de movimientos» (regla 8): aquí se lee el libro, se
        // cuenta la cámara (Inventario) y se mira lo gastado de verdad (Consumo).
        queContesta: '¿Qué ha entrado, qué ha salido y quién lo apuntó?',
        // **Fuera de la barra desde la experiencia (0083)**: «es necesario, pero es un
        // lío; tal vez interese quitarlo de la página y poner un botón largo de revisar
        // movimientos debajo de las gráficas». Se llega por ese botón del Resumen, por
        // «Hacer inventario» de Productos y por el buscador, y su dirección sigue
        // valiendo. Y en el orden que pidió: **Inventario** primero, que es lo que se
        // hace. (El 9-oct se juntaron cinco pestañas del libro en una; Consumo era «Desviación»,
        // 0080.) **Las ventas, en su pestaña** desde la 0203: con Estook TPV son cientos de líneas
        // al día y tapaban lo demás. «Movimientos» conserva su dirección de siempre, `historial`.
        vistas: [
          ...vistas('Inventario'),
          { id: 'historial', nombre: 'Movimientos' },
          ...vistas('Ventas', 'Consumo'),
        ],
        fueraDeLaBarra: true,
      },
    ],
  },

  // ── Escandallos · M9 · 2 (0087) ─────────────────────────────────────────
  'app.escandallos': {
    id: 'escandallos',
    nombre: 'Escandallos',
    permiso: 'app.escandallos',
    icono: IconoEscandallos,
    acento: 'var(--color-app-escandallos)',
    forma: 'lista',
    queHace: 'Lo que lleva cada plato, cuánto te deja y cómo se hace',
    // El repaso del 16-oct (0090): «Fichas» eran los escandallos y se llaman así; la
    // ficha técnica, para enseñar a hacer el plato, es su pestaña; y las elaboraciones
    // se quitan por ahora («no vamos a hacer otro escandallo de las salsas»).
    destinos: [
      {
        id: 'resumen',
        nombre: 'Resumen',
        icono: IconoPanel,
        // Lo que falta por desgranar y, a quien ve costes, lo que pierde dinero.
        queContesta: '¿Qué plato me falta por desgranar, y cuál no me deja margen?',
        vistas: [],
      },
      {
        id: 'escandallos',
        nombre: 'Escandallos',
        icono: IconoEscandallos,
        queContesta: '¿Qué lleva cada plato, y cuánto cuesta?',
        // «Sin escandallo» y «Bajo objetivo» solo salen si tienen algo (el repaso del
        // 10-oct): a quien no ve costes, «Bajo objetivo» no le sale nunca.
        // Sin «Sin escandallo» desde el 19-oct: lo que falta por desgranar se elige en
        // «Añadir», y no llena la lista de golpe.
        // M10 · 2 (0104, Richi): «Todos» pasa a «Carta», y «Menús» junta los platos de
        // los menús; solo sale si el local tiene alguno.
        vistas: soloSiTienenAlgo(vistas('Carta', 'Menús', 'Bajo objetivo'), [
          'menus',
          'bajo-objetivo',
        ]),
      },
      {
        id: 'fichas',
        nombre: 'Fichas',
        icono: IconoDocumento,
        queContesta: '¿Cómo se hace cada plato, paso a paso?',
        vistas: soloSiTienenAlgo(vistas('Todas', 'Sin ficha'), ['sin-ficha']),
      },
      {
        // «Qué ha cambiado y por qué» (Plan, M9): con M9 · 3 (0087).
        id: 'analisis',
        nombre: 'Análisis',
        icono: IconoNegocio,
        queContesta: '¿Qué ha cambiado de coste, y qué me ha costado?',
        vistas: [],
        modulo: 'M9',
      },
    ],
  },

  // ── Carta · la carta y los canales en M9 · 1 (0086); agotados y el equilibrio en
  //    M10 · 1 (0102); los menús y tu zona en M10 · 2 (0104); lo que deja cada plato,
  //    con Estook TPV (M20) ───────────────────────────────────────────────────────
  'app.carta': {
    id: 'carta',
    nombre: 'Carta',
    permiso: 'app.carta',
    icono: IconoCarta,
    acento: 'var(--color-app-carta)',
    forma: 'lista',
    queHace: 'Lo que vendes, a qué precio, en qué canal y con qué margen',
    destinos: [
      {
        // **La Carta en cuatro** (0190, Richi 16-dic): Comida, Bebidas, Menús y Carta online.
        // Comida sigue en `/carta/carta` para no romper ningún enlace.
        id: 'carta',
        nombre: 'Comida',
        icono: IconoCubiertos,
        queContesta: '¿Qué comida vendo y a qué precio?',
        // **Adelantada a M9 · 1** (0086): el plato nace aquí. Los agotados, M10 · 1 (0102).
        // **Sin pestañas** (Richi, 11-nov; 0146, 1.5): se entra y se ve la carta. «Todos los platos»
        // salió; «Agotados» solo sale, en rojo, si hay algún plato agotado, y entonces la de siempre
        // se llama «Carta». Su dirección sigue siendo `por-secciones`, para no romper ningún enlace.
        // **«Bebidas»** (la Ampliación, 0153): lo que se monta solo, con su coste y lo que deja; solo
        // a quien ve costes y si hay alguna.
        // **Las bebidas, aparte** (0190): «Bebidas» dejó de ser una vista de aquí.
        vistas: [
          { id: 'por-secciones', nombre: 'Comida' },
          { id: 'agotados', nombre: 'Agotados', soloSiTieneAlgo: true, enRojo: true },
        ],
      },
      {
        // **Carta › Bebidas, por tipos** (0185, maqueta 2; 0190, la parte 2): cada tipo en su tarjeta,
        // con el coste, el precio y lo que deja cada bebida (a quien ve costes). **Sin pestañas**:
        // «Lo que deja» (0153) se metió en cada tipo, y solo con bebidas (Richi, 16-dic).
        id: 'bebidas',
        nombre: 'Bebidas',
        icono: IconoCoctel,
        queContesta: '¿Qué bebidas vendo, y cuánto me deja cada una?',
        vistas: [],
      },
      {
        // El menú del día, por semanas (0104). No sale si el local dice que no sirve
        // menús (`laAppParaElLocal`): se enciende en Ajustes › Tu local.
        id: 'menus',
        nombre: 'Menús',
        icono: IconoDocumento,
        queContesta: '¿Qué menú doy hoy, y cuánto me deja?',
        vistas: [],
      },
      {
        // **Carta online** (0185, maqueta 3; 0190, la parte 2): entra en el sitio que deja Canales, que
        // pasó a Estook TPV › Integraciones (su comisión y su envase). Hoy, tu enlace y tu QR y la carta
        // que subiste (antes, en Ajustes › Tu local › Tu carta); sus diseños llegan con la entrega 3, y
        // Uber Eats y Glovo, con M29 · 2.
        id: 'carta-online',
        nombre: 'Carta online',
        icono: IconoMovil,
        queContesta: '¿Qué ven mis clientes cuando abren mi carta?',
        vistas: [],
      },
      {
        id: 'analisis',
        nombre: 'Análisis',
        icono: IconoNegocio,
        queContesta: '¿Qué funciona, qué pierde dinero y qué quitaría?',
        // El equilibrio, con Omnes (M10 · 1, 0102), y tu zona, con Fogón (M10 · 2, 0104). Lo que deja
        // cada plato vive en Servicio › Jornadas › Información, «Tu carta en cuatro» (0142): las tres
        // pestañas que lo esperaban aquí se quitaron el 11-nov-2026 (0146).
        vistas: vistas('Equilibrio', 'Tu zona'),
        // **Fuera de la barra** (0190): se abre con el botón «Análisis» de Comida y de Bebidas.
        fueraDeLaBarra: true,
      },
    ],
  },

  // ── Calendario · M14 ───────────────────────────────────────────────────────
  'app.calendario': {
    id: 'calendario',
    nombre: 'Calendario',
    permiso: 'app.calendario',
    icono: IconoCalendario,
    acento: 'var(--color-app-calendario)',
    forma: 'calendario',
    queHace: 'Qué pasa cada día: turnos, entregas, limpiezas y revisiones',
    destinos: [
      {
        id: 'calendario',
        nombre: 'Calendario',
        icono: IconoCalendario,
        queContesta: '¿Qué pasa hoy, esta semana y este mes?',
        // **La Ampliación 4 (0153).** Equipo (los recordatorios del equipo, la 4 · 3),
        // Personal (lo de cada uno, con sus vacaciones y sus notas) y Propuestas (las vacaciones de
        // su gente, solo para quien las gestiona). Se entra en Equipo quien edita el Calendario
        // (el gerente y los jefes) y en Personal el resto (Richi, 24-nov).
        vistas: [
          { id: 'equipo', nombre: 'Equipo', entraQuienEdita: 'app.calendario' },
          { id: 'personal', nombre: 'Personal' },
          { id: 'propuestas', nombre: 'Propuestas', permiso: 'accion.gestionar_vacaciones' },
        ],
      },
      // **Tareas se quitó el 11-nov-2026** (0146): las limpiezas periódicas son controles del
      // APPCC (M16b), y las revisiones y las visitas, recordatorios del Calendario (M14).
      {
        id: 'turnos',
        nombre: 'Turnos',
        icono: IconoEquipo,
        queContesta: '¿Quién trabaja cada día, a qué hora y con quién?',
        vistas: [],
        // **Construido en H2 (0069), y el único sitio del horario desde el repaso
        // del 10-oct (0082).** Lo ve todo el equipo, y quien puede publicarlo tiene
        // además «Montarlo». Hasta entonces estaba también en Equipo › Horarios, y
        // eran dos sitios para lo mismo: «horarios en un solo sitio» (Richi).
      },
    ],
  },

  // ── Equipo · M13, con Personas ya construida en M4 ─────────────────────────
  'app.equipo': {
    id: 'equipo',
    nombre: 'Equipo',
    permiso: 'app.equipo',
    icono: IconoEquipo,
    acento: 'var(--color-app-equipo)',
    forma: 'lista',
    queHace: 'Quién trabaja, cuándo, cuántas horas y cuánto cuesta',
    destinos: [
      {
        // **Construido en M6½.** Llevaba desde M3 con su cartel de «llega en
        // M13», y lo que hacia falta para contestar su pregunta no era el modulo
        // entero de Equipo: eran los fichajes, que es lo que dice quien esta.
        //
        // «Resumen» desde la entrega V, como la primera pantalla de todas (0045).
        id: 'resumen',
        nombre: 'Resumen',
        icono: IconoPanel,
        queContesta: '¿Quién está hoy, quién falta y cómo van las horas?',
        vistas: [],
      },
      {
        // El primer destino construido de Equipo, y lo trajo M4: dar acceso,
        // quitarlo y devolverlo.
        id: 'personas',
        nombre: 'Personas',
        icono: IconoPersona,
        queContesta: '¿Quién tiene acceso, con qué rol, y quién no ha entrado?',
        vistas: vistas('Con acceso', 'Sin entrar todavía', 'Retirados'),
      },
      {
        // **La Ampliación 3 · 2 (0153).** Las nóminas del equipo, mes a mes, y «Subir las
        // nóminas del mes» con el PDF de la gestoría. Solo de quien lleva los datos del
        // equipo: un jefe de sala lleva a su gente sin ver lo que cobra.
        id: 'nominas',
        nombre: 'Nóminas',
        icono: IconoDocumento,
        queContesta: '¿Qué nómina tiene cada uno, y a quién le falta la de este mes?',
        vistas: [],
        permiso: 'dato.datos_del_equipo',
      },
      // Aquí estaba **Horarios** (H2 · 0069). Desde el repaso del 10-oct (0082) el
      // horario vive solo en Calendario › Turnos, y el Resumen lleva a él.
      {
        // **Construido en M6½, y es el que pedia la lista con esta palabra:**
        // «en Equipo anadir pestana Resumen». Las horas de cada uno frente a su
        // contrato, lo que hay que revisar y lo que cuestan a quien pueda verlo.
        //
        // Sustituye al destino «Fichajes» de M15, que era un cartel: fichar se
        // hace desde el Panel —un cocinero no tiene la app Equipo— y los fichajes
        // de cada persona estan en su ficha. Lo que sigue siendo M15 es la parte
        // laboral de encima —contratos, ausencias, convenio, el informe para la
        // inspeccion— y entrara como vistas de este mismo destino.
        //
        // **«Fichajes» desde la entrega V**: «Resumen» pasó a ser el nombre de la
        // primera pantalla de cada app, y dos «Resumen» en la misma app son dos
        // puertas con el mismo cartel (0045).
        id: 'fichajes',
        nombre: 'Fichajes',
        icono: IconoReloj,
        queContesta: '¿Cuántas horas lleva cada uno, quién se pasa y cuánto cuesta?',
        vistas: [],
      },
    ],
  },

  // ── Servicio · M16 ─────────────────────────────────────────────────────────
  'app.servicio': {
    id: 'servicio',
    nombre: 'Servicio',
    permiso: 'app.servicio',
    icono: IconoServicio,
    acento: 'var(--color-app-servicio)',
    forma: 'panel',
    queHace: 'El día a día: la jornada, los empleados, las reservas, el reparto y el APPCC',
    destinos: [
      {
        id: 'jornada',
        nombre: 'Jornadas',
        icono: IconoServicio,
        queContesta: '¿Qué está pasando ahora mismo en el local?',
        // **El cierre es una vista de la jornada, no un destino.** Cerrar la
        // jornada es el final de la jornada, no otro sitio; y separarlo gastaba
        // una de las cuatro posiciones de la app en algo que se hace una vez al
        // día, dejando fuera el reparto.
        //
        // El cierre es el cierre de caja de M6½, por donde entran las ventas de quien
        // no conecta un TPV, y desde M16a **cierra el día** en tres pasos (0105).
        // «En marcha» es lo que pasa ahora en el local, y se refresca sola (M16a).
        //
        // **Caja es la del TPV de Estook** (M20C): apertura con fondo, entradas y
        // salidas con motivo y arqueo. No es lo mismo que «Cierre», y por eso son
        // dos vistas: la caja es lo que pasa durante el servicio, y el cierre es
        // el resumen del día —que con el TPV propio **se rellena solo** desde
        // ella— (Anexo, 5.5). Sin TPV de Estook, el cierre se sigue escribiendo a
        // mano y Caja no llega nunca a tener contenido.
        //
        // El orden es el de la tabla de B5, que es el de un día: qué está pasando,
        // la caja mientras se sirve, y el cierre al final. **No es el orden en el
        // que se han construido**, y por eso se entra por `dondeEntraEnElDestino`
        // y no por la primera. Con M16a, la primera ya es la que funciona.
        //
        // **Desde la pausa del 8-nov (0142)**: «En marcha» pasa a **Información** —lo que se
        // vende, con una línea en vivo arriba si es hoy— y la vista «Caja» sale: la caja se abre
        // y se cierra en Estook TPV (T7), y aquí se ven sus cierres, en «Cierre».
        vistas: vistas('Información', 'Cierre'),
      },
      {
        // **El APPCC (0236)**: el día a día, los alérgenos (0238), los papeles (0239) y su historial. Lo ve quien lo lleva y quien tiene algo asignado; en el plan de gestión es una app sola.
        id: 'appcc',
        nombre: 'APPCC',
        icono: IconoInspeccion,
        queContesta: '¿Qué toca hoy en la cocina, y qué no está bien?',
        permiso: 'accion.apuntar_appcc',
        vistas: [
          { id: 'hoy', nombre: 'Hoy' },
          { id: 'alergenos', nombre: 'Alérgenos' },
          { id: 'papeles', nombre: 'Papeles', permiso: 'accion.llevar_appcc' },
          { id: 'historial', nombre: 'Historial', permiso: 'accion.llevar_appcc' },
        ],
      },
      {
        // **La pausa del 8-nov, P3 (0142)**: lo que vende cada uno y por hora fichada, con su
        // objetivo. Entre Jornadas y Ventas, como pidió Richi. La lista, solo para quien ve las
        // ventas; cada camarero ve el suyo, si el gerente lo deja. Solo con Estook TPV.
        id: 'empleados',
        nombre: 'Empleados',
        icono: IconoEquipo,
        queContesta: '¿Quién vende más, por hora, y cómo va cada uno con su objetivo?',
        vistas: [],
      },
      {
        // **La Ampliación 5 · 2 (0153)**: las reservas de cada día, para vigilarlas (Richi, 26-nov), y la
        // web de reservas del local con el código para su propia web. Se ponen y se sientan en Estook TPV.
        id: 'reservas',
        nombre: 'Reservas',
        icono: IconoCalendario,
        queContesta: '¿Quién viene hoy, a qué hora y en qué mesa?',
        vistas: [],
      },
      // **Ventas sale de Servicio** (0145; Richi, 10-nov): Tickets y facturas vive en Negocio › Ventas,
      // con el Resumen y los Cobros. Lo de Hacienda y el dinero, en un sitio; Servicio, el día a día.
      {
        /*
          Delivery · el reparto, que entra por aquí.

          Es el sitio, no la integración: «ninguna integración se da por disponible
          hasta verificar sus requisitos y capacidades reales» (Evolución 1.0,
          capítulo 16), y el módulo que la construye es M29.

          Va en Servicio y no en Carta porque lo que se mira aquí son **los pedidos
          que están entrando ahora**, que es la pregunta de Servicio: «¿qué está
          pasando hoy?». Lo que se publica en cada canal y a qué precio es de
          Carta, y ahí vive con su módulo.

          Es lo mismo que se hizo con Fogón en M6 (decisión 0015): el sitio se
          decide ahora, porque dónde vive algo es navegación, y dejarlo para el
          módulo obliga a rehacer la barra cuando llegue.
        */
        id: 'delivery',
        nombre: 'Delivery',
        icono: IconoReparto,
        queContesta: '¿Qué pedidos están entrando, y de qué canal?',
        vistas: [],
        modulo: 'M29',
      },
    ],
  },

  // ── Negocio · M21 ──────────────────────────────────────────────────────────
  'app.negocio': {
    id: 'negocio',
    nombre: 'Negocio',
    permiso: 'app.negocio',
    icono: IconoNegocio,
    acento: 'var(--color-app-negocio)',
    forma: 'panel',
    queHace: 'Cómo va, dónde se va el margen y qué debería cambiar',
    destinos: [
      {
        // **Construido en M6½, y solo la parte que tiene datos.** Con el cierre
        // de caja, Estook sabe por fin lo que entra, asi que puede decir lo que
        // se factura, lo que se gasta de genero y que porcentaje es uno del otro.
        //
        // Sustituye al «Resumen» de M21, que era un cartel: el resumen del
        // restaurante **empieza** por lo que entra, y eso ya se puede decir. Lo
        // que M21 anadira —el margen entero, la comparativa con el ano pasado—
        // entra como vistas de este mismo destino, y Pulse sigue en el suyo.
        id: 'ventas',
        nombre: 'Ventas',
        icono: IconoNegocio,
        queContesta: '¿Cuánto ha entrado, y cuánto de eso se ha ido en género?',
        // **Cuatro pestañas** (0145; Richi, 10-nov): el Resumen (lo facturado, el ticket medio, el food
        // cost y cómo se cobró), los Cobros uno a uno (lo entregado y el cambio), **Por producto** (lo
        // cobrado plato a plato con lo que costó, M20 · 1, 0149) y Tickets y facturas, lo de Hacienda,
        // que estaba en Servicio. Los camareros facturan en Estook TPV.
        vistas: [
          { id: 'resumen', nombre: 'Resumen', permiso: 'dato.ventas' },
          { id: 'cobros', nombre: 'Cobros', permiso: 'dato.ventas' },
          { id: 'por-producto', nombre: 'Por producto', permiso: 'dato.ventas' },
          {
            id: 'tickets-y-facturas',
            nombre: 'Tickets y facturas',
            permiso: 'accion.factura_de_un_ticket',
          },
        ],
      },
      {
        // **R2 (decisión 0053).** «Por correo al gerente: ventas, food cost, merma y
        // horas.» Primero una pantalla, y el correo es su resumen: Tu día, Tu semana
        // y Tu mes, cada uno cerrado y frente al de antes. Richi eligió que fuera una
        // sección propia, y no dentro de Pulse, que no dice a nadie que ahí estén.
        id: 'informes',
        nombre: 'Informes',
        icono: IconoDocumento,
        queContesta: '¿Cómo fue ayer, la semana pasada y el mes pasado?',
        vistas: vistas('Día', 'Semana', 'Mes'),
      },
      // **Pulse y Costes se quitaron el 11-nov-2026** (0146): Pulse sale del plan, y lo de Costes
      // ya estaba en Ventas, Mermas, Escandallos y Consumo.
      {
        // **Con la nota en Google desde R2 (0053)**: la nota, sus reseñas y cómo ha
        // ido, puesta al día cada tres días y al mirarla. Leer y contestar cada reseña
        // espera a que Google apruebe Business Profile (M23), y la pantalla lo dice.
        id: 'resenas',
        nombre: 'Reseñas',
        icono: IconoCarta,
        queContesta: '¿Qué dicen de nosotros y qué hace la competencia?',
        vistas: [],
      },
    ],
  },

  // **Cuaderno se quitó el 11-nov-2026** (0146): lo del turno siguiente va en el Tablón, las notas
  // personales en el Calendario y el mantenimiento en el APPCC.
};

/** Las siete, en el orden de la rueda. */
export const APPS: readonly App[] = ORDEN_DE_LA_RUEDA.map((permiso) => CATALOGO[permiso]);

/**
 * **Cuentas**, la app del plan de gestión en el sitio de Negocio (0232, maqueta 9): sin ventas una a
 * una, lo que se mira es de lo que se vende cuánto se va. Es de quien ve Negocio, con su mismo permiso:
 * al pasar a Pro, vuelve Negocio sola.
 */
export const CUENTAS: App = {
  id: 'cuentas',
  nombre: 'Cuentas',
  permiso: 'app.negocio',
  icono: IconoNegocio,
  acento: 'var(--color-app-negocio)',
  forma: 'panel',
  queHace: 'Lo que se vende, y cuánto se va en género y en personal',
  destinos: [
    {
      id: 'resumen',
      nombre: 'Cuentas',
      icono: IconoNegocio,
      queContesta: '¿De lo que se vende, cuánto se va y cuánto queda?',
      vistas: [],
    },
    {
      // Los que se emitieron con Estook TPV antes de bajar de plan: se ven y se descargan siempre.
      id: 'tickets-y-facturas',
      nombre: 'Tickets y facturas',
      icono: IconoDocumento,
      queContesta: '¿Qué tickets y facturas emití con Estook TPV?',
      permiso: 'accion.factura_de_un_ticket',
      vistas: [],
      fueraDeLaBarra: true,
    },
  ],
};

/**
 * **El APPCC en el plan de gestión** (0236): va en todos los planes, y ahí Servicio no lleva nada más. Es la
 * misma app y la misma dirección, con su nombre: «APPCC › APPCC» no se despliega.
 */
export const EL_APPCC: App = {
  ...CATALOGO['app.servicio'],
  nombre: 'APPCC',
  icono: IconoInspeccion,
  queHace: 'Lo que hay que mirar cada día en la cocina',
  destinos: CATALOGO['app.servicio'].destinos.filter((d) => d.id === 'appcc'),
};

/**
 * La app como es en el plan de gestión (0232), o nada si no la lleva: de Servicio, solo el APPCC; con Cuentas en vez
 * de Negocio, y sin lo que sale de cada venta. Lo niega el servidor; esto es no enseñar un botón que
 * va a decir que no.
 */
export function laAppEnGestion(app: App): App | null {
  if (app.id === 'servicio') return EL_APPCC;
  if (app.id === 'negocio') return CUENTAS;
  if (app.id === 'carta') {
    return { ...app, destinos: app.destinos.filter((d) => d.id !== 'analisis') };
  }
  if (app.id === 'almacen') {
    return {
      ...app,
      destinos: app.destinos.map((d) =>
        d.id === 'movimientos' ? { ...d, vistas: d.vistas.filter((v) => v.id !== 'ventas') } : d,
      ),
    };
  }
  return app;
}

/**
 * A dónde lleva en el plan de gestión una dirección que ahí no existe: la de un aviso guardado, la de
 * un correo o la de antes de bajar de plan. Nada, si esa dirección vale tal cual.
 */
export function laDireccionEnGestion(ruta: string): string | null {
  if (/\/tickets-y-facturas\/?$/.test(ruta)) {
    return ruta.startsWith('/cuentas/') ? null : '/cuentas/tickets-y-facturas';
  }
  if (/^\/servicio\/appcc(\/|$)/.test(ruta)) return null;
  if (/^\/(servicio|negocio)(\/|$)/.test(ruta)) return '/cuentas/resumen';
  if (/^\/carta\/analisis(\/|$)/.test(ruta)) return '/carta/carta/por-secciones';
  if (/^\/almacen\/movimientos\/ventas\/?$/.test(ruta)) return '/almacen/movimientos/historial';
  return null;
}

/** Y al revés: Cuentas, en un plan que lleva Negocio (un enlace de cuando se tenía Gestión). */
export function laDireccionFueraDeGestion(ruta: string): string | null {
  if (!/^\/cuentas(\/|$)/.test(ruta)) return null;
  return /tickets-y-facturas/.test(ruta) ? '/negocio/ventas/tickets-y-facturas' : '/negocio/ventas';
}

/** El Panel no es una de las siete: es la pantalla de inicio y no entra en la rueda. */
export const PANEL = {
  id: 'panel',
  nombre: 'Panel',
  permiso: 'app.panel',
  // La casa: el Panel es el inicio (0084). `IconoPanel` queda para el Resumen de cada app.
  icono: IconoInicio,
  acento: 'var(--color-app-panel)',
  forma: 'panel',
  destinos: [],
  queHace: 'Lo que hay que atender hoy, de un vistazo',
} as const satisfies App;

export function appPorId(id: string): App | undefined {
  return id === CUENTAS.id ? CUENTAS : APPS.find((app) => app.id === id);
}

export function appPorPermiso(permiso: PermisoDeApp): App | undefined {
  return (CATALOGO as Partial<Record<PermisoDeApp, App>>)[permiso];
}

/**
 * Los destinos que existen de verdad, que son los que van en la barra de abajo.
 *
 * **Es la funcion que arregla las pestanas muertas.** Un destino con `modulo`
 * puesto no ha sido construido todavia: se cuenta en el menu lateral y en la
 * pantalla de «lo que llega», y no le quita el hueco a lo que si funciona.
 */
export function destinosConstruidos(app: App): readonly Destino[] {
  return app.destinos.filter(
    (destino) => destino.modulo === undefined && destino.fueraDeLaBarra !== true,
  );
}

/**
 * La app que es una sola pantalla con su mismo nombre, como Cuentas en el plan de gestión (0232): «Cuentas ›
 * Cuentas» no dice nada, así que ni se despliega en el menú ni cambia la barra de abajo.
 */
export function esUnaSolaPantalla(app: App): boolean {
  const destinos = destinosConstruidos(app);
  return destinos.length === 1 && destinos[0]?.nombre === app.nombre;
}

/**
 * La app como la ve quien la mira: sin los destinos que piden un permiso que no tiene
 * (19-oct). `puede` lo pone quien sabe de permisos, la app; aquí solo se filtra.
 */
export function laAppParaQuien(app: App, puede: (permiso: Permiso) => boolean): App {
  const destinos = app.destinos.filter((d) => d.permiso === undefined || puede(d.permiso));
  return destinos.length === app.destinos.length ? app : { ...app, destinos };
}

/**
 * La app como es en este local: sin los destinos que el local ha dicho que no usa
 * (`carta/menus` si no sirve menús, 0104). Su dirección sigue valiendo: la pantalla
 * dice cómo encenderlo.
 */
export function laAppParaElLocal(app: App, escondidos: readonly string[]): App {
  const destinos = app.destinos.filter((d) => !escondidos.includes(`${app.id}/${d.id}`));
  return destinos.length === app.destinos.length ? app : { ...app, destinos };
}

/** Todos los que se pueden abrir, también los que no van en la barra: para el buscador. */
export function destinosQueSeAbren(app: App): readonly Destino[] {
  return app.destinos.filter((destino) => destino.modulo === undefined);
}

/** Los que todavia no estan, para poder decirlo en su sitio. */
export function destinosQueLlegan(app: App): readonly Destino[] {
  return app.destinos.filter((destino) => destino.modulo !== undefined);
}

/** Donde entra una app: su primer destino construido, o el primero que haya. */
export function dondeEntra(app: App): Destino | undefined {
  return destinosConstruidos(app)[0] ?? app.destinos[0];
}

/**
 * Las vistas que existen de verdad dentro de un destino.
 *
 * Es la hermana de `destinosConstruidos` un piso mas abajo, con una diferencia
 * que importa: **una vista pendiente si se ensena** en el control segmentado, a
 * proposito. Un destino sin construir en la barra de abajo es una pestana muerta
 * que roba una de cuatro posiciones; una vista apagada que dice «Caja · llega con
 * M20C» no roba nada y contesta «y la caja, donde esta?» antes de que nadie la
 * busque.
 */
export function vistasConstruidas(destino: Destino): readonly Vista[] {
  return destino.vistas.filter((vista) => vista.modulo === undefined);
}

/**
 * La vista por la que se entra a un destino: **la primera construida**, y si no
 * hay ninguna construida, la primera de todas.
 *
 * ── Por que no es `vistas[0]` ───────────────────────────────────────────────
 *
 * Porque el orden de las vistas lo manda la tabla de B5, y esa tabla esta escrita
 * en el orden en el que se **entienden**, no en el que se han construido:
 * «En marcha · Caja · Cierre» es el orden de un dia. Con `vistas[0]`, abrir
 * Servicio · Jornada caeria en «En marcha», que es M16, y **la pantalla que de
 * verdad funciona —el cierre de caja de M6½— quedaria escondida detras de un
 * cartel** de «todavia no».
 *
 * Es exactamente el fallo de las pestanas muertas de B5, un piso mas abajo, y se
 * arregla igual que arriba: `dondeEntra` tampoco es `destinos[0]`.
 *
 * Si no hay ninguna construida se devuelve la primera igualmente, porque el
 * destino entero sera entonces un cartel y la direccion tiene que seguir siendo
 * copiable y compartible.
 */
/**
 * Las vistas que se enseñan arriba (repaso del 10-oct): las de siempre, y de las que
 * solo salen si tienen algo, las que lo tienen (`conAlgo`, que lo dice la pantalla de
 * dentro) **y la que se está mirando**, que no desaparece debajo de quien la mira.
 * Mientras no se sabe, `conAlgo` va vacío y no salen: así no parpadean al entrar.
 */
export function vistasQueSeEnsenan(
  destino: Destino,
  activa: string | undefined,
  conAlgo: readonly string[],
): readonly Vista[] {
  return destino.vistas.filter(
    (v) => v.soloSiTieneAlgo !== true || v.id === activa || conAlgo.includes(v.id),
  );
}

export function dondeEntraEnElDestino(
  destino: Destino,
  puedeEditarlo?: (permiso: Permiso) => boolean,
): Vista | undefined {
  const construidas = vistasConstruidas(destino).filter(
    (v) => v.entraQuienEdita === undefined || puedeEditarlo?.(v.entraQuienEdita) === true,
  );
  return construidas[0] ?? vistasConstruidas(destino)[0] ?? destino.vistas[0];
}

/**
 * Si la vista de entrada depende de quién entra (`entraQuienEdita`): entonces la dirección del
 * destino **no nombra vista**, y es la pantalla, que sabe quién entra, la que la elige.
 */
export function entraSegunQuien(destino: Destino): boolean {
  return destino.vistas.some((v) => v.entraQuienEdita !== undefined);
}

export function destinoPorId(app: App, id: string): Destino | undefined {
  return app.destinos.find((destino) => destino.id === id);
}

/** La direccion de un destino, con su vista de entrada si tiene vistas. */
export function rutaDe(app: App, destino?: Destino, vista?: Vista): string {
  const elDestino = destino ?? dondeEntra(app);
  if (elDestino === undefined) return `/${app.id}`;
  const laVista =
    vista ?? (entraSegunQuien(elDestino) ? undefined : dondeEntraEnElDestino(elDestino));
  return laVista === undefined
    ? `/${app.id}/${elDestino.id}`
    : `/${app.id}/${elDestino.id}/${laVista.id}`;
}
