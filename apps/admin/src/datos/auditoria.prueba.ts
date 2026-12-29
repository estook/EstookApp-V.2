import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { comoSeLlamaElDia, FRASES, laFrase, porDias, type LineaDelAdmin } from './auditoria.ts';

/** Lo que se ha hecho en el admin, dicho en una frase (0245). */

const UNA: LineaDelAdmin = {
  id: '1',
  ocurridoEn: '2026-12-29T17:05:00.000Z',
  quien: 'Laura Gil',
  accion: 'entrar',
  entidad: 'sesion',
  entidadId: null,
  tema: 'accesos',
  sobreQuien: null,
  antes: null,
  despues: null,
  motivo: null,
  ip: '203.0.113.7',
};

const dicho = (linea: Partial<LineaDelAdmin>): string =>
  laFrase({ ...UNA, ...linea })
    .map((t) => (typeof t === 'string' ? t : t.nombre))
    .join('');

const RAIZ = fileURLToPath(new URL('../../../../', import.meta.url));

/** Las acciones que el servidor y la consola apuntan en la auditoría del admin. */
function lasAccionesDelServidor(): string[] {
  const carpetas = ['servidor/aplicacion/comandos', 'servidor/aplicacion/consultas'];
  const encontradas = carpetas
    .flatMap((carpeta) => readdirSync(RAIZ + carpeta).map((f) => `${RAIZ}${carpeta}/${f}`))
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.prueba.ts'))
    .map((f) => readFileSync(f, 'utf8'))
    // Cada apunte llega hasta su `entidad:`; lo de en medio es la acción, a veces una de dos.
    .flatMap((codigo) =>
      codigo
        .split('anotarEnElAdmin(')
        .slice(1)
        .map((trozo) => /accion:([\s\S]*?)entidad:/.exec(trozo)?.[1] ?? ''),
    )
    .flatMap((trozo) => [...trozo.matchAll(/'([a-z_]+)'/g)].map((m) => m[1] ?? ''));
  const consola = readFileSync(`${RAIZ}base-de-datos/herramientas/dar-admin.mjs`, 'utf8');
  const deLaConsola = [
    ...consola.matchAll(/insert into plataforma\.auditoria[\s\S]*?values \(\s*'([a-z_]+)'/g),
  ].map((m) => m[1] ?? '');
  return [...new Set([...encontradas, ...deLaConsola])].sort();
}

describe('cada acción tiene su frase', () => {
  it('todas las que apunta el servidor, y ninguna que ya no exista', () => {
    const acciones = lasAccionesDelServidor();
    // Que la búsqueda siga encontrando: con cero, esta prueba pasaría siempre.
    expect(acciones.length).toBeGreaterThan(25);
    expect(Object.keys(FRASES).sort()).toEqual(acciones);
  });

  it('ninguna sale con un guion bajo ni a medias, aunque falte el nombre', () => {
    for (const accion of Object.keys(FRASES)) {
      const frase = dicho({ accion, entidadId: '3' });
      expect(frase, accion).not.toMatch(/_|undefined|null| {2}/);
      expect(frase.length, accion).toBeGreaterThan(8);
    }
  });

  it('dice lo que se hizo, con el nombre de quien toca', () => {
    expect(
      dicho({ accion: 'dar_acceso', sobreQuien: 'Pablo', despues: { personaNueva: true } }),
    ).toBe('dio acceso total a Pablo, con cuenta nueva');
    expect(
      dicho({
        accion: 'crear_codigo',
        entidad: 'vendedor',
        sobreQuien: 'Marta',
        despues: { codigo: 'MARTA20', descuento: 20 },
      }),
    ).toBe('generó el código MARTA20 para Marta: 20 % menos el primer mes');
    // Los de ahora (0247) dicen su oferta entera.
    expect(
      dicho({
        accion: 'crear_codigo',
        entidad: 'vendedor',
        sobreQuien: 'Marta',
        despues: { codigo: 'MARTA20-5M', oferta: '20 % menos los 5 primeros meses' },
      }),
    ).toBe('generó el código MARTA20-5M para Marta: 20 % menos los 5 primeros meses');
    expect(
      dicho({
        accion: 'cambiar_descuento_general',
        antes: { activo: false },
        despues: {
          activo: true,
          oferta: '25 % menos los 6 primeros meses',
          hasta: '2027-01-31',
        },
      }),
    ).toBe(
      'encendió el descuento para todos: 25 % menos los 6 primeros meses, hasta el 31 de enero de 2027',
    );
    expect(dicho({ accion: 'cambiar_descuento_general', despues: { activo: false } })).toBe(
      'apagó el descuento para todos',
    );
    expect(
      dicho({
        accion: 'crear_codigo',
        entidad: 'vendedor',
        sobreQuien: 'Marta',
        despues: { codigo: 'MARTA', descuento: 0 },
      }),
    ).toBe('generó el código MARTA para Marta, sin descuento');
    expect(
      dicho({ accion: 'cancelar_al_acabar', entidad: 'cliente', sobreQuien: 'Bar Pepe' }),
    ).toBe('canceló Bar Pepe para cuando acabe lo pagado');
    expect(dicho({ accion: 'apagar_fogon', entidad: 'fogon' })).toBe('apagó Fogón para todos');
    expect(
      dicho({ accion: 'dar_de_baja', sobreQuien: 'Toni', despues: { codigosCerrados: 1 } }),
    ).toBe('dio de baja a Toni y cerró su código');
  });

  it('al editar, solo lo que de verdad cambió', () => {
    const antes = { responsable: 'Lola', telefono: '600', correo: null, tipo: 'bar' };
    const editar = { accion: 'editar', entidad: 'cliente', sobreQuien: 'Bar Pepe', antes };
    expect(dicho({ ...editar, despues: { ...antes, telefono: '611', correo: 'a@b.es' } })).toBe(
      'cambió el teléfono y el correo de Bar Pepe',
    );
    expect(dicho({ ...editar, despues: antes })).toBe('cambió los datos de Bar Pepe');
    expect(
      dicho({ ...editar, antes: { nombre: 'Bar Pepe' }, despues: { nombre: 'Casa Pepe' } }),
    ).toBe('cambió el nombre de Bar Pepe a Casa Pepe');
  });

  it('una que no conozca se dice con su nombre, sin inventarse nada', () => {
    expect(dicho({ accion: 'algo_de_manana' })).toBe('algo de manana');
  });
});

describe('por días', () => {
  it('los accesos repetidos de una persona van en una línea, y no se pierde ninguno', () => {
    const dias = porDias([
      { ...UNA, id: '5', ocurridoEn: '2026-12-29T20:40:00.000Z' },
      { ...UNA, id: '4', accion: 'ver_lo_cobrado', ocurridoEn: '2026-12-29T18:00:00.000Z' },
      { ...UNA, id: '3', ocurridoEn: '2026-12-29T09:00:00.000Z' },
      { ...UNA, id: '2', quien: 'Pablo', ocurridoEn: '2026-12-29T08:00:00.000Z' },
      { ...UNA, id: '1', ocurridoEn: '2026-12-28T09:00:00.000Z' },
    ]);
    expect(dias.map((d) => [d.dia, d.filas.map((f) => f.juntas.map((l) => l.id))])).toEqual([
      ['2026-12-29', [['5', '3'], ['4'], ['2']]],
      ['2026-12-28', [['1']]],
    ]);
  });

  it('el día es el de España: las 23:30 del 28 en Londres ya son del 29', () => {
    expect(porDias([{ ...UNA, ocurridoEn: '2026-12-28T23:30:00.000Z' }])[0]?.dia).toBe(
      '2026-12-29',
    );
  });

  it('hoy, ayer, este año y otro', () => {
    expect(comoSeLlamaElDia('2026-12-29', '2026-12-29')).toBe('Hoy, 29 de diciembre');
    expect(comoSeLlamaElDia('2026-12-31', '2027-01-01')).toBe('Ayer, 31 de diciembre');
    expect(comoSeLlamaElDia('2026-11-12', '2026-12-29')).toBe('12 de noviembre');
    expect(comoSeLlamaElDia('2025-01-03', '2026-12-29')).toBe('3 de enero de 2025');
    expect(comoSeLlamaElDia('2026-12-29', undefined)).toBe('29 de diciembre de 2026');
  });
});
