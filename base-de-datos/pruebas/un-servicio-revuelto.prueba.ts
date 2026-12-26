import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { lasGuardadasCuadran } from './las-cifras-guardadas.ts';
import { montarUnaCaja } from './un-servicio-de-verdad.ts';

/**
 * **Un servicio revuelto** (la auditoría a fondo, parte 4; 0216): cientos de toques al azar en seis mesas y
 * la barra, como en un viernes lleno —pedir, mandar, marchar, quitar, cambiar, devolver, tachar, juntar,
 * mover, cobrar entero o por platos, liberar, y algún toque repetido—, y **después de cada uno se mira que
 * nada se ha torcido**. No comprueba un botón: comprueba lo que tiene que ser verdad siempre.
 *
 *   · Estook nunca contesta «ha fallado algo nuestro»
 *   · un plato mandado sale en papel una vez, y si se quita sin haber salido, «ANULADO» una vez
 *   · un pase que esperaba no se pone en marcha sin su «¡MARCHA!» en papel
 *   · **un cambio de algo por salir sale en papel una vez**, y de lo demás no sale nada (0218)
 *   · la cocina ve cada plato en marcha una vez, y ninguno que no lo esté
 *   · la mesa, el plano y lo cobrado dicen lo mismo, y no se cobra dos veces un plato
 *   · en una mesa cerrada no se queda nada sin mandar ni por cobrar
 *   · al cerrar, la caja tiene justo lo que se cobró en efectivo
 *
 * El azar sale de una semilla fija: si falla, dice cuál y se repite igual.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
/** Con la hora de verdad (el código de administración la mira), y el servicio va avanzando sobre ella. */
let pasados = 0;

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';
const MARCOS = 'marcos@ejemplo.estook.com';

let rosa = '';
let sara = '';
let marcos = '';
let local = '';
const mesas: string[] = [];
const carta: { id: string; precio: number }[] = [];

const sql = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifactiDeMentira(),
    ahora: () => new Date(Date.now() + pasados),
  });
  const caja = await montarUnaCaja(api, base, { local: 'bar-centro', quien: ROSA, series: 'REV' });
  local = caja.local;
  // La jornada acabó hace una hora, sea la hora que sea (lección 373): el servicio dura casi tres, y pasada
  // la medianoche cruzaba la hora de corte. Ahí la cocina suelta lo de las mesas ya liberadas, y es lo suyo.
  await base.bd.query(
    `update estook.local
        set hora_de_corte = date_trunc('hour', now() at time zone zona_horaria - interval '1 hour')::time
      where id = $1`,
    [local],
  );
  rosa = await caja.enLaCaja(ROSA);
  const enUnComandero = async (correo: string, nombre: string) => {
    const { codigo } = losDatos<{ codigo: string }>(
      await api.ejecutar(rosa, 'sacar_codigo_para_vincular', { funcion: 'comandero', nombre }),
    );
    const { llave } = losDatos<{ llave: string }>(
      await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
    );
    const dentro = losDatos<{ turno: string }>(
      await entrarFichando(api, llave, base.pinDe(correo, 'bar-centro'), caja.llave),
    );
    return tokenDelAparato(dentro.turno, llave);
  };
  sara = await enUnComandero(SARA, 'Comandero de Sara');
  marcos = await api.entrar(MARCOS);

  const gerente = await api.entrar(ROSA);
  const { seccionId } = losDatos<{ seccionId: string }>(
    await api.ejecutar(gerente, 'crear_seccion', { nombre: 'Platos' }),
  );
  const { creados } = losDatos<{ creados: { platoId: string }[] }>(
    await api.ejecutar(gerente, 'crear_platos', {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Croquetas', precio_centimos: 900 },
        { nombre: 'Entrecot', precio_centimos: 2200 },
        { nombre: 'Ensalada', precio_centimos: 1150 },
      ],
    }),
  );
  creados.forEach((c, i) => carta.push({ id: c.platoId, precio: [900, 2200, 1150][i] ?? 0 }));
  losDatos(
    await api.ejecutar(rosa, 'guardar_impresora', {
      nombre: 'Cocina',
      modelo: 'Epson TM-T20III',
      direccion: '192.168.77.31:9100',
      imprime: ['cocina'],
      tiene_cajon: false,
    }),
  );
  losDatos(
    await api.ejecutar(rosa, 'guardar_la_cocina_y_la_barra', {
      aviso_min: 10,
      tarde_min: 20,
      suena: true,
      cocina_sale_en: 'las_dos',
      barra_sale_en: 'pantalla',
    }),
  );
  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(rosa, 'crear_zona_de_sala', { nombre: 'Salón' }),
  );
  for (let i = 0; i < 6; i += 1) {
    mesas.push(
      losDatos<{ mesaId: string }>(
        await api.ejecutar(rosa, 'crear_mesa', { zona_id: zonaId, x: 60 + i * 120, y: 60 }),
      ).mesaId,
    );
  }
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

/** Un azar que se repite: mulberry32. */
function azar(semilla: number): () => number {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Linea {
  id: string;
  cuenta: string;
  nota: string;
  pase: number;
  mandada: boolean;
  salio: boolean;
  quitada: boolean;
  marchado: boolean;
  fuera: boolean;
  cerrada: boolean;
  anulada: boolean;
  la_deja: boolean;
  precio: number;
  cobrada: number;
  cantidad: number;
}

const lasLineas = () =>
  sql<Linea>(`
    select l.id::text as id, l.cuenta_id::text as cuenta, l.nota, l.pase, l.cantidad,
           l.mandada_en is not null as mandada, l.salio_en is not null as salio,
           l.quitada_en is not null as quitada, l.precio_centimos as precio,
           coalesce(p.marchado_en is not null, false) as marchado,
           coalesce(p.fuera_en is not null, false) as fuera,
           (c.liberada_en is not null or c.anulada_en is not null) as cerrada,
           c.anulada_en is not null as anulada, c.cocina_la_deja_en is not null as la_deja,
           coalesce((select sum(x.cantidad)::int from estook.cobro_de_linea x where x.linea_id = l.id), 0)
             as cobrada
      from estook.linea_de_cuenta l
      join estook.cuenta c on c.id = l.cuenta_id
      left join estook.pase p on p.cuenta_id = l.cuenta_id and p.numero = l.pase
     where c.local_id = '${local}' and l.nota like 'n%'
     order by l.id`);

const ES_UN_CAMBIO = /^(\d+\.º )?CAMBIO( DE MESA)?$|^ALERGIA NUEVA$/;

/** Cuántas veces ha salido cada plato en papel, por lo que decía el papel. */
async function losPapeles(): Promise<Map<string, Record<string, number>>> {
  const filas = await sql<{ papel: string }>(
    `select papel::text as papel from estook.trabajo_de_impresion where tipo = 'comanda'`,
  );
  const cuenta = new Map<string, Record<string, number>>();
  for (const { papel } of filas) {
    // Lo que se lee: la pieza de un cambio lleva además lo mismo para dibujarlo tachado.
    const textos = (JSON.parse(papel) as { piezas: { texto?: string }[] }).piezas.flatMap(
      (x) => x.texto ?? [],
    );
    const que = textos.some((t) => t.includes('¡MARCHA'))
      ? 'marcha'
      : textos.some((t) => ES_UN_CAMBIO.test(t))
        ? 'CAMBIO'
        : (['ANULADO', 'VUELVE'].find((t) => textos.includes(t)) ?? 'nueva');
    if (que === 'CAMBIO')
      cuenta.set('cambios', { todos: (cuenta.get('cambios')?.['todos'] ?? 0) + 1 });
    for (const texto of textos) {
      const nota = /» (n\d+)$/.exec(texto)?.[1];
      if (nota === undefined) continue;
      const suyo = cuenta.get(nota) ?? {};
      suyo[que] = (suyo[que] ?? 0) + 1;
      cuenta.set(nota, suyo);
    }
  }
  return cuenta;
}

interface Tarjeta {
  cuentaId: string;
  pases: {
    numero: number;
    platos: { lineaId?: string; id?: string; nota: string | null; estado?: string }[];
  }[];
}

describe('un servicio revuelto', () => {
  it.each([1, 2, 3])(
    'la semilla %i: nada se tuerce',
    async (semilla) => {
      const tira = azar(semilla * 7919);
      const uno = <T>(de: readonly T[]): T | undefined => de[Math.floor(tira() * de.length)];
      let n = semilla * 10_000;
      const abiertas = async () =>
        sql<{ id: string; mesa: string | null }>(
          `select id::text as id, mesa_id::text as mesa from estook.cuenta
          where local_id = $1 and liberada_en is null and anulada_en is null order by id`,
          [local],
        );
      const historia: string[] = [];
      // Cada semilla empieza con la sala vacía.
      for (const c of await abiertas()) {
        losDatos(
          await api.ejecutar(rosa, 'anular_mesa', { cuenta_id: c.id, motivo: 'Otra noche' }),
        );
      }
      /** Con qué platos se cuenta que «esperaban» en papel y luego se marcharon. */
      const esperaban = new Set<string>();
      /** Los que cambiaron de pase: su papel es el del cambio, y pueden marchar más de una vez. */
      const movidos = new Set<string>();

      for (let toque = 0; toque < 160; toque += 1) {
        pasados += 20_000;
        const cuentas = await abiertas();
        const lineas = (await lasLineas()).filter((l) => !l.cerrada && !l.quitada);
        const cuenta = uno(cuentas);
        const quien = tira() < 0.5 ? sara : rosa;
        const platoNuevo = () => ({
          id: crypto.randomUUID(),
          plato_id: uno(carta)?.id,
          pase: 1 + Math.floor(tira() * 3),
          nota: `n${String((n += 1))}`,
        });
        const deLaCuenta = lineas.filter((l) => l.cuenta === cuenta?.id);
        const linea = uno(deLaCuenta);
        const mandadas = deLaCuenta.filter((l) => l.mandada && !l.salio);
        const que = tira();
        let paso: [string, string, Record<string, unknown>] | null = null;

        if (cuenta === undefined || que < 0.08) {
          const libre = mesas.find((m) => !cuentas.some((c) => c.mesa === m));
          paso = [
            quien,
            'abrir_mesa',
            libre === undefined
              ? { cuenta_id: crypto.randomUUID(), tipo: 'barra', nombre: 'Barra' }
              : { cuenta_id: crypto.randomUUID(), mesa_id: libre, personas: 2 },
          ];
        } else if (que < 0.2) {
          paso = [quien, 'pedir', { cuenta_id: cuenta.id, platos: [platoNuevo(), platoNuevo()] }];
        } else if (que < 0.36) {
          paso = [
            quien,
            'mandar_a_cocina',
            { cuenta_id: cuenta.id, ...(tira() < 0.6 ? { platos: [platoNuevo()] } : {}) },
          ];
        } else if (que < 0.45) {
          paso = [quien, 'marchar', { cuenta_id: cuenta.id, pase: 1 + Math.floor(tira() * 3) }];
        } else if (que < 0.6 && mandadas.length > 0) {
          paso = [marcos, 'tachar', { linea_id: uno(mandadas)?.id }];
        } else if (que < 0.64 && linea !== undefined) {
          paso = [rosa, 'quitar_plato', { linea_id: linea.id, motivo: 'no lo pidieron' }];
        } else if (que < 0.69 && linea !== undefined) {
          const { id, plato_id, nota } = platoNuevo();
          paso = [
            quien,
            'cambiar_un_plato',
            { linea_id: linea.id, por: { id, plato_id, nota }, estaba_hecho: false },
          ];
        } else if (que < 0.72 && linea !== undefined) {
          paso = [quien, 'devolver_a_cocina', { linea_id: linea.id, motivo: 'está frío' }];
        } else if (que < 0.76) {
          const otra = uno(cuentas.filter((c) => c.id !== cuenta.id));
          if (otra !== undefined)
            paso = [quien, 'juntar_mesas', { cuenta_id: cuenta.id, con: otra.id }];
        } else if (que < 0.79) {
          paso = [quien, 'cambiar_de_mesa', { cuenta_id: cuenta.id, mesa_id: uno(mesas) }];
        } else if (que < 0.8) {
          paso = [quien, 'cambiar_la_mesa', { cuenta_id: cuenta.id, por_pases: tira() < 0.5 }];
        } else if (que < 0.815) {
          const nota = uno(['sin prisa', 'primero lo del niño', null]);
          paso = [quien, 'cambiar_la_mesa', { cuenta_id: cuenta.id, nota_para_cocina: nota }];
        } else if (que < 0.825) {
          const alergenos = uno([[], ['gluten'], ['gluten', 'huevos']]);
          paso = [quien, 'cambiar_las_alergias', { cuenta_id: cuenta.id, alergenos }];
        } else if (que < 0.835 && linea !== undefined) {
          const pase = 1 + Math.floor(tira() * 3);
          paso = [quien, 'cambiar_plato_de_la_mesa', { linea_id: linea.id, pase }];
          if (pase !== linea.pase) movidos.add(linea.id);
        } else if (que < 0.84) {
          paso = [marcos, 'todo_fuera', { cuenta_id: cuenta.id }];
        } else if (que < 0.94) {
          const cobrables = deLaCuenta.filter((l) => l.mandada && l.cobrada < l.cantidad);
          const elegidas = tira() < 0.5 ? cobrables : cobrables.slice(0, 1);
          const importe = elegidas.reduce((s, l) => s + l.precio * l.cantidad, 0);
          if (importe > 0)
            paso = [
              rosa,
              'cobrar',
              {
                cobro_id: crypto.randomUUID(),
                cuenta_id: cuenta.id,
                ...(elegidas.length === cobrables.length
                  ? { que: 'toda' }
                  : { que: 'platos', lineas: elegidas.map((l) => l.id) }),
                importe,
                pagos: [
                  tira() < 0.5
                    ? { forma: 'efectivo', importe, entregado: importe }
                    : { forma: 'tarjeta', importe },
                ],
                liberar: tira() < 0.5,
              },
            ];
        } else {
          const con = uno([
            {},
            { ya_servido: true },
            { con_lo_pendiente: 'sigue' },
            { con_lo_pendiente: 'anula' },
          ]);
          paso = [quien, 'liberar_mesa', { cuenta_id: cuenta.id, ...con }];
        }
        if (paso === null) continue;

        const [token, nombre, entrada] = paso;
        const clave = crypto.randomUUID();
        const comoEstaba = async () =>
          (
            await sql<{ como: string }>(
              `select concat_ws('|', c.mesa_id, c.nota_para_cocina, (
                  select string_agg(a.alergeno, ',' order by a.alergeno)
                    from estook.alergeno_de_la_cuenta a where a.cuenta_id = c.id)) as como
                 from estook.cuenta c where c.id = $1`,
              [cuenta?.id ?? null],
            )
          )[0]?.como;
        const deAntes = await comoEstaba();
        const papelesDeAntes = (await losPapeles()).get('cambios')?.['todos'] ?? 0;
        const r = await api.ejecutar(token, nombre, entrada, clave);
        historia.push(
          `${nombre} ${JSON.stringify(entrada)} → ${r.estado === 'fallo' ? `${r.codigo} ${JSON.stringify(r.detalle)}` : 'bien'}`,
        );
        const donde = `semilla ${String(semilla)}, toque ${String(toque)}\n${historia.slice(-6).join('\n')}`;
        if (r.estado === 'fallo') {
          expect(
            [
              'ya_hecho',
              'faltan_datos',
              'no_existe',
              'lo_cambio_otra_persona',
              // «Ya está servido · liberar» con algo en cocina: aquí lo tacha la cocina (0170).
              ...('ya_servido' in entrada ? ['sin_permiso'] : []),
            ],
            donde,
          ).toContain(r.codigo);
        } else if (tira() < 0.25) {
          // El mismo toque otra vez, con su clave: es el mismo.
          const otra = await api.ejecutar(token, nombre, entrada, clave);
          expect(otra.estado, donde).not.toBe('fallo');
        }

        // ── Lo que tiene que ser verdad siempre ──
        const ahora = await lasLineas();
        const papeles = await losPapeles();
        // **El papel de un cambio** (0218): uno si cambió algo con platos por salir, y si no, ninguno.
        const cuantos = (papeles.get('cambios')?.['todos'] ?? 0) - papelesDeAntes;
        if (['cambiar_de_mesa', 'cambiar_la_mesa', 'cambiar_las_alergias'].includes(nombre)) {
          const cambio = r.estado !== 'fallo' && deAntes !== (await comoEstaba());
          // Quitar una alergia y poner otra a la vez son dos papeles; aquí se pone o se quita.
          expect(cuantos, `el papel del cambio\n${donde}`).toBe(
            cambio && mandadas.length > 0 ? 1 : 0,
          );
        } else if (nombre === 'cambiar_plato_de_la_mesa') {
          const cambio = r.estado !== 'fallo' && entrada['pase'] !== linea?.pase;
          const porSalir = linea !== undefined && linea.mandada && !linea.salio;
          expect(cuantos, `el papel del cambio\n${donde}`).toBe(cambio && porSalir ? 1 : 0);
        }
        for (const l of ahora) {
          const p = papeles.get(l.nota) ?? {};
          const llego = (p['nueva'] ?? 0) + (p['CAMBIO'] ?? 0);
          expect([l.nota, llego], `en papel una vez\n${donde}`).toEqual([
            l.nota,
            l.mandada ? 1 : 0,
          ]);
          expect((p['ANULADO'] ?? 0) <= 1, `ANULADO una vez\n${donde}`).toBe(true);
          const movido = movidos.has(l.id);
          expect((p['marcha'] ?? 0) <= 1 || movido, `¡MARCHA! una vez\n${donde}`).toBe(true);
          if (!movido && l.mandada && !l.quitada && !l.salio && !l.marchado) esperaban.add(l.id);
          if (!movido && esperaban.has(l.id) && l.marchado && !l.salio && !l.quitada) {
            expect([l.nota, p['marcha'] ?? 0], `marchó sin decirlo en papel\n${donde}`).toEqual([
              l.nota,
              1,
            ]);
          }
          expect(l.cobrada <= l.cantidad, `cobrado dos veces\n${donde}`).toBe(true);
          if (l.cerrada && !l.anulada && !l.quitada) {
            expect([l.nota, l.mandada], `sin mandar en una mesa cerrada\n${donde}`).toEqual([
              l.nota,
              true,
            ]);
            expect([l.nota, l.cobrada], `sin cobrar en una mesa cerrada\n${donde}`).toEqual([
              l.nota,
              l.cantidad,
            ]);
          }
        }
        // Un pase dado por salido no tiene nada pendiente, y al revés: la sala se entera.
        const pases = new Map<string, Linea[]>();
        for (const l of ahora.filter((x) => x.mandada && !x.quitada && !x.cerrada)) {
          const k = `${l.cuenta}/${String(l.pase)}`;
          pases.set(k, [...(pases.get(k) ?? []), l]);
        }
        for (const [k, ls] of pases) {
          expect([k, ls[0]?.fuera], `el pase ha salido o no\n${donde}`).toEqual([
            k,
            ls.every((l) => l.salio),
          ]);
        }
        // La cocina ve lo que está en marcha, una vez.
        if (toque % 4 === 0) {
          const cocina = losDatos<{ enMarcha: Tarjeta[]; esperando: Tarjeta[] }>(
            await api.consultar(marcos, 'la_cocina'),
          );
          const ve = [...cocina.enMarcha, ...cocina.esperando].flatMap((t) =>
            t.pases.flatMap((p) => p.platos.map((x) => x.nota ?? '')),
          );
          for (const l of ahora.filter(
            (x) => x.mandada && !x.quitada && !x.salio && !x.anulada && !x.la_deja,
          )) {
            expect(
              [l.nota, ve.filter((x) => x === l.nota).length],
              `la cocina lo ve\n${donde}`,
            ).toEqual([l.nota, 1]);
          }
          for (const c of (await abiertas()).slice(0, 2)) {
            const mesa = losDatos<{ totalCentimos: number; cobrado: { importe: number } }>(
              await api.consultar(sara, 'la_mesa', { cuenta_id: c.id }),
            );
            const debe = ahora
              .filter((l) => l.cuenta === c.id && !l.quitada)
              .reduce((s, l) => s + l.precio * l.cantidad, 0);
            expect(mesa.totalCentimos, `el total de la mesa\n${donde}`).toBe(debe);
          }
          losDatos(await api.consultar(sara, 'el_plano'));
        }
      }
    },
    170_000,
  );

  it('y lo guardado de cada día dice lo mismo que contar otra vez (0225)', async () => {
    await lasGuardadasCuadran(api, await api.entrar(ROSA), local);
  });

  it('y al final, la caja tiene justo lo cobrado en efectivo', async () => {
    const [efectivo] = await sql<{ suma: string }>(
      `select coalesce(sum(importe), 0)::text as suma from estook.pago where forma = 'efectivo' and local_id = $1`,
      [local],
    );
    const caja = losDatos<Record<string, unknown>>(await api.consultar(rosa, 'como_va_la_caja'));
    expect(JSON.stringify(caja)).toContain(String(15_000 + Number(efectivo?.suma)));
  });
});
