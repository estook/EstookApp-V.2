import { describe, expect, it } from 'vitest';
import type { PermisosResueltos } from '@estook/permisos';
import {
  ACCIONES,
  accionPorId,
  accionesDeAqui,
  accionesQuePuedo,
  loDeSuPlan,
  puedoHacer,
} from './catalogo.tsx';

/**
 * **Con Estook TPV, «Cerrar la caja» no se ofrece en Estook** (R3 · 1, 0144): el día lo cierra la caja
 * y en Estook solo se ven sus cierres. Un botón que lleva a una pantalla de solo ver es el fallo que
 * este proyecto persigue: promete y no hace.
 */
const QUIEN_CIERRA: PermisosResueltos = { 'dato.ventas': 'ver_y_editar' };
const CON_TPV = loDeSuPlan({ conEstookTpv: true, enGestion: false });

describe('las acciones que se van con Estook TPV', () => {
  const cerrar = accionPorId('cerrar-caja');

  it('sin Estook TPV, quien cierra la caja la tiene a mano', () => {
    expect(cerrar).toBeDefined();
    if (cerrar === undefined) return;
    expect(puedoHacer(QUIEN_CIERRA, cerrar)).toBe(true);
    expect(accionesQuePuedo(QUIEN_CIERRA).map((a) => a.id)).toContain('cerrar-caja');
    expect(accionesDeAqui(QUIEN_CIERRA, 'servicio').map((a) => a.id)).toContain('cerrar-caja');
  });

  it('con Estook TPV no sale en ningún sitio, y lo demás sigue igual', () => {
    if (cerrar === undefined) return;
    expect(puedoHacer(QUIEN_CIERRA, cerrar, CON_TPV)).toBe(false);
    expect(accionesQuePuedo(QUIEN_CIERRA, CON_TPV).map((a) => a.id)).not.toContain('cerrar-caja');
    expect(accionesDeAqui(QUIEN_CIERRA, 'servicio', CON_TPV).map((a) => a.id)).not.toContain(
      'cerrar-caja',
    );
    expect(accionesDeAqui(QUIEN_CIERRA, '', CON_TPV).map((a) => a.id)).not.toContain('cerrar-caja');
    // Solo se van las que hace la caja: las otras no cambian.
    const sinEllas = accionesQuePuedo(QUIEN_CIERRA).filter((a) => a.sinEstookTpv !== true);
    expect(accionesQuePuedo(QUIEN_CIERRA, CON_TPV)).toEqual(sinEllas);
  });
});

describe('las acciones del plan de gestión (0232)', () => {
  const LLEVA_EL_LOCAL: PermisosResueltos = {
    'dato.ventas': 'ver_y_editar',
    'app.servicio': 'ver_y_editar',
    'app.negocio': 'ver_y_editar',
    'app.carta': 'ver_y_editar',
  };
  const EN_GESTION = loDeSuPlan({ conEstookTpv: false, enGestion: true });
  const ids = (plan = loDeSuPlan(null)) => accionesQuePuedo(LLEVA_EL_LOCAL, plan).map((a) => a.id);

  it('pone el total del día y ve las cuentas; no cierra caja, no ve ventas y no analiza la zona', () => {
    expect(ids(EN_GESTION)).toEqual(expect.arrayContaining(['poner-el-total', 'cuentas']));
    for (const fuera of ['cerrar-caja', 'ventas', 'analizar-mi-zona']) {
      expect(ids(EN_GESTION), fuera).not.toContain(fuera);
      expect(ids(), fuera).toContain(fuera);
    }
  });

  it('en los demás planes no sale lo que solo es suyo, tampoco sin saber el plan', () => {
    for (const plan of [loDeSuPlan(undefined), CON_TPV]) {
      expect(ids(plan)).not.toContain('poner-el-total');
      expect(ids(plan)).not.toContain('cuentas');
    }
  });

  it('ninguna lleva a una app que ese plan no tiene', () => {
    const suyas = ACCIONES.filter((a) => a.enGestion !== 'no');
    expect(suyas.filter((a) => /^\/(servicio|negocio)/.test(a.ir))).toEqual([]);
  });
});
