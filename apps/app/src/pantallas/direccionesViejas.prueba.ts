import { describe, expect, it } from 'vitest';
import { laDireccionDeAhora } from './direccionesViejas.ts';

describe('las direcciones de antes del 25-sep', () => {
  it('Compras en tres (0083): albaranes y precios llevan a su sitio nuevo', () => {
    expect(laDireccionDeAhora('/almacen/compras/albaranes')).toBe(
      '/almacen/compras/pedidos?ver=llegado',
    );
    // Precios vuelve a ser una pestaña (0199, 26): su dirección es la suya.
    expect(laDireccionDeAhora('/almacen/compras/precios')).toBeNull();
    expect(laDireccionDeAhora('/almacen/compras/pedidos')).toBeNull();
  });

  it('lo de Inventario va al Almacén, con todo lo que llevaba detrás', () => {
    expect(laDireccionDeAhora('/inventario')).toBe('/almacen');
    expect(laDireccionDeAhora('/inventario/resumen')).toBe('/almacen/resumen');
    expect(laDireccionDeAhora('/inventario/productos/bajo-minimo')).toBe(
      '/almacen/productos/bajo-minimo',
    );
  });

  it('y el Recuento es ahora el Inventario', () => {
    expect(laDireccionDeAhora('/inventario/movimientos/recuento')).toBe(
      '/almacen/movimientos/inventario',
    );
  });

  it('y las mermas tienen su propio destino (26-sep), vengan de Almacén o de Inventario', () => {
    expect(laDireccionDeAhora('/almacen/movimientos/mermas')).toBe('/almacen/mermas');
    expect(laDireccionDeAhora('/inventario/movimientos/mermas')).toBe('/almacen/mermas');
    expect(laDireccionDeAhora('/almacen/mermas')).toBeNull();
  });

  it('«Ventas» vuelve a ser una pestaña, y su dirección es la suya (0203)', () => {
    expect(laDireccionDeAhora('/almacen/movimientos/ventas')).toBeNull();
    expect(laDireccionDeAhora('/inventario/movimientos/ventas')).toBe(
      '/almacen/movimientos/ventas',
    );
  });

  it('y las otras cuatro del libro son una, con su filtro (9-oct)', () => {
    expect(laDireccionDeAhora('/almacen/movimientos/todo')).toBe('/almacen/movimientos/historial');
    expect(laDireccionDeAhora('/almacen/movimientos/entradas')).toBe(
      '/almacen/movimientos/historial?tipo=entradas',
    );
    expect(laDireccionDeAhora('/inventario/movimientos/ajustes')).toBe(
      '/almacen/movimientos/historial?tipo=ajustes',
    );
    expect(laDireccionDeAhora('/almacen/movimientos/desviacion')).toBe(
      '/almacen/movimientos/consumo',
    );
    expect(laDireccionDeAhora('/almacen/movimientos/historial')).toBeNull();
    expect(laDireccionDeAhora('/almacen/movimientos/inventario')).toBeNull();
  });

  it('lo que no es de antes no se toca', () => {
    expect(laDireccionDeAhora('/almacen/resumen')).toBeNull();
    expect(laDireccionDeAhora('/inventarios')).toBeNull();
    expect(laDireccionDeAhora('/')).toBeNull();
  });
});

describe('Servicio y Negocio, rehechos (0240)', () => {
  it('Jornadas es una pantalla: «En marcha» e «Información» llevan a ella', () => {
    expect(laDireccionDeAhora('/servicio/jornada/en-marcha')).toBe('/servicio/jornada');
    expect(laDireccionDeAhora('/servicio/jornada/informacion')).toBe('/servicio/jornada');
    expect(laDireccionDeAhora('/servicio/jornada')).toBeNull();
    expect(laDireccionDeAhora('/servicio/ventas/por-producto')).toBe(
      '/servicio/jornada?ver=platos',
    );
  });

  it('los cierres, en su sitio del menú: también el del aviso de una caja que no cuadró', () => {
    expect(laDireccionDeAhora('/servicio/jornada/cierre')).toBe('/servicio/cierres');
    expect(laDireccionDeAhora('/servicio/jornada/caja')).toBe('/servicio/cierres');
    expect(laDireccionDeAhora('/servicio/cierres')).toBeNull();
  });

  it('Empleados se va a Negocio › Personal', () => {
    expect(laDireccionDeAhora('/servicio/empleados')).toBe('/negocio/personal');
  });
});

describe('Tickets y facturas, de Servicio a Negocio › Dinero (0145 y 0242)', () => {
  it('los enlaces de antes llevan a la pestaña nueva', () => {
    expect(laDireccionDeAhora('/servicio/ventas/tickets-y-facturas')).toBe(
      '/negocio/dinero/tickets-y-facturas',
    );
    expect(laDireccionDeAhora('/servicio/ventas')).toBe('/negocio/dinero/tickets-y-facturas');
  });
});

describe('Negocio, con Resumen y Dinero (0242)', () => {
  it('Ventas es Dinero, y «Por producto» está en Platos', () => {
    expect(laDireccionDeAhora('/negocio/ventas')).toBe('/negocio/dinero/ventas');
    expect(laDireccionDeAhora('/negocio/ventas/resumen')).toBe('/negocio/dinero/ventas');
    expect(laDireccionDeAhora('/negocio/ventas/cobros')).toBe('/negocio/dinero/cobros');
    expect(laDireccionDeAhora('/negocio/ventas/tickets-y-facturas')).toBe(
      '/negocio/dinero/tickets-y-facturas',
    );
    expect(laDireccionDeAhora('/negocio/ventas/por-producto')).toBe('/negocio/platos');
    expect(laDireccionDeAhora('/negocio/dinero/cobros')).toBeNull();
  });

  it('el informe de un correo o de un aviso abre el Resumen de ese mismo periodo', () => {
    // El `?del=` de la dirección se le suma detrás (`ALaDireccionDeAhora`).
    expect(laDireccionDeAhora('/negocio/informes/semana')).toBe('/negocio/resumen?periodo=semana');
    expect(laDireccionDeAhora('/negocio/informes/dia')).toBe('/negocio/resumen?periodo=dia');
    expect(laDireccionDeAhora('/negocio/informes')).toBe('/negocio/resumen');
    expect(laDireccionDeAhora('/negocio/resumen')).toBeNull();
  });
});

describe('Incidencias, dentro de Fichajes (0204)', () => {
  it('los enlaces de antes llegan a la misma lista, con su tipo', () => {
    expect(laDireccionDeAhora('/equipo/incidencias')).toBe('/equipo/fichajes?ver=incidencias');
    expect(laDireccionDeAhora('/equipo/incidencias/todas')).toBe(
      '/equipo/fichajes?ver=incidencias',
    );
    expect(laDireccionDeAhora('/equipo/incidencias/retrasos')).toBe(
      '/equipo/fichajes?ver=incidencias&tipo=retrasos',
    );
    expect(laDireccionDeAhora('/equipo/fichajes')).toBeNull();
  });
});
