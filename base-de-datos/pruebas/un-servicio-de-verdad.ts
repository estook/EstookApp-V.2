import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import type { BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, type ApiDePrueba } from './despachador.ts';
import { HOY, MANANA } from './el-barrido.ts';
import { masDias } from '@estook/dominio';
import { servirLaMesa } from './la-mesa-servida.ts';

/**
 * **Un local con un servicio de verdad dentro** (la Auditoría 3, M2): lo que la víctima del barrido no
 * llegaba a tener —platos pedidos, cobros con su ticket, una devolución, reservas con mesa, la lista de
 * espera, un cliente con sus alergias, una foto y una nómina en el almacén de ficheros—, para que se
 * ataque también eso.
 *
 * La API tiene que ir montada con Verifacti de mentira y un almacén en memoria.
 */

/** Un PDF pequeño, que el servidor acepta como nómina. */
const UN_PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(300, 32)]).toString('base64');
/** Una foto que el servidor acepta como JPEG. */
const UN_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]).toString('base64');

export interface UnaCaja {
  readonly local: string;
  readonly llave: string;
  /** Entra con el PIN de esa persona en la caja y devuelve el token del aparato. */
  enLaCaja(correo: string): Promise<string>;
}

export interface ElServicio extends UnaCaja {
  readonly llaveDelComandero: string;
  /** Datos que no se repiten en ningún otro sitio, para buscarlos en lo que contesta la API. */
  readonly huellas: { readonly cliente: string; readonly dni: string };
}

let tokenDelAdmin: string | null = null;

async function elAdmin(api: ApiDePrueba): Promise<string> {
  if (tokenDelAdmin) return tokenDelAdmin;
  const admin = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  tokenDelAdmin = admin.token;
  return admin.token;
}

/**
 * Lo mínimo para trabajar en Estook TPV: la cuenta de la casa (Pro), la empresa de pruebas de la
 * facturación, sus series, una caja vinculada y abierta.
 */
export async function montarUnaCaja(
  api: ApiDePrueba,
  base: BaseDePrueba,
  donde: { readonly local: string; readonly quien: string; readonly series: string },
): Promise<UnaCaja> {
  const local = await base.localPorCodigo(donde.local);
  await base.bd.query(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true, estado = 'activa'`,
    [local],
  );
  losDatos(
    await api.ejecutar(await elAdmin(api), 'admin_poner_la_empresa_de_pruebas', {
      local_id: local,
    }),
  );
  const sesion = await api.entrar(donde.quien);
  losDatos(await api.ejecutar(sesion, 'cambiar_de_contexto', { local_id: local }));
  losDatos(
    await api.ejecutar(sesion, 'poner_las_series', {
      ticket: `T-${donde.series}`,
      factura: `F-${donde.series}`,
      rectificativa: `R-${donde.series}`,
      otro_programa: false,
    }),
  );
  const llave = losDatos<{ llave: string }>(
    await api.ejecutar(sesion, 'vincular_el_primer_aparato', {
      local_id: local,
      funcion: 'caja',
      nombre: `Caja de ${donde.series}`,
      cajon_nuevo: `Cajón de ${donde.series}`,
    }),
  ).llave;
  const enLaCaja = async (correo: string) =>
    tokenDelAparato(
      losDatos<{ turno: string }>(
        await entrarFichando(api, llave, base.pinDe(correo, donde.local), llave),
      ).turno,
      llave,
    );
  losDatos(
    await api.ejecutar(await enLaCaja(donde.quien), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
  return { local, llave, enLaCaja };
}

/**
 * Un servicio entero en el local: la caja abierta con 150 €, la mesa 1 cobrada en efectivo (con su
 * ticket) y una caña devuelta, la mesa 2 pedida y en cocina, una reserva para mañana con su cliente
 * (VIP, alérgico a los frutos de cáscara y con su nota), uno en espera, la ficha y la nómina de un
 * trabajador, y la foto de un plato.
 */
export async function montarUnServicio(
  api: ApiDePrueba,
  base: BaseDePrueba,
  donde: {
    readonly local: string;
    readonly gerente: string;
    /** Quien sirve las mesas, con su PIN en la caja. */
    readonly sala: string;
    /** De quien son la ficha y la nómina (la gerente le manda). */
    readonly trabajador: string;
    readonly series: string;
  },
): Promise<ElServicio> {
  const caja = await montarUnaCaja(api, base, {
    local: donde.local,
    quien: donde.gerente,
    series: donde.series,
  });
  const gerente = await caja.enLaCaja(donde.gerente);
  const huellas = {
    cliente: `Cliente ${donde.series} de la auditoría`,
    dni: donde.series === 'BC' ? '87654321X' : '11111111H',
  };

  // Un comandero, vinculado con su código desde la caja.
  const { codigo } = losDatos<{ codigo: string }>(
    await api.ejecutar(gerente, 'sacar_codigo_para_vincular', {
      funcion: 'comandero',
      nombre: `Comandero de ${donde.series}`,
    }),
  );
  const llaveDelComandero = losDatos<{ llave: string }>(
    await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
  ).llave;

  // La carta: una hamburguesa con su escandallo y su foto, y una caña.
  const sesion = await api.entrar(donde.gerente);
  losDatos(await api.ejecutar(sesion, 'cambiar_de_contexto', { local_id: caja.local }));
  const carne = losDatos<{ productoId: string }>(
    await api.ejecutar(sesion, 'crear_producto', {
      nombre: `Carne de ${donde.series}`,
      formato: 'Kilo',
      factor: 1000,
      unidad_de_uso: 'g',
      precio_centimos: 1200,
      cantidad_inicial: 5000,
    }),
  ).productoId;
  const { seccionId } = losDatos<{ seccionId: string }>(
    await api.ejecutar(sesion, 'crear_seccion', { nombre: `La carta de ${donde.series}` }),
  );
  const [hamburguesa, cana] = losDatos<{ creados: { platoId: string }[] }>(
    await api.ejecutar(sesion, 'crear_platos', {
      seccion_id: seccionId,
      platos: [
        { nombre: `Hamburguesa de ${donde.series}`, precio_centimos: 1200 },
        { nombre: `Caña de ${donde.series}`, precio_centimos: 250 },
      ],
    }),
  ).creados.map((c) => c.platoId);
  losDatos(
    await api.ejecutar(sesion, 'guardar_ficha', {
      plato_id: hamburguesa,
      version: 0,
      lineas: [{ producto_id: carne, cantidad: 180, unidad: 'g' }],
      pasos: [],
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'poner_foto_de_plato', {
      plato_id: hamburguesa,
      tipo: 'image/jpeg',
      foto: UN_JPG,
      miniatura: UN_JPG,
    }),
  );

  // La ficha del trabajador, con su DNI, y su nómina de octubre en el almacén.
  const trabajador = await base.personaPorCorreo(donde.trabajador);
  losDatos(
    await api.ejecutar(sesion, 'guardar_la_ficha_del_trabajador', {
      persona_id: trabajador,
      origen: 'a_mano',
      laboral: {
        incorporacion: '2024-03-12',
        contrato: 'indefinido',
        jornada: 'completa',
        horas_semanales: 40,
        categoria: 'Camarera',
        convenio: null,
        vacaciones_al_ano: 30,
        vacaciones_en: 'naturales',
        pendientes_anteriores: 0,
      },
      privada: {
        dni: huellas.dni,
        telefono: null,
        domicilio: null,
        sueldo_centimos: 178_000,
        sueldo_es: null,
        sueldo_cada: null,
        pagas: null,
      },
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'guardar_una_nomina', {
      persona_id: trabajador,
      mes: '2026-10',
      fichero: { mime: 'application/pdf', base64: UN_PDF },
      bruto_centimos: 178_000,
      neto_centimos: 151_234,
    }),
  );
  // Lo último de Equipo (0204; la auditoría a fondo, punto 0.5): un día fichado, unas vacaciones suyas y
  // que «no lleva nómina», para que se ataquen también.
  const ayer = masDias(HOY, -1);
  losDatos(
    await api.ejecutar(sesion, 'apuntar_fichaje_que_falta', {
      persona_id: trabajador,
      entro_en: `${ayer}T10:00:00.000Z`,
      salio_en: `${ayer}T16:17:00.000Z`,
      motivo: 'Se olvidó de fichar',
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'pedir_vacaciones', {
      persona_id: trabajador,
      desde: masDias(HOY, 1),
      hasta: masDias(HOY, 5),
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'poner_quien_lleva_nomina', {
      persona_id: trabajador,
      lleva: false,
    }),
  );
  // El APPCC (0237): su plan, una nevera que no está bien y lo que se hizo, para que se ataquen también.
  losDatos(
    await api.ejecutar(sesion, 'aprobar_el_appcc', {
      forma: 'completo',
      apunta_temperaturas: true,
      hace: ['freir'],
      abre_a: '08:00',
      cierra_a: '23:30',
      no_abre_los: [],
      equipos: [
        { nombre: `Nevera de ${donde.series}`, sitio: 'cocina', guarda: ['carne'], limite: 4 },
      ],
      zonas: [{ nombre: `Suelo de ${donde.series}`, cada: 'dia', persona_id: trabajador }],
      freidoras: [{ nombre: `Freidora de ${donde.series}` }],
      encargados: [{ persona_id: trabajador, que: 'abrir' }],
    }),
  );
  const { equipos } = losDatos<{ equipos: { id: string }[] }>(
    await api.consultar(sesion, 'appcc_de_hoy'),
  );
  const problemaId = crypto.randomUUID();
  losDatos(
    await api.ejecutar(sesion, 'apuntar_en_el_appcc', {
      cosas: [
        { que: 'temperatura', equipo_id: equipos[0]?.id, grados: 9, problema_id: problemaId },
      ],
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'lo_que_se_hizo_en_el_appcc', {
      problema_id: problemaId,
      causa: `La puerta de ${donde.series}`,
      comida: 'otra_camara',
    }),
  );
  // Y la cocina (0238): su freidora, algo enfriando y una etiqueta.
  const { cocina } = losDatos<{ cocina: { freidoras: { id: string }[] } | null }>(
    await api.consultar(sesion, 'appcc_de_hoy'),
  );
  losDatos(
    await api.ejecutar(sesion, 'apuntar_en_el_appcc', {
      cosas: [{ que: 'aceite', freidora_id: cocina?.freidoras[0]?.id, aceite: 'cambiado' }],
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'empezar_un_proceso_del_appcc', {
      id: crypto.randomUUID(),
      que: 'enfriar',
      nombre: `Fondo de ${donde.series}`,
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'etiquetar_en_el_appcc', {
      id: crypto.randomUUID(),
      tipo: 'elaborado',
      nombre: `Croquetas de ${donde.series}`,
      codigo: 'CR-1',
      dias: 2,
      pegatinas: 1,
    }),
  );
  losDatos(await api.ejecutar(sesion, 'poner_el_appcc_en_esta_tablet', {}));
  // Y Sanidad (0239): un papel del local, la formación de alguien, una instrucción leída y un lote que se retira.
  for (const papel of [
    { que: 'plagas', de: `Plagas de ${donde.series}` },
    { que: 'formacion', persona_id: trabajador },
  ]) {
    losDatos(
      await api.ejecutar(sesion, 'guardar_papel_del_appcc', {
        id: crypto.randomUUID(),
        fecha: masDias(HOY, -2),
        ...papel,
      }),
    );
  }
  losDatos(
    await api.ejecutar(sesion, 'he_leido_la_instruccion', { instruccion: 'lavarse_las_manos' }),
  );
  const { proveedorId: quienLoTrajo } = losDatos<{ proveedorId: string }>(
    await api.ejecutar(sesion, 'crear_proveedor', { nombre: `Lonja de ${donde.series}` }),
  );
  const { productoId: loQueSeRetira } = losDatos<{ productoId: string }>(
    await api.ejecutar(sesion, 'crear_producto', {
      nombre: `Merluza de ${donde.series}`,
      formato: 'Kilo',
      factor: 1,
      unidad_de_uso: 'kg',
    }),
  );
  losDatos(
    await api.ejecutar(sesion, 'recibir_albaran', {
      proveedor_id: quienLoTrajo,
      lineas: [
        {
          producto_id: loQueSeRetira,
          formatos: 4,
          precio_centimos: 1200,
          lote: `L-${donde.series}`,
          caduca_el: masDias(HOY, 5),
        },
      ],
    }),
  );
  const { lotes } = losDatos<{ lotes: { id: string }[] }>(
    await api.consultar(sesion, 'appcc_buscar_un_lote', { texto: `L-${donde.series}` }),
  );
  losDatos(
    await api.ejecutar(sesion, 'retirar_un_producto', {
      id: crypto.randomUUID(),
      lotes: lotes.map((l) => l.id),
      aviso: 'proveedor',
    }),
  );
  // La sala: tres mesas.
  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(gerente, 'crear_zona_de_sala', { nombre: `Salón de ${donde.series}` }),
  );
  const mesas: string[] = [];
  for (const [nombre, x] of [
    ['1', 100],
    ['2', 250],
    ['3', 400],
  ] as const) {
    const { mesaId } = losDatos<{ mesaId: string }>(
      await api.ejecutar(gerente, 'crear_mesa', { zona_id: zonaId, nombre, x, y: 200 }),
    );
    losDatos(await api.ejecutar(gerente, 'cambiar_mesa', { mesa_id: mesaId, plazas: 4 }));
    mesas.push(mesaId);
  }

  // La mesa 1: pedida, mandada, cobrada en efectivo; y se devuelve una caña.
  // En una caja entra una persona a la vez: quien teclea su PIN echa a la anterior.
  let camarero = await caja.enLaCaja(donde.sala);
  const mesa1 = crypto.randomUUID();
  losDatos(
    await api.ejecutar(camarero, 'abrir_mesa', {
      cuenta_id: mesa1,
      mesa_id: mesas[0],
      personas: 2,
    }),
  );
  losDatos(
    await api.ejecutar(camarero, 'pedir', {
      cuenta_id: mesa1,
      platos: [
        { id: crypto.randomUUID(), plato_id: hamburguesa, pase: 1, cantidad: 2 },
        { id: crypto.randomUUID(), plato_id: cana, pase: 1, cantidad: 2 },
      ],
    }),
  );
  losDatos(await api.ejecutar(camarero, 'mandar_a_cocina', { cuenta_id: mesa1 }));
  // Han comido; se cobra y la mesa queda libre (0170: solo si se pide y está todo servido).
  await servirLaMesa(base, mesa1);
  const { documentoId } = losDatos<{ documentoId: string }>(
    await api.ejecutar(camarero, 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: mesa1,
      que: 'toda',
      importe: 2900,
      liberar: true,
      pagos: [{ forma: 'efectivo', importe: 2900, entregado: 5000 }],
      propina: 100,
    }),
  );
  const [ticket] = (
    await base.bd.query<{ lineas: { nombre: string }[] }>(
      `select lineas from facturacion.documento where id = $1`,
      [documentoId],
    )
  ).rows;
  losDatos(
    await api.ejecutar(await caja.enLaCaja(donde.gerente), 'devolver_el_documento', {
      documento_id: documentoId,
      que: 'partes',
      partes: [
        {
          linea: (ticket?.lineas ?? []).findIndex((l) => l.nombre.startsWith('Caña')),
          cantidad: 1,
        },
      ],
      motivo: 'de_mas',
    }),
  );

  // La mesa 2: pedida y en cocina, sin cobrar.
  camarero = await caja.enLaCaja(donde.sala);
  const mesa2 = crypto.randomUUID();
  losDatos(
    await api.ejecutar(camarero, 'abrir_mesa', {
      cuenta_id: mesa2,
      mesa_id: mesas[1],
      personas: 3,
    }),
  );
  losDatos(
    await api.ejecutar(camarero, 'pedir', {
      cuenta_id: mesa2,
      platos: [{ id: crypto.randomUUID(), plato_id: hamburguesa, pase: 1 }],
    }),
  );
  losDatos(await api.ejecutar(camarero, 'mandar_a_cocina', { cuenta_id: mesa2 }));

  // Las reservas: encendidas, una para mañana con su cliente, y uno en espera.
  losDatos(
    await api.ejecutar(await caja.enLaCaja(donde.gerente), 'guardar_ajustes_de_reservas', {
      encendidas: true,
      servicios: [{ nombre: 'Cena', desde: '20:00', hasta: '23:30' }],
      duraciones: [90, 105, 120, 150],
      tope_por_cuarto: null,
      liberar_tras: 15,
    }),
  );
  camarero = await caja.enLaCaja(donde.sala);
  losDatos(
    await api.ejecutar(camarero, 'poner_reserva', {
      id: crypto.randomUUID(),
      dia: MANANA,
      hora: '21:00',
      comensales: 2,
      nombre: huellas.cliente,
      telefono: donde.series === 'BC' ? '600 123 456' : '611 222 333',
    }),
  );
  const [cliente] = (
    await base.bd.query<{ id: string }>(
      `select id::text as id from estook.cliente_del_local where local_id = $1 and nombre = $2`,
      [caja.local, huellas.cliente],
    )
  ).rows;
  losDatos(
    await api.ejecutar(camarero, 'guardar_al_cliente', {
      cliente_id: cliente?.id,
      vip: true,
      alergenos: ['frutos_de_cascara'],
      nota: 'Trona',
    }),
  );
  losDatos(
    await api.ejecutar(camarero, 'poner_en_espera', {
      id: crypto.randomUUID(),
      nombre: `Espera de ${donde.series}`,
      comensales: 4,
      telefono: '633 444 555',
    }),
  );

  return { ...caja, llaveDelComandero, huellas };
}
