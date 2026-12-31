#!/usr/bin/env node
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Traer los iconos de Lucide (Parte B3 del Plan).
 *
 * «Lucide (licencia ISC, uso libre incluido comercial). Se descargan los SVG y se
 * guardan en `packages/iconos/`; **no se instala la libreria entera** ni se carga
 * nada desde fuera. [...] Se extraen solo los SVG que se usan [...] El resto se
 * tira.»
 *
 *   node herramientas/traer-iconos.mjs
 *
 * Se ejecuta una sola vez y lo que sale se sube al repositorio. Anadir un icono
 * es anadir una linea a la lista de abajo y volver a ejecutarlo.
 *
 * ── Sobre SVGO ───────────────────────────────────────────────────────────────
 *
 * B3 propone `npx svgo`. Aqui no hace falta, y meter una dependencia que no hace
 * falta va contra E1. Los SVG de Lucide ya vienen normalizados: **todos** traen
 * la misma cabecera (24x24, `stroke="currentColor"`, `stroke-width="2"`,
 * `fill="none"`, extremos redondeados) y solo cambian en las figuras de dentro.
 *
 * Asi que lo que se hace es mejor que optimizarlos: se **descarta** la cabecera
 * entera y se guarda solo lo de dentro. La cabecera la pone una sola vez el
 * componente, con el trazo de 1,75 px que pide el Plan. Un icono deja de ser
 * 300 bytes de SVG y pasa a ser la figura y nada mas.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const PAQUETE = join(RAIZ, 'packages/iconos');

/** La version se fija a proposito: que dos personas ejecuten esto y salga lo mismo. */
const VERSION = '0.469.0';

/**
 * Los iconos que se usan. Cada uno con el nombre del componente que genera.
 *
 * Si un icono no esta aqui, no existe en Estook. Es lo que impide que acaben
 * entrando mil iconos «por si acaso» y que dos pantallas usen dos flechas
 * distintas para lo mismo.
 */
const ICONOS = {
  // ── Las ocho apps, el Panel y Fogon (tabla de B3) ──────────────────────────
  'layout-dashboard': 'Panel',
  package: 'Almacen',
  calculator: 'Escandallos',
  'book-open': 'Carta',
  'calendar-days': 'Calendario',
  users: 'Equipo',
  'clipboard-check': 'Servicio',
  'trending-up': 'Negocio',
  'notebook-pen': 'Cuaderno',
  flame: 'Fogon',
  // El Panel es el inicio, y desde las bases firmes (0084) lleva la casa: el
  // `layout-dashboard` se queda para el «Resumen» de cada app, y el ✦ para «Apps».
  // Con el mismo dibujo para el Panel y para cada Resumen, «Apps» y «Resumen»
  // parecían cambiados (Richi, 14-oct).
  house: 'Inicio',

  // ── La barra y la cabecera ─────────────────────────────────────────────────
  settings: 'Ajustes',
  bell: 'Avisos',
  'message-square': 'Chat',
  // El menú lateral del ordenador y las gráficas que se abren (la experiencia, 0083).
  'panel-left-close': 'Plegar',
  'panel-left-open': 'Desplegar',
  'chevrons-up-down': 'Cambiar',
  'maximize-2': 'Ampliar',
  search: 'Buscar',
  user: 'Persona',
  'log-out': 'Salir',
  'building-2': 'Organizacion',
  'map-pin': 'Local',
  menu: 'Menu',
  ellipsis: 'Mas',
  'layout-grid': 'Rejilla',

  // ── Moverse ────────────────────────────────────────────────────────────────
  'chevron-down': 'FlechaAbajo',
  'chevron-up': 'FlechaArriba',
  'chevron-left': 'FlechaIzquierda',
  'chevron-right': 'FlechaDerecha',
  'arrow-left': 'Atras',
  'arrow-right': 'Adelante',
  'external-link': 'AbrirFuera',

  // ── Hacer ──────────────────────────────────────────────────────────────────
  plus: 'Anadir',
  check: 'Hecho',
  x: 'Cerrar',
  pencil: 'Editar',
  'trash-2': 'Borrar',
  'undo-2': 'Deshacer',
  'rotate-ccw': 'Reintentar',
  'sliders-horizontal': 'Filtros',
  download: 'Descargar',
  'file-text': 'Documento',

  // ── Como esta la cosa ──────────────────────────────────────────────────────
  'circle-check': 'Bien',
  'triangle-alert': 'Atencion',
  'circle-alert': 'Mal',
  info: 'Info',
  inbox: 'Vacio',
  clock: 'Reloj',
  'wifi-off': 'SinConexion',
  eye: 'Ver',
  'eye-off': 'NoVer',

  // ── El APPCC (0236) ────────────────────────────────────────────────────────
  thermometer: 'Termometro',
  droplets: 'Gotas',
  bug: 'Plagas',
  delete: 'BorrarCifra',
  'paw-print': 'Animales',

  // ── Ajustes ────────────────────────────────────────────────────────────────
  type: 'TamanoDeLetra',
  languages: 'Idioma',
  // Un teclado, y **no el simbolo de accesibilidad**. Ese simbolo dice «esto es
  // para personas con discapacidad», y lo que hay debajo no lo es: reducir el
  // movimiento y manejarse con el teclado los usa cualquiera, y ademas no son
  // opciones que se activen aqui, es como esta hecha la aplicacion. Cada linea
  // lleva ahora el icono de lo que cuenta.
  keyboard: 'Teclado',
  // El tema, en Ajustes. Tres opciones y dos iconos: el sol vale para «claro» y
  // para «el del sistema», porque lo que dibuja es «la aplicacion se ve como se
  // ve tu aparato» y no un tercer estado. Un icono inventado para «sistema»
  // seria un simbolo que nadie reconoce.
  sun: 'Sol',
  moon: 'Luna',
  // Y el color de marca, en la tarjeta de la marca.
  palette: 'Color',

  // ── M6½ · fichar, la merma y el cierre de caja ─────────────────────────────
  //
  // La camara es para la merma y para el Z del cierre, y **hoy sale apagada**:
  // leer una foto es Fogon (M22). Se trae ahora porque el sitio del boton ya
  // existe y un hueco sin icono se lee como un fallo, no como algo que llega.
  camera: 'Camara',
  // «Nuestras fotos» (0199, punto 24): las que pone Estook.
  images: 'Fotos',
  // Fichar entrar y salir. Dos iconos distintos y no una flecha girada: en un
  // movil, a las siete de la manana, la diferencia entre entrar y salir tiene que
  // verse sin leer.
  'log-in': 'Entrar',
  // Donde se ficho. `map-pin` ya esta cogido para el local, asi que la ubicacion
  // de un fichaje lleva la diana, que es lo que dibuja «aqui mismo».
  crosshair: 'Ubicacion',
  // Quitar genero de un golpe desde la lista, al lado del mas.
  minus: 'Quitar',
  // El dinero del cierre de caja.
  euro: 'Dinero',

  // ── Reparto · los canales de delivery (M29) ────────────────────────────────
  //
  // El icono es de la **categoria**, no de la marca: la bici del repartidor vale
  // para Uber Eats, para Glovo y para el chaval que reparte por su cuenta. Los
  // logotipos de las marcas no se meten en el paquete de iconos —son de otros, y
  // llevan sus reglas de uso—: cada canal lleva el suyo cuando se conecte de
  // verdad, en M29.
  bike: 'Reparto',

  // ── El repaso del 25-sep (0049) ────────────────────────────────────────────
  //
  // Lo congelado, que ahora va aparte y avisa por el tiempo que lleva; el lector
  // de códigos (entrega L, adelantada); la chincheta del Tablón, que es lo que
  // sujeta un papel en el corcho de una cocina; y subir la carta del local.
  snowflake: 'Congelado',
  'scan-barcode': 'Escanear',
  pin: 'Tablon',
  upload: 'Subir',
  // C1 · el chat (0073): mandar, grabar una nota de voz, adjuntar, responder, silenciar
  // un canal, oír y parar una nota, y poner una reacción.
  'send-horizontal': 'Enviar',
  mic: 'Microfono',
  paperclip: 'Adjuntar',
  reply: 'Responder',
  'bell-off': 'Silenciado',
  play: 'Reproducir',
  pause: 'Pausa',
  square: 'Detener',
  'smile-plus': 'Reaccionar',
  'check-check': 'Leido',

  // ── M9 · 2 · fichas y escandallos (0087) ───────────────────────────────────
  //
  // Vincular un plato a lo que se vende tal cual (la cadena, y romperla para
  // desvincular); el modo cocina, con el gorro; el historial de la receta; y lo que
  // la carta le dice al cliente además de los alérgenos: vegetariano (la hoja) y
  // vegano (el brote). Los catorce alérgenos y el chile son dibujos propios, en
  // `alergenos.tsx`: Lucide no los tiene todos y tienen que ir juntos.
  link: 'Vincular',
  copy: 'Copiar',
  unlink: 'Desvincular',
  'chef-hat': 'ModoCocina',
  history: 'Historial',
  leaf: 'Vegetariano',
  sprout: 'Vegano',

  // ── La pausa del 5-nov · R2 · 1 · la sala y la mesa (0131) ─────────────────
  //
  // Cómo va cada mesa en el plano (comiendo, para cobrar, libre), y la hoja de la mesa:
  // moverla (cambiar, juntar, pasar), la cuenta y cobrar, y lo de «···» (comensales,
  // tienen prisa, sacadlo todo o por pases, reimprimir). Los comensales, con `users`, que
  // ya es `IconoEquipo`. Richi, 5-nov: los iconos, de una colección profesional; nunca
  // dibujados a mano.
  utensils: 'Comiendo',
  'receipt-euro': 'Cuenta',
  circle: 'Libre',
  'arrow-left-right': 'Mover',
  replace: 'CambiarDeMesa',
  merge: 'Juntar',
  // Para llevar (0253): el teléfono del cliente.
  phone: 'Telefono',
  // El reparto del local (0255): «Ir» abre el mapa, y «De la nevera», las bebidas que no hay que dejarse.
  navigation: 'Ir',
  refrigerator: 'Nevera',
  'credit-card': 'Cobrar',
  zap: 'Prisa',
  'list-ordered': 'Pases',
  printer: 'Imprimir',
  lock: 'Candado',

  // ── La pausa del 5-nov · R3 · Ajustes y secciones (0133) ───────────────────
  //
  // Los Ajustes del TPV, con los iconos de Lucide de la maqueta aprobada (antes eran trazos
  // a mano): lo agotado, los productos y precios, los aparatos, la declaración, la caja, el
  // comandero y la pantalla de cocina; y el asa para arrastrar las secciones.
  ban: 'Agotado',
  tag: 'Etiqueta',
  'monitor-smartphone': 'Aparatos',
  'scroll-text': 'Declaracion',
  monitor: 'Caja',
  smartphone: 'Movil',
  tablet: 'Tableta',
  'grip-vertical': 'Arrastrar',
  // **Los treinta iconos de las secciones** (`ICONOS_DE_LA_SECCION` de @estook/dominio): los
  // pone Estook por el nombre y el local los cambia. Hamburguesa y paella no existen en
  // Lucide: van con el bocadillo y la olla. `leaf` y `chef-hat` ya estaban (Vegetariano,
  // ModoCocina) y valen igual.
  beer: 'Cerveza',
  wine: 'Vino',
  martini: 'Coctel',
  'cup-soda': 'Refresco',
  'glass-water': 'Agua',
  coffee: 'Cafe',
  milk: 'Leche',
  croissant: 'Desayuno',
  sandwich: 'Bocadillo',
  pizza: 'Pizza',
  salad: 'Ensalada',
  soup: 'Sopa',
  beef: 'Carne',
  drumstick: 'Pollo',
  ham: 'Embutido',
  fish: 'Pescado',
  shell: 'Marisco',
  'egg-fried': 'Huevo',
  'cooking-pot': 'Olla',
  wheat: 'Pan',
  'cake-slice': 'Postre',
  'ice-cream-cone': 'Helado',
  cookie: 'Galleta',
  cherry: 'Fruta',
  citrus: 'Citrico',
  baby: 'Infantil',
  star: 'Estrella',
  'utensils-crossed': 'Cubiertos',
  // El rediseño (0148): «Para llevar» en la barra de arriba de Estook TPV.
  'shopping-bag': 'ParaLlevar',
  // La Ampliación 3 (0153): la ficha del trabajador. La palmera de las vacaciones (Richi,
  // 24-nov: «vacaciones, una palmera»), la tarjeta de la ficha y el maletín de lo laboral.
  'tree-palm': 'Palmera',
  // Los estados de la mesa (0163; Richi, 4-dic): la silla de la libre y el bloc de «Sin pedir». La
  // copa, el gorro, el check, la llama, la tarjeta, la alerta y la campana ya estaban.
  armchair: 'Silla',
  'clipboard-list': 'Comanda',
  'id-card': 'Ficha',
  briefcase: 'Maletin',
  // La Ampliación 4 · 3 (0153): el calendario del equipo, cada tipo con su icono (Richi, 24-nov).
  sparkles: 'Limpieza',
  'shield-check': 'Inspeccion',
  'graduation-cap': 'Formacion',
  wrench: 'Reparar',
  'sticky-note': 'Nota',
  // La caja 1.10.0 (0179): el cajón (Richi, 10-dic: «el botón de abrir el cajón, con el símbolo de la
  // caja»), y por dónde va cada impresora en «Añadir» y en «Ayuda para conectar».
  archive: 'Cajon',
  usb: 'Usb',
  bluetooth: 'Bluetooth',
  wifi: 'Wifi',
  'circle-help': 'Ayuda',
  // «¿Ya estaba hecho?» (0199, 27): por qué se quita un plato o se anula una mesa, cada motivo con su
  // dibujo, para no tener que leerlo en pleno servicio.
  'thumbs-down': 'NoGusta',
  'receipt-text': 'NoPedido',
  'clock-alert': 'Tarda',
  frown: 'Disgusto',
  'pencil-line': 'Escribir',
  'package-check': 'SinEmpezar',
  wallet: 'Cartera',
  hourglass: 'Esperando',
  'corner-up-left': 'Devolver',

  // ── El menú del admin (0245) ───────────────────────────────────────────────
  handshake: 'Acuerdo',
  'key-round': 'Llave',
  shapes: 'Formas',
};

async function traer(nombre) {
  const url = `https://unpkg.com/lucide-static@${VERSION}/icons/${nombre}.svg`;
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`${nombre}: ${respuesta.status} en ${url}`);
  return respuesta.text();
}

/**
 * Se queda con lo de dentro del `<svg>` y tira la cabecera.
 *
 * Tambien quita los atributos que ya pone el componente, para que un icono no
 * pueda traer su propio color ni su propio grosor por su cuenta.
 */
function figuraDe(svg, nombre) {
  const dentro = /<svg[^>]*>([\s\S]*?)<\/svg>/.exec(svg);
  if (!dentro) throw new Error(`${nombre}: no parece un SVG`);

  return dentro[1]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s*(stroke|fill|stroke-width|stroke-linecap|stroke-linejoin)="[^"]*"/g, '')
    .replace(/\s+/g, ' ')
    .replace(/> </g, '><')
    .trim();
}

await rm(join(PAQUETE, 'svg'), { recursive: true, force: true });
await mkdir(join(PAQUETE, 'svg'), { recursive: true });

const nombres = Object.keys(ICONOS).sort();
const figuras = new Map();

for (const nombre of nombres) {
  const svg = await traer(nombre);
  const figura = figuraDe(svg, nombre);
  figuras.set(nombre, figura);

  // El SVG se guarda tambien tal cual, ya limpio: B3 pide que esten en
  // `packages/iconos/svg`, y hay sitios (un correo, un PDF) donde hace falta el
  // fichero y no el componente.
  await writeFile(
    join(PAQUETE, 'svg', `${nombre}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${figura}</svg>\n`,
    'utf8',
  );
}

// ── El fichero generado ───────────────────────────────────────────────────────

const cabecera = `/* GENERADO por herramientas/traer-iconos.mjs · no se edita a mano.
 *
 * Iconos de Lucide ${VERSION} (licencia ISC), descargados y reducidos a su figura.
 * Para anadir uno: se apunta en la lista de la herramienta y se vuelve a ejecutar.
 */
import { crearIcono } from './crearIcono.tsx';
`;

const cuerpo = nombres
  .map((nombre) => {
    const componente = ICONOS[nombre];
    const figura = figuras.get(nombre).replace(/'/g, "\\'");
    return `\n/** Lucide \`${nombre}\` */\nexport const Icono${componente} = crearIcono(\n  '${nombre}',\n  '${figura}',\n);`;
  })
  .join('\n');

await writeFile(join(PAQUETE, 'src/generados.tsx'), `${cabecera}${cuerpo}\n`, 'utf8');

const bytes = [...figuras.values()].reduce((total, f) => total + f.length, 0);
console.log(`${nombres.length} iconos · ${(bytes / 1024).toFixed(1)} KB de figuras`);
console.log('  packages/iconos/svg/*.svg');
console.log('  packages/iconos/src/generados.tsx');
