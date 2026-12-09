/**
 * Lo que Estook declara de sí mismo como programa de facturación (T6 · 1, decisión 0126; Anexo
 * 4.14 y Orden HAC/1177/2024, art. 15). **Un solo sitio**: lo leen la declaración en la app,
 * su PDF y la prueba que comprueba que dicen lo mismo.
 *
 * **La versión sube cuando cambia la parte fiscal** (emitir, numerar, el papel, lo que se manda a
 * Verifacti), y entonces se revisa con el asesor si hay que volver a firmarla (Anexo 4.14). No
 * sube con cada mejora de la app: es la versión del sistema de facturación, no la de Estook.
 */

export const EL_SISTEMA = {
  nombre: 'Estook',
  /** Lo elige el productor: dos caracteres. Lo confirma el asesor al redactar la declaración. */
  id: 'ES',
  // 1.1 (T6 · 3, 0158): también «sin envío», firmando en la caja del local. Se vuelve a firmar.
  // 1.2 (0173): los descuentos al cobrar, repartidos en las líneas del ticket.
  version: '1.2',
} as const;

/** Lo que hace el sistema y sus funciones principales (Orden HAC/1177/2024, art. 15.1.d). */
export const LA_DESCRIPCION =
  'Estook es un programa de gestión para hostelería. Su parte de facturación, Estook TPV, cobra en el local y emite facturas simplificadas (tickets) y facturas completas, con sus rectificativas y anulaciones; numera cada documento en su serie, genera su registro de facturación, encadenado al anterior, e imprime el código QR tributario.';

export const LOS_COMPONENTES: readonly { readonly nombre: string; readonly queHace: string }[] = [
  {
    nombre: 'Hardware',
    queHace:
      'No incluye hardware propio. Funciona en ordenadores con Windows, teléfonos y tablets Android y navegadores web, con impresoras de tickets.',
  },
  {
    nombre: 'Estook (la app web)',
    queHace:
      'Da de alta la facturación de cada local, guarda sus series y enseña los tickets y las facturas emitidos con su estado ante Hacienda.',
  },
  {
    nombre: 'Estook TPV y la caja para Windows',
    queHace: 'Cobran en el local e imprimen el ticket con su QR tributario.',
  },
  {
    nombre: 'La caja para Windows que firma (sin envío)',
    queHace:
      'En la modalidad «sin envío» (NO VERI*FACTU), genera cada registro de facturación y de evento, su huella y su encadenamiento, lo firma con el certificado cualificado del obligado tributario, que guarda cifrado y no sale de ella, lo conserva y lo remite a la AEAT si lo requiere. Lleva el registro de eventos.',
  },
  {
    nombre: 'La API de Estook (Supabase, en la Unión Europea)',
    queHace:
      'Numera cada documento en su serie, lo guarda sin poder cambiarlo y lo manda al componente externo.',
  },
  {
    nombre: 'Verifacti, componente externo',
    queHace:
      'En la modalidad VERI*FACTU, genera el registro de facturación, su huella y su encadenamiento, y lo remite a la AEAT.',
  },
];

export const LA_FIRMA =
  'En VERI*FACTU los registros no se firman electrónicamente: los remite a la AEAT el componente externo, con su certificado de colaborador social (convenio 017 con la AEAT). Sin envío (NO VERI*FACTU), cada registro de facturación y de evento se firma en la caja con XAdES Enveloped, clase EPES (política de firma de la AGE), RSA con SHA-256, con el certificado cualificado del obligado tributario o de su representante.';

/** Si Estook funciona solo como VERI*FACTU (Orden HAC/1177/2024, art. 15): desde la 1.1, no. */
export const SOLO_VERIFACTU = false;

/**
 * **La declaración de cumplimiento** (art. 15.1.k), con las palabras de la orden. La redactó la IA el
 * 9-dic-2026 a petición de Richi (0173), leída la orden en el BOE. Si un asesor la cambia, la suya
 * se escribe en el admin y manda sobre esta.
 */
export const EL_CUMPLIMIENTO =
  'La persona o entidad productora indicada en esta declaración hace constar que este sistema informático de facturación, en la versión indicada en ella, cumple con lo dispuesto en el artículo 29.2.j) de la Ley 58/2003, de 17 de diciembre, General Tributaria, en el Reglamento que establece los requisitos que deben adoptar los sistemas y programas informáticos o electrónicos que soporten los procesos de facturación de empresarios y profesionales, y la estandarización de formatos de los registros de facturación, aprobado por el Real Decreto 1007/2023, de 5 de diciembre, en la Orden HAC/1177/2024, de 17 de octubre, y en la sede electrónica de la Agencia Estatal de Administración Tributaria para todo aquello que complete las especificaciones de dicha orden.';

/** Cómo cumple, para el anexo (art. 15.2.c): lo que hace de verdad, sin prometer más. */
export const COMO_CUMPLE: readonly string[] = [
  'Integridad e inalterabilidad: cada registro de facturación lleva la huella (SHA-256) del anterior, encadenados uno tras otro; un documento emitido no se cambia: se anula o se rectifica con otro registro.',
  'Trazabilidad: numeración correlativa en cada serie; sin remisión, la caja lleva además el registro de eventos y su resumen.',
  'Conservación y accesibilidad: los registros se guardan en servidores de la Unión Europea; sin remisión, la caja los conserva firmados y los remite a la AEAT cuando lo requiera.',
  'Legibilidad: cada ticket y cada factura lleva su código QR tributario, para que el cliente pueda comprobarlo en la sede de la AEAT.',
  'Remisión: en la modalidad «VERI*FACTU», cada registro se remite a la AEAT por el componente externo; si falta internet, en cuanto vuelve, en el orden de su cadena.',
];
