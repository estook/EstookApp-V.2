import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  elLunesDe,
  fechaOperativa,
  horaDeCorte,
  jornadaDe,
  jornadasEntre,
  masDias,
} from '@estook/dominio';
import { losCuartosDeEsosDias, loDeCadaDia } from '../../servidor/aplicacion/cifras-del-dia.ts';
import { guardarElGeneroDeCadaDia } from '../../servidor/aplicacion/cifras-de-noche.ts';
import type {
  SalidaComparar,
  SalidaMisRestaurantes,
} from '../../servidor/aplicacion/consultas/centro-de-control.ts';
import {
  lasHorasDelEquipo,
  lasHorasDeVariosEquipos,
} from '../../servidor/aplicacion/consultas/equipo.ts';
import type { SalidaMisAvisos } from '../../servidor/aplicacion/consultas/avisos.ts';
import type { SalidaMisChats } from '../../servidor/aplicacion/consultas/chat.ts';
import { losDias } from '../../servidor/aplicacion/consultas/indicador.ts';
import { elSemaforoDeLaSemana } from '../../servidor/aplicacion/consultas/objetivos.ts';
import { elRelojYElFisco } from '../../servidor/aplicacion/desviacion.ts';
import { elGeneroDeCadaDia } from '../../servidor/aplicacion/genero-del-dia.ts';
import { enNombreDelSistema } from '../../servidor/aplicacion/pago.ts';
import { elFallo, losDatos } from './despachador.ts';
import { MARCOS, ROSA, SARA, levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **El Centro de control** (0230): quien lleva dos restaurantes los ve juntos, cada uno con sus cuentas de
 * siempre, y nadie ve de más.
 *
 * Bar Centro cobra de verdad (`un-bar-que-cobra.ts`); Bar Norte es el segundo de Rosa. En él, el cocinero de
 * Bar Centro no pinta nada, y así se mira que cada uno vea lo suyo.
 */
let bar: UnBar;
let norte: string;
const DIA = 24 * 60;

const resumen = async (correo: string, periodo?: 'hoy' | 'semana' | 'mes') =>
  losDatos<SalidaMisRestaurantes>(
    await bar.api.consultar(
      await bar.api.entrar(correo),
      'mis_restaurantes',
      periodo === undefined ? {} : { periodo },
    ),
  );
const elDe = (r: SalidaMisRestaurantes, id: string) => r.restaurantes.find((x) => x.id === id);
const porDentro = async <T>(
  hacer: Parameters<typeof bar.api.porDentro<T>>[1],
  correo = ROSA,
): Promise<T> => bar.api.porDentro(await bar.api.entrar(correo), hacer);
const laJornada = () =>
  porDentro(async (c) => {
    const reloj = await elRelojYElFisco(c, bar.local);
    return jornadaDe(c.ahora, reloj.zonaHoraria, reloj.corte);
  });
const unaVenta = async (cantidad = 2) =>
  bar.cobrar(await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad }]), {
    importe: 1100 * cantidad,
  });

beforeAll(async () => {
  // Con el día a punto de cambiar o recién empezado no hay un «a esta hora» con el que comparar: el bar abre
  // con su primer cuarto ya pasado. Fallaba de tres a tres y cuarto de la noche.
  const laDe = (minutos: number) =>
    jornadaDe(new Date(Date.now() + minutos * 60_000), 'Europe/Madrid', horaDeCorte('03:00'));
  bar = await levantarUnBar({ minutosDeMas: laDe(-16) === laDe(5) ? 0 : 22 });
  expect((await porDentro((c) => elRelojYElFisco(c, bar.local))).corte).toBe('03:00');
  const [nuevo] = await bar.comoDuena<{ id: string }>(
    `insert into estook.local (organizacion_id, codigo, nombre, territorio, regimen, zona_horaria,
                               hora_de_corte, onboarding_terminado, onboarding_terminado_en)
     select organizacion_id, 'bar-norte', 'Bar Norte', territorio, regimen, zona_horaria, hora_de_corte, true, now()
       from estook.local where id = $1 returning id::text as id`,
    [bar.local],
  );
  norte = nuevo?.id ?? '';
  await bar.comoDuena(
    `insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol)
     select p.id, l.organizacion_id, l.id, 'local', v.rol
       from (values ($2, 'gerente'), ($3, 'cocinero')) as v(correo, rol)
       join estook.persona p on p.correo = v.correo
       join estook.local l on l.id = $1`,
    [norte, ROSA, MARCOS],
  );
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('lo de cada uno, con las cuentas de siempre', () => {
  it('lo de cada cuarto de hora suma lo del día, con lo devuelto quitado', async () => {
    const venta = await unaVenta();
    await bar.devolver(venta.documentoId, 'Hamburguesa', 1, 'mal_hecho');
    const hoy = await laJornada();
    const { dia, cuartos } = await porDentro(async (c) => ({
      dia: (await loDeCadaDia(c, [bar.local], hoy, hoy)).get(bar.local)?.[0],
      cuartos: (await losCuartosDeEsosDias(c, [bar.local], [hoy])).get(bar.local)?.get(hoy),
    }));
    expect(cuartos).toHaveLength(96);
    expect(cuartos?.reduce((s, x) => s + x, 0)).toBe((dia?.cobrado ?? 0) - (dia?.devuelto ?? 0));
    expect(dia?.cobrado).toBe(2200);
    expect(dia?.devuelto).toBe(1100);
  });

  it('las ventas de hoy son las del Panel; el que no ha abierto no sale con un cero', async () => {
    const r = await resumen(ROSA);
    const panel = await bar.leer<{ ventas: { hoy: number } }>('como_va_hoy');
    expect(elDe(r, bar.local)?.ventas?.valor).toBe(panel.ventas.hoy);
    expect(r.grupo.ventas?.valor).toBe(panel.ventas.hoy);
    expect(elDe(r, norte)?.ventas).toMatchObject({ valor: null, sinAbrir: true, cambio: null });
    // Sin tres días iguales no hay con qué comparar, y no se inventa.
    expect(elDe(r, bar.local)?.ventas?.cambio).toBeNull();
  });

  it('un día normal a esta hora: vende menos que lo suyo, y se dice con sus números', async () => {
    // Cuatro semanas atrás, el mismo día, treinta veces lo de hoy, y todo antes de esta hora.
    const hoy = await laJornada();
    await bar.comoDuena(
      `insert into estook.cifra_del_dia (local_id, dia, lineas, cobrado, devuelto, mesas, personas, platos,
                                         iva_total, iva_sin, por_cuartos, hecha_en)
       select c.local_id, c.dia - 7 * g, 10, 33000, 0, 5, 10, 10, 33000, 30000,
              (select jsonb_agg(case when n = 1 then 33000 else 0 end order by n) from generate_series(1, 96) n), now()
         from estook.cifra_del_dia c, generate_series(1, 4) g
        where c.local_id = $1 and c.dia = $2::date
       on conflict (local_id, dia) do update
         set lineas = excluded.lineas, cobrado = excluded.cobrado, devuelto = 0,
             iva_total = excluded.iva_total, iva_sin = excluded.iva_sin, por_cuartos = excluded.por_cuartos`,
      [bar.local, hoy],
    );
    const r = await resumen(ROSA);
    const suyo = elDe(r, bar.local);
    expect(suyo?.ventas?.normal).toBe(30_000);
    expect(suyo?.ventas?.cambio).toBe(-97);
    expect(suyo?.atencion[0]?.motivo).toBe('ventas');
    expect(suyo?.atencion[0]?.que).toMatch(/^Vende un 97 % menos que un \S+ normal a esta hora$/);
    expect(suyo?.atencion[0]?.porque).toContain('10 € frente a 300 €');
    // El primero de la lista, el que necesita atención.
    expect(r.restaurantes[0]?.id).toBe(bar.local);
    expect(r.grupo.ventas?.cambio).toBe(-97);

    // Media hora sin que su caja diga nada: se dice desde cuándo, y ni se compara ni se da la alarma.
    bar.adelantar(30);
    const sinNoticias = elDe(await resumen(ROSA), bar.local);
    expect(sinNoticias?.ahora.sinNoticiasDesde).toMatch(/^\d\d:\d\d$/);
    expect(sinNoticias?.ventas?.cambio).toBeNull();
    expect(sinNoticias?.atencion.some((a) => a.motivo === 'ventas')).toBe(false);
  });

  it('el género y el personal de cada día, los mismos que suman los objetivos', async () => {
    await bar
      .hacer('registrar_merma', {
        producto_id: bar.producto['Carne'] ?? Object.values(bar.producto)[0],
        cantidad: 0.3,
        motivo: 'caducado',
      })
      .catch(() => null);
    const hoy = await laJornada();
    const desde = masDias(hoy, -10);
    const { guardado, food, merma, compras } = await porDentro(async (c) => ({
      guardado: (await elGeneroDeCadaDia(c, [bar.local, norte], desde, hoy)).get(bar.local),
      food: await losDias(c, bar.local, 'food-cost', desde, hoy),
      merma: await losDias(c, bar.local, 'merma', desde, hoy),
      compras: await losDias(c, bar.local, 'compras', desde, hoy),
    }));
    expect(guardado?.size).toBe(11);
    expect([...(guardado?.values() ?? [])].some((d) => d.gastado > 0)).toBe(true);
    for (const dia of jornadasEntre(desde, masDias(hoy, 1))) {
      const lo = guardado?.get(dia);
      expect(lo?.merma, `merma del ${dia}`).toBe(merma.get(dia)?.arriba ?? 0);
      expect(lo?.comprado, `compras del ${dia}`).toBe(compras.get(dia)?.arriba ?? 0);
      // El food cost solo da los días con su caja cerrada.
      if (food.has(dia)) expect(lo?.gastado, `género del ${dia}`).toBe(food.get(dia)?.arriba);
    }
  });

  it('lo que cambia el género de un día se vuelve a sumar', async () => {
    const hoy = await laJornada();
    const gastado = async () =>
      (await porDentro((c) => elGeneroDeCadaDia(c, [bar.local], hoy, hoy))).get(bar.local)?.get(hoy)
        ?.gastado ?? 0;
    const antes = await gastado();
    await unaVenta(3);
    // Tres hamburguesas de 200 g a 10 €/kg.
    expect(await gastado()).toBe(antes + 600);
    const [marcas] = await bar.comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.genero_cambiado where local_id = $1`,
      [bar.local],
    );
    expect(marcas?.n).toBe(0);
  });

  it('las horas del equipo, preguntadas de una vez, son las mismas que fichaje a fichaje', async () => {
    const hoy = await laJornada();
    await bar.comoDuena(
      `insert into estook.fichaje (persona_id, local_id, fecha_operativa, entro_en, salio_en,
                                   entro_sin_donde, salio_sin_donde)
       select p.id, $1, $2::date - 2, $2::date - 2 + interval '11 hours', $2::date - 2 + interval '19 hours',
              'sin_permiso', 'sin_permiso'
         from estook.persona p where p.correo in ($3, $4)`,
      [bar.local, hoy, MARCOS, SARA],
    );
    // Uno con su pausa de media hora, que en este local no cuenta.
    await bar.comoDuena(`update estook.local set pausa_cuenta_como_trabajo = false where id = $1`, [
      bar.local,
    ]);
    await bar.comoDuena(
      `insert into estook.pausa (fichaje_id, persona_id, local_id, empezo_en, acabo_en)
       select f.id, f.persona_id, f.local_id, f.entro_en + interval '2 hours',
              f.entro_en + interval '150 minutes'
         from estook.fichaje f join estook.persona p on p.id = f.persona_id
        where p.correo = $1 and f.fecha_operativa = $2::date - 2`,
      [SARA, hoy],
    );
    for (const correo of [ROSA, MARCOS, SARA]) {
      const { deUnaVez, sinLaFuncion } = await porDentro(async (c) => {
        const deUnaVez = await lasHorasDelEquipo(c, bar.local, masDias(hoy, -5), hoy);
        const sinLaFuncion = await c.sql<{ persona_id: string; segundos: string }[]>`
          select f.persona_id::text as persona_id,
                 sum(estook.segundos_trabajados(f, ${c.ahora.toISOString()}::timestamptz))::text as segundos
            from estook.fichaje f
           where f.local_id = ${bar.local}::uuid
             and f.fecha_operativa between ${masDias(hoy, -5)}::date and ${hoy}::date
             and f.persona_id in (select q.persona_id from estook.a_quien_lleva(${bar.local}::uuid) q)
           group by f.persona_id
        `;
        return { deUnaVez, sinLaFuncion };
      }, correo);
      const suma = new Map<string, number>();
      for (const h of deUnaVez) {
        suma.set(h.personaId, (suma.get(h.personaId) ?? 0) + h.segundos);
      }
      expect(Object.fromEntries(suma), correo).toEqual(
        Object.fromEntries(sinLaFuncion.map((f) => [f.persona_id, Number(f.segundos)])),
      );
    }
    const deRosa = await porDentro((c) =>
      lasHorasDeVariosEquipos(c, [bar.local, norte], masDias(hoy, -2), masDias(hoy, -2)),
    );
    expect(deRosa.map((h) => h.segundos).sort()).toEqual([7.5 * 3600, 8 * 3600].sort());
  });

  it('el género y el personal de la semana son los del semáforo de sus objetivos', async () => {
    // Tres días con su caja cerrada, desde **el lunes que viene**. Nunca el de hoy: ya lleva las ventas de las
    // pruebas de antes, y su cierre a mano no las cuenta. Fallaba todos los lunes.
    do {
      bar.adelantar(DIA);
    } while ((await laJornada()) !== elLunesDe(await laJornada()));
    await bar.comoDuena(
      `insert into estook.retribucion (organizacion_id, persona_id, forma, importe_centimos, desde)
       select l.organizacion_id, p.id, 'por_hora', 1200, current_date - 100
         from estook.local l, estook.persona p where l.id = $1 and p.correo in ($2, $3)`,
      [bar.local, MARCOS, SARA],
    );
    for (let i = 0; i < 3; i += 1) {
      const hoy = await laJornada();
      await unaVenta(4);
      await bar.comoDuena(
        `insert into estook.fichaje (persona_id, local_id, fecha_operativa, entro_en, salio_en,
                                     entro_sin_donde, salio_sin_donde)
         select p.id, $1, $2::date, $2::date + interval '11 hours', $2::date + interval '12 hours',
                'sin_permiso', 'sin_permiso'
           from estook.persona p where p.correo in ($3, $4)`,
        [bar.local, hoy, MARCOS, SARA],
      );
      await bar.comoDuena(
        `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, tickets, cerrado_por)
         values ($1, $2::date, 4400, 1, (select id from estook.persona where correo = $3))`,
        [bar.local, hoy, ROSA],
      );
      if (i < 2) {
        bar.adelantar(DIA);
      }
    }
    const hoy = await laJornada();
    const lunes = fechaOperativa(elLunesDe(hoy));
    const deAhora = jornadasEntre(lunes, masDias(hoy, 1));
    const deAntes = jornadasEntre(masDias(lunes, -deAhora.length), lunes);
    const semaforo = await porDentro((c) => elSemaforoDeLaSemana(c, bar.local, deAntes, deAhora));
    const r = await resumen(ROSA, 'semana');
    const suyo = elDe(r, bar.local);
    expect(r.grupo.de).toBe('esta_semana');
    const del = (que: string) => semaforo.find((s) => s.que === que)?.valor;
    expect(suyo?.genero).toBe(del('materia_prima'));
    expect(suyo?.personal).toBe(del('personal'));
    expect(suyo?.genero).toBeGreaterThan(0);
    expect(suyo?.personal).toBeGreaterThan(0);
    // Bar Norte no ha abierto ninguna caja: no cuenta en la media.
    expect(r.grupo.genero?.valor).toBe(suyo?.genero);

    const comparado = losDatos<SalidaComparar>(
      await bar.api.consultar(await bar.enEstook(), 'comparar_restaurantes', {
        que: 'genero',
        periodo: 'semana',
      }),
    );
    expect(comparado.restaurantes.find((x) => x.id === bar.local)?.valor).toBe(suyo?.genero);
    expect(comparado.mediaDelGrupo).toBe(suyo?.genero);
    expect(comparado.laAnterior).toBe(false);
  });
});

describe('comparar un producto entre restaurantes', () => {
  const comparar = async () =>
    losDatos<SalidaComparar>(
      await bar.api.consultar(await bar.enEstook(), 'comparar_restaurantes', { que: 'genero' }),
    ).mismoProducto;
  const poner = async (local: string, codigo: string | null, unidad: string, milesimas: number) => {
    const [prov] = await bar.comoDuena<{ id: string }>(
      `insert into estook.proveedor (local_id, nombre) values ($1, 'Pescados Gálvez')
         on conflict do nothing returning id::text as id`,
      [local],
    );
    const proveedor =
      prov?.id ??
      (
        await bar.comoDuena<{ id: string }>(
          `select id::text as id from estook.proveedor where local_id = $1 and nombre = 'Pescados Gálvez'`,
          [local],
        )
      )[0]?.id;
    const [producto] = await bar.comoDuena<{ id: string }>(
      `insert into estook.producto (local_id, nombre, unidad_de_uso, codigo_de_barras, proveedor_id)
       values ($1, 'Pulpo cocido ' || gen_random_uuid(), $2::estook.unidad_de_uso, $3, $4)
       returning id::text as id`,
      [local, unidad, codigo, proveedor],
    );
    await bar.comoDuena(
      `insert into estook.precio_de_producto (producto_id, proveedor_id, precio_centimos, factor,
                                              unidad_de_uso, rendimiento, coste_milesimas, desde)
       values ($1, $2, 1, 1, $3::estook.unidad_de_uso, 1, $4, current_date - 30)`,
      [producto?.id, proveedor, unidad, milesimas],
    );
    const [albaran] = await bar.comoDuena<{ id: string }>(
      `insert into estook.albaran (local_id, proveedor_id, fecha, tipo)
       values ($1, $2, $3::date, 'entrega') returning id::text as id`,
      [local, proveedor, await laJornada()],
    );
    await bar.comoDuena(
      `insert into estook.linea_de_albaran (albaran_id, producto_id, cantidad) values ($1, $2, 34)`,
      [albaran?.id, producto?.id],
    );
  };

  it('con el nombre igual y sin código de barras no se compara: puede no ser el mismo', async () => {
    await poner(bar.local, null, 'kg', 1_790_000);
    await poner(norte, null, 'kg', 1_460_000);
    expect(await comparar()).toBeNull();
  });

  it('el mismo código contado en otra unidad, tampoco', async () => {
    await poner(bar.local, '8412345670001', 'kg', 1_790_000);
    await poner(norte, '8412345670001', 'ud', 1_460_000);
    expect(await comparar()).toBeNull();
  });

  it('con el mismo código y la misma unidad, dice quién lo paga más caro y cuánto es', async () => {
    await poner(bar.local, '8412345670002', 'kg', 1_790_000);
    await poner(norte, '8412345670002', 'kg', 1_460_000);
    expect(await comparar()).toMatchObject({
      caro: { nombre: 'Bar Centro', precio: '17,90 €/kg' },
      barato: { nombre: 'Bar Norte', precio: '14,60 €/kg' },
      mismoProveedor: true,
      // 34 kg a 3,30 € de diferencia.
      diferencia: 11_220,
    });
  });
});

describe('los chats y los avisos de todos, de una vez', () => {
  it('cada chat, en su restaurante; el que no tiene nada dicho no sale', async () => {
    const rosa = await bar.api.entrar(ROSA);
    for (const local of [bar.local, norte]) {
      losDatos(await bar.api.ejecutar(rosa, 'cambiar_de_contexto', { local_id: local }));
      losDatos(await bar.api.ejecutar(rosa, 'abrir_el_chat', {}));
    }
    const [canal] = await bar.comoDuena<{ id: string }>(
      `select id::text as id from estook.canal where local_id = $1 and tipo = 'equipo'`,
      [norte],
    );
    await bar.comoDuena(
      `insert into estook.mensaje (canal_id, local_id, autor_id, texto)
       select $1, $2, id, 'El lunes cerramos' from estook.persona where correo = $3`,
      [canal?.id, norte, MARCOS],
    );
    losDatos(await bar.api.ejecutar(rosa, 'cambiar_de_contexto', { local_id: null }));
    const chats = losDatos<SalidaMisChats>(await bar.api.consultar(rosa, 'mis_chats'));
    expect(chats.restaurantes.map((r) => r.restaurante)).toEqual(['Bar Norte']);
    expect(chats.restaurantes[0]?.canales.map((c) => [c.nombre, c.sinLeer])).toEqual([
      ['Todo el equipo', 1],
    ]);
    expect(chats.sinLeer).toBe(1);
    // Y se lee y se escribe sin haber elegido ninguno, sabiendo de cuál es.
    const uno = losDatos<{ canal: { localId: string } }>(
      await bar.api.consultar(rosa, 'un_canal', { canal_id: canal?.id ?? '' }),
    );
    expect(uno.canal.localId).toBe(norte);
    // Sara no es de Bar Norte: su chat no le sale.
    const deSara = losDatos<SalidaMisChats>(
      await bar.api.consultar(await bar.api.entrar(SARA), 'mis_chats'),
    );
    expect(deSara.restaurantes.some((r) => r.localId === norte)).toBe(false);
  });

  it('los avisos de cada uno, y uno con muchos no tapa a los demás', async () => {
    await bar.comoDuena(
      `insert into estook.aviso (organizacion_id, local_id, persona_id, tipo, clave, titulo, quienes, actualizado_en)
       select l.organizacion_id, l.id, p.id, 'tablon.nota', 'cc-' || l.codigo || g, l.nombre || ' ' || g,
              array['Rosa'], now() - (case when l.id = $2 then interval '9 days' else interval '0' end)
         from estook.local l, estook.persona p,
              generate_series(1, case when l.id = $2 then 2 else 30 end) g
        where l.id in ($1, $2) and p.correo = $3`,
      [bar.local, norte, ROSA],
    );
    const rosa = await bar.api.entrar(ROSA);
    losDatos(await bar.api.ejecutar(rosa, 'cambiar_de_contexto', { local_id: null }));
    const todos = losDatos<SalidaMisAvisos>(await bar.api.consultar(rosa, 'mis_avisos'));
    expect(todos.porLocal.find((p) => p.localId === norte)?.sinLeer).toBe(2);
    expect(todos.avisos.filter((a) => a.localId === norte)).toHaveLength(2);
    expect(todos.avisos.filter((a) => a.localId === bar.local)).toHaveLength(12);
    expect(todos.sinLeer).toBeGreaterThanOrEqual(32);
    losDatos(await bar.api.ejecutar(rosa, 'leer_avisos', {}));
    const luego = losDatos<SalidaMisAvisos>(await bar.api.consultar(rosa, 'mis_avisos'));
    expect(luego.sinLeer).toBe(0);
    expect(luego.porLocal).toEqual([]);
  });
});

describe('cada uno ve lo suyo', () => {
  it('el cocinero no ve dinero de ninguno: no sale vacío, no sale', async () => {
    const r = await resumen(MARCOS);
    expect(r.restaurantes.map((x) => x.nombre).sort()).toEqual(['Bar Centro', 'Bar Norte']);
    expect(r.grupo).toMatchObject({ ventas: null, genero: null, personal: null });
    for (const uno of r.restaurantes) {
      expect(uno.ventas).toBeNull();
      expect(uno.genero).toBeNull();
      expect(uno.personal).toBeNull();
      expect(uno.atencion.filter((a) => a.motivo !== 'equipo')).toEqual([]);
    }
    const comparar = await bar.api.consultar(
      await bar.api.entrar(MARCOS),
      'comparar_restaurantes',
      { que: 'ventas' },
    );
    expect(elFallo(comparar)).toBe('sin_permiso');
  });

  it('un puesto distinto en cada uno: en el que no puede, no sale', async () => {
    // Sara es camarera en Bar Centro y gerente en Bar Norte.
    await bar.comoDuena(
      `insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol)
       select p.id, l.organizacion_id, l.id, 'local', 'gerente'
         from estook.persona p, estook.local l where p.correo = $1 and l.id = $2`,
      [SARA, norte],
    );
    const r = await resumen(SARA);
    expect(elDe(r, bar.local)?.ventas).toBeNull();
    expect(elDe(r, bar.local)?.ve).toEqual({ genero: false, personal: false });
    expect(elDe(r, norte)?.ventas).not.toBeNull();
    // Con ventas en uno solo no hay nada que comparar.
    const comparar = await bar.api.consultar(await bar.api.entrar(SARA), 'comparar_restaurantes');
    expect(elFallo(comparar)).toBe('sin_permiso');
  });

  it('los de otra empresa no salen, y la base no da lo suyo aunque se lo pidan a pelo', async () => {
    const elena = await bar.base.personaPorCorreo('elena@ejemplo.estook.com');
    const r = await resumen('elena@ejemplo.estook.com');
    expect(r.restaurantes.length).toBeGreaterThan(1);
    expect(r.restaurantes.some((x) => x.id === bar.local || x.id === norte)).toBe(false);
    for (const [quien, persona] of [
      ['otra empresa', elena],
      ['el cocinero', await bar.base.personaPorCorreo(MARCOS)],
    ] as const) {
      await bar.base.comoPersona(persona, async () => {
        for (const tabla of ['genero_del_dia', 'genero_cambiado', 'cifra_del_dia']) {
          const { rows } = await bar.base.bd.query(
            `select 1 from estook.${tabla} where local_id = $1`,
            [bar.local],
          );
          expect(rows, `${tabla}, ${quien}`).toEqual([]);
        }
        const { rows } = await bar.base.bd.query(
          `select * from estook.lo_fichado_del_equipo(array[$1::uuid], '2020-01-01', '2100-01-01', now())
            where persona_id <> estook.persona_actual()`,
          [bar.local],
        );
        expect(rows, `lo fichado, ${quien}`).toEqual([]);
      });
    }
  });

  it('el género lo guarda quien ve los precios: nadie más puede escribirlo', async () => {
    await bar.base.comoPersona(await bar.base.personaPorCorreo(MARCOS), async () => {
      await expect(
        bar.base.bd.query(
          `insert into estook.genero_del_dia (local_id, dia, gastado, merma, comprado, hecho_en)
           values ($1, current_date - 300, 1, 0, 0, now())`,
          [bar.local],
        ),
      ).rejects.toThrow(/row-level security/);
    });
  });
});

describe('el reloj y la migración', () => {
  it('el reloj deja sumado el género de los días cerrados, y luego no tiene nada que hacer', async () => {
    await bar.comoDuena('delete from estook.genero_del_dia');
    await bar.comoDuena(`update estook.local set es_ejemplo = false where id = $1`, [bar.local]);
    const pasar = () =>
      bar.api.porDentro(null, (c) => enNombreDelSistema(c, () => guardarElGeneroDeCadaDia(c, 60)));
    expect(await pasar()).toBeGreaterThan(0);
    expect(await pasar()).toBe(0);
  });

  it('sin la 0196 el Centro se ve igual, y solo no compara con lo normal', async () => {
    const con = await resumen(ROSA, 'semana');
    const sql = (cual: string) =>
      readFile(
        new URL(`../migraciones/0196_el_centro_de_control${cual}.sql`, import.meta.url),
        'utf8',
      );
    vi.resetModules();
    await bar.base.bd.exec(await sql('.revertir'));
    // Una API recién arrancada, que aún no sabe si la migración está.
    const { misRestaurantes } =
      await import('../../servidor/aplicacion/consultas/centro-de-control.ts');
    const sin = await porDentro((c) => misRestaurantes.ejecutar(c, { periodo: 'semana' }));
    await bar.base.bd.exec(await sql(''));
    const cifras = (r: SalidaMisRestaurantes) =>
      r.restaurantes.map((x) => [x.nombre, x.ventas?.valor, x.genero, x.personal]).sort();
    expect(cifras(sin)).toEqual(cifras(con));
  });
});
