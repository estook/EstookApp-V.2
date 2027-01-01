import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { modeloDeMentira } from '../../servidor/ia/modelo.ts';
import {
  verifactiDeMentira,
  type VerifactiDeMentira,
} from '../../servidor/facturacion/verifacti-de-mentira.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import type { Tapaya } from '../../servidor/infraestructura/tapaya.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **Un bar que cobra**, para las pruebas del dinero (la auditoría a fondo, parte 3): Bar Centro con su
 * caja, su almacén, una carta de números redondos y las manos para pedir, cobrar, devolver y anular.
 *
 * La carta y lo que lleva cada cosa, para hacer la cuenta con papel y lápiz (sin IVA lo que se compra):
 *
 *   Hamburguesa   11,00 €   200 g de carne a 10,00 €/kg = 2,00 € de coste
 *   Caña           2,20 €   1 caña del barril a 0,50 € = 0,50 €
 *   Botella       12,10 €   1 botella a 5,00 € = 5,00 €; para llevar va al 21 %
 *   Menú del día  16,50 €   una hamburguesa y una caña = 2,50 €
 */
const SECRETO_DEL_RELOJ = 'el-reloj-de-las-pruebas';

export const ROSA = 'rosa@ejemplo.estook.com';
/** El cocinero del Bar Centro: no ve las ventas. */
export const MARCOS = 'marcos@ejemplo.estook.com';
export const SARA = 'sara@ejemplo.estook.com';

export interface LoCobradoAhora {
  readonly documentoId: string;
  readonly cobroId: string;
  readonly cambio: number;
  readonly queda: number;
}

export type Pedido =
  | { readonly plato: string; readonly cantidad?: number }
  | { readonly menu: string; readonly lleva: readonly string[]; readonly cantidad?: number };

export interface UnBar {
  readonly base: BaseDePrueba;
  readonly api: ApiDePrueba;
  /** El Verifacti de mentira: ninguna prueba sale a la red. */
  readonly verifacti: VerifactiDeMentira;
  /** Los correos que se habrían mandado. */
  readonly correo: ReturnType<typeof correoEnMemoria>;
  readonly local: string;
  /** La llave de la caja, para lo que hace el aparato sin nadie dentro. */
  readonly llaveDeLaCaja: string;
  readonly turno: string;
  readonly plato: Readonly<Record<string, string>>;
  readonly producto: Readonly<Record<string, string>>;
  readonly menu: string;
  /** Mueve el reloj de la API: minutos de más sobre la hora de verdad. */
  adelantar(minutos: number): void;
  ahora(): Date;
  comoDuena<T>(texto: string, valores?: unknown[]): Promise<T[]>;
  enLaCaja(correo?: string): Promise<string>;
  enEstook(): Promise<string>;
  leer<T>(nombre: string, entrada?: Record<string, string>): Promise<T>;
  leerEnLaCaja<T>(nombre: string, entrada?: Record<string, string>): Promise<T>;
  hacer<T>(nombre: string, entrada: unknown): Promise<T>;
  hacerEnLaCaja<T>(nombre: string, entrada: unknown): Promise<T>;
  pedir(tipo: 'mesa' | 'barra' | 'para_llevar', platos: readonly Pedido[]): Promise<string>;
  pedirMas(cuenta: string, platos: readonly Pedido[]): Promise<void>;
  cobrar(cuenta: string, entrada: Record<string, unknown>): Promise<LoCobradoAhora>;
  /** Devuelve unidades de una línea del ticket, por su nombre. */
  devolver(
    documentoId: string,
    nombre: string,
    cantidad: number,
    motivo: 'de_mas' | 'mal_hecho',
  ): Promise<string>;
  /** Hacienda contesta «Correcto» a ese documento: sin eso no se puede anular. */
  haciendaDiceQueSi(documentoId: string): Promise<void>;
  /** Y «Incorrecto»: el documento no vale, y se corrige haciéndolo otra vez. */
  haciendaDiceQueNo(documentoId: string): Promise<void>;
  hay(producto: string): Promise<number>;
  /** Lo que se le manda a Fogón cuando se le pregunta desde esa pantalla: es de donde saca sus cifras. */
  loQueLeeFogon(donde: string, quien?: string): Promise<string>;
  lineasDe(documentoId: string): Promise<{ nombre: string; importe: number; cantidad: number }[]>;
}

/** Una zona horaria en la que ahora es la una de la madrugada: pasada la medianoche, antes del corte. */
export function dondeEsLaUna(): string {
  return dondeSonLas(1);
}

/** Una zona horaria en la que ahora es esa hora: para lo que no puede depender de cuándo se pasa la prueba. */
export function dondeSonLas(hora: number): string {
  const mas = ((hora - new Date(Date.now()).getUTCHours() + 36) % 24) - 12;
  // En los nombres `Etc` el signo va al revés: «GMT-2» es dos horas más que Greenwich.
  return mas === 0 ? 'Etc/GMT' : `Etc/GMT${mas > 0 ? '-' : '+'}${String(Math.abs(mas))}`;
}

export async function levantarUnBar({
  zonaHoraria,
  minutosDeMas = 0,
  cobroConTarjeta = null,
}: {
  readonly zonaHoraria?: string;
  /** Con el reloj ya adelantado desde que se levanta. */
  readonly minutosDeMas?: number;
  /** Tapaya (0161 y 0267): de mentira, para lo que se paga por internet. */
  readonly cobroConTarjeta?: Tapaya | null;
} = {}): Promise<UnBar> {
  const base = await levantarBase();
  let desfase = minutosDeMas * 60_000;
  const ahora = () => new Date(Date.now() + desfase);
  const verifacti = verifactiDeMentira();
  const fogon = modeloDeMentira();
  const correo = correoEnMemoria();
  const api = montarLaApi(base.bd, {
    facturacion: verifacti,
    fogon,
    correo,
    ahora,
    cobroConTarjeta,
    pdf: pdfDeMentira(),
  });
  const local = await base.localPorCodigo('bar-centro');
  if (zonaHoraria !== undefined) {
    await base.bd.query('update estook.local set zona_horaria = $1 where id = $2', [
      zonaHoraria,
      local,
    ]);
  }
  const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
    (await base.bd.query<T>(texto, valores)).rows;

  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [local],
  );
  const admin = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, ahora()),
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'admin_poner_la_empresa_de_pruebas', { local_id: local }),
  );
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  let rosa = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosa, 'poner_las_series', {
      ticket: 'T-DI',
      factura: 'F-DI',
      rectificativa: 'R-DI',
      otro_programa: false,
    }),
  );
  const { llave } = losDatos<{ llave: string }>(
    await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
      local_id: local,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  );
  rosa = await api.entrar(ROSA);

  const enLaCaja = async (quien: string = ROSA) => {
    const dentro = losDatos<{ turno: string }>(
      await entrarFichando(api, llave, base.pinDe(quien, 'bar-centro'), llave),
    );
    return tokenDelAparato(dentro.turno, llave);
  };
  const hacer = async <T>(nombre: string, entrada: unknown) =>
    losDatos<T>(await api.ejecutar(rosa, nombre, entrada));
  const hacerEnLaCaja = async <T>(nombre: string, entrada: unknown) =>
    losDatos<T>(await api.ejecutar(await enLaCaja(), nombre, entrada));
  const leer = async <T>(nombre: string, entrada: Record<string, string> = {}) =>
    losDatos<T>(await api.consultar(rosa, nombre, entrada));
  const leerEnLaCaja = async <T>(nombre: string, entrada: Record<string, string> = {}) =>
    losDatos<T>(await api.consultar(await enLaCaja(), nombre, entrada));

  // ── El almacén ──
  const producto: Record<string, string> = {};
  for (const [nombre, formato, factor, unidad, precio, cantidad] of [
    ['Carne', 'Kilo', 1000, 'g', 1000, 10_000],
    ['Cerveza', 'Caña', 1, 'ud', 50, 200],
    ['Vino', 'Botella', 1, 'ud', 500, 50],
  ] as const) {
    producto[nombre] = (
      await hacer<{ productoId: string }>('crear_producto', {
        nombre: `${nombre} del dinero`,
        formato,
        factor,
        unidad_de_uso: unidad,
        precio_centimos: precio,
        cantidad_inicial: cantidad,
      })
    ).productoId;
  }

  // ── La carta ──
  const { seccionId } = await hacer<{ seccionId: string }>('crear_seccion', {
    nombre: 'El dinero',
  });
  const plato: Record<string, string> = {};
  const { creados } = await hacer<{ creados: { platoId: string; nombre: string }[] }>(
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Hamburguesa', precio_centimos: 1100, categoria_fiscal: 'alimento' },
        { nombre: 'Caña', precio_centimos: 220, categoria_fiscal: 'bebida_alcoholica' },
        { nombre: 'Botella', precio_centimos: 1210, categoria_fiscal: 'bebida_alcoholica' },
      ],
    },
  );
  for (const c of creados) plato[c.nombre] = c.platoId;
  // Lo que pide la ley para vender por internet (0275): quién vende, y los alérgenos dichos.
  await comoDuena(
    "update estook.local set correo_para_clientes = 'hola@bar-de-prueba.example' where id = $1",
    [local],
  );
  await comoDuena('update estook.plato set sin_alergenos = true where seccion_id = $1', [
    seccionId,
  ]);
  for (const [nombre, deQue, cantidad, unidad] of [
    ['Hamburguesa', 'Carne', 200, 'g'],
    ['Caña', 'Cerveza', 1, 'ud'],
    ['Botella', 'Vino', 1, 'ud'],
  ] as const) {
    await hacer('guardar_ficha', {
      plato_id: plato[nombre],
      version: 0,
      lineas: [{ producto_id: producto[deQue], cantidad, unidad }],
      pasos: [],
    });
  }
  const { menuId: menu } = await hacer<{ menuId: string }>('crear_menu', {
    nombre: 'Menú del día',
  });
  const elMenu = (
    await leer<{ menus: { id: string; version: number; secciones: { id: string }[] }[] }>(
      'mis_menus',
    )
  ).menus.find((m) => m.id === menu);
  await hacer('cambiar_menu', {
    menu_id: menu,
    version: elMenu?.version,
    precio_centimos: 1650,
  });
  // El menú se pone en la jornada del local: de madrugada, todavía es la de ayer.
  const [hoy] = await comoDuena<{ fecha: string }>(
    `select ((($1::timestamptz) at time zone zona_horaria) - hora_de_corte::interval)::date::text as fecha
       from estook.local where id = $2`,
    [ahora().toISOString(), local],
  );
  const fecha = hoy?.fecha;
  for (const [i, nombre] of (['Hamburguesa', 'Caña'] as const).entries()) {
    await hacer('poner_plato_en_el_menu', {
      menu_id: menu,
      fecha,
      seccion_id: elMenu?.secciones[i]?.id,
      plato_id: plato[nombre],
    });
  }

  // De madrugada, «hoy» del menú es la fecha del reloj, y la sala mira la jornada, que es la de ayer.
  await comoDuena(
    `insert into estook.dia_de_menu select (jsonb_populate_record(d, jsonb_build_object('fecha', $1::text))).*
       from estook.dia_de_menu d where d.menu_id = $2 on conflict do nothing`,
    [fecha, menu],
  );
  await comoDuena('update estook.plato_de_menu set fecha = $1::date where menu_id = $2', [
    fecha,
    menu,
  ]);

  // ── La sala y la caja, con los descuentos encendidos ──
  const { zonaId } = await hacerEnLaCaja<{ zonaId: string }>('crear_zona_de_sala', {
    nombre: 'Salón del dinero',
  });
  let cuantasMesas = 0;
  await hacerEnLaCaja('guardar_ajustes_de_la_caja', {
    caja_la_abren: 'encargados',
    recuento_al_abrir: false,
    contar_a_ciegas: false,
    fondo_de_siempre: 15000,
    con_bizum: true,
    con_cheque: false,
    con_descuentos: true,
  });
  const turno = crypto.randomUUID();
  await hacerEnLaCaja('abrir_caja', { turno_id: turno, contado: { '5000': 3 } });

  const losPlatos = (platos: readonly Pedido[], pase: boolean) =>
    platos.flatMap((p): Record<string, unknown>[] => {
      if ('plato' in p) {
        return [
          {
            id: crypto.randomUUID(),
            plato_id: plato[p.plato],
            ...(pase ? { pase: 1 } : {}),
            ...(p.cantidad === undefined ? {} : { cantidad: p.cantidad }),
          },
        ];
      }
      return Array.from({ length: p.cantidad ?? 1 }).flatMap(() => {
        const id = crypto.randomUUID();
        return [
          { id, menu_id: p.menu },
          ...p.lleva.map((nombre) => ({
            id: crypto.randomUUID(),
            plato_id: plato[nombre],
            parte_de: id,
            pase: 1,
          })),
        ];
      });
    });

  const haciendaDice = async (documentoId: string, ...que: [string, string?, string?]) => {
    const [doc] = await comoDuena<{ serie: string; numero: number }>(
      'select serie, numero from facturacion.documento where id = $1',
      [documentoId],
    );
    const registro = verifacti.registros.find(
      (r) => r.serie === doc?.serie && Number(r.numero) === doc.numero && r.operacion === 'Alta',
    );
    if (registro === undefined) throw new Error('Verifacti no tiene ese documento.');
    verifacti.decirHacienda(registro.uuid, ...que);
    desfase += 3 * 60_000;
    await api.despachador.repasarDocumentos(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO_DEL_RELOJ,
    );
  };

  const bar: UnBar = {
    base,
    api,
    verifacti,
    correo,
    local,
    llaveDeLaCaja: llave,
    turno,
    plato,
    producto,
    menu,
    adelantar: (minutos) => {
      desfase += minutos * 60_000;
    },
    ahora,
    comoDuena,
    enLaCaja,
    enEstook: async () => {
      rosa = await api.entrar(ROSA);
      return rosa;
    },
    leer,
    leerEnLaCaja,
    hacer,
    hacerEnLaCaja,
    async pedir(tipo, platos) {
      const cuenta = crypto.randomUUID();
      if (tipo === 'mesa') {
        cuantasMesas += 1;
        const { mesaId } = await hacerEnLaCaja<{ mesaId: string }>('crear_mesa', {
          zona_id: zonaId,
          nombre: String(cuantasMesas),
          plazas: 4,
        });
        await hacerEnLaCaja('abrir_mesa', { cuenta_id: cuenta, mesa_id: mesaId, personas: 2 });
      } else {
        await hacerEnLaCaja('abrir_mesa', { cuenta_id: cuenta, tipo, por_pases: false });
      }
      await hacerEnLaCaja('mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: losPlatos(platos, tipo === 'mesa'),
      });
      return cuenta;
    },
    async pedirMas(cuenta, platos) {
      await hacerEnLaCaja('mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: losPlatos(platos, true),
      });
    },
    async cobrar(cuenta, entrada) {
      const cobroId = crypto.randomUUID();
      const { forma = 'tarjeta', pagado, ...resto } = entrada;
      const importe = (pagado ?? resto['importe']) as number;
      const hecho = await hacerEnLaCaja<Omit<LoCobradoAhora, 'cobroId'>>('cobrar', {
        cobro_id: cobroId,
        cuenta_id: cuenta,
        que: 'toda',
        pagos: [{ forma, importe }],
        ...resto,
      });
      return { ...hecho, cobroId };
    },
    async devolver(documentoId, nombre, cantidad, motivo) {
      const lineas = await bar.lineasDe(documentoId);
      const { documentoId: id } = await hacerEnLaCaja<{ documentoId: string }>(
        'devolver_el_documento',
        {
          documento_id: documentoId,
          que: 'partes',
          partes: [{ linea: lineas.findIndex((l) => l.nombre === nombre), cantidad }],
          motivo,
        },
      );
      return id;
    },
    haciendaDiceQueSi: (documentoId) => haciendaDice(documentoId, 'Correcto'),
    haciendaDiceQueNo: (documentoId) => haciendaDice(documentoId, 'Incorrecto', '1100', 'Dato mal'),
    async loQueLeeFogon(donde, quien = ROSA) {
      await comoDuena('update plataforma.fogon set encendido = true where unica');
      await comoDuena(
        `insert into plataforma.fogon_del_cliente (organizacion_id, encendido)
         select organizacion_id, true from estook.local where id = $1
         on conflict (organizacion_id) do update set encendido = true`,
        [local],
      );
      losDatos(
        await api.ejecutar(await api.entrar(quien), 'preguntar_a_fogon', {
          pregunta: '¿Cómo vamos?',
          donde,
        }),
      );
      return fogon.pedidas.at(-1)?.resumen ?? '';
    },
    async hay(nombre) {
      const [fila] = await comoDuena<{ cantidad: string }>(
        'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
        [producto[nombre]],
      );
      return Number(fila?.cantidad ?? 0);
    },
    async lineasDe(documentoId) {
      const [doc] = await comoDuena<{
        lineas: { nombre: string; importe: number; cantidad: number }[];
      }>('select lineas from facturacion.documento where id = $1', [documentoId]);
      return doc?.lineas ?? [];
    },
  };
  return bar;
}
