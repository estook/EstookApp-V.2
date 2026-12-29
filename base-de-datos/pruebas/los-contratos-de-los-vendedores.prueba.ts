import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TOPE_DEL_CONTRATO } from '@estook/dominio';
import type {
  FichaDeVendedor,
  SalidaLosVendedores,
} from '../../servidor/aplicacion/consultas/vendedores.ts';
import { elFallo, losDatos } from './despachador.ts';
import { enTodos, montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

/** El contrato de cada comisión (0249): se sube con ella o después, no se borra y solo lo ve un administrador. */

const unPdf = (dentro = 'un contrato') => btoa(`%PDF-1.7\n${dentro}`);
const lineal = (n: number) => ({
  tipo: 'lineal',
  escalones: [enTodos(null, n)],
  inicial: null,
});

let m: UnMontaje;
let vendedorId: string;

beforeAll(async () => {
  m = await montarLasOfertas();
}, 180_000);
afterAll(async () => {
  await m.base.cerrar();
});

const crear = (que: Record<string, unknown> = {}) =>
  m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
    nombre: 'Ana Ejemplo',
    telefono: null,
    correo: null,
    notas: null,
    comision: lineal(20),
    ...que,
  });
const laFicha = async (id = vendedorId) =>
  losDatos<FichaDeVendedor>(
    await m.api.consultar(m.admin, 'admin_un_vendedor', { vendedor_id: id }),
  );
const lasSuyas = async () => (await laFicha()).comisiones?.lasQueHaTenido ?? [];
const pasaUnRato = () => {
  m.reloj.ahora = new Date(m.reloj.ahora.getTime() + 60_000);
};
const cuantosVendedores = async () =>
  (await m.comoDuena<{ n: number }>(`select count(*)::integer as n from plataforma.vendedor`))[0]
    ?.n;

describe('el contrato de cada comisión', () => {
  it('al dar de alta se guarda con su comisión, y se abre con su enlace', async () => {
    ({ vendedorId } = losDatos<{ vendedorId: string }>(
      await crear({ contrato: { nombre: 'Contrato de Ana.pdf', contenido: unPdf('el primero') } }),
    ));
    const [suya] = await lasSuyas();
    expect(suya).toMatchObject({
      hasta: null,
      comision: { tipo: 'lineal' },
      contratos: [{ nombre: 'Contrato de Ana' }],
    });
    const { enlace } = losDatos<{ enlace: string }>(
      await m.api.consultar(m.admin, 'admin_abrir_el_contrato', {
        contrato_id: suya?.contratos[0]?.id ?? '',
      }),
    );
    expect(atob(enlace.split(',')[1] ?? '')).toContain('el primero');
    expect(m.almacen.claves()).toEqual([
      `contratos-de-vendedores/${suya?.id ?? ''}/${suya?.contratos[0]?.id ?? ''}.pdf`,
    ]);
  });

  it('sin contrato también se cambia la comisión: se ve que falta y se sube después', async () => {
    pasaUnRato();
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_cambiar_la_comision', {
        vendedor_id: vendedorId,
        comision: lineal(10),
      }),
    );
    const [ahora, antes] = await lasSuyas();
    expect(ahora).toMatchObject({ hasta: null, contratos: [] });
    // La de antes conserva el suyo, con el día en que se cambió.
    expect(antes?.hasta).toBe(ahora?.desde);
    expect(antes?.contratos).toHaveLength(1);
    for (const nombre of ['uno.pdf', 'dos.PDF']) {
      pasaUnRato();
      losDatos(
        await m.api.ejecutar(m.admin, 'admin_subir_el_contrato', {
          comision_id: ahora?.id,
          contrato: { nombre, contenido: unPdf(nombre) },
        }),
      );
    }
    // El último, el primero; y el anterior sigue estando.
    expect((await lasSuyas())[0]?.contratos.map((k) => k.nombre)).toEqual(['dos', 'uno']);
    expect(m.almacen.claves()).toHaveLength(3);
  });

  it('con la comisión que se cambia, su contrato va en la nueva', async () => {
    pasaUnRato();
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_cambiar_la_comision', {
        vendedor_id: vendedorId,
        comision: lineal(5),
        contrato: { nombre: 'tres.pdf', contenido: unPdf() },
      }),
    );
    expect((await lasSuyas()).map((c) => c.contratos.length)).toEqual([1, 2, 1]);
  });

  it('solo un PDF, y de hasta 10 MB; si no vale, no queda ni el vendedor', async () => {
    const habia = await cuantosVendedores();
    const conEse = async (contenido: string) =>
      elFallo(await crear({ contrato: { nombre: 'x.pdf', contenido } }));
    expect(await conEse(btoa('una foto cualquiera'))).toBe('faltan_datos');
    expect(await conEse(btoa(`%PDF${'a'.repeat(TOPE_DEL_CONTRATO)}`))).toBe('faltan_datos');
    expect(
      elFallo(
        await crear({
          comision: undefined,
          contrato: { nombre: 'x.pdf', contenido: unPdf() },
        }),
      ),
    ).toBe('faltan_datos');
    expect(await cuantosVendedores()).toBe(habia);
  });

  it('si el almacén falla, no queda una fila que no apunta a nada', async () => {
    const habia = await cuantosVendedores();
    const contesta = vi
      .spyOn(m.almacen, 'guardar')
      .mockRejectedValue(new Error('el almacén no contesta'));
    const fallo = await crear({ contrato: { nombre: 'x.pdf', contenido: unPdf() } });
    contesta.mockRestore();
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(await cuantosVendedores()).toBe(habia);
  });

  it('no se cambia ni se borra, ni desde la base', async () => {
    for (const orden of [
      `update plataforma.contrato_de_comision set nombre = 'otro'`,
      `delete from plataforma.contrato_de_comision`,
    ]) {
      await expect(m.comoDuena(orden)).rejects.toThrow('se sube otro');
    }
  });

  it('subirlo y abrirlo quedan en la auditoría, sin el nombre del fichero', async () => {
    const filas = await m.comoDuena<{ accion: string; despues: unknown }>(
      `select accion, despues from plataforma.auditoria
        where accion in ('subir_el_contrato', 'ver_el_contrato') and entidad_id = $1`,
      [vendedorId],
    );
    expect(filas.filter((f) => f.accion === 'subir_el_contrato')).toHaveLength(4);
    expect(filas.filter((f) => f.accion === 'ver_el_contrato')).toHaveLength(1);
    expect(JSON.stringify(filas)).not.toContain('Contrato de Ana');
  });

  it('nadie más lo ve: ni el dueño de un restaurante, ni su propio cliente, ni sin sesión', async () => {
    const { token } = await m.cuenta();
    const [suya] = await lasSuyas();
    for (const quien of [token, null]) {
      const ver = await m.api.consultar(quien, 'admin_abrir_el_contrato', {
        contrato_id: suya?.contratos[0]?.id ?? '',
      });
      const subir = await m.api.ejecutar(quien, 'admin_subir_el_contrato', {
        comision_id: suya?.id ?? '',
        contrato: { nombre: 'x.pdf', contenido: unPdf() },
      });
      for (const r of [ver, subir]) {
        expect(['sin_sesion', 'sin_permiso', 'no_existe']).toContain(elFallo(r));
      }
    }
    // Y lo niega la base, no solo la API: ni siquiera el sistema los lee.
    const [visto] = await m.comoDuena<{ n: number }>(
      `select count(*)::integer as n from pg_policies
        where tablename = 'contrato_de_comision' and qual like '%es_el_sistema%'`,
    );
    expect(visto?.n).toBe(0);
  });
});

describe('con la API desplegada antes de la 0208', () => {
  beforeAll(async () => {
    await m.base.bd.exec(
      await readFile(
        new URL('../migraciones/0208_el_contrato_de_la_comision.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
  });

  it('todo sigue como en la 0248, sin contratos, y subir uno lo dice', async () => {
    const { comisiones } = losDatos<SalidaLosVendedores>(
      await m.api.consultar(m.admin, 'admin_los_vendedores'),
    );
    expect(comisiones?.conContratos).toBe(false);
    expect((await laFicha()).comisiones).toMatchObject({
      comision: { tipo: 'lineal' },
      lasQueHaTenido: null,
    });
    losDatos(await crear({ nombre: 'Sin contrato' }));
    expect(elFallo(await crear({ contrato: { nombre: 'x.pdf', contenido: unPdf() } }))).toBe(
      'faltan_datos',
    );
    expect(
      elFallo(
        await m.api.consultar(m.admin, 'admin_abrir_el_contrato', {
          contrato_id: crypto.randomUUID(),
        }),
      ),
    ).toBe('no_existe');
  });
});
