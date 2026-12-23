import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cifrarElPin } from '../../packages/cliente-api/src/pin-cifrado.ts';
import { tokenDelAparato } from '@estook/dominio';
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
 * **M20C · 2 · Cobrar sin internet** (decisión 0157, migración 0145), contra la base y el Verifacti de
 * mentira, como lo sube la caja para Windows al volver internet:
 *
 *   · el cobro sube con la hora a la que se cobró, y su justificante queda unido a su ticket; el
 *     ticket va a Hacienda **con la incidencia** y no se imprime al subir (el cliente ya se fue)
 *   · subirlo dos veces deja un cobro, un ticket y una bajada del almacén
 *   · sin internet siempre hay justificante; con internet, no
 *   · si el turno de quien cobró ya no vale, lo sube quien esté dentro, a nombre de quien cobró
 *   · lo cobrado sube hasta un mes después (lo demás, una semana); el cierre y el efectivo pendiente
 *     esperan a lo que tenga que subir otro aparato
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';
/** Dirección de Bar Centro: se le da el puesto al empezar. */
const ELENA_DEL_BAR = 'elena@ejemplo.estook.com';
const VEINTE_MINUTOS = 20 * 60_000;

let barCentro: string;
let llaveDeLaCaja: string;
let turno: string;
let plato: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

/** Una cuenta de barra de Sara con dos croquetas: 18,00 €. */
async function unaCuentaPedida(): Promise<string> {
  const cuenta = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', {
      cuenta_id: cuenta,
      tipo: 'barra',
      por_pases: false,
    }),
  );
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'pedir', {
      cuenta_id: cuenta,
      platos: [{ id: crypto.randomUUID(), plato_id: plato, pase: 1, cantidad: 2 }],
    }),
  );
  return cuenta;
}

function elCobro(cuenta: string, cobroId: string, justificante?: string) {
  return {
    cobro_id: cobroId,
    cuenta_id: cuenta,
    que: 'toda',
    importe: 1800,
    pagos: [{ forma: 'efectivo', importe: 1800, entregado: 2000 }],
    ...(justificante === undefined ? {} : { justificante }),
  };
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
  await comoDuena(
    `insert into estook.membresia (persona_id, organizacion_id, alcance, rol)
     select p.id, l.organizacion_id, 'organizacion', 'direccion'
       from estook.persona p, estook.local l where p.correo = $1 and l.id = $2`,
    [ELENA_DEL_BAR, barCentro],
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
  let rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-SI',
      factura: 'F-SI',
      rectificativa: 'R-SI',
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
  const { seccionId } = losDatos<{ seccionId: string }>(
    await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: 'Entrantes' }),
  );
  plato =
    losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosaEnEstook, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre: 'Croquetas', precio_centimos: 900 }],
      }),
    ).creados[0]?.platoId ?? '';
  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(await enLaCaja(ROSA), 'crear_zona_de_sala', { nombre: 'Salón' }),
  );
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'crear_mesa', {
      zona_id: zonaId,
      nombre: '9',
      plazas: 4,
    }),
  );
  turno = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
      turno_id: turno,
      contado: { '5000': 3 },
    }),
  );
}, 240_000);

afterAll(async () => {
  await base.cerrar();
});

describe('lo cobrado sin internet, al subir', () => {
  it('con la hora del cobro, su justificante unido al ticket, la incidencia y sin imprimir', async () => {
    const cuenta = await unaCuentaPedida();
    const cobroId = crypto.randomUUID();
    const antes = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.trabajo_de_impresion where local_id = $1`,
      [barCentro],
    );
    const hecho = losDatos<{ documentoId: string; liberada: boolean; cajonAbierto: boolean }>(
      await api.ejecutar(
        await enLaCaja(ROSA),
        'cobrar',
        elCobro(cuenta, cobroId, 'J-4F7A2C91B0'),
        cobroId,
        { hechoHaceMs: VEINTE_MINUTOS },
      ),
    );
    // **Sin internet, el cobro no la manda a la cocina** (0187): la manda el `mandar_a_cocina` que el
    // aparato guardó detrás, con la comanda ya en papel por la caja. Hasta que sube, sigue abierta.
    expect(hecho.liberada).toBe(false);
    // El cajón ya se abrió al cobrar sin internet: al subir, no.
    expect(hecho.cajonAbierto).toBe(false);

    const [cobro] = await comoDuena<{ hace: number }>(
      `select extract(epoch from now() - cobrado_en)::int as hace from estook.cobro where id = $1`,
      [cobroId],
    );
    expect(cobro?.hace).toBeGreaterThanOrEqual(VEINTE_MINUTOS / 1000 - 5);
    expect(cobro?.hace).toBeLessThanOrEqual(VEINTE_MINUTOS / 1000 + 60);

    const [justificante] = await comoDuena<{ codigo: string; sin_conexion: boolean }>(
      `select codigo, sin_conexion from facturacion.justificante where documento_id = $1`,
      [hecho.documentoId],
    );
    expect(justificante).toEqual({ codigo: 'J-4F7A2C91B0', sin_conexion: true });

    // **Con la incidencia** (Anexo 4.11): se registra tarde por un corte.
    const envios = await comoDuena<{ incidencia: boolean }>(
      `select incidencia from facturacion.envio where documento_id = $1`,
      [hecho.documentoId],
    );
    expect(envios.length).toBeGreaterThan(0);
    expect(envios.every((e) => e.incidencia)).toBe(true);

    // Ni el ticket ni el justificante salen por la impresora al subir.
    const despues = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.trabajo_de_impresion where local_id = $1`,
      [barCentro],
    );
    expect(despues[0]?.n).toBe(antes[0]?.n);

    // Con su código, la página de recogerlo lo encuentra.
    const pagina = await api.ejecutar(null, 'abrir_pide_tu_factura', { codigo: 'J-4F7A2C91B0' });
    expect(pagina.estado).toBe('ok');
  });

  it('subido dos veces: un cobro, un ticket y una bajada del almacén', async () => {
    const cuenta = await unaCuentaPedida();
    const cobroId = crypto.randomUUID();
    const token = await enLaCaja(ROSA);
    const una = losDatos<{ documentoId: string }>(
      await api.ejecutar(token, 'cobrar', elCobro(cuenta, cobroId, 'J-00000000A1'), cobroId, {
        hechoHaceMs: VEINTE_MINUTOS,
      }),
    );
    const otra = losDatos<{ documentoId: string; yaEstaba: boolean }>(
      await api.ejecutar(token, 'cobrar', elCobro(cuenta, cobroId, 'J-00000000A1'), cobroId, {
        hechoHaceMs: VEINTE_MINUTOS + 5000,
      }),
    );
    expect(otra.documentoId).toBe(una.documentoId);
    const cuentas = await comoDuena<{ cobros: number; tickets: number; almacen: number }>(
      `select (select count(*)::int from estook.cobro where cuenta_id = $1) as cobros,
              (select count(*)::int from facturacion.documento d
                 join estook.cobro c on c.documento_id = d.id where c.cuenta_id = $1) as tickets,
              (select count(*)::int from estook.linea_bajada where cobro_id = $2) as almacen`,
      [cuenta, cobroId],
    );
    expect(cuentas[0]).toEqual({ cobros: 1, tickets: 1, almacen: 1 });
  });

  it('sin internet siempre hay justificante; con internet, no', async () => {
    const cuenta = await unaCuentaPedida();
    const token = await enLaCaja(ROSA);
    expect(
      elFallo(
        await api.ejecutar(token, 'cobrar', elCobro(cuenta, crypto.randomUUID()), undefined, {
          hechoHaceMs: VEINTE_MINUTOS,
        }),
      ),
    ).toBe('faltan_datos');
    expect(
      elFallo(
        await api.ejecutar(token, 'cobrar', elCobro(cuenta, crypto.randomUUID(), 'J-00000000B2')),
      ),
    ).toBe('faltan_datos');
  });

  it('si el turno de quien cobró ya no vale, lo sube quien está dentro a su nombre', async () => {
    const cuenta = await unaCuentaPedida();
    const cobroId = crypto.randomUUID();
    const [rosa] = await comoDuena<{ id: string }>(
      `select id::text from estook.persona where correo = $1`,
      [ROSA],
    );
    losDatos(
      await api.ejecutar(
        await enLaCaja(SARA),
        'cobrar',
        { ...elCobro(cuenta, cobroId, 'J-00000000C3'), hecho_por: rosa?.id },
        cobroId,
        { hechoHaceMs: VEINTE_MINUTOS },
      ),
    );
    const [cobro] = await comoDuena<{ cobrado_por: string }>(
      `select cobrado_por::text from estook.cobro where id = $1`,
      [cobroId],
    );
    expect(cobro?.cobrado_por).toBe(rosa?.id);
    // Con internet nadie cobra a nombre de otro sin su PIN.
    const otra = await unaCuentaPedida();
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
          ...elCobro(otra, crypto.randomUUID()),
          hecho_por: rosa?.id,
        }),
      ),
    ).toBe('faltan_datos');
  });

  it('lo cobrado sube hasta un mes después; lo demás, una semana', async () => {
    const cuenta = await unaCuentaPedida();
    const diezDias = 10 * 24 * 60 * 60_000;
    const cobroId = crypto.randomUUID();
    const r = await api.ejecutar(
      await enLaCaja(ROSA),
      'cobrar',
      elCobro(cuenta, cobroId, 'J-00000000D4'),
      cobroId,
      { hechoHaceMs: diezDias },
    );
    // Hace diez días la caja no estaba abierta todavía: lo que importa es que no lo rechaza por viejo.
    expect(elFallo(r)).not.toBe('hecho_hace_demasiado');
    expect(
      elFallo(
        await api.ejecutar(
          await enLaCaja(ROSA),
          'cobrar',
          elCobro(cuenta, crypto.randomUUID(), 'J-00000000E5'),
          undefined,
          { hechoHaceMs: 40 * 24 * 60 * 60_000 },
        ),
      ),
    ).toBe('hecho_hace_demasiado');
  });

  it('el efectivo que dejó un comandero y el cierre esperan a lo que aún no ha subido', async () => {
    const cuenta = await unaCuentaPedida();
    const token = await enLaCaja(ROSA);
    const pendienteQueNoHaSubido = crypto.randomUUID();
    expect(
      elFallo(
        await api.ejecutar(
          token,
          'cobrar',
          {
            cobro_id: crypto.randomUUID(),
            cuenta_id: cuenta,
            que: 'toda',
            importe: 1800,
            pendiente_id: pendienteQueNoHaSubido,
            entregado: 2000,
            justificante: 'J-00000000F6',
          },
          undefined,
          { hechoHaceMs: VEINTE_MINUTOS },
        ),
      ),
    ).toBe('todavia_no');
    expect(
      elFallo(
        await api.ejecutar(
          token,
          'cerrar_caja',
          {
            turno_id: turno,
            contado_total: 15000,
            datafono: null,
            para_manana: 15000,
            con_los_cobros: [crypto.randomUUID()],
          },
          undefined,
          { hechoHaceMs: 1000 },
        ),
      ),
    ).toBe('todavia_no');
    // La caja sigue abierta: esperar no cierra nada.
    const [abierta] = await comoDuena<{ cerrada_en: string | null }>(
      `select cerrada_en::text from estook.turno_de_caja where id = $1`,
      [turno],
    );
    expect(abierta?.cerrada_en).toBeNull();
  });
});

describe('la carta cambió mientras el aparato no tenía internet (0197)', () => {
  /** Lo que sube el aparato al volver: se abrió, se pidió y se cobró hace veinte minutos. */
  async function subirLoVendido(vendido?: {
    readonly precio_centimos: number;
    readonly opciones?: readonly { readonly id: string; readonly nombre: string }[];
  }) {
    const cuenta = crypto.randomUUID();
    const cobroId = crypto.randomUUID();
    const token = await enLaCaja(ROSA);
    const hace = { hechoHaceMs: VEINTE_MINUTOS };
    losDatos(
      await api.ejecutar(
        token,
        'abrir_mesa',
        { cuenta_id: cuenta, tipo: 'barra', por_pases: false },
        cuenta,
        hace,
      ),
    );
    const pedido = await api.ejecutar(
      token,
      'pedir',
      {
        cuenta_id: cuenta,
        platos: [
          {
            id: crypto.randomUUID(),
            plato_id: plato,
            cantidad: 2,
            ...(vendido === undefined ? {} : { vendido }),
            ...(vendido?.opciones === undefined
              ? {}
              : { opciones: vendido.opciones.map((o) => o.id) }),
          },
        ],
      },
      undefined,
      hace,
    );
    const cobrado = await api.ejecutar(
      token,
      'cobrar',
      elCobro(cuenta, cobroId, `J-${cobroId.slice(0, 8).toUpperCase()}AA`),
      cobroId,
      hace,
    );
    return { cuenta, pedido, cobrado };
  }
  const ponerElPrecio = async (precio_centimos: number) =>
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'cambiar_precio_desde_el_tpv', {
        plato_id: plato,
        precio_centimos,
      }),
    );

  it('se vendió a 9 € y ahora vale 12: sube a lo que pagó el cliente, y se cobra', async () => {
    await ponerElPrecio(1200);
    const { cuenta, cobrado } = await subirLoVendido({ precio_centimos: 900 });
    await ponerElPrecio(900);
    losDatos(cobrado);
    const lineas = await comoDuena<{ precio_centimos: number }>(
      `select precio_centimos from estook.linea_de_cuenta where cuenta_id = $1`,
      [cuenta],
    );
    expect(lineas).toEqual([{ precio_centimos: 900 }]);
  });

  it('lo último que quedaba se vendió sin internet y alguien lo marcó agotado: sube igual', async () => {
    const rosaEnEstook = await api.entrar(ROSA);
    losDatos(
      await api.ejecutar(rosaEnEstook, 'marcar_agotado', { plato_id: plato, hasta: 'jornada' }),
    );
    const { cobrado } = await subirLoVendido({ precio_centimos: 900 });
    losDatos(await api.ejecutar(rosaEnEstook, 'quitar_agotado', { plato_id: plato }));
    losDatos(cobrado);
  });

  it('el plato se archivó y sus opciones cambiaron: sube con lo que se eligió, por su nombre', async () => {
    const rosaEnEstook = await api.entrar(ROSA);
    losDatos(await api.ejecutar(rosaEnEstook, 'archivar_plato', { plato_id: plato }));
    const { cuenta, cobrado } = await subirLoVendido({
      precio_centimos: 900,
      opciones: [{ id: crypto.randomUUID(), nombre: 'Sin gluten' }],
    });
    losDatos(await api.ejecutar(rosaEnEstook, 'recuperar_plato', { plato_id: plato }));
    losDatos(cobrado);
    const [linea] = await comoDuena<{ nombre: string }>(
      `select opciones -> 0 ->> 'nombre' as nombre from estook.linea_de_cuenta where cuenta_id = $1`,
      [cuenta],
    );
    expect(linea?.nombre).toBe('Sin gluten');
  });

  it('con internet, el precio lo pone Estook, diga lo que diga el aparato', async () => {
    const cuenta = crypto.randomUUID();
    const token = await enLaCaja(ROSA);
    losDatos(
      await api.ejecutar(token, 'abrir_mesa', {
        cuenta_id: cuenta,
        tipo: 'barra',
        por_pases: false,
      }),
    );
    losDatos(
      await api.ejecutar(token, 'pedir', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato, vendido: { precio_centimos: 1 } }],
      }),
    );
    const lineas = await comoDuena<{ precio_centimos: number }>(
      `select precio_centimos from estook.linea_de_cuenta where cuenta_id = $1`,
      [cuenta],
    );
    expect(lineas).toEqual([{ precio_centimos: 900 }]);
  });
});

describe('lo que sabe la caja de centro para dar el justificante sin internet', () => {
  it('la cola de la caja trae la empresa del justificante, que lee el sistema (0146)', async () => {
    const cola = losDatos<{
      elCentro?: { elJustificante?: { empresa: { nif: string; nombre: string } } | null };
    }>(await api.ejecutar(null, 'la_cola_de_la_caja', { llave: llaveDeLaCaja, papeles: 2 }));
    // Sin esto, sin internet la caja decía «sin facturación» y no cobraba.
    expect(cola.elCentro?.elJustificante?.empresa.nif).toBe('B75777847');
  });
});

/** El cajón, abrir y cerrar a nombre de otro (0210): con su PIN cifrado, con su turno, o lo sube un encargado. */
describe('la caja, hecha sin internet por otra persona', () => {
  const sacar = (extra: object = {}) => ({
    movimiento_id: crypto.randomUUID(),
    que: 'sacar',
    importe: 500,
    motivo: 'Un proveedor',
    ...extra,
  });
  const sinInternet = { hechoHaceMs: VEINTE_MINUTOS };
  const laId = async (correo: string) =>
    (
      await comoDuena<{ id: string }>(`select id::text from estook.persona where correo = $1`, [
        correo,
      ])
    )[0]?.id ?? '';
  const quienFue = async (movimiento: string) =>
    (
      await comoDuena<{ correo: string }>(
        `select p.correo from estook.movimiento_de_caja m join estook.persona p on p.id = m.hecho_por
          where m.id = $1`,
        [movimiento],
      )
    )[0]?.correo;
  const cifrado = async (correo: string) => {
    const { clavePublica } = losDatos<{ clavePublica: string }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja }),
    );
    return cifrarElPin(clavePublica, base.pinDe(correo, 'bar-centro'));
  };

  it('decir que lo hizo la encargada no basta: espera, y no se apunta nada', async () => {
    const hecho_por = await laId(ROSA);
    const sara = await enLaCaja(SARA);
    const movimiento = sacar({ hecho_por });
    expect(
      elFallo(await api.ejecutar(sara, 'mover_dinero', movimiento, undefined, sinInternet)),
    ).toBe('todavia_no');
    expect(await quienFue(movimiento.movimiento_id)).toBeUndefined();
    expect(
      elFallo(
        await api.ejecutar(
          sara,
          'cerrar_caja',
          { turno_id: turno, contado_total: 15000, datafono: null, para_manana: 15000, hecho_por },
          undefined,
          sinInternet,
        ),
      ),
    ).toBe('todavia_no');
    expect(
      elFallo(
        await api.ejecutar(
          sara,
          'abrir_caja',
          { turno_id: crypto.randomUUID(), contado: { '5000': 3 }, hecho_por },
          undefined,
          sinInternet,
        ),
      ),
    ).toBe('todavia_no');
  });

  it('con el PIN que tecleó, cifrado, sube a su nombre; y ese cifrado no vale para otra vez', async () => {
    const hecho_por = await laId(ROSA);
    const sara = await enLaCaja(SARA);
    const su_pin_cifrado = await cifrado(ROSA);
    const movimiento = sacar({ hecho_por, su_pin_cifrado });
    losDatos(await api.ejecutar(sara, 'mover_dinero', movimiento, undefined, sinInternet));
    expect(await quienFue(movimiento.movimiento_id)).toBe(ROSA);
    expect(
      elFallo(
        await api.ejecutar(
          sara,
          'mover_dinero',
          sacar({ hecho_por, su_pin_cifrado }),
          undefined,
          sinInternet,
        ),
      ),
    ).toBe('todavia_no');
  });

  it('el PIN de otra persona no vale, y uno que no es de nadie cuenta como fallo', async () => {
    const hecho_por = await laId(ROSA);
    const sara = await enLaCaja(SARA);
    expect(
      elFallo(
        await api.ejecutar(
          sara,
          'mover_dinero',
          sacar({ hecho_por, su_pin_cifrado: await cifrado(SARA) }),
          undefined,
          sinInternet,
        ),
      ),
    ).toBe('todavia_no');
  });

  it('con el turno que abrió con su PIN, aunque ya no valga', async () => {
    const hecho_por = await laId(ROSA);
    const { turno: su_turno } = losDatos<{ turno: string }>(
      await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
    );
    await comoDuena(
      `update estook.turno_del_operador set desde = now() - interval '1 hour' where hasta is null`,
    );
    const sara = await enLaCaja(SARA); // al entrar Sara, el de Rosa se cierra
    const movimiento = sacar({ hecho_por, su_turno });
    losDatos(await api.ejecutar(sara, 'mover_dinero', movimiento, undefined, sinInternet));
    expect(await quienFue(movimiento.movimiento_id)).toBe(ROSA);
    // Y no sirve para lo de después de cerrarse, ni a nombre de otra persona.
    expect(
      elFallo(
        await api.ejecutar(sara, 'mover_dinero', sacar({ hecho_por, su_turno }), undefined, {
          hechoHaceMs: 3 * 60 * 60_000,
        }),
      ),
    ).toBe('todavia_no');
  });

  it('si quien está dentro puede llevar la caja, lo sube como siempre', async () => {
    const movimiento = sacar({ hecho_por: await laId(ELENA_DEL_BAR) });
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'mover_dinero', movimiento, undefined, sinInternet),
    );
    expect(await quienFue(movimiento.movimiento_id)).toBe(ELENA_DEL_BAR);
  });
});
