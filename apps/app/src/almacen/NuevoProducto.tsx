import { useEffect, useState, type ComponentType } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LO_QUE_PUEDE_SER,
  NOMBRE_DE_LA_ZONA,
  centimos,
  comoSeCompraDe,
  elGrupoDeLaCategoria,
  elNombreCortoDelTipo,
  enPlural,
  ivaDeCompraPorDefecto,
  lasZonasDeLoQueEs,
  llevaCategorias,
  loQueEsElProducto,
  loQueEsPorElNombre,
  loQueSale,
  losEjemplosDelAlmacen,
  losTiposDelGrupo,
  precioDelFormato,
  presentacionDe,
  unidadesQueSeEligen,
  type CategoriaFiscal,
  type ComoSeCompra,
  type LoQuePuedeSer,
  type Presentacion,
  type Zona,
  laCategoriaQueSeProponeParaLaBebida,
} from '@estook/dominio';
import {
  Boton,
  Cargando,
  ErrorEnCristiano,
  Hoja,
  Interruptor,
  clases,
  inicialesDe,
} from '@estook/ui';
import {
  IconoAdelante,
  IconoAlmacen,
  IconoAnadir,
  IconoAtras,
  IconoAvisos,
  IconoBien,
  IconoBuscar,
  IconoCalendario,
  IconoCerrar,
  IconoCongelado,
  IconoEscanear,
  IconoFlechaAbajo,
  IconoHecho,
  IconoInfo,
  IconoLimpieza,
  IconoModoCocina,
  IconoOrganizacion,
  IconoVino,
  type IconoProps,
} from '@estook/iconos';
import type { Centimos } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { loQueDiceOpenFoodFacts, type LoQueDiceOpenFoodFacts } from '../lector/openFoodFacts.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { BaldosaDelTipo } from '../carta/ParaHacienda.tsx';
import { elColorDelTipo } from '../carta/losTiposDeLaCarta.ts';
import { ComoLoCompras } from './ComoLoCompras.tsx';
import { CampoPrecioDeCompra } from './CampoPrecioDeCompra.tsx';
import {
  CantidadConMedida,
  FilaDato,
  LosPasos,
  Rotulo,
  type MedidaQueSeElige,
  type PasoDelAlta,
} from './piezasDelAlta.tsx';
import {
  comoDinero,
  conUnidadDeUso,
  type CatalogoDeReferencia,
  type CategoriaDelLocal,
  type ProveedorDelLocal,
  type ReferenciaDelCatalogo,
} from './contrato.ts';

/**
 * Dar de alta un producto (M6, rehecho en M6½, en M7 y **en tres pasos en la 0185, 1 · 3**).
 *
 * ── Por qué en pasos ─────────────────────────────────────────────────────────
 *
 * Era una página larga con todo seguido. La maqueta aprobada
 * (`docs/maquetas/el-producto-nuevo-del-almacen.html`) lo parte en tres, uno por pantalla:
 *
 *   1. **Qué es** · el nombre, que busca en el catálogo mientras se escribe; Comida, Bebida u Otro
 *      artículo; su categoría (solo las de ese grupo); lo que es **para Hacienda**, que decide el
 *      IVA de compra; y quién lo usa.
 *   2. **Cómo lo compras** · por peso, por litros o por unidades, cómo viene, el precio con la
 *      cuenta hecha y el proveedor.
 *   3. **Lo que tienes** · cuánto hay, el aviso, la caducidad o si está congelado, y cómo va a
 *      salir en el almacén.
 *
 * **Rediseñar no cambia lo que hace**: se pregunta lo mismo que antes y se guarda igual (el libro
 * con su entrada y su precio, el mínimo desde el alta, lo congelado sin caducidad, el código leído
 * y lo que propone Open Food Facts). Lo único nuevo es **lo que es para Hacienda**: antes todo lo
 * dado de alta a mano contaba como comida al 10 % (el fallo 2 de la 0185), y ahora lo decide
 * «¿Qué es?».
 *
 * Las cuentas, todas del dominio: `presentacionDe`, `precioDelFormato`, `loQueSale`, `sinIva` y
 * `loQueEsElProducto`.
 */
export function NuevoProducto({
  abierta,
  alCerrar,
  alCrear,
  categorias,
  proveedores,
  puedeVerPrecios,
  preciosConIva,
  territorio,
  codigo = null,
  nombreDeEntrada = '',
  proveedorDeEntrada = '',
  loQueHayLoDiceLaCompra = false,
}: {
  readonly abierta: boolean;
  readonly alCerrar: () => void;
  readonly alCrear: (productoId: string, ejemplosQueQuedan: number) => void;
  readonly categorias: readonly CategoriaDelLocal[];
  readonly proveedores: readonly ProveedorDelLocal[];
  readonly puedeVerPrecios: boolean;
  /** Cómo apunta este local los precios: con IVA o sin él (Ajustes). */
  readonly preciosConIva: boolean;
  /** De dónde sale el IVA que se propone: Canarias no paga IVA. */
  readonly territorio: string;
  /**
   * El código de barras que se acaba de leer y no es de ningún producto (entrega L). Con él, el
   * alta no busca en el catálogo, lo guarda en el producto y enseña lo que propone Open Food Facts.
   */
  readonly codigo?: string | null;
  /**
   * Lo que ya se escribió en otro sitio: el ingrediente de un escandallo que no está en el
   * Almacén (20-oct). Se busca en el catálogo nada más abrir.
   */
  readonly nombreDeEntrada?: string;
  /** A quién se le está comprando, si el alta se abre desde una compra. */
  readonly proveedorDeEntrada?: string;
  /**
   * Se abre desde «Registrar compra» (0199): **no se pregunta cuánto hay**, porque lo que ha llegado
   * lo apunta la compra. Preguntarlo aquí lo metería dos veces en el almacén.
   */
  readonly loQueHayLoDiceLaCompra?: boolean;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();

  const [paso, setPaso] = useState<PasoDelAlta>(1);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // ── Paso 1 · Qué es ───────────────────────────────────────────────────────
  /** El nombre, que es también lo que se busca en el catálogo. */
  const [nombre, setNombre] = useState(nombreDeEntrada);
  const [elegida, setElegida] = useState<ReferenciaDelCatalogo | null>(null);
  /** Se sigue a mano: no se enseña lo del catálogo hasta que se vuelva a escribir. */
  const [aMano, setAMano] = useState(false);
  const [queEsElegido, setQueEsElegido] = useState<LoQuePuedeSer | null>(null);
  const [zonaElegida, setZonaElegida] = useState<Zona | null>(null);
  /** Nulo: la que proponga el catálogo. '' es «sin categoría», elegido. */
  const [categoriaElegida, setCategoriaElegida] = useState<string | null>(null);
  /** Las creadas con «+ Otra» mientras llega la lista nueva. */
  const [creadas, setCreadas] = useState<readonly CategoriaDelLocal[]>([]);
  const [fiscalElegida, setFiscalElegida] = useState<CategoriaFiscal | null>(null);
  const [cambiandoFiscal, setCambiandoFiscal] = useState(false);

  // ── Paso 2 · Cómo lo compras ──────────────────────────────────────────────
  const [como, setComo] = useState<ComoSeCompra>(COMO_DE_ENTRADA);
  /** Lo escrito, **sin IVA**: de lo que diga `precioDe`. */
  const [precio, setPrecio] = useState<Centimos | null>(null);
  /** Qué precio se tiene a mano: el de la caja o el de cada cosa. */
  const [precioDe, setPrecioDe] = useState<'formato' | 'unidad'>('formato');
  const [proveedorId, setProveedorId] = useState(proveedorDeEntrada);

  // ── Paso 3 · Lo que tienes ────────────────────────────────────────────────
  /** Cuánto hay ya en cámara, **en lo que diga su medida**. */
  const [cuantoHay, setCuantoHay] = useState('');
  /**
   * El mínimo, **desde el alta** (repaso del 25-sep): un producto nuevo se quedaba sin aviso hasta
   * que alguien entraba a buscarlo. «Mejor que te lo pida desde el principio».
   */
  const [minimo, setMinimo] = useState('');
  /** Si cada cifra se cuenta en envases (barriles, cajas) y no en su unidad. */
  const [hayEnEnvases, setHayEnEnvases] = useState(false);
  const [minimoEnEnvases, setMinimoEnEnvases] = useState(false);
  const [caducaEl, setCaducaEl] = useState('');
  const [congelado, setCongelado] = useState(false);

  /** Lo que propone Open Food Facts para el código leído: una propuesta, no un dato. */
  const [propuesta, setPropuesta] = useState<LoQueDiceOpenFoodFacts | null>(null);

  useEffect(() => {
    if (!abierta || codigo === null) return;
    let vigente = true;
    void loQueDiceOpenFoodFacts(codigo).then((dice) => {
      if (vigente) setPropuesta(dice);
    });
    return () => {
      vigente = false;
    };
  }, [abierta, codigo]);

  // ── El catálogo, mientras se escribe ──────────────────────────────────────
  const buscando = nombre.trim().length >= 2;
  const conCatalogo = codigo === null && elegida === null && !aMano && buscando;
  const catalogo = useQuery({
    queryKey: ['catalogo_de_referencia', nombre.trim()],
    enabled: abierta && conCatalogo,
    queryFn: async (): Promise<CatalogoDeReferencia> => {
      const respuesta = await cliente.consultar<CatalogoDeReferencia>('catalogo_de_referencia', {
        texto: nombre.trim(),
        limite: '6',
      });
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });

  function limpiar() {
    setPaso(1);
    setNombre('');
    setElegida(null);
    setAMano(false);
    setQueEsElegido(null);
    setZonaElegida(null);
    setCategoriaElegida(null);
    setCreadas([]);
    setFiscalElegida(null);
    setCambiandoFiscal(false);
    setComo(COMO_DE_ENTRADA);
    setPrecio(null);
    setPrecioDe('formato');
    setProveedorId('');
    setCuantoHay('');
    setMinimo('');
    setHayEnEnvases(false);
    setMinimoEnEnvases(false);
    setCaducaEl('');
    setCongelado(false);
    setPropuesta(null);
    setError(null);
  }

  function cerrar() {
    limpiar();
    alCerrar();
  }

  function elegir(referencia: ReferenciaDelCatalogo) {
    setElegida(referencia);
    setNombre(referencia.nombre);
    // Lo del catálogo es una propuesta entera: lo elegido antes a mano se olvida.
    setQueEsElegido(null);
    setCategoriaElegida(null);
    setFiscalElegida(null);
    // «Garrafa de 5 l» es «por litros, en garrafas de 5». Se cambia a la vista.
    setComo(
      comoSeCompraDe({
        unidadDeUso: referencia.unidadDeUso,
        factor: referencia.factor,
        formato: referencia.formato,
        contenidoPorUnidad: null,
        unidadDelContenido: null,
      }),
    );
    setPrecioDe('formato');
  }

  // ── Qué es, su categoría y lo que es para Hacienda ────────────────────────
  const queEsPropuesto: LoQuePuedeSer | null =
    elegida !== null ? elGrupoDeLaCategoria(elegida.categoria) : loQueEsPorElNombre(nombre);
  const queEs = queEsElegido ?? queEsPropuesto;

  const zonas = queEs === null ? [] : lasZonasDeLoQueEs(queEs);
  const zona: Zona =
    zonaElegida !== null && zonas.includes(zonaElegida) ? zonaElegida : (zonas[0] ?? 'cocina');

  const todas = [...categorias, ...creadas.filter((c) => !categorias.some((d) => d.id === c.id))];
  const delGrupo = queEs === null ? [] : todas.filter((c) => grupoDe(c) === queEs);
  const conCategorias = queEs !== null && llevaCategorias(zona);
  // Dada de alta a mano, una bebida propone su categoría por su nombre o su marca: la Mahou
  // Roja, Cervezas (0190, apartado 2). Se cambia con un toque.
  const porSuNombre = queEs === 'bebida' ? laCategoriaQueSeProponeParaLaBebida(nombre) : null;
  const categoriaPropuesta =
    elegida !== null
      ? delGrupo.find((c) => sinAcentosSimple(c.nombre) === sinAcentosSimple(elegida.categoria))
      : porSuNombre === null
        ? undefined
        : delGrupo.find((c) => sinAcentosSimple(c.nombre) === sinAcentosSimple(porSuNombre));
  const categoriaId = !conCategorias
    ? ''
    : categoriaElegida === null
      ? (categoriaPropuesta?.id ?? '')
      : delGrupo.some((c) => c.id === categoriaElegida)
        ? categoriaElegida
        : '';
  const categoria = todas.find((c) => c.id === categoriaId) ?? null;

  const lasDelGrupo = queEs === null ? [] : losTiposDelGrupo(queEs).map((t) => t.categoria);
  const calculado =
    queEs === null
      ? null
      : loQueEsElProducto({ queEs, categoria: categoria?.nombre ?? null, nombre });
  const delCatalogo =
    elegida !== null && lasDelGrupo.includes(elegida.categoriaFiscal as CategoriaFiscal)
      ? (elegida.categoriaFiscal as CategoriaFiscal)
      : null;
  const fiscal: CategoriaFiscal =
    fiscalElegida !== null && lasDelGrupo.includes(fiscalElegida)
      ? fiscalElegida
      : (delCatalogo ?? calculado?.categoria ?? 'alimento');
  const porque =
    fiscalElegida !== null && fiscalElegida === fiscal
      ? 'Elegido por ti'
      : delCatalogo !== null && delCatalogo !== calculado?.categoria
        ? 'Del catálogo'
        : (calculado?.porque ?? '');
  const ivaDeCompra = ivaDeCompraPorDefecto(fiscal, territorio);
  const colorDelTipo = elColorDelTipo(fiscal);

  // ── Las cuentas del precio ────────────────────────────────────────────────
  const presentacion = presentacionDe(como);
  const hayDosPrecios = presentacion.precioDeLaUnidad !== null;
  const porUnidad = hayDosPrecios && precioDe === 'unidad';
  /** Lo que se guarda: el precio de lo que se compra, sin IVA. */
  const elDelFormato =
    precio === null
      ? null
      : porUnidad
        ? precioDelFormato(centimos(precio), presentacion)
        : centimos(precio);
  const sale =
    elDelFormato === null || elDelFormato === 0 ? null : loQueSale(elDelFormato, presentacion);

  // ── Las cantidades, en su medida ──────────────────────────────────────────
  const envase = elEnvase(como, presentacion);
  const medidas = lasMedidas(como, presentacion, envase);
  const enUso = (escrito: string, enEnvases: boolean): number | null => {
    if (escrito.trim() === '') return null;
    const n = Number(escrito.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return Number.NaN;
    return enEnvases && envase !== null ? redondear(n * presentacion.factor) : n;
  };
  const hayNumero = enUso(cuantoHay, hayEnEnvases && envase !== null);
  const minimoNumero = enUso(minimo, minimoEnEnvases && envase !== null);
  const hayVale = hayNumero === null || !Number.isNaN(hayNumero);
  const minimoVale = minimoNumero === null || !Number.isNaN(minimoNumero);
  const hayAlgo = hayNumero !== null && !Number.isNaN(hayNumero) && hayNumero > 0;
  // Lo congelado no caduca: se queda viejo (0049). Con «Congelado», la fecha ni se pide ni se manda.
  const conCaducidad = !(hayAlgo && congelado) && !loQueHayLoDiceLaCompra;

  const puedeSeguir = nombre.trim() !== '' && queEs !== null;
  const listo = puedeSeguir && hayVale && minimoVale && !guardando;

  async function crearCategoria(nueva: string): Promise<string | null> {
    if (queEs === null) return null;
    const respuesta = await cliente.ejecutar<{ categoriaId: string }>('crear_categoria', {
      nombre: nueva,
      grupo: queEs,
    });
    if (!respuesta.ok) return respuesta.error.quePasa;
    const { categoriaId: id } = respuesta.datos;
    setCreadas((antes) => [...antes, { id, nombre: nueva, grupo: queEs, cuantos: 0 }]);
    setCategoriaElegida(id);
    await cache.invalidateQueries({ queryKey: ['mis_productos'] });
    return null;
  }

  async function guardar() {
    setError(null);
    setGuardando(true);

    const respuesta = await cliente.ejecutar<{
      productoId: string;
      ejemplosQueQuedan: number;
    }>('crear_producto', {
      nombre: nombre.trim(),
      ...(elegida === null ? {} : { de_referencia: elegida.id }),
      zona,
      categoria_id: !llevaCategorias(zona) || categoriaId === '' ? null : categoriaId,
      proveedor_id: proveedorId === '' ? null : proveedorId,
      precio_centimos: elDelFormato,
      // Se compone, no se escribe: «Caja de 6 tarros de 250 g».
      formato: presentacion.formato,
      factor: presentacion.factor,
      unidad_de_uso: presentacion.unidadDeUso,
      ...(presentacion.contenidoPorUnidad !== null && presentacion.unidadDelContenido !== null
        ? {
            contenido_por_unidad: presentacion.contenidoPorUnidad,
            unidad_del_contenido: presentacion.unidadDelContenido,
          }
        : {}),
      // Lo que es para Hacienda, siempre: de ahí sale el IVA de compra, que no viaja aparte y
      // sigue a la ley si mañana cambia (0185, 1 · 3).
      categoria_fiscal: fiscal,
      ...(hayAlgo ? { cantidad_inicial: hayNumero } : {}),
      ...(minimoNumero === null ? {} : { minimo: minimoNumero }),
      ...(caducaEl === '' || !conCaducidad ? {} : { caduca_el: caducaEl }),
      ...(hayAlgo && congelado ? { congelado: true } : {}),
      ...(codigo === null ? {} : { codigo_de_barras: codigo }),
    });

    setGuardando(false);

    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }

    const { productoId, ejemplosQueQuedan } = respuesta.datos;
    limpiar();
    alCrear(productoId, ejemplosQueQuedan);
  }

  const pie = (
    <div className="flex items-center gap-e2">
      {paso === 1 ? (
        <Boton tono="texto" onClick={cerrar}>
          Dejarlo
        </Boton>
      ) : (
        <Boton
          tono="texto"
          aria-label="Atrás"
          icono={<IconoAtras size={18} />}
          onClick={() => {
            setPaso(paso === 3 ? 2 : 1);
          }}
        >
          <span className="hidden sm:inline">Atrás</span>
        </Boton>
      )}
      <span className="ml-auto flex flex-1 justify-end sm:flex-none [&>button]:w-full sm:[&>button]:w-auto">
        {paso < 3 ? (
          <Boton
            tono="principal"
            disabled={!puedeSeguir}
            onClick={() => {
              setCambiandoFiscal(false);
              setPaso(paso === 1 ? 2 : 3);
            }}
          >
            <span className="flex flex-1 items-center justify-center gap-e2">
              Siguiente
              <IconoAdelante size={18} />
            </span>
          </Boton>
        ) : (
          <Boton
            tono="principal"
            disabled={!listo}
            cargando={guardando}
            textoCargando="Guardando"
            icono={<IconoHecho size={18} />}
            onClick={() => {
              void guardar();
            }}
          >
            Guardar el producto
          </Boton>
        )}
      </span>
    </div>
  );

  return (
    <Hoja abierta={abierta} alCerrar={cerrar} titulo="Un producto nuevo" pie={pie}>
      <LosPasos paso={paso} />
      <div className="flex flex-col gap-e4">
        {error !== null && <ErrorEnCristiano error={error} />}

        {paso === 1 && (
          <>
            {/* El nombre, que busca en el catálogo mientras se escribe */}
            <div className="flex flex-col gap-e2">
              <label className="relative flex items-center">
                <span className="sr-only">Producto</span>
                <IconoBuscar size={18} aria-hidden className="absolute left-e3 text-texto-tenue" />
                <input
                  value={nombre}
                  autoFocus
                  placeholder="Cómo lo llamas tú"
                  onChange={(e) => {
                    setNombre(e.currentTarget.value);
                    if (elegida === null) setAMano(false);
                  }}
                  className="min-h-[52px] w-full rounded-medio border border-naranja bg-superficie pl-[2.6rem] pr-e3 text-[1.0625rem] font-semibold text-texto shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-naranja)_15%,transparent)] placeholder:font-normal placeholder:text-texto-tenue"
                />
              </label>

              {elegida !== null && (
                <p className="flex items-center gap-e2 rounded-grande bg-bien-suave px-e3 py-e2 text-secundario">
                  <IconoBien size={18} aria-hidden className="shrink-0 text-bien" />
                  <span className="min-w-0 text-texto-suave">
                    <b className="font-bold text-texto">Del catálogo:</b> {elegida.comoSale}
                  </span>
                  <button
                    type="button"
                    className="ml-auto shrink-0 text-etiqueta font-bold text-texto-suave hover:text-texto"
                    onClick={() => {
                      setElegida(null);
                      setAMano(false);
                    }}
                  >
                    Otro
                  </button>
                </p>
              )}

              {conCatalogo && catalogo.isPending && (
                <Cargando que="el catálogo" forma="lista-foto" lineas={2} />
              )}
              {conCatalogo && catalogo.data !== undefined && catalogo.data.productos.length > 0 && (
                <div className="flex flex-col gap-e1 rounded-grande border border-borde p-e1">
                  <p className="px-e2 pt-e1 text-etiqueta font-bold text-texto-tenue">
                    Del catálogo · vienen rellenos
                  </p>
                  <ul className="flex flex-col">
                    {catalogo.data.productos.map((referencia) => (
                      <li key={referencia.id}>
                        <button
                          type="button"
                          onClick={() => {
                            elegir(referencia);
                          }}
                          className="flex w-full items-center gap-e3 rounded-medio px-e2 py-e2 text-left hover:bg-fondo"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-cuerpo font-semibold">
                              {referencia.nombre}
                            </span>
                            <span className="block truncate text-etiqueta text-texto-tenue">
                              {referencia.comoSale}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-redondo bg-fondo px-e2 py-[2px] text-etiqueta text-texto-suave">
                            {referencia.categoria}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {conCatalogo &&
                catalogo.data !== undefined &&
                catalogo.data.productos.length === 0 && (
                  <p className="px-e1 text-secundario text-texto-suave">
                    No está en el catálogo: sigue a mano, funciona igual.
                  </p>
                )}

              {/*
                El código leído, y lo que propone Open Food Facts: un toque y es el nombre. En
                hostelería muchos códigos son de distribuidor y no estarán: entonces no sale nada.
              */}
              {codigo !== null && (
                <div className="flex flex-col gap-e2 rounded-medio bg-fondo px-e3 py-e2">
                  <p className="flex items-center gap-e2 text-secundario text-texto-suave">
                    <IconoEscanear size={16} />
                    Código <span className="font-semibold text-texto">{codigo}</span>
                  </p>
                  {propuesta !== null && nombre.trim() !== propuesta.nombre && (
                    <div className="flex flex-wrap items-center gap-e2">
                      <p className="min-w-0 flex-1 text-secundario">
                        Open Food Facts lo conoce:{' '}
                        <strong>
                          {[propuesta.nombre, propuesta.marca, propuesta.cantidad]
                            .filter((t) => t !== null)
                            .join(' · ')}
                        </strong>
                      </p>
                      <Boton
                        tono="secundario"
                        onClick={() => {
                          setNombre(propuesta.nombre);
                        }}
                      >
                        Usar el nombre
                      </Boton>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ¿Qué es? */}
            <div>
              <Rotulo id="que-es-el-producto">¿Qué es?</Rotulo>
              <div
                role="radiogroup"
                aria-labelledby="que-es-el-producto"
                className="grid grid-cols-3 gap-e2"
              >
                {LO_QUE_ES.map((o) => {
                  const si = o.que === queEs;
                  return (
                    <button
                      key={o.que}
                      type="button"
                      role="radio"
                      aria-checked={si}
                      onClick={() => {
                        setQueEsElegido(o.que);
                        setAMano(true);
                        setCambiandoFiscal(false);
                      }}
                      className={clases(
                        'flex min-w-0 flex-col items-center gap-e2 rounded-grande border-[1.5px] px-e1 pb-e3 pt-e3 text-cuerpo font-bold',
                        si
                          ? 'border-naranja bg-naranja-suave shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-naranja)_18%,transparent)]'
                          : 'border-borde-fuerte bg-superficie hover:bg-fondo',
                      )}
                    >
                      <BaldosaDelTipo categoria={o.categoria} lado={42} />
                      <span className="text-center leading-tight">{o.texto}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Su categoría, solo las de su grupo */}
            {queEs !== null && conCategorias && (
              <ChipsDeCategoria
                categorias={delGrupo}
                elegida={categoriaId}
                alElegir={(id) => {
                  setCategoriaElegida(id);
                  setAMano(true);
                }}
                alCrear={crearCategoria}
              />
            )}
            {queEs !== null && !conCategorias && (
              <p className="flex items-center gap-e2 rounded-grande bg-info-suave px-e3 py-e2 text-secundario text-texto-suave">
                <IconoInfo size={18} aria-hidden className="shrink-0 text-info" />
                Limpieza no lleva categorías, como hoy. Si lo usa la sala o la cocina, sale la suya.
              </p>
            )}

            {/* Para Hacienda y quién lo usa */}
            {queEs !== null && (
              <div className="grid gap-e2 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-e2 rounded-grande border border-borde bg-fondo px-e3 py-e3">
                  <div className="flex items-center justify-between text-etiqueta font-bold text-texto-tenue">
                    Para Hacienda
                    {lasDelGrupo.length > 1 && (
                      <button
                        type="button"
                        aria-expanded={cambiandoFiscal}
                        className="text-secundario font-bold text-naranja hover:underline"
                        onClick={() => {
                          setCambiandoFiscal(!cambiandoFiscal);
                        }}
                      >
                        {cambiandoFiscal ? 'Listo' : 'Cambiar'}
                      </button>
                    )}
                  </div>
                  <div className="flex min-w-0 items-center gap-e3">
                    <BaldosaDelTipo categoria={fiscal} lado={36} />
                    <span className="flex min-w-0 flex-col">
                      <b className="text-cuerpo font-bold leading-tight">
                        {elNombreCortoDelTipo(fiscal)}
                      </b>
                      <span className="text-etiqueta text-texto-suave">
                        {porque}
                        {ivaDeCompra !== null && ` · IVA ${comoPorcentaje(ivaDeCompra)}`}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-e2 rounded-grande border border-borde bg-fondo px-e3 py-e3">
                  <span id="quien-lo-usa" className="text-etiqueta font-bold text-texto-tenue">
                    Quién lo usa
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="quien-lo-usa"
                    className={clases(
                      'grid gap-[4px] rounded-medio border border-borde bg-superficie p-[3px]',
                      zonas.length === 3 ? 'grid-cols-3' : 'grid-cols-2',
                    )}
                  >
                    {zonas.map((z) => {
                      const Icono = ICONO_DE_LA_ZONA[z];
                      const si = z === zona;
                      return (
                        <button
                          key={z}
                          type="button"
                          role="radio"
                          aria-checked={si}
                          onClick={() => {
                            setZonaElegida(z);
                          }}
                          className={clases(
                            'flex min-h-[34px] min-w-0 items-center justify-center gap-[5px] rounded-[9px] px-e1 text-etiqueta font-bold',
                            si
                              ? 'bg-naranja text-sobre-naranja'
                              : 'text-texto-suave hover:bg-fondo',
                          )}
                        >
                          <Icono size={15} aria-hidden className="shrink-0" />
                          <span className="truncate">{NOMBRE_DE_LA_ZONA[z]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Cambiar lo que es para Hacienda: los tipos de su grupo, con su IVA de compra */}
            {queEs !== null && cambiandoFiscal && (
              <div
                role="radiogroup"
                aria-label="Qué es para Hacienda"
                className="flex flex-col gap-e2"
                // Al abrirse, que se vea: está debajo de lo que se acaba de tocar.
                ref={(el) => {
                  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }}
              >
                {losTiposDelGrupo(queEs).map((tipo) => {
                  const si = tipo.categoria === fiscal;
                  const suIva = ivaDeCompraPorDefecto(tipo.categoria, territorio);
                  return (
                    <button
                      key={tipo.categoria}
                      type="button"
                      role="radio"
                      aria-checked={si}
                      onClick={() => {
                        setFiscalElegida(tipo.categoria);
                        setCambiandoFiscal(false);
                      }}
                      className={clases(
                        'flex items-center gap-e3 rounded-grande border-[1.5px] px-e3 py-e2 text-left',
                        si
                          ? 'border-naranja bg-naranja-suave'
                          : 'border-borde bg-superficie hover:bg-fondo',
                      )}
                    >
                      <BaldosaDelTipo categoria={tipo.categoria} lado={36} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-cuerpo font-bold leading-tight">
                          {elNombreCortoDelTipo(tipo.categoria)}
                        </span>
                        <span className="text-etiqueta leading-snug text-texto-tenue">
                          {losEjemplosDelAlmacen(tipo.categoria)}
                        </span>
                      </span>
                      {suIva !== null && (
                        <span className="shrink-0 rounded-medio bg-fondo px-e2 py-[3px] text-cuerpo font-extrabold tabular-nums">
                          {comoPorcentaje(suIva)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {paso === 2 && (
          <>
            <Resumen
              nombre={nombre.trim()}
              fiscal={fiscal}
              detalle={[categoria?.nombre, NOMBRE_DE_LA_ZONA[zona]]
                .filter((t): t is string => t !== undefined)
                .join(' · ')}
            />

            <ComoLoCompras
              key={elegida?.id ?? 'a-mano'}
              enPasos
              valor={como}
              alCambiar={(nuevo) => {
                setComo(nuevo);
                // Si ya no hay dos precios que elegir, se vuelve al de siempre.
                if (presentacionDe(nuevo).precioDeLaUnidad === null) setPrecioDe('formato');
                // Sin envase, las cifras vuelven a su unidad.
                if (elEnvase(nuevo, presentacionDe(nuevo)) === null) {
                  setHayEnEnvases(false);
                  setMinimoEnEnvases(false);
                }
              }}
            />

            {/*
              El precio, el que se tenga a mano, y el proveedor: solo para quien ve precios. Un
              cocinero da de alta productos y no ve lo que cuestan.
            */}
            {puedeVerPrecios && (
              <>
                <CampoPrecioDeCompra
                  key={elegida?.id ?? 'a-mano'}
                  etiqueta={`Precio ${deLo(
                    porUnidad ? presentacion.precioDeLaUnidad : presentacion.precioDelFormato,
                  )}`}
                  valor={precio}
                  alCambiar={setPrecio}
                  iva={ivaDeCompra}
                  conIvaDeEntrada={preciosConIva}
                  enPasos={{
                    color: colorDelTipo,
                    ...(hayDosPrecios
                      ? {
                          cualSeEscribe: {
                            valor: precioDe,
                            opciones: [
                              {
                                valor: 'formato',
                                texto: `Precio ${deLo(presentacion.precioDelFormato)}`,
                              },
                              {
                                valor: 'unidad',
                                texto: `Precio ${deLo(presentacion.precioDeLaUnidad)}`,
                              },
                            ],
                            alElegir: (valor: string) => {
                              setPrecioDe(valor === 'unidad' ? 'unidad' : 'formato');
                            },
                          },
                        }
                      : {}),
                    // La cuenta hecha, mientras se escribe: si sobra un cero, se ve antes de guardar.
                    debajo:
                      sale !== null && elDelFormato !== null ? (
                        <p
                          aria-live="polite"
                          className="flex flex-wrap items-baseline gap-x-e2 rounded-medio bg-naranja-suave px-e3 py-e2 text-cuerpo"
                        >
                          <LaCuenta
                            texto={laCuentaHecha(
                              porUnidad,
                              elDelFormato,
                              sale,
                              presentacion.precioDelFormato,
                              presentacion.precioDeLaUnidad,
                            )}
                          />
                          {ivaDeCompra !== null && (
                            <span className="text-texto-suave">sin IVA</span>
                          )}
                        </p>
                      ) : undefined,
                  }}
                />

                <FilaDato
                  Icono={IconoOrganizacion}
                  color="var(--color-app-equipo)"
                  titulo="Proveedor"
                  sub={proveedores.length === 0 ? 'Se crean en «Compras»' : 'A quien se lo pides'}
                >
                  <span className="relative flex items-center gap-e1 text-secundario font-bold">
                    {proveedores.find((p) => p.id === proveedorId)?.nombre ?? 'Sin proveedor'}
                    <IconoFlechaAbajo size={16} aria-hidden className="text-texto-tenue" />
                    <select
                      aria-label="Proveedor"
                      value={proveedorId}
                      disabled={proveedores.length === 0}
                      onChange={(e) => {
                        setProveedorId(e.currentTarget.value);
                      }}
                      className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    >
                      <option value="">Sin proveedor</option>
                      {proveedores.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </span>
                </FilaDato>
              </>
            )}
          </>
        )}

        {paso === 3 && (
          <>
            <div className="grid gap-e2 sm:grid-cols-2">
              {!loQueHayLoDiceLaCompra && (
                <CantidadConMedida
                  etiqueta="Cuánto hay ahora"
                  Icono={IconoAlmacen}
                  valor={cuantoHay}
                  alCambiar={setCuantoHay}
                  medidas={medidas}
                  medida={
                    hayEnEnvases && envase !== null ? 'envase' : `u:${presentacion.unidadDeUso}`
                  }
                  alElegirMedida={(clave) => {
                    elegirMedida(clave, setHayEnEnvases);
                  }}
                  equivalencia={laOtraCuenta(cuantoHay, hayEnEnvases, envase, presentacion, como)}
                  {...(hayVale ? {} : { error: 'Pon una cantidad, o déjalo en blanco.' })}
                />
              )}
              <CantidadConMedida
                etiqueta="Avísame si baja de"
                Icono={IconoAvisos}
                valor={minimo}
                alCambiar={setMinimo}
                medidas={medidas}
                medida={
                  minimoEnEnvases && envase !== null ? 'envase' : `u:${presentacion.unidadDeUso}`
                }
                alElegirMedida={(clave) => {
                  elegirMedida(clave, setMinimoEnEnvases);
                }}
                equivalencia={laOtraCuenta(minimo, minimoEnEnvases, envase, presentacion, como)}
                {...(minimoVale ? {} : { error: 'Pon una cantidad, o déjalo en blanco.' })}
              />
            </div>

            <div className="grid gap-e2 sm:grid-cols-2">
              {conCaducidad && (
                <FilaDato
                  Icono={IconoCalendario}
                  color="var(--color-app-calendario)"
                  titulo="Caduca el"
                  sub="La fecha más próxima"
                >
                  <input
                    type="date"
                    aria-label="Caduca el"
                    value={caducaEl}
                    onChange={(e) => {
                      setCaducaEl(e.currentTarget.value);
                    }}
                    className="max-w-[9.5rem] bg-transparent text-right text-secundario font-bold tabular-nums text-texto"
                  />
                </FilaDato>
              )}
              {hayAlgo && (
                <FilaDato
                  Icono={IconoCongelado}
                  color="var(--color-info)"
                  titulo="Congelado"
                  sub="Sale en «Congelados»"
                >
                  <Interruptor
                    etiqueta="Está congelado"
                    etiquetaOculta
                    puesto={congelado}
                    alCambiar={setCongelado}
                  />
                </FilaDato>
              )}
            </div>

            <AsiSale
              nombre={nombre.trim()}
              fiscal={fiscal}
              presentacion={presentacion}
              categoria={categoria?.nombre ?? null}
              hay={hayAlgo ? hayNumero : null}
              precio={puedeVerPrecios ? elDelFormato : null}
              sale={sale}
            />
          </>
        )}
      </div>
    </Hoja>
  );

  /** Elegir en qué se cuenta una cifra: su unidad (que es la del producto) o el envase. */
  function elegirMedida(clave: string, enEnvases: (si: boolean) => void) {
    if (clave === 'envase') {
      enEnvases(true);
      return;
    }
    enEnvases(false);
    const unidad = clave.slice(2);
    const opcion = unidadesQueSeEligen(como.modo).find((o) => o.valor === unidad);
    // En el alta, sin nada apuntado, se puede cambiar en qué se cuenta (repaso del 25-sep).
    if (opcion !== undefined && opcion.valor !== como.unidad)
      setComo({ ...como, unidad: opcion.valor });
  }
}

// ── Lo de cada grupo ────────────────────────────────────────────────────────

const LO_QUE_ES: readonly {
  readonly que: LoQuePuedeSer;
  readonly texto: string;
  /** Para su icono y su color, los de la carta. */
  readonly categoria: CategoriaFiscal;
}[] = [
  { que: 'comida', texto: 'Comida', categoria: 'alimento' },
  { que: 'bebida', texto: 'Bebida', categoria: 'bebida_refrescante' },
  { que: 'otro_articulo', texto: 'Otro artículo', categoria: 'otros' },
];

const ICONO_DE_LA_ZONA: Readonly<Record<Zona, ComponentType<IconoProps>>> = {
  cocina: IconoModoCocina,
  sala: IconoVino,
  limpieza: IconoLimpieza,
};

/** Su grupo: el que se guardó al crearla o, si no, lo que dice su nombre. */
function grupoDe(categoria: CategoriaDelLocal): LoQuePuedeSer {
  const grupo = categoria.grupo;
  return grupo !== null &&
    grupo !== undefined &&
    (LO_QUE_PUEDE_SER as readonly string[]).includes(grupo)
    ? (grupo as LoQuePuedeSer)
    : elGrupoDeLaCategoria(categoria.nombre);
}

/** Las categorías del grupo como pastillas, y «+ Otra» para crear una sin salir. */
function ChipsDeCategoria({
  categorias,
  elegida,
  alElegir,
  alCrear,
}: {
  readonly categorias: readonly CategoriaDelLocal[];
  readonly elegida: string;
  readonly alElegir: (id: string) => void;
  /** Devuelve el fallo, o nulo si se creó (y queda elegida). */
  readonly alCrear: (nombre: string) => Promise<string | null>;
}) {
  const [creando, setCreando] = useState(false);
  const [nueva, setNueva] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  async function crear() {
    if (nueva.trim() === '') return;
    setGuardando(true);
    setFallo(null);
    const dice = await alCrear(nueva.trim());
    setGuardando(false);
    if (dice !== null) {
      setFallo(dice);
      return;
    }
    setNueva('');
    setCreando(false);
  }

  const CHIP =
    'inline-flex min-h-[36px] items-center gap-[7px] rounded-redondo border px-e3 text-secundario font-semibold';
  return (
    <div>
      <Rotulo id="la-categoria">Categoría</Rotulo>
      <div role="radiogroup" aria-labelledby="la-categoria" className="flex flex-wrap gap-e2">
        {categorias.map((c) => {
          const si = c.id === elegida;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={si}
              onClick={() => {
                // Tocar la elegida la quita: sin categoría, como se podía antes.
                alElegir(si ? '' : c.id);
              }}
              className={clases(
                CHIP,
                si
                  ? 'border-naranja bg-naranja text-sobre-naranja'
                  : 'border-borde-fuerte bg-superficie text-texto hover:bg-fondo',
              )}
            >
              {c.nombre}
            </button>
          );
        })}
        {!creando && (
          <button
            type="button"
            className={clases(CHIP, 'border-borde-fuerte bg-superficie text-texto hover:bg-fondo')}
            onClick={() => {
              setCreando(true);
            }}
          >
            <IconoAnadir size={16} aria-hidden />
            Otra
          </button>
        )}
      </div>
      {creando && (
        <div className="mt-e2 flex flex-col gap-e1">
          <div className="flex items-center gap-e2">
            <input
              aria-label="Cómo se llama la categoría"
              placeholder="Cómo se llama"
              autoFocus
              value={nueva}
              onChange={(e) => {
                setNueva(e.currentTarget.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void crear();
                }
              }}
              className="min-h-toque min-w-0 flex-1 rounded-medio border border-borde-fuerte bg-superficie px-e3 text-cuerpo"
            />
            <Boton
              tono="secundario"
              disabled={nueva.trim() === '' || guardando}
              cargando={guardando}
              textoCargando="Creando"
              onClick={() => {
                void crear();
              }}
            >
              Crear y usarla
            </Boton>
            <button
              type="button"
              aria-label="Dejarlo"
              className="grid size-11 shrink-0 place-items-center rounded-medio text-texto-suave hover:bg-fondo"
              onClick={() => {
                setCreando(false);
                setNueva('');
                setFallo(null);
              }}
            >
              <IconoCerrar size={18} />
            </button>
          </div>
          {fallo !== null && <p className="text-secundario text-mal">{fallo}</p>}
        </div>
      )}
    </div>
  );
}

/** Lo elegido en el paso 1, arriba del paso 2: que se vea de qué se está hablando. */
function Resumen({
  nombre,
  fiscal,
  detalle,
}: {
  readonly nombre: string;
  readonly fiscal: CategoriaFiscal;
  readonly detalle: string;
}) {
  const color = elColorDelTipo(fiscal);
  return (
    <div className="flex min-w-0 items-center gap-e3 rounded-grande border border-borde bg-fondo px-e3 py-e2 text-secundario">
      <BaldosaDelTipo categoria={fiscal} lado={32} />
      <b className="min-w-0 truncate font-bold">{nombre}</b>
      <span className="hidden min-w-0 truncate text-texto-tenue sm:inline">{detalle}</span>
      <span
        className="ml-auto inline-flex min-h-[24px] shrink-0 items-center rounded-redondo px-e2 text-[0.72rem] font-bold"
        style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
      >
        {elNombreCortoDelTipo(fiscal)}
      </span>
    </div>
  );
}

/** «Sale a **2,20 € el litro**»: la cifra, en grande. */
function LaCuenta({ texto }: { readonly texto: string }) {
  if (!texto.startsWith('Sale a ')) return <b className="text-[1.125rem] tabular-nums">{texto}</b>;
  return (
    <>
      <span className="text-texto-suave">Sale a</span>
      <b className="text-[1.125rem] tabular-nums">{texto.slice('Sale a '.length)}</b>
    </>
  );
}

/** La línea del almacén tal como va a quedar: antes de guardar se ve si algo no cuadra. */
function AsiSale({
  nombre,
  fiscal,
  presentacion,
  categoria,
  hay,
  precio,
  sale,
}: {
  readonly nombre: string;
  readonly fiscal: CategoriaFiscal;
  readonly presentacion: Presentacion;
  readonly categoria: string | null;
  readonly hay: number | null;
  readonly precio: Centimos | null;
  readonly sale: ReturnType<typeof loQueSale> | null;
}) {
  const color = elColorDelTipo(fiscal);
  const unidad = UNIDAD_CORTA[presentacion.unidadDeUso] ?? presentacion.unidadDeUso;
  const porUso =
    precio === null || precio === 0
      ? null
      : presentacion.precioDeLaUnidad !== null
        ? (sale?.porUnidad ?? null)
        : precio;
  const porQue =
    presentacion.unidadDeUso === 'g' ? 'kg' : presentacion.unidadDeUso === 'ml' ? 'l' : unidad;
  return (
    <div className="rounded-[18px] border border-borde bg-[linear-gradient(135deg,color-mix(in_srgb,var(--color-naranja)_8%,var(--color-superficie)),color-mix(in_srgb,var(--color-app-servicio)_6%,var(--color-superficie)))] px-e3 py-e2">
      <p className="mb-e1 text-etiqueta font-bold text-texto-tenue">Así sale en tu almacén</p>
      <div className="grid grid-cols-[2.4rem_minmax(0,1fr)_auto] items-center gap-e3 py-[2px] text-secundario tabular-nums sm:grid-cols-[2.4rem_minmax(0,1fr)_4.5rem_7rem]">
        <span
          aria-hidden
          className="grid size-[34px] place-items-center rounded-[10px] text-[0.72rem] font-extrabold"
          style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
        >
          {inicialesDe(nombre === '' ? '?' : nombre)}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{nombre}</span>
          <small className="block truncate text-etiqueta text-texto-tenue">
            {[presentacion.formato ?? presentacion.resumen, categoria]
              .filter((t): t is string => t !== null)
              .join(' · ')}
          </small>
        </span>
        {/* Como en la lista: 45 l, aunque el barril se cuente en ml. */}
        <span className="text-right">
          {hay === null ? '—' : conUnidadDeUso(hay, presentacion.unidadDeUso)}
        </span>
        <span className="hidden text-right sm:block">
          {porUso === null ? (
            '—'
          ) : (
            <>
              {comoDinero(porUso)}/{porQue}
              {presentacion.precioDeLaUnidad !== null && precio !== null && (
                <small className="block text-etiqueta text-texto-tenue">
                  {comoDinero(precio)} {presentacion.precioDelFormato}
                </small>
              )}
            </>
          )}
        </span>
      </div>
    </div>
  );
}

// ── Las medidas de las cantidades ───────────────────────────────────────────

const UNIDAD_CORTA: Readonly<Partial<Record<string, string>>> = {
  kg: 'kg',
  g: 'g',
  l: 'l',
  ml: 'ml',
  ud: 'ud',
};

const UNIDAD_LARGA: Readonly<Partial<Record<string, string>>> = {
  kg: 'kilos',
  g: 'gramos',
  l: 'litros',
  ml: 'mililitros',
};

/** El envase en que se puede contar, si viene en uno: «barril de 30 l», «caja de 24 latas». */
interface ElEnvase {
  readonly uno: string;
  readonly varios: string;
  /** La primera palabra, en plural: lo que se lee en el campo. */
  readonly corto: string;
}

function elEnvase(como: ComoSeCompra, presentacion: Presentacion): ElEnvase | null {
  const conEnvase = como.modo === 'unidades' ? presentacion.factor > 1 : como.porBulto !== null;
  if (!conEnvase || presentacion.formato === null) return null;
  const [primera = '', ...resto] = presentacion.formato.split(' ');
  const plural = enPlural(primera);
  const detras = resto.length === 0 ? '' : ` ${resto.join(' ')}`;
  return {
    uno: `${primera.toLowerCase()}${detras}`,
    varios: `${plural}${detras}`,
    corto: plural,
  };
}

function lasMedidas(
  como: ComoSeCompra,
  presentacion: Presentacion,
  envase: ElEnvase | null,
): readonly MedidaQueSeElige[] {
  const suyas: MedidaQueSeElige[] =
    como.modo === 'unidades'
      ? [
          {
            clave: 'u:ud',
            texto: conMayuscula(enPlural(como.envase)),
            corto: enPlural(como.envase),
          },
        ]
      : unidadesQueSeEligen(como.modo).map((o) => ({
          clave: `u:${o.valor}`,
          texto: conMayuscula(o.larga),
          // «mililitros» no cabe al lado de la cifra: «ml».
          corto: o.valor === 'ml' ? 'ml' : o.larga,
        }));
  // La de ahora, primero: la que manda si no se toca.
  suyas.sort((a, b) =>
    a.clave === `u:${presentacion.unidadDeUso}`
      ? -1
      : b.clave === `u:${presentacion.unidadDeUso}`
        ? 1
        : 0,
  );
  return envase === null
    ? suyas
    : [...suyas, { clave: 'envase', texto: conMayuscula(envase.varios), corto: envase.corto }];
}

/** «Son 1,5 barriles de 30 l» o, contando en barriles, «Son 45 litros». */
function laOtraCuenta(
  escrito: string,
  enEnvases: boolean,
  envase: ElEnvase | null,
  presentacion: Presentacion,
  como: ComoSeCompra,
): string {
  if (envase === null || escrito.trim() === '') return '';
  const n = Number(escrito.replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return '';
  if (enEnvases) {
    const total = redondear(n * presentacion.factor);
    const larga =
      como.modo === 'unidades'
        ? enPlural(como.envase)
        : (UNIDAD_LARGA[presentacion.unidadDeUso] ?? presentacion.unidadDeUso);
    return `Son ${comoNumero(total)} ${larga}`;
  }
  const envases = redondear(n / presentacion.factor);
  return envases === 1 ? `Es 1 ${envase.uno}` : `Son ${comoNumero(envases)} ${envase.varios}`;
}

/** Cantidades, no dinero: tres decimales, como lo que se apunta en el libro. */
function redondear(n: number): number {
  return Number(n.toFixed(3));
}

const COMO_NUMERO = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
function comoNumero(n: number): string {
  return COMO_NUMERO.format(n);
}

const COMO_PORCENTAJE = new Intl.NumberFormat('es-ES', {
  style: 'percent',
  maximumFractionDigits: 1,
});
function comoPorcentaje(tipo: number): string {
  return COMO_PORCENTAJE.format(tipo);
}

/** Por peso, suelto, a tanto el kilo: lo más normal, y con lo que se empieza. */
const COMO_DE_ENTRADA: ComoSeCompra = {
  modo: 'peso',
  unidad: 'kg',
  porBulto: null,
  envase: 'Caja',
  contenido: null,
};

/** «la caja» → «de la caja»; «el kg» → «del kg»; «cada tarro» → «de cada tarro». */
function deLo(frase: string): string {
  return frase.startsWith('el ') ? `del ${frase.slice(3)}` : `de ${frase}`;
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * La cuenta, en una línea.
 *
 * Con el precio de la caja escrito, a cuánto sale cada cosa: «Sale a 3,50 € cada tarro · 14,00 €
 * el kg». Con el de cada cosa, lo que cuesta la caja: «La caja sale a 21,00 €». Lo que ya se ha
 * escrito no se repite.
 */
function laCuentaHecha(
  porUnidad: boolean,
  delFormato: Centimos,
  sale: ReturnType<typeof loQueSale>,
  fraseDelFormato: string,
  fraseDeLaUnidad: string | null,
): string {
  const delKilo =
    sale.porKiloOLitro === null
      ? null
      : `${comoDinero(sale.porKiloOLitro.centimos)} el ${sale.porKiloOLitro.unidad === 'kg' ? 'kg' : 'litro'}`;

  if (porUnidad) {
    const caja = `${conMayuscula(fraseDelFormato)} sale a ${comoDinero(delFormato)}`;
    return delKilo === null ? caja : `${caja} · ${delKilo}`;
  }

  const partes = [
    sale.porUnidad === null || fraseDeLaUnidad === null
      ? null
      : `${comoDinero(sale.porUnidad)} ${fraseDeLaUnidad}`,
    delKilo,
  ].filter((parte): parte is string => parte !== null);
  return partes.length === 0
    ? `${conMayuscula(fraseDelFormato)}: ${comoDinero(delFormato)}`
    : `Sale a ${partes.join(' · ')}`;
}

/**
 * Comparar dos nombres de categoría sin acentos ni mayúsculas, con el criterio de
 * `estook.sin_acentos`. Solo sirve para proponer la categoría del catálogo: si acertara distinto que
 * el servidor, lo peor que pasa es que salga sin elegir.
 */
function sinAcentosSimple(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
