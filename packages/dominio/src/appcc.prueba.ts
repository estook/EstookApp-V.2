import { describe, expect, it } from 'vitest';
import {
  loQueCuestaTirar,
  comoQuedaElDia,
  elLimiteDe,
  enGrados,
  esTardeParaAbrir,
  laUltimaQueTocaba,
  loQueSeRevisa,
  loQueToca,
  losQueCuentan,
  pideMotivo,
  quienAdmiteSinTemperaturas,
  type EquipoDelAppcc,
  type RegistroDelAppcc,
  type ZonaDelAppcc,
} from './appcc.ts';
import { fechaOperativa } from './tiempo.ts';

/** El APPCC, entrega 1 (0236): los límites de la ley, lo que toca y cómo queda un día. */
const dia = fechaOperativa;
const DOMINGO = dia('2026-12-27');

const nevera: EquipoDelAppcc = {
  id: 'e1',
  nombre: 'Nevera de cocina',
  sitio: 'cocina',
  guarda: ['comida_hecha'],
  limite: 4,
  desde: dia('2026-12-01'),
  hasta: null,
};
const zona = (cambia: Partial<ZonaDelAppcc> = {}): ZonaDelAppcc => ({
  id: 'z1',
  nombre: 'Suelo',
  cada: 'dia',
  diaDeLaSemana: null,
  diaDelMes: null,
  desde: dia('2026-12-01'),
  hasta: null,
  ...cambia,
});
const registro = (cambia: Partial<RegistroDelAppcc>): RegistroDelAppcc => ({
  id: 'r',
  dia: DOMINGO,
  que: 'vistazo',
  equipoId: null,
  zonaId: null,
  albaranId: null,
  bien: true,
  tarde: false,
  corrige: null,
  ...cambia,
});

describe('los límites salen de lo más delicado que hay dentro', () => {
  it('la carne va a 7, y con pollo o picada baja', () => {
    expect(elLimiteDe(['carne'])?.maximo).toBe(7);
    expect(elLimiteDe(['carne', 'aves'])?.maximo).toBe(4);
    expect(elLimiteDe(['carne', 'aves', 'picada'])).toMatchObject({ maximo: 2, por: 'picada' });
  });
  it('la comida hecha, a 4; si se sirve en 24 horas, a 8; y el congelado, a –18', () => {
    expect(elLimiteDe(['comida_hecha'])?.maximo).toBe(4);
    expect(elLimiteDe(['se_sirve_hoy'])?.maximo).toBe(8);
    expect(elLimiteDe(['congelado'])?.maximo).toBe(-18);
  });
  it('donde la ley no pone límite, no se inventa', () => {
    expect(elLimiteDe(['envasado'])).toBeNull();
    expect(elLimiteDe([])).toBeNull();
  });
  it('subirlo pide el motivo, y bajarlo no', () => {
    expect(pideMotivo(['comida_hecha'], 5)).toBe(true);
    expect(pideMotivo(['comida_hecha'], 3)).toBe(false);
    expect(pideMotivo(['envasado'], 9)).toBe(false);
  });
  it('se escriben como se leen', () => {
    expect(enGrados(-18)).toBe('–18 °C');
    expect(enGrados(3.5)).toBe('3,5 °C');
  });
  it('sin apuntar temperaturas, solo donde un documento oficial lo admite', () => {
    expect(quienAdmiteSinTemperaturas('46001')).toContain('Valenciana');
    expect(quienAdmiteSinTemperaturas('07001')).toContain('Balears');
    for (const cp of ['28001', '48001', '41001', '', null]) {
      expect(quienAdmiteSinTemperaturas(cp)).toBeNull();
    }
  });
});

describe('qué se revisa de un pedido', () => {
  const p = (nombre: string, categoria: string | null, esComida = true) => ({
    nombre,
    categoria,
    esComida,
  });
  it('con solo bebidas o cosas secas, no se pregunta', () => {
    expect(loQueSeRevisa([p('Cerveza', 'Cervezas', false)]).hace).toBe(false);
    expect(
      loQueSeRevisa([p('Arroz', 'Arroces y pastas'), p('AOVE', 'Aceites y grasas')]).hace,
    ).toBe(false);
  });
  it('manda lo fresco más delicado, y dice qué se mide', () => {
    expect(
      loQueSeRevisa([
        p('Secreto', 'Carnes'),
        p('Pollo entero', 'Carnes'),
        p('Guisantes', 'Congelados'),
      ]),
    ).toMatchObject({ mide: true, limite: { maximo: 4 }, delicados: ['Pollo entero'] });
  });
  it('si todo es congelado, a –18; la fruta se mira y no se mide', () => {
    expect(loQueSeRevisa([p('Guisantes', 'Congelados')]).limite?.maximo).toBe(-18);
    expect(loQueSeRevisa([p('Limón', 'Frutas')])).toMatchObject({ hace: true, mide: false });
  });
  it('los lácteos se miden sin inventarles un límite', () => {
    expect(loQueSeRevisa([p('Nata', 'Lácteos')])).toMatchObject({ mide: true, limite: null });
  });
});

describe('lo que toca cada día', () => {
  it('cada semana, su día; cada mes, el suyo, o el último si el mes es más corto', () => {
    const lunes = zona({ cada: 'semana', diaDeLaSemana: 1 });
    expect(laUltimaQueTocaba(lunes, DOMINGO)).toBe('2026-12-21');
    expect(laUltimaQueTocaba(lunes, dia('2026-12-28'))).toBe('2026-12-28');
    const el31 = zona({ cada: 'mes', diaDelMes: 31, desde: dia('2026-01-01') });
    expect(laUltimaQueTocaba(el31, dia('2026-02-28'))).toBe('2026-02-28');
    expect(laUltimaQueTocaba(el31, dia('2027-01-05'))).toBe('2026-12-31');
  });
  it('no toca nada de antes de ponerla', () => {
    const nueva = zona({ cada: 'mes', diaDelMes: 1, desde: dia('2026-12-10') });
    expect(laUltimaQueTocaba(nueva, DOMINGO)).toBeNull();
  });
  it('lo de cada mes que no se hizo sigue saliendo, y hecho, no vuelve a salir', () => {
    const plan = { equipos: [], zonas: [zona({ cada: 'mes', diaDelMes: 26 })] };
    const limpieza = (tareas: ReturnType<typeof loQueToca>) =>
      tareas.filter((t) => t.tipo === 'limpieza');
    expect(limpieza(loQueToca(plan, DOMINGO, []))).toMatchObject([
      { tocaba: '2026-12-26', hecha: false },
    ]);
    const ayer = registro({ que: 'limpieza', zonaId: 'z1', dia: dia('2026-12-26') });
    expect(limpieza(loQueToca(plan, DOMINGO, [ayer]))).toHaveLength(0);
    const hoy = registro({ que: 'limpieza', zonaId: 'z1' });
    expect(limpieza(loQueToca(plan, DOMINGO, [hoy]))).toMatchObject([{ hecha: true }]);
    // Mirando el domingo desde otro día, no le tocaba.
    expect(limpieza(loQueToca(plan, DOMINGO, [], true))).toHaveLength(0);
  });
  it('un equipo nuevo no deja sin registrar los días de antes, ni uno quitado los de después', () => {
    const plan = {
      equipos: [{ ...nevera, desde: dia('2026-12-20'), hasta: dia('2026-12-25') }],
      zonas: [],
    };
    const temperaturas = (d: string) =>
      loQueToca(plan, dia(d), []).filter((t) => t.tipo === 'temperaturas');
    expect(temperaturas('2026-12-19')).toHaveLength(0);
    expect(temperaturas('2026-12-20')).toHaveLength(1);
    expect(temperaturas('2026-12-25')).toHaveLength(0);
  });
  it('las temperaturas están hechas con todos los equipos, no con uno', () => {
    const plan = { equipos: [nevera, { ...nevera, id: 'e2' }], zonas: [] };
    const una = registro({ id: 'a', que: 'temperatura', equipoId: 'e1' });
    const dos = registro({ id: 'b', que: 'temperatura', equipoId: 'e2' });
    expect(loQueToca(plan, DOMINGO, [una])[0]?.hecha).toBe(false);
    expect(loQueToca(plan, DOMINGO, [una, dos])[0]?.hecha).toBe(true);
  });
});

describe('cómo queda un día', () => {
  const plan = { equipos: [nevera], zonas: [] };
  const todo = [
    registro({ id: 'a', que: 'temperatura', equipoId: 'e1' }),
    registro({ id: 'b', que: 'vistazo' }),
  ];
  const como = (cambia: Partial<Parameters<typeof comoQuedaElDia>[0]> = {}, registros = todo) =>
    comoQuedaElDia({
      dia: DOMINGO,
      hoy: dia('2026-12-28'),
      empezo: dia('2026-12-01'),
      noSeAbrio: false,
      tareas: loQueToca(plan, DOMINGO, registros, true),
      registros,
      problemas: 0,
      ...cambia,
    });
  it('todo hecho, con un problema o tarde', () => {
    expect(como()).toBe('hecho');
    expect(como({ problemas: 1 })).toBe('problema');
    expect(
      como(
        {},
        todo.map((r, i) => ({ ...r, tarde: i === 0 })),
      ),
    ).toBe('tarde');
  });
  it('lo que falta manda: no se queda en verde ni en «con un problema»', () => {
    expect(como({ problemas: 1 }, todo.slice(0, 1))).toBe('no_registrado');
    expect(como({ hoy: DOMINGO }, todo.slice(0, 1))).toBe('hoy');
  });
  it('cerrado, antes de empezar y por llegar no son faltas', () => {
    expect(como({ noSeAbrio: true }, [])).toBe('cerrado');
    expect(como({ empezo: dia('2026-12-28') }, [])).toBe('antes');
    expect(como({ hoy: dia('2026-12-20') }, [])).toBe('por_llegar');
  });
  it('si cierra ese día y se abrió igual, cuenta lo que se hizo', () => {
    expect(como({ noSeAbrio: true })).toBe('hecho');
  });
  it('lo corregido se ve y ya no cuenta', () => {
    const mal = registro({ id: 'x', que: 'temperatura', equipoId: 'e1', bien: false });
    const buena = registro({ id: 'y', que: 'temperatura', equipoId: 'e1', corrige: 'x' });
    expect(losQueCuentan([mal, buena]).map((r) => r.id)).toEqual(['y']);
  });
});

describe('hecho tarde', () => {
  it('una hora después de abrir, y sin hora puesta no se dice nunca', () => {
    expect(esTardeParaAbrir(9 * 60 + 30, '08:40', '05:00')).toBe(false);
    expect(esTardeParaAbrir(11 * 60 + 47, '10:00', '05:00')).toBe(true);
    expect(esTardeParaAbrir(23 * 60, null, '05:00')).toBe(false);
  });
  it('un local que abre de noche no va tarde a la una de la mañana', () => {
    expect(esTardeParaAbrir(30, '23:45', '05:00')).toBe(false);
    expect(esTardeParaAbrir(60, '23:45', '05:00')).toBe(true);
  });
});

describe('lo que cuesta tirar', () => {
  it('la parte que se tira, y nada si falta un precio', () => {
    expect(loQueCuestaTirar([{ cuanto: 2, hay: 8, centimos: 4000 }])).toBe(1000);
    // Nunca más de lo que hay.
    expect(loQueCuestaTirar([{ cuanto: 20, hay: 8, centimos: 4000 }])).toBe(4000);
    expect(
      loQueCuestaTirar([
        { cuanto: 1, hay: 1, centimos: 250 },
        { cuanto: 1, hay: 1, centimos: null },
      ]),
    ).toBeNull();
  });
});
