/**
 * Las direcciones de antes del 25-sep, llevadas a las de ahora (decisión 0049).
 *
 * La app que se llamaba «Inventario» se llama **Almacén**, y la vista «Recuento»
 * se llama **Inventario**, que es como se dice en una cocina: «hoy toca hacer
 * inventario». Las direcciones cambiaron con ellas (`/almacen/movimientos/inventario`),
 * pero las de antes siguen vivas en marcadores, en la app puesta en el móvil y en
 * los enlaces que alguien se mandó. Ninguna se rompe: se lleva a la nueva.
 *
 * Los enlaces que guarda la base (el Calendario) los cambió la migración `0048`.
 *
 * Devuelve `null` si la dirección no es de las de antes.
 */
export function laDireccionDeAhora(ruta: string): string | null {
  // Jornadas es una pantalla, los cierres suben al menú y Empleados se va a Negocio (0240). Las direcciones
  // de antes siguen en avisos guardados y en correos, y las escribe todavía la API: valen siempre.
  if (/^\/servicio\/jornada\/(en-marcha|informacion)\/?$/.test(ruta)) return '/servicio/jornada';
  if (/^\/servicio\/jornada\/(caja|cierre)\/?$/.test(ruta)) return '/servicio/cierres';
  if (/^\/servicio\/empleados\/?$/.test(ruta)) return '/negocio/personal';
  if (/^\/servicio\/ventas\/(del-turno|del-dia|por-producto)\/?$/.test(ruta)) {
    return '/servicio/jornada?ver=platos';
  }
  // Tickets y facturas, de Servicio a Negocio › Ventas (0145): los enlaces de antes siguen valiendo.
  if (/^\/servicio\/ventas(\/tickets-y-facturas)?\/?$/.test(ruta)) {
    return '/negocio/dinero/tickets-y-facturas';
  }
  // Negocio, rehecho (0242): Ventas es Dinero, «Por producto» está en Platos e Informes, en el Resumen de ese
  // mismo día, semana o mes. Las escriben los correos y los avisos ya mandados, y la API: valen siempre.
  const deVentas = /^\/negocio\/ventas(?:\/([a-z-]+))?\/?$/.exec(ruta);
  if (deVentas !== null) {
    const cual = deVentas[1];
    if (cual === 'por-producto') return '/negocio/platos';
    return cual === 'cobros' || cual === 'tickets-y-facturas'
      ? `/negocio/dinero/${cual}`
      : '/negocio/dinero/ventas';
  }
  const informe = /^\/negocio\/informes(?:\/(dia|semana|mes))?\/?$/.exec(ruta);
  if (informe !== null) {
    return informe[1] === undefined ? '/negocio/resumen' : `/negocio/resumen?periodo=${informe[1]}`;
  }
  // Escandallos (repaso del 16-oct, 0090): las elaboraciones ya no tienen pestaña.
  if (/^\/escandallos\/elaboraciones\/?$/.test(ruta)) return '/escandallos/escandallos';
  // Lo que ha llegado es «Llegado» dentro de Pedidos (la experiencia, 0083).
  if (/^\/almacen\/compras\/albaranes\/?$/.test(ruta))
    return '/almacen/compras/pedidos?ver=llegado';
  // Las mermas, de vista de Movimientos a destino propio de Almacén (26-sep).
  if (/^\/(?:almacen|inventario)\/movimientos\/mermas\/?$/.test(ruta)) return '/almacen/mermas';
  // «Desviación» es «Consumo» desde el 9-oct (0080).
  if (/^\/(?:almacen|inventario)\/movimientos\/desviacion\/?$/.test(ruta)) {
    return '/almacen/movimientos/consumo';
  }
  // Todo, Entradas, Salidas y Ajustes, de cuatro pestañas a una, con el tipo de filtro (9-oct).
  // «Ventas» vuelve a ser una pestaña desde la 0203: su dirección es la suya.
  const delLibro =
    /^\/(?:almacen|inventario)\/movimientos\/(todo|entradas|salidas|ajustes)\/?$/.exec(ruta);
  if (delLibro !== null) {
    const filtro = delLibro[1] ?? 'todo';
    return filtro === 'todo'
      ? '/almacen/movimientos/historial'
      : `/almacen/movimientos/historial?tipo=${filtro}`;
  }
  // Las incidencias, de destino de Equipo a dentro de Fichajes (0204). Su `?de=` se le suma detrás.
  const deEquipo = /^\/equipo\/incidencias(?:\/(todas|faltas|retrasos|fichajes))?\/?$/.exec(ruta);
  if (deEquipo !== null) {
    const tipo = deEquipo[1] ?? 'todas';
    return `/equipo/fichajes?ver=incidencias${tipo === 'todas' ? '' : `&tipo=${tipo}`}`;
  }
  const vieja = /^\/inventario(\/.*)?$/.exec(ruta);
  if (vieja === null) return null;
  const resto = (vieja[1] ?? '').replace(
    /^\/movimientos\/recuento(?=\/|$)/,
    '/movimientos/inventario',
  );
  return `/almacen${resto}`;
}
