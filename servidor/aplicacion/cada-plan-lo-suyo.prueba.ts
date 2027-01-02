import { describe, expect, it } from 'vitest';
import { catalogo } from './catalogo.ts';
import type { Puertas } from './contrato.ts';
import { LO_QUE_LLEVA_GESTION } from './lo-que-lleva-gestion.ts';

/**
 * **S1 · Cada plan, lo suyo** (decisión 0147): cada operación de Estook TPV está decidida.
 *
 * Lo que se hace en un aparato ya lo cierra la puerta del pago sin Pro (0120). Esta prueba mira
 * lo de Estook TPV que se puede llamar **con la sesión de una persona, desde Estook**: o lleva
 * `deEstookTpv` y sin Pro se cierra, o está en la lista de lo que un local que deja Pro conserva,
 * con su motivo. Una operación nueva de Estook TPV que no esté en ninguno de los dos lados pone
 * esta prueba en rojo hasta que alguien lo decida.
 */

interface Operacion extends Puertas {
  readonly nombre: string;
  readonly exige?: string;
}

const TODAS: readonly Operacion[] = [
  ...Object.values(catalogo.consultas),
  ...Object.values(catalogo.comandos),
];

/** Los permisos de Estook TPV (Roles 1.12). `accion.conectar_tpv` es el TPV de otro: Esencial. */
const PERMISOS_DE_ESTOOK_TPV = new Set([
  'accion.tomar_nota',
  'accion.cocinar',
  'accion.quitar_de_cocina',
  'accion.vincular_aparatos',
  'accion.ajustes_del_tpv',
  'accion.abrir_el_cajon',
  'accion.alta_de_facturacion',
  'accion.factura_de_un_ticket',
  'accion.factura_a_mano',
  'accion.ver_documentos',
  'accion.devolver',
  'accion.corregir_datos',
  'accion.anular',
  'accion.llevar_la_caja',
  'accion.cobrar',
]);

/** Sin Pro, cerradas: montar, emitir algo nuevo o trabajar el servicio. */
const SE_CIERRAN = [
  // El alta de facturación, paso a paso, y quién factura (0126 a 0128).
  'comprobar_un_nif',
  'guardar_la_empresa',
  'usar_la_empresa',
  'contestar_donde_tributa',
  'poner_las_series',
  'dar_de_alta_en_verifacti',
  'firmar_en_linea',
  'el_modelo_para_firmar',
  'mandar_el_modelo_firmado',
  'elegir_la_modalidad',
  // Sin envío (0158): poner el certificado en la caja es montar la facturación.
  'poner_el_certificado_de_la_caja',
  'poner_pide_tu_factura',
  'dar_la_facturacion',
  'dar_un_permiso',
  // Un documento nuevo que no sale de un ticket ya cobrado.
  'hacer_factura_a_mano',
  'hacer_factura_de_senal',
  'imprimir_un_ticket_de_prueba',
  // El logo en el ticket (0280): es cómo salen los tickets de Estook TPV.
  'el_logo_del_ticket',
  'guardar_el_logo_del_ticket',
  'probar_el_logo_del_ticket',
  // La cocina en el servicio.
  'la_cocina',
  'tachar',
  'destachar',
  'todo_fuera',
  'recuperar',
  // El pedido cancelado por la plataforma, en rojo hasta su «OK, visto» (0193).
  'visto_el_pedido_cancelado',
  // Las reservas (la Ampliación 5 · 2, 0153), también en Servicio › Reservas: son de Pro, como el TPV.
  'las_reservas',
  'los_ajustes_de_reservas',
  // Los clientes de cada local (la Ampliación 5 · 3, 0153): van con las reservas, de Pro.
  'la_ficha_del_cliente',
  'los_clientes_del_local',
  'guardar_al_cliente',
  // Uber Eats (M29 · 1 · 2, 0183): conectarlo es montar el TPV para recibir sus pedidos.
  'empezar_a_conectar_uber',
  'conectar_la_tienda_de_uber',
  // Glovo desde Estook (0272): lo mismo.
  'conectar_glovo',
  'guardar_lo_de_glovo',
  // La pausa de la tienda online (0265): sus pedidos entran en Estook TPV.
  'pausar_la_tienda_online',
  'abrir_la_tienda_online',
].sort();

/**
 * Lo que un local que deja Pro **conserva** (0120: «no pierde nada»; 0147). Cada una, con su motivo.
 */
const SE_QUEDAN: Readonly<Record<string, string>> = {
  // Lo suyo: verlo y descargarlo, siempre.
  tickets_y_facturas: 'ver sus tickets y facturas',
  un_documento: 'ver un documento',
  el_documento_en_pdf: 'descargarlo',
  reimprimir_el_documento: 'una copia de lo ya emitido',
  mandar_el_documento: 'mandar por correo lo ya emitido',
  cierres_de_caja: 'ver sus cierres de caja',
  un_dia_de_caja: 'ver un día de caja',
  los_cobros: 'ver lo cobrado',
  el_z_en_pdf: 'descargar el Z',
  mi_facturacion: 'ver cómo estaba su alta',
  mirar_la_autorizacion: 'ver la autorización ante Hacienda',
  la_declaracion_responsable: 'la declaración de Estook, que es pública',
  la_declaracion_responsable_en_pdf: 'la misma, en PDF',
  quien_hace_que: 'ver quién facturaba',
  las_senales_del_cliente: 'ver las señales que cobró',
  lo_que_se_puede_facturar: 'ver qué tickets cobrados quedan por facturar',
  quitar_la_empresa: 'irse sin dejar la empresa a medias (0129)',
  // Sin envío (0158): lo firmado es suyo, y lo que pide Hacienda se contesta siempre (arts. 8 y 18).
  como_va_sin_envio: 'ver cómo va lo firmado en su caja',
  las_firmas_para_comprobar: 'comprobar las firmas de lo ya emitido',
  pedir_a_la_caja: 'contestar a Hacienda o descargar lo suyo (Orden HAC/1177/2024, arts. 8 y 18)',
  la_respuesta_de_la_caja: 'lo que contestó Hacienda, o su descarga',
  // Lo que la ley pide sobre lo ya cobrado (RD 1619/2012; lo investigado, A5 y A19).
  comprobar_al_cliente: 'el NIF del cliente que pide su factura',
  hacer_factura_de_tickets: 'la factura completa de un ticket ya cobrado (F3, A19)',
  marcar_cobrada: 'apuntar el cobro de una factura ya emitida',
  devolver_el_documento: 'devolver lo cobrado, con su rectificativa (A5)',
  corregir_los_datos: 'corregir un documento ya emitido (A5)',
  anular_el_documento: 'anular lo que nunca debió existir (0140)',
  corregir_lo_rechazado: 'corregir lo que rechaza Hacienda',
  // Vincular ya mira el plan por dentro (0120): sin Pro no sale ningún código.
  sacar_codigo_desde_estook: 'mira el plan por dentro (0120)',
  vincular_el_primer_aparato: 'mira el plan por dentro (0120)',
  // Un derecho del cliente que reservó (RGPD, art. 17): se cumple también sin Pro (5 · 3).
  borrar_al_cliente: 'borrar a un cliente que lo pide (RGPD, art. 17)',
  // Uber Eats (0183): ver si está conectado y soltar la tienda, para que la use otro programa.
  uber_eats_del_local: 'ver si Uber Eats está conectado',
  desconectar_uber: 'soltar su tienda de Uber para que la use otro programa',
  desconectar_glovo: 'dejar de recibir los pedidos de Glovo (0272)',
  // La comisión y el envase de cada plataforma (0190, la parte 2): salió de Carta › Canales, y lo que
  // deja cada plato en Estook la sigue usando aunque el local no tenga Pro.
  configurar_canal: 'la comisión de cada plataforma, que usa lo que deja cada plato (0190)',
};

/** Una operación de Estook TPV que se puede llamar con la sesión de una persona desde Estook. */
function esDeEstookTpvDesdeEstook(o: Operacion): boolean {
  if (o.sinSesion || o.soloAdmin || o.enElTpv === 'solo') return false;
  return o.exige !== undefined && PERMISOS_DE_ESTOOK_TPV.has(o.exige);
}

describe('S1 · Cada plan, lo suyo (0147)', () => {
  it('lo que se cierra sin Pro lleva la puerta, y nada más la lleva', () => {
    const conLaPuerta = TODAS.filter((o) => o.deEstookTpv === true)
      .map((o) => o.nombre)
      .sort();
    expect(conLaPuerta).toEqual(SE_CIERRAN);
  });

  it('cada operación de Estook TPV que se hace desde Estook está decidida', () => {
    const sinDecidir = TODAS.filter(esDeEstookTpvDesdeEstook)
      .map((o) => o.nombre)
      .filter((n) => !SE_CIERRAN.includes(n) && !(n in SE_QUEDAN));
    expect(sinDecidir).toEqual([]);
  });

  it('lo que se queda existe y no se cierra: no hay listas con nombres viejos', () => {
    const nombres = new Set(TODAS.map((o) => o.nombre));
    for (const n of [...SE_CIERRAN, ...Object.keys(SE_QUEDAN)])
      expect(nombres.has(n), n).toBe(true);
    for (const n of Object.keys(SE_QUEDAN)) {
      expect(TODAS.find((o) => o.nombre === n)?.deEstookTpv, n).toBeUndefined();
    }
  });
});

/** Lo que Gestión no lleva, además de Estook TPV (0227 y 0231). */
const NO_EN_GESTION = [
  'analizar_mi_zona',
  'cerrar_la_caja',
  'como_va_hoy',
  'configurar_canal',
  'de_que_se_compone',
  'el_delivery',
  'el_equilibrio_de_la_carta',
  'el_objetivo_de_alguien',
  'el_personal',
  'el_resumen',
  'el_resumen_en_pdf',
  'el_trimestre_en_un_fichero',
  'elegir_como_se_cierra',
  'emparejar_concepto',
  'empezar_el_cobro_con_tarjeta',
  'empezar_la_carta_en_uber',
  'empezar_la_tienda_online',
  'enviar_a_mi_gestoria',
  'guardar_la_regla_de_uber',
  'guardar_la_tienda_online',
  'guardar_mi_gestoria',
  'la_carta_en_uber',
  'la_carta_que_hay_en_uber',
  'la_desviacion_de_los_platos',
  'la_ficha_de_un_plato',
  'la_gestoria',
  'la_jornada',
  'las_horas_fuertes',
  'las_jornadas',
  'lo_que_necesita_atencion',
  'lo_que_queda',
  'lo_que_se_vende',
  'los_gastos_fijos',
  'los_objetivos_del_equipo',
  'los_platos',
  'mi_nota_en_google',
  'mi_objetivo',
  'mi_tienda_online',
  'mi_zona',
  'mirar_mi_nota_de_google',
  'mis_cierres',
  'pedidos_de_las_plataformas',
  'poner_el_objetivo_de_alguien',
  'poner_el_objetivo_de_todos',
  'poner_la_portada_de_la_tienda',
  'poner_los_gastos_fijos',
  'poner_platos_en_uber',
  'poner_platos_online',
  'poner_precio_online',
  'reabrir_la_jornada',
  'responder_resena_con_fogon',
  'subir_la_carta_a_uber',
  'un_cierre',
  'vendidos_sin_escandallo',
  'ventas_del_almacen',
];

describe('el plan de gestión (0231)', () => {
  /** Lo que ya cierran las puertas de Estook TPV, o no es de ningún restaurante. */
  const yaCerrada = (o: Operacion) =>
    o.deEstookTpv === true || o.enElTpv === 'solo' || o.soloAdmin === true;

  it('se cierra lo que no lleva, y nada más', () => {
    expect(
      TODAS.filter((o) => o.noEnGestion === true)
        .map((o) => o.nombre)
        .sort(),
    ).toEqual(NO_EN_GESTION);
  });

  it('cada operación está decidida: o la lleva, o se cierra', () => {
    const lleva = new Set(LO_QUE_LLEVA_GESTION);
    const sinDecidir = TODAS.filter((o) => !yaCerrada(o) && o.noEnGestion !== true)
      .map((o) => o.nombre)
      .filter((n) => !lleva.has(n));
    expect(
      sinDecidir,
      'decide si las lleva Gestión: lo-que-lleva-gestion.ts o noEnGestion',
    ).toEqual([]);
  });

  it('la lista no tiene nombres viejos ni nada cerrado', () => {
    const abiertas = new Set(
      TODAS.filter((o) => !yaCerrada(o) && o.noEnGestion !== true).map((o) => o.nombre),
    );
    expect(LO_QUE_LLEVA_GESTION.filter((n) => !abiertas.has(n))).toEqual([]);
  });
});
