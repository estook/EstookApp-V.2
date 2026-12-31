/**
 * @estook/ui · el sistema de diseno y los componentes base (M3, Parte B).
 *
 * «Esta parte existe para que la interfaz no se invente pantalla a pantalla.
 * Todo lo visual sale de aqui.»
 *
 * Los estilos van aparte, porque son CSS y no TypeScript:
 *
 *   import '@estook/ui/estilos';
 *
 * Y con eso entran las fichas de B1, Montserrat autoalojada, la base y el
 * movimiento de B6. Una aplicacion no escribe CSS propio.
 *
 * «Nadie escribe un componente nuevo sin justificarlo» (B4). Si algo hace falta y
 * no esta, se anade aqui, no en la pantalla: es lo unico que evita que en dos
 * anos haya cuatro botones distintos.
 */

// ── Las ocho apps: icono, acento, forma, destinos y vistas ───────────────────
export {
  APPS,
  CUENTAS,
  EL_APPCC,
  laAppEnGestion,
  laDireccionEnGestion,
  laDireccionFueraDeGestion,
  MODULOS,
  PANEL,
  appPorId,
  appPorPermiso,
  comoSeLlamaElModulo,
  destinoPorId,
  destinosConstruidos,
  esUnaSolaPantalla,
  laAppParaQuien,
  laAppParaElLocal,
  destinosQueSeAbren,
  destinosQueLlegan,
  dondeEntra,
  dondeEntraEnElDestino,
  rutaDe,
  vistasConstruidas,
  vistasQueSeEnsenan,
} from './apps.ts';
export type { App, Destino, Vista, FormaDeApp } from './apps.ts';

export { clases } from './clases.ts';

// ── Las secciones de la carta: su color y su icono, los mismos en Estook y en el TPV (0143) ──
export {
  BALDOSA_SIN_COLOR,
  COMO_SE_VE_EL_COLOR,
  elAcentoDelColor,
  laBaldosa,
} from './secciones/colores.ts';
export { EL_ICONO, NOMBRE_DEL_ICONO } from './secciones/iconos.ts';
export { LaBaldosaDeLaSeccion } from './secciones/LaBaldosaDeLaSeccion.tsx';
export { ElegirIconoYColor } from './secciones/ElegirIconoYColor.tsx';

// ── Componentes base (B4) ────────────────────────────────────────────────────
export { Boton, Botones } from './componentes/Boton.tsx';
export type { BotonProps, TonoDeBoton, TamanoDeBoton } from './componentes/Boton.tsx';

export { Campo, CampoMoneda, Envoltorio, CAJA } from './componentes/Campo.tsx';
export { CampoDeClaveNueva, RequisitosDeLaClave } from './componentes/ClaveNueva.tsx';
export { aCentimos } from './componentes/aCentimos.ts';
export type {
  CampoProps,
  CampoMonedaProps,
  TipoDeCampo,
  UnidadQueSeElige,
} from './componentes/Campo.tsx';

export { Selector, Interruptor } from './componentes/Selector.tsx';
export type { SelectorProps, InterruptorProps, Opcion } from './componentes/Selector.tsx';

export { Tarjeta, EnlaceDeTarjeta, Etiqueta, Avatar } from './componentes/Tarjeta.tsx';
export { DentroDeUnaHoja } from './componentes/dentroDeUnaHoja.ts';
export { inicialesDe, colorDe, coloresDeLosRestaurantes } from './componentes/iniciales.ts';
export { MarcaDelRestaurante } from './componentes/MarcaDelRestaurante.tsx';
export { enlaceEstable } from './componentes/enlaceEstable.ts';
export { FotoDeProducto } from './componentes/FotoDeProducto.tsx';
export type { FotoDeProductoProps } from './componentes/FotoDeProducto.tsx';
export { Mosaico, Pieza, CLASES_DEL_MOSAICO } from './componentes/Mosaico.tsx';
export {
  usarFilasDelMosaico,
  FILA_DEL_MOSAICO,
  HUECO_DEL_MOSAICO,
} from './ganchos/usarFilasDelMosaico.ts';
export type { MosaicoProps, PiezaProps } from './componentes/Mosaico.tsx';
export { Proporcion } from './componentes/Proporcion.tsx';
export { Tira } from './componentes/Tira.tsx';
export { Tendencia } from './componentes/Tendencia.tsx';
export type { TendenciaProps } from './componentes/Tendencia.tsx';
export { Variacion } from './componentes/Variacion.tsx';
export type { VariacionProps } from './componentes/Variacion.tsx';
export { ElegirPeriodo } from './componentes/ElegirPeriodo.tsx';
export type { ElegirPeriodoProps } from './componentes/ElegirPeriodo.tsx';
export { Segmentado } from './componentes/Segmentado.tsx';
export type { OpcionDeSegmentado, SegmentadoProps } from './componentes/Segmentado.tsx';
export type { TiraProps, PuntoDeLaTira } from './componentes/Tira.tsx';
export type { ProporcionProps, Trozo } from './componentes/Proporcion.tsx';
export type {
  TarjetaProps,
  EtiquetaProps,
  AvatarProps,
  TonoDeEtiqueta,
} from './componentes/Tarjeta.tsx';

export { Hoja, PanelLateral } from './componentes/Hoja.tsx';

export { Logo, IconoDeFogon, IMAGENES_DE_MARCA } from './componentes/Marca.tsx';
export type { LogoProps, IconoDeFogonProps } from './componentes/Marca.tsx';

export { Tabla, Lista } from './componentes/Tabla.tsx';
export type {
  TablaProps,
  Columna,
  OrdenDeTabla,
  ListaProps,
  ElementoDeLista,
} from './componentes/Tabla.tsx';

export { Cifra } from './componentes/Cifra.tsx';
export { comoDeGrande } from './componentes/comoDeGrande.ts';
export type { CifraProps, SentidoDeLaComparacion } from './componentes/Cifra.tsx';

export { Grafica } from './componentes/Grafica.tsx';
export type { GraficaProps, SerieDeGrafica, FormaDeGrafica } from './componentes/Grafica.tsx';
// Las gráficas vivas, el medidor y el anillo (la experiencia, 0083).
export { GraficaViva } from './componentes/graficas/GraficaViva.tsx';
export { LineaViva } from './componentes/graficas/LineaViva.tsx';
export type { LineaVivaProps } from './componentes/graficas/LineaViva.tsx';
export type {
  GraficaVivaProps,
  PuntoDeGrafica,
  FormaDeLaGraficaViva,
} from './componentes/graficas/tipos.ts';
export { Medidor } from './componentes/graficas/Medidor.tsx';
export type { MedidorProps, EstadoDelMedidor } from './componentes/graficas/Medidor.tsx';
export { Anillo } from './componentes/graficas/Anillo.tsx';
export type { AnilloProps } from './componentes/graficas/Anillo.tsx';

export { Aviso, ErrorEnCristiano } from './componentes/Aviso.tsx';
export { DeclaracionResponsable } from './componentes/Declaracion.tsx';
export { ComoFactura } from './componentes/ComoFactura.tsx';
export type { DatosDeLaDeclaracion } from './componentes/Declaracion.tsx';
export { ConMasInfo } from './componentes/ConMasInfo.tsx';
export { GrupoDePlegables, Plegable } from './componentes/Plegable.tsx';
export type { DegradadoDeTipo, NombreDeDegradado } from './componentes/Plegable.tsx';
export { fondoDegradado } from './componentes/fondoDegradado.ts';
export type { AvisoProps, TonoDeAviso, ErrorDeLaApi } from './componentes/Aviso.tsx';

export { EstadoVacio, NadaConEso, TodaviaNo } from './componentes/EstadoVacio.tsx';
export type {
  EstadoVacioProps,
  NadaConEsoProps,
  TodaviaNoProps,
} from './componentes/EstadoVacio.tsx';

// ── Los dibujos de los vacíos (entrega V, punto 4): cada uno en su trozo ─────
export { Dibujo } from './componentes/Dibujo.tsx';
export type { DibujoProps } from './componentes/Dibujo.tsx';
export { NOMBRES_DE_LOS_DIBUJOS, PARA_QUE_ES } from './dibujos/catalogo.ts';
export type { NombreDelDibujo } from './dibujos/catalogo.ts';

export { Cargando, Esqueleto, TarjetaCargando } from './componentes/Cargando.tsx';
export type { FormaDeCarga } from './componentes/Cargando.tsx';

export { Migas, Paginador } from './componentes/Migas.tsx';
export type { MigasProps, Camino, Paso, PaginadorProps } from './componentes/Migas.tsx';

export { Deshacer } from './componentes/Deshacer.tsx';
export { SiAlgoFalla, esUnTrozoQueNoLlega } from './componentes/SiAlgoFalla.tsx';
export type { SiAlgoFallaProps } from './componentes/SiAlgoFalla.tsx';

// ── Navegacion (B5) ──────────────────────────────────────────────────────────
export { BarraMovil, BarraDeApp } from './navegacion/BarraMovil.tsx';
export { EstrellaDeLasApps } from './navegacion/EstrellaDeLasApps.tsx';
export type { BarraMovilProps, BarraDeAppProps } from './navegacion/BarraMovil.tsx';

export { BarraArribaMovil } from './navegacion/BarraArribaMovil.tsx';
export type { BarraArribaMovilProps } from './navegacion/BarraArribaMovil.tsx';

export { MenuDelOrdenador } from './navegacion/MenuDelOrdenador.tsx';
export { ANCHO_DEL_MENU } from './navegacion/piezasDelMenu.tsx';
export { MenuDelCentro, IconoDelCentro } from './navegacion/MenuDelCentro.tsx';
export type { SitioDelCentro, RestauranteDelMenu } from './navegacion/MenuDelCentro.tsx';
export {
  BarraArribaDelCentroMovil,
  BarraDeAbajoDelCentro,
  BarraDeArribaDelCentro,
} from './navegacion/BarrasDelCentro.tsx';
export type { MenuDelOrdenadorProps } from './navegacion/MenuDelOrdenador.tsx';
export { BarraDeArribaDelOrdenador } from './navegacion/BarraDeArribaDelOrdenador.tsx';
export type { BarraDeArribaDelOrdenadorProps } from './navegacion/BarraDeArribaDelOrdenador.tsx';
export { LogoDelLocal } from './navegacion/LogoDelLocal.tsx';
export type { LogoDelLocalProps } from './navegacion/LogoDelLocal.tsx';
export { LogoDePlataforma } from './componentes/LogoDePlataforma.tsx';
export { SenalDeOnline } from './componentes/SenalDeOnline.tsx';
export type {
  LogoDePlataformaProps,
  PlataformaDeReparto,
} from './componentes/LogoDePlataforma.tsx';

export { RuedaDeApps } from './navegacion/RuedaDeApps.tsx';
export type { RuedaDeAppsProps } from './navegacion/RuedaDeApps.tsx';

// ── El Panel de cada uno (Manifiesto 6) ──────────────────────────────────────
export {
  CUANTO_OCUPA,
  TAMANO_DE_LOS_ANADIDOS,
  NOMBRE_DEL_PUESTO,
  FIJOS_DEL_PUESTO,
  ELIGE_EL_PUESTO,
  ANADIDOS_DE_FABRICA,
  SOLO_CON_ALGO,
  elPuestoDe,
  losFijos,
  losIdsFijos,
  elPanelDeFabrica,
  WIDGETS,
  loQueSePuedeAnadir,
  elCatalogoParaAnadir,
  NOMBRE_DEL_GRUPO,
  loQueSePuedePintar,
  loGuardadoDeAhora,
  acentoDelWidget,
  appDelWidget,
  widgetPorId,
  idDeAhora,
  MUDANZAS,
} from './panel/catalogo.ts';
export type {
  TamanoDeWidget,
  Widget,
  WidgetPuesto,
  Puesto,
  Fijo,
  FormaDelFijo,
  GrupoDeWidget,
  EstadoEnElCatalogo,
} from './panel/catalogo.ts';
export { colocarLosFijos, elModoDelAncho, anchoDeLaForma } from './panel/rejillaDelPuesto.ts';
export type { ModoDelPanel, FijoColocado } from './panel/rejillaDelPuesto.ts';

export { TarjetaDeIndicador } from './panel/TarjetaDeIndicador.tsx';
export { comoSeEscribe } from './panel/comoSeEscribe.ts';
export type { TarjetaDeIndicadorProps, DatosDelIndicador } from './panel/TarjetaDeIndicador.tsx';
export { Rejilla } from './panel/Rejilla.tsx';
export type { RejillaProps } from './panel/rejilla.ts';
export { usarQueEstaVacio } from './ganchos/usarQueEstaVacio.ts';
export { usarSinNadaDentro } from './ganchos/usarSinNadaDentro.ts';
export { usarAnclaAbajo } from './ganchos/usarAnclaAbajo.ts';
export {
  usarElReloj,
  usarConElReloj,
  laDiferenciaConElServidor,
  latirYa,
} from './ganchos/usarElReloj.ts';
export { usarPantallaEncendida } from './ganchos/usarPantallaEncendida.ts';
export {
  ALTO_DE_UN_TECLADO,
  altoDeLaPagina,
  comoQuedaAbajo,
  type Visor,
} from './navegacion/anclaAbajo.ts';

export { Vistas } from './navegacion/Vistas.tsx';
export type { VistasProps } from './navegacion/Vistas.tsx';

export { sectores, sectorEn, anguloDe, puntoEn, caminoDeSector } from './navegacion/geometria.ts';
export type { Sector } from './navegacion/geometria.ts';

// ── El buscador universal (B5) ───────────────────────────────────────────────
export { Buscador } from './buscar/Buscador.tsx';
export { seBuscaYa } from './buscar/seBuscaYa.ts';
export type { BuscadorProps, Accion, ResultadoDeBusqueda } from './buscar/Buscador.tsx';
export { parecido, trigramas, sinAcentos, filtrarPorParecido, UMBRAL } from './buscar/trigramas.ts';

// ── Ganchos ──────────────────────────────────────────────────────────────────
export { usarDeshacer, SEGUNDOS_PARA_DESHACER } from './ganchos/usarDeshacer.tsx';
export { ProveedorDeDeshacer } from './componentes/ProveedorDeDeshacer.tsx';
export type { AccionQueSePuedeDeshacer, FalloQueHayQueDecir } from './ganchos/usarDeshacer.tsx';

/* ── El aspecto: el tema y el color del local (M6½) ────────────────────────── */
export {
  COMO_SE_LLAMA_EL_TEMA,
  QUE_HACE_CADA_TEMA,
  TEMAS,
  esTema,
  usarSeVeOscuro,
  usarTema,
  DONDE_SE_GUARDA_EL_DEL_ADMIN,
} from './ganchos/usarTema.ts';
export type { Tema } from './ganchos/usarTema.ts';
export { usarElColorDeLaApp } from './ganchos/usarElColorDeLaApp.ts';
export {
  CONTRASTE_DE_COCINA,
  CONTRASTE_DE_ICONO,
  CONTRASTE_DE_TEXTO,
  acentoParaTexto,
  contraste,
  derivarAcento,
  esColorHex,
  loQueSeLeeEncima,
  luminancia,
  mezclar,
} from './color.ts';
export type { AcentoPintable, ColorHex, DondeSePinta } from './color.ts';

export {
  usarTamanoDeLetra,
  esTamanoDeLetra,
  TAMANOS,
  COMO_SE_LLAMA,
  CUANTO_MULTIPLICA,
} from './ganchos/usarTamanoDeLetra.ts';
export type { TamanoDeLetra } from './ganchos/usarTamanoDeLetra.ts';

export { usarModoCocina, usarSeVeEnModoCocina } from './ganchos/usarModoCocina.ts';

export {
  usarMedia,
  usarMovimientoReducido,
  usarEsEscritorio,
  CORTE_DE_ESCRITORIO,
} from './ganchos/usarMedia.ts';

export { usarAtajos } from './ganchos/usarAtajos.ts';
export type { Atajos } from './ganchos/usarAtajos.ts';

// ── Instalar la app en el aparato (0070; Estook TPV, 0115) ───────────────────
export {
  alCambiarComoSeInstala,
  comoSeInstalaAhora,
  escucharSiSePuedeInstalar,
  esUnIphone,
  esUnMovil,
  estaInstalada,
  instalar,
} from './ganchos/instalar.ts';
export type { ComoSeInstala } from './ganchos/instalar.ts';
export { usarComoSeInstala } from './ganchos/usarComoSeInstala.ts';

// T6 · 2 · 2 · 1 (0137): lo mismo en Estook y en Estook TPV.
export { PapelEnPantalla } from './componentes/PapelEnPantalla.tsx';
export { TicketsYFacturas, bajarElPdf } from './componentes/facturacion/TicketsYFacturas.tsx';
export { DE_LA_UNION, Elegir, PAISES } from './componentes/facturacion/ElClienteDeLaFactura.tsx';
export { QuienHaceQue } from './componentes/facturacion/QuienHaceQue.tsx';
export type { ClienteDeFacturas } from './ganchos/usarLectura.ts';

// Carta › Bebidas, la misma en Estook y en Estook TPV (0190, la parte 3).
export {
  EL_COLOR_DEL_TIPO,
  ETIQUETA_CORTA_PARA_HACIENDA,
  ETIQUETA_PARA_HACIENDA,
  comoEuros,
  comoSeVeLaSeccionDeLaCarta,
  elColorDelTipo,
  elParaHaciendaDelTipo,
  esDistintaDeSuTipo,
  esParaHaciendaDeUnTipo,
  esUnaBebida,
  laParteDeLaCarta,
  laParteDelPlato,
  lasBebidasPorTipos,
  lasSeccionesDeBebidas,
  loQueDejaEnCentimos,
  soloLoDeLaCarta,
} from './componentes/bebidas/laCartaDeBebidas.ts';
export type {
  BebidaDeLaCarta,
  CartaDeBebidas,
  CosteDeLaBebida,
  ParteDeLaCarta,
  SeccionDeLaCarta,
  UnTipoConSusBebidas,
} from './componentes/bebidas/laCartaDeBebidas.ts';
export { BebidasPorTipos } from './componentes/bebidas/BebidasPorTipos.tsx';
export type { TipoEnHoja } from './componentes/bebidas/BebidasPorTipos.tsx';
export { AnadirBebida } from './componentes/bebidas/AnadirBebida.tsx';
export { Pastilla as PastillaQueSeElige } from './componentes/bebidas/piezas.tsx';
export type { CaminoDeLaBebida } from './componentes/bebidas/piezas.tsx';
export {
  DosisDeLasCopas,
  elTextoDeLasDosis,
  usarLasDosisDeLaCasa,
} from './componentes/bebidas/DosisDeLasCopas.tsx';
export type { LasDosisDeLaCasa } from './componentes/bebidas/DosisDeLasCopas.tsx';
