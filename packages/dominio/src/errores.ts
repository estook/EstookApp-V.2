import { CORREO_DE_AYUDA } from './registro.ts';

/**
 * Catálogo de errores en cristiano (M2).
 *
 * La regla del Plan, en B4: **«todo error dice qué ha pasado, qué se puede hacer
 * y con qué botón»**. Nunca un código, nunca un «error inesperado», nunca el
 * mensaje que devolvió la base de datos.
 *
 * El catálogo es cerrado. Un error que no esté aquí no existe, igual que un
 * permiso que no esté en su catálogo. Así no acaban apareciendo mensajes sueltos
 * escritos con prisa a las tres de la mañana.
 */

export interface ErrorDeEstook {
  /** Para los registros y para que dos personas hablen del mismo error. */
  readonly codigo: string;
  /** Qué ha pasado, en una frase, sin culpar a nadie. */
  readonly quePasa: string;
  /** Qué puede hacer quien lo está leyendo. Siempre hay algo. */
  readonly queSePuedeHacer: string;
  /** El botón que lo resuelve, si lo hay. */
  readonly boton: { readonly texto: string; readonly accion: string } | null;
  /** Lo que responde la API. */
  readonly estadoHttp: number;
}

function error(
  codigo: string,
  quePasa: string,
  queSePuedeHacer: string,
  estadoHttp: number,
  boton: { texto: string; accion: string } | null = null,
): ErrorDeEstook {
  return { codigo, quePasa, queSePuedeHacer, boton, estadoHttp };
}

export const ERRORES = {
  // ── Acceso ─────────────────────────────────────────────────────────────────
  // Decía «lo que estabas escribiendo se ha guardado», y **no se guarda nada**:
  // al caducar la sesión se borra el token y se tira la caché entera, así que la
  // pantalla se desmonta con lo que hubiera escrito dentro. Es el mismo fallo que
  // tenía `sin_conexion`, en el mismo catálogo y por el mismo motivo: se escribió
  // el mensaje que uno querría poder dar antes de que existiera lo que hace falta
  // para darlo. Guardar borradores es trabajo aparte, y está apuntado en ESTADO.
  sin_sesion: error(
    'sin_sesion',
    'La sesión ha caducado.',
    'Vuelve a entrar con tu correo o con tu PIN. Si estabas escribiendo algo, cópialo antes: al entrar se empieza de nuevo.',
    401,
    { texto: 'Entrar', accion: 'ir_a_entrar' },
  ),

  sin_permiso: error(
    'sin_permiso',
    'Esto no está en tu acceso.',
    'Si crees que deberías poder hacerlo, pídeselo a quien lleva el local.',
    403,
  ),

  local_ajeno: error(
    'local_ajeno',
    'Ese local no es de los tuyos.',
    'Cambia de local arriba, o pide acceso a quien lleve la organización.',
    403,
    { texto: 'Cambiar de local', accion: 'abrir_selector_de_local' },
  ),

  // ── M4 · las puertas del login ─────────────────────────────────────────────

  // A propósito NO dice si el correo existe: si dijera «ese correo no está
  // dado de alta», cualquiera podría averiguar quién trabaja dónde probando
  // direcciones. La misma frase para el correo que no existe y para la
  // contraseña equivocada.
  no_cuadra: error(
    'no_cuadra',
    'Correo o contraseña incorrectos.',
    'Vuelve a intentarlo. Si no te acuerdas, pulsa «He olvidado mi contraseña».',
    401,
  ),

  // Quien acierta la contraseña pero no tiene ningún negocio (entrega V, 23-sep).
  // Pasaba con la cuenta que se creó solo para el admin: la app pedía su código
  // del segundo factor y, después, decía que no había negocio. Ahora se dice
  // antes, sin pedir código y sin abrir sesión. **No descubre nada**: solo lo lee
  // quien ya ha demostrado la contraseña de esa cuenta.
  sin_negocio: error(
    'sin_negocio',
    'Esta cuenta no tiene ningún negocio en Estook.',
    'Si es la cuenta del panel de administración, entra en estook.com/admin. Si trabajas en un local, pide a quien lo lleva que te dé acceso; y si quieres dar de alta el tuyo, crea una cuenta nueva.',
    403,
  ),

  demasiados_intentos: error(
    'demasiados_intentos',
    'Se han fallado cinco veces seguidas, así que la entrada está parada un rato.',
    'Espera quince minutos y vuelve a intentarlo. Si tienes prisa, quien lleva el local puede darte un PIN nuevo ahora mismo.',
    429,
  ),

  falta_doble_factor: error(
    'falta_doble_factor',
    'Falta el código de tu aplicación de autenticación.',
    'Ábrela y escribe los seis dígitos que enseña ahora.',
    401,
    { texto: 'Escribir el código', accion: 'pedir_doble_factor' },
  ),

  clave_por_cambiar: error(
    'clave_por_cambiar',
    'Antes de nada, pon una contraseña tuya.',
    'La que estás usando te la dio otra persona, así que la sabe alguien más.',
    403,
    { texto: 'Poner mi contraseña', accion: 'ir_a_cambiar_clave' },
  ),

  pin_ocupado: error(
    'pin_ocupado',
    'Ese PIN ya lo tiene otra persona de este local.',
    'Dos personas del mismo local no pueden compartir PIN. Se ha generado otro.',
    409,
    { texto: 'Usar el nuevo', accion: 'aceptar_pin_nuevo' },
  ),

  se_queda_sin_administrador: error(
    'se_queda_sin_administrador',
    'Si le quitas el acceso, el negocio se queda sin nadie que pueda administrarlo.',
    'Nombra antes a otra persona como dirección o administrador de cuenta, o declara un correo de recuperación en Ajustes.',
    409,
    { texto: 'Ir a Ajustes', accion: 'abrir_ajustes_de_organizacion' },
  ),

  // ── El admin (0041) ────────────────────────────────────────────────────────
  //
  // Dos, y los dos son puertas, no fallos. El segundo factor en el admin **no es
  // opcional**: quien entra sin él puede montarlo y nada más.
  falta_activar_doble_factor: error(
    'falta_activar_doble_factor',
    'Para entrar en el admin hace falta el segundo factor.',
    'Móntalo ahora con tu aplicación de autenticación: es un minuto y solo se hace una vez.',
    403,
    { texto: 'Montarlo', accion: 'activar_doble_factor' },
  ),

  // ── Crear cuenta y entrar con Google (0042) ────────────────────────────────
  codigo_incorrecto: error(
    'codigo_incorrecto',
    'Ese código no es correcto.',
    'Si es el de tu aplicación de autenticación, escribe el que enseña ahora. Si te lo hemos mandado por correo, el del último correo: vale media hora.',
    401,
  ),

  espera_un_momento: error(
    'espera_un_momento',
    'Acabamos de mandarte un código.',
    'Espera un minuto antes de pedir otro, y mira también en la carpeta de correo no deseado.',
    429,
  ),

  demasiadas_cuentas: error(
    'demasiadas_cuentas',
    'Se han empezado demasiadas cuentas desde aquí en poco tiempo.',
    `Vuelve a intentarlo dentro de una hora. Si es un error, escríbenos a ${CORREO_DE_AYUDA}.`,
    429,
  ),

  sin_cuenta: error(
    'sin_cuenta',
    'No hay ninguna cuenta de Estook con ese correo.',
    'Crea la tuya: es un minuto, y puedes hacerlo con la misma cuenta de Google.',
    404,
    { texto: 'Crear cuenta', accion: 'crear_cuenta' },
  ),

  todavia_no_disponible: error(
    'todavia_no_disponible',
    'Esto todavía no está disponible.',
    'Estamos terminando de conectarlo. Mientras, usa otra de las formas de entrar.',
    503,
  ),

  se_queda_sin_admin: error(
    'se_queda_sin_admin',
    'Estook no se puede quedar sin nadie con acceso total al admin.',
    'Da antes acceso total a otra persona, y después quita este.',
    409,
  ),

  /**
   * La visita de demostración, que mira todo y no escribe nada (M5).
   *
   * No es un fallo ni una falta de permiso: es lo que se prometió. «Se entra y
   * se sale sin dejar rastro», y la forma de que eso sea verdad es que no haya
   * nada que borrar. Por eso el texto lo cuenta como una característica y el
   * botón lleva a crear una cuenta, que es lo que quiere quien se topa con esto.
   */
  solo_lectura: error(
    'solo_lectura',
    'Esto es una demostración, así que no se guarda nada.',
    'Puedes mirarlo todo y trastear sin miedo. Para trabajar de verdad con tus datos, date de alta.',
    403,
    { texto: 'Quiero mi cuenta', accion: 'salir_de_la_demostracion' },
  ),

  // ── El pago (0048) ─────────────────────────────────────────────────────────
  //
  // La quinta puerta del despachador: lo que dice cómo está la cuenta. **No es un
  // fallo de quien pulsa**, y el texto lo cuenta así, con el botón que lo arregla.
  cuenta_sin_pagar: error(
    'cuenta_sin_pagar',
    'Tu cuenta todavía no tiene un plan pagado.',
    'Elige tu plan para empezar. Si no llevas tú la cuenta, díselo a quien la lleva.',
    402,
    { texto: 'Elegir plan', accion: 'ir_a_suscripcion' },
  ),

  cuenta_en_solo_lectura: error(
    'cuenta_en_solo_lectura',
    'Tu cuenta está en solo lectura.',
    'Puedes verlo todo y llevarte tus datos, pero no apuntar nada hasta que se pague la suscripción. No se ha perdido nada.',
    403,
    { texto: 'Ver mi suscripción', accion: 'ir_a_suscripcion' },
  ),

  pago_sin_abrir: error(
    'pago_sin_abrir',
    'El pago con tarjeta todavía no está abierto.',
    'Tu cuenta está creada y no se pierde. En cuanto se abra, podrás pagar desde aquí.',
    503,
  ),

  pago_no_disponible: error(
    'pago_no_disponible',
    'No hemos podido hablar con el sistema de pago.',
    'No se ha cobrado ni cambiado nada. Inténtalo dentro de un momento.',
    502,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  // Un cambio que se cobra hoy (0223). El plan no cambia hasta que se paga.
  pago_no_pasa: error(
    'pago_no_pasa',
    'El banco no ha aprobado el pago, así que todo sigue como estaba.',
    'No se ha cobrado nada. En Ajustes › Plan y locales › «Tarjeta y facturas» puedes confirmarlo con tu banco, si sale como pendiente, o cambiar la tarjeta y volver a intentarlo.',
    402,
    { texto: 'Ver mi suscripción', accion: 'ir_a_suscripcion' },
  ),

  // Esencial y Pay se enseñan, pero todavía no se contratan (0160).
  plan_proximamente: error(
    'plan_proximamente',
    'Ese plan llega pronto: todavía no se puede contratar.',
    'De momento puedes empezar con Pro, y cambiar cuando llegue. Quien ya lo tenía sigue con él.',
    409,
  ),

  // ── El aparato del local para fichar (H1 · 0068) ───────────────────────────
  //
  // El mismo texto para un PIN que no existe y para uno de otro local: el aparato
  // no dice de quién es un PIN que no es de aquí.
  pin_desconocido: error(
    'pin_desconocido',
    'Ese PIN no es de nadie de este local.',
    'Vuelve a teclearlo. Si no te acuerdas, quien lleva el local te da uno nuevo en un momento.',
    401,
  ),

  aparato_parado: error(
    'aparato_parado',
    'Se han fallado muchos PIN en este aparato, así que hay que esperar un momento.',
    'Vuelve a teclear el tuyo en unos segundos, o en cinco minutos si se han fallado diez seguidos.',
    429,
  ),

  // Estook TPV es de Pro (0120). El aparato no se desvincula ni se borra nada: espera.
  estook_tpv_es_de_pro: error(
    'estook_tpv_es_de_pro',
    'Este local no tiene Estook TPV: es de Pro.',
    'El aparato sigue vinculado y no se ha borrado nada. En cuanto el local pase a Pro o a Pay, entra como siempre. Lo cambia quien lleva la suscripción, en Estook › Ajustes › Plan y locales.',
    403,
  ),

  // El plan de gestión (0231): lo que no lleva, con dónde se cambia.
  gestion_no_lo_lleva: error(
    'gestion_no_lo_lleva',
    'El plan Gestión no lleva esto.',
    'Lo tuyo sigue igual. Si lo necesitas, quien lleva la suscripción puede pasar a otro plan en Ajustes › Plan y locales.',
    403,
  ),

  // Cerrar un local (0234). No se ha borrado nada, y las cajas siguen vinculadas por si se vuelve a abrir.
  local_cerrado: error(
    'local_cerrado',
    'Este local está cerrado en Estook.',
    'No se ha borrado nada: quien lleva la suscripción puede ver y descargar lo suyo, o volver a abrirlo, en Estook › Ajustes › Plan y locales.',
    403,
  ),
  local_se_cierra: error(
    'local_se_cierra',
    'Este local ya ha acabado: no se abren más mesas ni cajas.',
    'Lo que queda abierto se cobra y se cierra como siempre. Si vais a seguir, quien lleva la suscripción lo puede volver a abrir en Estook › Ajustes › Plan y locales.',
    403,
  ),

  // Desde T1 (0107) los aparatos se vinculan en Estook TPV, y desde allí se desvinculan.
  aparato_retirado: error(
    'aparato_retirado',
    'Este aparato ya no está vinculado al local.',
    'Quien lleva el local puede vincularlo otra vez desde Estook TPV: Ajustes del TPV › Aparatos › Añadir aparato.',
    401,
  ),

  // ── T1 · La puerta de Estook TPV (0107) ────────────────────────────────────
  codigo_no_vale: error(
    'codigo_no_vale',
    'Ese código no vale: no existe, ya se ha usado o ha caducado.',
    'Comprueba las seis cifras. Si han pasado más de diez minutos, saca otro en un aparato ya vinculado: Ajustes del TPV › Aparatos › Añadir aparato.',
    400,
  ),

  demasiados_codigos: error(
    'demasiados_codigos',
    'Desde aquí se han probado muchos códigos seguidos.',
    'Espera una hora, o vincula este aparato con el QR desde otra conexión.',
    429,
  ),

  lo_aprueba_un_encargado: error(
    'lo_aprueba_un_encargado',
    'Esto lo aprueba un encargado.',
    'Que un encargado teclee su PIN en este mismo aparato: sirve para esto y una sola vez.',
    403,
  ),

  aparato_de_otra_persona: error(
    'aparato_de_otra_persona',
    'Este móvil es de otra persona: solo entra su PIN.',
    'Usa tu móvil o el aparato del local.',
    403,
  ),

  falta_fichar: error(
    'falta_fichar',
    'Para usar el TPV hay que fichar la entrada.',
    'Ficha la entrada en la caja, o en Estook con el móvil, y entra.',
    403,
  ),

  // ── El PIN y la contraseña (0109) ──────────────────────────────────────────
  demasiados_enlaces: error(
    'demasiados_enlaces',
    'Desde aquí se han pedido muchos enlaces seguidos.',
    'Espera una hora y vuelve a pedirlo. Si corre prisa, quien lleva el local te da un PIN o una contraseña nueva en Equipo.',
    429,
  ),

  // ── Entrar con PIN (0200) ──────────────────────────────────────────────────
  // Cuántos quedan va en `detalle.porque`, que la pantalla enseña debajo.
  pin_incorrecto: error('pin_incorrecto', 'PIN incorrecto.', 'Vuelve a intentarlo.', 401),

  pin_bloqueado: error(
    'pin_bloqueado',
    'PIN bloqueado.',
    'Por seguridad, ese PIN ya no abre Estook. Saca uno nuevo con tu correo.',
    429,
  ),

  aparato_sin_confirmar: error(
    'aparato_sin_confirmar',
    'Hay que confirmar este aparato.',
    'Te mandamos un código al correo.',
    401,
  ),

  // Resend ha rechazado el correo por cómo está configurado: reintentar no lo arregla.
  correo_no_sale: error(
    'correo_no_sale',
    'Ahora mismo no podemos mandar correos.',
    'Entra con Google o con tu contraseña, o vuelve a intentarlo más tarde.',
    503,
  ),

  // ── I · la app instalable (0070) ──────────────────────────────────────────
  hecho_hace_demasiado: error(
    'hecho_hace_demasiado',
    'Esto se hizo sin conexión hace más de una semana, y Estook ya no lo apunta solo.',
    'Pídele a quien lleva el equipo que lo apunte a mano, con su motivo.',
    422,
  ),

  movil_sin_encender: error(
    'movil_sin_encender',
    'Los avisos al móvil todavía no están encendidos en Estook.',
    'Mientras tanto, todo llega a la campana y, lo importante, también al correo.',
    503,
  ),

  correo_de_otra_persona: error(
    'correo_de_otra_persona',
    'Ese correo ya es de otra persona de Estook.',
    'No se ha cambiado nada. Si es la misma persona, se unirán más adelante (M13); mientras, sigue sin correo y entra con su PIN en el aparato del local.',
    409,
  ),

  // ── El alta de facturación (T6 · 1, 0126) ──────────────────────────────────
  facturacion_sin_conectar: error(
    'facturacion_sin_conectar',
    'La facturación todavía no está conectada.',
    'Lo demás de Estook funciona igual. En cuanto la conectemos, este paso se hace desde aquí.',
    503,
  ),

  verifacti_no_contesta: error(
    'verifacti_no_contesta',
    'Verifacti, que lleva tus tickets a Hacienda, no ha contestado ahora.',
    'No se ha perdido nada de lo que has escrito. Espera un minuto y vuelve a darle.',
    502,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  tarjeta_sin_abrir: error(
    'tarjeta_sin_abrir',
    'El cobro con tarjeta todavía no está abierto.',
    'Lo demás de Estook funciona igual. En cuanto lo abramos, lo activas desde aquí.',
    503,
  ),

  tarjeta_no_contesta: error(
    'tarjeta_no_contesta',
    'Nuestro proveedor de pagos no ha contestado ahora.',
    // También sale al «Mirar cómo va», donde no se ha escrito nada: dicho para los dos casos.
    'No se ha perdido nada. Espera un minuto y vuelve a darle.',
    502,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  tarjeta_no_acepta: error(
    'tarjeta_no_acepta',
    'Nuestro proveedor de pagos no acepta algún dato.',
    'Los que tienes que mirar están marcados en rojo. Corrígelos y vuelve a mandarlo.',
    422,
  ),

  // Uber Eats (M29 · 1 · 2, 0183): sin sus claves, que no contesta y que dice que no.
  uber_sin_abrir: error(
    'uber_sin_abrir',
    'Uber Eats todavía no está abierto en Estook.',
    'Lo demás funciona igual. En cuanto lo abramos, lo conectas desde Ajustes › Integraciones.',
    503,
  ),

  uber_no_contesta: error(
    'uber_no_contesta',
    'Uber no ha contestado ahora.',
    'No se ha perdido nada: espera unos segundos y vuelve a darle.',
    502,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  uber_no_acepta: error(
    'uber_no_acepta',
    'Uber no lo deja hacer.',
    'Lo que dice Uber va en el aviso. Míralo en Uber Eats Orders.',
    409,
  ),

  // Glovo (M29 · Glovo · 1, 0184): sin su clave, que no contesta y que dice que no.
  glovo_sin_abrir: error(
    'glovo_sin_abrir',
    'Glovo todavía no está abierto en Estook.',
    'Lo demás funciona igual. En cuanto lo abramos, lo conectas desde Ajustes › Integraciones.',
    503,
  ),

  glovo_no_contesta: error(
    'glovo_no_contesta',
    'Glovo no ha contestado ahora.',
    'No se ha perdido nada: espera unos segundos y vuelve a darle.',
    502,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  glovo_no_acepta: error(
    'glovo_no_acepta',
    'Glovo no lo deja hacer.',
    'Lo que dice Glovo va en el aviso. Míralo en el panel de Glovo.',
    409,
  ),

  // El 3-dic, el primer alta de IKATZ salió como «no ha contestado» y era un ajuste que faltaba
  // en el panel del proveedor (la comisión por defecto). No es nada del dueño: se dice así.
  tarjeta_sin_preparar: error(
    'tarjeta_sin_preparar',
    'El cobro con tarjeta no está listo de nuestro lado.',
    'No es nada de lo que has escrito, y no se ha perdido. Ya nos ha llegado el aviso: en cuanto esté, vuelve a darle.',
    503,
  ),

  nif_no_vale: error(
    'nif_no_vale',
    'Ese NIF no tiene la forma que toca.',
    'Míralo en una factura tuya o en las escrituras, y escríbelo otra vez.',
    422,
  ),

  nif_no_esta_en_hacienda: error(
    'nif_no_esta_en_hacienda',
    'Hacienda no tiene ese NIF a ese nombre.',
    'Comprueba el NIF y el nombre como salen en tus papeles de Hacienda: tienen que coincidir.',
    422,
  ),

  nif_de_otra_empresa: error(
    'nif_de_otra_empresa',
    'Ese NIF ya es de otra cuenta de Estook.',
    `Si es tuyo, escríbenos a ${CORREO_DE_AYUDA} y lo vemos contigo.`,
    409,
  ),

  nif_no_se_cambia: error(
    'nif_no_se_cambia',
    'El NIF de una empresa ya dada de alta no se cambia.',
    'Otro NIF es otra empresa: créala aparte y elígela en este local.',
    409,
  ),

  titular_sin_permiso: error(
    'titular_sin_permiso',
    'Quien autoriza ante Hacienda tiene que poder hacer el alta en este local.',
    'Elige a alguien que lleve la facturación. La dirección se la da en «Quién la lleva».',
    422,
  ),

  solo_el_titular: error(
    'solo_el_titular',
    'La autorización ante Hacienda solo la da el titular de la empresa o su representante.',
    'Pídele que entre en Estook y la haga desde aquí. Nadie más puede, aunque sea gerente.',
    403,
  ),

  solo_la_direccion: error(
    'solo_la_direccion',
    'Quién lleva la facturación lo decide la dirección.',
    'Pídeselo a quien creó la cuenta de Estook.',
    403,
  ),

  no_puede_llevarla: error(
    'no_puede_llevarla',
    'Esa persona no puede llevar la facturación de este local.',
    'Se le da a quien manda en el local: gerente, area manager, administrador de cuenta o gestoría.',
    422,
  ),

  es_el_titular: error(
    'es_el_titular',
    'Es quien firma ante Hacienda: no se le puede quitar.',
    'Cambia antes el titular en el paso 1 y luego se la quitas.',
    409,
  ),

  empresa_en_real: error(
    'empresa_en_real',
    'Una empresa que ya factura de verdad no se quita del local.',
    `Sus tickets los firmó ella. Si el local cambia de dueño, escríbenos a ${CORREO_DE_AYUDA} y lo vemos.`,
    409,
  ),

  falta_la_facturacion: error(
    'falta_la_facturacion',
    'Antes de cobrar, acaba tu facturación.',
    'Cada cobro lleva su ticket, y sin ella Estook no lo puede hacer. La pone quien lleva el local, en Ajustes › Facturación.',
    409,
  ),

  falta_la_empresa: error(
    'falta_la_empresa',
    'Primero van los datos de tu empresa.',
    'Vuelve al paso 1 y guárdalos: lo demás sale de ahí.',
    409,
  ),

  series_repetidas: error(
    'series_repetidas',
    'Las tres series tienen que ser distintas.',
    'Cambia las letras de una: lo normal es T para los tickets, F para las facturas y R para las rectificativas.',
    422,
  ),

  serie_no_vale: error(
    'serie_no_vale',
    'Una serie lleva letras y números en mayúscula, con guiones en medio, y hasta 20.',
    'Por ejemplo, T-IKA. El año y el número los pone Estook.',
    422,
  ),

  serie_de_otro_local: error(
    'serie_de_otro_local',
    'Esa serie ya la usa otro local de la misma empresa.',
    'Cada local numera la suya: cambia las letras de esta.',
    409,
  ),

  alta_parada: error(
    'alta_parada',
    'La facturación de este local está parada.',
    'Arriba se explica por qué y si es para siempre o un «todavía no».',
    409,
  ),

  empresa_de_pruebas: error(
    'empresa_de_pruebas',
    'La empresa de pruebas es de Verifacti: aquí no se cambia ni se firma.',
    'Es para probar. Sus datos y su autorización ante Hacienda son cosa de Verifacti, no tuya.',
    409,
  ),

  sin_envio_todavia_no: error(
    'sin_envio_todavia_no',
    'Facturar sin envío todavía no se puede elegir.',
    'El proveedor de Estook no lo hace y lo está construyendo Estook. Mientras, se factura con VERI*FACTU, que es la recomendada.',
    409,
  ),

  fuera_solo_con_el_sii: error(
    'fuera_solo_con_el_sii',
    'Fuera de VERI*FACTU va solo una empresa en el SII.',
    'Se cambia en el paso 2, contestando si tu empresa lleva los libros por el SII.',
    409,
  ),

  firma_sin_cobrar: error(
    'firma_sin_cobrar',
    'Verifacti no ha podido cobrar la firma a Estook.',
    'Es cosa nuestra, no tuya: ya lo estamos viendo. Vuelve a intentarlo en un rato.',
    503,
  ),

  faltan_condiciones: error(
    'faltan_condiciones',
    'Todavía faltan condiciones para pasar a real.',
    'Márcalas en la lista de las once, con dónde está cada prueba, y vuelve a darle.',
    409,
  ),

  empresa_sin_terminar: error(
    'empresa_sin_terminar',
    'Esa empresa no tiene el alta terminada.',
    'Le faltan el alta en Verifacti o la autorización ante Hacienda.',
    409,
  ),

  sin_tickets_ahi: error(
    'sin_tickets_ahi',
    'Ahí Estook todavía no puede hacer tickets.',
    'Pasa con el domicilio fiscal en el País Vasco o en Navarra, y con el local en Ceuta o en Melilla. Lo que ya has emitido sigue igual.',
    409,
  ),

  hay_una_caja_abierta: error(
    'hay_una_caja_abierta',
    'Hay una caja abierta.',
    'Con ese cambio no se podrían hacer más tickets. Cierra primero la caja, para que nadie se quede sin el suyo, y vuelve a guardarlo.',
    409,
  ),

  no_es_de_la_casa: error(
    'no_es_de_la_casa',
    'La empresa de pruebas solo va en una cuenta de la casa.',
    'Un cliente de verdad hace el alta con su NIF.',
    409,
  ),

  // ── Los PDF (0068) ─────────────────────────────────────────────────────────
  pdf_sin_encender: error(
    'pdf_sin_encender',
    'Los PDF todavía no están encendidos.',
    'Todo lo demás funciona igual, y lo que querías está en la pantalla. En cuanto se enciendan, este botón lo descarga.',
    503,
  ),

  pdf_no_disponible: error(
    'pdf_no_disponible',
    'No hemos podido hacer el PDF ahora.',
    'No se ha perdido nada. Espera unos segundos y vuelve a pedirlo.',
    502,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  // ── Cosas que ya han pasado ────────────────────────────────────────────────
  ya_hecho: error(
    'ya_hecho',
    'Esto ya estaba hecho.',
    'No se ha duplicado nada. Puedes seguir tranquilo.',
    200,
  ),

  lo_cambio_otra_persona: error(
    'lo_cambio_otra_persona',
    'Alguien ha cambiado esto mientras lo tenías abierto.',
    'Mira qué ha cambiado y decide si quieres conservar lo tuyo.',
    409,
    { texto: 'Ver qué ha cambiado', accion: 'comparar_versiones' },
  ),

  periodo_cerrado: error(
    'periodo_cerrado',
    'Ese periodo ya está cerrado.',
    'Se puede reabrir dejando escrito el motivo, o corregirlo con un ajuste con fecha de hoy.',
    409,
    { texto: 'Reabrir con motivo', accion: 'abrir_reapertura' },
  ),

  // M16a (0105): un día cerrado no se cambia sin reabrirlo. Lo devuelve también a una app
  // de antes que todavía tenga «Corregir»: la pantalla nueva ya no lo ofrece.
  jornada_cerrada: error(
    'jornada_cerrada',
    'Ese día ya está cerrado.',
    'Para cambiar algo, pulsa «Reabrir» en su cierre y escribe por qué.',
    409,
  ),

  jornada_abierta: error(
    'jornada_abierta',
    'Ese día no está cerrado.',
    'No hace falta reabrirlo: se puede cerrar directamente.',
    409,
  ),

  // ── Lo que se pide ─────────────────────────────────────────────────────────
  // Una merma de más de lo que hay (23-sep). El motivo concreto —cuánto queda y
  // cuánto se tira— va en `detalle.porque`, que la pantalla enseña debajo.
  mas_de_lo_que_hay: error(
    'mas_de_lo_que_hay',
    'No se puede tirar más de lo que hay.',
    'Pon lo que se tira de verdad. Si hay más de lo que dice Estook, apunta antes lo que ha llegado o haz inventario.',
    422,
  ),

  // Compras (0199, apartado 15): nada se registra dos veces.
  ya_registrado: error(
    'ya_registrado',
    'Este albarán ya está registrado.',
    'Si entrara dos veces, tu almacén diría que tienes el doble.',
    409,
  ),

  // La Auditoría 3 (M4): lo que llega a la API no pasa de 16 MB.
  demasiado_grande: error(
    'demasiado_grande',
    'Lo que mandas pesa demasiado.',
    'Si es un fichero, que no pase de 10 MB; si son fotos, mándalas de pocas en pocas.',
    413,
  ),

  faltan_datos: error(
    'faltan_datos',
    'Falta algo por rellenar.',
    'Los campos que faltan están marcados debajo.',
    422,
  ),

  no_existe: error(
    'no_existe',
    'Eso ya no está.',
    'Puede que se archivara. Búscalo en el histórico.',
    404,
  ),

  // ── M20C · 2 · Cobrar sin internet (0157) ──────────────────────────────────
  // Lo hecho sin internet en un aparato que necesita lo de otro (el efectivo que dejó un comandero, o
  // sus cobros antes del cierre): no es un fallo, se vuelve a intentar solo, en su orden.
  todavia_no: error(
    'todavia_no',
    'Esto espera a que suba lo de otro aparato.',
    'No hay que hacer nada: se sube solo en cuanto llegue lo del otro aparato.',
    409,
  ),

  // ── El almacén (3-oct) ─────────────────────────────────────────────────────
  // Santi sacó 2.000 kg de atún donde había 6,6 y nada le preguntó: el stock en
  // negativo se permite (Manifiesto 28), pero no sin que alguien lo confirme.
  no_consta_tanto: error(
    'no_consta_tanto',
    'Sale más de lo que consta en cámara.',
    'Revisa la cantidad y la unidad. Si de verdad ha salido eso, confírmalo y quedará en negativo.',
    409,
  ),

  // Un plato con ventas no se borra (0198): sus comandas y lo que bajó del almacén son suyos.
  plato_ya_vendido: error(
    'plato_ya_vendido',
    'Este plato ya se ha vendido y no se puede borrar.',
    'Archívalo: sale de la carta y del TPV, y sus ventas se conservan.',
    409,
  ),

  no_se_puede_anular: error(
    'no_se_puede_anular',
    'Ese movimiento no se puede anular.',
    'Si está mal lo que hay, corrígelo con «¿No cuadra?». Lo que llegó con un albarán se corrige en Compras.',
    409,
  ),

  // ── Fiscalidad ─────────────────────────────────────────────────────────────
  fiscal_sin_regla: error(
    'fiscal_sin_regla',
    'No hay una regla fiscal para esta operación.',
    'Estook no se inventa un impuesto. Revisa el territorio y la actividad del local, o dinos qué falta y la añadimos.',
    422,
    { texto: 'Revisar los datos del local', accion: 'abrir_ajustes_fiscales' },
  ),

  fiscal_ambiguo: error(
    'fiscal_ambiguo',
    'Hay dos reglas fiscales que encajan igual de bien, y no se puede elegir por ti.',
    'Se necesita una regla más concreta. Avísanos con lo que estabas haciendo y lo resolvemos.',
    422,
  ),

  // ── Cuando algo se rompe de verdad ─────────────────────────────────────────
  //
  // **Este texto decía otra cosa, y era mentira.** Decía «lo que has apuntado se
  // guarda en el móvil y sube solo cuando vuelva la señal», y no hay nada que lo
  // guarde: no existe cola de salida en el navegador, así que un comando que se
  // cae sin conexión **se pierde entero**.
  //
  // Es exactamente el fallo que este proyecto persigue desde M4 —prometer algo
  // que no se hace— y en el peor sitio posible: quien está en una cámara sin
  // cobertura lee que ya está guardado, cierra la aplicación y se va.
  //
  // La cola de verdad es trabajo aparte y está apuntada en ESTADO.md. Hasta que
  // exista, esto dice lo que pasa y qué hacer.
  sin_conexion: error(
    'sin_conexion',
    'No hay conexión.',
    'Lo que has escrito sigue en la pantalla: vuelve a darle cuando tengas señal.',
    503,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),

  fallo_nuestro: error(
    'fallo_nuestro',
    'Se nos ha roto algo por dentro.',
    'No es cosa tuya y no has perdido nada. Ya lo estamos viendo; inténtalo en un minuto.',
    500,
    { texto: 'Reintentar', accion: 'reintentar' },
  ),
} as const satisfies Record<string, ErrorDeEstook>;

export type CodigoDeError = keyof typeof ERRORES;

/**
 * **Estook no responde** (0219): hay internet, pero la base o el servidor están caídos. Es el mismo código
 * que quedarse sin conexión, porque se hace lo mismo —el TPV sigue solo y sube lo suyo al volver—, y dice
 * la verdad: no es el wifi del local.
 */
export const ESTOOK_NO_RESPONDE: ErrorDeEstook = {
  ...ERRORES.sin_conexion,
  quePasa: 'Estook no responde.',
  queSePuedeHacer:
    'No es tu internet. Lo que has escrito sigue en la pantalla: prueba en un minuto.',
};

export function errorDeEstook(codigo: CodigoDeError): ErrorDeEstook {
  return ERRORES[codigo];
}

/** El texto entero, para enseñarlo donde no cabe un botón. */
export function comoFrase(codigo: CodigoDeError): string {
  const el = ERRORES[codigo];
  return `${el.quePasa} ${el.queSePuedeHacer}`;
}
