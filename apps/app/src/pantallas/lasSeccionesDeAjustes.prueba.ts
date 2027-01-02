import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PERMISOS, type PermisosResueltos } from '@estook/permisos';
import { APPS, destinosConstruidos, rutaDe } from '@estook/ui';
import {
  AJUSTES,
  EN_ESTOOK_TPV,
  EN_OTRO_SITIO,
  SECCIONES,
  ajustesQueVe,
  buscarAjustes,
  enOtroSitioQueVe,
  laDireccionDeAhora,
  rutaDelAjuste,
  seccionesQueVe,
  type QuienMira,
} from './lasSeccionesDeAjustes.ts';

/**
 * **El catálogo de Ajustes** (0272): quién ve qué en cada plan, que todo se encuentra por lo que la gente
 * escribe, y que los enlaces de antes siguen llevando a su sitio.
 */
const TODO = Object.fromEntries(PERMISOS.map((p) => [p, 'ver_y_editar'])) as PermisosResueltos;

const DIRECCION: QuienMira = {
  permisos: TODO,
  tieneLocal: true,
  tieneOrganizacion: true,
  llevaLaSuscripcion: true,
  llevaLaEmpresa: true,
  invitaALaEmpresa: true,
  veElCobroConTarjeta: true,
  conEstookTpv: true,
  conUber: true,
  conGlovo: true,
};
const GERENTE: QuienMira = {
  ...DIRECCION,
  permisos: {
    ...TODO,
    'dato.facturacion': 'sin_acceso',
    'accion.alta_de_facturacion': 'sin_acceso',
    'accion.exportar_contabilidad': 'sin_acceso',
  },
  llevaLaSuscripcion: false,
  llevaLaEmpresa: false,
  invitaALaEmpresa: false,
};
const CAMARERA: QuienMira = {
  permisos: { 'app.escandallos': 'ver', 'app.carta': 'ver', 'app.calendario': 'ver' },
  tieneLocal: true,
  tieneOrganizacion: true,
  conEstookTpv: true,
};
const GESTION: QuienMira = {
  ...DIRECCION,
  conEstookTpv: false,
  enGestion: true,
  veElCobroConTarjeta: false,
};
const ESENCIAL: QuienMira = { ...DIRECCION, conEstookTpv: false, veElCobroConTarjeta: false };
const PAUSA: QuienMira = { ...ESENCIAL, enPausa: true, conFacturacion: true };

const secciones = (quien: QuienMira) => seccionesQueVe(quien).map((s) => s.id);
const ve = (quien: QuienMira, id: string) => ajustesQueVe(quien).some((a) => a.id === id);

describe('quién ve cada ajuste (0272)', () => {
  it('la dirección de un Pay lo ve todo, menos lo de otros planes', () => {
    expect(secciones(DIRECCION)).toEqual(SECCIONES.map((s) => s.id));
    const noVe = AJUSTES.filter((a) => !ve(DIRECCION, a.id)).map((a) => a.id);
    expect(noVe).toEqual(['tus-ventas', 'fogon-este-mes']);
  });

  it('la gerente lleva el local, y no la facturación, ni el plan, ni la empresa', () => {
    expect(secciones(GERENTE)).toEqual([
      'cuenta',
      'aparato',
      'avisos',
      'local',
      'fichajes',
      'costes',
      'canales',
    ]);
  });

  it('una camarera, solo lo suyo: el logo y el color ya no', () => {
    expect(secciones(CAMARERA)).toEqual(['cuenta', 'aparato', 'avisos']);
    expect(ve(CAMARERA, 'tu-marca')).toBe(false);
  });

  it('en Gestión, ni Estook TPV, ni pedidos, ni plataformas; y lo de Fogón del mes, sí', () => {
    const canales = ajustesQueVe(GESTION).filter((a) => a.seccion === 'canales');
    expect(canales.map((a) => a.id)).toEqual(['carta-online', 'cartel-de-envases', 'tu-carta']);
    expect(secciones(GESTION)).not.toContain('facturacion');
    expect(ve(GESTION, 'fogon-este-mes')).toBe(true);
    expect(ve(GESTION, 'pausar')).toBe(false);
  });

  it('conectar un TPV es de Esencial; Estook TPV sale, y dice que es de Pro', () => {
    expect(ve(ESENCIAL, 'tus-ventas')).toBe(true);
    expect(ve(ESENCIAL, 'estook-tpv')).toBe(true);
    expect(ve(ESENCIAL, 'pedidos-online')).toBe(false);
    expect(ve(DIRECCION, 'tus-ventas')).toBe(false);
  });

  it('en Pausa se sigue viendo la facturación de antes, y no se ofrece lo que no tiene', () => {
    expect(secciones(PAUSA)).toContain('facturacion');
    expect(ve(PAUSA, 'estook-tpv')).toBe(false);
    expect(ve(PAUSA, 'tus-ventas')).toBe(false);
    expect(ve(PAUSA, 'pausar')).toBe(false);
    expect(enOtroSitioQueVe(PAUSA)).toEqual([]);
  });

  it('sin local, en el Centro de control: lo suyo y lo de la empresa', () => {
    // Los permisos son los del local: en el Centro de control no llega ninguno (0284).
    expect(secciones({ ...DIRECCION, permisos: {}, tieneLocal: false })).toEqual([
      'cuenta',
      'aparato',
      'suscripcion',
      'organizacion',
    ]);
  });

  it('invitar a otro propietario, a quien lleva la empresa y puede invitar', () => {
    expect(ve(DIRECCION, 'propietarios-y-managers')).toBe(true);
    expect(ve({ ...DIRECCION, invitaALaEmpresa: false }, 'propietarios-y-managers')).toBe(false);
    expect(ve(GERENTE, 'propietarios-y-managers')).toBe(false);
  });

  it('Uber Eats y Glovo, solo si están abiertos en Estook', () => {
    expect(ve({ ...DIRECCION, conUber: false }, 'uber-eats')).toBe(false);
    expect(ve({ ...DIRECCION, conGlovo: false }, 'glovo')).toBe(false);
  });
});

describe('se busca por lo que se escribe', () => {
  const encuentra = (texto: string, quien = DIRECCION) =>
    buscarAjustes(ajustesQueVe(quien), texto).map((a) => a.id);

  it.each([
    ['iva', 'precios-de-compra'],
    ['clave', 'mi-acceso'],
    ['oscuro', 'tema'],
    ['nif', 'facturacion'],
    ['QR', 'carta-online'],
    ['uber', 'uber-eats'],
    ['glovo', 'glovo'],
    ['datafono', 'cobro-con-tarjeta'],
    ['descargar', 'estook-tpv'],
    ['android', 'estook-tpv'],
    ['bocadillo', 'pausas'],
    ['noche', 'cuando-suena'],
    ['recibos', 'tarjeta-y-facturas'],
    ['baja', 'cancelar'],
    ['food cost', 'objetivos'],
    ['idioma', 'idioma'],
  ])('«%s» encuentra %s', (texto, id) => {
    expect(encuentra(texto)).toContain(id);
  });

  it('encuentra también lo de otros sitios, a quien lo puede tocar', () => {
    const fuera = buscarAjustes(enOtroSitioQueVe(DIRECCION), 'impresora').map((x) => x.id);
    expect(fuera).toEqual(['impresoras']);
    expect(enOtroSitioQueVe(CAMARERA)).toEqual([]);
    expect(enOtroSitioQueVe(GESTION).map((x) => x.donde)).not.toContain('Estook TPV');
    // En Gestión no hay Servicio: se dice el nombre que lleva en su menú.
    expect(enOtroSitioQueVe(GESTION).find((x) => x.id === 'configurar-el-appcc')?.donde).toBe(
      'APPCC',
    );
    expect(enOtroSitioQueVe(GERENTE).map((x) => x.id)).not.toContain('tu-gestoria');
  });
});

describe('las direcciones', () => {
  it('ningún ajuste se repite, y cada uno es de una sección que existe', () => {
    expect(new Set(AJUSTES.map((a) => a.id)).size).toBe(AJUSTES.length);
    for (const a of AJUSTES) expect(SECCIONES.map((s) => s.id)).toContain(a.seccion);
  });

  it('las de antes llevan a donde vive ahora cada cosa', () => {
    const antes: readonly (readonly [string, string, string | null])[] = [
      ['conexiones', '', '/ajustes/canales'],
      ['conexiones', 'tus-ventas', '/ajustes/canales#tus-ventas'],
      ['conexiones', 'uber-eats', '/ajustes/canales#uber-eats'],
      ['local', 'llegar-tarde', '/ajustes/fichajes#llegar-tarde'],
      ['local', 'pausas', '/ajustes/fichajes#pausas'],
      ['local', 'donde-esta-el-local', '/ajustes/fichajes#donde-esta-el-local'],
      ['local', 'objetivos', '/ajustes/costes#objetivos'],
      ['local', 'precios-de-compra', '/ajustes/costes#precios-de-compra'],
      ['local', 'precios-con-iva', '/ajustes/costes#precios-de-compra'],
      ['avisos', 'subida-de-precio', '/ajustes/costes#subida-de-precio'],
      ['local', 'tu-carta', '/ajustes/canales#tu-carta'],
      ['local', 'tu-local-en-google', '/ajustes/local#google'],
      // Las que no han cambiado se quedan como están.
      ['local', 'tu-marca', null],
      ['local', 'google', null],
      ['cuenta', 'mi-acceso', null],
      ['suscripcion', '', null],
      ['facturacion', '', null],
      ['cobro-con-tarjeta', '', null],
    ];
    for (const [seccion, ancla, ahora] of antes) {
      expect([seccion, ancla, laDireccionDeAhora(seccion, ancla)]).toEqual([seccion, ancla, ahora]);
    }
  });

  it('las de ahora no se mueven', () => {
    for (const a of AJUSTES) {
      expect(laDireccionDeAhora(a.seccion, a.id)).toBeNull();
      expect(rutaDelAjuste(a)).toBe(`/ajustes/${a.seccion}#${a.id}`);
    }
  });

  it('lo que va a otra pantalla de Estook lleva a una que existe', () => {
    const existen = new Set(
      Object.values(APPS).flatMap((app) =>
        destinosConstruidos(app).flatMap((d) => [
          rutaDe(app, d),
          ...d.vistas.map((v) => `/${app.id}/${d.id}/${v.id}`),
        ]),
      ),
    );
    const rutas = [
      ...AJUSTES.flatMap((a) => (a.va === undefined ? [] : [a.va.ruta])),
      ...EN_OTRO_SITIO.map((x) => x.ruta),
    ];
    for (const ruta of rutas.filter((r) => !r.startsWith(EN_ESTOOK_TPV))) {
      expect([...existen]).toContain(ruta.split('?')[0]);
    }
  });

  it('y lo que va a Estook TPV, a un apartado que existe', () => {
    const tpv = readFileSync(
      fileURLToPath(new URL('../../../tpv/src/ajustes/AjustesDelTpv.tsx', import.meta.url)),
      'utf8',
    );
    const rutas = [
      ...AJUSTES.flatMap((a) => (a.va === undefined ? [] : [a.va.ruta])),
      ...EN_OTRO_SITIO.map((x) => x.ruta),
    ];
    for (const ruta of rutas.filter((r) => r.startsWith(EN_ESTOOK_TPV))) {
      expect(tpv).toContain(`ir: '${ruta.slice(EN_ESTOOK_TPV.length)}'`);
    }
  });
});
