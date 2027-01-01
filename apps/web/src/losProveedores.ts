/**
 * **Las empresas que ayudan a Estook a dar el servicio**, en un solo sitio (0274): de aquí salen la lista del
 * contrato de datos y la de la política de privacidad, para que no puedan decir cosas distintas.
 *
 * Quién es cada una, su país y su garantía se miraron el 1 de enero de 2027 en los contratos que publican
 * (`docs/legal/lo-investigado.md`, apartado L). `losProveedores.prueba.ts` avisa si el servidor empieza a
 * hablar con una empresa que no está aquí.
 */

/**
 * · `subencargado`  trata datos de los clientes del restaurante o de su equipo **por encargo de Estook**
 * · `de-su-cuenta`  los recibe porque el restaurante lo conecta o lo contrata, y responde por su cuenta
 * · `de-estook`     solo ve datos de la relación con Estook (la cuota, quien escribe desde la web)
 */
export type PapelDelProveedor = 'subencargado' | 'de-su-cuenta' | 'de-estook';

export interface Proveedor {
  readonly nombre: string;
  /** La empresa que hay detrás y su país. */
  readonly quien: string;
  readonly paraQue: string;
  /** Con qué garantía salen los datos del Espacio Económico Europeo, si salen. */
  readonly garantia: string | null;
  readonly papel: PapelDelProveedor;
}

const CLAUSULAS = 'las cláusulas contractuales tipo de la Comisión Europea';
const MARCO = 'el Marco de Privacidad de Datos entre la Unión Europea y Estados Unidos';

export const LOS_PROVEEDORES: readonly Proveedor[] = [
  {
    nombre: 'Supabase',
    quien: 'Supabase Pte. Ltd. (Singapur)',
    paraQue:
      'la base de datos, los ficheros y el servidor. Están en Irlanda, en la Unión Europea; su equipo de soporte puede trabajar desde otros países',
    garantia: CLAUSULAS,
    papel: 'subencargado',
  },
  {
    nombre: 'Resend',
    quien: 'Plus Five Five, Inc. (Estados Unidos)',
    paraQue:
      'enviar los correos: los códigos para entrar, las reservas, los pedidos online y las facturas que se mandan por correo',
    garantia: `${MARCO} y ${CLAUSULAS}`,
    papel: 'subencargado',
  },
  {
    nombre: 'Anthropic',
    quien: 'Anthropic Ireland, Limited (Irlanda), con su matriz en Estados Unidos',
    paraQue:
      'Fogón, la inteligencia artificial de Estook. Lee la pregunta y un resumen del local sin nombres de personas, y los papeles que se le dan a leer: albaranes, facturas, cierres, cartas y, si se usa para eso, contratos y nóminas del equipo, con los nombres y los datos que lleven. Según sus condiciones, no entrena sus modelos con ello',
    garantia: CLAUSULAS,
    papel: 'subencargado',
  },
  {
    nombre: 'Verifacti',
    quien: 'Bilbabit, S.L. (España)',
    paraQue: 'registrar los tickets y las facturas en Hacienda, si se cobra con Estook TPV',
    garantia: null,
    papel: 'subencargado',
  },
  {
    nombre: 'Cloudflare',
    quien: 'Cloudflare, Inc. (Estados Unidos)',
    paraQue:
      'convertir en PDF los documentos que se piden, como un informe o el registro de jornada. No se queda con ninguno',
    garantia: `${MARCO} y ${CLAUSULAS}`,
    papel: 'subencargado',
  },
  {
    nombre: 'Sentry',
    quien: 'Functional Software, Inc. (Estados Unidos)',
    paraQue:
      'el registro de los fallos de la aplicación, sin nombres, correos ni direcciones de internet',
    garantia: `${MARCO} y ${CLAUSULAS}`,
    papel: 'subencargado',
  },
  {
    nombre: 'GitHub',
    quien: 'GitHub, Inc. (Estados Unidos)',
    paraQue:
      'publicar esta web y la aplicación, y guardar la copia de seguridad semanal, que va cifrada y solo puede abrir Estook',
    garantia: `${MARCO} y ${CLAUSULAS}`,
    papel: 'subencargado',
  },
  {
    nombre: 'Stripe',
    quien: 'Stripe (Irlanda y Estados Unidos)',
    paraQue:
      'el pago de la cuota de Estook. La tarjeta la guarda Stripe, nunca Estook: nosotros solo sabemos su marca y sus cuatro últimas cifras, para enseñártelas',
    garantia: `${MARCO} y ${CLAUSULAS}`,
    papel: 'de-estook',
  },
  {
    nombre: 'Formspree',
    quien: 'Formspree, Inc. (Estados Unidos)',
    paraQue:
      'el formulario de Contacto de esta web. Recibe lo que escribes en él (tu nombre, tu correo, tu local y tu mensaje) y nos lo hace llegar a info@estook.com, para contestarte',
    garantia: null,
    papel: 'de-estook',
  },
  {
    nombre: 'Google',
    quien: 'Google (Irlanda y Estados Unidos)',
    paraQue:
      'entrar con tu cuenta de Google, si lo eliges, y la ficha de tu local en Google Maps, si la buscas',
    garantia: null,
    papel: 'de-su-cuenta',
  },
  {
    nombre: 'Tapaya',
    quien: 'Tapaya s.r.o. (República Checa)',
    paraQue:
      'el cobro con tarjeta, si lo activas. Recibe los datos del negocio, de quienes lo llevan y la cuenta del banco, para comprobar el negocio como exige la ley. Estook no guarda esos datos ni los documentos: solo en qué punto está y las cuatro últimas cifras de la cuenta. De quien paga un pedido online recibe su nombre, su teléfono, su correo si lo da y lo que ha pedido',
    garantia: null,
    papel: 'de-su-cuenta',
  },
  {
    nombre: 'Uber Eats y Glovo',
    quien: 'las empresas con las que tienes contratada tu tienda',
    paraQue:
      'los pedidos y la carta, si conectas tu tienda. De cada pedido nos llega el nombre de quien lo pide y, si lo reparte el local, su teléfono y su dirección',
    garantia: null,
    papel: 'de-su-cuenta',
  },
  {
    nombre: 'CartoCiudad',
    quien: 'Instituto Geográfico Nacional (España)',
    paraQue:
      'proponer la calle al apuntar un pedido a domicilio. Solo recibe la calle que se escribe y el municipio, sin el nombre ni el teléfono de nadie',
    garantia: null,
    papel: 'de-su-cuenta',
  },
];
