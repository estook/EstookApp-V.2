import { puedeEditar, puedeVer, type PermisosResueltos } from '@estook/permisos';
import { sinAcentos } from '@estook/dominio';

/**
 * Las secciones de Ajustes, y lo que hay en cada una (entrega V, mejora 7).
 *
 * «En Ajustes pones todo en cascada, en vez de por secciones o desplegables. Que
 *  vaya por ramas.» Eran catorce tarjetas una debajo de otra, y quien entraba a
 *  cambiar el tema tenía que pasar por el IVA de sus precios para encontrarlo.
 *
 * Son cinco, porque **no es lo mismo el aparato, la persona, el local y la
 * organización**, y mezclarlo es donde se equivoca quien lleva tres locales: el
 * tema es de esta tablet, la contraseña es tuya, el logo es del local y el doble
 * factor obligatorio es de todo el negocio.
 *
 * **Este fichero es el único que sabe qué ajustes hay y dónde viven.** Lo leen la
 * pantalla, su buscador y el buscador universal: un ajuste nuevo se escribe aquí
 * una vez y aparece en los tres (regla 6).
 */

export type IdDeSeccion =
  | 'aparato'
  | 'cuenta'
  | 'avisos'
  | 'local'
  | 'conexiones'
  | 'facturacion'
  | 'cobro-con-tarjeta'
  | 'suscripcion'
  | 'organizacion';

export interface Seccion {
  readonly id: IdDeSeccion;
  readonly nombre: string;
  /** Qué hay dentro, en una línea: lo que se lee en la lista antes de entrar. */
  readonly queHay: string;
}

export const SECCIONES: readonly Seccion[] = [
  // «Pantalla» (la Ampliación, 0153, arreglo 3.1): antes «Este aparato»; es como lo llaman el
  // iPhone y Android, y dentro va el tema y la letra.
  { id: 'aparato', nombre: 'Pantalla', queHay: 'Tema, letra y modo cocina' },
  { id: 'cuenta', nombre: 'Mi cuenta', queHay: 'Contraseña, PIN, idioma y ayuda' },
  // Los avisos son de cada uno, como la cuenta: qué te llega y si también al correo (0052).
  { id: 'avisos', nombre: 'Avisos', queHay: 'Notificaciones, este móvil y cuándo suena' },
  {
    id: 'local',
    nombre: 'Tu local',
    queHay: 'Datos, marca, dónde está, fichar, objetivos, carta, menús y precios',
  },
  { id: 'conexiones', nombre: 'Conexiones', queHay: 'Cómo entran tus ventas' },
  // T6 · 1 (0126): el alta de facturación del local, con Hacienda y Verifacti.
  { id: 'facturacion', nombre: 'Facturación', queHay: 'Tickets, facturas y Hacienda' },
  // Estook Pay · 2 · 1 (0161): cobrar con tarjeta con el teléfono. Solo para quien puede
  // empezarlo o ya lo empezó: a nadie más se le ofrece hasta acabar Pay · 2 y el piloto.
  {
    id: 'cobro-con-tarjeta',
    nombre: 'Cobro con tarjeta',
    queHay: 'Cobra con tarjeta con tu teléfono Android',
  },
  // La suscripción, a mano de quien la paga (Richi, 25-sep · 0048).
  { id: 'suscripcion', nombre: 'Suscripción', queHay: 'Plan, tarjeta, facturas y renovación' },
  { id: 'organizacion', nombre: 'Organización', queHay: 'El nombre y la seguridad del negocio' },
];

export interface Ajuste {
  /** El ancla dentro de su sección: `/ajustes/aparato#tema`. */
  readonly id: string;
  readonly seccion: IdDeSeccion;
  readonly nombre: string;
  /**
   * Lo que la gente escribe de verdad para encontrarlo: «clave» y no
   * «credencial», «oscuro» y no «tema». Sin esto, buscar «IVA» no encontraría
   * «Tus precios de compra».
   */
  readonly palabras: string;
}

export const AJUSTES: readonly Ajuste[] = [
  {
    id: 'tamano-de-letra',
    seccion: 'aparato',
    nombre: 'Tamaño de letra',
    palabras: 'letra grande pequeña tamaño leer ver',
  },
  {
    id: 'tema',
    seccion: 'aparato',
    nombre: 'Tema claro u oscuro',
    palabras: 'tema modo oscuro claro noche colores sistema',
  },
  {
    id: 'modo-cocina',
    seccion: 'aparato',
    nombre: 'Modo cocina',
    palabras: 'cocina guantes botones grandes contraste tablet pase',
  },
  {
    id: 'mi-acceso',
    seccion: 'cuenta',
    nombre: 'Contraseña, PIN y doble factor',
    palabras: 'contraseña clave pin doble segundo factor sesiones seguridad acceso',
  },
  { id: 'idioma', seccion: 'cuenta', nombre: 'Idioma', palabras: 'idioma lengua' },
  {
    id: 'ayuda',
    seccion: 'cuenta',
    nombre: 'Escribir a Estook',
    palabras: 'ayuda soporte contacto correo email duda problema escribir estook info',
  },
  {
    id: 'salir',
    seccion: 'cuenta',
    nombre: 'Salir de este aparato',
    palabras: 'salir cerrar sesión desconectar',
  },
  {
    id: 'mis-avisos',
    seccion: 'avisos',
    nombre: 'Qué avisos te llegan',
    palabras: 'avisos notificaciones campana correo email alertas silenciar apagar',
  },
  {
    id: 'subida-de-precio',
    seccion: 'avisos',
    nombre: 'Desde cuánto avisa una subida de precio',
    palabras: 'precio subida alerta proveedor porcentaje sube caro',
  },
  {
    id: 'datos-del-local',
    seccion: 'local',
    nombre: 'Nombre, dirección y teléfono del local',
    palabras:
      'nombre local dirección calle teléfono código postal población provincia hora corte cierre editar cambiar',
  },
  { id: 'tu-marca', seccion: 'local', nombre: 'Logo y color', palabras: 'logo marca color imagen' },
  {
    id: 'donde-esta-el-local',
    seccion: 'local',
    nombre: 'Marcar a mano el punto exacto del local',
    palabras: 'ubicación gps dirección fichar metros punto mano mapa',
  },
  {
    id: 'llegar-tarde',
    seccion: 'local',
    nombre: 'Cuándo es llegar tarde',
    palabras: 'retraso tarde margen minutos fichaje',
  },
  // H1 (0068): la pausa de descanso. El aparato para fichar se vincula en Estook TPV
  // desde T1 (0107), como los demás aparatos del local.
  {
    id: 'pausas',
    seccion: 'local',
    nombre: 'Las pausas de descanso',
    palabras: 'pausa descanso bocadillo convenio cuenta trabajo fichar horas',
  },
  // «Tu sala» salió de aquí en T2 (0110): el plano se dibuja en Estook TPV, a ojo.
  {
    id: 'objetivos',
    seccion: 'local',
    nombre: 'Tus objetivos',
    palabras: 'objetivos food cost coste materia prima personal merma ventas semáforo porcentaje',
  },
  {
    id: 'tu-carta',
    seccion: 'local',
    nombre: 'Tus menús, y dónde está el QR de tu carta',
    palabras: 'qr carta código mesa imprimir cartel menú menús del día dirección subir pdf fotos',
  },
  {
    id: 'precios-de-compra',
    seccion: 'local',
    nombre: 'Precios de compra con o sin IVA',
    palabras: 'iva precios compra impuestos',
  },
  {
    id: 'tus-ventas',
    seccion: 'conexiones',
    nombre: 'Cómo entran tus ventas',
    palabras: 'ventas tpv caja conectar a mano',
  },
  {
    id: 'google',
    seccion: 'local',
    nombre: 'Dónde está tu local y Google',
    palabras: 'google maps reseñas horario ficha valoración ubicación dirección business',
  },
  {
    id: 'facturacion',
    seccion: 'facturacion',
    nombre: 'Facturación: el alta, las series y Hacienda',
    palabras:
      'facturación factura facturas ticket tickets hacienda verifactu verifacti nif cif series autorización declaración responsable aeat',
  },
  {
    id: 'cobro-con-tarjeta',
    seccion: 'cobro-con-tarjeta',
    nombre: 'Cobrar con tarjeta con el teléfono',
    palabras: 'tarjeta cobrar cobro datáfono datafono nfc android contactless pay móvil teléfono',
  },
  {
    id: 'suscripcion',
    seccion: 'suscripcion',
    nombre: 'Tu suscripción',
    palabras:
      'suscripción plan pago pagar tarjeta factura facturas cancelar renovar cuota precio prueba baja pausa',
  },
  {
    id: 'nombre-del-negocio',
    seccion: 'organizacion',
    nombre: 'El nombre del negocio',
    palabras: 'nombre negocio organización empresa grupo cambiar',
  },
  {
    id: 'acceso-de-la-organizacion',
    seccion: 'organizacion',
    nombre: 'Doble factor para todos y correo de recuperación',
    palabras: 'organización negocio doble factor obligatorio recuperación correo',
  },
];

/** Lo mínimo de la sesión que hace falta para saber qué secciones ve alguien. */
export interface QuienMira {
  readonly permisos: PermisosResueltos;
  readonly tieneLocal: boolean;
  readonly tieneOrganizacion: boolean;
  /** Si lleva la suscripción (`quien_soy` → `cuenta.laLlevo`): es de la organización. */
  readonly llevaLaSuscripcion?: boolean;
  /** Si tiene un puesto de toda la organización (`quien_soy` → `organizacion.alcance`, 0137). */
  readonly deTodaLaOrganizacion?: boolean;
  /** Si `mi_cobro_con_tarjeta` dice que puede empezarlo o ya lo empezó (0161). */
  readonly veElCobroConTarjeta?: boolean;
  /**
   * El plan de gestión (0232): sin conexiones de ventas, y la facturación solo si ya se dio de alta con
   * otro plan, que sus documentos y sus papeles siguen siendo suyos.
   */
  readonly enGestion?: boolean;
  readonly conFacturacion?: boolean;
}

/**
 * Las secciones que ve una persona, **con los mismos permisos que cada tarjeta**.
 *
 * Si una sección saliera en la lista y dentro no hubiera nada, sería la pestaña
 * muerta de B5 otra vez. Por eso se pide aquí lo mismo que pide la tarjeta:
 * llevar el local es `editar` en Ajustes; los precios, además, editar el precio de
 * compra y ver Almacén.
 */
export function seccionesQueVe({
  permisos,
  tieneLocal,
  tieneOrganizacion,
  llevaLaSuscripcion = false,
  deTodaLaOrganizacion = false,
  veElCobroConTarjeta = false,
  enGestion = false,
  conFacturacion = false,
}: QuienMira): readonly Seccion[] {
  const llevaElLocal = tieneLocal && puedeEditar(permisos, 'app.ajustes');
  return SECCIONES.filter((seccion) => {
    if (seccion.id === 'aparato' || seccion.id === 'cuenta') return true;
    // Los avisos llegan a cualquiera que esté en un local: el Tablón es de todos.
    if (seccion.id === 'avisos') return tieneLocal;
    // «Tu marca» la ve cualquiera con local, igual que antes.
    if (seccion.id === 'local') return tieneLocal;
    if (seccion.id === 'conexiones') return llevaElLocal && !enGestion;
    // La facturación, quien puede hacer el alta en este local (Roles 1.12, 0126).
    if (seccion.id === 'facturacion') {
      return llevaLaFacturacion(permisos, tieneLocal) && (!enGestion || conFacturacion);
    }
    // El cobro con tarjeta, quien lleva la suscripción en un local, si se le ofrece (0161).
    if (seccion.id === 'cobro-con-tarjeta') {
      return tieneLocal && llevaLaSuscripcion && veElCobroConTarjeta;
    }
    // La suscripción, quien lleva la facturación: lo mismo que pide `mi_suscripcion`, y
    // de la organización, que en la vista de cadena no hay local del que sacarlo.
    if (seccion.id === 'suscripcion') return tieneOrganizacion && llevaLaSuscripcion;
    // Organización (el nombre y el doble factor de todos), quien la lleva entera (la Auditoría 3, 0137).
    return tieneOrganizacion && deTodaLaOrganizacion && puedeEditar(permisos, 'app.ajustes');
  });
}

/** Si alguien hace el alta de facturación del local (0126): lo que pide `mi_facturacion`. */
export function llevaLaFacturacion(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return tieneLocal && puedeEditar(permisos, 'accion.alta_de_facturacion');
}

/** Si alguien ve el ajuste de los precios de compra: lo que pide su tarjeta. */
export function llevaLosPrecios(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return (
    tieneLocal &&
    puedeEditar(permisos, 'dato.precio_de_compra') &&
    puedeVer(permisos, 'app.almacen')
  );
}

/**
 * Si alguien ve sus objetivos en Ajustes (entrega O): quien puede ponerlos, que es
 * lo que pide el comando. Ver el semáforo es otra cosa, y está en el Panel.
 */
export function llevaLosObjetivos(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return tieneLocal && puedeEditar(permisos, 'accion.poner_objetivos');
}

/**
 * Si alguien ve desde cuánto avisa una subida (0052): quien manda pedidos y lleva
 * los ajustes del local, que es lo que piden el comando y la política del local.
 */
export function llevaLaSubida(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return (
    tieneLocal &&
    puedeEditar(permisos, 'accion.enviar_pedidos') &&
    puedeEditar(permisos, 'app.ajustes')
  );
}

/** Los ajustes que ve una persona: los de sus secciones. */
export function ajustesQueVe(quien: QuienMira): readonly Ajuste[] {
  const suyas = new Set(seccionesQueVe(quien).map((s) => s.id));
  const llevaElLocal = quien.tieneLocal && puedeEditar(quien.permisos, 'app.ajustes');
  return AJUSTES.filter((ajuste) => {
    if (!suyas.has(ajuste.seccion)) return false;
    if (ajuste.id === 'precios-de-compra') return llevaLosPrecios(quien.permisos, quien.tieneLocal);
    if (ajuste.id === 'objetivos') return llevaLosObjetivos(quien.permisos, quien.tieneLocal);
    if (ajuste.id === 'subida-de-precio') return llevaLaSubida(quien.permisos, quien.tieneLocal);
    if (ajuste.seccion === 'local' && ajuste.id !== 'tu-marca') return llevaElLocal;
    return true;
  });
}

/**
 * Buscar entre los ajustes: cada palabra escrita tiene que estar en su nombre o
 * en sus palabras, sin acentos y sin mayúsculas. «iva» encuentra los precios;
 * «doble factor» encuentra los dos sitios donde se pone.
 */
export function buscarAjustes(ajustes: readonly Ajuste[], texto: string): readonly Ajuste[] {
  const palabras = sinAcentos(texto.toLowerCase()).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  return ajustes.filter((ajuste) => {
    const donde = sinAcentos(`${ajuste.nombre} ${ajuste.palabras}`.toLowerCase());
    return palabras.every((palabra) => donde.includes(palabra));
  });
}

export function nombreDeLaSeccion(id: IdDeSeccion): string {
  return SECCIONES.find((s) => s.id === id)?.nombre ?? 'Ajustes';
}

/** La dirección de un ajuste: su sección y su ancla. */
export function rutaDelAjuste(ajuste: Ajuste): string {
  return `/ajustes/${ajuste.seccion}#${ajuste.id}`;
}
