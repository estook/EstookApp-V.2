import {
  COMO_SE_GUARDA,
  elLimiteDe,
  enGrados,
  esTardeParaAbrir,
  losQueCuentan,
  loQueSeVeEnLaCarta,
  loQueToca,
  type DeDondeSale,
  type EquipoDelAppcc,
  type FreidoraDelAppcc,
  type LoQueHaceElLocal,
  type LoQueSeGuarda,
  type RegistroDelAppcc,
  type ZonaDelAppcc,
} from './appcc.ts';
import { COMO_ES_EL_PROCESO, LA_NORMA_DEL_ACEITE, POLARES_COMO_MUCHO } from './appcc-cocina.ts';
import { diasEntre, masDias, type FechaOperativa } from './tiempo.ts';

/**
 * El APPCC para Sanidad (0236, entrega 3; 0239): los papeles, las instrucciones, el plan escrito en los siete
 * pasos que pide la norma, el repaso del mes y retirar un producto.
 *
 * **El plan escrito no se guarda en trozos**: se calcula de lo que el local ha dicho que hace y de su carta. Lo
 * que se aprueba es una foto entera, y lo que ha cambiado desde entonces sale para que alguien lo mire.
 */

const COMIDAS = 'Real Decreto 1086/2020, artículo 30';
const HIGIENE = 'Real Decreto 1021/2022';
const EUROPEO = 'Reglamento (CE) 852/2004';

// ── Los papeles ──────────────────────────────────────────────────────────────

export const PAPELES_DEL_APPCC = [
  'registro_sanitario',
  'plagas',
  'aceite_usado',
  'termometro',
  'limpieza',
  'anisakis',
  'agua',
  'formacion',
  'formacion_appcc',
  'otro',
] as const;
export type PapelDelAppcc = (typeof PAPELES_DEL_APPCC)[number];

export interface ComoEsElPapel {
  readonly nombre: string;
  /** Lo que se lee cuando todavía no hay ninguno. */
  readonly sinPoner: string;
  /** Cómo se llama a quien lo firma. */
  readonly deQuien: string;
  /** Lo que se puede añadir, con un ejemplo. Nulo: nada. */
  readonly detalle: string | null;
  readonly sale: DeDondeSale;
  readonly norma: string;
  /** Si puede haber varios a la vez: las fichas de limpieza. */
  readonly varios: boolean;
}

export const COMO_ES_EL_PAPEL: Readonly<Record<PapelDelAppcc, ComoEsElPapel>> = {
  registro_sanitario: {
    nombre: 'Registro sanitario',
    sinPoner: 'La comunicación de apertura a tu comunidad',
    deQuien: 'Comunidad autónoma',
    detalle: null,
    sale: 'ley',
    norma: 'Real Decreto 191/2011, artículo 2',
    varios: false,
  },
  plagas: {
    nombre: 'Certificado de plagas',
    sinPoner: 'Solo si viene una empresa a tratar el local',
    deQuien: 'Empresa',
    detalle: null,
    sale: 'ley',
    norma: 'Real Decreto 830/2010',
    varios: false,
  },
  aceite_usado: {
    nombre: 'Recogida del aceite usado',
    sinPoner: 'El papel de quien se lleva el aceite',
    deQuien: 'Empresa',
    detalle: '40 litros',
    sale: 'ley',
    norma: 'Ley 7/2022, artículo 20',
    varios: false,
  },
  termometro: {
    nombre: 'Calibración del termómetro',
    sinPoner: 'Una vez al año, con agua y hielo: marca 0 °C',
    deQuien: 'Quién lo ha comprobado',
    detalle: 'Con agua y hielo',
    sale: 'guia',
    norma: 'Guía del sector de la Comunitat Valenciana',
    varios: false,
  },
  limpieza: {
    nombre: 'Fichas de limpieza',
    sinPoner: 'La ficha de cada producto, la da quien lo vende',
    deQuien: 'Producto',
    detalle: null,
    sale: 'consejo',
    norma: 'Para saber qué hacer si alguien se quema o lo traga',
    varios: true,
  },
  anisakis: {
    nombre: 'Pescado congelado contra anisakis',
    sinPoner: 'El papel del proveedor de que viene congelado',
    deQuien: 'Proveedor',
    detalle: null,
    sale: 'ley',
    norma: `${HIGIENE}, artículo 8`,
    varios: false,
  },
  agua: {
    nombre: 'Agua',
    sinPoner: 'De la red, vale el último recibo',
    deQuien: 'Compañía',
    detalle: null,
    sale: 'guia',
    norma: 'Guía del sector de la Comunitat Valenciana',
    varios: false,
  },
  formacion: {
    nombre: 'Formación en higiene',
    sinPoner: 'Falta',
    deQuien: 'Quién la ha dado',
    detalle: null,
    sale: 'ley',
    norma: `${EUROPEO}, anexo II, capítulo XII`,
    varios: true,
  },
  formacion_appcc: {
    nombre: 'Formación en APPCC',
    sinPoner: 'Para quien lleva el plan',
    deQuien: 'Quién la ha dado',
    detalle: null,
    sale: 'ley',
    norma: `${EUROPEO}, anexo II, capítulo XII`,
    varios: true,
  },
  otro: {
    nombre: 'Otro papel',
    sinPoner: 'Lo que quieras tener a mano',
    deQuien: 'De qué es',
    detalle: null,
    sale: 'local',
    norma: 'Lo guarda el local',
    varios: true,
  },
};

/** Los del local que salen siempre en la lista, estén o no. Los demás, cuando hay alguno. */
export function losPapelesQueSalen(local: {
  readonly hace: readonly string[];
  readonly freidoras: number;
  readonly apuntaTemperaturas: boolean;
}): readonly PapelDelAppcc[] {
  return [
    'registro_sanitario',
    'plagas',
    ...(local.freidoras > 0 || local.hace.includes('freir') ? (['aceite_usado'] as const) : []),
    'termometro',
    'limpieza',
    ...(local.hace.includes('pescado_crudo') ? (['anisakis'] as const) : []),
    'agua',
  ];
}

/** Con cuántos días se avisa de lo que caduca de verdad. Consejo nuestro. */
export const DIAS_ANTES_DE_QUE_CADUQUE = 30;

/** El termómetro no caduca: se comprueba una vez al año. Lo demás, solo si su papel trae fecha. */
export function cuandoToca(
  papel: PapelDelAppcc,
  fecha: FechaOperativa,
  caducaEl: FechaOperativa | null,
): FechaOperativa | null {
  if (caducaEl !== null) return caducaEl;
  return papel === 'termometro' ? masDias(fecha, 365) : null;
}

export type ComoEstaElPapel =
  | { readonly como: 'al_dia' }
  /** Le quedan pocos días. */
  | { readonly como: 'caduca'; readonly dias: number }
  | { readonly como: 'caducado'; readonly dias: number }
  /** La ley lo pide, y no está. */
  | { readonly como: 'falta' }
  /** No está, y puede que no haga falta: no se dice en rojo. */
  | { readonly como: 'sin_poner' };

/**
 * Cómo está un papel. **Solo sale «Falta» lo que la ley pide y Estook sabe que hace falta**: sin saber si alguien
 * trata las plagas, su certificado sale «Sin poner» y no en rojo.
 */
export function comoEstaElPapel(
  papel: PapelDelAppcc,
  ultimo: { readonly fecha: FechaOperativa; readonly caducaEl: FechaOperativa | null } | null,
  hoy: FechaOperativa,
): ComoEstaElPapel {
  if (ultimo === null) {
    return papel === 'registro_sanitario' ||
      papel === 'aceite_usado' ||
      papel === 'anisakis' ||
      papel === 'formacion'
      ? { como: 'falta' }
      : { como: 'sin_poner' };
  }
  const toca = cuandoToca(papel, ultimo.fecha, ultimo.caducaEl);
  if (toca === null) return { como: 'al_dia' };
  const dias = diasEntre(hoy, toca);
  if (dias < 0) return { como: 'caducado', dias: -dias };
  return dias <= DIAS_ANTES_DE_QUE_CADUQUE ? { como: 'caduca', dias } : { como: 'al_dia' };
}

// ── Las instrucciones para el equipo ─────────────────────────────────────────

export const INSTRUCCIONES_DEL_APPCC = [
  'lavarse_las_manos',
  'crudo_y_cocinado',
  'un_cliente_con_alergia',
] as const;
export type InstruccionDelAppcc = (typeof INSTRUCCIONES_DEL_APPCC)[number];

export type DibujoDeLaInstruccion =
  'reloj' | 'gotas' | 'no' | 'enfermo' | 'frio' | 'tabla' | 'limpio' | 'alergeno' | 'hablar';

export interface UnaInstruccion {
  readonly nombre: string;
  readonly segundos: number;
  readonly norma: string;
  readonly pasos: readonly {
    readonly dibujo: DibujoDeLaInstruccion;
    readonly titulo: string;
    readonly texto: string;
  }[];
}

export const LAS_INSTRUCCIONES: Readonly<Record<InstruccionDelAppcc, UnaInstruccion>> = {
  lavarse_las_manos: {
    nombre: 'Lavarse las manos',
    segundos: 20,
    norma: `${EUROPEO}, anexo II, capítulo VIII`,
    pasos: [
      {
        dibujo: 'reloj',
        titulo: 'Cuándo',
        texto: 'Al empezar, después del baño, de tocar crudo, basura o dinero',
      },
      {
        dibujo: 'gotas',
        titulo: 'Cómo',
        texto: 'Agua caliente y jabón, entre los dedos y las uñas',
      },
      {
        dibujo: 'no',
        titulo: 'Con una herida',
        texto: 'Tapada y con guante. Si está infectada, no se toca comida',
      },
      {
        dibujo: 'enfermo',
        titulo: 'Vómitos o diarrea',
        texto: 'Se avisa al encargado y no se toca comida',
      },
    ],
  },
  crudo_y_cocinado: {
    nombre: 'Crudo y cocinado, separados',
    segundos: 20,
    norma: `${EUROPEO}, anexo II, capítulo IX`,
    pasos: [
      {
        dibujo: 'frio',
        titulo: 'En la nevera',
        texto: 'Lo crudo, abajo y tapado. Lo ya cocinado, arriba',
      },
      {
        dibujo: 'tabla',
        titulo: 'En la mesa',
        texto: 'Una tabla y un cuchillo para lo crudo, y otros para lo demás',
      },
      {
        dibujo: 'limpio',
        titulo: 'Si solo hay una tabla',
        texto: 'Se lava y se desinfecta entre una cosa y la otra',
      },
      {
        dibujo: 'gotas',
        titulo: 'Las manos',
        texto: 'Se lavan después de tocar carne, pescado o huevo crudos',
      },
    ],
  },
  un_cliente_con_alergia: {
    nombre: 'Un cliente con alergia',
    segundos: 25,
    norma: 'Real Decreto 126/2015, artículo 6',
    pasos: [
      {
        dibujo: 'alergeno',
        titulo: 'Se mira, no se adivina',
        texto: 'Lo que lleva cada plato está en Alérgenos',
      },
      {
        dibujo: 'hablar',
        titulo: 'Se avisa a la cocina',
        texto: 'De palabra y en la comanda, antes de empezar el plato',
      },
      {
        dibujo: 'limpio',
        titulo: 'Con todo limpio',
        texto: 'Tabla, cuchillo, plancha y manos recién lavados',
      },
      {
        dibujo: 'no',
        titulo: 'Si no se está seguro',
        texto: 'Se le dice al cliente. No se le sirve por si acaso',
      },
    ],
  },
};

// ── El plan escrito · 1 · los peligros ───────────────────────────────────────

export const PELIGROS_DEL_APPCC = [
  'anisakis',
  'huevo',
  'frio',
  'enfriar',
  'recalentar',
  'alergenos',
  'acrilamida',
  'aceite',
] as const;
export type PeligroDelAppcc = (typeof PELIGROS_DEL_APPCC)[number];

/** De qué color va cada línea: los mismos tipos que en Hoy. */
export type DibujoDelPlan =
  | 'pescado'
  | 'huevo'
  | 'frio'
  | 'calor'
  | 'alergeno'
  | 'aceite'
  | 'helado'
  | 'papel'
  | 'limpio'
  | 'plaga'
  | 'genero'
  | 'mal'
  | 'sanidad'
  | 'etiqueta';

export interface LineaDelPlan {
  readonly clave: string;
  readonly dibujo: DibujoDelPlan;
  readonly titulo: string;
  readonly debajo: string;
  /** Lo que se hace, en corto: «Congelado antes». */
  readonly como: string | null;
  readonly sale: DeDondeSale;
  readonly norma: string;
}

export interface LoQueSabeElPlan {
  readonly hace: readonly string[];
  readonly apuntaTemperaturas: boolean;
  readonly equipos: readonly {
    readonly nombre: string;
    readonly guarda: readonly LoQueSeGuarda[];
    readonly limite: number;
    readonly motivo: string | null;
  }[];
  readonly zonas: readonly {
    readonly nombre: string;
    readonly conQue: string | null;
    readonly cada: 'dia' | 'semana' | 'mes';
  }[];
  readonly freidoras: readonly { readonly nombre: string }[];
  /** Los de la carta de hoy. */
  readonly platos: readonly string[];
  /** Lo que se hace y se guarda: «Fondo de pescado», «Mayonesa». */
  readonly elaboraciones: readonly string[];
  /** Lo que alguien ha dicho que no es así: «Tartar de tomate», que no lleva pescado. */
  readonly noLlevan: readonly { readonly plato: string; readonly peligro: PeligroDelAppcc }[];
}

export interface UnPeligro {
  readonly peligro: PeligroDelAppcc;
  readonly platos: readonly string[];
}

const sinAcentos = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Los que trae un plato por su nombre. **Se propone**: quien aprueba el plan dice si es así. */
function losPeligrosDelPlato(nombre: string): readonly PeligroDelAppcc[] {
  const hace = loQueSeVeEnLaCarta([nombre]);
  return [
    ...(hace.includes('pescado_crudo') ? (['anisakis'] as const) : []),
    ...(hace.includes('huevo') ? (['huevo'] as const) : []),
    ...(hace.includes('freir') && /patata|brava/.test(sinAcentos(nombre))
      ? (['acrilamida'] as const)
      : []),
    ...(hace.includes('freir') ? (['aceite'] as const) : []),
  ];
}

const LO_QUE_LO_TRAE: Readonly<Partial<Record<PeligroDelAppcc, LoQueHaceElLocal>>> = {
  anisakis: 'pescado_crudo',
  huevo: 'huevo',
  aceite: 'freir',
  enfriar: 'cocinar_para_otro_dia',
  recalentar: 'cocinar_para_otro_dia',
};

/** Los peligros del local: los de lo que dice que hace, y los de los platos de su carta. */
export function losPeligros(plan: LoQueSabeElPlan): readonly UnPeligro[] {
  const quitado = new Set(plan.noLlevan.map((n) => `${n.peligro}·${n.plato}`));
  return PELIGROS_DEL_APPCC.flatMap((peligro): UnPeligro[] => {
    const deUnDiaParaOtro = peligro === 'enfriar' || peligro === 'recalentar';
    const platos = deUnDiaParaOtro
      ? plan.elaboraciones
      : [...new Set([...plan.platos, ...plan.elaboraciones])].filter(
          (p) => losPeligrosDelPlato(p).includes(peligro) && !quitado.has(`${peligro}·${p}`),
        );
    const porque = LO_QUE_LO_TRAE[peligro];
    const siempre =
      peligro === 'alergenos' || (peligro === 'frio' && plan.equipos.length > 0)
        ? true
        : porque !== undefined && plan.hace.includes(porque);
    return siempre || (platos.length > 0 && !deUnDiaParaOtro) ? [{ peligro, platos }] : [];
  });
}

const DE_CADA_PELIGRO: Readonly<
  Record<PeligroDelAppcc, Omit<LineaDelPlan, 'clave' | 'debajo'> & { readonly debajo: string }>
> = {
  anisakis: {
    dibujo: 'pescado',
    titulo: 'Anisakis en el pescado crudo',
    debajo: 'Lo que se sirve crudo, en vinagre o poco hecho',
    como: 'Congelado antes',
    sale: 'ley',
    norma: `${HIGIENE}, artículo 8`,
  },
  huevo: {
    dibujo: 'huevo',
    titulo: 'Salmonela en el huevo',
    debajo: 'Lo que lleva huevo crudo o poco hecho',
    como: '70 °C o huevo pasteurizado',
    sale: 'ley',
    norma: `${HIGIENE}, artículo 9`,
  },
  frio: {
    dibujo: 'frio',
    titulo: 'Bacterias en lo que se guarda',
    debajo: 'Lo que está en las neveras y los congeladores',
    como: 'Cada nevera, en su temperatura',
    sale: 'ley',
    norma: `${HIGIENE}, artículo 4, y ${COMIDAS}`,
  },
  enfriar: {
    dibujo: 'calor',
    titulo: 'Bacterias al enfriar despacio',
    debajo: 'Lo que se cocina para otro día',
    como: 'A 10 °C en 2 horas',
    sale: 'ley',
    norma: COMIDAS,
  },
  recalentar: {
    dibujo: 'calor',
    titulo: 'Bacterias al recalentar poco',
    debajo: 'Lo que sale de la nevera para servirse caliente',
    como: 'A 74 °C en 1 hora',
    sale: 'ley',
    norma: COMIDAS,
  },
  alergenos: {
    dibujo: 'alergeno',
    titulo: 'Alérgenos cruzados',
    debajo: 'Tablas, utensilios y freidora',
    como: 'Limpiar entre uno y otro',
    sale: 'ley',
    norma: `${EUROPEO}, anexo II, capítulo IX`,
  },
  acrilamida: {
    dibujo: 'aceite',
    titulo: 'Acrilamida al freír',
    debajo: 'Patatas fritas',
    como: 'Menos de 175 °C',
    sale: 'ley',
    norma: 'Reglamento (UE) 2017/2158, anexo II',
  },
  aceite: {
    dibujo: 'aceite',
    titulo: 'Aceite muy usado',
    debajo: 'Lo que se fríe',
    como: `Menos del ${String(POLARES_COMO_MUCHO)} % de compuestos polares`,
    sale: 'ley',
    norma: LA_NORMA_DEL_ACEITE,
  },
};

const unosCuantos = (platos: readonly string[]) =>
  platos.length <= 3
    ? platos.join(' · ')
    : `${platos.slice(0, 2).join(' · ')} y ${String(platos.length - 2)} más`;

// ── Los siete pasos ──────────────────────────────────────────────────────────

export const LOS_SIETE_PASOS = [
  'peligros',
  'puntos',
  'limites',
  'vigilancia',
  'si_falla',
  'verificacion',
  'registros',
] as const;
export type PasoDelPlan = (typeof LOS_SIETE_PASOS)[number];

export const NOMBRE_DEL_PASO: Readonly<Record<PasoDelPlan, readonly [string, string]>> = {
  peligros: ['Peligros', 'Sacados de lo que se cocina y de cómo se trabaja'],
  puntos: ['Puntos críticos', 'Donde, si se falla, ya no se arregla después'],
  limites: ['Límites', 'El número que separa lo que está bien de lo que no'],
  vigilancia: ['Vigilancia', 'Qué se mira, cuándo y cómo'],
  si_falla: ['Qué hacer si falla', 'Lo que se hace con el equipo y con la comida'],
  verificacion: ['Verificación', 'Cómo se sabe que el plan funciona'],
  registros: ['Registros', 'Lo que queda apuntado, y cuánto se guarda'],
};

export type ElPlanEscrito = Readonly<Record<PasoDelPlan, readonly LineaDelPlan[]>>;

const CADA_CUANTO_SE_LIMPIA = {
  dia: 'Cada día',
  semana: 'Cada semana',
  mes: 'Cada mes',
} as const;

/** El plan entero, en los siete pasos del artículo 5 del Reglamento 852/2004. */
export function elPlanEscrito(plan: LoQueSabeElPlan): ElPlanEscrito {
  const peligros = losPeligros(plan);
  const hay = new Set(peligros.map((p) => p.peligro));
  const enfria = COMO_ES_EL_PROCESO.enfriar;
  const recalienta = COMO_ES_EL_PROCESO.recalentar;
  const anisakis = COMO_ES_EL_PROCESO.anisakis;
  const linea = (
    clave: string,
    dibujo: DibujoDelPlan,
    titulo: string,
    debajo: string,
    como: string | null,
    sale: DeDondeSale,
    norma: string,
  ): LineaDelPlan => ({ clave, dibujo, titulo, debajo, como, sale, norma });
  const si = (condicion: boolean, ...lineas: readonly LineaDelPlan[]) => (condicion ? lineas : []);

  return {
    peligros: peligros.map(({ peligro, platos }) => ({
      ...DE_CADA_PELIGRO[peligro],
      clave: peligro,
      debajo: platos.length === 0 ? DE_CADA_PELIGRO[peligro].debajo : unosCuantos(platos),
    })),

    puntos: [
      ...si(
        hay.has('frio'),
        linea(
          'frio',
          'frio',
          'Guardar en frío',
          plan.equipos.map((e) => e.nombre).join(' · '),
          'Al abrir, cada día',
          'ley',
          `${HIGIENE}, artículo 4, y ${COMIDAS}`,
        ),
      ),
      ...si(
        hay.has('enfriar'),
        linea(
          'enfriar',
          'calor',
          'Enfriar lo cocinado',
          'Cada vez que se guarda algo para otro día',
          enfria.enCorto,
          'ley',
          enfria.norma,
        ),
        linea(
          'recalentar',
          'calor',
          'Recalentar',
          'Cada vez que se sirve caliente algo guardado',
          recalienta.enCorto,
          'ley',
          recalienta.norma,
        ),
      ),
      ...si(
        hay.has('anisakis'),
        linea(
          'anisakis',
          'helado',
          'Congelar el pescado que va crudo',
          'Lo congela el proveedor, con su papel, o el local',
          anisakis.enCorto,
          'ley',
          anisakis.norma,
        ),
      ),
      ...si(
        hay.has('huevo'),
        linea(
          'huevo',
          'huevo',
          'Cocinar el huevo',
          'Si no llega a esa temperatura, huevo pasteurizado',
          '70 °C, 2 segundos',
          'ley',
          `${HIGIENE}, artículo 9`,
        ),
      ),
    ],

    limites: [
      ...plan.equipos.map((e, i): LineaDelPlan => {
        const ley = elLimiteDe(e.guarda);
        const guarda = e.guarda.map((g) => COMO_SE_GUARDA[g].nombre).join(' · ');
        return linea(
          `equipo-${String(i)}`,
          e.limite <= -10 ? 'helado' : 'frio',
          e.nombre,
          e.motivo === null ? guarda || 'Bebidas' : `${guarda} · ${e.motivo}`,
          `${enGrados(e.limite)} o menos`,
          ley === null || e.limite !== ley.maximo ? 'local' : 'ley',
          ley?.norma ?? 'La ley no pone un número para lo que guarda',
        );
      }),
      ...si(
        hay.has('enfriar'),
        linea('enfriar', 'calor', 'Enfriar', 'En el centro', enfria.enCorto, 'ley', enfria.norma),
        linea(
          'recalentar',
          'calor',
          'Recalentar',
          'En el centro, 15 segundos',
          recalienta.enCorto,
          'ley',
          recalienta.norma,
        ),
        linea(
          'caliente',
          'calor',
          'Comida caliente esperando',
          'En la mesa caliente o el baño maría',
          '63 °C o más',
          'ley',
          COMIDAS,
        ),
      ),
      ...si(
        hay.has('anisakis'),
        linea(
          'anisakis',
          'helado',
          'Pescado que va crudo',
          'Todo el pescado, el tiempo entero',
          anisakis.enCorto,
          'ley',
          anisakis.norma,
        ),
      ),
      ...si(
        hay.has('huevo'),
        linea(
          'huevo',
          'huevo',
          'Lo hecho con huevo crudo',
          'Mayonesa, alioli y parecidos',
          '24 horas, a 8 °C o menos',
          'ley',
          `${HIGIENE}, artículo 9`,
        ),
      ),
      ...si(
        hay.has('aceite'),
        linea(
          'aceite',
          'aceite',
          'Aceite de la freidora',
          'Se mide con una tira',
          `${String(POLARES_COMO_MUCHO)} % de compuestos polares`,
          'ley',
          LA_NORMA_DEL_ACEITE,
        ),
      ),
      ...si(
        hay.has('acrilamida'),
        linea(
          'acrilamida',
          'aceite',
          'Freír patatas',
          'Hasta un dorado claro',
          'Menos de 175 °C',
          'ley',
          'Reglamento (UE) 2017/2158, anexo II',
        ),
      ),
    ],

    vigilancia: [
      ...si(
        plan.equipos.length > 0,
        linea(
          'temperaturas',
          'frio',
          'Temperatura de cada equipo',
          plan.apuntaTemperaturas
            ? 'Se apunta el número que marca'
            : 'Se mira y se apunta solo lo que no está bien',
          'Al abrir, cada día',
          'consejo',
          'La ley pide vigilarla; cada cuánto lo pone el plan',
        ),
      ),
      linea(
        'vistazo',
        'limpio',
        'Limpieza y plagas',
        'Todo limpio, con jabón y papel, y sin señales de plagas',
        'Al abrir, cada día',
        'ley',
        `${EUROPEO}, anexo II`,
      ),
      linea(
        'genero',
        'genero',
        'Lo que llega',
        'Temperatura, envases y fecha de caducidad',
        'En cada pedido',
        'ley',
        `${EUROPEO}, anexo II, capítulo IX`,
      ),
      ...si(
        hay.has('enfriar'),
        linea(
          'procesos',
          'calor',
          'Enfriar y recalentar',
          'Se apunta al empezar y al medir',
          'Cada vez que se hace',
          'ley',
          COMIDAS,
        ),
      ),
      ...si(
        plan.freidoras.length > 0,
        linea(
          'aceite',
          'aceite',
          'El aceite',
          plan.freidoras.map((f) => f.nombre).join(' · '),
          'Cada día que se fríe',
          'consejo',
          'La ley pone el máximo, no cada cuánto se mira',
        ),
      ),
      ...plan.zonas.map((z, i) =>
        linea(
          `zona-${String(i)}`,
          'limpio',
          z.nombre,
          z.conQue ?? 'Con el producto de limpieza',
          CADA_CUANTO_SE_LIMPIA[z.cada],
          'local',
          'Cada cuánto lo pone el local',
        ),
      ),
    ],

    si_falla: [
      ...si(
        plan.equipos.length > 0,
        linea(
          'equipo',
          'frio',
          'Una nevera fuera de su temperatura',
          'Se mira la puerta y el motor. La comida se pasa a otra, se cocina o se tira',
          'Se vuelve a medir',
          'ley',
          `${EUROPEO}, artículo 5`,
        ),
      ),
      ...si(
        hay.has('enfriar'),
        linea(
          'proceso',
          'calor',
          'No se enfría o no se calienta a tiempo',
          'Se tira. Lo recalentado que sobra también',
          'No se guarda',
          'ley',
          COMIDAS,
        ),
      ),
      linea(
        'genero',
        'genero',
        'El género llega mal',
        'Se devuelve o se aparta con una etiqueta',
        'No se usa',
        'ley',
        `${EUROPEO}, anexo II, capítulo IX`,
      ),
      ...si(
        hay.has('aceite'),
        linea(
          'aceite',
          'aceite',
          `El aceite pasa del ${String(POLARES_COMO_MUCHO)} %`,
          'El usado, a quien lo recoge',
          'Se cambia',
          'ley',
          LA_NORMA_DEL_ACEITE,
        ),
      ),
      linea(
        'plagas',
        'plaga',
        'Hay señales de plagas',
        'Se tira lo tocado, se limpia y se llama a una empresa registrada',
        'Se guarda su certificado',
        'ley',
        'Real Decreto 830/2010',
      ),
      linea(
        'retirada',
        'mal',
        'Un alimento no es seguro',
        'Fuera de la carta, apartado y, si se ha servido, aviso a Sanidad',
        'Paso a paso, en Historial',
        'ley',
        'Reglamento (CE) 178/2002, artículo 19',
      ),
    ],

    verificacion: [
      linea(
        'repaso',
        'sanidad',
        'El repaso del mes',
        'Qué se ha hecho, qué ha fallado y qué se repite',
        'Una vez al mes',
        'consejo',
        'Lo pide alguna guía oficial, como la del País Vasco',
      ),
      linea(
        'termometro',
        'frio',
        'Comprobar el termómetro',
        'Con agua y hielo tiene que marcar 0 °C',
        'Una vez al año',
        'guia',
        'Guía del sector de la Comunitat Valenciana',
      ),
      linea(
        'plan',
        'papel',
        'Revisar este plan',
        'Al cambiar la carta, un equipo o la forma de trabajar',
        'Cuando algo cambia',
        'ley',
        `${EUROPEO}, artículo 5`,
      ),
    ],

    registros: [
      linea(
        'controles',
        'sanidad',
        'Los controles de cada día',
        'Con su hora, quién los hizo y lo que marcaba',
        '2 años',
        'consejo',
        'La ley dice «un período adecuado», sin un número',
      ),
      linea(
        'problemas',
        'mal',
        'Los problemas y qué se hizo',
        'No se borran ni se cambian',
        '2 años',
        'consejo',
        'Es lo que pide Andalucía',
      ),
      ...si(
        hay.has('enfriar') || plan.hace.includes('congelar'),
        linea(
          'etiquetas',
          'etiqueta',
          'Las etiquetas de lo preparado',
          'Qué es, cuándo se hizo, hasta cuándo vale y de qué lotes',
          '2 años',
          'consejo',
          'La ley pide la fecha de lo congelado y de lo hecho con huevo',
        ),
      ),
      linea(
        'papeles',
        'papel',
        'Los papeles y la formación',
        'Con su fecha y el fichero',
        'Mientras valgan',
        'ley',
        `${EUROPEO}, artículo 5`,
      ),
    ],
  };
}

// ── Lo que ha cambiado desde que se aprobó ───────────────────────────────────

export interface UnCambioDelPlan {
  readonly plato: string;
  readonly peligros: readonly PeligroDelAppcc[];
}

/** Cada plato nuevo con esto se mira. De lo demás (freír, enfriar), solo la primera vez que pasa en el local. */
const SE_MIRA_CADA_PLATO: readonly PeligroDelAppcc[] = ['anisakis', 'huevo'];

/**
 * Los platos que traen un peligro que el plan aprobado no conocía de ellos. **Un plato que se quita no pide
 * nada**: el plan sigue valiendo. `null` de aprobado: el plan se aprobó antes de tener peligros escritos.
 */
export function loQueHaCambiadoEnElPlan(
  aprobado: readonly UnPeligro[] | null,
  ahora: readonly UnPeligro[],
): readonly UnCambioDelPlan[] {
  if (aprobado === null) return [];
  const sabia = new Set(aprobado.flatMap((a) => a.platos.map((p) => `${a.peligro}·${p}`)));
  const conocidos = new Set(aprobado.map((a) => a.peligro));
  const porPlato = new Map<string, PeligroDelAppcc[]>();
  for (const { peligro, platos } of ahora) {
    if (conocidos.has(peligro) && !SE_MIRA_CADA_PLATO.includes(peligro)) continue;
    for (const plato of platos) {
      if (sabia.has(`${peligro}·${plato}`)) continue;
      const suyos = porPlato.get(plato);
      if (suyos === undefined) porPlato.set(plato, [peligro]);
      else suyos.push(peligro);
    }
  }
  return [...porPlato].map(([plato, peligros]) => ({ plato, peligros }));
}

/** Lo que trae cada peligro, para la pantalla del cambio: «Lleva pescado crudo». */
export const LO_QUE_LLEVA_EL_PLATO: Readonly<Record<PeligroDelAppcc, string>> = {
  anisakis: 'lleva pescado crudo',
  huevo: 'lleva huevo poco hecho',
  frio: 'se guarda en frío',
  enfriar: 'se cocina para otro día',
  recalentar: 'se recalienta',
  alergenos: 'lleva alérgenos',
  acrilamida: 'son patatas fritas',
  aceite: 'se fríe',
};

export interface LoQueSePideAhora {
  readonly dibujo: DibujoDelPlan;
  readonly titulo: string;
  readonly debajo: string;
}

/** Lo que cambia en el plan por ese peligro, dicho para quien lo aprueba. */
export const LO_QUE_PIDE_EL_PELIGRO: Readonly<
  Partial<Record<PeligroDelAppcc, readonly LoQueSePideAhora[]>>
> = {
  anisakis: [
    { dibujo: 'pescado', titulo: 'Peligro: anisakis', debajo: 'En todo el pescado que va crudo' },
    {
      dibujo: 'helado',
      titulo: 'Comprarlo congelado',
      debajo: 'O congelarlo a –20 °C, 24 horas',
    },
    {
      dibujo: 'papel',
      titulo: 'Pedir el papel al proveedor',
      debajo: 'Y guardarlo en Papeles',
    },
    {
      dibujo: 'alergeno',
      titulo: 'Avisar al cliente',
      debajo: 'En la carta o en un cartel: «congelado antes»',
    },
  ],
  huevo: [
    { dibujo: 'huevo', titulo: 'Peligro: salmonela', debajo: 'En el huevo crudo o poco hecho' },
    {
      dibujo: 'calor',
      titulo: 'Que llegue a 70 °C',
      debajo: 'Si no llega, huevo pasteurizado',
    },
    {
      dibujo: 'etiqueta',
      titulo: 'Si se guarda, 24 horas',
      debajo: 'A 8 °C o menos, y con su etiqueta',
    },
  ],
  acrilamida: [
    { dibujo: 'aceite', titulo: 'Peligro: acrilamida', debajo: 'Sale al freír demasiado' },
    {
      dibujo: 'calor',
      titulo: 'A menos de 175 °C',
      debajo: 'Y sacarlas con un dorado claro',
    },
  ],
  aceite: [
    {
      dibujo: 'aceite',
      titulo: 'Peligro: aceite muy usado',
      debajo: 'Se mira cada día que se fríe',
    },
    {
      dibujo: 'papel',
      titulo: 'El usado, a quien lo recoge',
      debajo: 'Y su papel, guardado en Papeles',
    },
  ],
};

/** La norma de un peligro, para enseñarla debajo. */
export const laNormaDelPeligro = (peligro: PeligroDelAppcc) => DE_CADA_PELIGRO[peligro].norma;

/** Lo que el local pasa a hacer al aprobar esos cambios: así salen sus controles en Hoy. */
export function loQuePasaAHacer(
  hace: readonly string[],
  cambios: readonly UnCambioDelPlan[],
): readonly string[] {
  const nuevos = cambios.flatMap((c) =>
    c.peligros.flatMap((p) => {
      const que = LO_QUE_LO_TRAE[p];
      return que === undefined ? [] : [que];
    }),
  );
  return [...new Set([...hace, ...nuevos])];
}

// ── El repaso del mes ────────────────────────────────────────────────────────

export interface Cumplido {
  readonly hechas: number;
  readonly tocaban: number;
}

/** El tanto por ciento, sin redondear hacia arriba: 99,9 no es 100. Nulo si no tocaba nada. */
export const elPorCientoDelAppcc = ({ hechas, tocaban }: Cumplido): number | null =>
  tocaban === 0 ? null : Math.trunc((hechas / tocaban) * 100);

export interface LoQueSeHizoEnElMes {
  readonly temperaturas: Cumplido;
  readonly limpieza: Cumplido;
}

/** De los días que se abrió, cuántas temperaturas y cuántas limpiezas se hicieron el día que tocaban. */
export function loQueSeHizo(
  plan: {
    readonly equipos: readonly EquipoDelAppcc[];
    readonly zonas: readonly ZonaDelAppcc[];
    readonly freidoras?: readonly FreidoraDelAppcc[];
  },
  dias: readonly FechaOperativa[],
  registros: readonly RegistroDelAppcc[],
): LoQueSeHizoEnElMes {
  const cuentan = losQueCuentan(registros);
  let medidos = 0;
  let porMedir = 0;
  let limpias = 0;
  let porLimpiar = 0;
  for (const dia of dias) {
    const deEseDia = cuentan.filter((r) => r.dia === dia);
    for (const t of loQueToca(plan, dia, registros, true)) {
      if (t.tipo === 'temperaturas') {
        porMedir += t.equipos.length;
        medidos += t.equipos.filter((id) =>
          deEseDia.some((r) => r.que === 'temperatura' && r.equipoId === id),
        ).length;
      } else if (t.tipo === 'limpieza' || t.tipo === 'vistazo') {
        porLimpiar += 1;
        if (t.hecha) limpias += 1;
      }
    }
  }
  return {
    temperaturas: { hechas: medidos, tocaban: porMedir },
    limpieza: { hechas: limpias, tocaban: porLimpiar },
  };
}

export type QueHayQueMirar =
  | {
      readonly que: 'equipo';
      readonly nombre: string;
      readonly veces: number;
      readonly desde: string;
    }
  | { readonly que: 'sin_registrar'; readonly dias: number }
  | { readonly que: 'zona'; readonly nombre: string; readonly veces: number }
  | { readonly que: 'sin_revisar'; readonly pedidos: number }
  | { readonly que: 'abiertos'; readonly cuantos: number };

const EN_LETRA = [
  'cero',
  'una',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
];

/** Desde qué parte de lo hecho se dice que el mes va bien. Consejo nuestro. */
export const VA_BIEN_DESDE = 85;

/** «Va bien, con dos cosas que mirar», «Falta bastante por apuntar». */
export function comoVaElMes(
  porcentajes: readonly (number | null)[],
  cosas: number,
): { readonly bien: boolean; readonly frase: string } {
  const sabidos = porcentajes.filter((p): p is number => p !== null);
  if (sabidos.length === 0) return { bien: true, frase: 'Todavía no hay nada que repasar' };
  if (sabidos.some((p) => p < VA_BIEN_DESDE)) {
    return { bien: false, frase: 'Falta bastante por apuntar' };
  }
  if (cosas === 0) return { bien: true, frase: 'Va bien, y nada que mirar' };
  return {
    bien: true,
    frase: `Va bien, con ${EN_LETRA[cosas] ?? String(cosas)} ${cosas === 1 ? 'cosa' : 'cosas'} que mirar`,
  };
}

// ── Han retirado un producto ─────────────────────────────────────────────────

export const PASOS_DE_LA_RETIRADA = [
  'venta',
  'apartar',
  'sanidad',
  'destino',
  'expediente',
] as const;
export type PasoDeLaRetirada = (typeof PASOS_DE_LA_RETIRADA)[number];

export const NOMBRE_DEL_PASO_DE_LA_RETIRADA: Readonly<Record<PasoDeLaRetirada, string>> = {
  venta: 'Quitarlo de la venta',
  apartar: 'Apartar lo que queda',
  sanidad: 'Avisar a Sanidad',
  destino: 'Devolver o destruir',
  expediente: 'Guardar el expediente',
};

export const QUIEN_AVISA_DE_LA_RETIRADA = ['proveedor', 'sanidad', 'nuestro'] as const;
export type QuienAvisaDeLaRetirada = (typeof QUIEN_AVISA_DE_LA_RETIRADA)[number];

export const NOMBRE_DE_QUIEN_AVISA: Readonly<Record<QuienAvisaDeLaRetirada, string>> = {
  proveedor: 'El proveedor',
  sanidad: 'Sanidad',
  nuestro: 'Lo ha visto el equipo',
};

export const LA_NORMA_DE_LA_RETIRADA = 'Reglamento (CE) 178/2002, artículo 19';

/** El texto para Sanidad, ya escrito. Lo que Estook no sabe se dice que no se sabe; nada se supone. */
export function elAvisoParaSanidad(sabe: {
  readonly local: string;
  readonly direccion: string | null;
  readonly producto: string;
  readonly lote: string | null;
  readonly proveedor: string | null;
  readonly albaran: string | null;
  readonly llego: string | null;
  readonly aviso: QuienAvisaDeLaRetirada;
  readonly queda: string | null;
  /** «19 platos, del 24 al 27 de diciembre». Nulo: no se sabe cuántos. */
  readonly servidos: string | null;
  readonly quien: string;
}): string {
  return [
    `Comunicación de un alimento retirado (${LA_NORMA_DE_LA_RETIRADA})`,
    '',
    `Establecimiento: ${sabe.local}${sabe.direccion === null ? '' : `, ${sabe.direccion}`}`,
    `Producto: ${sabe.producto}`,
    `Lote: ${sabe.lote ?? 'sin código de lote'}`,
    `Proveedor: ${sabe.proveedor ?? 'no consta'}${sabe.albaran === null ? '' : ` (albarán ${sabe.albaran})`}`,
    ...(sabe.llego === null ? [] : [`Recibido: ${sabe.llego}`]),
    `Origen del aviso: ${
      sabe.aviso === 'proveedor'
        ? 'nos lo ha comunicado el proveedor'
        : sabe.aviso === 'sanidad'
          ? 'nos lo ha comunicado la autoridad sanitaria'
          : 'lo hemos detectado en el establecimiento'
    }`,
    `Servido: ${sabe.servidos ?? 'puede haberse servido; no consta cuántos platos'}`,
    `Medidas: fuera de la carta y ${sabe.queda === null ? 'sin existencias' : `apartado lo que queda (${sabe.queda})`}`,
    '',
    `Responsable: ${sabe.quien}`,
  ].join('\n');
}

/** «N. P.»: a Sanidad van las iniciales, no el nombre. */
export function lasIniciales(nombre: string | null): string {
  if (nombre === null) return '–';
  const partes = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => /^\p{L}/u.test(p));
  return partes.length === 0
    ? '–'
    : partes
        .slice(0, 2)
        .map((p) => `${p.charAt(0).toUpperCase()}.`)
        .join(' ');
}

// ── Cómo va el día, en una frase: el widget del Panel y el Centro de control ──

export interface LoQueSigue {
  readonly toca: 'abrir' | 'revisar' | 'pedido' | 'cerrar' | 'nada';
  /** La hora del pedido que está por llegar. */
  readonly hora: string | null;
  /** Ya tendría que estar: solo al abrir, y con su hora puesta. */
  readonly tarde: boolean;
}

/** Lo siguiente que toca en el día. Sin hora de abrir, nunca es tarde. */
export function loQueSigue(dia: {
  readonly tareas: readonly { readonly tipo: string; readonly hecha: boolean }[];
  readonly pedidos: readonly { readonly estado: string; readonly hora: string | null }[];
  readonly hora: string;
  readonly abreA: string | null;
  readonly corte: string;
}): LoQueSigue {
  const faltan = dia.tareas.filter((t) => !t.hecha);
  if (faltan.some((t) => t.tipo === 'temperaturas' || t.tipo === 'vistazo')) {
    const [h, m] = dia.hora.split(':').map(Number) as [number, number];
    return { toca: 'abrir', hora: null, tarde: esTardeParaAbrir(h * 60 + m, dia.abreA, dia.corte) };
  }
  if (dia.pedidos.some((p) => p.estado === 'por_revisar')) {
    return { toca: 'revisar', hora: null, tarde: false };
  }
  const porLlegar = dia.pedidos.filter((p) => p.estado === 'por_llegar');
  if (porLlegar.length > 0) {
    const horas = porLlegar.flatMap((p) => (p.hora !== null && p.hora > dia.hora ? [p.hora] : []));
    return { toca: 'pedido', hora: horas.sort()[0] ?? null, tarde: false };
  }
  return { toca: faltan.length > 0 ? 'cerrar' : 'nada', hora: null, tarde: false };
}

/** «Lo siguiente, a las 13:15», «Lo siguiente, al cerrar». */
export function loQueSigueEnFrase(sigue: LoQueSigue): string {
  switch (sigue.toca) {
    case 'abrir':
      return sigue.tarde ? 'Falta la apertura de la cocina' : 'Lo siguiente, abrir la cocina';
    case 'revisar':
      return 'Lo siguiente, revisar un pedido';
    case 'pedido':
      return sigue.hora === null
        ? 'Lo siguiente, un pedido que llega'
        : `Lo siguiente, a las ${sigue.hora}`;
    case 'cerrar':
      return 'Lo siguiente, al cerrar';
    case 'nada':
      return 'Todo hecho';
  }
}
