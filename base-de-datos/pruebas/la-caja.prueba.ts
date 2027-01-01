import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fechaEnElLocal, tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { alSegundoDeMentira } from '../../servidor/infraestructura/al-segundo.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { liberarAlCobrar, servirLaMesa } from './la-mesa-servida.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **R3 · 1 · La caja** (decisión 0144, migración 0116), contra la base y con el Verifacti de mentira:
 *
 *   · abrir: quien no puede, lo aprueba un encargado; el primer día se cuenta; repetir no abre dos
 *   · cobrar: la cuenta entera, por platos y a partes iguales; un cobro, un ticket; el mismo cobro dos
 *     veces cobra una vez; la cuenta que cambió no se cobra a ciegas; la mesa queda libre con lo último
 *   · el cajón: siempre con para qué, y lo aprueba un encargado si hace falta
 *   · cerrar: a ciegas, con la diferencia de verdad; el día se cierra solo con la última caja
 *   · lo cobrado, los pagos y una caja cerrada no se tocan, ni siendo la dueña de la base
 *   · «También camareros» deja a la sala abrir y cerrar
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();
const alSegundo = alSegundoDeMentira();
/** Lo que siguió por detrás (0214). Con `comoEnSupabase`, el cobro contesta sin esperarlo. */
let comoEnSupabase = false;
let porDetras: Promise<void> = Promise.resolve();
const motor = pdfDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';
/** El año de los tickets, que es el de hoy: aquí se cobra con el reloj de verdad. */
const ANO = fechaEnElLocal(new Date(Date.now()), 'Europe/Madrid').slice(0, 4);

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
let turno: string;
const plato: Record<string, string> = {};
const mesas: string[] = [];

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

/** En la caja hay una persona dentro: cada una teclea su PIN cuando le toca (un aparato, una persona). */
async function enLaCaja(correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

/** Una mesa con dos croquetas y un entrecot, ya comidos: 40,00 €. */
async function unaMesaPedida(mesa: number): Promise<{ cuenta: string; lineas: string[] }> {
  const cuenta = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesas[mesa],
      personas: 2,
    }),
  );
  const lineas = [crypto.randomUUID(), crypto.randomUUID()];
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [
        { id: lineas[0], plato_id: plato['Croquetas'], pase: 1, cantidad: 2 },
        { id: lineas[1], plato_id: plato['Entrecot'], pase: 2 },
      ],
    }),
  );
  await servirLaMesa(base, cuenta);
  return { cuenta, lineas };
}

const loQueHayEnLaCola = async (tipo: string) =>
  (
    await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.trabajo_de_impresion where local_id = $1 and tipo = $2`,
      [barCentro, tipo],
    )
  )[0]?.n ?? 0;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifacti,
    pdf: motor,
    alSegundo,
    porDetras: (trabajo) => {
      porDetras = trabajo;
      return comoEnSupabase ? Promise.resolve() : trabajo;
    },
  });
  barCentro = await base.localPorCodigo('bar-centro');
  // Estas pruebas cuentan con que la mesa pagada entera se libere al cobrarla (0170: es una opción).
  await liberarAlCobrar(base, barCentro);

  // Bar Centro, de la casa, con la empresa de pruebas de Verifacti y sus series (0125).
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const entrada = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'superar_doble_factor', {
      // El código del segundo factor es el de este minuto, el del reloj de la API de prueba.
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-BC',
      factura: 'F-BC',
      rectificativa: 'R-BC',
      otro_programa: false,
    }),
  );

  // La caja, con su cajón, y su impresora con el cajón enchufado.
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosaEnEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'guardar_impresora', {
      nombre: 'Caja',
      modelo: 'Epson TM-T20III',
      direccion: '192.168.77.31:9100',
      imprime: ['caja'],
      tiene_cajon: true,
    }),
  );

  // Vincular cierra la sesión de Estook en ese navegador: se vuelve a entrar.
  rosaEnEstook = await api.entrar(ROSA);
  for (const [seccion, nombre, precio] of [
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
  for (const nombre of ['1', '2', '3', '4']) {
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
  await base.cerrar();
});

describe('abrir caja', () => {
  it('sin abrir no se cobra, y la caja dice que está cerrada', async () => {
    const caja = losDatos<{
      abierta: unknown;
      loDeLaUltimaVez: number | null;
      cajon: { nombre: string };
    }>(await api.consultar(await enLaCaja(SARA), 'la_caja', {}));
    expect(caja.abierta).toBeNull();
    expect(caja.loDeLaUltimaVez).toBeNull();
    expect(caja.cajon.nombre).toBe('Caja 1');

    const { cuenta } = await unaMesaPedida(0);
    const fallo = await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pagos: [{ forma: 'tarjeta', importe: 4000 }],
    });
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(JSON.stringify(fallo)).toContain('Abre la caja para cobrar');
  });

  it('una camarera no la abre sola: lo aprueba un encargado con su PIN', async () => {
    const id = crypto.randomUUID();
    const contado = { '2000': 5, '1000': 5 };
    expect(
      elFallo(await api.ejecutar(await enLaCaja(SARA), 'abrir_caja', { turno_id: id, contado })),
    ).toBe('lo_aprueba_un_encargado');
    const abierta = losDatos<{ fondo: number }>(
      await api.ejecutar(await enLaCaja(SARA), 'abrir_caja', {
        turno_id: id,
        contado,
        pin_del_encargado: base.pinDe(ROSA, 'bar-centro'),
      }),
    );
    expect(abierta.fondo).toBe(15000);
    turno = id;
    const [fila] = await comoDuena<{ abierta_aprobada_por: string | null }>(
      `select abierta_aprobada_por::text from estook.turno_de_caja where id = $1`,
      [id],
    );
    expect(fila?.abierta_aprobada_por).not.toBeNull();
    // El cajón se abre para meter el fondo.
    expect(await loQueHayEnLaCola('cajon')).toBe(1);
  });

  it('abrir otra vez con el mismo toque no abre dos; y con otro, dice quién la abrió', async () => {
    const otra = losDatos<{ yaEstaba: boolean }>(
      await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
        turno_id: turno,
        contado: { '5000': 3 },
      }),
    );
    expect(otra.yaEstaba).toBe(true);
    const fallo = await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    });
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(JSON.stringify(fallo)).toContain('ya está abierta');
  });

  it('no acepta billetes que no existen', async () => {
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
          turno_id: crypto.randomUUID(),
          contado: { '300': 1 },
        }),
      ),
    ).toBe('faltan_datos');
  });
});

describe('cobrar', () => {
  it('la cuenta entera en efectivo: un ticket, el cambio, el cajón y la mesa libre', async () => {
    const [primera] = await comoDuena<{ id: string }>(
      `select id from estook.cuenta where local_id = $1 and liberada_en is null order by abierta_en limit 1`,
      [barCentro],
    );
    const cuenta = primera?.id ?? '';
    const cobroId = crypto.randomUUID();
    const entrada = {
      cobro_id: cobroId,
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pagos: [{ forma: 'efectivo', importe: 4000, entregado: 5000 }],
    };
    const cajonAntes = await loQueHayEnLaCola('cajon');
    const cobrado = losDatos<{ numero: string; cambio: number; liberada: boolean; queda: number }>(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', entrada),
    );
    expect(cobrado.numero).toBe(`T-BC-${ANO}-000001`);
    expect(cobrado.cambio).toBe(1000);
    expect(cobrado.liberada).toBe(true);
    expect(cobrado.queda).toBe(0);
    expect(await loQueHayEnLaCola('cajon')).toBe(cajonAntes + 1);
    // El ticket sale solo, con su QR, en cuanto contesta Hacienda.
    expect(await loQueHayEnLaCola('ticket')).toBe(1);

    // El mismo cobro otra vez (la respuesta se perdió): no cobra dos veces.
    const otraVez = losDatos<{ numero: string; yaEstaba: boolean }>(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', entrada),
    );
    expect(otraVez.yaEstaba).toBe(true);
    expect(otraVez.numero).toBe(`T-BC-${ANO}-000001`);
    const [n] = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.cobro where cuenta_id = $1`,
      [cuenta],
    );
    expect(n?.n).toBe(1);
  });

  it('por platos: cada cobro con sus platos, y el resto mezclando efectivo y tarjeta', async () => {
    const { cuenta, lineas } = await unaMesaPedida(1);
    const croquetas = losDatos<{ queda: number; liberada: boolean }>(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'platos',
        lineas: [lineas[0]],
        importe: 1800,
        pagos: [{ forma: 'tarjeta', importe: 1800 }],
      }),
    );
    expect(croquetas.queda).toBe(2200);
    expect(croquetas.liberada).toBe(false);
    // Las croquetas ya están cobradas: no se pueden cobrar otra vez.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'platos',
          lineas: [lineas[0]],
          importe: 1800,
          pagos: [{ forma: 'tarjeta', importe: 1800 }],
        }),
      ),
    ).toBe('lo_cambio_otra_persona');
    const resto = losDatos<{ liberada: boolean; cambio: number }>(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 2200,
        pagos: [
          { forma: 'efectivo', importe: 1000, entregado: 1000 },
          { forma: 'tarjeta', importe: 1200 },
        ],
      }),
    );
    expect(resto.liberada).toBe(true);
    const pagos = await comoDuena<{ forma: string; importe: number }>(
      `select p.forma, p.importe from estook.pago p join estook.cobro c on c.id = p.cobro_id
        where c.cuenta_id = $1 order by p.forma, p.importe`,
      [cuenta],
    );
    expect(pagos).toEqual([
      { forma: 'efectivo', importe: 1000 },
      { forma: 'tarjeta', importe: 1200 },
      { forma: 'tarjeta', importe: 1800 },
    ]);
  });

  it('a partes iguales: suman el total, cada parte una vez, y la mesa se libera con la última', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const cobrarParte = async (parte: number, importe: number) =>
      api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'parte',
        parte,
        de: 3,
        importe,
        pagos: [{ forma: 'tarjeta', importe }],
      });
    expect(losDatos<{ queda: number }>(await cobrarParte(1, 1334)).queda).toBe(2666);
    expect(elFallo(await cobrarParte(1, 1334))).toBe('ya_hecho');
    // La cuenta que cambió entre medias no se cobra a ciegas.
    expect(elFallo(await cobrarParte(2, 1300))).toBe('lo_cambio_otra_persona');
    expect(losDatos<{ queda: number }>(await cobrarParte(2, 1333)).queda).toBe(1333);
    const ultima = losDatos<{ queda: number; liberada: boolean }>(await cobrarParte(3, 1333));
    expect(ultima).toMatchObject({ queda: 0, liberada: true });
    const tickets = await comoDuena<{ lineas: { nombre: string }[] }>(
      `select d.lineas from facturacion.documento d join estook.cobro c on c.documento_id = d.id
        where c.cuenta_id = $1 order by c.parte`,
      [cuenta],
    );
    expect(tickets.map((t) => t.lineas[0]?.nombre)).toEqual([
      'Servicio de restauración · Mesa 3 · parte 1 de 3',
      'Servicio de restauración · Mesa 3 · parte 2 de 3',
      'Servicio de restauración · Mesa 3 · parte 3 de 3',
    ]);
  });

  it('una forma de pago apagada no se usa; y los pagos tienen que sumar', async () => {
    const { cuenta } = await unaMesaPedida(3);
    const cobrarCon = async (pagos: unknown[]) =>
      api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos,
      });
    expect(elFallo(await cobrarCon([{ forma: 'bizum', importe: 4000 }]))).toBe('faltan_datos');
    expect(elFallo(await cobrarCon([{ forma: 'tarjeta', importe: 3000 }]))).toBe('faltan_datos');
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'guardar_ajustes_de_la_caja', {
        caja_la_abren: 'encargados',
        recuento_al_abrir: false,
        contar_a_ciegas: true,
        fondo_de_siempre: 15000,
        con_bizum: true,
        con_cheque: true,
      }),
    );
    const conBizum = losDatos<{ liberada: boolean }>(
      await cobrarCon([
        { forma: 'bizum', importe: 1000 },
        { forma: 'cheque', importe: 3000 },
      ]),
    );
    expect(conBizum.liberada).toBe(true);
  });
});

describe('abrir el cajón', () => {
  it('sacar dinero: siempre con para qué, y una camarera con el PIN de un encargado', async () => {
    const id = crypto.randomUUID();
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'mover_dinero', {
          movimiento_id: id,
          que: 'sacar',
          importe: 3500,
          motivo: 'Porque sí',
        }),
      ),
    ).toBe('faltan_datos');
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(SARA), 'mover_dinero', {
          movimiento_id: id,
          que: 'sacar',
          importe: 3500,
          motivo: 'Un proveedor',
          nota: 'El pan',
        }),
      ),
    ).toBe('lo_aprueba_un_encargado');
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'mover_dinero', {
        movimiento_id: id,
        que: 'sacar',
        importe: 3500,
        motivo: 'Un proveedor',
        nota: 'El pan',
        pin_del_encargado: base.pinDe(ROSA, 'bar-centro'),
      }),
    );
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'mover_dinero', {
        movimiento_id: crypto.randomUUID(),
        que: 'cambio',
      }),
    );
  });

  it('«Cómo va» suma lo cobrado y lo movido: lo que debería haber', async () => {
    expect(elFallo(await api.consultar(await enLaCaja(SARA), 'como_va_la_caja', {}))).toBe(
      'sin_permiso',
    );
    const x = losDatos<{
      fondo: number;
      efectivo: number;
      tarjeta: number;
      bizum: number;
      cheque: number;
      tickets: number;
      deberiaHaber: number;
      cajonSinVenta: number;
    }>(await api.consultar(await enLaCaja(ROSA), 'como_va_la_caja', {}));
    // 150 de fondo + 40 + 10 en efectivo − 35 sacados.
    expect(x).toMatchObject({
      fondo: 15000,
      efectivo: 5000,
      tarjeta: 1800 + 1200 + 4000,
      bizum: 1000,
      cheque: 3000,
      tickets: 7,
      deberiaHaber: 15000 + 5000 - 3500,
      cajonSinVenta: 1,
    });
  });

  it('con el PIN de quien lo abre (0179): queda a su nombre, aunque dentro esté otra', async () => {
    const rosa = await enLaCaja(ROSA);
    // Sara teclea su PIN en la caja de Rosa: no puede sola, y lo aprueba Rosa, que está dentro.
    const id = crypto.randomUUID();
    const conElDeSara = { movimiento_id: id, que: 'cambio', pin: base.pinDe(SARA, 'bar-centro') };
    expect(elFallo(await api.ejecutar(rosa, 'mover_dinero', conElDeSara))).toBe(
      'lo_aprueba_un_encargado',
    );
    const hecho = losDatos<{ quien: string | null }>(
      await api.ejecutar(rosa, 'mover_dinero', {
        ...conElDeSara,
        pin_del_encargado: base.pinDe(ROSA, 'bar-centro'),
      }),
    );
    expect(hecho.quien).not.toBeNull();
    // Rosa con su PIN, sola. Un PIN que no es de nadie, no.
    const deRosa = crypto.randomUUID();
    losDatos(
      await api.ejecutar(rosa, 'mover_dinero', {
        movimiento_id: deRosa,
        que: 'cambio',
        pin: base.pinDe(ROSA, 'bar-centro'),
      }),
    );
    expect(
      elFallo(
        await api.ejecutar(rosa, 'mover_dinero', {
          movimiento_id: crypto.randomUUID(),
          que: 'cambio',
          pin: '0000',
        }),
      ),
    ).toBe('pin_desconocido');
    const { rows } = await base.bd.query<{ id: string; correo: string; aprobado: boolean }>(
      `select m.id::text as id, p.correo, m.aprobado_por is not null as aprobado
         from estook.movimiento_de_caja m join estook.persona p on p.id = m.hecho_por
        where m.id = any($1::uuid[]) order by m.en`,
      [[id, deRosa]],
    );
    expect(rows.map((r) => [r.id, r.correo, r.aprobado])).toEqual([
      [id, SARA, true],
      [deRosa, ROSA, false],
    ]);
  });
});

describe('cerrar caja', () => {
  it('a ciegas: la diferencia es la de verdad, y el día se cierra solo con la última caja', async () => {
    // Faltan 5 €: 160 € contados de los 165 que debería haber.
    const cerrada = losDatos<{
      deberiaHaber: number;
      contado: number;
      diferencia: number;
      diaCerrado: boolean;
      retiras: number;
      diferenciaDeTarjeta: number | null;
    }>(
      await api.ejecutar(await enLaCaja(ROSA), 'cerrar_caja', {
        turno_id: turno,
        contado: { '5000': 2, '2000': 3 },
        datafono: 7000,
        para_manana: 15000,
      }),
    );
    expect(cerrada).toMatchObject({
      deberiaHaber: 16500,
      contado: 16000,
      diferencia: -500,
      diaCerrado: true,
      retiras: 1000,
      diferenciaDeTarjeta: 0,
    });
    const [dia] = await comoDuena<{ origen: string; total_centimos: number; estado: string }>(
      `select origen, total_centimos, estado from estook.cierre_de_caja where local_id = $1`,
      [barCentro],
    );
    expect(dia).toEqual({ origen: 'tpv', total_centimos: 5000 + 7000 + 4000, estado: 'cerrada' });
  });

  it('el motivo se pone después, una vez; y una caja cerrada no se toca', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'explicar_la_diferencia', {
        turno_id: turno,
        motivo: 'no_se_sabe',
      }),
    );
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'explicar_la_diferencia', {
          turno_id: turno,
          motivo: 'error_al_dar_el_cambio',
        }),
      ),
    ).toBe('ya_hecho');
    await expect(
      comoDuena(`update estook.turno_de_caja set contado_total = 16500 where id = $1`, [turno]),
    ).rejects.toThrow(/no se toca/);
    await expect(
      comoDuena(`update estook.pago set importe = 1 where local_id = $1`, [barCentro]),
    ).rejects.toThrow(/solo se añade/);
    await expect(
      comoDuena(`delete from estook.cobro where local_id = $1`, [barCentro]),
    ).rejects.toThrow(/solo se añade/);
  });

  it('se propone lo que se dejó; abrir otra vez el mismo día reabre el día', async () => {
    const caja = losDatos<{ loDeLaUltimaVez: number }>(
      await api.consultar(await enLaCaja(ROSA), 'la_caja', {}),
    );
    expect(caja.loDeLaUltimaVez).toBe(15000);
    const otra = crypto.randomUUID();
    losDatos(await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', { turno_id: otra }));
    const [dia] = await comoDuena<{ estado: string }>(
      `select estado from estook.cierre_de_caja where local_id = $1`,
      [barCentro],
    );
    expect(dia?.estado).toBe('reabierta');
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'cerrar_caja', {
        turno_id: otra,
        contado: { '5000': 3 },
        datafono: null,
        para_manana: 15000,
      }),
    );
    const [otraVez] = await comoDuena<{ estado: string }>(
      `select estado from estook.cierre_de_caja where local_id = $1`,
      [barCentro],
    );
    expect(otraVez?.estado).toBe('cerrada');
  });

  it('con «También camareros», Sara abre y cierra sin que nadie lo apruebe', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'guardar_ajustes_de_la_caja', {
        caja_la_abren: 'todos',
        recuento_al_abrir: true,
        contar_a_ciegas: true,
        fondo_de_siempre: 15000,
        con_bizum: true,
        con_cheque: true,
      }),
    );
    const id = crypto.randomUUID();
    // Con el recuento obligatorio, «Está correcto» no vale.
    expect(elFallo(await api.ejecutar(await enLaCaja(SARA), 'abrir_caja', { turno_id: id }))).toBe(
      'faltan_datos',
    );
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'abrir_caja', {
        turno_id: id,
        contado: { '5000': 3 },
      }),
    );
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'cerrar_caja', {
        turno_id: id,
        contado: { '5000': 3 },
        datafono: null,
        para_manana: 15000,
      }),
    );
  });
});

describe('en Estook, los cierres de caja', () => {
  it('un día por fila con su total, y dentro cada caja con su Z', async () => {
    const lista = losDatos<{ dias: { fecha: string; total: number; cajas: number }[] }>(
      await api.consultar((rosaEnEstook = await api.entrar(ROSA)), 'cierres_de_caja', {}),
    );
    expect(lista.dias).toHaveLength(1);
    expect(lista.dias[0]).toMatchObject({ total: 16000, cajas: 3 });
    const dia = losDatos<{ cajas: { diferencia: number | null; motivo: string | null }[] }>(
      await api.consultar(rosaEnEstook, 'un_dia_de_caja', { fecha: lista.dias[0]?.fecha ?? '' }),
    );
    expect(dia.cajas[0]).toMatchObject({ diferencia: -500, motivo: 'no_se_sabe' });

    // **La hora de abrir y de 30 en 30 días** (0193): cada día dice cuándo se abrió la primera caja y
    // quién; «Ver más días» pide los de antes, y sabe si quedan.
    const fecha = lista.dias[0]?.fecha ?? '';
    const masDias = (dias: number) => {
      const d = new Date(`${fecha}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + dias);
      return d.toISOString().slice(0, 10);
    };
    const conHoras = losDatos<{
      dias: { abrioEn: string | null; abrioPor: string }[];
      hayMas: boolean;
    }>(await api.consultar(rosaEnEstook, 'cierres_de_caja', {}));
    expect(conHoras.dias[0]?.abrioEn).not.toBeNull();
    expect(conHoras.dias[0]?.abrioPor).not.toBe('');
    expect(conHoras.hayMas).toBe(false);
    // Los 30 días antes del 31 de después: ninguno, pero hay días antes (este).
    const masAdelante = losDatos<{ dias: unknown[]; hayMas: boolean; hoy: unknown[] }>(
      await api.consultar(rosaEnEstook, 'cierres_de_caja', { antes: masDias(31) }),
    );
    expect([masAdelante.dias.length, masAdelante.hayMas, masAdelante.hoy.length]).toEqual([
      0,
      true,
      0,
    ]);
    // Y los 30 antes de mañana: este día, y nada antes.
    const hastaHoy = losDatos<{ dias: { fecha: string }[]; hayMas: boolean }>(
      await api.consultar(rosaEnEstook, 'cierres_de_caja', { antes: masDias(1) }),
    );
    expect([hastaHoy.dias.map((d) => d.fecha), hastaHoy.hayMas]).toEqual([[fecha], false]);
    // El calendario de un mes (0240): los días de ese mes, y si hay algo antes.
    const elMes = losDatos<{ dias: { fecha: string }[]; hayMas: boolean; elDeHoy: string }>(
      await api.consultar(rosaEnEstook, 'cierres_de_caja', { mes: fecha.slice(0, 7) }),
    );
    expect([elMes.dias.map((d) => d.fecha), elMes.hayMas, elMes.elDeHoy]).toEqual([
      [fecha],
      false,
      fecha,
    ]);
    const elDeDespues = losDatos<{ dias: unknown[]; hayMas: boolean }>(
      await api.consultar(rosaEnEstook, 'cierres_de_caja', { mes: masDias(40).slice(0, 7) }),
    );
    expect([elDeDespues.dias, elDeDespues.hayMas]).toEqual([[], true]);
    // Una camarera no ve las ventas: no ve los cierres.
    expect(elFallo(await api.consultar(await api.entrar(SARA), 'cierres_de_caja', {}))).toBe(
      'sin_permiso',
    );
  });
});

describe('devolver en la caja lo que se pagó en efectivo', () => {
  let ticket: string;

  it('sale del cajón solo lo pagado en efectivo, con su motivo, y baja lo que debería haber', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
        turno_id: crypto.randomUUID(),
        contado: { '5000': 3 },
      }),
    );
    // 40,00 €: 10 en efectivo y 30 con tarjeta.
    const { cuenta } = await unaMesaPedida(0);
    ticket = losDatos<{ documentoId: string }>(
      await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [
          { forma: 'efectivo', importe: 1000, entregado: 1000 },
          { forma: 'tarjeta', importe: 3000 },
        ],
      }),
    ).documentoId;

    // Una croqueta, 9,00 €: cabe en lo pagado en efectivo, y sale entera del cajón.
    const [elTicket] = await comoDuena<{ lineas: { nombre: string }[] }>(
      `select lineas from facturacion.documento where id = $1`,
      [ticket],
    );
    const lasCroquetas = elTicket?.lineas.findIndex((l) => l.nombre === 'Croquetas') ?? -1;
    const cajonAntes = await loQueHayEnLaCola('cajon');
    const una = losDatos<{ documentoId: string; delCajon: number; cajonAbierto: boolean }>(
      await api.ejecutar(await enLaCaja(ROSA), 'devolver_el_documento', {
        documento_id: ticket,
        que: 'partes',
        partes: [{ linea: lasCroquetas, cantidad: 1 }],
        motivo: 'mal_hecho',
      }),
    );
    expect(una).toMatchObject({ delCajon: 900, cajonAbierto: true });
    expect(await loQueHayEnLaCola('cajon')).toBe(cajonAntes + 1);
    const [apunte] = await comoDuena<{ tipo: string; importe: number; motivo: string }>(
      `select tipo, importe, motivo from estook.movimiento_de_caja where documento_id = $1`,
      [una.documentoId],
    );
    expect(apunte).toEqual({ tipo: 'devolucion', importe: 900, motivo: 'Devolución: Mal hecho' });

    // Lo que queda, 31,00 €: del cajón solo sale el euro que quedaba de lo pagado en efectivo.
    const resto = losDatos<{ delCajon: number }>(
      await api.ejecutar(await enLaCaja(ROSA), 'devolver_el_documento', {
        documento_id: ticket,
        que: 'todo',
        motivo: 'no_lo_quiso',
      }),
    );
    expect(resto.delCajon).toBe(100);

    const x = losDatos<{ efectivo: number; deberiaHaber: number; fondo: number }>(
      await api.consultar(await enLaCaja(ROSA), 'como_va_la_caja', {}),
    );
    // 150 de fondo + 10 cobrados en efectivo − 10 devueltos.
    expect(x).toMatchObject({ fondo: 15000, efectivo: 1000, deberiaHaber: 15000 });
  });

  it('desde Estook, o de lo pagado con tarjeta, no se saca nada del cajón', async () => {
    // Otra mesa, pagada entera en efectivo y devuelta desde Estook: allí no hay cajón.
    const { cuenta } = await unaMesaPedida(1);
    const enEfectivo = losDatos<{ documentoId: string }>(
      await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'efectivo', importe: 4000, entregado: 4000 }],
      }),
    ).documentoId;
    const desdeEstook = losDatos<{ delCajon: number; cajonAbierto: boolean }>(
      await api.ejecutar((rosaEnEstook = await api.entrar(ROSA)), 'devolver_el_documento', {
        documento_id: enEfectivo,
        que: 'todo',
        motivo: 'mal_hecho',
      }),
    );
    expect(desdeEstook).toMatchObject({ delCajon: 0, cajonAbierto: false });

    // Y una pagada con tarjeta, devuelta en la caja: se devuelve en el datáfono.
    const { cuenta: otra } = await unaMesaPedida(2);
    const conTarjeta = losDatos<{ documentoId: string }>(
      await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: otra,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'tarjeta', importe: 4000 }],
      }),
    ).documentoId;
    const enLaCajaConTarjeta = losDatos<{ delCajon: number }>(
      await api.ejecutar(await enLaCaja(ROSA), 'devolver_el_documento', {
        documento_id: conTarjeta,
        que: 'todo',
        motivo: 'mal_hecho',
      }),
    );
    expect(enLaCajaConTarjeta.delCajon).toBe(0);
    const [n] = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.movimiento_de_caja
        where local_id = $1 and tipo = 'devolucion'`,
      [barCentro],
    );
    expect(n?.n).toBe(2);
    // Dos mesas cobradas y devueltas: con todas las pruebas a la vez pasaba de 5 s (9-dic).
  }, 20_000);
});

describe('cobrar en la mesa, y el efectivo pendiente en la caja (0145)', () => {
  let llaveDelComandero: string;
  let pendiente: string;
  let cuentaPendiente: string;

  /** En el comandero, como en la caja, cada uno con su PIN. */
  async function enElComandero(correo: string): Promise<string> {
    const dentro = losDatos<{ turno: string }>(
      await entrarFichando(api, llaveDelComandero, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
    );
    return tokenDelAparato(dentro.turno, llaveDelComandero);
  }

  const losTrabajos = async (impresora: string) =>
    (
      await comoDuena<{ n: number }>(
        `select count(*)::int as n from estook.trabajo_de_impresion where impresora_id = $1 and tipo = 'ticket'`,
        [impresora],
      )
    )[0]?.n ?? 0;

  beforeAll(async () => {
    llaveDelComandero = losDatos<{ llave: string }>(
      await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
        local_id: barCentro,
        funcion: 'comandero',
        nombre: 'Móvil de Sara',
      }),
    ).llave;
  });

  it('con tarjeta se cobra en la mesa: va a la caja abierta, sin abrir el cajón', async () => {
    const { cuenta } = await unaMesaPedida(0);
    const cajon = await loQueHayEnLaCola('cajon');
    const cobrado = losDatos<{ liberada: boolean; cajonAbierto: boolean; cobradoPor: string }>(
      await api.ejecutar(await enElComandero(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'tarjeta', importe: 4000 }],
      }),
    );
    expect(cobrado).toMatchObject({ liberada: true, cajonAbierto: false });
    expect(await loQueHayEnLaCola('cajon')).toBe(cajon);
    const [delCobro] = await comoDuena<{ abierta: boolean }>(
      `select t.cerrada_en is null as abierta from estook.cobro c
         join estook.turno_de_caja t on t.id = c.turno_id where c.cuenta_id = $1`,
      [cuenta],
    );
    expect(delCobro?.abierta).toBe(true);
  });

  it('el efectivo no se cobra en el comandero: se deja pendiente, con lo ya pagado con tarjeta', async () => {
    const { cuenta } = await unaMesaPedida(1);
    cuentaPendiente = cuenta;
    const comandero = await enElComandero(SARA);
    const enEfectivo = await api.ejecutar(comandero, 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pagos: [{ forma: 'efectivo', importe: 4000, entregado: 5000 }],
    });
    expect(elFallo(enEfectivo)).toBe('faltan_datos');
    expect(JSON.stringify(enEfectivo)).toContain('El efectivo se cobra en la caja');

    pendiente = crypto.randomUUID();
    const dejado = losDatos<{ enEfectivo: number }>(
      await api.ejecutar(comandero, 'dejar_el_cobro_en_la_caja', {
        pendiente_id: pendiente,
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        ya_pagado: [{ forma: 'tarjeta', importe: 1000 }],
      }),
    );
    expect(dejado.enEfectivo).toBe(3000);

    // La mesa lo dice en el plano, y la caja, bloqueada, en la pantalla del PIN.
    const plano = losDatos<{
      zonas: {
        mesas: {
          cuenta: { pendientes: { id: string; enEfectivo: number; por: string }[] } | null;
        }[];
      }[];
    }>(await api.consultar(await enLaCaja(ROSA), 'el_plano', {}));
    const enElPlano = plano.zonas
      .flatMap((z) => z.mesas)
      .flatMap((m) => m.cuenta?.pendientes ?? []);
    expect(enElPlano).toEqual([
      expect.objectContaining({ id: pendiente, enEfectivo: 3000, por: 'Sara' }),
    ]);
    const latido = losDatos<{
      cobrosPendientes: { id: string; titulo: string; enEfectivo: number }[];
      deUnVistazo: {
        sala: { mesas: number; comensales: number; porHacer: number };
        caja: { desde: string; por: string } | null;
        conectados: { estan: number; de: number; aviso: string | null };
      } | null;
    }>(await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja, version: 'prueba' }));
    expect(latido.cobrosPendientes).toEqual([
      expect.objectContaining({ id: pendiente, titulo: 'Mesa 2', enEfectivo: 3000 }),
    ]);
    // **De un vistazo** (0162, entrega 4): la caja, abierta y por quién; la mesa, que pide su
    // cobro; y la caja, que acaba de latir, conectada. Antes del PIN, sin nadie dentro.
    const vistazo = latido.deUnVistazo;
    expect(vistazo).not.toBeNull();
    expect(vistazo?.caja?.por).toMatch(/\S/);
    expect(vistazo?.sala.mesas).toBeGreaterThanOrEqual(1);
    // El efectivo que dejó Sara: **una cosa por hacer**, no dos, aunque la mesa también pida su cobro (0260).
    expect(vistazo?.sala.porHacer).toBe(1);
    expect(vistazo?.conectados.estan).toBeGreaterThanOrEqual(1);
    expect(vistazo?.conectados.de).toBeGreaterThanOrEqual(vistazo?.conectados.estan ?? 0);

    // Con el efectivo pendiente, la cuenta no se cobra por otro lado.
    expect(
      elFallo(
        await api.ejecutar(comandero, 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pagos: [{ forma: 'tarjeta', importe: 4000 }],
        }),
      ),
    ).toBe('faltan_datos');
  });

  it('en la caja se cobra con el PIN de quien cobra: el cambio, el cajón y un solo ticket', async () => {
    const caja = await enLaCaja(ROSA);
    expect(elFallo(await api.ejecutar(caja, 'quien_cobra_con_este_pin', { pin: '000000' }))).toBe(
      'pin_desconocido',
    );
    expect(
      losDatos<{ nombre: string }>(
        await api.ejecutar(caja, 'quien_cobra_con_este_pin', {
          pin: base.pinDe(SARA, 'bar-centro'),
        }),
      ).nombre,
    ).toBe('Sara');

    const cajon = await loQueHayEnLaCola('cajon');
    const cobroId = crypto.randomUUID();
    const entrada = {
      cobro_id: cobroId,
      cuenta_id: cuentaPendiente,
      que: 'toda',
      importe: 4000,
      pendiente_id: pendiente,
      entregado: 5000,
      pin: base.pinDe(SARA, 'bar-centro'),
    };
    const cobrado = losDatos<{ cambio: number; liberada: boolean; cajonAbierto: boolean }>(
      await api.ejecutar(caja, 'cobrar', entrada),
    );
    expect(cobrado).toMatchObject({ cambio: 2000, liberada: true, cajonAbierto: true });
    expect(await loQueHayEnLaCola('cajon')).toBe(cajon + 1);

    // Un cobro, dos pagos, a nombre de Sara aunque la caja la tenga Rosa.
    const pagos = await comoDuena<{ forma: string; importe: number; entregado: number | null }>(
      `select p.forma, p.importe, p.entregado from estook.pago p where p.cobro_id = $1 order by p.forma`,
      [cobroId],
    );
    expect(pagos).toEqual([
      { forma: 'efectivo', importe: 3000, entregado: 5000 },
      { forma: 'tarjeta', importe: 1000, entregado: null },
    ]);
    const [quien] = await comoDuena<{ correo: string; resuelto: string | null }>(
      `select p.correo, (select cobro_id::text from estook.cobro_pendiente where id = $2) as resuelto
         from estook.cobro c join estook.persona p on p.id = c.cobrado_por where c.id = $1`,
      [cobroId, pendiente],
    );
    expect(quien).toEqual({ correo: SARA, resuelto: cobroId });

    // Repetir el mismo toque no cobra dos veces; y otro cobro del mismo pendiente, tampoco.
    expect(
      losDatos<{ yaEstaba: boolean }>(await api.ejecutar(caja, 'cobrar', entrada)).yaEstaba,
    ).toBe(true);
    expect(
      elFallo(await api.ejecutar(caja, 'cobrar', { ...entrada, cobro_id: crypto.randomUUID() })),
    ).toBe('ya_hecho');
    await expect(
      comoDuena(`update estook.cobro_pendiente set importe = 1 where id = $1`, [pendiente]),
    ).rejects.toThrow(/no se toca/);
  });

  it('lo pendiente se quita si al final paga de otra forma, y ya no se cobra', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const comandero = await enElComandero(SARA);
    const otro = crypto.randomUUID();
    losDatos(
      await api.ejecutar(comandero, 'dejar_el_cobro_en_la_caja', {
        pendiente_id: otro,
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
      }),
    );
    expect(
      losDatos<{ quitado: boolean }>(
        await api.ejecutar(comandero, 'quitar_el_cobro_pendiente', { pendiente_id: otro }),
      ).quitado,
    ).toBe(true);
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pendiente_id: otro,
        }),
      ),
    ).toBe('ya_hecho');
    // Quitado, se cobra con tarjeta en la mesa sin más.
    expect(
      losDatos<{ liberada: boolean }>(
        await api.ejecutar(comandero, 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pagos: [{ forma: 'bizum', importe: 4000 }],
        }),
      ).liberada,
    ).toBe(true);
  });

  /** Lo que espera en la caja de una mesa, como lo lee el plano. */
  async function loQueEspera(cuenta: string) {
    const plano = losDatos<{
      zonas: {
        mesas: {
          cuenta: {
            cuentaId: string;
            pendientes: { id: string; enEfectivo: number; entregado?: number; propina?: number }[];
          } | null;
        }[];
      }[];
    }>(await api.consultar(await enLaCaja(ROSA), 'el_plano', {}));
    return plano.zonas
      .flatMap((z) => z.mesas)
      .flatMap((m) => (m.cuenta?.cuentaId === cuenta ? m.cuenta.pendientes : []));
  }

  async function dejar(cuenta: string, mas: Record<string, unknown> = {}) {
    const pendiente_id = crypto.randomUUID();
    const respuesta = await api.ejecutar(await enElComandero(SARA), 'dejar_el_cobro_en_la_caja', {
      pendiente_id,
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      ...mas,
    });
    return { pendiente_id, respuesta };
  }

  it('el camarero dice con cuánto paga y la propina, y en la caja el cambio ya sale (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    // Ni menos de lo que hay que cobrar, ni más propina que cambio.
    expect(elFallo((await dejar(cuenta, { entregado: 3000 })).respuesta)).toBe('faltan_datos');
    expect(elFallo((await dejar(cuenta, { entregado: 5000, propina: 1001 })).respuesta)).toBe(
      'faltan_datos',
    );
    const { pendiente_id, respuesta } = await dejar(cuenta, { entregado: 5000, propina: 200 });
    losDatos(respuesta);
    expect(await loQueEspera(cuenta)).toEqual([
      expect.objectContaining({
        id: pendiente_id,
        enEfectivo: 4000,
        entregado: 5000,
        propina: 200,
      }),
    ]);
    // Sin decir nada en la caja (una de antes), se cobra con lo que apuntó el camarero.
    const cobrado = losDatos<{ cambio: number; cajonAbierto: boolean; propina: number }>(
      await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pendiente_id,
        propina: 200,
      }),
    );
    expect(cobrado).toMatchObject({ cambio: 800, propina: 200, cajonAbierto: true });
  });

  it('en la caja, cobrar la cuenta entera resuelve lo que esperaba: ya no se rechaza (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const { pendiente_id } = await dejar(cuenta);
    const cobro_id = crypto.randomUUID();
    const pagos = [{ forma: 'tarjeta', importe: 4000 }];
    // Una parte, no: el dinero de la cuenta entera puede estar ya de camino.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'importe',
          importe: 1000,
          pagos: [{ forma: 'tarjeta', importe: 1000 }],
        }),
      ),
    ).toBe('faltan_datos');
    // Y en un comandero, cobrarla por otro lado tampoco: allí se cambia el pendiente.
    expect(
      elFallo(
        await api.ejecutar(await enElComandero(SARA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pagos,
        }),
      ),
    ).toBe('faltan_datos');
    expect(
      losDatos<{ queda: number }>(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          cobro_id,
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pagos,
        }),
      ).queda,
    ).toBe(0);
    expect(
      await comoDuena(
        `select cobro_id::text as cobro, quitado_en from estook.cobro_pendiente where id = $1`,
        [pendiente_id],
      ),
    ).toEqual([{ cobro: cobro_id, quitado_en: null }]);
  });

  it('uno paga en efectivo y va a la caja; al de al lado se le cobra con tarjeta sin esperar (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const unaParte = (parte: number) => ({ que: 'parte', parte, de: 2, importe: 2000 });
    const { pendiente_id, respuesta } = await dejar(cuenta, unaParte(1));
    losDatos(respuesta);
    const cobrar = async (lo: Record<string, unknown>, donde: 'caja' | 'comandero') =>
      api.ejecutar(await (donde === 'caja' ? enLaCaja(ROSA) : enElComandero(SARA)), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        pagos: [{ forma: 'tarjeta', importe: lo['importe'] }],
        ...lo,
      });
    // La misma parte, ni la cuenta entera: se cobraría dos veces a quien ya ha dado su dinero.
    expect(elFallo(await cobrar(unaParte(1), 'comandero'))).toBe('faltan_datos');
    expect(elFallo(await cobrar({ que: 'toda', importe: 4000 }, 'caja'))).toBe('faltan_datos');
    // La del otro, sí; y al final, el efectivo que esperaba.
    expect(losDatos<{ queda: number }>(await cobrar(unaParte(2), 'comandero')).queda).toBe(2000);
    expect(await loQueEspera(cuenta)).toHaveLength(1);
    expect(
      losDatos<{ queda: number }>(
        await cobrar({ ...unaParte(1), pendiente_id, pagos: undefined, entregado: 2000 }, 'caja'),
      ).queda,
    ).toBe(0);
  });

  it('dos importes a cuenta esperan a la vez si caben en lo que queda (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    losDatos((await dejar(cuenta, { que: 'importe', importe: 3000 })).respuesta);
    expect(elFallo((await dejar(cuenta, { que: 'importe', importe: 1001 })).respuesta)).toBe(
      'ya_hecho',
    );
    losDatos((await dejar(cuenta, { que: 'importe', importe: 1000 })).respuesta);
    const esperan = await loQueEspera(cuenta);
    expect(esperan).toHaveLength(2);
    // Y cada uno se cobra en la caja, con su ticket.
    for (const p of esperan) {
      losDatos(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'importe',
          importe: p.enEfectivo,
          pendiente_id: p.id,
        }),
      );
    }
    expect(await loQueEspera(cuenta)).toEqual([]);
  });

  it('con parte ya cobrada en el datáfono no se resuelve solo: esa tarjeta va en su ticket (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const { pendiente_id } = await dejar(cuenta, {
      ya_pagado: [{ forma: 'tarjeta', importe: 1000 }],
    });
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pagos: [{ forma: 'efectivo', importe: 4000, entregado: 4000 }],
        }),
      ),
    ).toBe('faltan_datos');
    // Al final paga todo con tarjeta: se cambia desde el comandero, y es un solo pago de 40 €.
    const cobro_id = crypto.randomUUID();
    const conTarjeta = {
      cobro_id,
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pendiente_id,
      en_vez_de_efectivo: 'tarjeta',
    };
    expect(
      elFallo(
        await api.ejecutar(await enElComandero(SARA), 'cobrar', { ...conTarjeta, entregado: 5000 }),
      ),
    ).toBe('faltan_datos');
    const cobrado = losDatos<{ queda: number; cajonAbierto: boolean; cambio: number }>(
      await api.ejecutar(await enElComandero(SARA), 'cobrar', conTarjeta),
    );
    expect(cobrado).toMatchObject({ queda: 0, cajonAbierto: false, cambio: 0 });
    expect(
      await comoDuena(`select forma, importe from estook.pago where cobro_id = $1`, [cobro_id]),
    ).toEqual([{ forma: 'tarjeta', importe: 4000 }]);
    // Dos aparatos a la vez: el segundo lo ve ya cobrado.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pendiente_id,
        }),
      ),
    ).toBe('ya_hecho');
  });

  it('si la cuenta cambia después, lo de ahora sustituye a lo de antes (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const { pendiente_id: antes } = await dejar(cuenta);
    // Otra vez lo mismo, desde otro móvil: ya está dejado.
    expect(elFallo((await dejar(cuenta)).respuesta)).toBe('ya_hecho');
    const comandero = await enElComandero(SARA);
    losDatos(
      await api.ejecutar(comandero, 'mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato['Entrecot'], pase: 2 }],
      }),
    );
    await servirLaMesa(base, cuenta);
    const { pendiente_id, respuesta } = await dejar(cuenta, { importe: 6200, entregado: 10000 });
    losDatos(respuesta);
    expect((await loQueEspera(cuenta)).map((p) => p.id)).toEqual([pendiente_id]);
    expect(
      await comoDuena(
        `select quitado_en is not null as quitado from estook.cobro_pendiente where id = $1`,
        [antes],
      ),
    ).toEqual([{ quitado: true }]);
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 6200,
        pendiente_id,
      }),
    );
  });

  it('un cobro en efectivo queda a nombre de quien teclea su PIN, aunque la caja la tenga otra (0260)', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const entrada = {
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pagos: [{ forma: 'efectivo', importe: 4000, entregado: 5000 }],
    };
    const caja = await enLaCaja(ROSA);
    expect(
      elFallo(
        await api.ejecutar(caja, 'cobrar', {
          ...entrada,
          cobro_id: crypto.randomUUID(),
          pin: '000000',
        }),
      ),
    ).toBe('pin_desconocido');
    const cobro_id = crypto.randomUUID();
    losDatos(
      await api.ejecutar(caja, 'cobrar', {
        ...entrada,
        cobro_id,
        pin: base.pinDe(SARA, 'bar-centro'),
      }),
    );
    expect(
      await comoDuena(
        `select p.correo from estook.cobro c join estook.persona p on p.id = c.cobrado_por
          where c.id = $1`,
        [cobro_id],
      ),
    ).toEqual([{ correo: SARA }]);
  });

  it('cada aparato saca sus tickets en su impresora; sin elegir, en la de la caja', async () => {
    const rosa = await enLaCaja(ROSA);
    losDatos(
      await api.ejecutar(rosa, 'guardar_impresora', {
        nombre: 'Sala',
        modelo: 'Epson TM-m30III',
        direccion: '192.168.77.32:9100',
        imprime: ['caja'],
        tiene_cajon: false,
      }),
    );
    const [sala] = await comoDuena<{ id: string }>(
      `select id::text from estook.impresora where local_id = $1 and nombre = 'Sala'`,
      [barCentro],
    );
    const [caja] = await comoDuena<{ id: string }>(
      `select id::text from estook.impresora where local_id = $1 and nombre = 'Caja'`,
      [barCentro],
    );
    const [comandero] = await comoDuena<{ id: string }>(
      `select id::text from estook.terminal where local_id = $1 and nombre = 'Móvil de Sara'`,
      [barCentro],
    );
    losDatos(
      await api.ejecutar(rosa, 'elegir_donde_imprime', {
        terminal_id: comandero?.id,
        impresora_id: sala?.id,
      }),
    );
    const enSala = await losTrabajos(sala?.id ?? '');
    const enCaja = await losTrabajos(caja?.id ?? '');
    const { cuenta } = await unaMesaPedida(3);
    losDatos(
      await api.ejecutar(await enElComandero(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'tarjeta', importe: 4000 }],
      }),
    );
    expect(await losTrabajos(sala?.id ?? '')).toBe(enSala + 1);
    expect(await losTrabajos(caja?.id ?? '')).toBe(enCaja);
  });
});

describe('en Estook, los cobros y el Z (0145)', () => {
  it('cada cobro con su mesa, cómo se pagó, lo entregado y el cambio; y los totales', async () => {
    const rosa = await api.entrar(ROSA);
    const hoy = losDatos<{
      totales: {
        total: number;
        efectivo: number;
        tarjeta: number;
        bizum: number;
        cheque: number;
        cobros: number;
      };
      cobros: {
        importe: number;
        devuelto: number;
        titulo: string;
        cobradoPor: string;
        pagos: {
          forma: string;
          importe: number;
          entregado: number | null;
          cambio: number | null;
        }[];
        ticket: { numero: string };
        turnoId: string;
      }[];
    }>(await api.consultar(rosa, 'los_cobros', { dias: '1' }));
    expect(hoy.totales.cobros).toBe(hoy.cobros.length);
    expect(hoy.totales.total).toBe(
      hoy.totales.efectivo + hoy.totales.tarjeta + hoy.totales.bizum + hoy.totales.cheque,
    );
    // Lo cobrado menos lo devuelto (0213).
    expect(hoy.totales.total).toBe(
      hoy.cobros.reduce((suma, c) => suma + c.importe - c.devuelto, 0),
    );
    // El de Sara en la caja: 10 € de tarjeta en la mesa, y 30 € en efectivo con 50 entregados.
    const deSara = hoy.cobros.find(
      (c) =>
        c.cobradoPor === 'Sara' &&
        c.pagos.length === 2 &&
        c.pagos.some((p) => p.forma === 'efectivo'),
    );
    expect(deSara?.titulo).toBe('Mesa 2');
    expect(deSara?.pagos).toEqual([
      { forma: 'efectivo', importe: 3000, entregado: 5000, cambio: 2000 },
      { forma: 'tarjeta', importe: 1000, entregado: null, cambio: null },
    ]);
    expect(deSara?.ticket.numero).toMatch(new RegExp(`^T-BC-${ANO}-`));

    // Los de una caja, que son los de su Z.
    const deLaCaja = losDatos<{ cobros: { turnoId: string }[] }>(
      await api.consultar(rosa, 'los_cobros', { turno_id: deSara?.turnoId ?? '' }),
    );
    expect(deLaCaja.cobros.every((c) => c.turnoId === deSara?.turnoId)).toBe(true);

    // Una camarera no ve las ventas: tampoco los cobros.
    expect(elFallo(await api.consultar(await api.entrar(SARA), 'los_cobros', {}))).toBe(
      'sin_permiso',
    );
  });

  it('«Descargar su Z»: el cierre de una caja en PDF, sin ser un documento fiscal', async () => {
    const rosa = await api.entrar(ROSA);
    const [cerrada] = await comoDuena<{ id: string }>(
      `select id::text from estook.turno_de_caja where local_id = $1 and cerrada_en is not null
        order by cerrada_en limit 1`,
      [barCentro],
    );
    const pdf = losDatos<{ nombre: string; tipo: string }>(
      await api.consultar(rosa, 'el_z_en_pdf', { turno_id: cerrada?.id ?? '' }),
    );
    expect(pdf.tipo).toBe('application/pdf');
    expect(pdf.nombre).toMatch(/^z-caja-1-\d{4}-\d{2}-\d{2}\.pdf$/);
    const html = motor.hechos.at(-1)?.html ?? '';
    expect(html).toContain('Cierre de caja (Z)');
    expect(html).toContain('Debería haber');
    expect(html).toContain('No es un documento fiscal');
    expect(
      elFallo(
        await api.consultar(await api.entrar(SARA), 'el_z_en_pdf', {
          turno_id: cerrada?.id ?? '',
        }),
      ),
    ).toBe('sin_permiso');
  });
});

describe('los descuentos al cobrar (0173)', () => {
  let llaveDelMovil: string;

  /** Un comandero más, para dejar el efectivo con descuento. */
  async function enElMovil(correo: string): Promise<string> {
    const dentro = losDatos<{ turno: string }>(
      await entrarFichando(api, llaveDelMovil, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
    );
    return tokenDelAparato(dentro.turno, llaveDelMovil);
  }

  const losAjustes = (conDescuentos: boolean) => ({
    caja_la_abren: 'encargados',
    recuento_al_abrir: false,
    contar_a_ciegas: true,
    fondo_de_siempre: 15000,
    con_bizum: true,
    con_cheque: true,
    con_descuentos: conDescuentos,
  });

  beforeAll(async () => {
    llaveDelMovil = losDatos<{ llave: string }>(
      await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
        local_id: barCentro,
        funcion: 'comandero',
        nombre: 'Móvil de Rosa',
      }),
    ).llave;
  });

  it('apagados de fábrica: un cobro con descuento no entra; encendidos, la caja lo dice', async () => {
    const { cuenta } = await unaMesaPedida(0);
    const conDescuento = await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pagos: [{ forma: 'efectivo', importe: 3600, entregado: 5000 }],
      descuento: { tipo: 'porcentaje', valor: 10 },
    });
    expect(elFallo(conDescuento)).toBe('faltan_datos');
    expect(JSON.stringify(conDescuento)).toContain('Los descuentos están apagados');

    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'guardar_ajustes_de_la_caja', losAjustes(true)),
    );
    const caja = losDatos<{ ajustes: { conDescuentos: boolean } }>(
      await api.consultar(await enLaCaja(SARA), 'la_caja', {}),
    );
    expect(caja.ajustes.conDescuentos).toBe(true);
  });

  it('un 10 %: el cliente paga 36 €, el cobro salda los 40 de la carta y el ticket lleva el descuento repartido', async () => {
    const [abierta] = await comoDuena<{ id: string }>(
      `select id::text from estook.cuenta where local_id = $1 and mesa_id = $2 and liberada_en is null`,
      [barCentro, mesas[0]],
    );
    const cuenta = abierta?.id ?? '';
    const cobrarCon = async (extra: Record<string, unknown>) =>
      api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'efectivo', importe: 3600, entregado: 5000 }],
        descuento: { tipo: 'porcentaje', valor: 10 },
        ...extra,
      });
    // Pagar lo de la carta con el descuento puesto no cuadra; ni un 100 %, que es invitar.
    expect(
      elFallo(await cobrarCon({ pagos: [{ forma: 'efectivo', importe: 4000, entregado: 5000 }] })),
    ).toBe('faltan_datos');
    expect(elFallo(await cobrarCon({ descuento: { tipo: 'porcentaje', valor: 100 } }))).not.toMatch(
      /^no ha fallado/,
    );
    // Ni tantos euros como lo que se cobra.
    expect(elFallo(await cobrarCon({ descuento: { tipo: 'importe', centimos: 4000 } }))).toBe(
      'faltan_datos',
    );

    const cobroId = crypto.randomUUID();
    const cobrado = losDatos<{ cambio: number; liberada: boolean; descuento: number }>(
      await cobrarCon({ cobro_id: cobroId }),
    );
    expect(cobrado).toMatchObject({ cambio: 1400, liberada: true, descuento: 400 });

    const [enLaBase] = await comoDuena<{
      importe: number;
      descuento: number;
      descuento_como: string;
      total: number;
      lineas: { nombre: string; importe: number; sinDescuento?: number }[];
    }>(
      `select c.importe, c.descuento, c.descuento_como, d.total, d.lineas
         from estook.cobro c join facturacion.documento d on d.id = c.documento_id
        where c.id = $1`,
      [cobroId],
    );
    expect(enLaBase).toMatchObject({
      importe: 4000,
      descuento: 400,
      descuento_como: '10 %',
      total: 3600,
    });
    // Cada línea, lo que paga el cliente (va a Hacienda) y su precio de carta (para el papel).
    // Ordenadas por nombre: los dos platos se pidieron en el mismo instante y la base no les da orden.
    expect(
      enLaBase?.lineas
        .map((l) => [l.nombre, l.importe, l.sinDescuento])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ).toEqual([
      ['Croquetas', 1620, 1800],
      ['Entrecot', 1980, 2200],
    ]);
    // Lo cobrado no se toca, tampoco su descuento.
    await expect(
      comoDuena(`update estook.cobro set descuento = 0, descuento_como = null where id = $1`, [
        cobroId,
      ]),
    ).rejects.toThrow();

    // «Cómo va»: lo cobrado en efectivo es lo que entró, y los descuentos, con quién.
    const x = losDatos<{
      descuentos: { cuantos: number; centimos: number; quien: { nombre: string }[] };
    }>(await api.consultar(await enLaCaja(ROSA), 'como_va_la_caja', {}));
    expect(x.descuentos.cuantos).toBe(1);
    expect(x.descuentos.centimos).toBe(400);
    expect(x.descuentos.quien.map((q) => q.nombre)).toEqual(['Sara']);

    // En Estook, el cobro con lo que pagó el cliente y su descuento.
    const hoy = losDatos<{
      cobros: {
        cobroId: string;
        importe: number;
        descuento?: { centimos: number; como: string };
      }[];
    }>(await api.consultar(await api.entrar(ROSA), 'los_cobros', { dias: '1' }));
    expect(hoy.cobros.find((c) => c.cobroId === cobroId)).toMatchObject({
      importe: 3600,
      descuento: { centimos: 400, como: '10 %' },
    });
  });

  it('al dividir no hay descuento', async () => {
    const { cuenta, lineas } = await unaMesaPedida(1);
    const porPlatos = await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'platos',
      lineas: [lineas[0]],
      importe: 1800,
      pagos: [{ forma: 'tarjeta', importe: 1620 }],
      descuento: { tipo: 'porcentaje', valor: 10 },
    });
    expect(elFallo(porPlatos)).toBe('faltan_datos');
    expect(JSON.stringify(porPlatos)).toContain('no al dividir');
    // Se cobra sin él, y la mesa queda libre para lo siguiente.
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'tarjeta', importe: 4000 }],
      }),
    );
  });

  it('el efectivo dejado en el comandero con 5 € de descuento: la caja cobra lo justo, con ese descuento', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const pendiente = crypto.randomUUID();
    const dejado = losDatos<{ enEfectivo: number }>(
      await api.ejecutar(await enElMovil(ROSA), 'dejar_el_cobro_en_la_caja', {
        pendiente_id: pendiente,
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        ya_pagado: [{ forma: 'tarjeta', importe: 1000 }],
        descuento: { tipo: 'importe', centimos: 500 },
      }),
    );
    // 40 € de la carta − 5 de descuento − 10 ya pagados con tarjeta.
    expect(dejado.enEfectivo).toBe(2500);
    const plano = losDatos<{
      zonas: {
        mesas: {
          cuenta: {
            pendientes: { id: string; enEfectivo: number; descuento?: { como: string } }[];
          } | null;
        }[];
      }[];
    }>(await api.consultar(await enLaCaja(ROSA), 'el_plano', {}));
    const enElPlano = plano.zonas
      .flatMap((z) => z.mesas)
      .flatMap((m) => m.cuenta?.pendientes ?? [])
      .find((p) => p.id === pendiente);
    expect(enElPlano).toMatchObject({ enEfectivo: 2500, descuento: { como: '5,00 €' } });
    const latido = losDatos<{ cobrosPendientes: { id: string; enEfectivo: number }[] }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja, version: 'prueba' }),
    );
    expect(latido.cobrosPendientes.find((p) => p.id === pendiente)?.enEfectivo).toBe(2500);

    const entrada = {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pendiente_id: pendiente,
      entregado: 3000,
      pin: base.pinDe(ROSA, 'bar-centro'),
    };
    // El descuento ya se puso al dejarlo: en la caja no se pone otro.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
          ...entrada,
          descuento: { tipo: 'porcentaje', valor: 20 },
        }),
      ),
    ).toBe('faltan_datos');
    const cobrado = losDatos<{ cambio: number; liberada: boolean; descuento: number }>(
      await api.ejecutar(await enLaCaja(ROSA), 'cobrar', entrada),
    );
    expect(cobrado).toMatchObject({ cambio: 500, liberada: true, descuento: 500 });
    const pagos = await comoDuena<{ forma: string; importe: number }>(
      `select forma, importe from estook.pago where cobro_id = $1 order by forma`,
      [entrada.cobro_id],
    );
    expect(pagos).toEqual([
      { forma: 'efectivo', importe: 2500 },
      { forma: 'tarjeta', importe: 1000 },
    ]);
    const [doc] = await comoDuena<{ total: number; descuento: number }>(
      `select d.total, c.descuento from estook.cobro c
         join facturacion.documento d on d.id = c.documento_id where c.id = $1`,
      [entrada.cobro_id],
    );
    expect(doc).toEqual({ total: 3500, descuento: 500 });
  });
});

describe('con dos cajas abiertas, el comandero no pregunta en cuál va (0199)', () => {
  it('va a la que se abrió antes; si la otra es la de centro, a ella; y si se cierra, a la que queda', async () => {
    const { llave: otraCaja } = losDatos<{ llave: string }>(
      await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
        local_id: barCentro,
        funcion: 'caja',
        nombre: 'Caja 2',
        cajon_nuevo: 'A de la segunda',
      }),
    );
    const { llave: comandero } = losDatos<{ llave: string }>(
      await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
        local_id: barCentro,
        funcion: 'comandero',
        nombre: 'El de las dos cajas',
      }),
    );
    const con = async (llave: string) =>
      tokenDelAparato(
        losDatos<{ turno: string }>(
          await entrarFichando(api, llave, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
        ).turno,
        llave,
      );
    const abiertas = () =>
      comoDuena<{ id: string; cajon: string }>(
        `select t.id::text as id, c.nombre as cajon from estook.turno_de_caja t
           join estook.cajon c on c.id = t.cajon_id
          where t.local_id = $1 and t.cerrada_en is null order by t.abierta_en`,
        [barCentro],
      );
    if ((await abiertas()).length === 0) {
      losDatos(
        await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
          turno_id: crypto.randomUUID(),
          contado: { '5000': 3 },
        }),
      );
    }
    const primera = (await abiertas())[0]?.id;
    const segunda = crypto.randomUUID();
    losDatos(
      await api.ejecutar(await con(otraCaja), 'abrir_caja', {
        turno_id: segunda,
        contado: { '5000': 1 },
      }),
    );
    // La segunda se abrió después, aunque por su nombre saldría la primera.
    expect((await abiertas()).map((a) => a.id)).toEqual([primera, segunda]);

    const enQueCaja = async (mesa: number) => {
      const { cuenta } = await unaMesaPedida(mesa);
      losDatos(
        await api.ejecutar(await con(comandero), 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 4000,
          pagos: [{ forma: 'tarjeta', importe: 4000 }],
        }),
      );
      const [cobro] = await comoDuena<{ turno_id: string }>(
        `select turno_id::text as turno_id from estook.cobro where cuenta_id = $1`,
        [cuenta],
      );
      return cobro?.turno_id;
    };
    expect(await enQueCaja(0)).toBe(primera);

    // La caja de centro es la principal: si está abierta, va a ella.
    await comoDuena(
      `update estook.terminal t set centro_en = array['192.168.1.20:47100'], centro_visto_en = now(),
              centro_permitido_en = now()
         from estook.turno_de_caja x where x.id = $1 and t.cajon_id = x.cajon_id`,
      [segunda],
    );
    expect(await enQueCaja(0)).toBe(segunda);

    losDatos(
      await api.ejecutar(await con(otraCaja), 'cerrar_caja', {
        turno_id: segunda,
        contado: { '5000': 1 },
        datafono: null,
        para_manana: 5000,
      }),
    );
    expect(await enQueCaja(0)).toBe(primera);
  }, 30_000);
});

/**
 * **El ticket, nada más cobrar** (0214; Richi, 24-dic: «el cliente se queda ahí de pie»). Tres esperas
 * que había: la caja no se enteraba del ticket hasta que miraba ella sola, una vez por minuto; la
 * pantalla de cobrar esperaba a Verifacti hasta ocho segundos; y el papel también.
 */
describe('el ticket sale nada más cobrar (0214)', () => {
  const cobrarla = async (cuenta: string) =>
    api.ejecutar(await enLaCaja(SARA), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      liberar: false,
      pagos: [{ forma: 'tarjeta', importe: 4000 }],
    });
  const elUltimoPapel = async () =>
    (
      await comoDuena<{ tipo: string; papel: unknown }>(
        `select tipo, papel from estook.trabajo_de_impresion
          where local_id = $1 and tipo in ('ticket', 'justificante') order by creado_en desc, id limit 1`,
        [barCentro],
      )
    )[0];

  afterEach(async () => {
    await porDetras;
    verifacti.tardar(0);
    comoEnSupabase = false;
  });

  it('la caja se entera con el ticket ya en su cola, y no al minuto', async () => {
    const { cuenta } = await unaMesaPedida(1);
    const token = await enLaCaja(SARA);
    alSegundo.toques.length = 0;
    // Lo que hay en la cola de la impresora cada vez que se avisa a la caja.
    const antes = await loQueHayEnLaCola('ticket');
    losDatos(
      await api.ejecutar(token, 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma: 'tarjeta', importe: 4000 }],
      }),
    );
    expect(await loQueHayEnLaCola('ticket')).toBe(antes + 1);
    // Con tarjeta no se abre el cajón: el único papel es el ticket, y es quien tiene que avisar.
    expect(alSegundo.toques.map((t) => t.canalId)).toContain(`impresion:${barCentro}`);
  });

  it('cobrar contesta sin esperar a Verifacti, y el ticket sale solo por detrás', async () => {
    const { cuenta } = await unaMesaPedida(1);
    const antes = await loQueHayEnLaCola('ticket');
    comoEnSupabase = true;
    verifacti.tardar(1_000);
    let acabado = false;
    const respuesta = losDatos<{ numero: string }>(await cobrarla(cuenta));
    void porDetras.then(() => {
      acabado = true;
    });
    await Promise.resolve();
    expect(respuesta.numero).toMatch(/^T-BC-/);
    expect(acabado).toBe(false);
    await porDetras;
    expect(await loQueHayEnLaCola('ticket')).toBe(antes + 1);
    expect(JSON.stringify((await elUltimoPapel())?.papel)).toContain('ValidarQR');
  });

  it('si Verifacti tarda, a los tres segundos sale el justificante, y el ticket no sale dos veces', async () => {
    const { cuenta } = await unaMesaPedida(2);
    const tickets = await loQueHayEnLaCola('ticket');
    const justificantes = await loQueHayEnLaCola('justificante');
    comoEnSupabase = true;
    verifacti.tardar(4_500);
    const { documentoId } = losDatos<{ documentoId: string }>(await cobrarla(cuenta));
    await new Promise((seguir) => setTimeout(seguir, 3_600));
    expect(await loQueHayEnLaCola('justificante')).toBe(justificantes + 1);
    await porDetras;
    // Contestó después: queda registrado, y no sale otro papel.
    const registros = await comoDuena(
      `select 1 from facturacion.registro where documento_id = $1`,
      [documentoId],
    );
    expect(registros).toHaveLength(1);
    expect(await loQueHayEnLaCola('ticket')).toBe(tickets);
    expect(await loQueHayEnLaCola('justificante')).toBe(justificantes + 1);
  }, 20_000);

  it('una mesa ya pagada saca su ticket otra vez, como copia y sin tocar nada', async () => {
    const { cuenta } = await unaMesaPedida(3);
    const token = await enLaCaja(SARA);
    // Sin pagar no hay ticket que sacar: se dice.
    expect(
      elFallo(await api.ejecutar(token, 'imprimir_el_ticket_de_la_mesa', { cuenta_id: cuenta })),
    ).toBe('faltan_datos');
    const { numero } = losDatos<{ numero: string }>(await cobrarla(cuenta));
    const antes = await loQueHayEnLaCola('ticket');
    const documentos = async () =>
      (await comoDuena(`select 1 from facturacion.documento where local_id = $1`, [barCentro]))
        .length;
    const cuantos = await documentos();
    const hecho = losDatos<{ tickets: number }>(
      await api.ejecutar(await enLaCaja(SARA), 'imprimir_el_ticket_de_la_mesa', {
        cuenta_id: cuenta,
      }),
    );
    expect(hecho.tickets).toBe(1);
    expect(await loQueHayEnLaCola('ticket')).toBe(antes + 1);
    const papeles = await comoDuena<{ papel: unknown }>(
      `select papel from estook.trabajo_de_impresion
        where local_id = $1 and tipo = 'ticket' and papel::text like '%COPIA%' and papel::text like $2`,
      [barCentro, `%${numero}%`],
    );
    expect(papeles).toHaveLength(1);
    expect(await documentos()).toBe(cuantos);
  });
});

/**
 * **Anular un ticket quita su dinero de la caja** (0214; Richi, 24-dic: «claro, tienes que restar el
 * efectivo»). La cuenta, a mano: 40,00 € cobrados en efectivo y anulados son 40,00 € menos en lo que
 * debería haber. Sin preguntar nada: si pagó, su dinero sale; si fue un error, nunca entró.
 */
describe('un ticket anulado no cuenta en la caja (0214)', () => {
  interface ElDia {
    total: number;
    efectivo: number;
    tarjeta: number;
    tickets: number;
  }
  interface Cobros {
    totales: { cobros: number; total: number; efectivo: number };
    cobros: { cobroId: string; anulado?: boolean }[];
  }
  /** Hacienda ya lo tiene: solo entonces se puede anular. */
  const correcto = async (documentoId: string) =>
    comoDuena(
      `insert into facturacion.registro (documento_id, uuid, estado, por)
       values ($1, gen_random_uuid()::text, 'Correcto', 'consulta')`,
      [documentoId],
    );
  const pagarUna = async (mesa: number, forma: 'efectivo' | 'tarjeta') => {
    const { cuenta } = await unaMesaPedida(mesa);
    const cobroId = crypto.randomUUID();
    const { documentoId } = losDatos<{ documentoId: string }>(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: cobroId,
        cuenta_id: cuenta,
        que: 'toda',
        importe: 4000,
        pagos: [{ forma, importe: 4000 }],
      }),
    );
    await correcto(documentoId);
    return { cobroId, documentoId };
  };
  const anular = async (documentoId: string) =>
    losDatos<{ cajonAbierto?: boolean }>(
      await api.ejecutar(await enLaCaja(ROSA), 'anular_el_documento', {
        documento_id: documentoId,
        motivo: 'Se cobró la mesa que no era',
      }),
    );
  const loQueLleva = async () => {
    const { hoy } = losDatos<{ hoy: { enElCajon: number; tickets: number; tarjeta: number }[] }>(
      await api.consultar(rosaEnEstook, 'cierres_de_caja'),
    );
    return {
      enElCajon: hoy.reduce((s, c) => s + c.enElCajon, 0),
      tarjeta: hoy.reduce((s, c) => s + c.tarjeta, 0),
      tickets: hoy.reduce((s, c) => s + c.tickets, 0),
    };
  };
  const hoyEs = async () =>
    losDatos<{ dias: { fecha: string; total: number }[] }>(
      await api.consultar(rosaEnEstook, 'cierres_de_caja'),
    ).dias[0]?.fecha ?? '';
  const elDia = async () =>
    losDatos<ElDia>(await api.consultar(rosaEnEstook, 'un_dia_de_caja', { fecha: await hoyEs() }));
  const losCobros = async () => losDatos<Cobros>(await api.consultar(rosaEnEstook, 'los_cobros'));

  it('en efectivo: 40,00 € menos en el cajón, en el día y en Cobros, y se abre el cajón', async () => {
    const [lleva, dia, cobros] = [await loQueLleva(), await elDia(), await losCobros()];
    const { cobroId, documentoId } = await pagarUna(0, 'efectivo');
    expect((await loQueLleva()).enElCajon).toBe(lleva.enElCajon + 4000);
    expect((await elDia()).efectivo).toBe(dia.efectivo + 4000);

    const { cajonAbierto } = await anular(documentoId);
    expect(cajonAbierto).toBe(true);
    expect(await loQueLleva()).toEqual(lleva);
    const despues = await elDia();
    expect([despues.total, despues.efectivo, despues.tickets]).toEqual([
      dia.total,
      dia.efectivo,
      dia.tickets,
    ]);
    const lista = await losCobros();
    expect(lista.totales).toEqual(cobros.totales);
    // Sale en la lista, dicho: no desaparece.
    expect(lista.cobros.find((c) => c.cobroId === cobroId)?.anulado).toBe(true);
  }, 30_000);

  it('con tarjeta: resta de tarjeta y el cajón no se abre', async () => {
    const lleva = await loQueLleva();
    const { documentoId } = await pagarUna(0, 'tarjeta');
    expect((await loQueLleva()).tarjeta).toBe(lleva.tarjeta + 4000);
    const { cajonAbierto } = await anular(documentoId);
    expect(cajonAbierto).toBe(false);
    expect(await loQueLleva()).toEqual(lleva);
  }, 30_000);

  it('si Hacienda no admite la anulación, el ticket sigue valiendo y su dinero vuelve a contar', async () => {
    const lleva = await loQueLleva();
    const { documentoId } = await pagarUna(0, 'efectivo');
    verifacti.emitirAsi('rechazar');
    await anular(documentoId);
    verifacti.emitirAsi('normal');
    expect((await loQueLleva()).enElCajon).toBe(lleva.enElCajon + 4000);
  }, 30_000);

  it('con su caja ya cerrada: su Z no cambia, y el total del día y el cierre sí lo restan', async () => {
    const { documentoId } = await pagarUna(0, 'tarjeta');
    const [suya] = await comoDuena<{ id: string }>(
      `select turno_id::text as id from estook.cobro where documento_id = $1`,
      [documentoId],
    );
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'cerrar_caja', {
        turno_id: suya?.id,
        contado: { '5000': 3 },
        datafono: null,
        para_manana: 15000,
      }),
    );
    const suZ = async () =>
      (
        await comoDuena<{ tarjeta: number; tickets: number }>(
          `select tarjeta_cobrada as tarjeta, tickets from estook.turno_de_caja where id = $1`,
          [suya?.id],
        )
      )[0];
    const elCierre = async () =>
      (
        await comoDuena<{ total: number; tarjeta: number; tickets: number }>(
          `select total_centimos::int as total, tarjeta_centimos::int as tarjeta, tickets
             from estook.cierre_de_caja where local_id = $1 order by fecha_operativa desc limit 1`,
          [barCentro],
        )
      )[0];
    const [dia, z, cierre] = [await elDia(), await suZ(), await elCierre()];
    const { cajonAbierto } = await anular(documentoId);
    expect(cajonAbierto ?? false).toBe(false);
    // El papel del Z es el que se contó: no se toca.
    expect(await suZ()).toEqual(z);
    const despues = await elDia();
    expect(despues.total).toBe(dia.total - 4000);
    expect(despues.tarjeta).toBe(dia.tarjeta - 4000);
    expect(despues.tickets).toBe(dia.tickets - 1);
    expect(await elCierre()).toEqual({
      total: (cierre?.total ?? 0) - 4000,
      tarjeta: (cierre?.tarjeta ?? 0) - 4000,
      tickets: (cierre?.tickets ?? 0) - 1,
    });
  }, 30_000);
});
