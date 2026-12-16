import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **La Carta en su sitio · 2 · Los tipos de bebida** (0190; migración 0166), por la API y como cada
 * persona: un tipo es una sección de Bebidas, dice qué es para Hacienda y cuándo sale, y **sus bebidas
 * lo heredan** salvo la que lo tenga elegido o lleve alcohol seguro (el carajillo).
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro: edita la carta
const SARA = 'sara@ejemplo.estook.com'; // camarera: ve la carta, no la toca

let rosa: string;
let sara: string;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar(ROSA);
  sara = await api.entrar(SARA);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

interface Seccion {
  id: string;
  nombre: string;
  paraHacienda: string | null;
  saleAlFinal: boolean;
}
interface Plato {
  id: string;
  nombre: string;
  paraHacienda: {
    categoria: string;
    elegida: boolean;
    dudaCon: string | null;
    porque: string | null;
  };
}

async function laCarta() {
  return losDatos<{ secciones: Seccion[]; platos: Plato[] }>(await api.consultar(rosa, 'mi_carta'));
}
async function elPlato(nombre: string): Promise<Plato> {
  const plato = (await laCarta()).platos.find((p) => p.nombre === nombre);
  if (plato === undefined) throw new Error(`No está «${nombre}».`);
  return plato;
}

describe('los tipos de bebida (0190, la parte 2)', () => {
  let kombuchas: string;

  it('un tipo nuevo nace con lo que es para Hacienda y cuándo sale', async () => {
    kombuchas = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', {
        nombre: 'Kombuchas',
        icono: 'cup-soda',
        categoria_fiscal: 'bebida_refrescante',
        sale_al_final: false,
      }),
    ).seccionId;
    const tipo = (await laCarta()).secciones.find((s) => s.id === kombuchas);
    expect(tipo).toMatchObject({ paraHacienda: 'bebida_refrescante', saleAlFinal: false });
  });

  it('sus bebidas lo heredan: la kombucha ya no se pregunta; el carajillo sigue con alcohol', async () => {
    losDatos(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: kombuchas,
        platos: [
          { nombre: 'Kombucha de jengibre', precio_centimos: 350 },
          { nombre: 'Carajillo de prueba', precio_centimos: 220 },
        ],
      }),
    );
    expect((await elPlato('Kombucha de jengibre')).paraHacienda).toEqual({
      categoria: 'bebida_refrescante',
      elegida: false,
      dudaCon: null,
      porque: 'Lo dice su tipo de bebida',
    });
    expect((await elPlato('Carajillo de prueba')).paraHacienda.categoria).toBe('bebida_alcoholica');
  });

  it('al cambiar el tipo, lo heredan al momento; lo elegido en una bebida manda', async () => {
    const kombucha = await elPlato('Kombucha de jengibre');
    losDatos(
      await api.ejecutar(rosa, 'cambiar_seccion', {
        seccion_id: kombuchas,
        categoria_fiscal: 'bebida_alcoholica',
        sale_al_final: true,
      }),
    );
    expect((await elPlato('Kombucha de jengibre')).paraHacienda.categoria).toBe(
      'bebida_alcoholica',
    );
    expect((await laCarta()).secciones.find((s) => s.id === kombuchas)?.saleAlFinal).toBe(true);

    losDatos(
      await api.ejecutar(rosa, 'decir_que_es_el_plato', {
        plato_id: kombucha.id,
        categoria_fiscal: 'bebida_refrescante',
      }),
    );
    expect((await elPlato('Kombucha de jengibre')).paraHacienda).toMatchObject({
      categoria: 'bebida_refrescante',
      elegida: true,
    });
  });

  it('un tipo de bebida solo puede ser una de las tres de beber', async () => {
    expect(
      elFallo(
        await api.ejecutar(rosa, 'cambiar_seccion', {
          seccion_id: kombuchas,
          categoria_fiscal: 'alimento',
        }),
      ),
    ).toBe('faltan_datos');
  });

  it('quien no edita la carta no cambia un tipo', async () => {
    const fallo = elFallo(
      await api.ejecutar(sara, 'cambiar_seccion', {
        seccion_id: kombuchas,
        categoria_fiscal: 'bebida_refrescante',
      }),
    );
    expect(fallo).toBe('sin_permiso');
  });
});
