import {
  IconoAparatos,
  IconoAvisos,
  IconoCaja,
  IconoCalendario,
  IconoCandado,
  IconoCarta,
  IconoCartera,
  IconoCerrar,
  IconoChat,
  IconoCobrar,
  IconoColor,
  IconoCubiertos,
  IconoDeclaracion,
  IconoDinero,
  IconoDocumento,
  IconoEnviar,
  IconoEquipo,
  IconoEscanear,
  IconoEstrella,
  IconoEtiqueta,
  IconoFogon,
  IconoIdioma,
  IconoImprimir,
  IconoInfo,
  IconoIr,
  IconoLlave,
  IconoLocal,
  IconoLuna,
  IconoMaletin,
  IconoModoCocina,
  IconoMovil,
  IconoNegocio,
  IconoOlla,
  IconoOrganizacion,
  IconoParaLlevar,
  IconoPausa,
  IconoPersona,
  IconoReloj,
  IconoReparto,
  IconoSalir,
  IconoServicio,
  IconoSilenciado,
  IconoSilla,
  IconoSubir,
  IconoTableta,
  IconoTamanoDeLetra,
  IconoTarda,
  IconoTermometro,
  IconoUbicacion,
  IconoVincular,
  type Icono,
} from '@estook/iconos';
import { puedeEditar, puedeVer, type PermisosResueltos } from '@estook/permisos';
import { sinAcentos } from '@estook/dominio';

/**
 * **Los ajustes que hay, y dónde vive cada uno** (0272; antes, la entrega V).
 *
 * Tres grupos, porque no es lo mismo la persona, el local y la empresa, y mezclarlo es donde se equivoca quien
 * lleva tres locales: la contraseña es tuya, el logo es del local y el doble factor obligatorio es de todos.
 *
 * **Este fichero es el único que sabe qué ajustes hay, quién ve cada uno y cómo se busca.** Lo leen la
 * pantalla, su buscador, el buscador universal y la Puesta en marcha: un ajuste nuevo se escribe aquí una vez
 * y aparece en los cuatro. Cómo está cada uno lo dice `ajustes/comoVanLosAjustes.ts`.
 */

export type GrupoDeAjustes = 'tu' | 'local' | 'empresa';

export type IdDeSeccion =
  | 'cuenta'
  | 'aparato'
  | 'avisos'
  | 'local'
  | 'fichajes'
  | 'costes'
  | 'canales'
  | 'facturacion'
  | 'cobro-con-tarjeta'
  | 'suscripcion'
  | 'organizacion';

export interface Seccion {
  readonly id: IdDeSeccion;
  readonly grupo: GrupoDeAjustes;
  readonly nombre: string;
  /** Qué es, en una línea. */
  readonly queHay: string;
  /** Sin Estook TPV no hay tickets: lo que se dice entonces. */
  readonly queHaySinTpv?: string;
  readonly icono: Icono;
  /** El color de su ficha y de su cabecera. */
  readonly color: string;
}

export const SECCIONES: readonly Seccion[] = [
  {
    id: 'cuenta',
    grupo: 'tu',
    nombre: 'Tu cuenta',
    queHay: 'Cómo entras tú',
    icono: IconoPersona,
    color: '#6b4fbb',
  },
  {
    id: 'aparato',
    grupo: 'tu',
    nombre: 'Pantalla',
    queHay: 'Solo en este aparato',
    icono: IconoColor,
    color: '#2c6e9b',
  },
  {
    id: 'avisos',
    grupo: 'tu',
    nombre: 'Avisos',
    queHay: 'Qué te llega y cuándo suena',
    icono: IconoAvisos,
    color: '#c77700',
  },
  {
    id: 'local',
    grupo: 'local',
    nombre: 'Datos y marca',
    queHay: 'Lo que ve tu cliente en el ticket, la carta y Google',
    queHaySinTpv: 'Lo que ve tu cliente en la carta y en Google',
    icono: IconoLocal,
    color: '#0f8b8d',
  },
  {
    id: 'fichajes',
    grupo: 'local',
    nombre: 'Fichajes',
    queHay: 'Cómo cuentan las horas de tu equipo',
    icono: IconoReloj,
    color: '#4a6fd0',
  },
  {
    id: 'costes',
    grupo: 'local',
    nombre: 'Costes y objetivos',
    queHay: 'Con qué se compara lo que gastas',
    icono: IconoNegocio,
    color: '#1e8e5a',
  },
  {
    id: 'canales',
    grupo: 'local',
    nombre: 'Ventas y canales',
    queHay: 'Por dónde vendes',
    icono: IconoServicio,
    color: '#ff7a00',
  },
  {
    id: 'facturacion',
    grupo: 'local',
    nombre: 'Facturación',
    queHay: 'Para hacer tickets y facturas',
    icono: IconoDocumento,
    color: '#b5305f',
  },
  {
    id: 'cobro-con-tarjeta',
    grupo: 'local',
    nombre: 'Cobro con tarjeta',
    queHay: 'En el local y por internet',
    icono: IconoCobrar,
    color: '#0086b3',
  },
  {
    id: 'suscripcion',
    grupo: 'empresa',
    nombre: 'Plan y locales',
    queHay: 'Lo que pagas y tus restaurantes',
    icono: IconoCartera,
    color: '#9a7400',
  },
  {
    id: 'organizacion',
    grupo: 'empresa',
    nombre: 'Empresa y seguridad',
    queHay: 'Vale para todos tus locales',
    icono: IconoOrganizacion,
    color: '#5a6568',
  },
];

export interface Ajuste {
  /** El ancla dentro de su sección: `/ajustes/local#tu-marca`. Abre justo ese. */
  readonly id: string;
  readonly seccion: IdDeSeccion;
  readonly nombre: string;
  readonly icono: Icono;
  /** El de su ficha, si no es el de su sección. */
  readonly color?: string;
  /** Su logo, en vez del icono. */
  readonly plataforma?: 'uber_eats' | 'glovo';
  /** Los cinco del alta de facturación van con su número, y por orden. */
  readonly paso?: 1 | 2 | 3 | 4 | 5;
  /** Se ajusta en otra pantalla: la fila dice en cuál y lleva allí. */
  readonly va?: { readonly donde: string; readonly ruta: string };
  /**
   * Lo que la gente escribe de verdad para encontrarlo: «clave» y no «credencial», «oscuro» y no «tema».
   * Sin esto, buscar «IVA» no encontraría «Precios de compra».
   */
  readonly palabras: string;
}

/** Las de Estook TPV empiezan así: se abren en la caja y no en esta app. */
export const EN_ESTOOK_TPV = 'tpv:';

export const AJUSTES: readonly Ajuste[] = [
  // ── Tu cuenta ─────────────────────────────────────────────────────────────
  {
    id: 'mi-acceso',
    seccion: 'cuenta',
    nombre: 'Contraseña',
    icono: IconoLlave,
    palabras: 'contraseña clave acceso entrar seguridad',
  },
  {
    id: 'pin',
    seccion: 'cuenta',
    nombre: 'Tu PIN',
    icono: IconoCandado,
    palabras: 'pin número fichar tpv acceso',
  },
  {
    id: 'doble-factor',
    seccion: 'cuenta',
    nombre: 'Doble factor',
    icono: IconoDeclaracion,
    palabras: 'doble segundo factor seguridad código acceso',
  },
  {
    id: 'sesiones',
    seccion: 'cuenta',
    nombre: 'Dónde tienes la sesión abierta',
    icono: IconoAparatos,
    palabras: 'sesiones aparatos perdido móvil cerrar sesión robado',
  },
  {
    id: 'idioma',
    seccion: 'cuenta',
    nombre: 'Idioma',
    icono: IconoIdioma,
    palabras: 'idioma lengua catalán gallego euskera inglés castellano español',
  },
  {
    id: 'ayuda',
    seccion: 'cuenta',
    nombre: 'Escríbenos o llámanos',
    icono: IconoChat,
    palabras:
      'ayuda soporte contacto teléfono llamar correo email duda problema escribir estook info',
  },
  {
    id: 'salir',
    seccion: 'cuenta',
    nombre: 'Salir de este aparato',
    icono: IconoSalir,
    palabras: 'salir cerrar sesión desconectar',
  },
  // ── Pantalla ──────────────────────────────────────────────────────────────
  {
    id: 'tamano-de-letra',
    seccion: 'aparato',
    nombre: 'Tamaño de letra',
    icono: IconoTamanoDeLetra,
    palabras: 'letra grande pequeña tamaño leer ver',
  },
  {
    id: 'tema',
    seccion: 'aparato',
    nombre: 'Tema claro u oscuro',
    icono: IconoLuna,
    palabras: 'tema modo oscuro claro noche colores sistema',
  },
  {
    id: 'modo-cocina',
    seccion: 'aparato',
    nombre: 'Modo cocina',
    icono: IconoModoCocina,
    palabras: 'cocina guantes botones grandes contraste tablet pase',
  },
  // ── Avisos ────────────────────────────────────────────────────────────────
  {
    id: 'este-movil',
    seccion: 'avisos',
    nombre: 'Este aparato',
    icono: IconoMovil,
    palabras: 'móvil ordenador notificaciones recibir permitir probar',
  },
  {
    id: 'cuando-suena',
    seccion: 'avisos',
    nombre: 'Cuándo suena el móvil',
    icono: IconoSilenciado,
    palabras: 'silencio horas suena noche molestar turno',
  },
  {
    id: 'mis-avisos',
    seccion: 'avisos',
    nombre: 'Qué avisos te llegan',
    icono: IconoAvisos,
    palabras: 'avisos notificaciones campana correo email alertas silenciar apagar',
  },
  // ── Datos y marca ─────────────────────────────────────────────────────────
  {
    id: 'datos-del-local',
    seccion: 'local',
    nombre: 'Nombre, dirección y teléfono',
    icono: IconoLocal,
    palabras:
      'nombre local dirección calle teléfono correo email clientes código postal población provincia hora corte cierre editar cambiar',
  },
  {
    id: 'google',
    seccion: 'local',
    nombre: 'Tu ficha de Google',
    icono: IconoEstrella,
    palabras: 'google maps reseñas horario ficha valoración ubicación dirección business',
  },
  {
    id: 'tu-marca',
    seccion: 'local',
    nombre: 'Logo y color',
    icono: IconoColor,
    palabras: 'logo marca color imagen',
  },
  {
    id: 'logo-en-el-ticket',
    seccion: 'local',
    nombre: 'Logo en el ticket',
    icono: IconoImprimir,
    palabras: 'logo ticket factura papel impresora imprimir tamaño recibo',
  },
  // ── Fichajes ──────────────────────────────────────────────────────────────
  {
    id: 'donde-esta-el-local',
    seccion: 'fichajes',
    nombre: 'Desde dónde se ficha',
    icono: IconoUbicacion,
    palabras: 'ubicación gps dirección fichar metros punto mano mapa',
  },
  {
    id: 'llegar-tarde',
    seccion: 'fichajes',
    nombre: 'Cuándo es llegar tarde',
    icono: IconoTarda,
    palabras: 'retraso tarde margen minutos fichaje puntual',
  },
  {
    id: 'pausas',
    seccion: 'fichajes',
    nombre: 'Pausas de descanso',
    icono: IconoPausa,
    palabras: 'pausa descanso bocadillo convenio cuenta trabajo fichar horas',
  },
  // ── Costes y objetivos ────────────────────────────────────────────────────
  {
    id: 'objetivos',
    seccion: 'costes',
    nombre: 'Tus objetivos',
    icono: IconoNegocio,
    palabras:
      'objetivos food cost coste género materia prima personal merma ventas semáforo porcentaje',
  },
  {
    id: 'precios-de-compra',
    seccion: 'costes',
    nombre: 'Precios de compra',
    icono: IconoEtiqueta,
    palabras: 'iva precios compra impuestos albarán con sin',
  },
  {
    id: 'subida-de-precio',
    seccion: 'costes',
    nombre: 'Aviso si sube un precio',
    icono: IconoSubir,
    palabras: 'desde cuánto avisa precio subida alerta proveedor porcentaje sube caro',
  },
  // ── Ventas y canales ──────────────────────────────────────────────────────
  {
    id: 'estook-tpv',
    seccion: 'canales',
    nombre: 'Estook TPV',
    icono: IconoServicio,
    palabras:
      'tpv caja ventas descargar windows android móvil tablet sunmi vincular aparato código instalar',
  },
  {
    id: 'tus-ventas',
    seccion: 'canales',
    nombre: 'Conecta tu TPV',
    icono: IconoVincular,
    palabras: 'cómo entran ventas tpv ágora caja conectar a mano',
  },
  {
    id: 'carta-online',
    seccion: 'canales',
    nombre: 'Carta online y QR',
    icono: IconoCarta,
    va: { donde: 'Carta', ruta: '/carta/carta-online' },
    palabras: 'qr carta código mesa imprimir cartel menú web idiomas dirección subir pdf fotos',
  },
  {
    id: 'pedidos-online',
    seccion: 'canales',
    nombre: 'Pedidos online',
    icono: IconoParaLlevar,
    va: { donde: 'Carta', ruta: '/carta/carta-online?en=online' },
    palabras: 'pedidos online tienda domicilio recoger envío web',
  },
  {
    id: 'uber-eats',
    seccion: 'canales',
    nombre: 'Uber Eats',
    icono: IconoParaLlevar,
    plataforma: 'uber_eats',
    palabras: 'uber eats plataforma delivery reparto conectar',
  },
  {
    id: 'glovo',
    seccion: 'canales',
    nombre: 'Glovo',
    icono: IconoParaLlevar,
    plataforma: 'glovo',
    palabras: 'glovo plataforma delivery reparto conectar código',
  },
  {
    id: 'cartel-de-envases',
    seccion: 'canales',
    nombre: 'Cartel de los envases',
    icono: IconoParaLlevar,
    color: '#ff7a00',
    palabras: 'cartel envases táper tupper vaso recipiente para llevar ley reglamento imprimir',
  },
  {
    id: 'reservas',
    seccion: 'canales',
    nombre: 'Reservas',
    icono: IconoCalendario,
    va: { donde: 'Estook TPV', ruta: `${EN_ESTOOK_TPV}ajustes/reservas` },
    palabras: 'reservas mesa comensales web',
  },
  {
    id: 'tu-carta',
    seccion: 'canales',
    nombre: 'Menús del día',
    icono: IconoCubiertos,
    palabras: 'menú del día menús primeros segundos postre',
  },
  // ── Facturación ───────────────────────────────────────────────────────────
  {
    id: 'facturacion',
    seccion: 'facturacion',
    nombre: 'Tu empresa',
    icono: IconoDocumento,
    paso: 1,
    palabras:
      'facturación factura facturas ticket tickets empresa nif cif razón social hacienda verifactu fiscal autónomo sociedad',
  },
  {
    id: 'donde-tributa',
    seccion: 'facturacion',
    nombre: 'Dónde tributa',
    icono: IconoDocumento,
    paso: 2,
    palabras: 'sii foral iva igic tributa',
  },
  {
    id: 'series',
    seccion: 'facturacion',
    nombre: 'Las series',
    icono: IconoDocumento,
    paso: 3,
    palabras: 'series número factura letra',
  },
  {
    id: 'verifacti',
    seccion: 'facturacion',
    nombre: 'Alta para enviar a Hacienda',
    icono: IconoDocumento,
    paso: 4,
    palabras: 'verifacti verifactu alta hacienda aeat',
  },
  {
    id: 'autorizacion',
    seccion: 'facturacion',
    nombre: 'Autorización ante Hacienda',
    icono: IconoDocumento,
    paso: 5,
    palabras: 'autorización firma firmar titular representante certificado hacienda',
  },
  {
    id: 'quien-la-lleva',
    seccion: 'facturacion',
    nombre: 'Quién la lleva',
    icono: IconoEquipo,
    palabras: 'gestoría permiso facturación quién',
  },
  {
    id: 'quien-hace-que',
    seccion: 'facturacion',
    nombre: 'Quién hace qué',
    icono: IconoDeclaracion,
    palabras: 'permisos facturas devolver corregir anular copias quién puede',
  },
  {
    id: 'ticket-de-prueba',
    seccion: 'facturacion',
    nombre: 'Probar el papel',
    icono: IconoImprimir,
    palabras: 'ticket prueba papel impresora qr',
  },
  {
    id: 'pide-tu-factura',
    seccion: 'facturacion',
    nombre: '«Pide tu factura» en el ticket',
    icono: IconoEscanear,
    palabras: 'qr factura cliente ticket pedir',
  },
  {
    id: 'declaracion',
    seccion: 'facturacion',
    nombre: 'Declaración responsable',
    icono: IconoDeclaracion,
    palabras: 'declaración responsable pdf hacienda',
  },
  {
    id: 'pasar-a-real',
    seccion: 'facturacion',
    nombre: 'Pasar a real',
    icono: IconoIr,
    palabras: 'real pruebas encender',
  },
  // ── Cobro con tarjeta ─────────────────────────────────────────────────────
  {
    id: 'cobro-con-tarjeta',
    seccion: 'cobro-con-tarjeta',
    nombre: 'Cobrar con tarjeta',
    icono: IconoCobrar,
    palabras:
      'tarjeta cobrar cobro datáfono datafono nfc android contactless pay móvil teléfono iban dni alta',
  },
  // ── Plan y locales ────────────────────────────────────────────────────────
  {
    id: 'suscripcion',
    seccion: 'suscripcion',
    nombre: 'Tu plan',
    icono: IconoCartera,
    palabras: 'suscripción plan pago pagar cuota precio prueba renovar cambiar año mes pro',
  },
  {
    id: 'tarjeta-y-facturas',
    seccion: 'suscripcion',
    nombre: 'Tarjeta y facturas',
    icono: IconoDocumento,
    palabras: 'suscripción tarjeta factura facturas recibos cuota pago',
  },
  {
    id: 'tus-locales',
    seccion: 'suscripcion',
    nombre: 'Tus locales',
    icono: IconoLocal,
    palabras: 'local locales restaurante restaurantes añadir nuevo cerrar abrir',
  },
  {
    id: 'fogon-este-mes',
    seccion: 'suscripcion',
    nombre: 'Fogón este mes',
    icono: IconoFogon,
    palabras: 'fogón ia fotos preguntas límite mes',
  },
  {
    id: 'pausar',
    seccion: 'suscripcion',
    nombre: 'Pausar por temporada',
    icono: IconoPausa,
    palabras: 'pausa pausar temporada cerrado reforma vacaciones',
  },
  {
    id: 'como-funciona',
    seccion: 'suscripcion',
    nombre: 'Cómo funciona',
    icono: IconoInfo,
    palabras: 'cómo funciona suscripción cobro prueba renovación cambiar',
  },
  {
    id: 'cancelar',
    seccion: 'suscripcion',
    nombre: 'Cancelar la suscripción',
    icono: IconoCerrar,
    palabras: 'cancelar baja dejar suscripción',
  },
  // ── Empresa y seguridad ───────────────────────────────────────────────────
  {
    id: 'propietarios-y-managers',
    seccion: 'organizacion',
    nombre: 'Propietarios y managers',
    icono: IconoEquipo,
    palabras:
      'invitar socio dueño dueños propietario director manager area coordinador grupo oficina administrador gestoría acceso correo',
  },
  {
    id: 'nombre-del-negocio',
    seccion: 'organizacion',
    nombre: 'Nombre del negocio',
    icono: IconoOrganizacion,
    palabras: 'nombre negocio organización empresa grupo cambiar',
  },
  {
    id: 'acceso-de-la-organizacion',
    seccion: 'organizacion',
    nombre: 'Doble factor para todos',
    icono: IconoDeclaracion,
    palabras: 'organización negocio doble factor obligatorio todos equipo seguridad',
  },
  {
    id: 'correo-de-recuperacion',
    seccion: 'organizacion',
    nombre: 'Correo de recuperación',
    icono: IconoEnviar,
    palabras: 'organización negocio recuperación correo email perder acceso',
  },
];

/** Lo mínimo de la sesión que hace falta para saber qué ajustes ve alguien. */
export interface QuienMira {
  readonly permisos: PermisosResueltos;
  readonly tieneLocal: boolean;
  /** Si lleva la suscripción (`quien_soy` → `cuenta.laLlevo`): es de la organización. */
  readonly llevaLaSuscripcion?: boolean;
  readonly tieneOrganizacion: boolean;
  /**
   * Si lleva la empresa entera, y si puede invitar a otro a llevarla (`quien_soy` → `organizacion`, 0137 y 0284).
   * No sale de `permisos`, que son los del local: en el Centro de control no hay ninguno.
   */
  readonly llevaLaEmpresa?: boolean;
  readonly invitaALaEmpresa?: boolean;
  /** Si `mi_cobro_con_tarjeta` dice que puede empezarlo o ya lo empezó (0161). */
  readonly veElCobroConTarjeta?: boolean;
  /** Pro, Pay o la casa. Sin el dato (la API sin desplegar), como si lo llevara. */
  readonly conEstookTpv?: boolean;
  readonly enGestion?: boolean;
  readonly enPausa?: boolean;
  /** Sin Estook TPV, la facturación solo sale a quien ya se dio de alta: sus papeles siguen siendo suyos. */
  readonly conFacturacion?: boolean;
  /** Si Uber Eats y Glovo están abiertos en Estook: sin abrir, no se ofrecen. */
  readonly conUber?: boolean;
  readonly conGlovo?: boolean;
}

/** Si alguien lleva los ajustes de su local: dirección y gerente. Un empleado, no. */
export function llevaElLocal(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return tieneLocal && puedeEditar(permisos, 'app.ajustes');
}

/** Si alguien hace el alta de facturación del local (0126): lo que pide `mi_facturacion`. */
export function llevaLaFacturacion(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return tieneLocal && puedeEditar(permisos, 'accion.alta_de_facturacion');
}

/** Si alguien ve el ajuste de los precios de compra: lo que pide su formulario. */
export function llevaLosPrecios(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return (
    tieneLocal &&
    puedeEditar(permisos, 'dato.precio_de_compra') &&
    puedeVer(permisos, 'app.almacen')
  );
}

/** Si alguien pone los objetivos del local, que es lo que pide el comando. Ver el semáforo es otra cosa. */
export function llevaLosObjetivos(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return tieneLocal && puedeEditar(permisos, 'accion.poner_objetivos');
}

/** Si alguien pone desde cuánto avisa una subida (0052): lo que piden el comando y la política del local. */
export function llevaLaSubida(permisos: PermisosResueltos, tieneLocal: boolean): boolean {
  return (
    tieneLocal &&
    puedeEditar(permisos, 'accion.enviar_pedidos') &&
    puedeEditar(permisos, 'app.ajustes')
  );
}

/**
 * Si una persona ve un ajuste, **con el mismo permiso que pide al guardarlo**. Una fila que se abriera para
 * decir que no sería la puerta falsa de siempre; y quien protege de verdad es la API, no esto.
 */
function loVe(ajuste: Ajuste, quien: QuienMira): boolean {
  const { permisos, tieneLocal } = quien;
  const loLleva = llevaElLocal(permisos, tieneLocal);
  const conTpv = quien.conEstookTpv !== false;
  const ajustaElTpv = tieneLocal && conTpv && puedeEditar(permisos, 'accion.ajustes_del_tpv');
  const llevaElPlan = quien.tieneOrganizacion && quien.llevaLaSuscripcion === true;

  switch (ajuste.seccion) {
    case 'cuenta':
    case 'aparato':
      return true;
    // Los avisos llegan a cualquiera que esté en un local: el Tablón es de todos.
    case 'avisos':
      return tieneLocal;
    // El logo también: un empleado no toca la marca (Richi, 1-ene).
    case 'local':
      // Los tickets son de Estook TPV (0280).
      return ajuste.id === 'logo-en-el-ticket' ? loLleva && ajustaElTpv : loLleva;
    case 'fichajes':
      return loLleva;
    case 'costes':
      if (ajuste.id === 'objetivos') return llevaLosObjetivos(permisos, tieneLocal);
      if (ajuste.id === 'precios-de-compra') return llevaLosPrecios(permisos, tieneLocal);
      return llevaLaSubida(permisos, tieneLocal);
    case 'canales':
      switch (ajuste.id) {
        // Con Esencial sale en gris, y dice de qué plan es. En Gestión y en Pausa, no (0232, 0135).
        case 'estook-tpv':
          return (
            tieneLocal &&
            quien.enGestion !== true &&
            quien.enPausa !== true &&
            (loLleva || puedeEditar(permisos, 'accion.vincular_aparatos'))
          );
        case 'tus-ventas':
          return loLleva && !conTpv && quien.enGestion !== true && quien.enPausa !== true;
        case 'pedidos-online':
          return tieneLocal && conTpv && puedeEditar(permisos, 'app.carta');
        case 'uber-eats':
          return ajustaElTpv && quien.conUber === true;
        case 'glovo':
          return ajustaElTpv && quien.conGlovo === true;
        case 'reservas':
          return ajustaElTpv;
        default:
          return loLleva;
      }
    case 'facturacion':
      return llevaLaFacturacion(permisos, tieneLocal) && (conTpv || quien.conFacturacion === true);
    // Quien lleva la suscripción en un local, si se le ofrece (0161).
    case 'cobro-con-tarjeta':
      return tieneLocal && quien.llevaLaSuscripcion === true && quien.veElCobroConTarjeta === true;
    // De la organización: en la vista de cadena no hay local del que sacarlo.
    case 'suscripcion':
      if (ajuste.id === 'fogon-este-mes') return llevaElPlan && quien.enGestion === true;
      if (ajuste.id === 'pausar') {
        return llevaElPlan && quien.enGestion !== true && quien.enPausa !== true;
      }
      return llevaElPlan;
    // Lo de toda la empresa, quien la lleva entera (la Auditoría 3, 0137).
    case 'organizacion':
      return (
        quien.llevaLaEmpresa === true &&
        (ajuste.id !== 'propietarios-y-managers' || quien.invitaALaEmpresa === true)
      );
  }
}

export function ajustesQueVe(quien: QuienMira): readonly Ajuste[] {
  return AJUSTES.filter((ajuste) => loVe(ajuste, quien));
}

/** Las secciones en las que esa persona ve algo: una vacía sería una pestaña muerta. */
export function seccionesQueVe(quien: QuienMira): readonly Seccion[] {
  const suyas = new Set(ajustesQueVe(quien).map((a) => a.seccion));
  return SECCIONES.filter((s) => suyas.has(s.id));
}

// ── Lo que se ajusta en otra pantalla ────────────────────────────────────────

/** Lo que no está en Ajustes: el buscador lo encuentra y dice dónde está. */
export interface EnOtroSitio {
  readonly id: string;
  readonly nombre: string;
  readonly donde: 'Estook TPV' | 'Equipo' | 'Servicio' | 'APPCC' | 'Negocio';
  readonly icono: Icono;
  readonly ruta: string;
  readonly palabras: string;
}

export const EN_OTRO_SITIO: readonly EnOtroSitio[] = [
  {
    id: 'impresoras',
    nombre: 'Impresoras y cajón',
    donde: 'Estook TPV',
    icono: IconoImprimir,
    ruta: `${EN_ESTOOK_TPV}ajustes/impresoras`,
    palabras: 'impresora imprimir papel ticket cajón epson cocina',
  },
  {
    id: 'formas-de-pago',
    nombre: 'Formas de pago y propinas',
    donde: 'Estook TPV',
    icono: IconoDinero,
    ruta: `${EN_ESTOOK_TPV}ajustes/cobros`,
    palabras: 'bizum cheque restaurante pago propina efectivo tarjeta',
  },
  {
    id: 'la-caja',
    nombre: 'La caja: abrir, cerrar y el fondo',
    donde: 'Estook TPV',
    icono: IconoCaja,
    ruta: `${EN_ESTOOK_TPV}ajustes/caja`,
    palabras: 'caja abrir cerrar fondo recuento ciegas descuadre descuento',
  },
  {
    id: 'productos-y-precios',
    nombre: 'Productos y precios',
    donde: 'Estook TPV',
    icono: IconoEtiqueta,
    ruta: `${EN_ESTOOK_TPV}ajustes/productos`,
    palabras: 'productos precios botonera bebidas',
  },
  {
    id: 'la-sala',
    nombre: 'La sala y las mesas',
    donde: 'Estook TPV',
    icono: IconoSilla,
    ruta: `${EN_ESTOOK_TPV}sala/editar`,
    palabras: 'sala mesas plano zona terraza',
  },
  {
    id: 'cocina-y-barra',
    nombre: 'Cocina y barra',
    donde: 'Estook TPV',
    icono: IconoOlla,
    ruta: `${EN_ESTOOK_TPV}ajustes/cocina`,
    palabras: 'cocina barra pases marchar sonido comanda',
  },
  {
    id: 'integraciones',
    nombre: 'Integraciones: cuánto se tarda y dónde suena',
    donde: 'Estook TPV',
    icono: IconoVincular,
    ruta: `${EN_ESTOOK_TPV}ajustes/integraciones`,
    palabras: 'preparación minutos suena aviso aceptar solos uber glovo',
  },
  {
    id: 'reparto',
    nombre: 'Reparto: envío, mínimo y códigos postales',
    donde: 'Estook TPV',
    icono: IconoReparto,
    ruta: `${EN_ESTOOK_TPV}ajustes/reparto`,
    palabras: 'reparto envío domicilio mínimo código postal repartidor',
  },
  {
    id: 'aparatos-del-local',
    nombre: 'Aparatos del local',
    donde: 'Estook TPV',
    icono: IconoTableta,
    ruta: `${EN_ESTOOK_TPV}ajustes/aparatos`,
    palabras: 'aparatos tablet comandero vincular desvincular',
  },
  {
    id: 'pin-y-bloqueo',
    nombre: 'PIN y bloqueo de la caja',
    donde: 'Estook TPV',
    icono: IconoCandado,
    ruta: `${EN_ESTOOK_TPV}ajustes/pin`,
    palabras: 'pin bloqueo minutos caja',
  },
  {
    id: 'colores-de-la-sala',
    nombre: 'Colores de la sala',
    donde: 'Estook TPV',
    icono: IconoColor,
    ruta: `${EN_ESTOOK_TPV}ajustes/colores`,
    palabras: 'colores mesa rojo verde significa',
  },
  {
    id: 'quien-entra',
    nombre: 'Quién entra y qué puede hacer',
    donde: 'Equipo',
    icono: IconoEquipo,
    ruta: '/equipo/personas/con-acceso',
    palabras: 'equipo invitar acceso empleado puesto permiso gerente',
  },
  {
    id: 'configurar-el-appcc',
    nombre: 'Configurar el APPCC',
    donde: 'Servicio',
    icono: IconoTermometro,
    ruta: '/servicio/appcc/hoy',
    palabras: 'appcc nevera temperatura limpieza sanidad freidora',
  },
  {
    id: 'tu-gestoria',
    nombre: 'Tu gestoría',
    donde: 'Negocio',
    icono: IconoMaletin,
    ruta: '/negocio/dinero/gestoria',
    palabras: 'gestoría trimestre a3 sage holded contasol',
  },
  {
    id: 'gastos-fijos',
    nombre: 'Gastos fijos',
    donde: 'Negocio',
    icono: IconoDinero,
    ruta: '/negocio/dinero/lo-que-queda',
    palabras: 'gastos alquiler seguros luz fijos',
  },
];

/** Los de otros sitios que esa persona puede tocar de verdad: un resultado que no se abre no se enseña. */
export function enOtroSitioQueVe(quien: QuienMira): readonly EnOtroSitio[] {
  const { permisos, tieneLocal } = quien;
  if (!tieneLocal || quien.enPausa === true) return [];
  const conTpv = quien.conEstookTpv !== false;
  const conNegocio = quien.enGestion !== true && puedeVer(permisos, 'app.negocio');
  return EN_OTRO_SITIO.filter((x) => {
    if (x.donde === 'Estook TPV') {
      const pide =
        x.id === 'aparatos-del-local' ? 'accion.vincular_aparatos' : 'accion.ajustes_del_tpv';
      return conTpv && puedeEditar(permisos, pide);
    }
    if (x.id === 'quien-entra') {
      return puedeVer(permisos, 'app.equipo') && puedeEditar(permisos, 'accion.invitar_personas');
    }
    if (x.id === 'configurar-el-appcc') return puedeEditar(permisos, 'accion.llevar_appcc');
    if (x.id === 'tu-gestoria') {
      return conNegocio && puedeEditar(permisos, 'accion.exportar_contabilidad');
    }
    return conNegocio && puedeEditar(permisos, 'accion.poner_objetivos');
  }).map((x) =>
    // En Gestión no hay Servicio: el APPCC va por su cuenta en el menú (0236).
    x.id === 'configurar-el-appcc' && quien.enGestion === true ? { ...x, donde: 'APPCC' } : x,
  );
}

// ── Buscar ───────────────────────────────────────────────────────────────────

/**
 * Buscar entre los ajustes: cada palabra escrita tiene que estar en su nombre o en sus palabras, sin acentos
 * y sin mayúsculas. «iva» encuentra los precios; «doble factor», los dos sitios donde se pone.
 */
export function buscarAjustes<T extends { readonly nombre: string; readonly palabras: string }>(
  ajustes: readonly T[],
  texto: string,
): readonly T[] {
  const palabras = sinAcentos(texto.toLowerCase()).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  return ajustes.filter((ajuste) => {
    const donde = sinAcentos(`${ajuste.nombre} ${ajuste.palabras}`.toLowerCase());
    return palabras.every((palabra) => donde.includes(palabra));
  });
}

export function laSeccion(id: IdDeSeccion): Seccion {
  const suya = SECCIONES.find((s) => s.id === id);
  if (suya === undefined) throw new Error(`No hay ninguna sección «${id}» en Ajustes`);
  return suya;
}

/** Qué hay en una sección, en una línea. */
export function loQueHay(seccion: Seccion, conEstookTpv: boolean): string {
  return conEstookTpv ? seccion.queHay : (seccion.queHaySinTpv ?? seccion.queHay);
}

export function nombreDeLaSeccion(id: IdDeSeccion): string {
  return laSeccion(id).nombre;
}

/** La dirección de un ajuste: su sección y su ancla. */
export function rutaDelAjuste(ajuste: Ajuste): string {
  return `/ajustes/${ajuste.seccion}#${ajuste.id}`;
}

// ── Las direcciones de antes ─────────────────────────────────────────────────

/** Las anclas que han cambiado de nombre al partirse o juntarse. */
const ANCLAS_DE_ANTES: Readonly<Record<string, string>> = {
  'tu-local-en-google': 'google',
  'precios-con-iva': 'precios-de-compra',
};

/** Las secciones que ya no están, y la que las sustituye cuando no traen ancla. */
const SECCIONES_DE_ANTES: Readonly<Record<string, IdDeSeccion>> = { conexiones: 'canales' };

/**
 * **Los enlaces de antes siguen llevando a su sitio** (0272): los hay en correos ya enviados, en avisos de la
 * campana, en documentos y en el historial de cada navegador. Si el ajuste del ancla vive ahora en otra
 * sección, la de verdad; si la dirección ya es buena, nulo.
 */
export function laDireccionDeAhora(seccion: string, ancla: string): string | null {
  const id = ANCLAS_DE_ANTES[ancla] ?? ancla;
  const ajuste = AJUSTES.find((a) => a.id === id);
  if (ajuste !== undefined) {
    return ajuste.seccion === seccion && id === ancla ? null : rutaDelAjuste(ajuste);
  }
  const ahora = SECCIONES_DE_ANTES[seccion];
  return ahora === undefined ? null : `/ajustes/${ahora}`;
}
