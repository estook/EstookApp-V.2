import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ORDEN_DE_LA_RUEDA, appsVisibles, type PermisosResueltos } from '@estook/permisos';
import {
  APPS,
  CUENTAS,
  EL_APPCC,
  MODULOS,
  PANEL,
  appPorId,
  appPorPermiso,
  destinoPorId,
  destinosConstruidos,
  destinosQueSeAbren,
  destinosQueLlegan,
  dondeEntra,
  dondeEntraEnElDestino,
  esUnaSolaPantalla,
  laAppParaQuien,
  laAppEnGestion,
  laDireccionEnGestion,
  laDireccionFueraDeGestion,
  laAppParaElLocal,
  rutaDe,
  vistasConstruidas,
  vistasQueSeEnsenan,
} from './apps.ts';

/**
 * M3 · las ocho apps (Partes B3 y B5 del Plan).
 *
 * Este catalogo es el unico dueno de «que apps hay y por donde se navegan».
 *
 * ── Por que esta prueba lee el Plan en vez de llevarlo copiado ───────────────
 *
 * Porque la version de antes lo llevaba copiado, y **por eso estuvo en verde
 * mientras contradecia al documento maestro**. La tabla de B5 dice que Negocio
 * tiene `Resumen · Pulse · Costes · Más`; el catalogo del codigo ponia «Reseñas»
 * donde iba «Pulse»; y la prueba, que existia justo para cuadrar las dos cosas,
 * tenia dentro una tercera copia con el mismo fallo que el codigo. Tres sitios,
 * dos valores, y la comprobacion del lado equivocado.
 *
 * Es exactamente la leccion 12 de «como trabajamos» —«lo que no se mide, no esta
 * probado»— y su hermana pequena: **una prueba que compara el codigo con una copia
 * del documento no compara nada**. Ahora se lee el fichero de verdad, y si alguien
 * cambia la tabla del Plan sin tocar el codigo, salta aqui.
 */
const PLAN = readFileSync(
  fileURLToPath(new URL('../../../docs/maestros/Estook-Plan-de-Desarrollo.md', import.meta.url)),
  'utf8',
);

/** Las fichas de lo ya construido, que salieron del Plan el 22-dic (0201). */
const LO_HECHO = readFileSync(
  fileURLToPath(new URL('../../../docs/modulos-hechos.md', import.meta.url)),
  'utf8',
);

/** Las celdas de una fila de tabla de Markdown, ya recortadas. */
function celdasDe(linea: string): readonly string[] {
  return linea
    .split('|')
    .slice(1, -1)
    .map((celda) => celda.trim());
}

/**
 * Lee una tabla de dos columnas del Plan: la primera es la clave y la segunda una
 * lista separada por `·`.
 *
 * ── Por que se busca por el nombre de las columnas y no por la linea entera ───
 *
 * Porque la primera version buscaba la cabecera tal cual estaba escrita, con sus
 * espacios, y **`prettier` alinea las tablas de Markdown**: en cuanto se anadio
 * una fila con un nombre mas largo, el formateador movio los espacios de la
 * cabecera y la prueba dejo de encontrar la tabla. Una prueba que se cae porque el
 * formateador ha hecho su trabajo no esta comprobando lo que dice comprobar.
 *
 * No es un analizador de Markdown: es lo justo para estas dos tablas, y si alguien
 * les cambia **el nombre de las columnas** la prueba se cae, que es lo que tiene
 * que pasar.
 */
function tablaDelPlan(primera: string, segunda: string): Map<string, string[]> {
  const lineas = PLAN.split('\n');
  const cabecera = lineas.findIndex((linea) => {
    if (!linea.startsWith('|')) return false;
    const celdas = celdasDe(linea);
    return celdas.length === 2 && celdas[0] === primera && celdas[1] === segunda;
  });
  expect(cabecera, `la tabla «${primera} | ${segunda}» ya no esta en el Plan`).toBeGreaterThan(-1);

  const filas = new Map<string, string[]>();

  // La cabecera, el separador de guiones, y a partir de ahi las filas: se para en
  // la primera linea que ya no empieza por `|`.
  for (const linea of lineas.slice(cabecera + 2)) {
    if (!linea.startsWith('|')) break;
    const celdas = celdasDe(linea);
    const clave = celdas[0];
    const valores = celdas[1];
    if (clave === undefined || valores === undefined) continue;
    filas.set(
      clave,
      valores.split('·').map((valor) => valor.trim()),
    );
  }

  expect(filas.size, `la tabla «${primera}» ha salido vacia`).toBeGreaterThan(0);
  return filas;
}

describe('las siete', () => {
  it('son siete, ni una mas', () => {
    // Ocho hasta el 11-nov-2026: Cuaderno se quitó (0146, migración 0118).
    expect(APPS).toHaveLength(7);
  });

  it('van en el orden de la rueda, que lo fija @estook/permisos', () => {
    expect(APPS.map((a) => a.permiso)).toEqual([...ORDEN_DE_LA_RUEDA]);
  });

  it('de más importante a menos: Negocio, Servicio y Equipo, y después lo demás (0240)', () => {
    const elOrden = [
      'negocio',
      'servicio',
      'equipo',
      'almacen',
      'escandallos',
      'carta',
      'calendario',
    ];
    expect(APPS.map((a) => a.id)).toEqual(elOrden);
    // En Gestión, el mismo, con Cuentas y el APPCC en sus sitios.
    expect(APPS.map((a) => laAppEnGestion(a)?.nombre).slice(0, 3)).toEqual([
      'Cuentas',
      'APPCC',
      'Equipo',
    ]);
  });

  it('cada una tiene su icono y su acento, y ninguno se repite', () => {
    // «Cada app con su icono y su acento de color» (Manifiesto, regla 11).
    expect(new Set(APPS.map((a) => a.acento)).size).toBe(7);
    expect(new Set(APPS.map((a) => a.icono)).size).toBe(7);
  });

  it('el acento es una variable de las fichas, nunca un color escrito a mano', () => {
    // Si alguien escribe `#C77700` aqui, el color pasaria a estar en dos sitios
    // y la prueba de contraste dejaria de valer para esta pantalla.
    for (const app of APPS) {
      expect(app.acento).toMatch(/^var\(--color-app-[a-z]+\)$/);
    }
  });

  it('ninguna pasa de cinco destinos', () => {
    // «Como mucho cinco» (B5; eran cuatro hasta que las mermas salieron a la vista,
    // 0051). El tope es del catalogo, no de la barra: una barra que aprieta seis
    // posiciones sigue teniendo seis posiciones.
    for (const app of APPS) {
      expect(app.destinos.length).toBeLessThanOrEqual(5);
      expect(app.destinos.length).toBeGreaterThan(0);
    }
  });

  it('ninguna tiene un destino llamado «Mas»', () => {
    // El cajon de sastre, prohibido: «un "Mas" no responde a ninguna pregunta,
    // asi que nadie sabe que hay dentro hasta que lo abre» (B5).
    for (const app of APPS) {
      for (const destino of app.destinos) {
        expect(destino.nombre).not.toMatch(/^m[aá]s$/i);
      }
    }
  });

  it('los destinos de cada app son los de la tabla de B5, leida del Plan', () => {
    const delPlan = tablaDelPlan('App', 'Sus destinos');

    for (const app of APPS) {
      const esperado = delPlan.get(app.nombre);
      expect(esperado, `${app.nombre} no esta en la tabla de destinos de B5`).toBeDefined();
      expect(app.destinos.map((d) => d.nombre)).toEqual(esperado);
    }
  });

  it('las vistas de cada destino son las de B5, leidas del Plan', () => {
    const delPlan = tablaDelPlan('Destino', 'Sus vistas');

    // Todas las del Plan estan en el codigo...
    for (const [clave, esperado] of delPlan) {
      const [nombreDeLaApp, nombreDelDestino] = clave.split('·').map((t) => t.trim());
      const app = APPS.find((a) => a.nombre === nombreDeLaApp);
      expect(app, `«${clave}» nombra una app que no existe`).toBeDefined();
      const destino = app?.destinos.find((d) => d.nombre === nombreDelDestino);
      expect(destino, `«${clave}» nombra un destino que no existe`).toBeDefined();
      expect(destino?.vistas.map((v) => v.nombre)).toEqual(esperado);
    }

    // ...y todas las del codigo estan en el Plan. Sin esta mitad se podrian
    // anadir vistas sin escribirlas en el documento, que es la forma en la que un
    // maestro se queda atras sin que nadie se entere.
    for (const app of APPS) {
      for (const destino of app.destinos) {
        if (destino.vistas.length === 0) continue;
        expect(
          delPlan.has(`${app.nombre} · ${destino.nombre}`),
          `${app.nombre} · ${destino.nombre} tiene vistas y no esta en la tabla de B5`,
        ).toBe(true);
      }
    }
  });

  it('los destinos sin vistas no salen en la tabla de vistas', () => {
    const delPlan = tablaDelPlan('Destino', 'Sus vistas');
    for (const app of APPS) {
      for (const destino of app.destinos) {
        if (destino.vistas.length > 0) continue;
        expect(delPlan.has(`${app.nombre} · ${destino.nombre}`)).toBe(false);
      }
    }
  });

  it('los identificadores de destino y de vista valen para una direccion', () => {
    // Van en la barra de direcciones: sin acentos, sin espacios y en minusculas.
    for (const app of APPS) {
      expect(app.id).toMatch(/^[a-z]+$/);
      for (const destino of app.destinos) {
        expect(destino.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
        for (const vista of destino.vistas) {
          expect(vista.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        }
      }
    }
  });

  it('cada destino dice que pregunta contesta, y acaba en interrogacion', () => {
    // «Si un destino no sabe que pregunta contesta, es un cajon» (B5).
    for (const app of APPS) {
      for (const destino of app.destinos) {
        expect(destino.queContesta.length).toBeGreaterThan(15);
        expect(destino.queContesta.endsWith('?')).toBe(true);
      }
    }
  });

  it('cada una dice que hace, en una frase', () => {
    for (const app of APPS) {
      expect(app.queHace.length).toBeGreaterThan(15);
      // Sin punto final: son frases de tarjeta, no parrafos.
      expect(app.queHace.endsWith('.')).toBe(false);
    }
  });
});

/**
 * Los numeros de modulo · el fallo que llego a la primera pantalla del dia.
 *
 * `ESTADO.md` decia que habia «una prueba al lado que los cuadra con el Plan», y
 * **no la habia**. Mientras tanto el Panel escribia los suyos a mano dentro del
 * texto de cada tarjeta, y dos estaban mal: decia que las ventas del TPV las traia
 * «M13», que es Equipo, y que Negocio era «M17», que es Cuaderno.
 *
 * Ahora el numero se escribe una vez —en el catalogo de navegacion— y el nombre
 * sale de `MODULOS`, y esta prueba cuadra las dos cosas contra los titulos de las
 * fichas: las de lo que falta, en la parte D del Plan, y las de lo ya construido, en
 * `docs/modulos-hechos.md` (0201). Un modulo terminado cambia de documento, no de nombre.
 */
describe('los modulos que se nombran en pantalla', () => {
  /**
   * Los titulos `### M9 · Escandallos` de las fichas, tal cual estan escritos.
   *
   * **La letra de detras del numero cuenta.** Desde la version 1.2 del Plan, la
   * Fase 4 tiene `M20A · Sala y cocina`, `M20B · Facturacion VeriFactu` y
   * `M20C · Cobro y caja`, que son tres fichas distintas de `M20`. Sin la letra,
   * una pantalla que dijera «esto llega con M20C» no encontraria su ficha y el
   * nombre que se ensena saldria del identificador pelado.
   *
   * `M6½` se queda fuera a proposito: no lo nombra ninguna pantalla, porque es lo
   * que ya esta construido.
   */
  const delPlan = new Map<string, string>();
  for (const linea of [...PLAN.split('\n'), ...LO_HECHO.split('\n')]) {
    const encaja = /^### (M(\d+[A-Z]?) · .+)$/.exec(linea.trim());
    if (encaja?.[1] !== undefined && encaja[2] !== undefined) {
      delPlan.set(`M${encaja[2]}`, encaja[1]);
    }
  }

  it('entre los dos documentos hay cuarenta y cuatro fichas de modulo', () => {
    // De M0 a M32, mas M20A, M20B, M20C y M20D (Estook TPV para Android, 0134;
    // M31 es el iPhone y el iPad; M32, las reservas, 0153; M33, el plan de gestión,
    // y M34, medir con lo de pago, 0224; de M35 a M39, lo nuevo antes de vender, 0274).
    // Si esto se cae, es que el Plan ha cambiado de forma y hay que mirarlo antes de
    // creerse el resto de esta descripcion.
    expect([...delPlan.keys()]).toHaveLength(44);
  });

  it('cada modulo del catalogo se llama como en el Plan', () => {
    for (const [numero, nombre] of Object.entries(MODULOS)) {
      expect(delPlan.get(numero), `${numero} no tiene ficha en el Plan`).toBeDefined();
      expect(nombre).toBe(delPlan.get(numero));
    }
  });

  /**
   * Todos los modulos que se nombran, de los dos catalogos.
   *
   * Los dos, y no solo el de navegacion: los widgets del Panel tambien dicen «esto
   * llega con M21», y si el nombre de M21 solo se comprobara desde `apps.ts` un
   * widget podria nombrar un modulo inventado.
   */
  const nombrados = new Set<string>();
  for (const app of APPS) {
    for (const destino of app.destinos) {
      if (destino.modulo !== undefined) nombrados.add(destino.modulo);
      for (const vista of destino.vistas) {
        if (vista.modulo !== undefined) nombrados.add(vista.modulo);
      }
    }
  }
  // M6 no lo nombra nada, porque es el que esta construido, y se queda a
  // proposito: lo nombran las pantallas de Almacén.
  nombrados.add('M6');

  it('todo modulo que se nombra en pantalla esta en el catalogo', () => {
    for (const modulo of nombrados) {
      expect(MODULOS[modulo], `${modulo} se nombra y no tiene nombre entero`).toBeDefined();
    }
  });

  it('no sobra ningun modulo en el catalogo', () => {
    // Un nombre que ya no nombra nada es un nombre que se queda desactualizado
    // sin que nadie lo note.
    expect([...Object.keys(MODULOS)].filter((m) => !nombrados.has(m))).toEqual([]);
  });
});

describe('lo construido y lo que llega', () => {
  /** Sin `!`: el lint los prohibe, y una app que no existe tiene que decirlo. */
  const laApp = (id: string) => {
    const app = appPorId(id);
    expect(app, `no hay app ${id}`).toBeDefined();
    if (app === undefined) throw new Error(id);
    return app;
  };

  it('Almacén tiene cuatro en la barra, y Movimientos se abre aunque no esté', () => {
    // Es la app de M6, y la que demuestra la regla: **ninguna posicion vacia**.
    // Antes tenia cuatro pestanas y dos no llevaban a ningun sitio; las Mermas
    // fueron la quinta desde el 26-sep (0051), y Movimientos salió de la barra en la
    // experiencia (0083): se llega desde el Resumen y desde el buscador.
    expect(destinosConstruidos(laApp('almacen')).map((d) => d.id)).toEqual([
      'resumen',
      'productos',
      'compras',
      'mermas',
    ]);
    expect(destinosQueSeAbren(laApp('almacen')).map((d) => d.id)).toContain('movimientos');
    expect(destinosQueLlegan(laApp('almacen'))).toHaveLength(0);
  });

  it('el Cuaderno ya no es una app (0146): ni sale en la rueda ni se abre', () => {
    // Era la única sin nada construido. (Lo fueron Escandallos hasta M9 · 2, y la Carta hasta la 0086.)
    expect(appPorId('cuaderno')).toBeUndefined();
    expect(appPorPermiso('app.cuaderno' as never)).toBeUndefined();
  });

  it('Negocio, con lo que queda en el Resumen y el Dinero por dentro (0242)', () => {
    expect(laApp('negocio').destinos.map((d) => d.id)).toEqual([
      'resumen',
      'dinero',
      'platos',
      'personal',
      'resenas',
    ]);
  });

  it('Servicio, con los cierres en el sitio de Empleados, y cada pantalla sin pestañas (0240)', () => {
    expect(laApp('servicio').destinos.map((d) => d.id)).toEqual([
      'jornada',
      'appcc',
      'cierres',
      'reservas',
      'delivery',
    ]);
    // Las cuatro del dinero, de quien ve las ventas: el camarero ve el APPCC y las Reservas, si le tocan.
    const suyo = laAppParaQuien(laApp('servicio'), (permiso) => permiso !== 'dato.ventas');
    expect(suyo.destinos.map((d) => d.id)).toEqual(['appcc', 'reservas']);
  });

  it('con cinco en la barra del móvil, «Cierres de caja» se llama Cierres', () => {
    expect(destinoPorId(laApp('servicio'), 'cierres')?.nombreCorto).toBe('Cierres');
  });

  it('Calendario queda en Calendario y Turnos, sin Tareas (0146)', () => {
    expect(laApp('calendario').destinos.map((d) => d.id)).toEqual(['calendario', 'turnos']);
  });

  it('la Comida se ve sin pestañas: «Agotados» solo si hay alguno, y en rojo (0146)', () => {
    const carta = laApp('carta').destinos.find((d) => d.id === 'carta');
    // Su dirección sigue siendo `carta/por-secciones`, para no romper ningún enlace (0190).
    expect(carta?.nombre).toBe('Comida');
    expect(carta?.vistas.map((v) => v.id)).toEqual(['por-secciones', 'agotados']);
    if (carta === undefined) return;
    // Sin agotados se ve una sola, y una pestaña sola no se enseña (0143).
    expect(vistasQueSeEnsenan(carta, 'por-secciones', []).map((v) => v.nombre)).toEqual(['Comida']);
    const conAgotados = vistasQueSeEnsenan(carta, 'por-secciones', ['agotados']);
    expect(conAgotados.map((v) => v.nombre)).toEqual(['Comida', 'Agotados']);
    expect(conAgotados[1]?.enRojo).toBe(true);
  });

  it('las Bebidas, por tipos y sin pestañas (0190, la parte 2): lo que deja va en cada tipo', () => {
    const bebidas = laApp('carta').destinos.find((d) => d.id === 'bebidas');
    if (bebidas === undefined) throw new Error('Sin Bebidas');
    expect(bebidas.vistas).toEqual([]);
  });

  it('Escandallos tiene su resumen, sus escandallos y sus fichas técnicas (0090)', () => {
    // Hasta el 16-oct «Fichas» eran los escandallos y había elaboraciones (0087).
    expect(destinosConstruidos(laApp('escandallos')).map((d) => d.id)).toEqual([
      'resumen',
      'escandallos',
      'fichas',
    ]);
  });

  it('la Carta en cuatro (0190): Comida, Bebidas, Menús y Carta online; Análisis, arriba', () => {
    // Canales se fue a Estook TPV › Integraciones con la parte 2, y Carta online entró en su sitio.
    expect(destinosConstruidos(laApp('carta')).map((d) => d.id)).toEqual([
      'carta',
      'bebidas',
      'menus',
      'carta-online',
    ]);
    // Como mucho cinco en la barra (Plan, B5): cuatro y Apps.
    expect(destinosConstruidos(laApp('carta')).length).toBeLessThanOrEqual(4);
    // Análisis no ocupa sitio en la barra: se abre con su botón, y su dirección sigue.
    expect(destinoPorId(laApp('carta'), 'analisis')?.nombre).toBe('Análisis');
  });

  it('un local que no sirve menús no ve Menús, y los demás destinos siguen', () => {
    const sinMenus = laAppParaElLocal(laApp('carta'), ['carta/menus']);
    expect(destinosConstruidos(sinMenus).map((d) => d.id)).toEqual([
      'carta',
      'bebidas',
      'carta-online',
    ]);
    // Lo de otra app no se toca, y sin nada que esconder es la misma app.
    expect(laAppParaElLocal(laApp('almacen'), ['carta/menus'])).toBe(laApp('almacen'));
  });

  it('Equipo tiene sus cuatro destinos construidos, y el horario no es uno de ellos', () => {
    // Personas la trajo M4. Resumen y Fichajes, M6½: con los fichajes ya se puede
    // contestar quién está y cuántas horas lleva cada uno. Horarios lo trajo H2 (0069)
    // y se fue a Calendario › Turnos con el repaso del 10-oct (0082): un solo sitio.
    // (Hasta la entrega V se llamaban «Hoy» y «Resumen»: 0045.)
    expect(destinosConstruidos(laApp('equipo')).map((d) => d.id)).toEqual([
      'resumen',
      'personas',
      // Nóminas, la Ampliación 3 · 2 (0153): solo para quien lleva los datos del equipo.
      'nominas',
      // Con Incidencias dentro, que fue un destino hasta la 0204.
      'fichajes',
    ]);
  });

  it('donde entra una app es su primer destino construido', () => {
    expect(dondeEntra(laApp('almacen'))?.id).toBe('resumen');
    // Equipo entra en su Resumen, que ya no es un cartel: quién ha fichado y quién no.
    expect(dondeEntra(laApp('equipo'))?.id).toBe('resumen');
    // Y Servicio entra en Jornadas, que es una sola pantalla (0240).
    expect(rutaDe(laApp('servicio'))).toBe('/servicio/jornada');
  });

  it('la ruta lleva la vista de entrada cuando el destino tiene vistas', () => {
    const almacen = laApp('almacen');
    expect(rutaDe(almacen)).toBe('/almacen/resumen');
    const productos = almacen.destinos.find((d) => d.id === 'productos');
    expect(rutaDe(almacen, productos)).toBe('/almacen/productos/todo');
  });

  /**
   * La vista de entrada · el fallo que trajo el Plan 1.2 y que esto para: con `vistas[0]`, la pantalla que
   * de verdad funciona quedaba detrás de un cartel de «todavía no». Se comprueba con un destino que tiene
   * vistas; hasta la 0240 era la jornada.
   */
  it('se entra por la primera vista construida, no por la primera de la tabla', () => {
    const dinero = laApp('negocio').destinos.find((d) => d.id === 'dinero');
    if (dinero === undefined) throw new Error('Negocio ya no tiene Dinero');
    const conLaPrimeraPendiente = {
      ...dinero,
      vistas: dinero.vistas.map((v, i) => (i === 0 ? { ...v, modulo: 'M99' } : v)),
    };
    expect(dondeEntraEnElDestino(conLaPrimeraPendiente)?.id).toBe('ventas');
  });

  it('si ninguna vista esta construida, se entra por la primera', () => {
    // La dirección tiene que seguir siendo copiable, así que se entra por la primera y el
    // destino enseña su cartel.
    const dinero = laApp('negocio').destinos.find((d) => d.id === 'dinero');
    if (dinero === undefined) throw new Error('Negocio ya no tiene Dinero');
    const nadaHecho = {
      ...dinero,
      vistas: dinero.vistas.map((v) => ({ ...v, modulo: v.modulo ?? 'M99' })),
    };
    expect(vistasConstruidas(nadaHecho)).toHaveLength(0);
    expect(dondeEntraEnElDestino(nadaHecho)?.id).toBe('lo-que-queda');
  });

  it('Negocio · Dinero entra por lo que queda, y Servicio ya no tiene Ventas (0145, 0242)', () => {
    const dinero = laApp('negocio').destinos.find((d) => d.id === 'dinero');
    if (dinero === undefined) throw new Error('Negocio ya no tiene Dinero');
    expect(vistasConstruidas(dinero).map((v) => v.id)).toEqual([
      'lo-que-queda',
      'ventas',
      'cobros',
      'tickets-y-facturas',
      'gestoria',
    ]);
    expect(dondeEntraEnElDestino(dinero)?.id).toBe('lo-que-queda');
    // Lo del dinero, para quien ve las ventas; los tickets, para quien hace facturas; y la gestoría, para quien lleva la empresa.
    expect(dinero.vistas.map((v) => v.permiso)).toEqual([
      'dato.ventas',
      'dato.ventas',
      'dato.ventas',
      'accion.factura_de_un_ticket',
      'accion.exportar_contabilidad',
    ]);
    expect(laApp('servicio').destinos.some((d) => d.id === 'ventas')).toBe(false);
  });

  it('un destino sin vistas no tiene vista de entrada', () => {
    const resumen = laApp('almacen').destinos.find((d) => d.id === 'resumen');
    expect(resumen?.vistas).toHaveLength(0);
    if (resumen === undefined) throw new Error('resumen');
    expect(dondeEntraEnElDestino(resumen)).toBeUndefined();
    expect(rutaDe(laApp('almacen'), resumen)).toBe('/almacen/resumen');
  });
});

describe('el Panel no es una de las siete', () => {
  it('no entra en la rueda', () => {
    expect(APPS.map((a) => a.id)).not.toContain('panel');
  });

  it('no tiene destinos: es la pantalla de inicio', () => {
    expect(PANEL.destinos).toHaveLength(0);
  });
});

describe('buscar una app', () => {
  it('por su identificador', () => {
    expect(appPorId('almacen')?.nombre).toBe('Almacén');
    expect(appPorId('no-existe')).toBeUndefined();
  });

  it('por su permiso', () => {
    expect(appPorPermiso('app.carta')?.nombre).toBe('Carta');
  });

  it('los permisos que no son de la rueda no dan app', () => {
    // Fogon, Ajustes y la gestoria son permisos de app, pero no son sectores.
    expect(appPorPermiso('app.fogon')).toBeUndefined();
    expect(appPorPermiso('app.ajustes')).toBeUndefined();
    expect(appPorPermiso('app.gestoria')).toBeUndefined();
    expect(appPorPermiso('app.panel')).toBeUndefined();
  });
});

describe('la rueda se reparte entre las que el rol tiene', () => {
  const con = (...permisos: string[]): PermisosResueltos =>
    Object.fromEntries(permisos.map((p) => [p, 'ver']));

  it('un camarero ve cuatro', () => {
    // Las de la matriz: calendario, carta, escandallos (las fichas, sin un euro) y servicio. El
    // Panel no cuenta, porque no es un sector. (Eran cinco con el Cuaderno, quitado en la 0146.)
    const suyas = appsVisibles(
      con('app.panel', 'app.calendario', 'app.carta', 'app.escandallos', 'app.servicio'),
    );
    expect(suyas).toHaveLength(4);
  });

  it('quien no tiene ninguna app no ve ninguna, y eso no revienta', () => {
    expect(appsVisibles(con('app.panel'))).toEqual([]);
  });
});

describe('las vistas que solo salen si tienen algo (repaso del 10-oct)', () => {
  const productos = APPS.find((a) => a.id === 'almacen')?.destinos.find(
    (d) => d.id === 'productos',
  );
  const ids = (conAlgo: readonly string[], activa = 'todo') =>
    productos === undefined ? [] : vistasQueSeEnsenan(productos, activa, conAlgo).map((v) => v.id);

  it('mientras no se sabe, no sale ninguna de las tres: así no parpadean al entrar', () => {
    expect(ids([])).toEqual(['todo', 'bajo-minimo', 'valor']);
  });

  it('salen las que tienen algo, y la que se está mirando aunque esté vacía', () => {
    expect(ids(['congelados'])).toEqual(['todo', 'bajo-minimo', 'congelados', 'valor']);
    expect(ids([], 'desactivados')).toEqual(['todo', 'bajo-minimo', 'desactivados', 'valor']);
  });
});

describe('las apps en el plan de gestión (0232)', () => {
  const vistas = (id: string) => {
    const app = APPS.find((a) => a.id === id);
    const suya = app === undefined ? null : laAppEnGestion(app);
    return suya?.destinos.flatMap((d) => [d.id, ...d.vistas.map((v) => `${d.id}/${v.id}`)]) ?? null;
  };

  it('de Servicio, solo el APPCC (0236); con Cuentas en el sitio de Negocio, y sin lo que sale de cada venta', () => {
    expect(vistas('servicio')).toEqual([
      'appcc',
      'appcc/hoy',
      'appcc/alergenos',
      'appcc/papeles',
      'appcc/historial',
    ]);
    expect(EL_APPCC.nombre).toBe('APPCC');
    expect(APPS.map(laAppEnGestion).filter((a) => a?.id === 'cuentas')).toHaveLength(1);
    expect(vistas('carta')).not.toContain('analisis');
    expect(vistas('almacen')).not.toContain('movimientos/ventas');
    expect(vistas('almacen')).toContain('movimientos/historial');
  });

  it('Cuentas es una sola pantalla: no se despliega ni cambia la barra de abajo', () => {
    expect(APPS.filter(esUnaSolaPantalla)).toEqual([]);
    expect(esUnaSolaPantalla(CUENTAS)).toBe(true);
  });

  it('un enlace de cuando se tenía Pro lleva a su sitio, y al volver a Pro, también', () => {
    expect(laDireccionEnGestion('/negocio/ventas/tickets-y-facturas')).toBe(
      '/cuentas/tickets-y-facturas',
    );
    expect(laDireccionEnGestion('/servicio/jornada/cierre')).toBe('/cuentas/resumen');
    // El APPCC va en todos los planes (0236): su dirección es la misma.
    expect(laDireccionEnGestion('/servicio/appcc/hoy')).toBeNull();
    expect(laDireccionEnGestion('/servicio/appcc')).toBeNull();
    expect(laDireccionEnGestion('/carta/analisis')).toBe('/carta/carta/por-secciones');
    expect(laDireccionEnGestion('/almacen/movimientos/ventas')).toBe(
      '/almacen/movimientos/historial',
    );
    expect(laDireccionEnGestion('/almacen/productos')).toBeNull();
    expect(laDireccionEnGestion('/cuentas/tickets-y-facturas')).toBeNull();
    expect(laDireccionFueraDeGestion('/cuentas/resumen')).toBe('/negocio/resumen');
    expect(laDireccionFueraDeGestion('/cuentas/tickets-y-facturas')).toBe(
      '/negocio/dinero/tickets-y-facturas',
    );
    expect(laDireccionFueraDeGestion('/negocio/resumen')).toBeNull();
  });

  it('ninguna de esas direcciones se ha inventado: todas existen', () => {
    for (const ruta of ['/negocio/dinero/tickets-y-facturas', '/almacen/movimientos/historial']) {
      const [, app = '', destino = '', vista = ''] = ruta.split('/');
      const suyo = APPS.find((a) => a.id === app)?.destinos.find((d) => d.id === destino);
      expect(
        suyo?.vistas.map((v) => v.id),
        ruta,
      ).toContain(vista);
    }
  });
});
