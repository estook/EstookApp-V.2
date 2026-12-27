import type { Page } from '@playwright/test';
import { consultasSueltas } from './en-la-app.ts';

/**
 * **Casa Pura, la de la maqueta del plan de Gestión** (0232, `docs/maquetas/el-plan-de-gestion.html`): lo que
 * contesta la API con los mismos números, para comparar cada pantalla con su lámina. La cuenta y el plan son
 * los de verdad; lo de aquí solo pone las cifras.
 */
const HOY = '2026-12-25';

export type ComoEstaElPanel =
  'por_la_manana' | 'puesto' | 'faltan' | 'cargando' | 'falla' | 'sin_fotos';

const parte = (importe: number, vendido: number) => ({
  importe,
  porciento: (importe / vendido) * 100,
});

const unDia = (
  fecha: string,
  vendido: number | null,
  genero = 0,
  personal = 0,
  otros: Record<string, unknown> = {},
) => ({
  fecha,
  como: vendido === null ? 'sin_poner' : 'con_total',
  origen: vendido === null ? null : 'total',
  totalConIva: vendido === null ? null : Math.trunc(vendido * 1.1),
  vendido,
  genero: vendido === null ? null : parte(genero, vendido),
  personal: vendido === null ? null : parte(personal, vendido),
  albaranes: 1,
  quien: 'Lucía',
  corregido: false,
  ...otros,
});

const JUEVES = unDia('2026-12-24', 231000, 71600, 64700);
const LOS_DIAS = [
  JUEVES,
  unDia('2026-12-23', 204000, 77500, 61200, { albaranes: 4 }),
  unDia('2026-12-22', 189000, 58600, 60500),
  unDia('2026-12-21', null, 0, 0, { como: 'no_se_abrio' }),
  unDia('2026-12-20', 342000, 102600, 88900),
  unDia('2026-12-19', 411000, 127400, 106800),
];

/** Lo vendido, el género y el personal de cada caso de las láminas 5, 6 y 9. */
const LAS_SUMAS = {
  por_la_manana: { vendido: 393000, dias: 2, genero: 136100, personal: 121700 },
  puesto: { vendido: 624000, dias: 3, genero: 207700, personal: 186400 },
  mes: { vendido: 6148000, dias: 20, genero: 2028800, personal: 1844400 },
} as const;

function lasCuentas(periodo: string, como: ComoEstaElPanel) {
  const suma =
    LAS_SUMAS[periodo === 'mes' ? 'mes' : como === 'puesto' ? 'puesto' : 'por_la_manana'];
  const faltan =
    como === 'por_la_manana'
      ? ['2026-12-24']
      : como === 'faltan'
        ? ['2026-12-22', '2026-12-23', '2026-12-24']
        : [];
  const deAyer = faltan.length === 0 ? JUEVES : unDia('2026-12-24', null);
  const queda = suma.vendido - suma.genero - suma.personal;
  return {
    periodo,
    hoy: HOY,
    desde: periodo === 'mes' ? '2026-12-01' : '2026-12-21',
    hasta: periodo === 'mes' ? '2026-12-31' : '2026-12-27',
    vendido: suma.vendido,
    diasConTotal: suma.dias,
    genero: { ...parte(suma.genero, suma.vendido), objetivo: 30 },
    personal: { ...parte(suma.personal, suma.vendido), objetivo: 32 },
    queda: parte(queda, suma.vendido),
    sinSueldo: 0,
    ultimos: [unDia(HOY, null), deAyer, LOS_DIAS[1]],
    iva: 0.1,
    dias: LOS_DIAS,
    faltan,
    puedePoner: true,
    empezado: true,
    conTickets: false,
  };
}

const QUE_MIRAR = [
  {
    id: 'precios',
    titulo: 'Han subido 3 precios',
    detalle: 'Pulpo, de 14,20 a 17,90 €/kg. Lo llevan 2 platos de tu carta.',
    boton: 'Ver',
    ir: '/almacen/compras/precios',
  },
  {
    id: 'plato',
    titulo: 'Pulpo a la brasa ya solo deja 4,10 €',
    detalle: 'Antes, 6,35 €. Para dejar lo mismo tendría que costar 2,48 € más.',
    boton: 'Ver el plato',
    ir: '/escandallos/escandallos',
  },
  {
    id: 'contar',
    titulo: 'Hace 11 días que no se cuenta el almacén',
    detalle: 'Sin contar no se sabe cuánto se ha gastado de verdad.',
    boton: 'Contar',
    ir: '/almacen/productos/inventario',
  },
];

const unaPersona = (
  nombre: string,
  rolNombre: string,
  mas: Partial<{ dentro: boolean; desde: string; entraHoyALas: string }>,
) => ({
  personaId: `00000000-0000-4000-8000-0000000000${String(10 + nombre.length + rolNombre.length)}`,
  nombre,
  apellidos: null,
  rolNombre,
  dentro: false,
  desde: null,
  minutos: null,
  metros: null,
  enElLocal: null,
  minutosDeHoy: 0,
  ultimoAccesoEn: null,
  enLinea: false,
  entraHoyALas: null,
  turnoSospechoso: false,
  foto: null,
  ...mas,
});

const unProducto = (id: string, nombre: string, cantidad: number, minimo: number, uso: string) => ({
  id,
  nombre,
  categoria: null,
  categoriaId: null,
  proveedorId: 'p1',
  formato: null,
  unidadDeUso: uso,
  factor: 1,
  pesoVariable: false,
  esEjemplo: false,
  activo: true,
  proveedor: 'Frutas Serrano',
  codigoDeBarras: null,
  categoriaFiscal: 'alimento',
  notas: null,
  cantidad,
  minimo,
  estado: 'bajo',
  consumo: { diario: 0, dias: 0, fiable: false },
  diasDeCobertura: null,
  seAgotaEn: null,
  sugerencia: null,
});

const sube = (
  productoId: string,
  producto: string,
  dePrecioAPrecio: string,
  variacion: string,
) => ({
  productoId,
  producto,
  proveedorId: 'p1',
  proveedor: 'Pescados Gálvez',
  dePrecioAPrecio,
  variacion,
  alMesCentimos: null,
});

const unPlato = (id: string, nombre: string, precio: number, coste: number, deja: number) => ({
  id,
  nombre,
  seccionId: 's1',
  miniatura: null,
  vinculadoA: null,
  alergenos: [],
  picante: 0,
  tieneFicha: true,
  coste: {
    costeCentimos: coste,
    precioCentimos: precio,
    dejaCentimos: deja,
    foodCost: (coste / (coste + deja)) * 100,
    faltanPrecios: 0,
    semaforo: 'verde',
    pierdeEn: [],
  },
});

const elCambio = (id: string, nombre: string, deja: number, dejaba: number, porQue: unknown) => ({
  id,
  nombre,
  antesCentimos: 0,
  ahoraCentimos: 0,
  dejaCentimos: deja,
  dejabaCentimos: dejaba,
  diferenciaCentimos: dejaba - deja,
  foodCostAntes: null,
  foodCostAhora: null,
  porQue,
  cambioLaReceta: false,
  cruza: [],
});

const recuento = (id: string, dia: string) => ({
  id,
  estado: 'cerrado',
  contadoEn: `${dia}T10:00:00Z`,
  fechaOperativa: dia,
});

/** Lo que contesta cada consulta. Las que no están, las contesta la API de verdad. */
function loQueContesta(
  consulta: string,
  parametros: URLSearchParams,
  como: ComoEstaElPanel,
): unknown {
  switch (consulta) {
    case 'las_cuentas':
      return lasCuentas(parametros.get('periodo') ?? 'semana', como);
    case 'la_puesta_en_marcha':
      return { pasos: [], oculta: true };
    case 'que_mirar_hoy':
      return { cosas: QUE_MIRAR };
    case 'lo_de_hoy':
      return { hoy: HOY, cosas: [] };
    case 'fichajes_de_hoy':
      return {
        jornada: HOY,
        horaDelLocal: '11:20',
        dentro: 1,
        fuera: 2,
        gente: [
          unaPersona('Ana', 'Cocina', { dentro: true, desde: '2026-12-25T09:58:00Z' }),
          unaPersona('Pablo', 'Sala', { entraHoyALas: '13:00' }),
          unaPersona('Sara', 'Sala y barra', { entraHoyALas: '20:00' }),
        ],
      };
    case 'compras_de_hoy':
      return {
        hoy: HOY,
        llegan: [
          {
            pedidoId: 'pe1',
            numero: 12,
            proveedor: 'Frutas Serrano',
            llegaEl: HOY,
            llegaCuando: 'hoy',
            atrasado: false,
            lineas: 9,
            importeCentimos: 18460,
          },
        ],
        tocaPedir: [],
        borradores: [],
      };
    case 'almacen_hoy':
      return {
        atencion: [
          unProducto('a1', 'Aceite de oliva', 4000, 10000, 'ml'),
          unProducto('a2', 'Harina', 3000, 8000, 'g'),
          unProducto('a3', 'Vino de la casa', 6, 12, 'ud'),
        ],
        noCuadran: [],
        caducan: [],
        congelados: [],
        sinPrecio: [],
        productos: 40,
        ultimos: [],
      };
    case 'el_inventario':
      return {
        hoy: HOY,
        puedeCerrar: true,
        tocaContar: { productos: [], frase: '' },
        porCerrar: [],
        paraRecontar: [],
        cerrados: [recuento('i2', '2026-12-14'), recuento('i1', '2026-12-07')],
      };
    case 'el_food_cost_real':
      return {
        periodo: 'inventarios',
        desde: '2026-12-07',
        hasta: '2026-12-14',
        hoy: HOY,
        inventarios: { desde: 'i1', hasta: 'i2' },
        habiaCentimos: 312000,
        comprasCentimos: 226000,
        quedaCentimos: 294000,
        traspasosCentimos: 0,
        aparteCentimos: 0,
        consumoRealCentimos: 244000,
        ventasConImpuestoCentimos: 838750,
        ventasSinImpuestoCentimos: 762500,
        tipoDeImpuesto: 0.1,
        real: 32,
        objetivo: 30,
        semaforo: 'ambar',
        diasDelPeriodo: 7,
        faltanDiasDeCaja: 0,
        exacto: true,
        contados: 40,
        productos: 40,
        parteContada: 100,
        soloSusZonas: false,
      };
    case 'comparar_precios':
      return {
        resumen: { subidoAlMesCentimos: 0, ahorroAlMesCentimos: 0 },
        suben: [
          sube('a4', 'Pulpo', '14,20 → 17,90 €/kg', '+26 %'),
          sube('a1', 'Aceite de oliva', '5,10 → 5,75 €/l', '+13 %'),
          sube('a5', 'Limón', '1,60 → 1,75 €/kg', '+9 %'),
        ],
        bajan: [],
        ahorrar: [],
        pactados: [],
      };
    case 'mis_fichas':
      return {
        puedeEditar: true,
        conImportes: true,
        objetivo: 30,
        secciones: [{ id: 's1', nombre: 'Platos' }],
        platos: [
          unPlato('c1', 'Pulpo a la brasa', 1695, 1131, 410),
          unPlato('c2', 'Croquetas de jamón', 950, 205, 659),
          unPlato('c3', 'Arroz del señoret', 1800, 540, 1096),
          unPlato('c4', 'Ensaladilla', 800, 160, 567),
          { ...unPlato('c5', 'Tarta de queso', 600, 0, 0), tieneFicha: false, coste: undefined },
          { ...unPlato('c6', 'Gazpacho', 700, 0, 0), tieneFicha: false, coste: undefined },
        ],
        elaboraciones: [],
        cifras: { platos: 6, sinFicha: 2, conFichaTecnica: 0, foodCostMedio: 29 },
      };
    case 'que_ha_cambiado':
      return {
        dias: 30,
        desde: '2026-11-25',
        objetivo: 30,
        platos: [
          elCambio('c1', 'Pulpo a la brasa', 410, 635, {
            nombre: 'Pulpo',
            centimos: 225,
            dePrecioAPrecio: '14,20 → 17,90 €/kg',
          }),
          elCambio('c2', 'Croquetas de jamón', 659, 671, null),
          elCambio('c4', 'Ensaladilla', 567, 559, null),
        ],
      };
    default:
      return undefined;
  }
}

/** Las fotos del mes gastadas (lámina 8). */
const SIN_FOTOS = {
  habla: true,
  queda: {
    hoy: 0,
    mes: 0,
    delMes: 0,
    gestion: { fotos: { usadas: 120, de: 120 }, preguntas: { usadas: 4, de: 30 } },
  },
  casiSinCreditos: false,
  puedeRellenar: true,
  puedeRevisar: true,
};

export async function conLaMaquetaDeGestion(page: Page, como: ComoEstaElPanel): Promise<void> {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await consultasSueltas(page);
  await page.route('**/v1/consultas/*', async (ruta) => {
    const url = new URL(ruta.request().url());
    const consulta = url.pathname.split('/').at(-1) ?? '';
    const datos =
      como === 'sin_fotos'
        ? consulta === 'fogon_y_yo'
          ? SIN_FOTOS
          : undefined
        : loQueContesta(consulta, url.searchParams, como);
    if (datos === undefined || ruta.request().method() === 'OPTIONS') return ruta.fallback();
    if (consulta === 'las_cuentas' && como === 'cargando') return undefined;
    if (consulta === 'las_cuentas' && como === 'falla') return ruta.abort();
    return ruta.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ datos }),
    });
  });
}
