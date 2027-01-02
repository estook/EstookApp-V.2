import {
  cancelarMiPedidoOnline,
  laTiendaOnline,
  laTiendaOnlineAhora,
  miPedidoOnline,
  pedirEnLaTienda,
} from './comandos/pedir-online.ts';
import {
  abrirLaTiendaOnline,
  aceptarPedidoOnline,
  pausarLaTiendaOnline,
  rechazarPedidoOnline,
} from './comandos/pedidos-online-en-la-caja.ts';
import {
  empezarLaTiendaOnline,
  guardarLaTiendaOnline,
  miTiendaOnline,
  ponerLaPortadaDeLaTienda,
  ponerPlatosOnline,
  ponerPrecioOnline,
} from './comandos/la-tienda-online.ts';
import {
  abrirCaja,
  cerrarCaja,
  guardarElCancelado,
  cobrar,
  dejarElCobroEnLaCaja,
  entregarLaCaja,
  explicarLaDiferencia,
  guardarAjustesDeLaCaja,
  imprimirComoVa,
  imprimirElZ,
  moverDinero,
  cambiarLaFormaDePago,
  quienCobraConEstePin,
  quitarElCobroPendiente,
} from './comandos/caja.ts';
import {
  cierresDeCaja,
  comoVaLaCaja,
  elZEnPdf,
  laCaja,
  losCobros,
  unDiaDeCaja,
} from './consultas/caja.ts';
import { pedidosDeLasPlataformas } from './consultas/pedidos-de-las-plataformas.ts';
import {
  cambiarNombreDelNegocio,
  exigirDobleFactor,
  ponerCorreoDeRecuperacion,
} from './comandos/ajustes-de-organizacion.ts';
import { cambiarDeContexto } from './comandos/cambiar-de-contexto.ts';
import { cambiarMiIdioma } from './comandos/cambiar-mi-idioma.ts';
import { guardarMiPanel } from './comandos/guardar-mi-panel.ts';
import {
  ponerElPeriodoDelWidget,
  yaHeVistoElRecorrido,
  yaLoHeMirado,
} from './comandos/lo-que-recuerda-tu-cuenta.ts';
import {
  elLogoDelTicket,
  guardarElLogoDelTicket,
  probarElLogoDelTicket,
} from './comandos/el-logo-del-ticket.ts';
import { aceptarLasCondiciones, yaHeVistoElCartelDeEnvases } from './comandos/las-condiciones.ts';
import { cerrarSesion } from './comandos/cerrar-sesion.ts';
import { entrarEnDemostracion, salirDeLaDemostracion } from './comandos/demostracion.ts';
import { quitarLosEjemplos } from './comandos/ejemplos.ts';
import {
  dejarUnAjusteParaOtroDia,
  ocultarElRecordatorio,
  retomarElAlta,
  saltarPaso,
  terminarElAlta,
} from './comandos/el-alta.ts';
import {
  guardarDondeEsta,
  guardarRegimenFiscal,
  guardarTipoDeLocal,
} from './comandos/ficha-del-local.ts';
import {
  confirmarImportacion,
  descartarImportacion,
  proponerImportacion,
} from './comandos/importar.ts';
import { crearLocal, responderCuantosLocales } from './comandos/locales.ts';
import { guardarColorDeMarca, ponerLogo, quitarLogo } from './comandos/marca.ts';
import { ponerFotoDeProducto, quitarFotoDeProducto } from './comandos/fotos.ts';
import { ponerFotoDePersona, quitarFotoDePersona } from './comandos/foto-de-persona.ts';
import { ponerObjetivos } from './comandos/objetivos.ts';
import {
  activarDobleFactor,
  confirmarDobleFactor,
  quitarDobleFactor,
  superarDobleFactor,
} from './comandos/doble-factor.ts';
import { entrar } from './comandos/entrar.ts';
import { invitarPersona, ponerCorreo } from './comandos/invitar-persona.ts';
import {
  aceptarInvitacion,
  anularInvitacion,
  cambiarLosLocalesDeUnManager,
  crearMiPin,
  dejarMiPinParaLuego,
  invitarPorCorreo,
  mirarInvitacion,
  quitarDeLaEmpresa,
  reenviarInvitacion,
} from './comandos/invitaciones.ts';
import { cambiarMiClave, ponerClaveA, regenerarPin } from './comandos/mi-acceso.ts';
import {
  pedirEnlaceDeContrasena,
  pedirPinParaEntrar,
  pedirPinPorCorreo,
  pinConEnlace,
  ponerContrasenaConEnlace,
} from './comandos/recuperar-el-acceso.ts';
import {
  confirmarCodigoParaEntrar,
  entrarEnEstookConPin,
  pedirCodigoParaEntrar,
} from './comandos/entrar-en-estook-con-pin.ts';
import { reactivarPersona } from './comandos/reactivar-persona.ts';
import { cerrarEnSusAparatos } from './comandos/cerrar-en-sus-aparatos.ts';
import { retirarAcceso } from './comandos/retirar-acceso.ts';
import { salir } from './comandos/salir.ts';
import { sigoAqui } from './comandos/sigo-aqui.ts';
import { crearCategoria, ponerLosEjemplos } from './comandos/categorias.ts';
import {
  apuntarEntrada,
  apuntarSalida,
  anularMovimiento,
  ajustarStock,
  cerrarRecuento,
} from './comandos/movimientos.ts';
import {
  aprobarElAppcc,
  apuntarEnElAppcc,
  cerrarElAppcc,
  corregirEnElAppcc,
  loQueSeHizoEnElAppcc,
  medirDeNuevo,
  ponerFotoDelAppcc,
  resolverElProblema,
  revisarElGenero,
} from './comandos/appcc.ts';
import {
  acabarElProceso,
  empezarUnProceso,
  etiquetar,
  revisarLosAlergenos,
  volverAImprimirLaEtiqueta,
} from './comandos/appcc-cocina.ts';
import {
  hacerEnLaTabletDelAppcc,
  laTabletDelAppcc,
  ponerElAppccEnEstaTablet,
  quitarLaTabletDelAppcc,
  verEnLaTabletDelAppcc,
} from './comandos/appcc-tablet.ts';
import {
  aprobarLosCambiosDelAppcc,
  guardarPapelDelAppcc,
  heLeidoLaInstruccion,
  leerPapelDelAppccConFogon,
  pasoDeLaRetirada,
  quitarPapelDelAppcc,
  repasarElMesDelAppcc,
  retirarUnProducto,
} from './comandos/appcc-sanidad.ts';
import { apuntarMerma, ponerFotoDeMerma } from './comandos/merma.ts';
import { emparejarConcepto } from './comandos/desviacion.ts';
import { elFoodCostReal, laDesviacion } from './consultas/desviacion.ts';
import {
  cerrarInventario,
  descartarInventario,
  enviarLoContado,
  pedirQueLoRecuenten,
  recontar,
  usarElMinimoCalculado,
} from './comandos/inventario.ts';
import {
  elInventario,
  minimosPropuestos,
  unInventario,
  valorDelAlmacen,
} from './consultas/inventario.ts';
import {
  acabarPausa,
  apuntarFichajeQueFalta,
  corregirFichaje,
  darPorBuenoElFichaje,
  empezarPausa,
  ficharEntrada,
  ficharSalida,
} from './comandos/fichar.ts';
import {
  guardarCuandoSuena,
  miMovil,
  ponerEsteMovil,
  probarMiMovil,
  quitarEsteMovil,
} from './comandos/movil.ts';
import {
  elAparatoParaFichar,
  ficharAqui,
  prepararElAparatoSinConexion,
  quienFichaAqui,
} from './comandos/aparato-para-fichar.ts';
import {
  bloquear,
  cambiarAparato,
  elegirDondeImprime,
  desvincularAparato,
  permitirLaCajaDeCentro,
  quitarLaCajaDeCentro,
  dondePuedoVincular,
  entrarConPin,
  ficharEnElTpv,
  ficharEnLaCaja,
  quienFichaEnLaCaja,
  guardarPinYBloqueo,
  latirElAparato,
  losPinDelCentro,
  losAparatos,
  sacarCodigoParaPasarALaApp,
  sacarCodigoParaVolverAVincular,
  sacarCodigoParaVincular,
  sacarCodigoDesdeEstook,
  vincularConCodigo,
  vincularElPrimerAparato,
  yoEnElTpv,
} from './comandos/aparatos.ts';
import { registroDeJornada } from './consultas/registro-de-jornada.ts';
import { lasHorasDelMes, misHorasDelMes, resumenDeHoras } from './consultas/horas-del-mes.ts';
import { abrirUnDocumentoDePersona } from './consultas/la-ficha.ts';
import { guardarLaFichaDelTrabajador, leerElContratoConFogon } from './comandos/la-ficha.ts';
import {
  guardarUnaNomina,
  leerLasNominasConFogon,
  ponerQuienLlevaNomina,
  recolocarUnaNomina,
} from './comandos/las-nominas.ts';
import { lasNominasDelEquipo } from './consultas/las-nominas.ts';
import {
  cambiarVacaciones,
  contestarLaPropuesta,
  pedirVacaciones,
  responderVacaciones,
  retirarVacaciones,
} from './comandos/vacaciones.ts';
import { lasVacacionesDelEquipo, misVacaciones } from './consultas/vacaciones.ts';
import {
  moverRecordatorio,
  ponerMiNota,
  ponerRecordatorio,
  quitarMiNota,
  quitarRecordatorio,
} from './comandos/el-calendario-del-equipo.ts';
import { elCalendarioDelEquipo, misNotas } from './consultas/el-calendario-del-equipo.ts';
import {
  cancelarReserva,
  guardarAjustesDeReservas,
  juntarMesasParaReservas,
  ponerReserva,
} from './comandos/reservas.ts';
import {
  horasParaReservar,
  lasReservas,
  losAjustesDeReservasConsulta,
} from './consultas/reservas.ts';
import {
  buscarAlCliente,
  laFichaDelClienteConsulta,
  losClientesDelLocal,
} from './consultas/clientes-del-local.ts';
import {
  borrarAlCliente,
  encontrarAlCliente,
  guardarAlCliente,
  ponerEnEspera,
  quitarDeEspera,
} from './comandos/clientes-del-local.ts';
import {
  avisameSiSeLibera,
  cancelarMiReserva,
  confirmarMiReserva,
  horasEnLaWeb,
  laWebDeReservas,
  miReservaEnLaWeb,
  misReservasEnLaWeb,
  reservarEnLaWeb,
} from './comandos/reservar-en-la-web.ts';
import { elHorario, elHorarioEnBorrador, elHorarioEnPdf } from './consultas/horario.ts';
import {
  copiarLaSemanaAnterior,
  ponerTramo,
  publicarElHorario,
  quitarTramo,
} from './comandos/horario.ts';
import {
  ponerDondeEstaElLocal,
  guardarLasPausas,
  guardarMargenDeRetraso,
  justificarIncidencia,
  ponerRetribucion,
  quitarJustificacion,
} from './comandos/equipo.ts';
import { lasIncidenciasDelEquipo } from './consultas/incidencias.ts';
import { cerrarLaCaja, elegirComoSeCierra, reabrirLaJornada } from './comandos/cierre.ts';
import { ponerLosTotales } from './comandos/total-del-dia.ts';
import { ponerPrecio } from './comandos/precios.ts';
import {
  cambiarProducto,
  crearProducto,
  desactivarProducto,
  reactivarProducto,
} from './comandos/productos.ts';
import { cambiarProveedor, crearProveedor } from './comandos/proveedores.ts';
import { cambiarPedido, cancelarPedido, crearPedido, enviarPedido } from './comandos/pedidos.ts';
import { devolverAlProveedor, recibirAlbaran } from './comandos/recibir.ts';
import {
  conciliarFactura,
  guardarPapelDeFactura,
  quitarFactura,
  reclamarFactura,
  registrarFactura,
  resolverFactura,
} from './comandos/facturas.ts';
import { leerFacturaConFogon } from './comandos/leer-factura.ts';
import { dejarDePactar, pactarPrecio } from './comandos/pactado.ts';
import { congelar, descongelar, quitarLote } from './comandos/lotes.ts';
import { guardarPreciosConIva, quitarIvaALosPrecios } from './comandos/precios-con-iva.ts';
import {
  comprasDeHoy,
  misPedidos,
  pedidoEnPdf,
  sugerenciaDePedido,
  unPedido,
} from './consultas/pedidos.ts';
import { misAlbaranes, unAlbaran } from './consultas/albaranes.ts';
import {
  compraEnPdf,
  misFacturas,
  paraConciliar,
  unaFactura,
} from './consultas/facturas-de-compra.ts';
import { aQuienSeCompra, loDeSiempre } from './consultas/registrar.ts';
import { compararPrecios, unPrecioDeCompra } from './consultas/precios-de-compra.ts';
import { unProveedor } from './consultas/proveedores.ts';
import { loQueViene } from './consultas/calendario.ts';
import { buscar } from './consultas/buscar.ts';
import {
  accesosAlAdmin,
  auditoriaDelAdmin,
  ofertaEnElAdmin,
  yoEnElAdmin,
} from './consultas/admin.ts';
import {
  cambiarElDescuentoGeneral,
  cambiarLaOferta,
  darAccesoAlAdmin,
  entrarEnAdmin,
  quitarAccesoAlAdmin,
} from './comandos/admin.ts';
import {
  comoSeEntra,
  confirmarRegistro,
  elCodigoDeVendedor,
  entrarConGoogle,
  pedirCodigoDeRegistro,
} from './comandos/crear-cuenta.ts';
import {
  almacenHoy,
  misMovimientos,
  misProductos,
  misProveedores,
  unProducto,
} from './consultas/almacen.ts';
import { loQueNoCuadraConsulta, loYaContadoConsulta } from './consultas/lo-que-no-cuadra.ts';
import { ventasDelAlmacen } from './consultas/ventas-del-almacen.ts';
import { catalogoDeReferencia, recetasDeReferencia } from './consultas/catalogo-de-referencia.ts';
import { elAlta } from './consultas/el-alta.ts';
import { miAcceso } from './consultas/mi-acceso.ts';
import { miPrimerDia } from './consultas/mi-primer-dia.ts';
import { miPanel } from './consultas/mi-panel.ts';
import { lasCaras } from './consultas/las-caras.ts';
import { comoVanLosAjustes } from './consultas/como-van-los-ajustes.ts';
import { laPuestaEnMarcha } from './consultas/la-puesta-en-marcha.ts';
import { miCarta, unPlato } from './consultas/mi-carta.ts';
import { losAgotados } from './consultas/agotados.ts';
import { losRecomendados } from './consultas/recomendados.ts';
import { recomendarPlato } from './comandos/recomendados.ts';
import { elEquilibrioDeLaCarta } from './consultas/equilibrio.ts';
import { marcarAgotado, quitarAgotado } from './comandos/agotados.ts';
import {
  abrirMesa,
  anularMesa,
  cambiarLaPrisa,
  yaVoy,
  cambiarLasAlergias,
  cambiarDeMesa,
  cambiarLaMesa,
  cambiarPlatoDeLaMesa,
  cambiarUnPlato,
  devolverACocina,
  juntarMesas,
  marcarServido,
  liberarMesa,
  mandarACocina,
  marchar,
  pasarAOtroCamarero,
  pedir,
  quitarPlato,
} from './comandos/sala.ts';
import { destachar, recuperar, tachar, todoFuera, vistoElCancelado } from './comandos/cocina.ts';
import {
  buscarLaCalle,
  cambiarLaEntrega,
  entregarElPedido,
  guardarElReparto,
  guardarLasIntegraciones,
  listoParaLlevar,
  imprimirElTicketDeLaMesa,
  reimprimirElPedido,
  volverSinCobrar,
} from './comandos/para-llevar.ts';
import {
  acabarElReparto,
  anularLoNoEntregado,
  apuntarElCambio,
  darElCambio,
  deshacerLaEntrega,
  empezarElReparto,
  entregarEnLaPuerta,
  noSeEntrego,
  recibirElReparto,
  salirARepartir,
  volverAEnviarlo,
} from './comandos/reparto.ts';
import { miReparto, quienLoLleva } from './consultas/reparto.ts';
import {
  elClienteDeLlevar,
  elReparto,
  lasIntegraciones,
  loDeLlevar,
  uberEatsDelLocal,
} from './consultas/para-llevar.ts';
import {
  abrirLaTiendaDeUber,
  aceptarPedidoDeUber,
  conectarLaTiendaDeUber,
  desconectarUber,
  empezarAConectarUber,
  guardarElAvisoDeLlevar,
  guardarLoDeUber,
  pausarLaTiendaDeUber,
  rechazarPedidoDeUber,
  recogidoPorUber,
  retrasarLaTiendaDeUber,
} from './comandos/uber-eats.ts';
import {
  empezarLaCartaEnUber,
  guardarElHorarioDeUber,
  guardarLaReglaDeUber,
  laCartaEnUber,
  laCartaQueHayEnUber,
  ponerPlatosEnUber,
  subirLaCartaAUberComando,
} from './comandos/la-carta-en-uber.ts';
import {
  corregirElIngles,
  guardarLaCartaOnline,
  laCartaOnlineDelLocal,
  traducirLaCarta,
} from './comandos/la-carta-online.ts';
import {
  abrirLaTiendaDeGlovo,
  aceptarPedidoDeGlovo,
  cancelarPedidoDeGlovo,
  cerrarLaTiendaDeGlovo,
  conectarGlovo,
  desconectarGlovo,
  guardarLoDeGlovo,
  masTiempoParaGlovo,
  salioElPedidoDeGlovo,
} from './comandos/glovo.ts';
import {
  archivarMesa,
  archivarZonaDeSala,
  cambiarCosaDeLaSala,
  cambiarMesa,
  cambiarZonaDeSala,
  colocarEnElPlano,
  crearCosaDeLaSala,
  crearMesa,
  crearZonaDeSala,
  empezarConUnaPlantilla,
  ordenarLasSalas,
  quitarCosaDeLaSala,
} from './comandos/plano.ts';
import {
  cambiarBotonDelTpv,
  cambiarPaginaDelTpv,
  crearPaginaDelTpv,
  loNuevoEntraSolo,
  montarLaBotonera,
  nuevoProductoDelTpv,
  ordenarLasPaginasDelTpv,
  ordenarLosBotones,
  ponerBotones,
  quitarBotonDelTpv,
  quitarPaginaDelTpv,
  traerDeLaCartaAlTpv,
} from './comandos/botonera.ts';
import { cambiarLaCopa } from './comandos/la-copa.ts';
import {
  cambiarPrecioDesdeElTpv,
  copiarGrupoDeOpciones,
  guardarGrupoDeOpciones,
  ponerGruposAlPlato,
  quitarGrupoDeOpciones,
  venderAPeso,
} from './comandos/opciones.ts';
import {
  anadirCafes,
  anadirCombinado,
  anadirDelAlmacen,
  cambiarLasDosis,
  crearTuBebida,
} from './comandos/bebidas.ts';
import { leerLaCarta, leerPaginaConFogon } from './comandos/leer-la-carta.ts';
import { elCartelDeEnvasesEnPdf } from './consultas/el-cartel-de-envases.ts';
import { elMenuEnPdf, misMenus } from './consultas/menus.ts';
import { miZona } from './consultas/mi-zona.ts';
import { analizarMiZona } from './comandos/analizar-mi-zona.ts';
import {
  archivarMenu,
  cambiarMenu,
  cambiarPlatoDelMenu,
  cambiarSeccionDeMenu,
  copiarLaSemanaPasada,
  crearMenu,
  ordenarSeccionesDeMenu,
  ponerEnLaCarta,
  ponerPlatoEnElMenu,
  ponerSeccionDeMenu,
  quitarPlatoDelMenu,
  quitarSeccionDeMenu,
  sirveMenus,
} from './comandos/menus.ts';
import {
  laDesviacionDeLosPlatos,
  laFichaEnPdf,
  lasFichasEnPdf,
  loQuePuedeLlevar,
  misFichas,
  queHaCambiado,
  unaFicha,
} from './consultas/escandallos.ts';
import {
  archivarElaboracion,
  crearElaboracion,
  guardarFicha,
  ponerFotoDelPaso,
  quitarFotoDelPaso,
  recuperarElaboracion,
  recuperarReceta,
  vincularPlato,
} from './comandos/fichas.ts';
import {
  archivarPlato,
  borrarPlato,
  cambiarPlato,
  cambiarSeccion,
  configurarCanal,
  crearPlatos,
  decirQueEsElPlato,
  crearSeccion,
  ordenarPlatos,
  ordenarSecciones,
  ponerFotoDePlato,
  quitarFotoDePlato,
  quitarSeccion,
  recuperarPlato,
} from './comandos/la-carta.ts';
import { unIndicador } from './consultas/indicador.ts';
import { misObjetivos } from './consultas/objetivos.ts';
import { loDeHoyConsulta } from './consultas/hoy.ts';
import { laCarta, losAgotadosDeLaCarta } from './consultas/carta.ts';
import { cambiarElEnlaceDeLaCarta, elEnlaceEstaLibre } from './comandos/tu-enlace.ts';
import { elTablon } from './consultas/tablon.ts';
import { buscarEnElChat, genteDelChat, misCanales, misChats, unCanal } from './consultas/chat.ts';
import {
  ayudaConElPedido,
  cuantosAvisos,
  misAvisos,
  misAvisosElegidos,
} from './consultas/avisos.ts';
import {
  guardarLaSubidaQueAvisa,
  guardarMisAvisos,
  heTerminadoElPedido,
  leerAvisos,
  pedirAyudaConElPedido,
} from './comandos/avisos.ts';
import { escribirEnElTablon, marcarNotaLeida, quitarNota } from './comandos/tablon.ts';
import {
  abrirElChat,
  abrirPrivado,
  anadirAlCanal,
  avisarDelHorario,
  borrarCanal,
  borrarMensaje,
  confirmarMensaje,
  corregirMensaje,
  crearCanal,
  encontrarEnElChat,
  escribirEnElChat,
  fijarMensaje,
  leerElCanal,
  reaccionar,
  renombrarCanal,
  retirarMensaje,
  salirDelCanal,
  silenciarCanal,
  yaMeHaLlegado,
} from './comandos/chat.ts';
import { publicarLaCarta, quitarLaCarta, subirPaginaDeLaCarta } from './comandos/carta.ts';
import { cuantoSeCobra, miSuscripcion, quePasaAlCerrar } from './consultas/suscripcion.ts';
import { adminLosClientes, adminUnCliente } from './consultas/clientes.ts';
import {
  adminElPagoDeUnMes,
  adminAbrirElContrato,
  adminElResumenDeUnVendedor,
  adminLosVendedores,
  adminUnVendedor,
} from './consultas/vendedores.ts';
import { adminLasVentas } from './consultas/ventas.ts';
import { adminLaRentabilidad } from './consultas/rentabilidad.ts';
import { contarLaVisita } from './comandos/visitas.ts';
import {
  adminApuntarElPagoAlVendedor,
  adminCambiarElVendedor,
  adminCambiarLaComision,
  adminCerrarUnCodigo,
  adminCrearUnCodigo,
  adminCrearVendedor,
  adminDarDeBajaAlVendedor,
  adminPonerElVendedor,
} from './comandos/vendedores.ts';
import { adminGuardarLosGastos } from './comandos/rentabilidad.ts';
import { adminSubirElContrato } from './comandos/contratos-de-vendedores.ts';
import {
  adminAlargarLaPrueba,
  adminCalcularElUso,
  adminCambiarElCorreo,
  adminCambiarElNombre,
  adminCancelarAlAcabar,
  adminDeLaCasa,
  adminEscribirUnaNota,
  adminExportarLosClientes,
  adminFijarUnaNota,
  adminGuardarLaFichaComercial,
  confirmarElCorreoNuevo,
  pararElCambioDeCorreo,
} from './comandos/clientes.ts';
import {
  abrirElPortal,
  ajustarMiCuotaAMisLocales,
  cambiarDePlan,
  quitarElCambioPedido,
  cancelarLaSuscripcion,
  empezarAPagar,
  ponerMiCodigo,
  reanudarLaSuscripcion,
  volverDelPago,
} from './comandos/pago.ts';
import {
  anadirUnLocal,
  cambiarElPlanDeUnLocal,
  empezarPorEstePlan,
} from './comandos/cada-local-su-plan.ts';
import { miLocalEnGoogle, miNotaEnGoogle } from './consultas/local-en-google.ts';
import { loQueSeVende } from './consultas/lo-que-se-vende.ts';
import { elDelivery } from './consultas/el-delivery.ts';
import { lasJornadas } from './consultas/las-jornadas.ts';
import { vendidosSinEscandallo } from './consultas/lo-vendido.ts';
import { comoVaHoy } from './consultas/como-va-hoy.ts';
import {
  deQueSeCompone,
  elResumen,
  elResumenEnPdf,
  lasHorasFuertesDelLocal,
  loQueQuedaPorDentro,
} from './consultas/el-negocio.ts';
import { elPersonal } from './consultas/el-personal.ts';
import { loQueNecesitaAtencion } from './consultas/lo-que-necesita-atencion.ts';
import {
  elTrimestreEnUnFichero,
  enviarAMiGestoria,
  guardarMiGestoria,
  laGestoria,
} from './consultas/la-gestoria.ts';
import { losGastosFijosDelLocal, ponerLosGastosFijos } from './consultas/los-gastos-fijos.ts';
import { laFichaDeUnPlato, losPlatosDelNegocio } from './consultas/los-platos.ts';
import {
  elObjetivoDeAlguien,
  losObjetivosDelEquipo,
  miObjetivo,
  ponerElObjetivoDeAlguien,
  ponerElObjetivoDeTodos,
} from './consultas/los-objetivos-de-venta.ts';
import {
  actualizarMiFichaDeGoogle,
  buscarMiLocalEnGoogle,
  elegirMiLocalDeGoogle,
  mirarMiNotaDeGoogle,
  soltarMiLocalDeGoogle,
} from './comandos/google.ts';
import {
  appccDeHoy,
  appccDelDia,
  appccDelMes,
  appccDelPedido,
  appccLoDeDentro,
  appccParaConfigurar,
} from './consultas/appcc.ts';
import {
  appccAlergenosEnPdf,
  appccLosAlergenos,
  appccParaLaCocina,
} from './consultas/appcc-cocina.ts';
import {
  appccBuscarUnLote,
  appccDeLosLocales,
  appccElLote,
  appccElPlan,
  appccElRepaso,
  appccEnElPanel,
  appccHojaEnPdf,
  appccLaRetirada,
  appccLasInstrucciones,
  appccLosPapeles,
  appccParaSanidad,
  appccParaSanidadEnHoja,
  appccParaSanidadEnPdf,
} from './consultas/appcc-sanidad.ts';
import { mermaDeHoy, misMermas, productosParaMerma } from './consultas/merma.ts';
import {
  fichajesDeHoy,
  fichajesDeUnaPersona,
  miFichaje,
  resumenDelEquipo,
  unaPersona,
} from './consultas/equipo.ts';
import { misCierres, unCierre } from './consultas/cierre.ts';
import { lasCuentas } from './consultas/las-cuentas.ts';
import { queMirarHoyConsulta } from './consultas/que-mirar-hoy.ts';
import { laJornada } from './consultas/jornada.ts';
import { elPlano, laCartaDeLaSala, laCocina, laMesa } from './consultas/sala.ts';
import { elPlanoDelLocal } from './consultas/plano.ts';
import { laBotonera } from './consultas/botonera.ts';
import { losGruposDeOpciones } from './consultas/opciones.ts';
import { laCopa } from './consultas/la-copa.ts';
import { lasBebidasParaAnadir, lasDosisDeLaCasaConsulta } from './consultas/bebidas.ts';
import { misLocales } from './consultas/mis-locales.ts';
import { compararRestaurantes, misRestaurantes } from './consultas/centro-de-control.ts';
import { misPermisos } from './consultas/mis-permisos.ts';
import { quienSoy } from './consultas/quien-soy.ts';
import { quienLlevaLaEmpresa } from './consultas/quien-lleva-la-empresa.ts';
import { quienTieneAcceso } from './consultas/quien-tiene-acceso.ts';
import { unLocal } from './consultas/un-local.ts';
import type { Comando, Consulta } from './contrato.ts';
import {
  imprimirUnTicketDePrueba,
  reimprimirElDocumento,
  ticketsYFacturas,
  unDocumento,
} from './comandos/emitir.ts';
import {
  comprobarAlCliente,
  darUnPermiso,
  elDocumentoEnPdf,
  hacerFacturaAMano,
  hacerFacturaDeTickets,
  loQueSePuedeFacturar,
  mandarElDocumento,
  marcarCobrada,
  quienHaceQue,
} from './comandos/hacer-facturas.ts';
import {
  anularElDocumento,
  corregirLoRechazado,
  corregirLosDatos,
  devolverElDocumento,
  hacerFacturaDeSenal,
  lasSenalesDelCliente,
} from './comandos/corregir-documentos.ts';
import {
  apuntarLaRevocacion,
  comoVaSinEnvio,
  contestarALaPeticion,
  guardarLoFirmado,
  guardarLoFirmadoSinInternet,
  guardarLosEventos,
  laRespuestaDeLaCaja,
  lasFirmasDelPeriodo,
  lasFirmasParaComprobar,
  loQueTieneQueHacerLaCaja,
  pedirALaCaja,
  ponerElCertificadoDeLaCaja,
} from './comandos/sin-envio.ts';
import {
  abrirPideTuFactura,
  comprobarEnPideTuFactura,
  descargarMiTicket,
  mandarOtraVezMiFactura,
  pedirMiFactura,
} from './comandos/pide-tu-factura.ts';
import {
  comprobarUnNif,
  contestarDondeTributa,
  darDeAltaEnVerifacti,
  darLaFacturacion,
  elegirLaModalidad,
  elModeloParaFirmar,
  firmarEnLinea,
  guardarLaEmpresa,
  laDeclaracionResponsable,
  laDeclaracionResponsableEnPdf,
  mandarElModeloFirmado,
  miFacturacion,
  mirarLaAutorizacion,
  ponerLasSeries,
  ponerPideTuFactura,
  quitarLaEmpresa,
  usarLaEmpresa,
} from './comandos/facturacion.ts';
import {
  abrirLosDatosDeUnaPersona,
  contestarElCobroConTarjeta,
  empezarElCobroConTarjeta,
  mandarOtraVezElCorreoDeUnaPersona,
  miCobroConTarjeta,
  mirarElCobroConTarjeta,
  subirUnPapelDelCobroConTarjeta,
} from './comandos/cobro-con-tarjeta.ts';
import {
  guardarElProductor,
  laFacturacionEnElAdmin,
  marcarCondicion,
  pasarAReal,
  ponerLaEmpresaDePruebas,
  quitarLaEmpresaDePruebas,
  probarVerifacti,
} from './comandos/facturacion-en-el-admin.ts';
import { escribirLosPasosConFogon, preguntarAFogon, rellenarConFogon } from './comandos/fogon.ts';
import {
  encenderFogon,
  encenderFogonDelCliente,
  probarFogon,
} from './comandos/fogon-en-el-admin.ts';
import { fogonYYo, laRevisionDeFogon, loQueSabeFogonDelCuadrante } from './consultas/fogon.ts';
import {
  leerAlbaranConFogon,
  leerElCierreConFogon,
  leerLaMermaConFogon,
} from './comandos/fogon-lee.ts';
import {
  ajustarElPedidoConFogon,
  hacerElCuadranteConFogon,
  ponerElCuadranteDeFogon,
  responderResenaConFogon,
  revisarMisDatosConFogon,
} from './comandos/fogon-prepara.ts';
import { fogonEnElAdmin } from './consultas/fogon-en-el-admin.ts';
import {
  destacharEnLaPantalla,
  guardarLaCocinaYLaBarra,
  laCocinaYLaBarra,
  laPantallaDeCocina,
  llamarAlCamarero,
  vistoElCanceladoEnLaPantalla,
  tacharEnLaPantalla,
} from './comandos/pantalla.ts';
import {
  abrirElCajon,
  apuntarLoImpreso,
  apuntarLaDireccionNueva,
  comoEstanLasImpresoras,
  guardarImpresora,
  imprimirLaCuenta,
  imprimirPrueba,
  laColaDeLaCaja,
  lasImpresoras,
  quitarImpresora,
  reimprimirLaComanda,
} from './comandos/impresion.ts';

import { cerrarUnLocal, noCerrarUnLocal, volverAAbrirUnLocal } from './comandos/cerrar-un-local.ts';

/**
 * Un fichero por comando y por consulta, y este catalogo que los junta.
 *
 * Anadir una operacion es anadir un fichero y una linea aqui. Ni la API ni el
 * despachador cambian nunca.
 *
 * **Y una cosa que si cambia, y hay que mirar cada vez:** las puertas de M4. Una
 * operacion nueva nace exigiendo sesion, segundo factor superado y contrasena
 * propia, porque asi lo hace el despachador si no se le dice lo contrario. Abrir
 * una de esas tres puertas es una decision, se declara en la operacion y se ve
 * aqui al lado de las demas.
 */
export const catalogo = {
  consultas: {
    // R3 · 1 · La caja (0144): la del aparato, «Cómo va», y en Estook los cierres.
    [laCaja.nombre]: laCaja,
    [comoVaLaCaja.nombre]: comoVaLaCaja,
    [cierresDeCaja.nombre]: cierresDeCaja,
    [unDiaDeCaja.nombre]: unDiaDeCaja,
    // 0193: los pedidos de Uber Eats y Glovo de un día, de 25 en 25.
    [pedidosDeLasPlataformas.nombre]: pedidosDeLasPlataformas,
    // 0145: Negocio › Dinero › Cobros.
    [losCobros.nombre]: losCobros,
    [elZEnPdf.nombre]: elZEnPdf,
    // La pausa del 8-nov (0142): Información e Informes, de las mesas de Estook TPV.
    [loQueSeVende.nombre]: loQueSeVende,
    [lasJornadas.nombre]: lasJornadas,
    [elDelivery.nombre]: elDelivery,
    [comoVaHoy.nombre]: comoVaHoy,
    // M20 · 1 (0149): lo cobrado plato a plato, y lo vendido sin escandallo.
    [vendidosSinEscandallo.nombre]: vendidosSinEscandallo,
    // P3 (0142): Servicio › Empleados.
    [elPersonal.nombre]: elPersonal,
    // 0242 · Negocio: el resumen, el dinero y los platos.
    [elResumen.nombre]: elResumen,
    [elResumenEnPdf.nombre]: elResumenEnPdf,
    [loQueNecesitaAtencion.nombre]: loQueNecesitaAtencion,
    [loQueQuedaPorDentro.nombre]: loQueQuedaPorDentro,
    [deQueSeCompone.nombre]: deQueSeCompone,
    [lasHorasFuertesDelLocal.nombre]: lasHorasFuertesDelLocal,
    [losGastosFijosDelLocal.nombre]: losGastosFijosDelLocal,
    [laGestoria.nombre]: laGestoria,
    [elTrimestreEnUnFichero.nombre]: elTrimestreEnUnFichero,
    [losPlatosDelNegocio.nombre]: losPlatosDelNegocio,
    [laFichaDeUnPlato.nombre]: laFichaDeUnPlato,
    [losObjetivosDelEquipo.nombre]: losObjetivosDelEquipo,
    [elObjetivoDeAlguien.nombre]: elObjetivoDeAlguien,
    [miObjetivo.nombre]: miObjetivo,
    // La puerta del admin (0041): quién soy ahí, quién más entra y lo que se ha hecho.
    [yoEnElAdmin.nombre]: yoEnElAdmin,
    [accesosAlAdmin.nombre]: accesosAlAdmin,
    [auditoriaDelAdmin.nombre]: auditoriaDelAdmin,
    [ofertaEnElAdmin.nombre]: ofertaEnElAdmin,
    // Fogón en el admin: los dos interruptores y lo gastado (0097).
    [fogonEnElAdmin.nombre]: fogonEnElAdmin,
    // 0042 · lo que la pantalla de entrar necesita saber antes de que haya nadie.
    [comoSeEntra.nombre]: comoSeEntra,
    // A3 (0076) · si un código de vendedor vale, para la casilla de crear cuenta.
    [elCodigoDeVendedor.nombre]: elCodigoDeVendedor,
    [misLocales.nombre]: misLocales,
    [misRestaurantes.nombre]: misRestaurantes,
    [compararRestaurantes.nombre]: compararRestaurantes,
    [unLocal.nombre]: unLocal,
    // M3 · lo que necesitan el esqueleto y el buscador universal.
    [misPermisos.nombre]: misPermisos,
    [buscar.nombre]: buscar,
    // M4 · identidad y acceso.
    [quienSoy.nombre]: quienSoy,
    [miAcceso.nombre]: miAcceso,
    [miPrimerDia.nombre]: miPrimerDia,
    [quienTieneAcceso.nombre]: quienTieneAcceso,
    [quienLlevaLaEmpresa.nombre]: quienLlevaLaEmpresa,
    // M5 · el alta y el catalogo de referencia.
    [elAlta.nombre]: elAlta,
    // T6 · 3 · Sin envío (0158).
    [comoVaSinEnvio.nombre]: comoVaSinEnvio,
    [laRespuestaDeLaCaja.nombre]: laRespuestaDeLaCaja,
    [lasFirmasParaComprobar.nombre]: lasFirmasParaComprobar,
    [catalogoDeReferencia.nombre]: catalogoDeReferencia,
    [recetasDeReferencia.nombre]: recetasDeReferencia,
    // M6 · el genero.
    [almacenHoy.nombre]: almacenHoy,
    // Lo que no cuadra y por qué, y lo que ya se contó antes de registrar una compra (0199, 27).
    [loQueNoCuadraConsulta.nombre]: loQueNoCuadraConsulta,
    [loYaContadoConsulta.nombre]: loYaContadoConsulta,
    [misProductos.nombre]: misProductos,
    [unProducto.nombre]: unProducto,
    [misProveedores.nombre]: misProveedores,
    // M6½ · el libro de movimientos, que se guardaba y no se podia leer entero,
    //        y el Panel que cada uno se monta.
    [misMovimientos.nombre]: misMovimientos,
    [ventasDelAlmacen.nombre]: ventasDelAlmacen,
    // M8 · contar el almacén (0078): lo que toca, lo mandado, el valor en una fecha y
    // los mínimos que propone Estook.
    [elInventario.nombre]: elInventario,
    [unInventario.nombre]: unInventario,
    [valorDelAlmacen.nombre]: valorDelAlmacen,
    [minimosPropuestos.nombre]: minimosPropuestos,
    // M8, la segunda entrega (0079): lo gastado de verdad, la desviación de lo que se
    // vende tal cual y el food cost real.
    [laDesviacion.nombre]: laDesviacion,
    [elFoodCostReal.nombre]: elFoodCostReal,
    [miPanel.nombre]: miPanel,
    // Las caras del equipo, firmadas de una vez para toda la app (0084).
    [lasCaras.nombre]: lasCaras,
    [comoVanLosAjustes.nombre]: comoVanLosAjustes,
    [laPuestaEnMarcha.nombre]: laPuestaEnMarcha,
    [miCarta.nombre]: miCarta,
    [unPlato.nombre]: unPlato,
    // M10 · 1 · La carta que trabaja (0102): los platos para marcar agotados (también
    // la cocina, sin precios) y el equilibrio de la carta, con Omnes.
    [losAgotados.nombre]: losAgotados,
    [losRecomendados.nombre]: losRecomendados,
    [elEquilibrioDeLaCarta.nombre]: elEquilibrioDeLaCarta,
    // M10 · 2 · Los menús (0104): la semana de cada menú, y lo que deja a quien ve costes.
    [misMenus.nombre]: misMenus,
    // El menú de un día en PDF: el cartel en A3 para la puerta, o la hoja en A4.
    [elMenuEnPdf.nombre]: elMenuEnPdf,
    // El cartel de los envases, en A4 o en A5 (0278).
    [elCartelDeEnvasesEnPdf.nombre]: elCartelDeEnvasesEnPdf,
    [elLogoDelTicket.nombre]: elLogoDelTicket,
    // Y tu zona: lo último que encontró Fogón, comparado con tus precios de hoy.
    [miZona.nombre]: miZona,
    // M9 · 2 · Fichas y escandallos (0087): la lista con «sin ficha», cada ficha con su
    // escandallo a quien ve costes, lo que puede llevar una receta, el PDF sin euros y
    // la desviación de los platos, que se enseña con Estook TPV.
    [misFichas.nombre]: misFichas,
    [unaFicha.nombre]: unaFicha,
    [loQuePuedeLlevar.nombre]: loQuePuedeLlevar,
    [laFichaEnPdf.nombre]: laFichaEnPdf,
    [laDesviacionDeLosPlatos.nombre]: laDesviacionDeLosPlatos,
    // M9 · 3 (0092 y 0093): todas las fichas técnicas en un PDF para encuadernar, y qué
    // ha cambiado en el coste de cada plato.
    [lasFichasEnPdf.nombre]: lasFichasEnPdf,
    [queHaCambiado.nombre]: queHaCambiado,
    // M6½ · la merma, que el libro sabia guardar y no habia forma de apuntar.
    [mermaDeHoy.nombre]: mermaDeHoy,
    // El APPCC, entrega 1 (0236): hoy, el historial y configurarlo. En todos los planes.
    [appccDeHoy.nombre]: appccDeHoy,
    [appccLoDeDentro.nombre]: appccLoDeDentro,
    [appccDelPedido.nombre]: appccDelPedido,
    [appccDelMes.nombre]: appccDelMes,
    [appccDelDia.nombre]: appccDelDia,
    [appccParaConfigurar.nombre]: appccParaConfigurar,
    [appccParaLaCocina.nombre]: appccParaLaCocina,
    [appccLosAlergenos.nombre]: appccLosAlergenos,
    [appccAlergenosEnPdf.nombre]: appccAlergenosEnPdf,
    [appccLosPapeles.nombre]: appccLosPapeles,
    [appccLasInstrucciones.nombre]: appccLasInstrucciones,
    [appccElPlan.nombre]: appccElPlan,
    [appccElRepaso.nombre]: appccElRepaso,
    [appccBuscarUnLote.nombre]: appccBuscarUnLote,
    [appccElLote.nombre]: appccElLote,
    [appccLaRetirada.nombre]: appccLaRetirada,
    [appccHojaEnPdf.nombre]: appccHojaEnPdf,
    [appccParaSanidad.nombre]: appccParaSanidad,
    [appccParaSanidadEnPdf.nombre]: appccParaSanidadEnPdf,
    [appccParaSanidadEnHoja.nombre]: appccParaSanidadEnHoja,
    [appccEnElPanel.nombre]: appccEnElPanel,
    [appccDeLosLocales.nombre]: appccDeLosLocales,
    [misMermas.nombre]: misMermas,
    [productosParaMerma.nombre]: productosParaMerma,
    // M6½ · los fichajes y la ficha de cada persona. El permiso `accion.fichar`
    //        existia desde M1 y no habia donde fichar.
    [miFichaje.nombre]: miFichaje,
    [fichajesDeHoy.nombre]: fichajesDeHoy,
    [resumenDelEquipo.nombre]: resumenDelEquipo,
    [unaPersona.nombre]: unaPersona,
    [fichajesDeUnaPersona.nombre]: fichajesDeUnaPersona,
    // El repaso del 9-oct (0081): las faltas, los retrasos y los fichajes raros, cada
    //        uno con lo que se puede hacer.
    [lasIncidenciasDelEquipo.nombre]: lasIncidenciasDelEquipo,
    // M6½ · lo que entra. Sin esto Estook sabia lo que cuesta el genero y no
    //        lo que se factura, que es la mitad del negocio.
    [misCierres.nombre]: misCierres,
    [lasCuentas.nombre]: lasCuentas,
    [queMirarHoyConsulta.nombre]: queMirarHoyConsulta,
    [unCierre.nombre]: unCierre,
    [laJornada.nombre]: laJornada,
    // M20A · 1 · la sala y la cocina (0106): el plano, una mesa y la cocina sin un euro.
    [elPlano.nombre]: elPlano,
    [laMesa.nombre]: laMesa,
    [laCocina.nombre]: laCocina,
    // M29 · 1 · 1 (0181): el tablero de Para llevar, el cliente por su teléfono y las integraciones.
    [loDeLlevar.nombre]: loDeLlevar,
    [elClienteDeLlevar.nombre]: elClienteDeLlevar,
    [lasIntegraciones.nombre]: lasIntegraciones,
    // Ajustes › Reparto (0253): lo que se tarda en llegar a casa del cliente.
    [elReparto.nombre]: elReparto,
    [miReparto.nombre]: miReparto,
    [quienLoLleva.nombre]: quienLoLleva,
    // M29 · 1 · 2 · Uber Eats (0183).
    [uberEatsDelLocal.nombre]: uberEatsDelLocal,
    // M29 · 2 · Carta online › Uber Eats (0190, 0192).
    [laCartaEnUber.nombre]: laCartaEnUber,
    [laCartaQueHayEnUber.nombre]: laCartaQueHayEnUber,
    // M12 · Carta online › Tu QR y tu web (0185 apartado 6, 0194).
    [laCartaOnlineDelLocal.nombre]: laCartaOnlineDelLocal,
    // T4 · 1 (0116): los minutos del semáforo y el sonido, en la caja.
    [laCocinaYLaBarra.nombre]: laCocinaYLaBarra,
    // T5 · 1 (0119): las impresoras, sin su dirección, y cómo están para la sala.
    [lasImpresoras.nombre]: lasImpresoras,
    [comoEstanLasImpresoras.nombre]: comoEstanLasImpresoras,
    [laCartaDeLaSala.nombre]: laCartaDeLaSala,
    [elPlanoDelLocal.nombre]: elPlanoDelLocal,
    // T3 · la botonera de Estook TPV, para montarla en Ajustes del TPV › Productos (0111).
    [laBotonera.nombre]: laBotonera,
    // T3 · 2 · las opciones y los extras de cada plato, para montarlas (0113).
    [losGruposDeOpciones.nombre]: losGruposDeOpciones,
    [laCopa.nombre]: laCopa,
    // «Añadir bebida», por tres caminos: en Estook y en la caja, la misma (0190, la parte 3).
    [lasBebidasParaAnadir.nombre]: lasBebidasParaAnadir,
    [lasDosisDeLaCasaConsulta.nombre]: lasDosisDeLaCasaConsulta,
    // M7 · compras: lo que se pide, lo que llega, lo que se cobra y a quién.
    [misPedidos.nombre]: misPedidos,
    [unPedido.nombre]: unPedido,
    [sugerenciaDePedido.nombre]: sugerenciaDePedido,
    [comprasDeHoy.nombre]: comprasDeHoy,
    [pedidoEnPdf.nombre]: pedidoEnPdf,
    [aQuienSeCompra.nombre]: aQuienSeCompra,
    [loDeSiempre.nombre]: loDeSiempre,
    [misAlbaranes.nombre]: misAlbaranes,
    [unAlbaran.nombre]: unAlbaran,
    [compraEnPdf.nombre]: compraEnPdf,
    [misFacturas.nombre]: misFacturas,
    [unaFactura.nombre]: unaFactura,
    [paraConciliar.nombre]: paraConciliar,
    [unProveedor.nombre]: unProveedor,
    [compararPrecios.nombre]: compararPrecios,
    [unPrecioDeCompra.nombre]: unPrecioDeCompra,
    // M7 · el Calendario de todos: hoy y mañana en el Panel; M14 pinta el resto.
    [loQueViene.nombre]: loQueViene,
    // M7 · el Panel vivo: una cifra con su periodo, su comparación y sus días.
    [unIndicador.nombre]: unIndicador,
    // M7 · el local en Google: lo guardado, con su fecha y lo gastado del tope.
    [miLocalEnGoogle.nombre]: miLocalEnGoogle,
    // O · los objetivos y su semáforo (0047).
    [misObjetivos.nombre]: misObjetivos,
    // O · lo de hoy, la zona de atención del Panel ordenada por el servidor.
    [loDeHoyConsulta.nombre]: loDeHoyConsulta,
    // O · la carta de cada local, sin sesión: lo que enseña el QR de la mesa.
    [laCarta.nombre]: laCarta,
    // M12 · lo agotado de la carta online, al momento (0194).
    [losAgotadosDeLaCarta.nombre]: losAgotadosDeLaCarta,
    // Si el enlace que quiere el local está libre en todo Estook (0196).
    [elEnlaceEstaLibre.nombre]: elEnlaceEstaLibre,
    // El repaso del 25-sep · el Tablón del local (0049).
    [elTablon.nombre]: elTablon,
    // C1 · el chat del equipo (0073): sin permiso del catálogo, como el Tablón. Quién
    // ve cada canal lo deciden las políticas de la 0056.
    [misCanales.nombre]: misCanales,
    [misChats.nombre]: misChats,
    [unCanal.nombre]: unCanal,
    [genteDelChat.nombre]: genteDelChat,
    [buscarEnElChat.nombre]: buscarEnElChat,
    // ── R · la campana (0052): el número, la lista, lo que cada uno elige, y
    // a quién se le puede pedir que rellene un pedido.
    [cuantosAvisos.nombre]: cuantosAvisos,
    [misAvisos.nombre]: misAvisos,
    [misAvisosElegidos.nombre]: misAvisosElegidos,
    [ayudaConElPedido.nombre]: ayudaConElPedido,
    // ── R2 (0053): Tu día, Tu semana y Tu mes, y la nota en Google con su evolución.
    [miNotaEnGoogle.nombre]: miNotaEnGoogle,
    [miSuscripcion.nombre]: miSuscripcion,
    [cuantoSeCobra.nombre]: cuantoSeCobra,
    [quePasaAlCerrar.nombre]: quePasaAlCerrar,
    // A2 · los clientes, en el admin (migración 0049): la lista y la ficha de cada uno.
    [adminLosClientes.nombre]: adminLosClientes,
    [adminUnCliente.nombre]: adminUnCliente,
    // A3 · los vendedores (migración 0058): la lista con sus cifras y la ficha de cada uno.
    [adminLosVendedores.nombre]: adminLosVendedores,
    [adminUnVendedor.nombre]: adminUnVendedor,
    // Un mes de un vendedor (0248): lo que se comprueba antes de pagarle, y su resumen en PDF.
    [adminElPagoDeUnMes.nombre]: adminElPagoDeUnMes,
    [adminElResumenDeUnVendedor.nombre]: adminElResumenDeUnVendedor,
    [adminAbrirElContrato.nombre]: adminAbrirElContrato,
    // A4 · las ventas (migración 0059): el tablero, contado en el servidor.
    [adminLasVentas.nombre]: adminLasVentas,
    // Lo que nos queda (0251): la cuenta del mes, con lo que cuesta cada cliente y los gastos fijos.
    [adminLaRentabilidad.nombre]: adminLaRentabilidad,
    // ── H1 (0068): los PDF, el registro para la Inspección y el aparato para fichar.
    // `el_aparato_para_fichar` va **sin sesión**: la lee el aparato del local, que
    // no es nadie, con su llave.
    [registroDeJornada.nombre]: registroDeJornada,
    [lasHorasDelMes.nombre]: lasHorasDelMes,
    [misHorasDelMes.nombre]: misHorasDelMes,
    [resumenDeHoras.nombre]: resumenDeHoras,
    // La Ampliación 3 · La ficha del trabajador (0153): el contrato, con enlace que caduca.
    [abrirUnDocumentoDePersona.nombre]: abrirUnDocumentoDePersona,
    // La Ampliación 3 · 2 · Las nóminas (0153): mes a mes, quién la tiene y a quién le falta.
    [lasNominasDelEquipo.nombre]: lasNominasDelEquipo,
    // La Ampliación 4 · 2 · Las vacaciones (0153): las mías, y las de mi gente con sus coincidencias.
    [misVacaciones.nombre]: misVacaciones,
    [lasVacacionesDelEquipo.nombre]: lasVacacionesDelEquipo,
    // La Ampliación 4 · 3 · El calendario del equipo (0153): los recordatorios y mis notas.
    [elCalendarioDelEquipo.nombre]: elCalendarioDelEquipo,
    [misNotas.nombre]: misNotas,
    // La Ampliación 5 · 1 · Las reservas (0153): las de un día, las horas libres y los ajustes.
    [lasReservas.nombre]: lasReservas,
    [horasParaReservar.nombre]: horasParaReservar,
    [losAjustesDeReservasConsulta.nombre]: losAjustesDeReservasConsulta,
    // La Ampliación 5 · 3 (0153): los clientes de cada local, por su teléfono.
    [laFichaDelClienteConsulta.nombre]: laFichaDelClienteConsulta,
    [buscarAlCliente.nombre]: buscarAlCliente,
    [losClientesDelLocal.nombre]: losClientesDelLocal,
    // La Ampliación 5 · 2 (0153): la web de reservas de cada local, sin sesión.
    [laWebDeReservas.nombre]: laWebDeReservas,
    // Pedidos online (0265)
    [laTiendaOnline.nombre]: laTiendaOnline,
    [laTiendaOnlineAhora.nombre]: laTiendaOnlineAhora,
    [miTiendaOnline.nombre]: miTiendaOnline,
    [horasEnLaWeb.nombre]: horasEnLaWeb,
    [elAparatoParaFichar.nombre]: elAparatoParaFichar,

    // ── T1 · La puerta de Estook TPV (0107) ────────────────────────────────
    //
    // Dónde se puede vincular el primer aparato (con el correo), quién está en el
    // aparato con su PIN, y los aparatos del local (Ajustes del TPV).
    [dondePuedoVincular.nombre]: dondePuedoVincular,
    [yoEnElTpv.nombre]: yoEnElTpv,
    [losAparatos.nombre]: losAparatos,
    // ── H2 (0069): el horario publicado, el borrador de quien lo monta y en PDF.
    [elHorario.nombre]: elHorario,
    [elHorarioEnBorrador.nombre]: elHorarioEnBorrador,
    [elHorarioEnPdf.nombre]: elHorarioEnPdf,
    // I · La app instalable (0070): el móvil de cada uno y cuándo suena.
    [miMovil.nombre]: miMovil,
    // Fogón 1 · 1 (0097): si habla aquí y lo que le queda. No gasta nada.
    [fogonYYo.nombre]: fogonYYo,
    // Fogón 1 · 3 (0098): la última revisión y lo que sabe del cuadrante. No gastan.
    [laRevisionDeFogon.nombre]: laRevisionDeFogon,
    [loQueSabeFogonDelCuadrante.nombre]: loQueSabeFogonDelCuadrante,
    // T6 · 1 · El alta de facturación (0126): cómo va, y la declaración responsable de Estook,
    // en la app y en Estook TPV, también en PDF. Y en el admin, las once condiciones.
    [miFacturacion.nombre]: miFacturacion,
    // Estook Pay · 2 · 1 · El alta del cobro con tarjeta (0161): cómo va, en Ajustes.
    [miCobroConTarjeta.nombre]: miCobroConTarjeta,
    [laDeclaracionResponsable.nombre]: laDeclaracionResponsable,
    [laDeclaracionResponsableEnPdf.nombre]: laDeclaracionResponsableEnPdf,
    [laFacturacionEnElAdmin.nombre]: laFacturacionEnElAdmin,
    // T6 · 2 · 1 · El motor y el ticket (0136): lo emitido, con su estado ante Hacienda.
    [ticketsYFacturas.nombre]: ticketsYFacturas,
    [loQueSePuedeFacturar.nombre]: loQueSePuedeFacturar,
    [lasSenalesDelCliente.nombre]: lasSenalesDelCliente,
    [elDocumentoEnPdf.nombre]: elDocumentoEnPdf,
    [quienHaceQue.nombre]: quienHaceQue,
    [unDocumento.nombre]: unDocumento,
  } as Record<string, Consulta<never, unknown>>,

  comandos: {
    // P3 (0142): los objetivos de venta, general y por persona.
    [ponerElObjetivoDeTodos.nombre]: ponerElObjetivoDeTodos,
    [ponerLosGastosFijos.nombre]: ponerLosGastosFijos,
    [guardarMiGestoria.nombre]: guardarMiGestoria,
    [enviarAMiGestoria.nombre]: enviarAMiGestoria,
    [ponerElObjetivoDeAlguien.nombre]: ponerElObjetivoDeAlguien,
    [empezarAPagar.nombre]: empezarAPagar,
    [ponerMiCodigo.nombre]: ponerMiCodigo,
    [ajustarMiCuotaAMisLocales.nombre]: ajustarMiCuotaAMisLocales,
    [volverDelPago.nombre]: volverDelPago,
    [abrirElPortal.nombre]: abrirElPortal,
    [cambiarDePlan.nombre]: cambiarDePlan,
    [quitarElCambioPedido.nombre]: quitarElCambioPedido,
    [cambiarElPlanDeUnLocal.nombre]: cambiarElPlanDeUnLocal,
    [anadirUnLocal.nombre]: anadirUnLocal,
    [empezarPorEstePlan.nombre]: empezarPorEstePlan,
    // Cerrar un local, echarse atrás y volver a abrirlo (0234).
    [cerrarUnLocal.nombre]: cerrarUnLocal,
    [noCerrarUnLocal.nombre]: noCerrarUnLocal,
    [volverAAbrirUnLocal.nombre]: volverAAbrirUnLocal,
    [cancelarLaSuscripcion.nombre]: cancelarLaSuscripcion,
    [reanudarLaSuscripcion.nombre]: reanudarLaSuscripcion,
    [cambiarMiIdioma.nombre]: cambiarMiIdioma,
    // M6½ · como tiene cada uno montado su Panel, por aparato.
    [guardarMiPanel.nombre]: guardarMiPanel,
    // Lo que recuerda tu cuenta en todos tus aparatos (0084 · 0066).
    [ponerElPeriodoDelWidget.nombre]: ponerElPeriodoDelWidget,
    [yaHeVistoElRecorrido.nombre]: yaHeVistoElRecorrido,
    [yaLoHeMirado.nombre]: yaLoHeMirado,
    // Las condiciones al unirse y al cambiar, y el aviso del cartel de los envases (0278).
    [aceptarLasCondiciones.nombre]: aceptarLasCondiciones,
    [guardarElLogoDelTicket.nombre]: guardarElLogoDelTicket,
    [probarElLogoDelTicket.nombre]: probarElLogoDelTicket,
    [yaHeVistoElCartelDeEnvases.nombre]: yaHeVistoElCartelDeEnvases,
    // M7 · el local en Google (0040): buscarlo, elegirlo y traer su ficha otra vez.
    [buscarMiLocalEnGoogle.nombre]: buscarMiLocalEnGoogle,
    [elegirMiLocalDeGoogle.nombre]: elegirMiLocalDeGoogle,
    [soltarMiLocalDeGoogle.nombre]: soltarMiLocalDeGoogle,
    [actualizarMiFichaDeGoogle.nombre]: actualizarMiFichaDeGoogle,
    // R2 (0053): la nota, al abrir Reseñas, si lleva más de un día sin mirarse.
    [mirarMiNotaDeGoogle.nombre]: mirarMiNotaDeGoogle,
    // M4 · la sesion.
    [entrar.nombre]: entrar,
    [salir.nombre]: salir,
    [sigoAqui.nombre]: sigoAqui,
    [cambiarDeContexto.nombre]: cambiarDeContexto,
    [cerrarSesion.nombre]: cerrarSesion,
    // M4 · mi acceso.
    [cambiarMiClave.nombre]: cambiarMiClave,
    [regenerarPin.nombre]: regenerarPin,
    // 0109 · lo olvidado, con un enlace al correo.
    [pedirEnlaceDeContrasena.nombre]: pedirEnlaceDeContrasena,
    [ponerContrasenaConEnlace.nombre]: ponerContrasenaConEnlace,
    [pedirPinPorCorreo.nombre]: pedirPinPorCorreo,
    [pinConEnlace.nombre]: pinConEnlace,
    // 0200 · entrar en Estook con el PIN: el código la primera vez en un aparato, y el PIN.
    [pedirCodigoParaEntrar.nombre]: pedirCodigoParaEntrar,
    [confirmarCodigoParaEntrar.nombre]: confirmarCodigoParaEntrar,
    [entrarEnEstookConPin.nombre]: entrarEnEstookConPin,
    [pedirPinParaEntrar.nombre]: pedirPinParaEntrar,
    [activarDobleFactor.nombre]: activarDobleFactor,
    [confirmarDobleFactor.nombre]: confirmarDobleFactor,
    [superarDobleFactor.nombre]: superarDobleFactor,
    [quitarDobleFactor.nombre]: quitarDobleFactor,
    // M4 · quien entra y quien deja de entrar.
    [invitarPersona.nombre]: invitarPersona,
    [reactivarPersona.nombre]: reactivarPersona,
    [cerrarEnSusAparatos.nombre]: cerrarEnSusAparatos,
    [retirarAcceso.nombre]: retirarAcceso,
    [ponerClaveA.nombre]: ponerClaveA,
    // 0284 · invitar por correo a quien lleva la empresa.
    [invitarPorCorreo.nombre]: invitarPorCorreo,
    [reenviarInvitacion.nombre]: reenviarInvitacion,
    [anularInvitacion.nombre]: anularInvitacion,
    [mirarInvitacion.nombre]: mirarInvitacion,
    [aceptarInvitacion.nombre]: aceptarInvitacion,
    [crearMiPin.nombre]: crearMiPin,
    [dejarMiPinParaLuego.nombre]: dejarMiPinParaLuego,
    [cambiarLosLocalesDeUnManager.nombre]: cambiarLosLocalesDeUnManager,
    [quitarDeLaEmpresa.nombre]: quitarDeLaEmpresa,
    // M4 · lo que decide la organizacion.
    [exigirDobleFactor.nombre]: exigirDobleFactor,
    [ponerCorreoDeRecuperacion.nombre]: ponerCorreoDeRecuperacion,
    // La pausa del 8-nov (0142): el nombre del negocio, por fin editable.
    [cambiarNombreDelNegocio.nombre]: cambiarNombreDelNegocio,

    // ── M5 · el alta de un local ───────────────────────────────────────────
    //
    // Los ocho pasos no son ocho comandos: son los comandos que ya existirian de
    // todas formas en Ajustes, llamados en orden. Cambiar la direccion del local
    // es lo mismo el primer dia que el ano que viene, y tener dos formas de
    // hacerlo seria tener dos duenos del mismo dato.
    [guardarTipoDeLocal.nombre]: guardarTipoDeLocal,
    [responderCuantosLocales.nombre]: responderCuantosLocales,
    [guardarDondeEsta.nombre]: guardarDondeEsta,
    [guardarColorDeMarca.nombre]: guardarColorDeMarca,
    [ponerLogo.nombre]: ponerLogo,
    [quitarLogo.nombre]: quitarLogo,
    // Entrega V · la foto de cada producto, por el mismo camino que el logo.
    [ponerFotoDeProducto.nombre]: ponerFotoDeProducto,
    [quitarFotoDeProducto.nombre]: quitarFotoDeProducto,
    // La experiencia (0083): la foto de cada persona.
    [ponerFotoDePersona.nombre]: ponerFotoDePersona,
    [quitarFotoDePersona.nombre]: quitarFotoDePersona,
    [guardarRegimenFiscal.nombre]: guardarRegimenFiscal,
    [ponerObjetivos.nombre]: ponerObjetivos,
    [crearLocal.nombre]: crearLocal,
    // Moverse por el alta: saltar, terminar y volver a abrirla desde el Panel.
    [saltarPaso.nombre]: saltarPaso,
    [terminarElAlta.nombre]: terminarElAlta,
    [retomarElAlta.nombre]: retomarElAlta,
    [dejarUnAjusteParaOtroDia.nombre]: dejarUnAjusteParaOtroDia,
    [ocultarElRecordatorio.nombre]: ocultarElRecordatorio,
    // M5 · importar el equipo desde un fichero.
    [proponerImportacion.nombre]: proponerImportacion,
    [confirmarImportacion.nombre]: confirmarImportacion,
    [descartarImportacion.nombre]: descartarImportacion,
    // M5 · los datos de ejemplo y la demostracion.
    [quitarLosEjemplos.nombre]: quitarLosEjemplos,
    [entrarEnDemostracion.nombre]: entrarEnDemostracion,
    [salirDeLaDemostracion.nombre]: salirDeLaDemostracion,

    // ── M6 · el almacén ────────────────────────────────────────────────────
    //
    // Ninguno se llama «crear movimiento» ni «editar existencias»: «la
    // aplicacion no pregunta *que tabla quieres modificar*, pregunta *que
    // quieres hacer*» (Evolucion 1.0, capitulo 14). Y ninguno escribe stock
    // directo: los tres de abajo apuntan en el libro (regla 8).
    [crearProducto.nombre]: crearProducto,
    [cambiarProducto.nombre]: cambiarProducto,
    [desactivarProducto.nombre]: desactivarProducto,
    [reactivarProducto.nombre]: reactivarProducto,
    // El precio exige `dato.precio_de_compra`, no `app.almacen`: un cocinero
    // lleva Almacén entera y no ve lo que cuesta el genero.
    [ponerPrecio.nombre]: ponerPrecio,
    [apuntarEntrada.nombre]: apuntarEntrada,
    [apuntarSalida.nombre]: apuntarSalida,
    // Anular lo mal tecleado (3-oct, 0055): una línea más, nunca un borrado.
    [anularMovimiento.nombre]: anularMovimiento,
    [ajustarStock.nombre]: ajustarStock,
    // `accion.cerrar_recuento` estaba en la matriz desde M1 y no tenia donde
    // usarse: siete modulos con la promesa rota (M7, las apps conectadas).
    [cerrarRecuento.nombre]: cerrarRecuento,
    // M8 · contar y cerrar, dos pasos (0078, 2A); y el mínimo que propone Estook (3A).
    [enviarLoContado.nombre]: enviarLoContado,
    [cerrarInventario.nombre]: cerrarInventario,
    [pedirQueLoRecuenten.nombre]: pedirQueLoRecuenten,
    [recontar.nombre]: recontar,
    [descartarInventario.nombre]: descartarInventario,
    [usarElMinimoCalculado.nombre]: usarElMinimoCalculado,
    // M8, la segunda entrega (0079): qué producto es cada línea de la caja, y la foto
    // de la merma (4A).
    [emparejarConcepto.nombre]: emparejarConcepto,
    [ponerFotoDeMerma.nombre]: ponerFotoDeMerma,
    [crearProveedor.nombre]: crearProveedor,
    [cambiarProveedor.nombre]: cambiarProveedor,
    [crearCategoria.nombre]: crearCategoria,
    [ponerLosEjemplos.nombre]: ponerLosEjemplos,

    // ── M6½ · la merma, los fichajes y el cierre de caja ─────────────────
    //
    // Los tres tapan el mismo tipo de agujero: un permiso que existia desde M1
    // —`accion.registrar_merma`, `accion.fichar`, `accion.conectar_tpv`— sin
    // ninguna pantalla ni ningun comando detras.
    // El APPCC, entrega 1 (0236).
    [aprobarElAppcc.nombre]: aprobarElAppcc,
    [apuntarEnElAppcc.nombre]: apuntarEnElAppcc,
    [corregirEnElAppcc.nombre]: corregirEnElAppcc,
    [loQueSeHizoEnElAppcc.nombre]: loQueSeHizoEnElAppcc,
    [medirDeNuevo.nombre]: medirDeNuevo,
    [resolverElProblema.nombre]: resolverElProblema,
    [revisarElGenero.nombre]: revisarElGenero,
    [cerrarElAppcc.nombre]: cerrarElAppcc,
    [ponerFotoDelAppcc.nombre]: ponerFotoDelAppcc,
    [empezarUnProceso.nombre]: empezarUnProceso,
    [acabarElProceso.nombre]: acabarElProceso,
    [etiquetar.nombre]: etiquetar,
    [volverAImprimirLaEtiqueta.nombre]: volverAImprimirLaEtiqueta,
    [revisarLosAlergenos.nombre]: revisarLosAlergenos,
    [ponerElAppccEnEstaTablet.nombre]: ponerElAppccEnEstaTablet,
    [quitarLaTabletDelAppcc.nombre]: quitarLaTabletDelAppcc,
    [laTabletDelAppcc.nombre]: laTabletDelAppcc,
    [hacerEnLaTabletDelAppcc.nombre]: hacerEnLaTabletDelAppcc,
    [verEnLaTabletDelAppcc.nombre]: verEnLaTabletDelAppcc,
    [guardarPapelDelAppcc.nombre]: guardarPapelDelAppcc,
    [quitarPapelDelAppcc.nombre]: quitarPapelDelAppcc,
    [leerPapelDelAppccConFogon.nombre]: leerPapelDelAppccConFogon,
    [heLeidoLaInstruccion.nombre]: heLeidoLaInstruccion,
    [aprobarLosCambiosDelAppcc.nombre]: aprobarLosCambiosDelAppcc,
    [repasarElMesDelAppcc.nombre]: repasarElMesDelAppcc,
    [retirarUnProducto.nombre]: retirarUnProducto,
    [pasoDeLaRetirada.nombre]: pasoDeLaRetirada,
    [apuntarMerma.nombre]: apuntarMerma,
    [ficharEntrada.nombre]: ficharEntrada,
    [ficharSalida.nombre]: ficharSalida,
    [corregirFichaje.nombre]: corregirFichaje,
    // La retribucion exige `dato.coste_de_personal`, no `app.equipo`: un jefe de
    // cocina lleva a su equipo y no ve lo que cobra.
    [ponerRetribucion.nombre]: ponerRetribucion,
    // La Ampliación 3 · La ficha del trabajador (0153): Fogón lee el contrato y propone;
    // se guarda solo lo que confirma quien lleva el equipo.
    [leerElContratoConFogon.nombre]: leerElContratoConFogon,
    [guardarLaFichaDelTrabajador.nombre]: guardarLaFichaDelTrabajador,
    // La Ampliación 3 · 2 (0153): Fogón lee las nóminas del mes y Estook las casa por el DNI;
    // cada una se guarda sola en la ficha de su persona, con su aviso.
    [leerLasNominasConFogon.nombre]: leerLasNominasConFogon,
    [guardarUnaNomina.nombre]: guardarUnaNomina,
    [recolocarUnaNomina.nombre]: recolocarUnaNomina,
    [ponerQuienLlevaNomina.nombre]: ponerQuienLlevaNomina,
    // La Ampliación 4 · 2 (0153): pedir, contestar, aceptar otras fechas y retirar.
    [pedirVacaciones.nombre]: pedirVacaciones,
    [responderVacaciones.nombre]: responderVacaciones,
    [contestarLaPropuesta.nombre]: contestarLaPropuesta,
    [cambiarVacaciones.nombre]: cambiarVacaciones,
    [retirarVacaciones.nombre]: retirarVacaciones,
    // La Ampliación 4 · 3 (0153): los recordatorios del equipo y las notas de cada uno.
    [ponerRecordatorio.nombre]: ponerRecordatorio,
    [moverRecordatorio.nombre]: moverRecordatorio,
    [quitarRecordatorio.nombre]: quitarRecordatorio,
    [ponerMiNota.nombre]: ponerMiNota,
    [quitarMiNota.nombre]: quitarMiNota,
    // La Ampliación 5 · 1 (0153): reservar, cancelar, los ajustes y las mesas que se juntan.
    [ponerReserva.nombre]: ponerReserva,
    [cancelarReserva.nombre]: cancelarReserva,
    [guardarAjustesDeReservas.nombre]: guardarAjustesDeReservas,
    [juntarMesasParaReservas.nombre]: juntarMesasParaReservas,
    // La Ampliación 5 · 3 (0153): los clientes y la lista de espera.
    [guardarAlCliente.nombre]: guardarAlCliente,
    // La Auditoría 3 (6.3): buscar por el teléfono, en el cuerpo y no en la dirección.
    [encontrarAlCliente.nombre]: encontrarAlCliente,
    [borrarAlCliente.nombre]: borrarAlCliente,
    [ponerEnEspera.nombre]: ponerEnEspera,
    [quitarDeEspera.nombre]: quitarDeEspera,
    // La Ampliación 5 · 2 (0153): reservar, buscar, confirmar y cancelar en la web, y «Avísame».
    [reservarEnLaWeb.nombre]: reservarEnLaWeb,
    // Pedidos online (0265)
    [pedirEnLaTienda.nombre]: pedirEnLaTienda,
    [miPedidoOnline.nombre]: miPedidoOnline,
    [cancelarMiPedidoOnline.nombre]: cancelarMiPedidoOnline,
    [aceptarPedidoOnline.nombre]: aceptarPedidoOnline,
    [rechazarPedidoOnline.nombre]: rechazarPedidoOnline,
    [pausarLaTiendaOnline.nombre]: pausarLaTiendaOnline,
    [abrirLaTiendaOnline.nombre]: abrirLaTiendaOnline,
    [empezarLaTiendaOnline.nombre]: empezarLaTiendaOnline,
    [ponerPlatosOnline.nombre]: ponerPlatosOnline,
    [ponerPrecioOnline.nombre]: ponerPrecioOnline,
    [guardarLaTiendaOnline.nombre]: guardarLaTiendaOnline,
    [ponerLaPortadaDeLaTienda.nombre]: ponerLaPortadaDeLaTienda,
    [miReservaEnLaWeb.nombre]: miReservaEnLaWeb,
    [misReservasEnLaWeb.nombre]: misReservasEnLaWeb,
    [confirmarMiReserva.nombre]: confirmarMiReserva,
    [cancelarMiReserva.nombre]: cancelarMiReserva,
    [avisameSiSeLibera.nombre]: avisameSiSeLibera,
    // El repaso del 9-oct (0081): el horario de siempre se fue; se justifica la falta.
    [justificarIncidencia.nombre]: justificarIncidencia,
    [quitarJustificacion.nombre]: quitarJustificacion,
    [ponerDondeEstaElLocal.nombre]: ponerDondeEstaElLocal,
    [guardarMargenDeRetraso.nombre]: guardarMargenDeRetraso,
    [elegirComoSeCierra.nombre]: elegirComoSeCierra,
    [cerrarLaCaja.nombre]: cerrarLaCaja,
    [ponerLosTotales.nombre]: ponerLosTotales,
    [reabrirLaJornada.nombre]: reabrirLaJornada,

    // ── M20A · 1 · la sala y la cocina (0106) ─────────────────────────────
    //
    // El plano se dibuja en Estook TPV, a ojo, con los Ajustes del TPV (T2, 0110).
    [crearZonaDeSala.nombre]: crearZonaDeSala,
    [cambiarZonaDeSala.nombre]: cambiarZonaDeSala,
    [ordenarLasSalas.nombre]: ordenarLasSalas,
    [archivarZonaDeSala.nombre]: archivarZonaDeSala,
    [crearMesa.nombre]: crearMesa,
    [cambiarMesa.nombre]: cambiarMesa,
    [archivarMesa.nombre]: archivarMesa,
    [crearCosaDeLaSala.nombre]: crearCosaDeLaSala,
    [cambiarCosaDeLaSala.nombre]: cambiarCosaDeLaSala,
    [quitarCosaDeLaSala.nombre]: quitarCosaDeLaSala,
    [colocarEnElPlano.nombre]: colocarEnElPlano,
    [empezarConUnaPlantilla.nombre]: empezarConUnaPlantilla,
    //
    // La botonera se monta en Estook TPV: qué se vende, en qué página, quién lo prepara y
    // en qué pase sale (T3, 0111).
    [montarLaBotonera.nombre]: montarLaBotonera,
    [traerDeLaCartaAlTpv.nombre]: traerDeLaCartaAlTpv,
    [loNuevoEntraSolo.nombre]: loNuevoEntraSolo,
    [crearPaginaDelTpv.nombre]: crearPaginaDelTpv,
    [cambiarPaginaDelTpv.nombre]: cambiarPaginaDelTpv,
    [ordenarLasPaginasDelTpv.nombre]: ordenarLasPaginasDelTpv,
    [quitarPaginaDelTpv.nombre]: quitarPaginaDelTpv,
    [ponerBotones.nombre]: ponerBotones,
    [cambiarBotonDelTpv.nombre]: cambiarBotonDelTpv,
    [ordenarLosBotones.nombre]: ordenarLosBotones,
    [quitarBotonDelTpv.nombre]: quitarBotonDelTpv,
    [nuevoProductoDelTpv.nombre]: nuevoProductoDelTpv,
    // Las opciones y los extras de cada plato, el precio y lo que se vende a peso (T3 · 2, 0113).
    [guardarGrupoDeOpciones.nombre]: guardarGrupoDeOpciones,
    [copiarGrupoDeOpciones.nombre]: copiarGrupoDeOpciones,
    [quitarGrupoDeOpciones.nombre]: quitarGrupoDeOpciones,
    [ponerGruposAlPlato.nombre]: ponerGruposAlPlato,
    [cambiarLaCopa.nombre]: cambiarLaCopa,
    [cambiarPrecioDesdeElTpv.nombre]: cambiarPrecioDesdeElTpv,
    [venderAPeso.nombre]: venderAPeso,
    // «Añadir bebida», por tres caminos, y las dosis de la casa (0190, la parte 3; antes «Monta tus
    // bebidas», 0114): en Estook y en la caja, la misma pantalla.
    [anadirDelAlmacen.nombre]: anadirDelAlmacen,
    [anadirCombinado.nombre]: anadirCombinado,
    [anadirCafes.nombre]: anadirCafes,
    [crearTuBebida.nombre]: crearTuBebida,
    [cambiarLasDosis.nombre]: cambiarLasDosis,
    //
    // La sala abre, pide, manda y **marcha**; la cocina tacha lo que sale y nunca marcha.
    [abrirMesa.nombre]: abrirMesa,
    // Para llevar (0181): «Listo» en el tablero, y el tiempo y el ámbar en Ajustes › Integraciones.
    [listoParaLlevar.nombre]: listoParaLlevar,
    // «Cambiar los datos» de un pedido y Ajustes › Reparto (0253).
    [buscarLaCalle.nombre]: buscarLaCalle,
    [cambiarLaEntrega.nombre]: cambiarLaEntrega,
    [guardarElReparto.nombre]: guardarElReparto,
    [empezarElReparto.nombre]: empezarElReparto,
    [salirARepartir.nombre]: salirARepartir,
    [apuntarElCambio.nombre]: apuntarElCambio,
    [darElCambio.nombre]: darElCambio,
    [entregarEnLaPuerta.nombre]: entregarEnLaPuerta,
    [deshacerLaEntrega.nombre]: deshacerLaEntrega,
    [noSeEntrego.nombre]: noSeEntrego,
    [volverAEnviarlo.nombre]: volverAEnviarlo,
    [anularLoNoEntregado.nombre]: anularLoNoEntregado,
    [recibirElReparto.nombre]: recibirElReparto,
    [acabarElReparto.nombre]: acabarElReparto,
    [reimprimirElPedido.nombre]: reimprimirElPedido,
    [imprimirElTicketDeLaMesa.nombre]: imprimirElTicketDeLaMesa,
    // La venta rápida (0187): entregarla sin marcar nada, y volver al ticket sin cobrar.
    [entregarElPedido.nombre]: entregarElPedido,
    [volverSinCobrar.nombre]: volverSinCobrar,
    [guardarLasIntegraciones.nombre]: guardarLasIntegraciones,
    // M29 · 1 · 2 · Uber Eats (0183).
    [empezarAConectarUber.nombre]: empezarAConectarUber,
    [conectarLaTiendaDeUber.nombre]: conectarLaTiendaDeUber,
    [desconectarUber.nombre]: desconectarUber,
    [guardarLoDeUber.nombre]: guardarLoDeUber,
    [aceptarPedidoDeUber.nombre]: aceptarPedidoDeUber,
    [rechazarPedidoDeUber.nombre]: rechazarPedidoDeUber,
    [recogidoPorUber.nombre]: recogidoPorUber,
    [pausarLaTiendaDeUber.nombre]: pausarLaTiendaDeUber,
    [abrirLaTiendaDeUber.nombre]: abrirLaTiendaDeUber,
    [retrasarLaTiendaDeUber.nombre]: retrasarLaTiendaDeUber,
    [guardarElAvisoDeLlevar.nombre]: guardarElAvisoDeLlevar,
    // M29 · 2 · Carta online › Uber Eats (0190, 0192).
    [empezarLaCartaEnUber.nombre]: empezarLaCartaEnUber,
    [ponerPlatosEnUber.nombre]: ponerPlatosEnUber,
    [guardarLaReglaDeUber.nombre]: guardarLaReglaDeUber,
    [subirLaCartaAUberComando.nombre]: subirLaCartaAUberComando,
    [guardarElHorarioDeUber.nombre]: guardarElHorarioDeUber,
    // M12 · Carta online › Tu QR y tu web (0185 apartado 6, 0194).
    [guardarLaCartaOnline.nombre]: guardarLaCartaOnline,
    [corregirElIngles.nombre]: corregirElIngles,
    [traducirLaCarta.nombre]: traducirLaCarta,
    // Tu enlace de la carta, el que elige el local (0196).
    [cambiarElEnlaceDeLaCarta.nombre]: cambiarElEnlaceDeLaCarta,
    // M29 · Glovo · 1 (0184).
    [conectarGlovo.nombre]: conectarGlovo,
    [desconectarGlovo.nombre]: desconectarGlovo,
    [guardarLoDeGlovo.nombre]: guardarLoDeGlovo,
    [aceptarPedidoDeGlovo.nombre]: aceptarPedidoDeGlovo,
    [cancelarPedidoDeGlovo.nombre]: cancelarPedidoDeGlovo,
    [masTiempoParaGlovo.nombre]: masTiempoParaGlovo,
    [salioElPedidoDeGlovo.nombre]: salioElPedidoDeGlovo,
    [cerrarLaTiendaDeGlovo.nombre]: cerrarLaTiendaDeGlovo,
    [abrirLaTiendaDeGlovo.nombre]: abrirLaTiendaDeGlovo,
    [pedir.nombre]: pedir,
    [cambiarPlatoDeLaMesa.nombre]: cambiarPlatoDeLaMesa,
    [quitarPlato.nombre]: quitarPlato,
    [devolverACocina.nombre]: devolverACocina,
    [marcarServido.nombre]: marcarServido,
    [cambiarUnPlato.nombre]: cambiarUnPlato,
    [mandarACocina.nombre]: mandarACocina,
    [marchar.nombre]: marchar,
    [cambiarLaMesa.nombre]: cambiarLaMesa,
    [cambiarDeMesa.nombre]: cambiarDeMesa,
    [juntarMesas.nombre]: juntarMesas,
    [pasarAOtroCamarero.nombre]: pasarAOtroCamarero,
    [liberarMesa.nombre]: liberarMesa,
    [anularMesa.nombre]: anularMesa,
    [tachar.nombre]: tachar,
    [destachar.nombre]: destachar,
    [todoFuera.nombre]: todoFuera,
    // 0193: el pedido cancelado se queda en rojo en la cocina hasta su «OK, visto».
    [vistoElCancelado.nombre]: vistoElCancelado,
    [recuperar.nombre]: recuperar,

    // ── M7 · proveedores y compras ────────────────────────────────────────
    //
    // Pedir no mueve nada; **recibir es lo único que mueve género**, y lo mueve
    // por `apuntar`, como todo lo demás. La factura no mueve género: confirma el
    // precio y se concilia. Mandar un pedido pide su propio permiso,
    // `accion.enviar_pedidos`, porque compromete dinero del local.
    [crearPedido.nombre]: crearPedido,
    [cambiarPedido.nombre]: cambiarPedido,
    [enviarPedido.nombre]: enviarPedido,
    [cancelarPedido.nombre]: cancelarPedido,
    [recibirAlbaran.nombre]: recibirAlbaran,
    [devolverAlProveedor.nombre]: devolverAlProveedor,
    [registrarFactura.nombre]: registrarFactura,
    [conciliarFactura.nombre]: conciliarFactura,
    [guardarPapelDeFactura.nombre]: guardarPapelDeFactura,
    [reclamarFactura.nombre]: reclamarFactura,
    [resolverFactura.nombre]: resolverFactura,
    [quitarFactura.nombre]: quitarFactura,
    [pactarPrecio.nombre]: pactarPrecio,
    [dejarDePactar.nombre]: dejarDePactar,

    // ── M7 · lo que vio Richi ──────────────────────────────────────────────
    //
    // Quitar un lote que se gastó o se tiró —el segundo, una merma por
    // `apuntar`—, congelar, y cómo escribe cada local sus precios de compra.
    [quitarLote.nombre]: quitarLote,
    [congelar.nombre]: congelar,
    // El repaso del 10-oct: lo congelado se saca descongelándolo o tirándolo.
    [descongelar.nombre]: descongelar,
    [guardarPreciosConIva.nombre]: guardarPreciosConIva,
    [quitarIvaALosPrecios.nombre]: quitarIvaALosPrecios,

    // ── La puerta del admin (0041) ─────────────────────────────────────────
    //
    // Entrar con otra clase de sesión, y dar y quitar el acceso con el código
    // otra vez. Ninguno toca un dato de un restaurante.
    [entrarEnAdmin.nombre]: entrarEnAdmin,
    [darAccesoAlAdmin.nombre]: darAccesoAlAdmin,
    [quitarAccesoAlAdmin.nombre]: quitarAccesoAlAdmin,
    [cambiarLaOferta.nombre]: cambiarLaOferta,
    [cambiarElDescuentoGeneral.nombre]: cambiarElDescuentoGeneral,
    // Los dos interruptores de Fogón (0097): el general y el de cada cliente.
    [encenderFogon.nombre]: encenderFogon,
    [encenderFogonDelCliente.nombre]: encenderFogonDelCliente,
    [probarFogon.nombre]: probarFogon,

    // ── Crear cuenta y entrar con Google (0042) ────────────────────────────
    [pedirCodigoDeRegistro.nombre]: pedirCodigoDeRegistro,
    [confirmarRegistro.nombre]: confirmarRegistro,
    [entrarConGoogle.nombre]: entrarConGoogle,

    // ── El repaso del 25-sep · el Tablón (0049) ────────────────────────────
    //
    // El corcho de la cocina: escribe cualquiera del local, cada uno marca lo que
    // ha leído, y quita la nota su autor o quien lleva al equipo.
    [escribirEnElTablon.nombre]: escribirEnElTablon,
    // C1 · el chat del equipo (0073).
    [abrirElChat.nombre]: abrirElChat,
    [escribirEnElChat.nombre]: escribirEnElChat,
    [encontrarEnElChat.nombre]: encontrarEnElChat,
    [corregirMensaje.nombre]: corregirMensaje,
    [borrarMensaje.nombre]: borrarMensaje,
    [retirarMensaje.nombre]: retirarMensaje,
    [reaccionar.nombre]: reaccionar,
    [leerElCanal.nombre]: leerElCanal,
    [yaMeHaLlegado.nombre]: yaMeHaLlegado,
    [silenciarCanal.nombre]: silenciarCanal,
    [crearCanal.nombre]: crearCanal,
    [abrirPrivado.nombre]: abrirPrivado,
    [anadirAlCanal.nombre]: anadirAlCanal,
    [salirDelCanal.nombre]: salirDelCanal,
    // C2 · lo oficial (0075): canales que se renombran y se borran, fijados, confirmar
    // y el aviso del horario en «Todo el equipo».
    [renombrarCanal.nombre]: renombrarCanal,
    [borrarCanal.nombre]: borrarCanal,
    [fijarMensaje.nombre]: fijarMensaje,
    [confirmarMensaje.nombre]: confirmarMensaje,
    [avisarDelHorario.nombre]: avisarDelHorario,
    [marcarNotaLeida.nombre]: marcarNotaLeida,
    [quitarNota.nombre]: quitarNota,
    // Y la carta que el local ya tiene, subida: la enseña su QR hasta M10.
    [subirPaginaDeLaCarta.nombre]: subirPaginaDeLaCarta,
    [publicarLaCarta.nombre]: publicarLaCarta,
    [quitarLaCarta.nombre]: quitarLaCarta,

    // ── R · la campana (0052) ──────────────────────────────────────────────
    //
    // Los avisos los escribe el sistema; de ellos, cada uno solo marca lo leído y
    // elige qué le llega. Y pedir ayuda con un pedido, que es la entrega 2 de M7.
    [leerAvisos.nombre]: leerAvisos,
    [guardarMisAvisos.nombre]: guardarMisAvisos,
    [guardarLaSubidaQueAvisa.nombre]: guardarLaSubidaQueAvisa,
    [pedirAyudaConElPedido.nombre]: pedirAyudaConElPedido,
    [heTerminadoElPedido.nombre]: heTerminadoElPedido,

    // ── A2 · Los clientes, en el admin (migración 0049) ────────────────────
    //
    // Lo delicado pide motivo, y lo más delicado —el correo de acceso, exportar— el
    // código otra vez. De la suscripción, tres gestos: el resto se hace en Stripe.
    [adminGuardarLaFichaComercial.nombre]: adminGuardarLaFichaComercial,
    [adminCambiarElNombre.nombre]: adminCambiarElNombre,
    [adminEscribirUnaNota.nombre]: adminEscribirUnaNota,
    [adminFijarUnaNota.nombre]: adminFijarUnaNota,
    [adminAlargarLaPrueba.nombre]: adminAlargarLaPrueba,
    [adminDeLaCasa.nombre]: adminDeLaCasa,
    [adminCancelarAlAcabar.nombre]: adminCancelarAlAcabar,
    [adminCambiarElCorreo.nombre]: adminCambiarElCorreo,
    [adminExportarLosClientes.nombre]: adminExportarLosClientes,
    [adminCalcularElUso.nombre]: adminCalcularElUso,
    // Y los dos enlaces del correo, sin sesión: confirmar el nuevo o pararlo.
    [confirmarElCorreoNuevo.nombre]: confirmarElCorreoNuevo,
    [pararElCambioDeCorreo.nombre]: pararElCambioDeCorreo,

    // ── A3 · Los vendedores (migración 0058) ──────────────────────────────
    //
    // Una ficha nuestra, sus códigos y con quién vino cada cliente. Lo que cierra
    // algo pide motivo. Nada va a la auditoría del cliente: lo comercial es nuestro.
    [adminCrearVendedor.nombre]: adminCrearVendedor,
    [adminCambiarElVendedor.nombre]: adminCambiarElVendedor,
    [adminDarDeBajaAlVendedor.nombre]: adminDarDeBajaAlVendedor,
    // Su comisión y sus pagos (0248).
    [adminCambiarLaComision.nombre]: adminCambiarLaComision,
    [adminApuntarElPagoAlVendedor.nombre]: adminApuntarElPagoAlVendedor,
    [adminSubirElContrato.nombre]: adminSubirElContrato,
    // Los gastos fijos de cada mes, que confirma un administrador (0251).
    [adminGuardarLosGastos.nombre]: adminGuardarLosGastos,
    [adminCrearUnCodigo.nombre]: adminCrearUnCodigo,
    [adminCerrarUnCodigo.nombre]: adminCerrarUnCodigo,
    [adminPonerElVendedor.nombre]: adminPonerElVendedor,

    // ── A4 · Las ventas (migración 0059) ───────────────────────────────────
    //
    // La portada cuenta cada vez que se abre el enlace de un vendedor, **sin sesión**:
    // quien llega no es nadie. Solo suma uno a ese código ese día (3B).
    [contarLaVisita.nombre]: contarLaVisita,

    // ── H1 · Personas y fichajes (0068) ────────────────────────────────────
    //
    // La pausa de descanso, el correo de quien no lo tenía, y el aparato del local:
    // **usarlo sin sesión de nadie**, con su llave y el PIN de quien teclea. Solo
    // ficha. Desde T1 (0107) se vincula y se desvincula en Estook TPV, no en Ajustes.
    [empezarPausa.nombre]: empezarPausa,
    [acabarPausa.nombre]: acabarPausa,
    [guardarLasPausas.nombre]: guardarLasPausas,
    [ponerCorreo.nombre]: ponerCorreo,
    [quienFichaAqui.nombre]: quienFichaAqui,
    [ficharAqui.nombre]: ficharAqui,

    // ── T1 · La puerta de Estook TPV (0107) ────────────────────────────────
    //
    // Vincular (el primero con el correo, los demás con el código de 6 cifras), el
    // latido, entrar con el PIN, fichar y bloquear; y Ajustes del TPV › Aparatos y
    // PIN y bloqueo.
    [vincularElPrimerAparato.nombre]: vincularElPrimerAparato,
    [sacarCodigoParaVincular.nombre]: sacarCodigoParaVincular,
    // La pausa del 8-nov (0142): el código desde Estook, para quien entra con Google.
    [sacarCodigoDesdeEstook.nombre]: sacarCodigoDesdeEstook,
    [vincularConCodigo.nombre]: vincularConCodigo,
    // T5 · 1 (0119): «Pasar a la app», imprimir, el cajón, y la cola de la caja con su llave.
    [sacarCodigoParaPasarALaApp.nombre]: sacarCodigoParaPasarALaApp,
    [sacarCodigoParaVolverAVincular.nombre]: sacarCodigoParaVolverAVincular,
    [guardarImpresora.nombre]: guardarImpresora,
    [quitarImpresora.nombre]: quitarImpresora,
    [imprimirPrueba.nombre]: imprimirPrueba,
    [abrirElCajon.nombre]: abrirElCajon,
    // R3 · 1 · La caja (0144): abrir, cobrar, el cajón, cerrar y sus ajustes.
    [abrirCaja.nombre]: abrirCaja,
    [cobrar.nombre]: cobrar,
    [moverDinero.nombre]: moverDinero,
    [cambiarLaFormaDePago.nombre]: cambiarLaFormaDePago,
    [cerrarCaja.nombre]: cerrarCaja,
    // 0193: la caja dice qué se llegó a hacer de un pedido cancelado.
    [guardarElCancelado.nombre]: guardarElCancelado,
    [explicarLaDiferencia.nombre]: explicarLaDiferencia,
    [imprimirComoVa.nombre]: imprimirComoVa,
    [imprimirElZ.nombre]: imprimirElZ,
    [guardarAjustesDeLaCaja.nombre]: guardarAjustesDeLaCaja,
    // 0145: cobrar en la mesa, y el efectivo pendiente en la caja.
    [dejarElCobroEnLaCaja.nombre]: dejarElCobroEnLaCaja,
    [quitarElCobroPendiente.nombre]: quitarElCobroPendiente,
    [quienCobraConEstePin.nombre]: quienCobraConEstePin,
    // R3 · 2 · 1 (0152): entregar la caja sin cerrarla. El reparto de las propinas se fue en la 0140.
    [entregarLaCaja.nombre]: entregarLaCaja,
    [imprimirLaCuenta.nombre]: imprimirLaCuenta,
    [reimprimirLaComanda.nombre]: reimprimirLaComanda,
    [laColaDeLaCaja.nombre]: laColaDeLaCaja,
    [apuntarLoImpreso.nombre]: apuntarLoImpreso,
    [apuntarLaDireccionNueva.nombre]: apuntarLaDireccionNueva,
    [latirElAparato.nombre]: latirElAparato,
    [losPinDelCentro.nombre]: losPinDelCentro,
    [entrarConPin.nombre]: entrarConPin,
    [bloquear.nombre]: bloquear,
    [ficharEnElTpv.nombre]: ficharEnElTpv,
    // 0115: fichar en la caja, con el botón naranja, sin entrar.
    [quienFichaEnLaCaja.nombre]: quienFichaEnLaCaja,
    [ficharEnLaCaja.nombre]: ficharEnLaCaja,
    // T4 · 1 (0116): la pantalla de cocina, sin sesión, con su llave; y lo que la sala le dice.
    [laPantallaDeCocina.nombre]: laPantallaDeCocina,
    [tacharEnLaPantalla.nombre]: tacharEnLaPantalla,
    [destacharEnLaPantalla.nombre]: destacharEnLaPantalla,
    [llamarAlCamarero.nombre]: llamarAlCamarero,
    [vistoElCanceladoEnLaPantalla.nombre]: vistoElCanceladoEnLaPantalla,
    [cambiarLaPrisa.nombre]: cambiarLaPrisa,
    [yaVoy.nombre]: yaVoy,
    [cambiarLasAlergias.nombre]: cambiarLasAlergias,
    [guardarLaCocinaYLaBarra.nombre]: guardarLaCocinaYLaBarra,
    [cambiarAparato.nombre]: cambiarAparato,
    [elegirDondeImprime.nombre]: elegirDondeImprime,
    [desvincularAparato.nombre]: desvincularAparato,
    [permitirLaCajaDeCentro.nombre]: permitirLaCajaDeCentro,
    [quitarLaCajaDeCentro.nombre]: quitarLaCajaDeCentro,
    [guardarPinYBloqueo.nombre]: guardarPinYBloqueo,

    // ── H2 · El horario (0069) ─────────────────────────────────────────────
    //
    // Montarlo en borrador, para no empezar de cero, y publicarlo: a cada uno lo
    // suyo la primera vez, y después solo a quien le cambia algo.
    [ponerTramo.nombre]: ponerTramo,
    [quitarTramo.nombre]: quitarTramo,
    [copiarLaSemanaAnterior.nombre]: copiarLaSemanaAnterior,
    [publicarElHorario.nombre]: publicarElHorario,

    // ── I · La app instalable (0070) ───────────────────────────────────────
    //
    // El móvil de cada uno: ponerlo, quitarlo, probarlo y cuándo suena. Lo fichado
    // sin conexión que hay que revisar, el fichaje que falta y el aparato del local
    // preparado para cuando se caiga el wifi.
    [ponerEsteMovil.nombre]: ponerEsteMovil,
    [quitarEsteMovil.nombre]: quitarEsteMovil,
    [probarMiMovil.nombre]: probarMiMovil,
    [guardarCuandoSuena.nombre]: guardarCuandoSuena,
    [darPorBuenoElFichaje.nombre]: darPorBuenoElFichaje,
    [apuntarFichajeQueFalta.nombre]: apuntarFichajeQueFalta,
    [prepararElAparatoSinConexion.nombre]: prepararElAparatoSinConexion,

    // ── M9 · 1 · El plato y tu carta (0086) ──────────────────────────────────
    //
    // Las secciones, los platos (de uno en uno o de golpe), su foto, archivarlos, y
    // los canales con su comisión. Cada cambio de un plato es su historial.
    [crearSeccion.nombre]: crearSeccion,
    [cambiarSeccion.nombre]: cambiarSeccion,
    [ordenarSecciones.nombre]: ordenarSecciones,
    [quitarSeccion.nombre]: quitarSeccion,
    [crearPlatos.nombre]: crearPlatos,
    [cambiarPlato.nombre]: cambiarPlato,
    [decirQueEsElPlato.nombre]: decirQueEsElPlato,
    [ordenarPlatos.nombre]: ordenarPlatos,
    [archivarPlato.nombre]: archivarPlato,
    [borrarPlato.nombre]: borrarPlato,
    [recuperarPlato.nombre]: recuperarPlato,
    [ponerFotoDePlato.nombre]: ponerFotoDePlato,
    [quitarFotoDePlato.nombre]: quitarFotoDePlato,
    [configurarCanal.nombre]: configurarCanal,
    // M10 · 1 (0102): agotar y que vuelva, y leer tu carta (sin IA, o con Fogón por
    // página). Leer no cambia nada: se cambia con los comandos de arriba.
    [marcarAgotado.nombre]: marcarAgotado,
    [recomendarPlato.nombre]: recomendarPlato,
    [quitarAgotado.nombre]: quitarAgotado,
    [leerLaCarta.nombre]: leerLaCarta,
    [leerPaginaConFogon.nombre]: leerPaginaConFogon,
    // M10 · 2 · Los menús (0104): si el local los sirve, montarlos día a día y el plato
    // del menú que pasa a la carta.
    [sirveMenus.nombre]: sirveMenus,
    [crearMenu.nombre]: crearMenu,
    [cambiarMenu.nombre]: cambiarMenu,
    [archivarMenu.nombre]: archivarMenu,
    [ponerSeccionDeMenu.nombre]: ponerSeccionDeMenu,
    [cambiarSeccionDeMenu.nombre]: cambiarSeccionDeMenu,
    [quitarSeccionDeMenu.nombre]: quitarSeccionDeMenu,
    [ordenarSeccionesDeMenu.nombre]: ordenarSeccionesDeMenu,
    [ponerPlatoEnElMenu.nombre]: ponerPlatoEnElMenu,
    [cambiarPlatoDelMenu.nombre]: cambiarPlatoDelMenu,
    [quitarPlatoDelMenu.nombre]: quitarPlatoDelMenu,
    [copiarLaSemanaPasada.nombre]: copiarLaSemanaPasada,
    [ponerEnLaCarta.nombre]: ponerEnLaCarta,
    // «Analiza mi zona»: Fogón busca en internet, una vez cada diez días (8 créditos, 0135).
    [analizarMiZona.nombre]: analizarMiZona,

    // ── M9 · 2 · Fichas y escandallos (0087) ─────────────────────────────────
    //
    // Guardar una receta (cada guardado entero en su historial) y recuperar una de
    // antes; las elaboraciones; y vincular un plato a lo que se vende tal cual.
    [guardarFicha.nombre]: guardarFicha,
    [recuperarReceta.nombre]: recuperarReceta,
    [crearElaboracion.nombre]: crearElaboracion,
    [archivarElaboracion.nombre]: archivarElaboracion,
    [recuperarElaboracion.nombre]: recuperarElaboracion,
    [vincularPlato.nombre]: vincularPlato,
    // La foto de cada paso de la ficha técnica (repaso del 16-oct, 0090).
    [ponerFotoDelPaso.nombre]: ponerFotoDelPaso,
    [quitarFotoDelPaso.nombre]: quitarFotoDelPaso,

    // ── Fogón 1 · 1 · La base (0097) ─────────────────────────────────────────
    //
    // Preguntar desde cualquier pantalla, y los borradores del escandallo y de los
    // pasos. Ninguno guarda nada: la persona revisa y guarda en la pantalla de siempre.
    [preguntarAFogon.nombre]: preguntarAFogon,
    [rellenarConFogon.nombre]: rellenarConFogon,
    [escribirLosPasosConFogon.nombre]: escribirLosPasosConFogon,
    // Fogón 1 · 2 (0098): leer el albarán, el Z y la merma.
    [leerAlbaranConFogon.nombre]: leerAlbaranConFogon,
    [leerFacturaConFogon.nombre]: leerFacturaConFogon,
    [leerElCierreConFogon.nombre]: leerElCierreConFogon,
    [leerLaMermaConFogon.nombre]: leerLaMermaConFogon,
    // Fogón 1 · 3 (0098): revisar los datos y los borradores.
    [revisarMisDatosConFogon.nombre]: revisarMisDatosConFogon,
    [ajustarElPedidoConFogon.nombre]: ajustarElPedidoConFogon,
    [hacerElCuadranteConFogon.nombre]: hacerElCuadranteConFogon,
    [ponerElCuadranteDeFogon.nombre]: ponerElCuadranteDeFogon,
    [responderResenaConFogon.nombre]: responderResenaConFogon,

    // ── Estook Pay · 2 · 1 · El alta del cobro con tarjeta (0161) ─────────────
    [empezarElCobroConTarjeta.nombre]: empezarElCobroConTarjeta,
    [mirarElCobroConTarjeta.nombre]: mirarElCobroConTarjeta,
    [subirUnPapelDelCobroConTarjeta.nombre]: subirUnPapelDelCobroConTarjeta,
    [contestarElCobroConTarjeta.nombre]: contestarElCobroConTarjeta,
    [abrirLosDatosDeUnaPersona.nombre]: abrirLosDatosDeUnaPersona,
    [mandarOtraVezElCorreoDeUnaPersona.nombre]: mandarOtraVezElCorreoDeUnaPersona,

    // ── T6 · 1 · El alta de facturación (0126) ───────────────────────────────
    //
    // Los cinco pasos de Ajustes › Facturación, «Pide tu factura», y en el admin la empresa de
    // pruebas, las once condiciones, el productor y pasar a real.
    [comprobarUnNif.nombre]: comprobarUnNif,
    [guardarLaEmpresa.nombre]: guardarLaEmpresa,
    [usarLaEmpresa.nombre]: usarLaEmpresa,
    [contestarDondeTributa.nombre]: contestarDondeTributa,
    [ponerLasSeries.nombre]: ponerLasSeries,
    [darDeAltaEnVerifacti.nombre]: darDeAltaEnVerifacti,
    [firmarEnLinea.nombre]: firmarEnLinea,
    [elModeloParaFirmar.nombre]: elModeloParaFirmar,
    [mandarElModeloFirmado.nombre]: mandarElModeloFirmado,
    [mirarLaAutorizacion.nombre]: mirarLaAutorizacion,
    [elegirLaModalidad.nombre]: elegirLaModalidad,
    [ponerPideTuFactura.nombre]: ponerPideTuFactura,
    [darLaFacturacion.nombre]: darLaFacturacion,
    [quitarLaEmpresa.nombre]: quitarLaEmpresa,
    // T6 · 2 · 1 (0136): el ticket de prueba de Ajustes y reimprimir lo emitido.
    [imprimirUnTicketDePrueba.nombre]: imprimirUnTicketDePrueba,
    [comprobarAlCliente.nombre]: comprobarAlCliente,
    [hacerFacturaDeTickets.nombre]: hacerFacturaDeTickets,
    [hacerFacturaAMano.nombre]: hacerFacturaAMano,
    [marcarCobrada.nombre]: marcarCobrada,
    [devolverElDocumento.nombre]: devolverElDocumento,
    [corregirLosDatos.nombre]: corregirLosDatos,
    [anularElDocumento.nombre]: anularElDocumento,
    [corregirLoRechazado.nombre]: corregirLoRechazado,

    // ── T6 · 3 · Sin envío (0158): la caja que firma y lo que se ve en Estook ──
    [loQueTieneQueHacerLaCaja.nombre]: loQueTieneQueHacerLaCaja,
    [guardarLoFirmado.nombre]: guardarLoFirmado,
    [guardarLoFirmadoSinInternet.nombre]: guardarLoFirmadoSinInternet,
    [guardarLosEventos.nombre]: guardarLosEventos,
    [apuntarLaRevocacion.nombre]: apuntarLaRevocacion,
    [lasFirmasDelPeriodo.nombre]: lasFirmasDelPeriodo,
    [contestarALaPeticion.nombre]: contestarALaPeticion,
    [ponerElCertificadoDeLaCaja.nombre]: ponerElCertificadoDeLaCaja,
    [pedirALaCaja.nombre]: pedirALaCaja,

    // ── T6 · 2 · 3 · Pide tu factura (0141): el cliente, sin sesión ───────────
    [abrirPideTuFactura.nombre]: abrirPideTuFactura,
    [comprobarEnPideTuFactura.nombre]: comprobarEnPideTuFactura,
    [pedirMiFactura.nombre]: pedirMiFactura,
    [mandarOtraVezMiFactura.nombre]: mandarOtraVezMiFactura,
    [descargarMiTicket.nombre]: descargarMiTicket,
    [hacerFacturaDeSenal.nombre]: hacerFacturaDeSenal,
    [mandarElDocumento.nombre]: mandarElDocumento,
    [darUnPermiso.nombre]: darUnPermiso,
    [reimprimirElDocumento.nombre]: reimprimirElDocumento,
    [probarVerifacti.nombre]: probarVerifacti,
    [marcarCondicion.nombre]: marcarCondicion,
    [guardarElProductor.nombre]: guardarElProductor,
    [ponerLaEmpresaDePruebas.nombre]: ponerLaEmpresaDePruebas,
    [quitarLaEmpresaDePruebas.nombre]: quitarLaEmpresaDePruebas,
    [pasarAReal.nombre]: pasarAReal,
  } as Record<string, Comando<never, unknown>>,
};
