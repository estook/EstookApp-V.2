/**
 * @estook/permisos · el vocabulario de permisos, compartido entre cliente y servidor.
 *
 * IMPORTANTE, y es lo que evita el peor error posible aqui:
 *
 *   **La matriz de que trae puesto cada rol NO vive en este paquete.** Vive en la
 *   base de datos, en `base-de-datos/migraciones/0004_matriz_de_roles.sql`, y
 *   tiene un unico dueno (regla 6: nunca se calcula lo mismo en dos sitios).
 *
 * Aqui solo estan los nombres de los permisos y los tres niveles. El servidor
 * calcula los niveles efectivos de quien pregunta y se los manda ya resueltos;
 * el cliente los lee para decidir que ensena.
 *
 * Y sobre todo: esconder un boton no es proteger nada (principio 7). Si el
 * servidor no manda un campo de coste, no hay nada que esconder. Esto sirve para
 * que la pantalla no ensene lo que no toca, no para vigilar la puerta.
 */

import type { Indicador, QueSeJuzga, TipoDeAviso } from '@estook/dominio';

export const NIVELES = ['sin_acceso', 'ver', 'ver_y_editar'] as const;
export type Nivel = (typeof NIVELES)[number];

/**
 * Las siete apps, mas el Panel, Fogon, Ajustes y la vista aparte de la gestoria. **Cuaderno se
 * quito el 11-nov-2026** (0146, migracion 0118): «con Calendario y Tablon lo cubrimos».
 */
export const PERMISOS_DE_APP = [
  'app.panel',
  'app.almacen',
  'app.escandallos',
  'app.carta',
  'app.calendario',
  'app.equipo',
  'app.servicio',
  'app.negocio',
  'app.fogon',
  'app.ajustes',
  'app.gestoria',
] as const;

/** Los datos que no todo el mundo puede ver. */
export const PERMISOS_DE_DATO = [
  'dato.precio_de_compra',
  'dato.coste_de_plato',
  'dato.coste_de_personal',
  'dato.ventas',
  'dato.facturacion',
  'dato.datos_del_equipo',
  'dato.cuadrante_completo',
  'dato.chat_directos',
] as const;

/** Lo que se puede ejecutar. */
export const PERMISOS_DE_ACCION = [
  'accion.fichar',
  'accion.registrar_merma',
  'accion.marcar_agotado',
  'accion.cerrar_recuento',
  'accion.publicar_carta',
  'accion.publicar_cuadrante',
  'accion.invitar_personas',
  'accion.conectar_tpv',
  'accion.poner_objetivos',
  'accion.exportar_contabilidad',
  'accion.gestionar_locales',
  'accion.catalogo_maestro',
  'accion.contratos_marco',
  // M7 · mandar un pedido compromete dinero del local. Prepararlo y recibir lo
  // que llega es de quien lleva Almacén; mandarlo, de quien tenga esto.
  'accion.enviar_pedidos',
  // M20A · la sala y la cocina (Roles 1.12, 0106): la sala toma nota y marcha; la
  // cocina tacha lo que sale y nunca marcha; y lo que ya está en cocina lo quita un jefe.
  'accion.tomar_nota',
  'accion.cocinar',
  'accion.quitar_de_cocina',
  // T1 · La puerta de Estook TPV (Roles 1.12, 0107): vincular aparatos (sacar su código,
  // cambiarlos, desvincularlos) y los Ajustes del TPV (el PIN y el bloqueo, de momento).
  'accion.vincular_aparatos',
  'accion.ajustes_del_tpv',
  // T5 · 1 (Roles 1.12, 0119): abrir el cajón sin una venta, con motivo; el jefe de sala y el
  // gerente. Queda quién y cuándo.
  'accion.abrir_el_cajon',
  // T6 · 1 (Roles 1.12, 0126): el alta de facturación del local, el gerente, la dirección y el
  // administrador de cuenta. La autorización ante Hacienda, además, solo su titular.
  'accion.alta_de_facturacion',
  // T6 · 2 · 2 · 1 (0137, Richi, 6-nov): hacer facturas no da acceso a lo fiscal. La de un ticket y
  // sus copias, también la sala; a mano, quien manda en ella; consultar todo, también la gestoría.
  'accion.factura_de_un_ticket',
  'accion.factura_a_mano',
  'accion.ver_documentos',
  // T6 · 2 · 2 · 2 (0140): cada corrección, con su permiso y su motivo.
  'accion.devolver',
  'accion.corregir_datos',
  'accion.anular',
  // R3 · 1 · La caja (0144): abrir, cerrar y «Cómo va»; y cobrar, toda la sala.
  'accion.llevar_la_caja',
  'accion.cobrar',
  // La Ampliación 4 · 2 (0153): las vacaciones de su gente, sin ver sueldos ni documentos.
  'accion.gestionar_vacaciones',
  // El APPCC (0236): hacer lo asignado, llevarlo entero y configurarlo. Quien no lleva nada
  // asignado no recibe el primero (`leerPermisos`), y así no ve el APPCC.
  'accion.apuntar_appcc',
  'accion.llevar_appcc',
  'accion.configurar_appcc',
] as const;

export const PERMISOS = [...PERMISOS_DE_APP, ...PERMISOS_DE_DATO, ...PERMISOS_DE_ACCION] as const;

export type Permiso = (typeof PERMISOS)[number];
export type PermisoDeApp = (typeof PERMISOS_DE_APP)[number];

/** Lo que el servidor manda: el nivel ya resuelto de cada permiso, para un local. */
export type PermisosResueltos = Readonly<Partial<Record<Permiso, Nivel>>>;

export function nivelDe(permisos: PermisosResueltos, permiso: Permiso): Nivel {
  return permisos[permiso] ?? 'sin_acceso';
}

export function puedeVer(permisos: PermisosResueltos, permiso: Permiso): boolean {
  return nivelDe(permisos, permiso) !== 'sin_acceso';
}

export function puedeEditar(permisos: PermisosResueltos, permiso: Permiso): boolean {
  return nivelDe(permisos, permiso) === 'ver_y_editar';
}

/**
 * Las apps que se le ensenan a quien pregunta, en el orden de la rueda.
 *
 * «Las apps que un rol no tiene no aparecen, la rueda se reparte entre las que
 * quedan y los sectores se agrandan.» No hay huecos ni candados: un cocinero no
 * usa «Estook con cosas ocultas», usa una aplicacion pensada para el.
 *
 * **De más importante a menos** (Richi, 28-dic; 0240): cómo va el negocio, el servicio y la gente, y
 * después lo demás. Vale en el menú, en la rueda, en el buscador y en los atajos.
 */
export const ORDEN_DE_LA_RUEDA = [
  'app.negocio',
  'app.servicio',
  'app.equipo',
  'app.almacen',
  'app.escandallos',
  'app.carta',
  'app.calendario',
] as const satisfies readonly PermisoDeApp[];

export function appsVisibles(permisos: PermisosResueltos): PermisoDeApp[] {
  return ORDEN_DE_LA_RUEDA.filter((app) => puedeVer(permisos, app));
}

export function esPermiso(valor: unknown): valor is Permiso {
  return typeof valor === 'string' && (PERMISOS as readonly string[]).includes(valor);
}

// ── M2 · el motor: el servidor no envia lo que el rol no puede ver ────────────

/**
 * «Viven en el servidor: **un rol sin costes no recibe los campos de precio**»
 * (Manifiesto). Y el documento de Roles lo remata: «el servidor no envia lo que
 * el rol no puede ver. Un cocinero no recibe un campo de coste, asi que no hay
 * nada que esconder en la interfaz».
 *
 * Esto es lo que lo hace verdad. Se declara que permiso protege cada campo, y la
 * respuesta sale ya sin ellos. Esconder un campo en la pantalla no es protegerlo
 * (regla 4): si viaja, alguien lo puede leer.
 */
export type CamposProtegidos<T> = Readonly<Partial<Record<keyof T, Permiso>>>;

/**
 * Quita de un objeto los campos cuyo permiso no llega a `ver`.
 *
 * No los pone a vacio ni a cero: **los quita**. Un campo con `null` sigue
 * diciendo que existe, y a veces eso ya es informacion de mas.
 */
export function recortar<T extends object>(
  dato: T,
  proteccion: CamposProtegidos<T>,
  permisos: PermisosResueltos,
): Partial<T> {
  const salida: Partial<T> = {};

  for (const clave of Object.keys(dato) as (keyof T)[]) {
    const exigido = proteccion[clave];
    if (exigido !== undefined && !puedeVer(permisos, exigido)) continue;
    salida[clave] = dato[clave];
  }

  return salida;
}

/** Lo mismo sobre una lista. Es el caso comun: una tabla de platos, un listado. */
export function recortarLista<T extends object>(
  datos: readonly T[],
  proteccion: CamposProtegidos<T>,
  permisos: PermisosResueltos,
): Partial<T>[] {
  return datos.map((dato) => recortar(dato, proteccion, permisos));
}

/**
 * Junta varios conjuntos de permisos quedandose con el mas amplio de cada uno.
 *
 * «Si alguien tiene dos roles sobre el mismo local, gana el mas amplio»
 * (Manifiesto). La base de datos ya lo resuelve al consultar; esto es para
 * cuando hay que hacerlo en memoria, y da exactamente lo mismo.
 */
export function elMasAmplio(...conjuntos: readonly PermisosResueltos[]): PermisosResueltos {
  const salida: Partial<Record<Permiso, Nivel>> = {};

  for (const conjunto of conjuntos) {
    for (const [permiso, nivel] of Object.entries(conjunto) as [Permiso, Nivel][]) {
      const actual = salida[permiso];
      if (actual === undefined || NIVELES.indexOf(nivel) > NIVELES.indexOf(actual)) {
        salida[permiso] = nivel;
      }
    }
  }

  return salida;
}

/**
 * Comprueba un permiso antes de ejecutar algo, y si no, dice cual falta.
 * Devuelve el codigo de error del catalogo, para que la API responda en cristiano.
 */
export function comprobarAccion(
  permisos: PermisosResueltos,
  permiso: Permiso,
): { readonly puede: true } | { readonly puede: false; readonly falta: Permiso } {
  return puedeEditar(permisos, permiso) ? { puede: true } : { puede: false, falta: permiso };
}

// ── M7 · el Panel vivo · lo que pide cada indicador (0039) ───────────────────

/**
 * Lo que hay que poder ver para tener cada indicador en el Panel.
 *
 * Vive aquí, y no en el servidor ni en el catálogo de widgets, porque **lo usan
 * los dos**: el catálogo no lo ofrece a quien no lo tiene, y la consulta lo vuelve
 * a comprobar (regla 26). Escrito dos veces, un día el catálogo ofrecería uno que
 * el servidor rechaza.
 *
 * Alguno pide dos: el food cost cruza lo vendido con lo que cuesta el género, y un
 * jefe de sala que ve las ventas pero no los precios de compra no puede tenerlo
 * sin que se le cuele el coste por la resta.
 */
export const LO_QUE_PIDE_EL_INDICADOR: Readonly<Record<Indicador, readonly Permiso[]>> = {
  ventas: ['dato.ventas'],
  'ticket-medio': ['dato.ventas'],
  'food-cost': ['dato.ventas', 'dato.precio_de_compra'],
  merma: ['app.almacen', 'dato.precio_de_compra'],
  compras: ['app.almacen', 'dato.precio_de_compra'],
  // Las horas son de cada uno: las tiene cualquiera que entre.
  'mis-horas': [],

  // ── V · las cifras de cada app (mejora 2) ─────────────────────────────────
  'valor-camara': ['app.almacen', 'dato.precio_de_compra'],
  // Cuántos productos, sin un euro: lo ve quien ve el inventario, igual que la
  // lista de atención de «Hoy».
  'bajo-minimo': ['app.almacen'],
  // Contar días no enseña dinero, pero la base solo deja leer los cierres con
  // `dato.ventas` (0029): pedir menos daría un cero que es mentira.
  cierres: ['dato.ventas'],
  // Las de la gente que llevas, que es lo que enseña Equipo · Resumen.
  'horas-equipo': ['app.equipo'],
  'coste-personal': ['app.equipo', 'dato.coste_de_personal'],
  retrasos: ['app.equipo'],
  incidencias: ['app.equipo'],
};

/**
 * Lo que pide cada cifra del semáforo de objetivos (entrega O, 0047).
 *
 * Es lo mismo que pide la cifra de la que sale, y **el coste primo, lo de las
 * dos**: quien no ve lo que cuesta el personal no puede ver el coste primo, porque
 * restándole el food cost lo tendría.
 */
export const LO_QUE_PIDE_EL_OBJETIVO: Readonly<Record<QueSeJuzga, readonly Permiso[]>> = {
  materia_prima: ['dato.ventas', 'dato.precio_de_compra'],
  personal: ['dato.ventas', 'app.equipo', 'dato.coste_de_personal'],
  coste_primo: ['dato.ventas', 'dato.precio_de_compra', 'app.equipo', 'dato.coste_de_personal'],
  merma: ['app.almacen', 'dato.precio_de_compra'],
  ventas_semanales: ['dato.ventas'],
};

export function puedeTenerElIndicador(
  tienePermiso: (permiso: Permiso) => boolean,
  indicador: Indicador,
): boolean {
  return LO_QUE_PIDE_EL_INDICADOR[indicador].every(tienePermiso);
}

/**
 * Lo que hay que tener para que te llegue cada aviso (entrega R, 0052).
 *
 * Es el mínimo: además, lo que hace el equipo solo le llega a quien está por
 * encima de quien lo hizo, y eso lo decide la base (`estook.quien_recibe`). Aquí se
 * usa también para que Ajustes → Avisos enseñe solo los que te pueden llegar.
 *
 * El de la merma y el de la subida llevan un importe, así que piden ver precios de
 * compra: sin él, el aviso colaría lo que la pantalla no enseña.
 */
export const LO_QUE_PIDE_EL_AVISO: Readonly<Record<TipoDeAviso, readonly Permiso[]>> = {
  'pedido.empezado': ['accion.enviar_pedidos'],
  // Este llega también a quien ayudó a rellenarlo, que puede no llevar las compras.
  'pedido.mandado': ['app.almacen'],
  'pedido.invitacion': ['app.almacen'],
  'pedido.listo': ['accion.enviar_pedidos'],
  'albaran.incidencias': ['accion.enviar_pedidos'],
  'precio.subida': ['accion.enviar_pedidos', 'dato.precio_de_compra'],
  'merma.grande': ['app.almacen', 'dato.precio_de_compra'],
  'carta.publicada': ['app.carta'],
  // El Tablón es de todo el equipo del local, como el corcho de la cocina.
  'tablon.nota': [],
  // ── R2 (0053) ──
  // «Mañana toca pedir», a quien lo manda: es quien prepara el pedido.
  'pedido.toca': ['accion.enviar_pedidos'],
  'almacen.bajo_minimo': ['app.almacen'],
  // Los informes y la nota en Google son de Negocio: quien lleva el local.
  'informe.dia': ['app.negocio'],
  'informe.semana': ['app.negocio'],
  'informe.mes': ['app.negocio'],
  'google.nota': ['app.negocio'],
  // ── H1 (0068) ──
  // Es del propio trabajador: le llega a él, sea quien sea, y a nadie más.
  'fichaje.corregido': [],
  // ── H2 (0069) ──
  // Su horario es suyo, como sus fichajes: le llega a cada uno el suyo.
  'horario.publicado': [],
  'horario.cambiado': [],
  // ── I (0070) ──
  // «Entras en cinco minutos», a quien ficha: es su turno.
  'turno.entras': ['accion.fichar'],
  // Lo que caduca, a quien lleva el almacén. El pedido que no llega, a quien lleva las compras y
  // puede reclamarlo: la cocina no ve los pedidos (0199, 23).
  'lote.caduca': ['app.almacen'],
  'pedido.no_llega': ['accion.enviar_pedidos'],
  // Un fichaje del aparato que no se ha podido apuntar, a quien lleva el equipo.
  'fichaje.sin_apuntar': ['app.equipo'],
  // Lo que te falta confirmar del chat es tuyo, como tu horario (C2 · 0075).
  'chat.confirmar': [],
  // ── M8 (0078) ──
  // Lo que toca contar y lo que alguien ha contado, a quien cierra el inventario.
  'inventario.toca': ['accion.cerrar_recuento'],
  'inventario.contado': ['accion.cerrar_recuento'],
  // Que lo vuelvas a contar, a quien lo contó: lleva el almacén.
  'inventario.recontar': ['app.almacen'],
  // ── M8, la segunda entrega (0079) ──
  // Lo que falta al cerrar va en euros: a quien cierra y ve precios de compra.
  'inventario.falta': ['accion.cerrar_recuento', 'dato.precio_de_compra'],
  // Al jefe de cocina y a quien lleva el local: quien ve lo que cuesta cada plato (0092).
  'plato.raya': ['app.escandallos', 'dato.coste_de_plato'],
  // A quien tiene Fogón y lleva el almacén: es quien puede arreglar lo que encuentra (0098).
  'fogon.revision': ['app.fogon', 'app.almacen'],
  // A quien lleva la facturación: es quien puede corregirlo (0137).
  'documento.rechazado': ['accion.alta_de_facturacion'],
  // Al gerente (E3, 0152): quien lleva los Ajustes del TPV y ve las ventas. Gerente, area manager y
  // dirección; no el jefe de sala, que es quien cierra.
  'caja.descuadre': ['accion.ajustes_del_tpv', 'dato.ventas'],
  // La nómina es de la propia persona (0153): le llega a ella, y a nadie más.
  'nomina.subida': [],
  // Las vacaciones (0153): las pedidas, a quien las gestiona; la respuesta, a la persona.
  'vacaciones.pedidas': ['accion.gestionar_vacaciones'],
  'vacaciones.respondidas': [],
  // El calendario del equipo (0153): a quien le toca por sus roles (lo mira el reloj), y la nota,
  // a quien la apuntó.
  'calendario.recordatorio': ['app.calendario'],
  'calendario.nota': [],
  // A quien lleva el plan y la facturación de la cuenta: es quien da de alta el cobro (0161).
  'tarjeta.alta': ['dato.facturacion'],
  // La caja de otro día (0170): al mismo que el descuadre, el gerente que lleva el TPV y ve las ventas.
  'caja.otro_dia': ['accion.ajustes_del_tpv', 'dato.ventas'],
  // El APPCC (0236): un problema, a quien lo lleva; si pasa un día sin resolver, a quien lleva el local.
  'appcc.problema': ['accion.llevar_appcc'],
  'appcc.sin_resolver': ['accion.configurar_appcc'],
  // Lo que empezó cada uno (0238): a él, y a nadie más.
  'appcc.tiempo': ['accion.apuntar_appcc'],
  // Un papel que caduca (0239): a quien lleva el APPCC, que es quien los guarda.
  'appcc.papel': ['accion.llevar_appcc'],
  // Un pedido online que nadie acepta (0265): al gerente que lleva el TPV, no a cada camarero que libra.
  'pedido_online.espera': ['accion.ajustes_del_tpv'],
  // Uber Eats se ha desconectado (0272): a quien puede volver a conectarlo.
  'uber.desconectado': ['accion.ajustes_del_tpv'],
};

export function puedeRecibirElAviso(
  tienePermiso: (permiso: Permiso) => boolean,
  tipo: TipoDeAviso,
): boolean {
  return LO_QUE_PIDE_EL_AVISO[tipo].every(tienePermiso);
}
