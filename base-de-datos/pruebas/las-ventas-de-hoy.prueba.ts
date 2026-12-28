import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sinElIva, tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **M20C · 1 · Las ventas de hoy y lo cobrado** (decisión 0156, migración 0144), con un servicio de
 * verdad contra la base y el Verifacti de mentira:
 *
 *   · Tickets: el total de hoy (lo cobrado menos lo devuelto), lo de cada forma de pago, de quién era
 *     la mesa, y los filtros por camarero y por forma de pago; la camarera ve solo lo suyo
 *   · cambiar la forma de pago: mueve la caja y no el ticket; lo aprueba un encargado; repetir no
 *     cambia dos veces; con «Otro», qué pasó; con la caja cerrada, no; lo apuntado no se toca
 *   · Información y Empleados cuentan lo cobrado: la mesa abierta no cuenta hasta que se cobra, y lo
 *     devuelto resta; **la misma cifra** que Tickets y la caja
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
let turno: string;
const plato: Record<string, string> = {};
const mesas: string[] = [];
/** Los tickets del servicio: efectivo (Sara), tarjeta (Sara) y la mesa sin cobrar. */
let enEfectivo: string;
let conTarjeta: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

/** Una mesa de Sara con dos croquetas y un entrecot: 40,00 €. */
async function unaMesaPedida(mesa: number): Promise<string> {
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
        { id: crypto.randomUUID(), plato_id: plato['Croquetas'], pase: 1, cantidad: 2 },
        { id: crypto.randomUUID(), plato_id: plato['Entrecot'], pase: 2 },
      ],
    }),
  );
  return cuenta;
}

async function cobrar(cuenta: string, forma: 'efectivo' | 'tarjeta'): Promise<string> {
  return losDatos<{ documentoId: string }>(
    await api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 4000,
      pagos: [
        forma === 'efectivo'
          ? { forma: 'efectivo', importe: 4000, entregado: 5000 }
          : { forma: 'tarjeta', importe: 4000 },
      ],
    }),
  ).documentoId;
}

interface LaLista {
  documentos: {
    id: string;
    camarero: { nombre: string } | null;
    formas: string[];
  }[];
  cifras: {
    soloLoTuyo: boolean;
    total: number;
    tickets: number;
    devoluciones: number;
    porForma: { efectivo: number; tarjeta: number; bizum: number; cheque: number };
    sinCaja: number;
  };
  camareros: { nombre: string }[];
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifacti, pdf: motor });
  barCentro = await base.localPorCodigo('bar-centro');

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

  // El servicio: la caja abierta con 150 €, una mesa en efectivo, otra con tarjeta y otra sin cobrar.
  turno = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
      turno_id: turno,
      contado: { '5000': 3 },
    }),
  );
  enEfectivo = await cobrar(await unaMesaPedida(0), 'efectivo');
  conTarjeta = await cobrar(await unaMesaPedida(1), 'tarjeta');
  await unaMesaPedida(2);
}, 240_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Tickets: las ventas de hoy', () => {
  it('el total, lo de cada forma de pago y de quién era la mesa; la mesa abierta no está', async () => {
    const l = losDatos<LaLista>(
      await api.consultar(await enLaCaja(ROSA), 'tickets_y_facturas', {}),
    );
    expect(l.cifras).toMatchObject({
      soloLoTuyo: false,
      total: 8000,
      tickets: 2,
      devoluciones: 0,
      porForma: { efectivo: 4000, tarjeta: 4000, bizum: 0, cheque: 0 },
      sinCaja: 0,
    });
    // Cobró Rosa en la caja, pero las mesas eran de Sara: la venta es de quien llevó la mesa.
    expect(l.documentos.map((d) => d.camarero?.nombre)).toEqual(['Sara', 'Sara']);
    expect(l.documentos.find((d) => d.id === enEfectivo)?.formas).toEqual(['efectivo']);
    expect(l.camareros.map((c) => c.nombre)).toEqual(['Sara']);
  });

  it('filtra por forma de pago y por camarero', async () => {
    const enCaja = await enLaCaja(ROSA);
    const efectivo = losDatos<LaLista>(
      await api.consultar(enCaja, 'tickets_y_facturas', { pago: 'efectivo' }),
    );
    expect(efectivo.documentos.map((d) => d.id)).toEqual([enEfectivo]);
    expect(efectivo.cifras.total).toBe(4000);
    // «Míos» de Rosa: no llevó ninguna mesa.
    const deRosa = losDatos<LaLista>(
      await api.consultar(await enLaCaja(ROSA), 'tickets_y_facturas', { camarero: 'mios' }),
    );
    expect(deRosa.documentos).toEqual([]);
    expect(deRosa.cifras.total).toBe(0);
  });

  it('la camarera ve solo lo suyo arriba, como su X (0145)', async () => {
    const l = losDatos<LaLista>(
      await api.consultar(await enLaCaja(SARA), 'tickets_y_facturas', {}),
    );
    expect(l.cifras.soloLoTuyo).toBe(true);
    expect(l.cifras.total).toBe(8000);
  });
});

describe('cambiar la forma de pago', () => {
  const cambioId = crypto.randomUUID();

  it('la camarera no la cambia sola: lo aprueba un encargado con su PIN', async () => {
    const pedido = {
      cambio_id: cambioId,
      documento_id: enEfectivo,
      a: 'tarjeta',
      motivo: 'se_marco_mal',
    };
    expect(
      elFallo(await api.ejecutar(await enLaCaja(SARA), 'cambiar_la_forma_de_pago', pedido)),
    ).toBe('lo_aprueba_un_encargado');
    const cambiada = losDatos<{ de: string; a: string; importe: number }>(
      await api.ejecutar(await enLaCaja(SARA), 'cambiar_la_forma_de_pago', {
        ...pedido,
        pin_del_encargado: base.pinDe(ROSA, 'bar-centro'),
      }),
    );
    expect(cambiada).toEqual({ cambioId, de: 'efectivo', a: 'tarjeta', importe: 4000 });

    // Repetir con el mismo toque no cambia dos veces.
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'cambiar_la_forma_de_pago', {
        ...pedido,
        pin_del_encargado: base.pinDe(ROSA, 'bar-centro'),
      }),
    );
    const [apuntes] = await comoDuena<{ n: number; aprobado: boolean }>(
      `select count(*)::int as n, bool_and(aprobado_por is not null) as aprobado
         from estook.cambio_de_forma_de_pago where pago_id in (
           select p.id from estook.pago p join estook.cobro c on c.id = p.cobro_id
            where c.documento_id = $1)`,
      [enEfectivo],
    );
    expect(apuntes).toEqual({ n: 1, aprobado: true });
  });

  it('mueve la caja y Tickets, y el ticket no cambia', async () => {
    const x = losDatos<{ efectivo: number; deberiaHaber: number }>(
      await api.consultar(await enLaCaja(ROSA), 'como_va_la_caja', {}),
    );
    // 150 de fondo y nada en efectivo: los 40 ya son de tarjeta.
    expect(x).toMatchObject({ efectivo: 0, deberiaHaber: 15000 });
    const l = losDatos<LaLista>(
      await api.consultar(await enLaCaja(ROSA), 'tickets_y_facturas', {}),
    );
    expect(l.cifras.porForma).toMatchObject({ efectivo: 0, tarjeta: 8000 });
    expect(l.cifras.total).toBe(8000);
    // Lo pagado se queda como se cobró: el cambio va aparte.
    const [pago] = await comoDuena<{ forma: string }>(
      `select p.forma from estook.pago p join estook.cobro c on c.id = p.cobro_id
        where c.documento_id = $1`,
      [enEfectivo],
    );
    expect(pago?.forma).toBe('efectivo');
    // Y sale en su historia, con quién y por qué.
    const doc = losDatos<{
      historia: { que: string; detalle: string | null }[];
      laFormaDePago: { forma: string; aQue: string[] } | null;
    }>(await api.consultar(await enLaCaja(ROSA), 'un_documento', { documento_id: enEfectivo }));
    const paso = doc.historia.find((p) => p.que.startsWith('Forma de pago'));
    expect(paso?.que).toBe('Forma de pago: de Efectivo a Tarjeta');
    expect(paso?.detalle).toContain('Se marcó mal');
    expect(doc.laFormaDePago).toMatchObject({ forma: 'tarjeta', aQue: ['efectivo'] });
  });

  it('con «Otro» hay que decir qué pasó; y en Estook no sale', async () => {
    const fallo = await api.ejecutar(await enLaCaja(ROSA), 'cambiar_la_forma_de_pago', {
      cambio_id: crypto.randomUUID(),
      documento_id: conTarjeta,
      a: 'efectivo',
      motivo: 'otro',
    });
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(JSON.stringify(fallo)).toContain('Escribe qué pasó');
    const enEstook = losDatos<{ laFormaDePago: unknown }>(
      await api.consultar(rosaEnEstook, 'un_documento', { documento_id: conTarjeta }),
    );
    expect(enEstook.laFormaDePago).toBeNull();
  });

  it('lo apuntado no se cambia ni se borra, ni siendo la dueña de la base', async () => {
    await expect(
      comoDuena(`update estook.cambio_de_forma_de_pago set a_forma = 'bizum'`),
    ).rejects.toThrow(/solo se añade/);
    await expect(comoDuena(`delete from estook.cambio_de_forma_de_pago`)).rejects.toThrow(
      /solo se añade/,
    );
  });
});

describe('Información y Empleados cuentan lo cobrado', () => {
  it('la mesa abierta no cuenta; lo devuelto resta; la misma cifra que Tickets', async () => {
    // Una croqueta devuelta de la mesa de tarjeta: 9,00 € (el datáfono, nada del cajón).
    const [elTicket] = await comoDuena<{ lineas: { nombre: string }[] }>(
      `select lineas from facturacion.documento where id = $1`,
      [conTarjeta],
    );
    const lasCroquetas = elTicket?.lineas.findIndex((l) => l.nombre === 'Croquetas') ?? -1;
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'devolver_el_documento', {
        documento_id: conTarjeta,
        que: 'partes',
        partes: [{ linea: lasCroquetas, cantidad: 1 }],
        motivo: 'mal_hecho',
      }),
    );

    const l = losDatos<LaLista>(
      await api.consultar(await enLaCaja(ROSA), 'tickets_y_facturas', {}),
    );
    expect(l.cifras).toMatchObject({
      total: 7100,
      tickets: 2,
      devoluciones: 1,
      porForma: { efectivo: 0, tarjeta: 7100 },
    });

    rosaEnEstook = await api.entrar(ROSA);
    const info = losDatos<{
      origen: string;
      cifras: {
        ventas: { ahora: number | null };
        platos: { ahora: number | null };
        ticketMedio: { ahora: number | null };
        personas: { ahora: number | null };
      };
    }>(await api.consultar(rosaEnEstook, 'lo_que_se_vende', { periodo: 'dia' }));
    // 80,00 − 9,00 = 71,00 € con IVA; la tercera mesa (40,00 €) sigue abierta y no cuenta.
    expect(info.cifras.ventas.ahora).toBe(sinElIva(7100, 0.1));
    expect(info.cifras.ticketMedio.ahora).toBe(3550);
    expect(info.cifras.personas.ahora).toBe(4);

    const equipo = losDatos<{ personas: { nombre: string; ventas: number; mesas: number }[] }>(
      await api.consultar(rosaEnEstook, 'el_personal', { periodo: 'dia' }),
    );
    expect(equipo.personas).toEqual([
      expect.objectContaining({ nombre: 'Sara Nunez', ventas: sinElIva(7100, 0.1), mesas: 2 }),
    ]);

    // Y ella, en su Panel, la misma cifra: lo devuelto le resta también ahí (0241).
    losDatos(
      await api.ejecutar(rosaEnEstook, 'poner_el_objetivo_de_todos', {
        periodo: 'mes',
        centimos: 100_000,
        cada_uno_lo_ve: true,
      }),
    );
    const elSuyo = losDatos<{ lleva: number }>(
      await api.consultar(await api.entrar(SARA), 'mi_objetivo', {}),
    );
    expect(elSuyo.lleva).toBe(sinElIva(7100, 0.1));
  });
});

describe('con la caja cerrada', () => {
  it('ya no se cambia la forma de pago: el arqueo está hecho', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'cerrar_caja', {
        turno_id: turno,
        contado: { '5000': 3 },
        datafono: null,
        para_manana: 15000,
      }),
    );
    const fallo = await api.ejecutar(await enLaCaja(ROSA), 'cambiar_la_forma_de_pago', {
      cambio_id: crypto.randomUUID(),
      documento_id: conTarjeta,
      a: 'efectivo',
      motivo: 'se_marco_mal',
    });
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(JSON.stringify(fallo)).toContain('cerrada');
  });
});
