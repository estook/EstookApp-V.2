/**
 * @estook/dominio · tipos, reglas puras y calculos. Sin red y sin base de datos.
 *
 * M1 trajo el vocabulario del modelo maestro: los cuatro alcances, los doce
 * roles, los idiomas y el catalogo maestro.
 *
 * M2 trae los motores transversales. Van aqui, y no en el servidor, porque son
 * calculo puro: las mismas cuentas tienen que dar lo mismo en el servidor que en
 * la pantalla, y con un solo dueno (regla 6).
 */

// ── M1 · el modelo maestro ────────────────────────────────────────────────────
export {
  ALCANCES,
  ALCANCES_DE_MEMBRESIA,
  ROLES,
  ALCANCE_DEL_ROL,
  IDIOMAS,
  NOMBRE_DEL_IDIOMA,
  POLITICAS_MAESTRAS,
  TIPOS_MAESTROS,
  NUNCA_SE_HEREDA,
} from './alcances.ts';

export type {
  Alcance,
  AlcanceDeMembresia,
  Rol,
  Idioma,
  PoliticaMaestra,
  TipoMaestro,
} from './alcances.ts';

// ── M2 · dinero · centimos enteros, nunca coma flotante (regla 9) ─────────────
export {
  CERO,
  A_QUIEN_VA_EL_RESTO,
  centimos,
  desdeEuros,
  suma,
  resta,
  porCantidad,
  porFraccion,
  repartirEnPartesIguales,
  enEuros,
  conSimbolo,
  entreFactor,
} from './dinero.ts';

export type { Centimos } from './dinero.ts';

// ── M2 · tiempo · la fecha operativa la decide el servidor (regla 10) ─────────
export {
  CORTE_POR_DEFECTO,
  esZonaHoraria,
  fechaOperativa,
  horaDeCorte,
  elMinutoDeLaJornada,
  jornadaDe,
  fechaEnElLocal,
  horaEnElLocal,
  instanteEnElLocal,
  laJornadaEntera,
  diaDeLaSemana,
  masDias,
  diasEntre,
  esAnterior,
  estaVigente,
  TRAMOS_QUE_SE_MIRAN,
  DIAS_DEL_TRAMO,
  NOMBRE_DEL_TRAMO,
  NOMBRE_CORTO_DEL_TRAMO,
  esTramoQueSeMira,
  desdeCuandoMira,
} from './tiempo.ts';

export type { FechaOperativa, HoraDeCorte, JornadaEntera, TramoQueSeMira } from './tiempo.ts';

// ── M2 · unidades y coste · precio ÷ factor ─────────────────────────────────────────────────────
export {
  SIN_EXISTENCIAS,
  FACTOR_SIN_VERIFICAR,
  milesimas,
  cantidad,
  costePorUnidadDeUso,
  costeDeLinea,
  costeDeLineaDesdeCompra,
  precioMedioPonderado,
  valorDeLasExistencias,
  comoPrecioPorUnidad,
} from './coste.ts';

export type { Milesimas, Cantidad, Conversion, Existencias } from './coste.ts';

// ── M2 · fiscal · un producto no tiene tipo; lo tiene la operacion ────────────
export {
  TERRITORIOS,
  REGIMENES,
  REGIMEN_DEL_TERRITORIO,
  NATURALEZAS,
  MODOS_DE_CONSUMO,
  CATEGORIAS_FISCALES,
  ACTIVIDADES,
  MODOS_DE_PRECIO,
  resolver,
  copiaFiscalDe,
  desglosar,
  LO_QUE_PUEDE_SER,
  TIPOS_PARA_HACIENDA,
  elTipoParaHacienda,
  laMasAlta,
  loQueProponeEstook,
  laPreguntaDeLaDuda,
  elGrupoDeLaCategoria,
  loQueEsPorElNombre,
  loQueEsElProducto,
  elNombreCortoDelTipo,
  losTiposDelGrupo,
  losEjemplosDelAlmacen,
  comoSeVende,
  elTipoDeLaLinea,
  lasLetrasDelLocal,
  conSusLetras,
  repartirEnProporcion,
  lasLineasConSuTipo,
  repartirPorTipo,
} from './fiscal/index.ts';

export type {
  Territorio,
  Regimen,
  Naturaleza,
  ModoDeConsumo,
  CategoriaFiscal,
  Actividad,
  ReglaFiscal,
  ContextoFiscal,
  Resolucion,
  CopiaFiscal,
  ModoDePrecio,
  LineaAFacturar,
  GrupoFiscal,
  Desglose,
  LoQuePuedeSer,
  TipoParaHacienda,
  LoQueSabeEstookDeUnPlato,
  LoQuePropone,
  LoQueEsElProducto,
  LaPreguntaDeLaDuda,
  ComoSeVende,
  LosTiposPorCategoria,
  LosTiposDelLocal,
  PlatoQueSeCobra,
  DeUnMenu,
  LineaConSuTipo,
} from './fiscal/index.ts';

// ── M2 · textos · espanol de Espana, sin jerga y sin emojis ───────────────────
export {
  JERGA_PROHIBIDA,
  revisarTexto,
  plural,
  enumerar,
  diaYMes,
  fechaEnLetra,
  fechaCorta,
  conUnidad,
  conUnidadAproximada,
  comoPorcentaje,
  haceCuanto,
} from './textos.ts';

// ── M2 · errores · que ha pasado, que se puede hacer y con que boton ──────────
export { ERRORES, ESTOOK_NO_RESPONDE, errorDeEstook, comoFrase } from './errores.ts';
export type { ErrorDeEstook, CodigoDeError } from './errores.ts';

// ── M2 · recalculo · precio, elaboracion, plato, margen, aviso ────────────────
export {
  ORDEN_DEL_RECALCULO,
  DISPARADORES,
  pasosPara,
  colaPara,
  claveDeCola,
} from './recalculo.ts';
export type { PasoDelRecalculo, Disparador } from './recalculo.ts';

// ── M4 · a donde se entra · las seis comprobaciones ──────────────────────────
export { DESTINOS, aDondeEntra } from './destino.ts';
export type { Destino, QuienAcabaDeEntrar, ResolucionDeDestino } from './destino.ts';

// ── M5 · el alta de un local · los ocho pasos ────────────────────────────────
export {
  PASOS_DEL_ALTA,
  CODIGOS_DE_PASO,
  CUANTOS_PASOS,
  esPasoDelAlta,
  pasoNumero,
  numeroDelPaso,
  TIPOS_DE_LOCAL,
  NOMBRE_DEL_TIPO,
  esTipoDeLocal,
  comoVa,
} from './onboarding.ts';

export type { PasoDelAlta, TipoDeLocal, ComoVaElAlta, Progreso } from './onboarding.ts';

// ── Entrega O · los objetivos y su semáforo (0047) ─────────────────────────
export {
  CLAVES_DE_OBJETIVO,
  CLAVES_DEL_ALTA,
  CLAVES_EN_FRACCION,
  NOMBRE_DEL_OBJETIVO,
  QUE_ES_EL_OBJETIVO,
  LO_NORMAL_EN_EL_SECTOR,
  MERMA_DE_PARTIDA,
  LO_QUE_SE_JUZGA,
  NOMBRE_DE_LO_QUE_SE_JUZGA,
  FRANJA_EN_PUNTOS,
  FRANJA_DE_VENTAS,
  esClaveDeObjetivo,
  vaEnFraccion,
  comoVaFrenteAlObjetivo,
  objetivoDelCostePrimo,
  mermaSobreCompras,
  lasCifrasDelSemaforo,
  enPuntos,
} from './objetivos.ts';
export type {
  ClaveDeObjetivo,
  ClaveDelAlta,
  ClaveEnFraccion,
  Semaforo,
  QueSeJuzga,
  LoQueSeSabeDeLaSemana,
  ObjetivosVigentes,
  CifraDelSemaforo,
} from './objetivos.ts';

// ── Entrega O · la dirección de la carta, la del QR (0047) ──────────────────
export {
  DIRECCION_DE_ESTOOK,
  ENLACES_RESERVADOS,
  LARGO_DEL_ENLACE,
  LO_QUE_LE_PASA_AL_ENLACE,
  comoEnlace,
  direccionDeLaCarta,
  laCartaDeLaDireccion,
  loQueLePasaAlEnlace,
} from './carta.ts';
export type { ProblemaDelEnlace } from './carta.ts';

// ── T6 · 2 · 3 · Pide tu factura (0141): la página del cliente ────────────────
export {
  CAMINO_DE_LA_FACTURA,
  INTENTOS_DE_LA_PAGINA,
  direccionParaPedirLaFactura,
  elCodigoEscrito,
  elCodigoParaEnsenar,
  fechaDelTicket,
  laFacturaDeLaDireccion,
  queDiceLaPagina,
  seDescargaElTicket,
} from './pide-tu-factura.ts';
export type { ClaseDeIntento, LoQueDiceLaPagina } from './pide-tu-factura.ts';

// ── M9 · 1 · los canales de venta (0086) ─────────────────────────────────────
export {
  CANALES_DE_VENTA,
  CODIGOS_DE_CANAL,
  comisionDe,
  comoEsElCanal,
  precioEnElCanal,
} from './canales.ts';
export type { CanalDeVenta, ComoEsElCanal } from './canales.ts';

// ── M9 · 2 · las fichas y el escandallo (0087) ───────────────────────────────
export {
  DESVIACION_DE_LOS_PLATOS_A_LA_VISTA,
  aCentimos,
  aDiezCentimosHaciaArriba,
  alergenosDeLaReceta,
  comoSeLeeLaCantidad,
  convertir,
  enLaUnidadDelProducto,
  unidadesDelProducto,
  costeDeLaReceta,
  costePorUnidadDeLaElaboracion,
  desviacionDeLosPlatos,
  enMilesimasEnteras,
  escandalloDelPlato,
  juntarLoRepetido,
  loQueDebiaGastarse,
  mediaEnPuntos,
  parteDelCoste,
  queCambioEnLaReceta,
  seLlevaASiMisma,
  sonCompatibles,
  unidadParaEscribir,
  unidadesQueSirven,
  // M9 · 3 (0092 y 0093)
  PARECIDO_PARA_PROPONER,
  comoSeLeeEscalada,
  comoSeLeenLasRaciones,
  costeAproximado,
  elProductoQueSeParece,
  elQueMasLoMovio,
  factorParaRaciones,
  factorParaUnIngrediente,
  laRecetaQueSeParece,
  porRacion,
  racionesRedondeadas,
  rayasQueCruza,
  elCosteDeLoQueSeElige,
} from './escandallo.ts';
export type { GrupoQueSeElige, LoQueMovioUnIngrediente, RayaQueCruza } from './escandallo.ts';
export type {
  CanalParaElMargen,
  CosteDeUnaLinea,
  CosteDeUnaReceta,
  DesviacionDeUnProducto,
  ElaboracionDelEscandallo,
  EscandalloDelPlato,
  LibroDeRecetas,
  LineaDelEscandallo,
  LineaQueSeEscribe,
  LineaQueSeLee,
  MargenEnUnCanal,
  ProductoDelEscandallo,
  UnidadDelProducto,
  RecetaQueSeLee,
  VendidoConSuReceta,
} from './escandallo.ts';

// ── M20 · 1 · lo vendido baja del almacén (0149) ─────────────────────────────
export {
  VUELVE_AL_ALMACEN_CON,
  aCuatroDecimales,
  elFoodCost,
  loQueBajaUnPlato,
  loQueVuelve,
  loVendidoPorProducto,
  sinLoCorregido,
} from './lo-vendido.ts';
export type {
  LibroQueBaja,
  LineaCobrada,
  LoCorregidoDeUnaLinea,
  LoQueBaja,
  LoVendidoPorProducto,
  OpcionQueBaja,
  PlatoCobrado,
  ProductoQueBaja,
  ProductoVendido,
} from './lo-vendido.ts';

// ── Lo que no cuadra en el almacén, y por qué (0199, 27) ─────────────────────
export {
  CAUSAS_DE_NO_CUADRAR,
  SIN_CONTAR_PARA_JUNTARLOS,
  porQueNoCuadra,
  yaEstariaAlContar,
} from './no-cuadra.ts';
export type {
  CausaDeNoCuadrar,
  LoQueSeSabeDelNegativo,
  PedidoSinRecibir,
  PlatoQueLoResta,
  PorQueNoCuadra,
  SalidaAMano,
} from './no-cuadra.ts';

// ── Entrega O · lo de hoy, por urgencia (0047) ───────────────────────────────
export { NOMBRE_DEL_ESCALON, loDeHoy, ordenarLoDeHoy } from './hoy.ts';
export type { Escalon, AppDeLoDeHoy, CosaDeHoy, LoQueHayHoy, MiTurnoDeHoy } from './hoy.ts';

// ── M4 · las reglas de acceso que la pantalla tambien necesita ───────────────
//
// El minimo de la contraseña lo comprueba el servidor, y ahi se queda la
// decision. Aqui vive el numero, para que el texto de ayuda de la pantalla y la
// regla que la rechaza no puedan discrepar (regla 6).
export {
  LARGO_MINIMO_DE_CLAVE,
  REQUISITOS_DE_LA_CLAVE,
  claveDeUnSoloUso,
  porQueNoValeLaClave,
  porQueNoValeLaTemporal,
  type RequisitoDeLaClave,
} from './acceso.ts';

// ── M5 · parecido por trigramas · el mismo metodo que pg_trgm ────────────────
//
// Vivia en `@estook/ui` desde M3. Se muda aqui porque el servidor lo necesita
// para proponer el mapeo de columnas de una importacion, y copiarlo habria roto
// la regla 6. `@estook/ui` lo reexporta.
export { sinAcentos, trigramas, parecido, comoCodigo } from './parecido.ts';

// ── M5 · el catalogo de referencia ───────────────────────────────────────────
export {
  UNIDADES_DE_USO,
  esUnidadDeUso,
  ALERGENOS,
  NOMBRE_DEL_ALERGENO,
  NOMBRE_CORTO_DEL_ALERGENO,
  COLOR_DEL_ALERGENO,
  esAlergeno,
  comoSaleElCoste,
} from './referencia.ts';

export type { UnidadDeUso, Alergeno } from './referencia.ts';

// ── M6 · inventario · el libro de movimientos y la capa que predice ──────────
//
// Toda la aritmetica del stock vive aqui y no en la base de datos: el precio
// medio ponderado ya tenia dueno en `coste.ts` desde M2, y escribirlo otra vez
// en un disparador de Postgres serian dos duenos del mismo calculo (regla 6).
export {
  TIPOS_DE_MOVIMIENTO,
  CAMARA_VACIA,
  VENTANA_DE_CONSUMO,
  DIAS_MINIMOS_PARA_PREDECIR,
  DIAS_DE_COBERTURA_OBJETIVO,
  DIAS_PARA_REPARTIR_POR_SEMANA,
  ESTADOS_DEL_STOCK,
  NOMBRE_DEL_ESTADO,
  NOMBRE_CORTO_DEL_AVISO,
  avisa,
  leFalta,
  esTipoDeMovimiento,
  siguienteEstado,
  reconstruir,
  elMedioSinLoAnulado,
  ajusteHasta,
  noPareceLoQueHay,
  consumoMedioDiario,
  pesosDeLaSemana,
  gastoEntre,
  diasDeCobertura,
  previsionDeAgotamiento,
  diaDeAgotamiento,
  comoEsta,
  urgenciaDe,
  comoHaCambiado,
} from './almacen.ts';

export type {
  TipoDeMovimiento,
  EstadoDelStock,
  LineaGuardada,
  Movimiento,
  Salida,
  Consumo,
  EstadoDeExistencias,
  Sugerencia,
  CambioDePrecio,
} from './almacen.ts';

// ── M6½ · equipo · horas, lo que cuestan y el horario de siempre ─────────────
//
// Las horas se cuentan **en minutos enteros** y se redondean una sola vez y al
// final, porque el resultado acaba en una nomina. Vive aqui y no en el servidor
// porque la misma cuenta la hacen el resumen del mes, la pantalla de fichar y el
// perfil de cada persona (regla 6).
export {
  DIAS_DE_LA_SEMANA,
  AVISAR_ANTES_DE_ENTRAR,
  TURNO_SOSPECHOSO_DESDE,
  laSalidaSeHaOlvidado,
  minutos,
  duracionDelTurno,
  loQueLlevaDentro,
  comoSeLeenLasHoras,
  enHoras,
  costeDeUnaHora,
  loQueCuesta,
  elSueldoDeEseDia,
  loQueCuestanSusDias,
  comoVaConSuContrato,
  minutosDeSegundos,
  MARGEN_DE_RETRASO_DE_FABRICA,
  MARGENES_DE_RETRASO,
  llegoTarde,
  comoSeLlamaElDia,
  minutosHasta,
} from './equipo.ts';

export type { Minutos, FormaDeRetribucion, Retribucion, SueldoConFechas } from './equipo.ts';

// ── El repaso del 9-oct · las incidencias del equipo (0081) ─────────────────
export {
  TIPOS_DE_INCIDENCIA,
  NOMBRE_DEL_TIPO_DE_INCIDENCIA,
  GRUPOS_DE_INCIDENCIAS,
  NOMBRE_DEL_GRUPO_DE_INCIDENCIAS,
  MOTIVOS_DE_JUSTIFICACION,
  NOMBRE_DEL_MOTIVO,
  esTipoDeIncidencia,
  esGrupoDeIncidencias,
  grupoDeLaIncidencia,
  seJustifica,
  laJustificacionPideNota,
  loQuePaso,
  cuantoTarde,
  comoSeLeenLosMetros,
  cuantasPorGrupo,
  cuentaEnLaCifra,
} from './incidencias.ts';

export type {
  TipoDeIncidencia,
  GrupoDeIncidencias,
  MotivoDeJustificacion,
  LoQuePaso,
} from './incidencias.ts';

// ── M6½ · merma · el motivo manda, y la partida sale del motivo ──────────────
//
// «La comida del personal no es merma, ni las invitaciones: van con motivo propio
// y como partida aparte, o el food cost miente» (Manifiesto 28).
export {
  MOTIVOS_DE_MERMA,
  MOTIVOS_PARA_APUNTAR_A_MANO,
  PARTIDAS_DE_MERMA,
  NOMBRE_DEL_MOTIVO_DE_MERMA,
  QUE_ES_CADA_MOTIVO,
  NOMBRE_DE_LA_PARTIDA,
  QUE_ES_CADA_PARTIDA,
  esMotivoDeMerma,
  partidaDe,
  valorDeLaMerma,
  mediaPorDia,
  sePuedeTirar,
} from './merma.ts';

export type { MotivoDeMerma, PartidaDeMerma, SePuedeTirar } from './merma.ts';

// ── M6½ · el cierre de caja · con TPV o sin el, la misma tabla ───────────────
export {
  COMO_SE_CIERRA,
  TPVS,
  NOMBRE_DE_COMO_SE_CIERRA,
  QUE_ES_CADA_FORMA_DE_CERRAR,
  ORIGENES_DEL_CIERRE,
  NOMBRE_DEL_ORIGEN_DEL_CIERRE,
  ticketMedio,
  loQueNoCuadra,
  porcentajeDe,
  foodCostSinIva,
  ventasSinImpuesto,
  propuestaDeVentas,
  leerUnCsvDeCierre,
  precioPorUnidad,
  importeDeLinea,
  claveDePlato,
} from './cierre.ts';

export type { ComoSeCierra, OrigenDelCierre, LineaDeCierre, LoQueTraeElCsv } from './cierre.ts';

// ── M7 · compras · qué pedir, cuándo llega, qué ha llegado y si cuadra ───────
//
// La sugerencia de la ficha de un producto, la del pedido de un proveedor y la de
// «hoy toca pedir» son **la misma cuenta**, y por eso tiene un solo dueño.
export {
  MARGEN_DE_SEGURIDAD,
  INCIDENCIAS,
  NOMBRE_DE_LA_INCIDENCIA,
  proximoReparto,
  comoSeLePide,
  cuandoCae,
  cuantoPedir,
  precioPorFormato,
  comoSePide,
  importeEstimado,
  totalDelPedido,
  comoVaElMinimo,
  textoDelPedido,
  dondeSeEntrega,
  numeroParaWhatsApp,
  enlaceDeWhatsApp,
  enlaceDeCorreo,
  lineaRecibida,
  incidenciasDe,
  conciliar,
  quienLoDejaMejor,
  puntualidad,
} from './compras.ts';

export type {
  CalendarioDeReparto,
  ProximoReparto,
  LoQueHay,
  SugerenciaDeCompra,
  CuandoLlega,
  TotalDelPedido,
  ComoVaElMinimo,
  DondeSeEntrega,
  LineaParaMandar,
  PedidoParaMandar,
  LineaQueLlega,
  LineaRecibida,
  Incidencia,
  AlbaranParaConciliar,
  Conciliacion,
  PrecioDeUnProveedor,
  Comparacion,
  Puntualidad,
} from './compras.ts';

// ── M7 · el Calendario · los módulos publican, el Calendario pinta ───────────
export { CAPAS, NOMBRE_DE_LA_CAPA, APP_DE_LA_CAPA, esCapa, desplegar } from './calendario.ts';
export {
  TIPOS_DE_RECORDATORIO,
  esTipoDeRecordatorio,
  NOMBRE_DEL_RECORDATORIO,
  CAPA_DEL_RECORDATORIO,
  PARA_QUIEN,
  ROLES_PARA,
  paraQuienDe,
  PARA_QUIEN_EN_LETRA,
  leToca,
  cuantosDiasDura,
  moverloAl,
  caeEn,
  lasFilasDelCalendario,
  comoAvisa,
} from './calendario-del-equipo.ts';
export type { TipoDeRecordatorio, ParaQuien } from './calendario-del-equipo.ts';
export type { Capa, EventoGuardado, Ocurrencia } from './calendario.ts';

// ── M7 · repaso · el IVA de compra, cómo se compra y el precio que se lee ────
export {
  TIPOS_DE_IVA_DE_COMPRA,
  ivaDeCompraPorDefecto,
  sinIva,
  conIva,
  comoSeDiceElTipo,
} from './iva.ts';
export {
  ENVASES,
  BULTOS,
  enPlural,
  presentacionDe,
  precioDelFormato,
  loQueSale,
  comoSeCompraDe,
  unidadesQueSeEligen,
} from './presentacion.ts';
export type {
  ModoDeCompra,
  UnidadDeLaCompra,
  UnidadDelContenido,
  ComoSeCompra,
  Presentacion,
  LoQueSale,
} from './presentacion.ts';
export { eurosPorUnidadVisible } from './coste.ts';

// ── M7 · repaso · por qué sale el género, y qué se gana con lo que se vende ──
//
// «Gastado o vendido» era un solo botón para dos cosas que no se parecen en
// nada. Ahora son tres familias —se vende, se usa, se pierde— y cada una dice
// qué línea del libro produce.
export {
  FAMILIAS_DE_SALIDA,
  MOTIVOS_DE_SALIDA,
  NOMBRE_DE_LA_FAMILIA,
  QUE_ES_CADA_FAMILIA,
  QUE_ES_CADA_SALIDA,
  YA_LO_RESTA_LA_VENTA,
  esMotivoDeSalida,
  losDeLaFamilia,
  losQueQuedan,
  esVenta,
  esMerma,
} from './salida.ts';
export type { FamiliaDeSalida, MotivoDeSalida, QueEsUnaSalida } from './salida.ts';

// ── M7 · las apps conectadas · de dónde es cada producto ────────────────────
//
// El precio de venta **no** vive aquí: vive en la carta (M10), y lo que cuesta
// sale del escandallo (M9). Lo que vive aquí es de dónde es el género y quién lo
// ve, que es lo que ordena Almacén.
export {
  ZONAS,
  NOMBRE_DE_LA_ZONA,
  QUE_ES_CADA_ZONA,
  ZONAS_DEL_ROL,
  llevaCategorias,
  lasZonasDeLoQueEs,
  esZona,
  zonasDe,
} from './zona.ts';
export type { Zona } from './zona.ts';

// ── M7 · el recuento · «esto es lo que hay», y la desviación que sale ───────
export {
  QUE_HAGO_CON_LO_QUE_FALTA,
  NOMBRE_DE_LO_QUE_FALTA,
  QUE_ES_LO_QUE_FALTA,
  esQueHagoConLoQueFalta,
  leerUnCsvDeRecuento,
} from './recuento.ts';
export type {
  LoContado,
  QueHagoConLoQueFalta,
  LineaDeRecuento,
  LoQueTraeElRecuento,
} from './recuento.ts';

// ── M8 · contar el almacén (0078) ────────────────────────────────────────────
export {
  DIAS_PARA_VOLVER_A_CONTAR_LO_CARO,
  DIAS_PARA_VOLVER_A_CONTAR_LO_DEMAS,
  ESTADOS_DEL_INVENTARIO,
  NOMBRE_DEL_ESTADO_DEL_INVENTARIO,
  PARTE_DEL_VALOR_QUE_SE_CUENTA_CADA_SEMANA,
  cuantoTocaContar,
  diferenciaDeLoContado,
  loContadoEnUnidades,
  mayorHuecoEntreRepartos,
  minimoCalculado,
  queTocaContar,
  repartirPorFefo,
  valeLaPenaProponer,
} from './inventario.ts';
export type {
  EstadoDelInventario,
  GastoDeUnLote,
  LoQueTocaContar,
  LoteQueSeGasta,
  MinimoCalculado,
  PorQueTocaContar,
  ProductoQueSeCuenta,
} from './inventario.ts';

// ── M8 · lo gastado de verdad y la desviación (0079) ─────────────────────────
export {
  CAUSAS,
  COMO_ES_LA_CAUSA,
  CUANTOS_SE_ESCAPAN_A_LA_VISTA,
  HORAS_TRAS_EL_CORTE_QUE_SON_ANTES_DE_ABRIR,
  LO_POCO_QUE_SE_ESCAPA,
  LO_QUE_CUADRA,
  MARGEN_DE_LO_QUE_SE_ESCAPA,
  MARGEN_DEL_FOOD_COST,
  PARTE_QUE_AVISA,
  causaProbable,
  cuadra,
  faltaComoParaAvisar,
  foodCostReal,
  jornadasEntre,
  laBrechaDelFoodCost,
  loGastado,
  loQueSeEscapa,
  loQueSeEscapaDeUnProducto,
  loQueVale,
  primeraJornadaTrasContar,
  seSaleDelMargen,
} from './desviacion.ts';
export type {
  Causa,
  CausaProbable,
  CuentaDelFoodCost,
  FoodCostReal,
  LaBrechaDelFoodCost,
  LoQueSeEscapa,
  LoQueSeEscapaDeUnProducto,
  LoQueSeSabeDeLaDesviacion,
  LoVendidoConSuCoste,
  ProductoVigilado,
} from './desviacion.ts';

// ── El repaso del 25-sep · lo congelado va aparte (0049) ─────────────────────
export {
  AVISO_DE_LO_CONGELADO_EN_DIAS,
  DIAS_COMO_MUCHO_DESCONGELADO,
  DIAS_PARA_GASTAR_LO_DESCONGELADO,
  MESES_CONGELADO_DE_FABRICA,
  MESES_CONGELADO_MAXIMO,
  MESES_CONGELADO_MINIMO,
  comoEstaLoCongelado,
  sePuedeDescongelarHasta,
  tituloDeLoCongelado,
} from './congelado.ts';

// ── M7 · el Panel vivo · los indicadores que cada uno se pone ───────────────
//
// Una cifra con su periodo, su comparación y su línea de días, siempre de un dato
// que Estook ya guarda con un dueño (0039).
export {
  INDICADORES,
  PERIODOS_DEL_INDICADOR,
  COMO_ES_EL_INDICADOR,
  vaSinIva,
  esIndicador,
  esPeriodoDelIndicador,
  idDelIndicador,
  leerIdDelIndicador,
  nombreDelIndicador,
  comoCambia,
  laCifraEscrita,
  LAS_CIFRAS_DE,
  lasFotosDeLaCamara,
} from './indicador.ts';
export type {
  Indicador,
  PeriodoDelIndicador,
  UnidadDelIndicador,
  SentidoDelIndicador,
  ComoEsElIndicador,
  CambioDelIndicador,
  AppConCifras,
  LineaDelLibro,
  ProductoDeLaFoto,
  FotoDeLaCamara,
} from './indicador.ts';

// ── M7 · el local en Google · los topes de lo que cuesta dinero ─────────────
export {
  TOPES_DE_GOOGLE,
  LETRAS_PARA_BUSCAR,
  topeDeGoogle,
  quedanDeGoogle,
  mesDe,
  partirLaDireccion,
  horaDeCorteDelHorario,
  HORA_DE_CORTE_DE_FABRICA,
} from './google.ts';
export type {
  UsoDeGoogle,
  ParteDeLaDireccion,
  DireccionPartida,
  TramoDelHorario,
} from './google.ts';

// ── 0042 · crear cuenta, la oferta de prueba y los planes ────────────────────
export {
  CORREO_DE_AYUDA,
  TELEFONO_DE_AYUDA,
  TELEFONO_DE_AYUDA_PARA_LLAMAR,
  HORARIO_DE_AYUDA,
  CUENTAS_POR_DIRECCION_A_LA_HORA,
  DESCUENTO_DE_GRUPO,
  DIAS_DE_OFERTA_MAXIMOS,
  DIAS_DE_OFERTA_MINIMOS,
  DIAS_DE_OFERTA_POR_DEFECTO,
  INTENTOS_DEL_CODIGO_DE_REGISTRO,
  LOCALES_PARA_EL_DESCUENTO,
  LOCALES_SIN_HABLAR_CON_NOSOTROS,
  MINUTOS_DEL_CODIGO_DE_REGISTRO,
  PLANES,
  SEGUNDOS_ENTRE_CODIGOS,
  VUELTAS_DE_GOOGLE,
  codigoDeRegistro,
  esCodigoDeRegistro,
  losPlanesQueSeContratan,
  LO_QUE_CAMBIA,
  VERSION_DE_LAS_CONDICIONES,
  LO_QUE_GANAS_CON_PRO,
  loQueSaleAlMes,
  PRONTO,
  type UnaDiferencia,
  planPorCodigo,
} from './registro.ts';
export type { CodigoDePlan, OfertaDePrueba, Plan, VueltaDeGoogle } from './registro.ts';

// ── M37 · cada local con su plan (0286) ───────────────────────────────────────
export {
  conOtroPlan,
  dondeEsta,
  empezandoPor,
  enOtroPlan,
  enUnoSinEmpezar,
  losDeLaCuota,
  losSinEmpezar,
  sumaDeLaCuota,
} from './cada-local-su-plan.ts';
export type { CualDeLaCuota, ElPlanDeUnLocal, UnoDeLaCuota } from './cada-local-su-plan.ts';

// ── E2 · el pago · cómo está la cuenta y qué deja hacer (0048) ────────────────
export {
  DIAS_DE_AVISO_ANTES_DE_COBRAR,
  DIAS_DE_AVISO_ANTES_DE_VOLVER,
  DIAS_DE_GRACIA,
  MESES_DE_PAUSA,
  MESES_ENTRE_PAUSAS,
  aQuePasa,
  claveDelPrecio,
  comoEstaLaCuenta,
  cuandoAcabaLaPausa,
  cuandoEntraElCambio,
  cuandoSePuedeOtraPausa,
  cuantosDeCada,
  esMasPlan,
  laCuotaDe,
  loQueSePagaPor,
  losDeCadaPlan,
  unoPorUno,
  masMeses,
  porQueNoSePuedePausar,
  porQueNoSePausaEnLetra,
  tocaVolverDeLaPausa,
  dejaEscribir,
  dejaMirar,
  elCorreoDeFinDePausa,
  elCorreoDeHoy,
  elCorreoDeLosSinEmpezar,
  elEstadoDeStripe,
  elPrecioPorLocal,
  laCuota,
  llevaDescuentoDeGrupo,
  esDeGestion,
  llevaEstookTpv,
} from './suscripcion.ts';
export type {
  ComoEstaLaCuenta,
  CorreoDeLaCuenta,
  LoPagadoSinEmpezar,
  EstadoDeSuscripcion,
  Intervalo,
  LaCuentaAhora,
  LaPausa,
  LaSuscripcion,
  LoQuePaga,
  LoQueSabeElReloj,
  PorPlan,
  PorQueNoSePausa,
} from './suscripcion.ts';

// ── Cerrar un local (0234) ───────────────────────────────────────────────────
export {
  DIAS_PARA_TERMINAR,
  loQueQuedaEnLetra,
  losLocalesAlCerrarUno,
  quedaAlgoAbierto,
  sePuedeCerrarYa,
} from './cerrar-un-local.ts';
export type { ComoEstaElLocal, LoQueQuedaAbierto } from './cerrar-un-local.ts';

// ── A2 · los clientes, vistos desde el admin (0041) ──────────────────────────
export {
  NOMBRE_DE_LA_ACTIVIDAD,
  NOMBRE_DE_LA_PESTANA,
  PRODUCTOS_PARA_ESTRENAR,
  celdaDeCsv,
  comoCsv,
  cuotaAlMes,
  esDeLosQuePagan,
  estaEnLaPestana,
  estaEnPausa,
  laActividad,
} from './clientes.ts';
export type { ActividadDeCliente, LoQueHaceUnCliente, PestanaDeClientes } from './clientes.ts';

// ── A3 · los vendedores (0076) ───────────────────────────────────────────────
export {
  FORMA_DEL_CODIGO_DE_VENDEDOR,
  NOMBRE_DEL_ORIGEN,
  comoCodigoDeVendedor,
  conLaLlegada,
  elEnlaceALaWeb,
  elEnlaceDelCodigo,
  elNombreDeLaWeb,
  laLlegadaDelEnlace,
  lasCifrasDelVendedor,
  porDondeLlego,
} from './vendedores.ts';
export type {
  CifrasDeUnVendedor,
  ClienteDeUnVendedor,
  LlegadaDelEnlace,
  MarcasDeLaLlegada,
  OrigenDeLlegada,
} from './vendedores.ts';

// ── Las ofertas: los códigos de los vendedores y el descuento general (0247) ──
export {
  DIAS_GRATIS_COMO_MUCHO,
  ESCALONES_COMO_MUCHO,
  MESES_COMO_MUCHO,
  PASO_DEL_DESCUENTO,
  PLANES_CON_OFERTA,
  TIPOS_DE_CODIGO,
  comoEscalones,
  conSuDescuento,
  duranteEnLetra,
  elCodigoQueSePropone,
  elMesDelCliente,
  elPorcentajeEnLetra,
  elPrecioConOferta,
  elPrecioDeTodosConOferta,
  elPrecioEnLetra,
  elTramoEnLetra,
  esPorcentajeDeOferta,
  laNotaDelPrecio,
  laOfertaEnPalabras,
  laRaizDelCodigo,
  loMismoEnTodos,
  loQueDescuentaATodos,
  loQueDescuentaElCobro,
  loQueDescuentaElMes,
  loQueLeDaSuCodigo,
  loQueLeQueda,
  losEscalonesDelGeneral,
  losTramosDelPlan,
  porQueNoValeLaOferta,
  valeAlAno,
} from './ofertas.ts';
export type {
  DescuentoGeneral,
  EscalonDeOferta,
  MenosPorPlan,
  Oferta,
  PlanConOferta,
  PrecioConOferta,
  TipoDeCodigo,
  TramoDelPlan,
} from './ofertas.ts';

// ── Lo que nos queda (0251) ──────────────────────────────────────────────────
export {
  LO_QUE_COBRA_STRIPE,
  LO_QUE_COBRA_VERIFACTI,
  LO_QUE_CUESTA_EL_SERVIDOR,
  laCuentaDelMes,
  lasCuotasDeVerifacti,
  loQueNosCuesta,
  loQueDeja,
  loQueNosQueda,
  loQueSeQuedaStripe,
  losApuntesDelMes,
  losQueSiguen,
} from './rentabilidad.ts';
export type {
  ClienteDeLaCuenta,
  GastoFijo,
  LaCuentaDeUnMes,
  LoDeUnCliente,
  LoMedidoDeUnaEmpresa,
} from './rentabilidad.ts';

// ── La comisión de los vendedores y sus pagos (0248) ─────────────────────────
export {
  TOPE_DEL_CONTRATO,
  IVA_DE_LA_COMISION,
  LO_QUE_CUESTA_UN_LOCAL,
  MES_DEL_PAGO_INICIAL_COMO_MUCHO,
  NOMBRE_DE_LA_COMISION,
  PAGO_INICIAL_COMO_MUCHO,
  RETENCIONES,
  TIPOS_DE_COMISION,
  comoComision,
  cuandoSeRecupera,
  elMesAnterior,
  elMesDe,
  elMesEnLetra,
  elMesSiguiente,
  enQueMesEntra,
  laComisionEnCorto,
  laComisionEnPalabras,
  laComisionQueTenia,
  loQueGanaElMes,
  loQueSeLePaga,
  losApuntesDeLasComisiones,
  losTramosDeLaTabla,
  porQueNoValeLaComision,
  siVendeAlMes,
} from './comisiones.ts';
export type {
  ApunteDeComision,
  CobroDelCliente,
  Comision,
  ComisionPactada,
  DevolucionAlCliente,
  LoQueHayParaLaCuenta,
  LoQueSeLePaga,
  PagoInicial,
  QuienLoTrajo,
  Retencion,
  TipoDeComision,
  UnAnoVendiendo,
} from './comisiones.ts';

// ── A4 · las ventas (0077) ───────────────────────────────────────────────────
export {
  CONTRA_QUE,
  IVA_DE_LA_CUOTA,
  NOMBRE_DEL_PERIODO,
  PAGANDO_PARA_UN_PORCENTAJE,
  PERIODOS_DE_VENTAS,
  cuentaEnVentas,
  elCorreoDeLaSemana,
  elLunes,
  elTableroDeVentas,
  elPrimerPago,
  laCuotaConIva,
  laCuotaSinIva,
  losTramos,
} from './ventas.ts';
export type {
  ApunteDeDinero,
  Cifra,
  CifraDeDinero,
  ClienteDeVentas,
  FotoDeVentas,
  LoQueHayParaLasVentas,
  ModoDeCobro,
  PeriodoDeVentas,
  TableroDeVentas,
  Tramo,
  VisitasDeUnDia,
} from './ventas.ts';

// ── R · los avisos, la campana (0052) ────────────────────────────────────────
export {
  AMPLITUD_DE_QUIEN_LLEVA_EL_NEGOCIO,
  AVISOS_QUE_NO_SON_DE_GESTION,
  COMO_ES_EL_AVISO,
  DIAS_QUE_SE_GUARDA_UN_AVISO,
  GRUPOS_DE_AVISOS,
  MERMA_QUE_AVISA_CENTIMOS,
  SUBIDA_QUE_AVISA_DE_FABRICA,
  SUBIDA_QUE_AVISA_MAXIMA,
  SUBIDA_QUE_AVISA_MINIMA,
  TIPOS_DE_AVISO,
  avisoDeBajoMinimo,
  avisoDeInventarioContado,
  avisoDeLoQueFalta,
  avisoDeLaRaya,
  avisoDeLaRevision,
  avisoDeRecontar,
  avisoDeTocaContar,
  avisoDeCarta,
  avisoDeIncidencias,
  avisoDeInvitacion,
  mensajeDeInvitacion,
  avisoDeMerma,
  avisoDeNota,
  avisoDeNotaDeGoogle,
  avisoDeCaducidad,
  avisoDeEntrasEnUnRato,
  avisoDeFichajeApuntado,
  avisoDeNominaSubida,
  avisoDeVacacionesPedidas,
  avisoDeVacacionesRespondidas,
  avisoDelCambioContestado,
  avisoDeRecordatorio,
  avisoDeTuNota,
  avisoDeConfirmar,
  avisoDeFichajeCorregido,
  avisoDeFichajeSinApuntar,
  avisoDePedidoOnline,
  avisoDePedidoQueNoLlega,
  avisoDePedidoEmpezado,
  avisoDePedidoListo,
  avisoDePedidoMandado,
  avisoDeSubida,
  avisoDeTocaPedir,
  cuandoFue,
  cuantoSube,
  deFabrica,
  esTipoDeAviso,
  etiquetaDeLaCampana,
  etiquetaDelChat,
  avisoDeAppccSinResolver,
  avisoDelTiempoDelAppcc,
  avisoDePapelQueCaduca,
  avisoDeProblemaDelAppcc,
  laMermaAvisa,
  laNotaBaja,
  laPreferencia,
  puedeIrPorCorreo,
  laSubidaAvisa,
  numeroDeLaCampana,
  quienesEnUnaFrase,
  tramoDelAviso,
} from './avisos.ts';
export type {
  ComoEsElAviso,
  GrupoDeAvisos,
  LoQueDiceUnAviso,
  LoQueSeFicha,
  PorQueNoSeApunto,
  OtroProveedorMasBarato,
  PreferenciaDeAviso,
  TipoDeAviso,
  TramoDeAvisos,
} from './avisos.ts';

// ── I · el móvil: cuándo suena y lo hecho sin conexión (0070) ─────────────────
export {
  DIAS_QUE_ESPERA_UN_AVISO,
  MINUTOS_ANTES_DE_ENTRAR,
  MODOS_DE_SONAR,
  SILENCIO_DE_FABRICA,
  SIN_CONEXION_COMO_MUCHO_MS,
  SIN_CONEXION_SE_REVISA_MS,
  cuandoPuedeSonar,
  cuandoSeRecuerda,
  esCuandoSuena,
  estaEnSilencio,
  laHoraDeLoHecho,
  resumenParaElMovil,
  seAceptaLoHecho,
  seRevisaElFichaje,
  suModo,
} from './movil.ts';
export type { ComoLeSuena, CuandoSuena, TurnoQueSeMira } from './movil.ts';

// ── R2 · los informes: Tu día, Tu semana y Tu mes (0053) ─────────────────────
export {
  HACIA_ATRAS_MAXIMO,
  LAS_CIFRAS_DEL_INFORME,
  TIPOS_DE_INFORME,
  TITULO_DEL_INFORME,
  atrasDe,
  elPeriodoDelInforme,
  esTipoDeInforme,
  hayDatos,
  lasCifrasDelCorreo,
  lasFlechasDelInforme,
  lasFrasesJuntas,
  lasTresFrases,
  losDiasEntre,
} from './informes.ts';
export type {
  CifraDelCorreo,
  CifraDelInforme,
  LasTresFrases,
  LoQueMasSeMueve,
  LoQueSeSabeAdemas,
  PeriodoDelInforme,
  TipoDeInforme,
} from './informes.ts';

// ── H2 · el horario de la semana (decisión 0069) ─────────────────────────────
export {
  CERCA_DE_SUS_HORAS,
  COMO_SE_DICE_LA_AUSENCIA,
  DESCANSO_ENTRE_JORNADAS_MINUTOS,
  DESCANSO_SEMANAL_MINUTOS,
  HORAS_SI_NO_HAY_CONTRATO,
  JORNADA_MAXIMA_MINUTOS,
  TIPOS_DE_TURNO,
  avisoDeHorarioCambiado,
  avisoDeHorarioPublicado,
  avisosDelHorario,
  comoSeLeeElDia,
  costeDelHorario,
  laSemanaEnLetra,
  loQueHaCambiado,
  losDiasDeLaSemana,
  lunesDe,
  minutosDeTrabajo,
  minutosDelTramo,
  parteDePersonal,
  ventasPrevistas,
} from './horario.ts';
export type {
  AvisoDelHorario,
  CambioDeUnaPersona,
  CosteDelHorario,
  QueAvisa,
  TipoDeTurno,
  TurnoDelHorario,
  VentaDeUnDia,
} from './horario.ts';

// ── C1 · el chat del equipo (0071, 0073) ─────────────────────────────────────
export {
  CANALES_DE_FABRICA,
  FIJADOS_POR_CANAL,
  LO_QUE_SE_ADJUNTA,
  MINUTOS_PARA_CORREGIR,
  NOMBRE_DEL_CANAL_DE_FABRICA,
  PERSONAS_EN_UN_PRIVADO,
  REACCIONES,
  SEGUNDOS_DE_VOZ,
  TIPOS_DE_ADJUNTO,
  TIPOS_DE_CANAL,
  TIPOS_DE_TARJETA,
  TOPE_DEL_ADJUNTO,
  TOPE_DEL_MENSAJE,
  TOPE_DEL_NOMBRE_DEL_CANAL,
  aQuienSeNombra,
  avisoDelChatEnElMovil,
  correoDelChat,
  duracionEnLetra,
  enUnaLinea,
  esCanalDeFabrica,
  esReaccion,
  estadoDeMiMensaje,
  nombreDelCanal,
  pesoEnLetra,
  sePuedeCorregir,
  vistaPrevia,
} from './chat.ts';
export type {
  CanalDeFabrica,
  EstadoDeMiMensaje,
  Reaccion,
  TipoDeAdjunto,
  TipoDeCanal,
  TipoDeTarjeta,
} from './chat.ts';
export {
  AVISO_AL_GASTAR,
  CREDITOS_AL_MES,
  CUPO_DE_GESTION,
  loQueGastaEnPalabras,
  cabeEnGestion,
  queGastaEnGestion,
  type LoGastadoEnGestion,
  CREDITOS_DE_FOGON,
  EUROS_POR_DOLAR,
  HOJAS_POR_LECTURA,
  LADO_DE_LA_FOTO_PARA_FOGON,
  LETRAS_PARA_FOGON,
  MODELO_DE_FOGON,
  PARECIDO_PARA_CASAR,
  PARTE_DEL_MES_AL_DIA,
  POR_QUE_NO_HABLA,
  PRECIO_DE_LOS_MODELOS,
  TOPE_DE_LA_FOTO_PARA_FOGON,
  TOPE_EN_EUROS,
  cabeEnLosTopes,
  casarConUnProducto,
  centimosDeEuros,
  centimosDeMicroEuros,
  DOLARES_POR_BUSQUEDA,
  costeEnMicroEuros,
  creditosDelPlan,
} from './fogon.ts';
export type {
  LoGastado,
  PlanConFogon,
  PorQueNoHabla,
  QueSeLePide,
  TokensDeUnaLlamada,
} from './fogon.ts';
export {
  HASTA_CUANDO_AGOTADO,
  hastaCuandoEstaAgotado,
  hastaCuandoSeDice,
  sigueAgotado,
} from './agotado.ts';
export type { HastaCuandoAgotado } from './agotado.ts';
// ── M10 · 2 · los menús (0104) ───────────────────────────────────────────────
export {
  CAFE_COMO_OPCION,
  DIAS_DEL_MENU_DEL_DIA,
  INICIAL_DEL_DIA,
  NOMBRE_DEL_DIA,
  SECCIONES_DEL_MENU_DEL_DIA,
  comoSeLlamaLaSeccion,
  costePorRacion,
  elDiaQueVale,
  losDiasQueSeSirve,
  loQueDejaElMenu,
} from './menus.ts';
export {
  BUSQUEDAS_POR_ANALISIS,
  DIAS_ENTRE_ANALISIS_DE_ZONA,
  MARGEN_DE_LA_MEDIA,
  MINIMO_PARA_COMPARAR,
  compararConLaZona,
  cuandoSePuedeOtraVez,
} from './tu-zona.ts';
export type { ComoEstasEnLaZona } from './tu-zona.ts';
export type {
  LoQueDejaElMenu,
  LoQueEntraSinPlato,
  MenuParaLaCuenta,
  OpcionDelMenu,
  SeccionParaLaCuenta,
  UnCaso,
} from './menus.ts';
export {
  MAXIMO_DE_PLATOS_POR_SECCION,
  MINIMO_PARA_JUZGAR,
  equilibrioDeLaCarta,
  equilibrioDeUnaSeccion,
  saltoQueSeAdmite,
} from './equilibrio.ts';
export type {
  EquilibrioDeLaCarta,
  EquilibrioDeUnaSeccion,
  PlatoParaElEquilibrio,
  SeccionParaElEquilibrio,
} from './equilibrio.ts';
export {
  claveDelNombre,
  compararConLaCarta,
  leerLasLineas,
  preciosDelFinal,
  resumenDeLoQueCambia,
} from './cartaLeida.ts';
export type { CartaLeida, LoQueCambia, PlatoDeLaCarta, PlatoLeido } from './cartaLeida.ts';
export {
  comoVaLaMesa,
  desdeCuandoEnCocina,
  elColorDelTiempo,
  MINUTOS_PARA_DESHACER_SERVIDO,
  MINUTOS_PARA_LA_CUENTA,
  MINUTOS_DE_LA_CAMPANA,
  MINUTOS_DE_LA_BEBIDA,
  MINUTOS_PARA_MARCHAR,
  PASE_DEL_POSTRE,
  PRIMER_PASE_QUE_SE_ANADE,
  ULTIMO_PASE_QUE_SE_ANADE,
  TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA,
  TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA,
  TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA,
  TOPES_DE_LOS_MINUTOS_PARA_MARCHAR,
  elNombreCortoDelPase,
  elNombreDelPase,
  elPaseHaSalido,
  elPaseListo,
  elPaseQueTocaMarchar,
  hayRetraso,
  laBebidaSeRetrasa,
  laMarchaSeRetrasa,
  MINUTOS_DE_ESPERA,
  TOPES_DE_LOS_MINUTOS_DE_ESPERA,
  elRetrasoDeLaMesa,
  MINUTOS_PARA_REVISAR,
  TOPES_DE_LOS_MINUTOS_PARA_REVISAR,
  lasHorasParaRevisar,
  llevaDemasiado,
  loQuePideLaMesa,
  cuantoPideLaSala,
  loQueQuedaPorServir,
  quedaAlgoPorServir,
  esDeLlevar,
  elTituloDeLaRapida,
  laCocinaLoTieneAun,
  loQueQuedaEnPalabras,
  losPasesEnMarcha,
  enSuOrden,
  esDeBebidas,
  lasAlergiasQueLleva,
  laRondaDeLaBarra,
  losPasesDelMenu,
  laMesaEnCocina,
  loSiguienteDeLaMesa,
  losPasesQueSalenAlMandar,
  laMesaAhora,
  losMinutosDesde,
} from './sala.ts';
export type {
  ColorDelTiempo,
  ComoVaLaMesa,
  DestinoDeLaLinea,
  ElRetrasoDeLaMesa,
  LaMesaAhora,
  LaMesaEnCocina,
  LoQueSabeLaMesa,
  LosMinutosDeLasMesas,
  LineaDeLaBarra,
  LoQuePideLaMesa,
  PorQueSeRetrasa,
  LoSiguiente,
  PaseDeLaMesa,
  PaseEnMarcha,
  PlatoDeLaMesa,
  PlatoPorServir,
  LoQueQuedaPorServir,
  RondaDeLaBarra,
  SeccionDelMenuEnLaSala,
} from './sala.ts';
export {
  BLOQUEO_DE_FABRICA,
  CIFRAS_DEL_PIN,
  CODIGO_PARA_VINCULAR,
  DONDE_SE_DESCARGA_LA_CAJA,
  FUNCIONES_DEL_APARATO,
  FUNCIONES_QUE_SE_ELIGEN,
  LIMITES_DEL_BLOQUEO,
  NOMBRE_DE_LA_FUNCION,
  dondeCae,
  elCodigoDeLaDireccion,
  esCodigoConForma,
  esDeEstookTpv,
  hablaConLaCaja,
  puedeSerDeAlguien,
  esFuncionDelAparato,
  esPinFacil,
  inicialesDe,
  leerElTokenDelAparato,
  minutosDelBloqueo,
  nombrePropuesto,
  tokenDelAparato,
} from './aparatos.ts';
export type { AjustesDelBloqueo, FuncionDelAparato } from './aparatos.ts';

// ── Los Ajustes nuevos (0272) ─────────────────────────────────────────────────
export { AJUSTES_PARA_OTRO_DIA, sePuedeDejar } from './ajustes.ts';
export type { AjusteParaOtroDia } from './ajustes.ts';

// ── El PIN y la contraseña (0109) ────────────────────────────────────────────
export { ENLACE_POR_CORREO } from './enlaces-por-correo.ts';
export {
  INVITACION_POR_CORREO,
  PUESTOS_POR_CORREO,
  seEligenLosLocales,
  type PuestoPorCorreo,
} from './invitaciones.ts';
export { ENTRAR_CON_PIN, pideElCodigoCadaVez } from './entrar-con-pin.ts';
export type { ParaQueEsElEnlace } from './enlaces-por-correo.ts';

// ── T2 · el plano dibujado en el TPV ─────────────────────────────────────────
export {
  COSAS_DE_LA_SALA,
  FORMAS_DE_MESA,
  LADO_DEL_PLANO,
  LO_MAS_PEQUENO,
  NOMBRE_DE_LA_COSA,
  NOMBRE_DE_LA_FORMA,
  PASO_DEL_IMAN,
  PLANTILLAS_DE_SALA,
  PLAZAS_DE_UN_TOQUE,
  PROPORCION_DEL_PLANO,
  alIman,
  dentroDelPlano,
  elGiroConIman,
  elNombreDeLaSiguiente,
  enTantoPorCiento,
  enUnidades,
  esUnaMesa,
  lasGuias,
  loQuePoneLaPlantilla,
  tamanoDeLaCosa,
  tamanoDeLaMesa,
  unSitioLibre,
} from './plano.ts';
export type {
  Caja,
  CosaDeLaPlantilla,
  CosaDeLaSala,
  FormaDeMesa,
  Guia,
  PlantillaDeSala,
  Tamano,
} from './plano.ts';

// ── T3 · la botonera de Estook TPV ───────────────────────────────────────────
export {
  CAMINOS_DE_LA_BOTONERA,
  COLORES_DE_LA_BOTONERA,
  COMO_SE_VE_LOS_RECOMENDADOS,
  ICONOS_DE_LA_SECCION,
  comoSeVeElNombre,
  comoSeVeLaSeccion,
  NOMBRE_DE_QUIEN_LO_PREPARA,
  NOMBRE_DEL_PASE,
  PASES_DE_LA_BOTONERA,
  LAS_PAGINAS_DE_SIEMPRE,
  QUIEN_LO_PREPARA,
  elDestinoDeLaLinea,
  esElPan,
  esPanOAgua,
  laPaginaDeSiempre,
  laSeccionSaleAlFinal,
  saleAlFinalDeLaComida,
  esUnCafe,
  seMontaSolo,
  loQueProponeElNombre,
  loQueValeEnElBoton,
} from './botonera.ts';
export type {
  CaminoDeLaBotonera,
  ColorDeLaBotonera,
  ComoSeVeLaSeccion,
  IconoDeLaSeccion,
  PaginaDeSiempre,
  PaseDeLaBotonera,
  QuienLoPrepara,
} from './botonera.ts';

// ── T3 · 2 · las opciones y los extras, y lo que se vende a peso ─────────────
export {
  PESO_DE_UNA_RACION,
  TOPES_DEL_GRUPO,
  comoSeLeeElPeso,
  conUnToqueBasta,
  cuantasSeEligen,
  elPrecioAPeso,
  elPrecioConLasOpciones,
  loQueFaltaPorElegir,
} from './opciones.ts';
export type { GrupoParaElegir } from './opciones.ts';

// ── T3 · 2 · 2 · «Monta tus bebidas» ────────────────────────────────────────
export {
  CAFES_DE_SERIE,
  DOSIS_DE_FABRICA,
  TOPES_DE_LA_DOSIS,
  elNombreDeLaRacion,
  elProductoDelCafe,
  elTipoDeLaBebida,
  laCategoriaQueSeProponeParaLaBebida,
  loQueCuestaMasOMenos,
  loQueLlevaElCafe,
  laPaginaDeLaBebida,
  lasRacionesQueSeProponen,
  queEsLaBebida,
  sirveParaLasCopas,
} from './bebidas.ts';
export type {
  CafeDeSerie,
  LoQueLlevaUnCafe,
  ProductoQueSeMira,
  QueEsLaBebida,
  TipoDeBebida,
  RacionQueSePropone,
} from './bebidas.ts';

// ── 0199, parte 2 · La copa y sus refrescos ──────────────────────────────────
export { CON_QUE, SOLO_CON_HIELO, elConQueDe, esUnaCopa } from './la-copa.ts';
export type { GrupoQueSeMira } from './la-copa.ts';

// ── 0190 · Los tipos de bebida, y dónde va cada bebida nueva ─────────────────
export {
  PARA_HACIENDA_DEL_TIPO,
  TIPOS_DE_BEBIDA_DE_SERIE,
  elTipoDeSerieQueToca,
  laSeccionDelTipo,
  losDeSerieQueFaltan,
} from './tipos-de-bebida.ts';
export type { ComoSeAnade, ParaHaciendaDelTipo, TipoDeBebidaDeSerie } from './tipos-de-bebida.ts';

// ── T5 · 1 · Imprimir (0119): el formato intermedio y lo que lleva cada papel ──
export {
  MILIMETROS_DEL_QR,
  PRUEBA_SIN_VALIDEZ,
  VERSION_DEL_PAPEL,
  VERSION_DEL_PAPEL_CON_QR,
  VERSION_DEL_PAPEL_CON_PEGATINA,
  laEtiquetaEnPapel,
  lasPegatinasEnPapel,
  abrirElCajonEnPapel,
  elJustificanteEnPapel,
  laFacturaEnPapel,
  elTicketDelLogoEnPapel,
  elTicketEnPapel,
  esPapelCompuesto,
  importeEnElPapel,
  elCambioEnPapel,
  elSitioSinMesa,
  laComandaEnPapel,
  laCuentaEnPapel,
  laCajaEnPapel,
  laPruebaEnPapel,
} from './impresion.ts';
export type {
  Alineacion,
  ElCambioQueSeImprime,
  LoQueCambio,
  LoQueSeDibuja,
  ElJustificanteQueSeImprime,
  ElTicketQueSeImprime,
  LaParteDelReparto,
  ImpuestoDelTicket,
  LaEmpresaEnElPapel,
  LineaDelTicket,
  VersionDelPapel,
  LaPegatinaQueSeImprime,
  LaComandaQueSeImprime,
  LaCuentaQueSeImprime,
  LaCajaEnElPapel,
  LosDescuentosDeLaCaja,
  LaPruebaQueSeImprime,
  LineaDeLaComanda,
  LineaDeLaCuenta,
  PapelCompuesto,
  PaseDeLaComanda,
  PiezaDelPapel,
  QueSaleEnLaComanda,
  TamanoDeLetra,
} from './impresion.ts';

// ── T5 · 2 · 2 · La caja de centro (0123): lo que viaja del comandero a la caja ──
export {
  LO_DEL_CENTRO_DURA_MS,
  PUERTO_DEL_CENTRO,
  esDireccionDelLocal,
  esLoQueSePasaPorLaCaja,
  laComandaPorLaCaja,
} from './centro.ts';
export type {
  LoQueSePasaPorLaCaja,
  LoQueTieneLaCaja,
  MesaPorLaCaja,
  PlatoPorLaCaja,
} from './centro.ts';
export {
  abrirElSobre,
  cerrarElSobre,
  deQuienEsElSobre,
  laClaveConLaCaja,
  laHuellaDeLaLlave,
} from './centro-cifrado.ts';

// ── Lo consumido en la mesa, debajo de un ticket que no dice platos (0220) ──
export {
  comoSeDiceLoConsumido,
  dondeSeConsumio,
  esLoConsumido,
  laLineaSinPlatos,
  loConsumido,
  loQueSumaLoConsumido,
  noDicePlatos,
} from './lo-consumido.ts';
export type { DondeSeConsumio, LoConsumido, PlatoConsumido } from './lo-consumido.ts';

// ── M20C · 2 · Cobrar sin internet (0157): el justificante y lo que viaja a la caja ──
export {
  CON_SU_JUSTIFICANTE,
  LO_COBRADO_SE_SUBE_HASTA_MS,
  elJustificanteSinInternet,
  elNombreDelImpuesto,
  esLoCobradoSinInternet,
  esLoDejadoSinInternet,
  laDireccionDelJustificante,
  lasLineasConDescuento,
  losImpuestosDe,
  unJustificanteNuevo,
} from './cobro-sin-internet.ts';
export type {
  ElDescuentoSinInternet,
  ElImpuestoDelLocal,
  LoCobradoSinInternet,
  LoDejadoSinInternet,
  UnPagoSinInternet,
} from './cobro-sin-internet.ts';

// ── T5 · 2 · 2 · 2 · Los PIN y Aparatos (0124): el PIN de cualquiera en la caja, y quién llega ──
export {
  CAMINOS_AL_CENTRO,
  SISTEMAS_DEL_APARATO,
  deQuienEsElPin,
  elSistemaDe,
  sigueSinInternet,
} from './centro-pin.ts';
export type {
  CaminoAlCentro,
  EstadoDelFichajeEnLaCaja,
  LosPinDelCentro,
  PersonaDelCentro,
  SistemaDelAparato,
} from './centro-pin.ts';

// ── T6 · 1 · El alta de facturación (0126): el NIF, la provincia, las paradas y el paso ──
export {
  FORMA_DEL_PREFIJO,
  LA_AUTORIZACION_EN_LLANO,
  LAS_MODALIDADES,
  PARADAS,
  PUESTOS_QUE_LA_LLEVAN,
  TIPOS_DE_SERIE,
  comoEsElNif,
  comoVaLaFacturacion,
  enMinuscula,
  foralDelCodigoPostal,
  laAutorizacionDe,
  laModalidadQueToca,
  laParada,
  laCalleYElNumero,
  laCuotaLlevaIva,
  laParadaAlPagar,
  leerElResultado,
  normalizarNif,
  porQueNoSePuedeCambiar,
  prefijoValido,
  primerNumero,
  provinciaDelCodigoPostal,
  sePuedeEmpezarOtra,
  serieDelAno,
  seriesPropuestas,
  siglasDelLocal,
} from './facturacion.ts';
export type {
  ComoEsElNif,
  ComoVaLaFacturacion,
  EstadoDeLaAutorizacion,
  HaciendaForal,
  LaModalidad,
  LoQueSeSabeDeLaFacturacion,
  ModalidadDeFacturacion,
  MotivoDeParada,
  NifEnHacienda,
  Parada,
  PasoDeFacturacion,
  PersonaDelNif,
  PuestoQueLaLleva,
  TerritorioDelLocal,
  TipoDeSerie,
} from './facturacion.ts';

// ── T6 · 2 · 1 · Emitir (0136): el número, lo que va a Verifacti y cómo está ──
export {
  A_MEDIAS_DESDE_MS,
  ESPERA_DE_VERIFACTI_MS,
  LA_CHAPA,
  laChapaSegunComoFactura,
  LIMITE_DEL_TICKET,
  LINEAS_DE_DESGLOSE,
  LO_QUE_TARDA,
  NOMBRE_DEL_DOCUMENTO,
  PENDIENTE_DEMASIADO_MS,
  POR_QUE_NO_SE_CANJEA,
  POR_QUE_NO_SE_EMITE,
  TARDA_DEMASIADO_MS,
  elCuerpoParaVerifacti,
  elDesglose,
  elEstadoDeVerifacti,
  elEstadoDelDocumento,
  elNumeroEntero,
  elPlazoDeLaFactura,
  faltaAlgo,
  fechaParaVerifacti,
  hayQueHacerAlgo,
  importeDelDocumento,
  importeParaVerifacti,
  juntarLasLineas,
  lineasDeLaFactura,
  loQueDiceEnLlano,
  numeroEnTexto,
  porQueNoSeCanjea,
  porQueNoSeEmite,
  sePuedeEntregar,
  tipoParaVerifacti,
  MOTIVO_DE_DEVOLUCION,
  comoQuedaLaAnulacion,
  elEstadoConSuDuplicado,
  laDevolucion,
  lasLineasDeLaSenal,
  lasLineasQueQuedan,
  loQueQuedaDeCadaLinea,
  loQueValeUnaParte,
  porQueNoCabeLaSenal,
} from './emitir.ts';
export type {
  ApunteDelDocumento,
  ClaseDeCliente,
  CuerpoParaVerifacti,
  DocumentoParaEmitir,
  DocumentoSustituido,
  ElDesglose,
  ElDestinatario,
  EstadoDelDocumento,
  LineaDeDesglose,
  LineaDeLaFactura,
  LineaVendida,
  LoQueDiceEnLlano,
  PorQueNoSeCanjea,
  PorQueNoSeEmite,
  TipoDeDocumento,
  ComoQuedaLaAnulacion,
  LaDevolucion,
  LoDevueltoDeUnaLinea,
  LoQueQuedaDeUnaLinea,
  LoQueRectifica,
  LoQueSePideDevolver,
  MotivoDeDevolucion,
} from './emitir.ts';

// ── La pausa del 8-nov (0142) · lo que se vende, la cocina y los objetivos ──
export {
  CUADRANTES,
  PARTE_PARA_SER_POPULAR,
  PLATOS_PARA_CLASIFICAR,
  QUE_ES_CADA_CUADRANTE,
  MINUTOS_PARA_IR_TARDE,
  laCartaEnCuatro,
  minutosDeCocina,
  laMetaDelPeriodo,
  laMetaHastaHoy,
  PERIODOS_DEL_OBJETIVO,
  PERIODOS_DEL_SERVICIO,
  esPeriodoDelServicio,
  elPeriodoDelServicio,
  enDinero,
  cuantoCambia,
  sinElIva,
  alCentimo,
  mediaConUnDecimal,
} from './lo-que-se-vende.ts';
export type {
  Cuadrante,
  PlatoParaClasificar,
  LaCartaEnCuatro,
  PeriodoDelServicio,
  PeriodoDelObjetivo,
  ObjetivoDeVenta,
  UnPeriodoDelServicio,
} from './lo-que-se-vende.ts';

// ── R3 · 1 · La caja (0144) ─────────────────────────────────────────────────
export {
  BILLETES,
  MONEDAS,
  DENOMINACIONES,
  CUANTOS_COMO_MUCHO,
  nombreDeLaDenominacion,
  esLoContado,
  elTotalContado,
  sinLosCeros,
  loQueDeberiaHaber,
  UMBRAL_DEL_DESCUADRE,
  comoCuadra,
  laDiferenciaEnTexto,
  MOTIVOS_DE_LA_DIFERENCIA,
  NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA,
  loQueSeProponeAlAbrir,
  loQueSeProponeParaManana,
  FORMAS_DE_PAGO,
  repartirLoDevuelto,
  NOMBRE_DE_LA_FORMA_DE_PAGO,
  abreElCajon,
  lasPartesIguales,
  laParte,
  elCambio,
  POR_QUE_NO_SE_COBRA,
  TOPE_DE_UN_TICKET,
  porQueNoSeCobra,
  lasFormasEncendidas,
  laLineaDeUnaParte,
  PARA_QUE_SE_ABRE,
  MOTIVOS_PARA_SACAR,
  MOTIVOS_PARA_METER,
  RETIRAR_DESDE_DE_FABRICA,
  AVISAR_DESDE_DE_FABRICA,
  loQueSeProponeRetirar,
  avisaDelDescuadre,
  MOTIVOS_DEL_CAMBIO_DE_PAGO,
  NOMBRE_DEL_MOTIVO_DEL_CAMBIO,
  loQueDiceElDatafono,
  porQueNoSeCambiaLaForma,
  aQueSePuedeCambiar,
  elDiaDeLaCaja,
  cuantosDiasLleva,
  elCierreAutomatico,
  laCajaDeOtroDia,
  losDiasDesde,
} from './caja.ts';
export type {
  ElRecuento,
  LoQueMueveElCajon,
  ComoCuadra,
  MotivoDeLaDiferencia,
  FormaDePago,
  LoQueSeDevolvio,
  UnPago,
  PorQueNoSeCobra,
  ParaQueSeAbre,
  MotivoDelCambioDePago,
} from './caja.ts';
export {
  SEMANAS_DE_HISTORIAL,
  SEMANAS_PARA_FIARSE,
  FRACCION_PARA_PREVER,
  losPesosDeLaSemana,
  elObjetivoDelDia,
  elObjetivoDeHoyTieneSentido,
  laSemanaTieneSentido,
  EL_PORCENTAJE_HASTA,
  laParteDelDiaQueSueleIrVendida,
  laPrevisionDelCierre,
  dondeDeberiasIr,
  elLunesDe,
  CANALES_DEL_PANEL,
  NOMBRE_DEL_CANAL_DE_VENTA,
  elCanalDeLaCuenta,
  TOPE_DE_RECOMENDADOS,
} from './el-panel.ts';
export type {
  DiaDeLaSemana,
  VentaDelDia,
  PesosDeLaSemana,
  HoraDeLaCurva,
  CanalDeVentaDelPanel,
} from './el-panel.ts';
export {
  TIPOS_DE_CONTRATO,
  esTipoDeContrato,
  diasDelAno,
  diaDelAno,
  elSaldoDeVacaciones,
  diasEnLetra,
  cuantoLleva,
  dniEscondido,
  esUnDniValido,
  mesEnLetra,
  elMesPasado,
  esUnMes,
  dniLimpio,
  diasDeVacaciones,
  diasDeLaSemanaEnLetra,
  losDiasQueSueleLibrar,
  loDeUnAno,
  delAl,
} from './ficha.ts';
export type {
  TipoDeContrato,
  Jornada,
  VacacionesEn,
  PaginaDeDonde,
  SaldoDeVacaciones,
  DiaDelHorario,
} from './ficha.ts';
export {
  DURACIONES_DE_FABRICA,
  CUENTAS_PARA_APRENDER,
  elTramoDeTamano,
  cuantoDura,
  lasDuracionesReales,
  lasHorasDelServicio,
  esUnServicio,
  elCuartoDe,
  laMejorMesa,
  cabeEnElCuarto,
  lasMesasEnLetra,
  telefonoLimpio,
  elTelefonoParaLeer,
  DIAS_QUE_OFRECE_LA_WEB,
  ANTELACION_DE_LA_WEB,
  ANTELACIONES_DE_LA_WEB,
  laAntelacionEnLetra,
  soloElNombre,
  elTextoSobreElColor,
  DIAS_PARA_RESERVAR,
  abreEseDia,
  losDiasQueAbre,
  COMENSALES_DE_LA_WEB,
  FALLOS_DE_TELEFONO_DEL_LOCAL_A_LA_HORA,
  INTENTOS_DE_LA_WEB_DE_RESERVAS,
  laReservaDeLaDireccion,
  elCodigoDeLaReserva,
  hastaCuandoConfirmar,
  HORA_DEL_RECORDATORIO,
} from './reservas.ts';
export type {
  ServicioDeReservas,
  MesaParaReservar,
  TramoOcupado,
  ClaseDeIntentoDeReserva,
} from './reservas.ts';
export {
  VISITAS_DE_HABITUAL,
  DIAS_DE_HABITUAL,
  VECES_SIN_VENIR_PARA_MARCAR,
  COMENSALES_DE_RESERVA_GRANDE,
  esHabitual,
  sinVenirMarca,
  laAlergiaEnLetra,
  lasEtiquetasDelCliente,
  elGastoMedioPorPersona,
} from './clientes-del-local.ts';
export type {
  TonoDeEtiqueta,
  EtiquetaDelCliente,
  LoQueMarcaAlCliente,
} from './clientes-del-local.ts';

// ── T6 · 3 · Sin envío: el motor que firma en la caja (0158) ───────────────────────
export * from './sin-envio/index.ts';

// ── La declaración responsable, en el orden de la ley (0173) ──────────────────────
export {
  TITULO_DE_LA_DECLARACION,
  LA_WEB_DE_ESTOOK,
  lasFilasDeLaDeclaracion,
  elAnexoDeLaDeclaracion,
} from './declaracion-responsable.ts';
export type {
  DatosDeLaDeclaracion,
  ComponenteDeLaDeclaracion,
  FilaDeLaDeclaracion,
  ValorDeLaFila,
  FilaDelAnexo,
} from './declaracion-responsable.ts';

// ── Los descuentos al cobrar (0173) ───────────────────────────────────────────────
export {
  DESCUENTOS_DE_UN_TOQUE,
  POR_QUE_NO_VA_EL_DESCUENTO,
  cuantoSeDescuenta,
  porQueNoVaElDescuento,
  comoSeDiceElDescuento,
  repartirElDescuento,
  loDescontadoEn,
  esUnDescuento,
} from './descuentos.ts';
export type { Descuento, PorQueNoVaElDescuento } from './descuentos.ts';

// ── Las impresoras de todas las marcas (la caja 1.10.0, 0179) ─────────────────────
export {
  ANCHOS_DEL_PAPEL,
  CAMINOS_DE_LA_IMPRESORA,
  CAMINOS_EN_WINDOWS,
  COMO_DE_SIEMPRE,
  IDIOMAS_DE_LA_IMPRESORA,
  IDIOMAS_DE_PEGATINAS,
  TABLAS_DE_LETRAS,
  elAncho,
  elIdiomaPorElNombre,
  pareceDePegatinas,
  elIdiomaSiguiente,
  laMacLimpia,
  lasColumnas,
  leerElComo,
  losPuntosDeAncho,
  porDondeVa,
} from './como-se-imprime.ts';
export type {
  AnchoDelPapel,
  CaminoDeLaImpresora,
  ComoSeLeHabla,
  HuellaDeLaImpresora,
  IdiomaDeLaImpresora,
  LetrasDeLaImpresora,
  PatillaDelCajon,
  SensorDelCajon,
  TablaDeLetras,
} from './como-se-imprime.ts';

// ── Para llevar del local (M29 · 1 · 1, 0181) ───────────────────────────────────
export {
  NOMBRE_DEL_ENVASE,
  NOMBRE_DEL_ENVIO,
  PASO_DEL_ENVIO,
  PASO_DEL_PEDIDO_MINIMO,
  esElEnvase,
  esElEnvio,
  esUnSuplementoDelPedido,
  loQueFaltaParaElMinimo,
} from './el-envio.ts';
export {
  CALLES_QUE_SE_PROPONEN,
  LETRAS_PARA_BUSCAR_LA_CALLE,
  comoSeEscribeLaCalle,
  elNumeroEscrito,
  cuantoSeParece,
  cuantoSeParecenLosPueblos,
  laCalleQueSePropone,
} from './la-calle.ts';
export type { CalleDelCallejero, CalleQueSePropone } from './la-calle.ts';
export {
  BILLETES_PARA_PAGAR,
  MINUTOS_DEL_AMBAR_PARA_LLEVAR,
  MINUTOS_DE_PREPARACION,
  MINUTOS_DE_REPARTO,
  TOPES_DE_LOS_MINUTOS_DEL_AMBAR,
  TOPES_DE_LOS_MINUTOS_DE_PREPARACION,
  TOPES_DE_LOS_MINUTOS_DE_REPARTO,
  cuandoEmpiezaLaCocina,
  elCambioDelRepartidor,
  elColorDeLlevar,
  esUnTelefonoEntero,
  esperaSuHora,
  laHoraDeLlegada,
  laHoraDeSalida,
  laHoraDeSalirParaLlegar,
  lasCifrasDelTelefono,
  losMinutosQueQuedan,
} from './para-llevar.ts';
export type { ColorDeLlevar, ComoSeLleva } from './para-llevar.ts';

// ── El reparto del local: quién lo lleva y su dinero (0255) ─────────────────────
export {
  FORMAS_EN_LA_PUERTA,
  MOTIVOS_DE_NO_ENTREGAR,
  NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR,
  elCambioDeTodos,
  elMovimientoDelReparto,
  esUnMovimientoDelReparto,
  hayQuePreguntarElCambio,
  lasCantidadesDeCambio,
  pagaEnEfectivo,
} from './el-reparto.ts';
export type { FormaEnLaPuerta, LoQuePagaUnPedido, MotivoDeNoEntregar } from './el-reparto.ts';

// ── Uber Eats, los pedidos (M29 · 1 · 2, 0183) ─────────────────────────────────
export {
  MINUTOS_QUE_DURA_EL_RETRASO,
  MOTIVOS_DE_RECHAZO_DE_UBER,
  NOMBRE_DEL_MOTIVO_DE_RECHAZO,
  NOMBRE_DE_LA_PAUSA,
  HORAS_ANTES_DE_RENOVAR_LA_PAUSA,
  HORAS_DE_UNA_PAUSA_A_MANO,
  PAUSAS_DE_UBER,
  RETRASOS_DE_UBER,
  SEGUNDOS_ANTES_DE_QUE_LLAME_UBER,
  elEstadoDeLaTienda,
  hastaCuandoSePausa,
  laCuentaAtras,
  losSegundosParaQueLlame,
} from './uber-eats.ts';
export type {
  EstadoDeLaTienda,
  MotivoDeRechazoDeUber,
  PausaDeUber,
  RetrasoDeUber,
} from './uber-eats.ts';

// ── La carta en Uber Eats y Glovo (M29 · 2, 0190) ──────────────────────────────
export {
  DIAS_DEL_HORARIO,
  LA_REGLA_DE_SERIE,
  PARECIDO_PARA_JUNTAR,
  REDONDEOS_EN_LA_PLATAFORMA,
  TURNOS_POR_DIA,
  abreAlgunDia,
  elHorarioDeGoogle,
  elHorarioEnCorto,
  elHorarioEsValido,
  elHorarioParaUber,
  esUnaHora,
  juntarPorElNombre,
  loQueTeQueda,
  losCambios,
  precioEnLaPlataforma,
  repartirElTotalDelPedido,
} from './la-carta-en-las-plataformas.ts';
export type {
  CambioEnLaPlataforma,
  HorarioDeLaSemana,
  Juntado,
  LaReglaDelPrecio,
  ParaJuntar,
  PlatoParaComparar,
  PlatoSubido,
  RedondeoEnLaPlataforma,
  Turno,
} from './la-carta-en-las-plataformas.ts';

// ── M12 · La carta online (0185, apartado 6; la maqueta aprobada el 18-dic) ────
export {
  DISENOS_DE_LA_CARTA,
  ENTIDADES_TRADUCIDAS,
  NOMBRE_DEL_ALERGENO_EN,
  NOMBRE_DEL_DISENO,
  SIN_FILTRO,
  TEXTOS_POR_TRADUCCION,
  TOPE_DE_LO_DE_LLEVAR,
  claveDelTexto,
  comoEstaAbierto,
  cuantoFiltra,
  enLaLengua,
  esUnDisenoDeLaCarta,
  esUnaBodega,
  laBodega,
  laQueSeEnsena,
  lasLenguasDe,
  loQueFaltaPorTraducir,
  losAjustesDeSerie,
  losAlergenosJuntos,
  pasaElFiltro,
  soloEnLasLenguas,
  laFormaDelLogo,
  tieneAlgoQueEnsenar,
  traducido,
} from './la-carta-online.ts';
export type {
  AjustesDeLaCartaOnline,
  ComoEstaAbierto,
  DisenoDeLaCarta,
  Distintivo,
  ElFiltroDeLaCarta,
  ElLocalDeLaCartaOnline,
  EnOtraLengua,
  EntidadTraducida,
  FilaDeLaBodega,
  LaCartaOnlineEntera,
  LaCartaOnlineQueSeEnsena,
  LoQueAbreElQr,
  LosBotonesDeLaCarta,
  MenuDeLaCartaOnline,
  PlatoDeLaCartaOnline,
  PlatoDelMenuOnline,
  SeccionDeLaCartaOnline,
  TextoParaTraducir,
  TraduccionGuardada,
  Traducido,
} from './la-carta-online.ts';
// ── Compras · la factura contra lo registrado (0199, apartados 22 y 25) ───────
export {
  ANOS_QUE_SE_GUARDA_LA_FACTURA,
  REDONDEO_DE_LA_FACTURA,
  comoVaLaFactura,
  hastaCuandoSeGuardaLaFactura,
  lineasQueNoCuadran,
  numeroDelPapel,
  queComprasCubre,
  revisarLaFactura,
  textoParaReclamar,
} from './factura-de-compra.ts';
export type {
  AlbaranCasado,
  AlbaranQueLista,
  AlbaranQueSeReclama,
  ComoVaLaFactura,
  CompraParaUnir,
  DatoQueFalta,
  EstadoDeLaFactura,
  FacturaCopiada,
  FacturaRevisada,
  LineaDelProveedor,
  LineaRegistrada,
  LoQueCubre,
} from './factura-de-compra.ts';
// ── Compras · Precios: qué sube, qué baja y dónde ahorrar (0199, apartado 26) ─
export {
  DIAS_DE_LO_COMPRADO,
  DIAS_DEL_CAMBIO,
  aQuienSeLeCompra,
  comoHaPasado,
  comoVaLoPactado,
  comoVariacion,
  diferenciaAlMes,
  enSuDia,
  loQueHaCambiadoElPrecio,
  loQueSeCompraAlMes,
  losMesesDeLaGrafica,
  precioDelDia,
  preciosPorMes,
  valeParaAhorrar,
} from './precios-de-compra.ts';
export type {
  CambioDeUnPrecio,
  ComoVaLoPactado,
  MesDeLaGrafica,
  PrecioApuntado,
} from './precios-de-compra.ts';
// ── Compras · la lectura que no se equivoca (0199, apartado 18) ──────────────
export { DUDAS_DE_LA_LINEA, DUDAS_DEL_PAPEL, revisarLoLeido } from './albaran-leido.ts';
export type {
  DudaDeLaLinea,
  DudaDelPapel,
  LineaCopiada,
  LineaRevisada,
  LoAprendido,
  LoQueHaceFalta,
  PapelCopiado,
  PapelRevisado,
  ProductoParaLeer,
} from './albaran-leido.ts';
export { laFechaDe, losNumerosDe } from './albaran-numeros.ts';
// ── Compras · de quién es el papel (0199, apartado 21) ─────────────────────
export {
  PARECIDO_DEL_PROVEEDOR,
  correoDelPapel,
  nifDelPapel,
  nombreComparable,
  nombreParaLaFicha,
  proveedorDelPapel,
  queProveedorEs,
  telefonoDelPapel,
} from './proveedor-del-papel.ts';
export type {
  ProveedorConocido,
  ProveedorDelPapel,
  QuienEsElProveedor,
} from './proveedor-del-papel.ts';
export { comoLoEscribe } from './albaran-que-producto.ts';
export {
  cuantoTrae,
  limpiaLaUnidad,
  loQueTraeElTexto,
  nombreDeLaUnidad,
} from './albaran-unidades.ts';
export type { CuantoTrae } from './albaran-unidades.ts';
// ── El Centro de control (0230) ─────────────────────────────────────────────
export {
  CUARTOS_DEL_DIA,
  COMO_ES_LA_COMPARACION,
  DIAS_IGUALES,
  DIAS_PARA_JUZGAR_LA_SEMANA,
  LO_QUE_SE_BUSCA_EN_LOS_DOS,
  LO_QUE_SE_COMPARA,
  MINUTOS_SIN_NOTICIAS,
  PERIODOS_DEL_CENTRO,
  PERIODOS_PARA_COMPARAR,
  comoCambiaEnPorcentaje,
  PUNTOS_DE_MAS,
  VENDE_MENOS_DESDE,
  conUnDecimal,
  comoEstaAhoraEnTexto,
  conQueSeCompara,
  cuantosAbiertos,
  desdeCuandoSeMiraLoNormal,
  deUnVistazo,
  elCuartoDeHora,
  frenteALoNormal,
  frenteAlObjetivo,
  loNormalDelPeriodo,
  losDiasQueSeComparan,
  nombreDelDia,
  porQueNecesitaAtencion,
} from './centro-de-control.ts';
export type {
  ComoEstaAhora,
  ComoEsLaComparacion,
  LoQueSeCompara,
  LoQueSeSabeDeUnRestaurante,
  MotivoDeAtencion,
  PeriodoDelCentro,
  PeriodoParaComparar,
  UnaAtencion,
  UnDiaDeVentas,
  UnPorcentajeDeLaSemana,
} from './centro-de-control.ts';

export {
  elRepartoDeCien,
  frenteASuObjetivo,
  losTrozosDeLaBarra,
  type LoQueSeVa,
} from './las-cuentas.ts';

export {
  DIAS_SIN_CONTAR,
  deCuantoACuanto,
  queMirarHoy,
  type CosaQueMirar,
  type LoQueSeSabeParaMirar,
} from './que-mirar-hoy.ts';

export {
  avisoDelTotalQueFalta,
  DIAS_QUE_SE_RECLAMAN,
  losTotalesQueFaltan,
  type UnDiaConTotal,
} from './total-del-dia.ts';

export * from './appcc.ts';
export * from './appcc-cocina.ts';
export * from './appcc-sanidad.ts';

// ── Lo que te queda: a dónde va cada euro, los gastos fijos y las horas fuertes (0242) ──
export {
  DIAS_PARA_VER_EL_RITMO,
  MUCHO_FOOD_COST,
  NOMBRE_DE_LA_PARTE,
  PARTES_DEL_DINERO,
  aEsteRitmo,
  diasDelMes,
  elDiaQueSeCubre,
  elPrecioQueHaceFalta,
  lasHorasFuertes,
  loQueCambiaEnLosGastos,
  loQueHayQueVender,
  loQueQueda,
  losDiasQueCuentan,
  losGastosFijosDe,
  type ElDineroDeUnPeriodo,
  type LasHorasFuertes,
  type LoQueCambiaEnLosGastos,
  type LosDiasQueCuentan,
  type ParteDelDinero,
  type UnDiaDelRitmo,
  type UnDiaParaContar,
  type UnGastoEscrito,
  type UnGastoFijo,
  type UnGastoGuardado,
} from './lo-que-queda.ts';

// ── La gestoría (0243) · el trimestre, el IVA de cada factura y el formato de cada programa ──
export {
  CUENTAS_DE_FABRICA,
  FORMATOS_DE_LA_GESTORIA,
  LO_DE_LA_GESTORIA,
  elFicheroDeA3,
  elIvaDeLaCompra,
  elTrimestre,
  elTrimestreDe,
  esDeUnPrograma,
  esTrimestre,
  esUnaCuenta,
  esUnaEmpresaDeA3,
  laHojaDeHolded,
  laHojaDeSage,
  lasHojasDeContasol,
  loQueSuma,
  otroTrimestre,
  porTipos,
  type Casilla,
  type CompraParaLaGestoria,
  type CuentasDeLaGestoria,
  type FormatoDeLaGestoria,
  type LoDeLaGestoria,
  type LoQueVaAlPrograma,
  type ProgramaDeLaGestoria,
  type UnaBase,
  type UnaHoja,
  type UnTrimestre,
  type VentaParaLaGestoria,
} from './la-gestoria.ts';

// ── Servicio y Negocio, rehechos (0240) · el periodo, lo normal de un día y su ritmo ──
export {
  CON_QUE_SE_COMPARA,
  DIAS_DE_LO_NORMAL,
  PERIODOS_DE_NEGOCIO,
  SEMANAS_DE_LO_NORMAL,
  elPeriodoDeNegocio,
  elRitmoDelDia,
  enMediasHoras,
  esPeriodoDeNegocio,
  loNormalEseDia,
  losDiasComoEse,
} from './periodo-de-negocio.ts';
export {
  LA_HORA_DE_LAS_CENAS,
  MUCHO_PERSONAL,
  VECES_PARA_DECIRLO,
  comidasOCenas,
  deCadaCien,
  loQueDicenLosNumeros,
  type ComidasOCenas,
  type QuienVende,
  type UnDicho,
  type UnServicioDelPersonal,
} from './personal-del-servicio.ts';
export type {
  ConQueSeCompara,
  PeriodoDeNegocio,
  UnPeriodoDeNegocio,
  UnTramoDelRitmo,
} from './periodo-de-negocio.ts';

// ── Pedidos online (0265) ────────────────────────────────────────────────────────
export {
  CODIGOS_POSTALES_COMO_MUCHO,
  COLORES_DE_LA_TIENDA,
  COLOR_DE_LA_TIENDA_DE_SERIE,
  COMO_SE_COBRA_EL_ENVASE,
  LA_LENGUA_EN_CASTELLANO,
  LENGUAS_A_TRADUCIR,
  LENGUAS_DE_LA_CARTA,
  LETRAS_DE_LA_FRASE_DE_LA_TIENDA,
  MINUTOS_DE_LA_SENAL_DE_LA_CAJA,
  MINUTOS_PARA_ACEPTAR_ONLINE,
  MINUTOS_PARA_AVISAR_DEL_PEDIDO,
  NOMBRE_DE_COMO_SE_COBRA_EL_ENVASE,
  NOMBRE_DE_LA_LENGUA,
  NOMBRE_DE_LA_PUERTA,
  PASO_DEL_ENVASE,
  PEDIDOS_SIN_CONTESTAR_POR_LOCAL,
  PEDIDOS_SIN_CONTESTAR_POR_TELEFONO,
  PLATOS_DE_UN_PEDIDO_ONLINE,
  PUERTAS_DE_LA_TIENDA,
  TEXTOS_DEL_BOTON_DE_PEDIR,
  TOPE_DEL_ENVASE,
  UNIDADES_DE_UN_PLATO_ONLINE,
  comoEstaLaTienda,
  cuantosEnvases,
  elCodigoParaSuWeb,
  elEnlaceDeLaTienda,
  esUnCodigoPostal,
  esUnaLenguaDeLaCarta,
  laCuentaDelPedidoOnline,
  laLenguaDelCliente,
  laLenguaQueSePropone,
  laPuertaDe,
  laTiendaDeLaDireccion,
  lasHorasParaPedir,
  lasLenguasQueSalen,
  losCodigosPostalesDe,
  seLlegaA,
  yaTraeSuEnvase,
} from './pedir-online.ts';
export type {
  ComoEstaLaTienda,
  ComoSeCobraElEnvase,
  ElEnvaseDelLocal,
  FormaEnSuWeb,
  LaCuentaDelPedidoOnline,
  LenguaDeLaCarta,
  LenguaTraducida,
  LoQueAbreLaTienda,
  PorQueNoSePide,
  PuertaDeLaTienda,
} from './pedir-online.ts';
export {
  COMO_SE_DICE_LO_QUE_FALTA,
  LO_DE_QUIEN_VENDE,
  LO_QUE_FALTA_PARA_VENDER,
  esLoQueFaltaParaVender,
  faltanSusAlergenos,
  loQueFaltaDeQuienVende,
} from './las-puertas.ts';
export type { LoDeQuienVende, LoQueFaltaParaVender } from './las-puertas.ts';
export {
  MINUTOS_PARA_PAGAR_ONLINE,
  comoSePuedePagar,
  cuandoSeVuelveAMirar,
  loQueTocaConElPago,
} from './pago-online.ts';
export type { ElPedidoParaElPago, EstadoDelPagoOnline, LoQueTocaConElPago } from './pago-online.ts';
export {
  ENLACE_DE_LA_LEY_DEL_CARTEL,
  lasFrasesDelCartel,
  LEY_DEL_CARTEL_DE_ENVASES,
  LIENZO_DEL_CARTEL,
  losColoresDelCartel,
  TAMANOS_DEL_CARTEL,
  TRAZOS_DEL_CARTEL,
} from './el-cartel-de-envases.ts';
export type { FrasesDelCartel, TamanoDelCartel } from './el-cartel-de-envases.ts';
export { ALGO_RARO, DONDE_SE_AVISA_DE_ALGO_RARO } from './algo-raro.ts';
export { FRASES_DE_LA_TIENDA, laFrase } from './frases-de-la-tienda.ts';
export type { FraseDeLaTienda } from './frases-de-la-tienda.ts';
export {
  MM_DEL_LOGO,
  SITIOS_DEL_LOGO,
  TAMANOS_DEL_LOGO,
  elLogoEnPuntos,
  porQueNoSaleElLogo,
  leerElLogoDelTicket,
  loQueMideElLogo,
  sonPuntosDelLogo,
} from './el-logo-del-ticket.ts';
export type {
  ElLogoDelTicket,
  PapelConLogo,
  PorQueNoSaleElLogo,
  PuntosDelLogo,
  SitioDelLogo,
  TamanoDelLogo,
} from './el-logo-del-ticket.ts';
