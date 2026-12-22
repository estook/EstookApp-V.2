import { describe, expect, it } from 'vitest';
import {
  comoSeManda,
  cuantasHechas,
  elMotivoDicho,
  ERA_DE_OTRA_MESA,
  lasQueVienenHechas,
  loQueEstabaHecho,
  losMotivosDeAnular,
  losQuePudieronHacerse,
  MOTIVOS_DE_QUITAR,
  OTRO_MOTIVO,
  siSePregunta,
  type PlatoMandado,
} from './loHecho.ts';
import type { LaMesa } from '../datos/tipos.ts';

const plato = (cambios: Partial<PlatoMandado>): PlatoMandado => ({
  id: 'a',
  nombre: 'Dorada a la brasa',
  cantidad: 2,
  platoId: 'dorada',
  destino: 'cocina',
  estado: 'en_marcha',
  salioEn: null,
  hechas: null,
  ...cambios,
});

describe('qué se pregunta al quitar un plato (0199, 27)', () => {
  it('lo que espera a marchar, no; lo que ya salió, tampoco: estaba hecho', () => {
    expect(siSePregunta(plato({ estado: 'en_espera' }))).toBe('no');
    expect(lasQueVienenHechas(plato({ estado: 'en_espera' }), false)).toBe(0);
    expect(siSePregunta(plato({ estado: 'salio' }))).toBe('ya_salio');
    expect(lasQueVienenHechas(plato({ estado: 'salio' }), false)).toBe(2);
    expect(siSePregunta(plato({ estado: 'sin_mandar' }))).toBe('no');
    // La línea de un menú no se cocina: se pregunta por sus platos.
    expect(siSePregunta(plato({ platoId: null }))).toBe('no');
  });

  it('en marcha, sí, con «Nada» puesto; con la cocina en papel, sin nada puesto', () => {
    expect(siSePregunta(plato({}))).toBe('si');
    expect(lasQueVienenHechas(plato({}), false)).toBe(0);
    expect(lasQueVienenHechas(plato({}), true)).toBeNull();
    // Esperando a marchar no se ha empezado, tampoco en papel.
    expect(lasQueVienenHechas(plato({ estado: 'en_espera' }), true)).toBe(0);
  });

  it('una bebida se pregunta también servida: la que vuelve sin abrir no se gasta', () => {
    const cana = plato({ destino: 'barra', estado: 'en_la_barra', cantidad: 4 });
    expect(siSePregunta(cana)).toBe('si');
    expect(lasQueVienenHechas(cana, true)).toBe(0);
    expect(siSePregunta({ ...cana, estado: 'salio' })).toBe('si');
    expect(lasQueVienenHechas({ ...cana, estado: 'salio' }, false)).toBe(4);
    // El pan y el agua salen solos al mandarlos: no dice que se hayan gastado.
    expect(lasQueVienenHechas({ ...cana, destino: 'ninguno', estado: 'salio' }, false)).toBe(0);
  });
});

describe('los platos de la mesa al anularla', () => {
  it('lo que salió, primero; fuera lo que espera, lo quitado y lo ya cobrado con su menú', () => {
    const de = (id: string, cambios: object) => ({ ...plato({ id }), parteDe: null, ...cambios });
    const mesa = {
      platos: [
        de('en-marcha', {}),
        de('espera', { estado: 'en_espera' }),
        de('quitado', { estado: 'quitado' }),
        de('pagado', { cantidad: 1 }),
        de('menu-pagado', { platoId: null, menuId: 'm', cantidad: 1 }),
        de('del-menu', { parteDe: 'menu-pagado' }),
        de('salio', { estado: 'salio' }),
      ],
      cobrado: { lineas: ['pagado', 'menu-pagado'], unidades: { pagado: 1, 'menu-pagado': 1 } },
    } as unknown as LaMesa;
    expect(losQuePudieronHacerse(mesa).map((p) => p.id)).toEqual(['salio', 'en-marcha']);
    expect(losQuePudieronHacerse(undefined)).toEqual([]);
  });
});

describe('lo que se dice', () => {
  it('lo hecho, contado, y cómo se manda', () => {
    const hechas = new Map([
      ['a', 2],
      ['b', 0],
    ]);
    expect(cuantasHechas(hechas)).toBe(2);
    expect(comoSeManda(hechas)).toEqual({
      hechas: [
        { linea_id: 'a', cuantas: 2 },
        { linea_id: 'b', cuantas: 0 },
      ],
    });
  });

  it('debajo del plato quitado', () => {
    expect(loQueEstabaHecho({ cantidad: 2, hechas: 2 })).toBe('Todo hecho');
    expect(loQueEstabaHecho({ cantidad: 2, hechas: 1 })).toBe('Hecho 1 de 2');
    expect(loQueEstabaHecho({ cantidad: 1, hechas: 1 })).toBe('Estaba hecho');
    expect(loQueEstabaHecho({ cantidad: 2, hechas: 0 })).toBeNull();
    expect(loQueEstabaHecho({ cantidad: 2 })).toBeNull();
  });

  it('el motivo: el botón, o lo escrito con tres letras', () => {
    expect(elMotivoDicho('', 'algo')).toBeNull();
    expect(elMotivoDicho('No lo quieren', '')).toBe('No lo quieren');
    expect(elMotivoDicho(OTRO_MOTIVO, ' ab ')).toBeNull();
    expect(elMotivoDicho(OTRO_MOTIVO, ' Se cayó ')).toBe('Se cayó');
  });

  it('seis motivos al quitar y cuatro al anular; sin nada mandado, «Se fueron sin pedir»', () => {
    expect(MOTIVOS_DE_QUITAR).toHaveLength(6);
    expect(MOTIVOS_DE_QUITAR.map((m) => m.texto)).toContain(ERA_DE_OTRA_MESA);
    expect(losMotivosDeAnular(true).map((m) => m.texto)).toEqual([
      'Se fueron esperando',
      'Se fueron sin pagar',
      'Se abrió por error',
      'Otro motivo',
    ]);
    expect(losMotivosDeAnular(false)[1]?.texto).toBe('Se fueron sin pedir');
  });

  it('con una API de antes no se pregunta ni se manda nada: quitar sigue como siempre', () => {
    // Sin el campo, que es como lo manda esa API.
    const deAntes: Partial<PlatoMandado> = { ...plato({ estado: 'en_marcha' }) };
    delete (deAntes as { hechas?: unknown }).hechas;
    expect(siSePregunta(deAntes as PlatoMandado)).toBe('no');
    expect(comoSeManda(new Map())).toEqual({});
  });
});
