import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * El IVA de cada plato, 1 · 1 (0185), por la API y como cada persona: lo que propone Estook al leer
 * la carta, lo dudoso «Por revisar», lo que elige quien lleva la carta y quién no puede tocarlo.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro: edita la carta
const SARA = 'sara@ejemplo.estook.com'; // camarera: ve la carta, no la toca
const LUIS = 'luis@ejemplo.estook.com'; // de Bar Puerto, otra organización

let rosa: string;
let sara: string;
let luis: string;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar(ROSA);
  sara = await api.entrar(SARA);
  luis = await api.entrar(LUIS);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

interface ParaHacienda {
  categoria: string;
  elegida: boolean;
  dudaCon: string | null;
  porque: string | null;
}
interface Plato {
  id: string;
  nombre: string;
  paraHacienda: ParaHacienda;
}

async function elPlato(nombre: string): Promise<Plato> {
  const carta = losDatos<{ platos: Plato[] }>(await api.consultar(rosa, 'mi_carta'));
  const plato = carta.platos.find((p) => p.nombre === nombre);
  if (plato === undefined) throw new Error(`No está «${nombre}».`);
  return plato;
}

describe('lo que propone Estook al leer la carta', () => {
  it('cada plato nuevo dice qué es, por su sección y su nombre', async () => {
    const bebidas = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Bebidas para probar' }),
    ).seccionId;
    const panes = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Panes para probar' }),
    ).seccionId;
    losDatos(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: bebidas,
        platos: [
          { nombre: 'Caña de prueba', precio_centimos: 220 },
          { nombre: 'Coca-Cola Zero de prueba', precio_centimos: 280 },
          { nombre: 'Limonada de la casa de prueba', precio_centimos: 300 },
        ],
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: panes,
        platos: [{ nombre: 'Barra de pan de prueba', precio_centimos: 120 }],
      }),
    );

    expect((await elPlato('Caña de prueba')).paraHacienda).toMatchObject({
      categoria: 'bebida_alcoholica',
      elegida: false,
      dudaCon: null,
    });
    expect((await elPlato('Coca-Cola Zero de prueba')).paraHacienda.categoria).toBe(
      'bebida_refrescante_azucarada',
    );
    expect((await elPlato('Barra de pan de prueba')).paraHacienda).toMatchObject({
      categoria: 'alimento_basico',
      porque: 'Es pan, sin nada más',
    });
  });

  it('lo dudoso sale por revisar, al tipo más alto', async () => {
    expect((await elPlato('Limonada de la casa de prueba')).paraHacienda).toEqual({
      categoria: 'bebida_refrescante_azucarada',
      elegida: false,
      dudaCon: 'bebida_refrescante',
      porque: 'Puede llevar azúcar',
    });
  });

  it('al crearlo se puede decir ya qué es', async () => {
    losDatos(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: null,
        platos: [
          { nombre: 'Taza del bar de prueba', precio_centimos: 900, categoria_fiscal: 'otros' },
        ],
      }),
    );
    expect((await elPlato('Taza del bar de prueba')).paraHacienda).toEqual({
      categoria: 'otros',
      elegida: true,
      dudaCon: null,
      porque: null,
    });
  });
});

describe('lo que paga cada tipo en el local', () => {
  it('con el motor fiscal: en el local, todo al 10 % salvo otro artículo; para llevar, cada uno al suyo', async () => {
    const carta = losDatos<{
      tiposParaHacienda: Record<string, { enElLocal: number | null; paraLlevar: number | null }>;
    }>(await api.consultar(rosa, 'mi_carta'));
    expect(carta.tiposParaHacienda).toEqual({
      alimento: { enElLocal: 0.1, paraLlevar: 0.1 },
      alimento_basico: { enElLocal: 0.1, paraLlevar: 0.04 },
      bebida_alcoholica: { enElLocal: 0.1, paraLlevar: 0.21 },
      bebida_refrescante: { enElLocal: 0.1, paraLlevar: 0.1 },
      bebida_refrescante_azucarada: { enElLocal: 0.1, paraLlevar: 0.21 },
      otros: { enElLocal: 0.21, paraLlevar: 0.21 },
    });
  });
});

describe('decir qué es', () => {
  it('quien lleva la carta lo elige con un toque, y deja de estar por revisar', async () => {
    const limonada = await elPlato('Limonada de la casa de prueba');
    losDatos(
      await api.ejecutar(rosa, 'decir_que_es_el_plato', {
        plato_id: limonada.id,
        categoria_fiscal: 'bebida_refrescante',
      }),
    );
    expect((await elPlato('Limonada de la casa de prueba')).paraHacienda).toEqual({
      categoria: 'bebida_refrescante',
      elegida: true,
      dudaCon: null,
      porque: null,
    });
  });

  it('queda en su historial, como un precio', async () => {
    const limonada = await elPlato('Limonada de la casa de prueba');
    const datos = losDatos<{ historial: { despues: Record<string, unknown> | null }[] }>(
      await api.consultar(rosa, 'un_plato', { plato_id: limonada.id }),
    );
    expect(datos.historial.some((h) => h.despues?.['para_hacienda'] === 'bebida_refrescante')).toBe(
      true,
    );
  });

  it('la camarera no lo cambia, y otra organización ni lo ve', async () => {
    const limonada = await elPlato('Limonada de la casa de prueba');
    expect(
      elFallo(
        await api.ejecutar(sara, 'decir_que_es_el_plato', {
          plato_id: limonada.id,
          categoria_fiscal: 'bebida_alcoholica',
        }),
      ),
    ).toBe('sin_permiso');
    expect(
      elFallo(
        await api.ejecutar(luis, 'decir_que_es_el_plato', {
          plato_id: limonada.id,
          categoria_fiscal: 'bebida_alcoholica',
        }),
      ),
    ).not.toMatch(/^no ha fallado/);
    expect((await elPlato('Limonada de la casa de prueba')).paraHacienda.categoria).toBe(
      'bebida_refrescante',
    );
  });

  it('un tipo que no existe no se guarda', async () => {
    const limonada = await elPlato('Limonada de la casa de prueba');
    expect(
      elFallo(
        await api.ejecutar(rosa, 'decir_que_es_el_plato', {
          plato_id: limonada.id,
          categoria_fiscal: 'medicina',
        }),
      ),
    ).toBe('faltan_datos');
  });
});
