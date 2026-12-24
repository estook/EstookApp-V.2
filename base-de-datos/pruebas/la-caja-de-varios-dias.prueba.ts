import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { elDiaDeLaCaja, fechaEnElLocal, masDias, tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

// Cada paso cobra con su ticket: con toda la batería a la vez, 5 s no llegan.
vi.setConfig({ testTimeout: 30_000 });

/**
 * **La caja de varios días** (decisión 0170, migración 0156). Richi, 7-dic, aprobado tal cual: «que
 * cuente cada día por separado… y que cuando se cierra, aunque sean varios días sin cerrar, los separa
 * en días». Contra Postgres de verdad, con el reloj de la API movido a mano:
 *
 *   · el sábado a las 18:02 se abre la caja; se cobra esa noche y a las 2:30 (aún es sábado: la hora
 *     de corte del local es a las 5:00)
 *   · el domingo, el TPV dice que es la caja del sábado y cuántos días lleva; el reloj de la mañana
 *     avisa al gerente, una vez; y se sigue cobrando con ella
 *   · el lunes se cierra, contando el cajón una vez: cada día va con lo suyo a su cierre, el lunes (sin
 *     nada) no tiene cierre, y Estook enseña cada día con lo suyo
 *   · lo de cada día de una caja no se toca: es parte de su Z
 */

let base: BaseDePrueba;
let api: ApiDePrueba;
/** El reloj de la API: nulo, el de verdad. */
let reloj: Date | null = null;
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();
const correo = correoEnMemoria();
const SECRETO = 'el-secreto-del-reloj-de-la-caja-de-varios-dias';

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
let turno: string;
const plato: Record<string, string> = {};
const mesas: string[] = [];

/** Los tres días, antes de hoy: el sábado de la prueba es el de hace tres días. */
const HOY = fechaEnElLocal(new Date(Date.now()), 'Europe/Madrid');
const SABADO = masDias(HOY, -3);
const DOMINGO = masDias(HOY, -2);
const LUNES = masDias(HOY, -1);

/** Un instante a esa hora de Madrid, con su horario de verano o de invierno. */
function enMadrid(fecha: string, hora: string): Date {
  const comoUtc = new Date(`${fecha}T${hora}:00Z`);
  const allí = new Date(comoUtc.toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
  const aquí = new Date(comoUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(comoUtc.getTime() - (allí.getTime() - aquí.getTime()));
}

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(correoDe: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correoDe, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

/** Una mesa pedida y cobrada entera, a esa hora. */
async function cobrarUnaMesa(
  mesa: number,
  nombre: string,
  importe: number,
  forma: 'efectivo' | 'tarjeta',
): Promise<void> {
  const cuenta = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesas[mesa],
      personas: 2,
    }),
  );
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [
        {
          id: crypto.randomUUID(),
          plato_id: plato[nombre],
          ...(nombre === 'Caña' ? { destino: 'barra' } : { pase: 1 }),
        },
      ],
    }),
  );
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe,
      pagos: [{ forma, importe }],
    }),
  );
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifacti,
    pdf: motor,
    correo,
    ahora: () => reloj ?? new Date(Date.now()),
  });
  barCentro = await base.localPorCodigo('bar-centro');

  // De la casa y sin ser un ejemplo: el reloj no avisa a los ejemplos.
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  await comoDuena(`update estook.organizacion set es_ejemplo = false where codigo = 'bar-centro'`);
  await comoDuena(`update estook.local set es_ejemplo = false where codigo = 'bar-centro'`);
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
  const entrada = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-VD',
      factura: 'F-VD',
      rectificativa: 'R-VD',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosaEnEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  rosaEnEstook = await api.entrar(ROSA);
  for (const [seccion, nombre, precio] of [
    ['Bebidas', 'Caña', 250],
    ['Entrantes', 'Croquetas', 900],
    ['Principales', 'Entrecot', 2200],
  ] as const) {
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: seccion }),
    );
    const hechos = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosaEnEstook, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre, precio_centimos: precio }],
      }),
    );
    plato[nombre] = hechos.creados[0]?.platoId ?? '';
  }
  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(await enLaCaja(ROSA), 'crear_zona_de_sala', { nombre: 'Salón' }),
  );
  for (const nombre of ['1', '2', '3']) {
    mesas.push(
      losDatos<{ mesaId: string }>(
        await api.ejecutar(await enLaCaja(ROSA), 'crear_mesa', {
          zona_id: zonaId,
          nombre,
          plazas: 4,
        }),
      ).mesaId,
    );
  }
}, 180_000);

afterAll(async () => {
  reloj = null;
  await base.cerrar();
});

interface LaCaja {
  abierta: { turnoId: string; fecha: string; deOtroDia: boolean; dias: number } | null;
}

describe('la caja que se queda abierta del sábado al lunes (0170)', () => {
  it('el sábado: se abre a las 18:02, y lo de las 2:30 de la madrugada aún es del sábado', async () => {
    reloj = enMadrid(SABADO, '18:02');
    turno = crypto.randomUUID();
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
        turno_id: turno,
        contado: { '5000': 3 },
      }),
    );
    reloj = enMadrid(SABADO, '21:00');
    await cobrarUnaMesa(0, 'Croquetas', 900, 'efectivo');
    reloj = enMadrid(DOMINGO, '02:30');
    await cobrarUnaMesa(1, 'Caña', 250, 'tarjeta');
    const caja = losDatos<LaCaja>(await api.consultar(await enLaCaja(ROSA), 'la_caja', {}));
    expect(caja.abierta).toMatchObject({
      turnoId: turno,
      fecha: SABADO,
      deOtroDia: false,
      dias: 1,
    });
  });

  it('el domingo por la mañana, el reloj avisa al gerente, una vez: «La caja del sábado sigue abierta»', async () => {
    reloj = enMadrid(DOMINGO, '08:10');
    const latido = () =>
      api.despachador.latir({ tokenDeSesion: null, correlacionId: crypto.randomUUID() }, SECRETO);
    expect(await latido()).toMatchObject({ diario: true });
    const avisos = losDatos<{ avisos: { tipo: string; titulo: string; detalle: string | null }[] }>(
      await api.consultar(await api.entrar(ROSA), 'mis_avisos'),
    ).avisos.filter((a) => a.tipo === 'caja.otro_dia');
    expect(avisos).toHaveLength(1);
    expect(avisos[0]?.titulo).toBe(
      `La caja del ${elDiaDeLaCaja(SABADO)} sigue abierta desde las 18:02`,
    );
    expect(avisos[0]?.detalle).toContain('Caja 1');
    // A la camarera, no: no lleva el TPV ni ve las ventas.
    expect(
      losDatos<{ avisos: { tipo: string }[] }>(
        await api.consultar(await api.entrar(SARA), 'mis_avisos'),
      ).avisos.some((a) => a.tipo === 'caja.otro_dia'),
    ).toBe(false);
  });

  it('el domingo, el TPV sabe que es la del sábado y que lleva dos días; y se sigue cobrando con ella', async () => {
    reloj = enMadrid(DOMINGO, '13:00');
    const caja = losDatos<LaCaja>(await api.consultar(await enLaCaja(ROSA), 'la_caja', {}));
    expect(caja.abierta).toMatchObject({ turnoId: turno, fecha: SABADO, deOtroDia: true, dias: 2 });
    // En la entrada, antes del PIN: «De otro día · Del sábado 5, desde las 18:02».
    const latido = losDatos<{ deUnVistazo: { caja: { deOtroDia?: string | null } | null } | null }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja, version: 'prueba' }),
    );
    expect(latido.deUnVistazo?.caja?.deOtroDia).toBe(SABADO);
    await cobrarUnaMesa(2, 'Entrecot', 2200, 'tarjeta');

    // **Mientras sigue abierta, cada día ya lleva lo suyo** (0193): «Hoy, en vivo» dice lo vendido
    // hasta ahora con las plataformas. Antes, la caja abierta no salía en ningún día.
    const lista = losDatos<{
      hoy: unknown[];
      dias: { fecha: string; total: number; abierto: boolean; cajas: number }[];
    }>(await api.consultar(await api.entrar(ROSA), 'cierres_de_caja', {}));
    expect(lista.hoy).toHaveLength(1);
    expect(
      lista.dias.map(({ fecha, total, abierto, cajas }) => ({ fecha, total, abierto, cajas })),
    ).toEqual([
      { fecha: DOMINGO, total: 2200, abierto: true, cajas: 1 },
      { fecha: SABADO, total: 1150, abierto: true, cajas: 1 },
    ]);
    // Y al abrir cada día dice lo mismo que la lista (0212): metía los 33,50 € de los dos en los dos.
    const elDia = async (fecha: string) =>
      losDatos<{ total: number; tickets: number }>(
        await api.consultar(await api.entrar(ROSA), 'un_dia_de_caja', { fecha }),
      );
    expect((await elDia(SABADO)).total).toBe(1150);
    expect((await elDia(DOMINGO)).total).toBe(2200);
  });

  it('el lunes se cierra contando el cajón una vez, y cada día va con lo suyo a su cierre', async () => {
    reloj = enMadrid(LUNES, '10:00');
    const caja = losDatos<LaCaja>(await api.consultar(await enLaCaja(ROSA), 'la_caja', {}));
    expect(caja.abierta?.dias).toBe(3);
    const cerrar = async () =>
      api.ejecutar(await enLaCaja(ROSA), 'cerrar_caja', {
        turno_id: turno,
        // 150 de fondo y 9 de las croquetas.
        contado: { '5000': 3, '500': 1, '200': 2 },
        datafono: 2450,
        para_manana: 15000,
      });
    const cerrada = losDatos<{
      diferencia: number;
      diaCerrado: boolean;
      dias: { fecha: string; cobrado: number; tickets: number }[];
    }>(await cerrar());
    expect(cerrada.diferencia).toBe(0);
    expect(cerrada.diaCerrado).toBe(true);
    // El lunes no se cobró nada: no tiene día. El sábado, con lo de las 2:30.
    expect(cerrada.dias).toEqual([
      { fecha: SABADO, cobrado: 1150, tickets: 2 },
      { fecha: DOMINGO, cobrado: 2200, tickets: 1 },
    ]);
    // Otra vez (la respuesta se perdió): lo mismo, sin cerrar nada dos veces.
    const otraVez = losDatos<{ yaEstaba: boolean; dias: unknown }>(await cerrar());
    expect(otraVez).toMatchObject({ yaEstaba: true, dias: cerrada.dias });

    const cierres = await comoDuena<{
      fecha: string;
      total: number;
      efectivo: number;
      tarjeta: number;
      tickets: number;
      estado: string;
    }>(
      `select fecha_operativa::text as fecha, total_centimos::int as total,
              efectivo_centimos::int as efectivo, tarjeta_centimos::int as tarjeta, tickets::int as tickets,
              estado
         from estook.cierre_de_caja where local_id = $1 order by fecha_operativa`,
      [barCentro],
    );
    expect(cierres).toEqual([
      { fecha: SABADO, total: 1150, efectivo: 900, tarjeta: 250, tickets: 2, estado: 'cerrada' },
      { fecha: DOMINGO, total: 2200, efectivo: 0, tarjeta: 2200, tickets: 1, estado: 'cerrada' },
    ]);
  });

  it('en Estook, cada día con lo suyo; el recuento y su diferencia, en el día en que se abrió', async () => {
    const rosa = await api.entrar(ROSA);
    const lista = losDatos<{
      hoy: unknown[];
      dias: { fecha: string; total: number; diferencia: number; conCajaDeVariosDias: boolean }[];
    }>(await api.consultar(rosa, 'cierres_de_caja', {}));
    expect(lista.hoy).toEqual([]);
    expect(
      lista.dias.map(({ fecha, total, conCajaDeVariosDias }) => ({
        fecha,
        total,
        conCajaDeVariosDias,
      })),
    ).toEqual([
      { fecha: DOMINGO, total: 2200, conCajaDeVariosDias: true },
      { fecha: SABADO, total: 1150, conCajaDeVariosDias: true },
    ]);

    interface Dia {
      total: number;
      efectivo: number;
      tarjeta: number;
      tickets: number;
      cajas: {
        soloEsteDia: boolean;
        variosDias: { desde: string; hasta: string } | null;
        tarjeta: number;
        contado: number | null;
      }[];
    }
    const domingo = losDatos<Dia>(await api.consultar(rosa, 'un_dia_de_caja', { fecha: DOMINGO }));
    expect(domingo).toMatchObject({ total: 2200, efectivo: 0, tarjeta: 2200, tickets: 1 });
    expect(domingo.cajas).toEqual([
      expect.objectContaining({
        soloEsteDia: true,
        variosDias: { desde: SABADO, hasta: DOMINGO },
        tarjeta: 2200,
        contado: null,
      }),
    ]);
    // El sábado, lo del sábado arriba; y su caja con el Z entero (el cajón se contó una vez).
    const sabado = losDatos<Dia>(await api.consultar(rosa, 'un_dia_de_caja', { fecha: SABADO }));
    expect(sabado).toMatchObject({ total: 1150, efectivo: 900, tarjeta: 250, tickets: 2 });
    expect(sabado.cajas).toEqual([
      expect.objectContaining({ soloEsteDia: false, tarjeta: 2450, contado: 15900 }),
    ]);
  });

  it('lo de cada día de una caja no se toca: es parte de su Z', async () => {
    await expect(
      comoDuena(`update estook.dia_de_la_caja set efectivo = 0 where turno_id = $1`, [turno]),
    ).rejects.toThrow(/no se toca/);
    await expect(
      comoDuena(`delete from estook.dia_de_la_caja where turno_id = $1`, [turno]),
    ).rejects.toThrow(/no se toca/);
  });
});
