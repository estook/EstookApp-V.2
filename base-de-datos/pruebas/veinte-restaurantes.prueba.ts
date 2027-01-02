import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LO_QUE_SE_COMPARA, PERIODOS_PARA_COMPARAR } from '@estook/dominio';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import type { AppccDeLosLocales } from '../../servidor/aplicacion/consultas/appcc-sanidad.ts';
import type {
  SalidaComparar,
  SalidaMisRestaurantes,
} from '../../servidor/aplicacion/consultas/centro-de-control.ts';
import { ponerAlDiaElGenero } from '../../servidor/aplicacion/genero-del-dia.ts';

/**
 * **Veinte restaurantes con un año de datos, en menos de un segundo** (0230). Aquí se llena un año entero
 * —ventas, almacén y fichajes— y se cronometra cada pregunta del Centro de control.
 *
 * El ordenador de GitHub va a trompicones, así que lo que hace fallar la prueba es el doble de lo prometido;
 * lo medido se escribe, y es lo que va a la decisión.
 */
const LOCALES = 20;
const DIAS = Number(process.env['DIAS_DEL_ANO'] ?? '70');
const MOVIMIENTOS_AL_DIA = Number(process.env['MOVIMIENTOS_AL_DIA'] ?? '40');
const TOPE_MS = 2_000;

let base: BaseDePrueba;
let api: ApiDePrueba;
let elena: string;
const medido: Record<string, number> = {};

const q = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function cronometrar<T>(que: string, hacer: () => Promise<T>): Promise<T> {
  const empieza = performance.now();
  const lo = await hacer();
  medido[que] = Math.trunc(performance.now() - empieza);
  return lo;
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  elena = await api.entrar('elena@ejemplo.estook.com');
  // Hasta veinte, copiados de los suyos.
  await q(
    `insert into estook.local (organizacion_id, area_id, codigo, nombre, territorio, regimen,
                               zona_horaria, hora_de_corte, creado_en)
     select o.id, (select a.id from estook.area a where a.organizacion_id = o.id order by a.codigo
                    offset g % 2 limit 1),
            'local-' || g, 'Restaurante ' || lpad(g::text, 2, '0'), 'peninsula_y_baleares', 'iva',
            'Europe/Madrid', '05:00', now() - interval '3 years'
       from estook.organizacion o,
            generate_series(1, $1::int - (select count(*)::int from estook.local l
                              join estook.organizacion x on x.id = l.organizacion_id
                             where x.codigo = 'grupo-costa')) g
      where o.codigo = 'grupo-costa'`,
    [LOCALES],
  );
  await q(`create temp table suyos as
    select l.id, row_number() over (order by l.nombre) as n
      from estook.local l join estook.organizacion o on o.id = l.organizacion_id
     where o.codigo = 'grupo-costa'`);
  await q(`create temp table dias as
    select ((now() at time zone 'Europe/Madrid') - interval '5 hours')::date - g as dia, g
      from generate_series(0, ${String(DIAS)}) g`);
  // Un año de cajas cerradas y de ventas ya sumadas, con lo de cada cuarto de hora.
  await q(`insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, comensales, tickets,
                                              cerrado_por)
    select s.id, d.dia, 200000 + 1000 * (d.g % 7), 80, 60,
           (select id from estook.persona where correo = 'elena@ejemplo.estook.com')
      from suyos s, dias d where d.g > 0`);
  await q(`insert into estook.cifra_del_dia (local_id, dia, lineas, cobrado, devuelto, mesas, personas, platos,
                                             cierre_total, cierre_comensales, cierre_tickets, iva_total, iva_sin,
                                             por_cuartos, hecha_en)
    select s.id, d.dia, 300, 200000 + 1000 * (d.g % 7), 0, 60, 80, 200, 200000 + 1000 * (d.g % 7), 80, 60,
           220000, 200000,
           (select jsonb_agg(case when c between 32 and 71 then 5000 + 25 * (d.g % 7) else 0 end order by c)
              from generate_series(0, 95) c), now()
      from suyos s, dias d where d.g > 0`);
  await q('delete from estook.dia_cambiado');
  // Un almacén que se mueve todo el día.
  await q(`insert into estook.producto (local_id, nombre, unidad_de_uso)
    select s.id, 'Producto ' || p, 'kg' from suyos s, generate_series(1, 40) p`);
  const [persona] = await q<{ id: string }>(
    `select id::text as id from estook.persona where correo = 'elena@ejemplo.estook.com'`,
  );
  await q(
    `insert into estook.movimiento_de_stock
       (local_id, producto_id, tipo, cantidad, cantidad_despues, coste_medio_despues, fecha_operativa,
        ocurrido_en, persona_id, origen)
     select p.local_id, p.id, 'venta', -0.5, 100, 9000 + (d.g % 5) * 100, d.dia, d.dia::timestamptz,
            $1::uuid, 'app'
       from (select p.*, row_number() over (partition by p.local_id order by p.id) as n
               from estook.producto p join suyos s on s.id = p.local_id
              where p.nombre like 'Producto %') p,
            dias d, generate_series(1, greatest(1, ${String(MOVIMIENTOS_AL_DIA)} / 40)) veces`,
    [persona?.id],
  );
  // Ocho personas en cada uno, con su sueldo y fichando cada día.
  await q(`insert into estook.persona (correo, nombre, apellidos, idioma)
    select 'gente-' || s.n || '-' || g || '@ejemplo.estook.com', 'Gente ' || g, 'De ' || s.n, 'es'
      from suyos s, generate_series(1, 8) g`);
  await q(`create temp table gente as
    select p.id, s.id as local_id from estook.persona p
      join suyos s on p.correo like 'gente-' || s.n || '-%@ejemplo.estook.com'`);
  await q(`insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol)
    select g.id, l.organizacion_id, l.id, 'local', 'camarero'
      from gente g join estook.local l on l.id = g.local_id`);
  await q(`insert into estook.retribucion (persona_id, organizacion_id, forma, importe_centimos, desde)
    select g.id, l.organizacion_id, 'por_hora', 1100, current_date - 900
      from gente g join estook.local l on l.id = g.local_id`);
  await q(`insert into estook.fichaje (persona_id, local_id, entro_en, salio_en, fecha_operativa,
                                          entro_sin_donde, salio_sin_donde)
    select g.id, g.local_id, d.dia::timestamptz + interval '11 hours', d.dia::timestamptz + interval '18 hours',
           d.dia, 'sin_permiso', 'sin_permiso'
      from gente g, dias d where d.g > 0`);
  // El APPCC de los veinte (0239): cinco equipos y cinco zonas, apuntados dos veces y una vez al día.
  await q(`insert into estook.appcc_plan (local_id, forma, abre_a, cierra_a, empezo_el)
    select s.id, 'completo', '08:00', '23:30', (select min(dia) from dias) from suyos s`);
  await q(`insert into estook.appcc_equipo (local_id, nombre, limite, orden, desde)
    select s.id, 'Nevera ' || e, 4, e, (select min(dia) from dias) from suyos s, generate_series(1, 5) e`);
  await q(`insert into estook.appcc_zona (local_id, nombre, orden, desde)
    select s.id, 'Zona ' || z, z, (select min(dia) from dias) from suyos s, generate_series(1, 5) z`);
  await q(`insert into estook.appcc_registro (local_id, dia, que, equipo_id, grados, limite, hecho_en)
    select e.local_id, d.dia, 'temperatura', e.id, 3, 4, d.dia::timestamptz + v * interval '9 hours'
      from estook.appcc_equipo e join suyos s on s.id = e.local_id, dias d, generate_series(1, 2) v`);
  await q(`insert into estook.appcc_registro (local_id, dia, que, zona_id, hecho_en)
    select z.local_id, d.dia, 'limpieza', z.id, d.dia::timestamptz + interval '23 hours'
      from estook.appcc_zona z join suyos s on s.id = z.local_id, dias d`);
  await base.bd.exec('analyze');
  // El reloj de cada noche deja hecho el género de los días cerrados.
  for (const { id } of await q<{ id: string }>('select id::text as id from suyos')) {
    await api.porDentro(elena, (c) => ponerAlDiaElGenero(c, id, () => true));
  }
  await base.bd.exec('analyze');
}, 900_000);

afterAll(async () => {
  process.stdout.write(
    `\n   veinte restaurantes, ${String(DIAS)} días: ${JSON.stringify(medido)}\n`,
  );
  await base.cerrar();
});

/**
 * Si este mes tiene ya alguna caja cerrada. El día 1 no (lección 447), y tampoco si dan las cinco del día 2 con la
 * prueba en marcha: los datos se pusieron cuando la jornada era la del 1 (lección 458). Se mira en los datos.
 */
const hayAlgoEsteMes = async () =>
  (
    await q<{ hay: boolean }>(
      `select exists (
         select 1 from dias
          where g > 0
            and dia >= date_trunc('month', (now() at time zone 'Europe/Madrid') - interval '5 hours')
       ) as hay`,
    )
  )[0]?.hay === true;

describe('veinte restaurantes a la vez', () => {
  it.each(['hoy', 'semana', 'mes'] as const)('el resumen, %s', async (periodo) => {
    await api.consultar(elena, 'mis_restaurantes', { periodo });
    const r = losDatos<SalidaMisRestaurantes>(
      await cronometrar(`resumen, ${periodo}`, () =>
        api.consultar(elena, 'mis_restaurantes', { periodo }),
      ),
    );
    expect(r.restaurantes).toHaveLength(LOCALES);
    if (periodo === 'mes' && !(await hayAlgoEsteMes())) {
      // «Este mes» aún no tiene ninguna caja cerrada: sin cifras, y la app dice «Todavía sin datos».
      expect(r.grupo).toMatchObject({ genero: null, personal: null, de: 'este_mes' });
    } else {
      expect(r.grupo.genero?.valor).toBeGreaterThan(0);
      expect(r.grupo.personal?.valor).toBeGreaterThan(0);
    }
    expect(medido[`resumen, ${periodo}`]).toBeLessThan(TOPE_MS);
  });

  it.each(['hoy', '30_dias'] as const)('el APPCC de todos, %s', async (cuando) => {
    const r = losDatos<AppccDeLosLocales>(
      await cronometrar(`appcc, ${cuando}`, () =>
        api.consultar(elena, 'appcc_de_los_locales', { cuando }),
      ),
    );
    expect(r.locales).toHaveLength(LOCALES);
    expect(medido[`appcc, ${cuando}`]).toBeLessThan(TOPE_MS);
  });

  it.each(LO_QUE_SE_COMPARA.flatMap((que) => PERIODOS_PARA_COMPARAR.map((p) => [que, p] as const)))(
    'comparar %s, %s',
    async (que, periodo) => {
      const r = losDatos<SalidaComparar>(
        await cronometrar(`${que}, ${periodo}`, () =>
          api.consultar(elena, 'comparar_restaurantes', { que, periodo }),
        ),
      );
      expect(r.restaurantes).toHaveLength(LOCALES);
      expect(medido[`${que}, ${periodo}`]).toBeLessThan(TOPE_MS);
    },
  );
});
