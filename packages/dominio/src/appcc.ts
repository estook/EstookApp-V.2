import { diaDeLaSemana, masDias, type FechaOperativa } from './tiempo.ts';

/**
 * El APPCC · qué toca cada día, los límites y cómo queda un día (0236, entrega 1).
 *
 * **Ni un límite inventado**: cada uno lleva de dónde sale, y donde la ley no pone ninguno se dice y lo
 * pone el local (`docs/legal/lo-investigado.md`, G2). Lo demás es calcular sobre lo que hay apuntado:
 * nada se rellena solo, lo que falta sale «No registrado» y lo que se hizo tarde lo dice.
 */

export const FORMAS_DEL_APPCC = ['sencillo', 'completo'] as const;
export type FormaDelAppcc = (typeof FORMAS_DEL_APPCC)[number];

/** De dónde sale lo que se pide. Las tres etiquetas de la investigación. */
export type DeDondeSale = 'ley' | 'guia' | 'consejo' | 'local';

export const NOMBRE_DE_DONDE_SALE: Readonly<Record<DeDondeSale, string>> = {
  ley: 'Obligatorio',
  guia: 'Guía oficial',
  consejo: 'Consejo nuestro',
  local: 'Lo pone el local',
};

// ── Lo que se guarda en cada equipo, y su límite ─────────────────────────────

export const LO_QUE_SE_GUARDA = [
  'comida_hecha',
  'se_sirve_hoy',
  'carne',
  'aves',
  'picada',
  'despojos',
  'pescado',
  'congelado',
  'envasado',
] as const;
export type LoQueSeGuarda = (typeof LO_QUE_SE_GUARDA)[number];

interface ComoSeGuarda {
  readonly nombre: string;
  /** El máximo, en grados. Nulo: la ley no pone uno, y manda el envase. */
  readonly maximo: number | null;
  readonly norma: string | null;
}

const COMIDAS = 'Real Decreto 1086/2020, artículo 30';
const HIGIENE = 'Real Decreto 1021/2022, artículo 4';

export const COMO_SE_GUARDA: Readonly<Record<LoQueSeGuarda, ComoSeGuarda>> = {
  comida_hecha: { nombre: 'Comida hecha', maximo: 4, norma: COMIDAS },
  se_sirve_hoy: { nombre: 'Comida que se sirve en 24 horas', maximo: 8, norma: COMIDAS },
  carne: { nombre: 'Carne', maximo: 7, norma: HIGIENE },
  aves: { nombre: 'Pollo y preparados de carne', maximo: 4, norma: HIGIENE },
  picada: { nombre: 'Carne picada', maximo: 2, norma: HIGIENE },
  despojos: { nombre: 'Despojos', maximo: 3, norma: HIGIENE },
  pescado: { nombre: 'Pescado y marisco', maximo: 4, norma: HIGIENE },
  congelado: { nombre: 'Congelado', maximo: -18, norma: HIGIENE },
  envasado: { nombre: 'Lácteos, embutido y postres', maximo: null, norma: null },
};

export interface ElLimite {
  readonly maximo: number;
  readonly sale: DeDondeSale;
  readonly norma: string;
  /** Lo que obliga a ese número: «Carne picada». */
  readonly por: LoQueSeGuarda;
}

/**
 * El límite de un equipo sale **de lo más delicado que guarda**: una cámara de carne con pollo va a 4 °C,
 * no a 7. Nulo si nada de lo que hay dentro tiene límite en la ley: entonces lo pone el local.
 */
export function elLimiteDe(guarda: readonly LoQueSeGuarda[]): ElLimite | null {
  let gana: ElLimite | null = null;
  for (const por of LO_QUE_SE_GUARDA) {
    if (!guarda.includes(por)) continue;
    const { maximo, norma } = COMO_SE_GUARDA[por];
    if (maximo === null || norma === null) continue;
    if (gana === null || maximo < gana.maximo) gana = { maximo, sale: 'ley', norma, por };
  }
  return gana;
}

/** Subir el límite de la ley pide decir por qué; bajarlo, no. */
export function pideMotivo(guarda: readonly LoQueSeGuarda[], limite: number): boolean {
  const ley = elLimiteDe(guarda);
  return ley !== null && limite > ley.maximo;
}

export function estaBien(grados: number, limite: number): boolean {
  return grados <= limite;
}

/** «4 °C», «–18 °C», «3,5 °C»: con la coma y el menos que se leen. */
export function enGrados(grados: number): string {
  const numero = Math.abs(grados).toLocaleString('es-ES', { maximumFractionDigits: 1 });
  return `${grados < 0 ? '–' : ''}${numero} °C`;
}

// ── Qué es cada producto, para saber si pide frío ────────────────────────────

const sinAcentos = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Lo que no pide frío: con solo esto, no se pregunta nada al recibirlo. */
const SIN_FRIO =
  /^(aceites|especias|salsas|conservas|cafe|harinas|encurtidos|arroces|legumbres|azucares|frutos secos|limpieza|aguas|refrescos|zumos|cervezas|vinos|licores|bebidas)/;

/**
 * Qué se mira de un producto al llegar: lo que pide frío, `fresco` (la fruta, la verdura, los huevos: los
 * envases y el aspecto) o nada. **Una categoría que no se reconoce es `fresco`**: se ofrece, sin
 * inventarle un límite.
 */
export function queEsAlLlegar(producto: {
  readonly nombre: string;
  readonly categoria: string | null;
  readonly esComida: boolean;
}): LoQueSeGuarda | 'fresco' | null {
  if (!producto.esComida) return null;
  const categoria = sinAcentos(producto.categoria ?? '');
  const nombre = sinAcentos(producto.nombre);
  if (SIN_FRIO.test(categoria)) return null;
  if (/congelad/.test(categoria) || /congelad/.test(nombre)) return 'congelado';
  if (/pescad|marisc/.test(categoria)) return 'pescado';
  if (/carn/.test(categoria)) {
    if (/picad|hamburgues/.test(nombre)) return 'picada';
    if (/higado|callos|rinon|molleja|despojo|corazon/.test(nombre)) return 'despojos';
    if (/pollo|pavo|pato|codorniz|gallina|alitas|contramuslo/.test(nombre)) return 'aves';
    return 'carne';
  }
  if (/lacteo|charcuteria|queso|embutido/.test(categoria)) return 'envasado';
  return 'fresco';
}

export interface LoQueSeRevisa {
  /** Si hay algo que revisar. Con solo bebidas o cosas secas, no. */
  readonly hace: boolean;
  /** Si se mide la temperatura, y contra qué límite (nulo: el del envase). */
  readonly mide: boolean;
  readonly limite: ElLimite | null;
  /** Los productos de lo que manda en el límite, para decir qué se mide. */
  readonly delicados: readonly string[];
}

/** Lo que se mira de un pedido entero: manda lo fresco más delicado; si todo es congelado, eso. */
export function loQueSeRevisa(
  productos: readonly {
    readonly nombre: string;
    readonly categoria: string | null;
    readonly esComida: boolean;
  }[],
): LoQueSeRevisa {
  const con = productos.flatMap((p) => {
    const que = queEsAlLlegar(p);
    return que === null ? [] : [{ nombre: p.nombre, que }];
  });
  const deFrio = con.filter((p): p is { nombre: string; que: LoQueSeGuarda } => p.que !== 'fresco');
  const frescos = deFrio.filter((p) => p.que !== 'congelado');
  const manda = frescos.length > 0 ? frescos : deFrio;
  const limite = elLimiteDe(manda.map((p) => p.que));
  return {
    hace: con.length > 0,
    mide: deFrio.length > 0,
    limite,
    delicados: manda
      .filter((p) => (limite === null ? true : p.que === limite.por))
      .map((p) => p.nombre),
  };
}

// ── Dónde vale no apuntar las temperaturas ───────────────────────────────────

/**
 * Solo donde un documento oficial lo admite expresamente (lo investigado, G3): la Comunitat Valenciana y
 * las Illes Balears, por los dos primeros números del código postal. En lo demás, apuntadas.
 */
export function quienAdmiteSinTemperaturas(codigoPostal: string | null): string | null {
  const provincia = (codigoPostal ?? '').slice(0, 2);
  if (provincia === '03' || provincia === '12' || provincia === '46') {
    return 'Guía del sector con el visto bueno de Salud Pública de la Comunitat Valenciana, abril de 2026';
  }
  if (provincia === '07') return 'Manual de seguridad alimentaria del Govern de les Illes Balears';
  return null;
}

// ── El plan ──────────────────────────────────────────────────────────────────

export const SITIOS_DEL_EQUIPO = ['cocina', 'barra'] as const;
export type SitioDelEquipo = (typeof SITIOS_DEL_EQUIPO)[number];

export const CADA_CUANTO = ['dia', 'semana', 'mes'] as const;
export type CadaCuanto = (typeof CADA_CUANTO)[number];

/** Lo que hace el local, y qué cambia por ello. Lo demás lo preguntan las entregas siguientes. */
export const LO_QUE_HACE_EL_LOCAL = [
  'freir',
  'huevo',
  'pescado_crudo',
  'cocinar_para_otro_dia',
  'congelar',
  'encargos_de_mas_de_40',
  'reparto_propio',
  'animales',
] as const;
export type LoQueHaceElLocal = (typeof LO_QUE_HACE_EL_LOCAL)[number];

export const NOMBRE_DE_LO_QUE_HACE: Readonly<Record<LoQueHaceElLocal, string>> = {
  freir: 'Freír',
  huevo: 'Huevo poco hecho',
  pescado_crudo: 'Pescado crudo o en vinagre',
  cocinar_para_otro_dia: 'Cocinar para otro día',
  congelar: 'Congelar',
  encargos_de_mas_de_40: 'Encargos de más de 40',
  reparto_propio: 'Reparto propio',
  animales: 'Entran animales',
};

export interface EquipoDelAppcc {
  readonly id: string;
  readonly nombre: string;
  readonly sitio: SitioDelEquipo;
  readonly guarda: readonly LoQueSeGuarda[];
  readonly limite: number;
  /** Desde qué día se controla, y hasta cuál si se quitó. */
  readonly desde: FechaOperativa;
  readonly hasta: FechaOperativa | null;
}

export interface ZonaDelAppcc {
  readonly id: string;
  readonly nombre: string;
  readonly cada: CadaCuanto;
  /** Del 1 (lunes) al 7, si es cada semana. */
  readonly diaDeLaSemana: number | null;
  /** Del 1 al 31, si es cada mes: en un mes más corto, el último. */
  readonly diaDelMes: number | null;
  readonly desde: FechaOperativa;
  readonly hasta: FechaOperativa | null;
}

export interface FreidoraDelAppcc {
  readonly id: string;
  readonly nombre: string;
  readonly desde: FechaOperativa;
  readonly hasta: FechaOperativa | null;
}

/** De qué se encarga cada uno. Quien lleva el APPCC lo ve todo sin que haga falta decirlo. */
/** El puesto, en una palabra, como sale debajo de cada cara. */
const PUESTOS: Readonly<Record<string, string>> = {
  direccion: 'Dirección',
  administrador_de_cuenta: 'Administración',
  chef_corporativo: 'Chef',
  compras_central: 'Compras',
  rrhh: 'Recursos humanos',
  gestoria: 'Gestoría',
  area_manager: 'Responsable de zona',
  gerente: 'Gerente',
  jefe_de_cocina: 'Jefe de cocina',
  jefe_de_sala: 'Jefe de sala',
  cocinero: 'Cocina',
  camarero: 'Sala',
};
export const elPuestoEnCorto = (rol: string) => PUESTOS[rol] ?? 'Equipo';

export const DE_QUE_SE_ENCARGA = ['abrir', 'cerrar', 'genero', 'cocina'] as const;
export type DeQueSeEncarga = (typeof DE_QUE_SE_ENCARGA)[number];

/** Lo que se propone el primer día. Cada cuánto es **consejo nuestro**: la ley no lo dice. */
export const LAS_ZONAS_QUE_SE_PROPONEN: readonly {
  readonly nombre: string;
  readonly conQue: string;
  readonly cada: CadaCuanto;
}[] = [
  { nombre: 'Plancha y campana', conQue: 'Desengrasante', cada: 'dia' },
  { nombre: 'Mesas y tablas', conQue: 'Desinfectante', cada: 'dia' },
  { nombre: 'Suelo y desagües', conQue: 'Lejía alimentaria', cada: 'dia' },
  { nombre: 'Cubos de basura', conQue: 'Desinfectante', cada: 'dia' },
  { nombre: 'Neveras', conQue: 'Desinfectante', cada: 'semana' },
  { nombre: 'Filtros de la campana', conQue: 'Desengrasante', cada: 'mes' },
];

const vigente = (
  cosa: { readonly desde: FechaOperativa; readonly hasta: FechaOperativa | null },
  dia: FechaOperativa,
) => cosa.desde <= dia && (cosa.hasta === null || dia < cosa.hasta);

const ultimoDelMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/** La última vez que le tocaba a una zona, hasta ese día incluido. Nulo si aún no le ha tocado. */
export function laUltimaQueTocaba(zona: ZonaDelAppcc, dia: FechaOperativa): FechaOperativa | null {
  let toca: FechaOperativa;
  if (zona.cada === 'dia') toca = dia;
  else if (zona.cada === 'semana') {
    toca = masDias(dia, -((diaDeLaSemana(dia) - (zona.diaDeLaSemana ?? 1) + 7) % 7));
  } else {
    const [ano, mes] = dia.split('-').map(Number) as [number, number, number];
    const elDe = (a: number, m: number) =>
      `${String(a)}-${String(m).padStart(2, '0')}-${String(Math.min(zona.diaDelMes ?? 1, ultimoDelMes(a, m))).padStart(2, '0')}` as FechaOperativa;
    const este = elDe(ano, mes);
    toca = este <= dia ? este : mes === 1 ? elDe(ano - 1, 12) : elDe(ano, mes - 1);
  }
  return toca < zona.desde ? null : toca;
}

// ── Lo apuntado ──────────────────────────────────────────────────────────────

export const QUE_SE_APUNTA = [
  'temperatura',
  'vistazo',
  'limpieza',
  'genero',
  'sin_revisar',
  'no_se_abre',
  'cierre',
  'aceite',
] as const;
export type QueSeApunta = (typeof QUE_SE_APUNTA)[number];

export interface RegistroDelAppcc {
  readonly id: string;
  readonly dia: FechaOperativa;
  readonly que: QueSeApunta;
  readonly equipoId: string | null;
  readonly zonaId: string | null;
  readonly albaranId: string | null;
  readonly freidoraId?: string | null;
  readonly bien: boolean;
  readonly tarde: boolean;
  /** El que corrige, si corrige alguno: ese deja de contar, y se sigue viendo. */
  readonly corrige: string | null;
}

/** Los que cuentan: lo corregido se ve, y ya no cuenta. */
export function losQueCuentan<R extends Pick<RegistroDelAppcc, 'id' | 'corrige'>>(
  registros: readonly R[],
): readonly R[] {
  const corregidos = new Set(registros.flatMap((r) => (r.corrige === null ? [] : [r.corrige])));
  return registros.filter((r) => !corregidos.has(r.id));
}

export type TareaDelAppcc =
  | {
      readonly tipo: 'temperaturas';
      readonly clave: string;
      readonly sitio: SitioDelEquipo;
      readonly equipos: readonly string[];
      readonly hecha: boolean;
    }
  | { readonly tipo: 'vistazo'; readonly clave: 'vistazo'; readonly hecha: boolean }
  | {
      readonly tipo: 'limpieza';
      readonly clave: string;
      readonly zonaId: string;
      /** El día que tocaba. Si no es hoy, viene de antes. */
      readonly tocaba: FechaOperativa;
      readonly hecha: boolean;
    }
  | {
      readonly tipo: 'aceite';
      readonly clave: string;
      readonly freidoraId: string;
      readonly hecha: boolean;
    };

/**
 * **Lo que toca un día**, y si está hecho. Se calcula de lo que hay en el plan ese día y de lo apuntado:
 * no hay ningún trabajo que lo prepare de noche y que pueda no correr. Lo de cada semana o cada mes que no
 * se hizo sigue saliendo hasta que se hace; lo de cada día, no: ese día queda «No registrado».
 *
 * `registros` son los de ese día y, de las zonas, los de antes que hagan falta (45 días bastan).
 */
export function loQueToca(
  plan: {
    readonly equipos: readonly EquipoDelAppcc[];
    readonly zonas: readonly ZonaDelAppcc[];
    readonly freidoras?: readonly FreidoraDelAppcc[];
  },
  dia: FechaOperativa,
  registros: readonly RegistroDelAppcc[],
  /** Mirando un día que ya pasó: solo lo que tocaba ese día, sin lo que venía de antes. */
  soloLoDeEseDia = false,
): readonly TareaDelAppcc[] {
  const cuentan = losQueCuentan(registros);
  const deHoy = cuentan.filter((r) => r.dia === dia);
  const tareas: TareaDelAppcc[] = [];

  for (const sitio of SITIOS_DEL_EQUIPO) {
    const equipos = plan.equipos.filter((e) => e.sitio === sitio && vigente(e, dia));
    if (equipos.length === 0) continue;
    tareas.push({
      tipo: 'temperaturas',
      clave: `temperaturas:${sitio}`,
      sitio,
      equipos: equipos.map((e) => e.id),
      hecha: equipos.every((e) =>
        deHoy.some((r) => r.que === 'temperatura' && r.equipoId === e.id),
      ),
    });
  }
  tareas.push({
    tipo: 'vistazo',
    clave: 'vistazo',
    hecha: deHoy.some((r) => r.que === 'vistazo'),
  });
  for (const zona of plan.zonas) {
    if (!vigente(zona, dia)) continue;
    const tocaba = laUltimaQueTocaba(zona, dia);
    if (tocaba === null) continue;
    const suyos = cuentan.filter(
      (r) => tocaba <= r.dia && r.dia <= dia && r.zonaId === zona.id && r.que === 'limpieza',
    );
    const hechaHoy = suyos.some((r) => r.dia === dia);
    if (tocaba !== dia && (soloLoDeEseDia || (suyos.length > 0 && !hechaHoy))) continue;
    tareas.push({
      tipo: 'limpieza',
      clave: `limpieza:${zona.id}`,
      zonaId: zona.id,
      tocaba,
      hecha: hechaHoy,
    });
  }
  // Mirar el aceite cada día es consejo nuestro: sale entre lo de hoy, y **no deja un día sin registrar**.
  for (const freidora of soloLoDeEseDia ? [] : (plan.freidoras ?? [])) {
    if (!vigente(freidora, dia)) continue;
    tareas.push({
      tipo: 'aceite',
      clave: `aceite:${freidora.id}`,
      freidoraId: freidora.id,
      hecha: deHoy.some((r) => r.que === 'aceite' && r.freidoraId === freidora.id),
    });
  }
  return tareas;
}

// ── Cómo queda un día ────────────────────────────────────────────────────────

export type EstadoDelDia =
  'antes' | 'cerrado' | 'no_registrado' | 'problema' | 'tarde' | 'hecho' | 'hoy' | 'por_llegar';

export const NOMBRE_DEL_ESTADO_DEL_DIA: Readonly<Record<EstadoDelDia, string>> = {
  antes: 'Sin APPCC todavía',
  cerrado: 'Cerrado',
  no_registrado: 'No registrado',
  problema: 'Con un problema',
  tarde: 'Hecho tarde',
  hecho: 'Todo hecho',
  hoy: 'Hoy',
  por_llegar: 'Por llegar',
};

/**
 * De qué color sale un día en el mes. **Lo que falta manda**: un día con algo sin apuntar es «No
 * registrado», aunque lo demás esté; y no se rellena después.
 */
export function comoQuedaElDia(sabe: {
  readonly dia: FechaOperativa;
  readonly hoy: FechaOperativa;
  /** El día que se aprobó el primer plan. */
  readonly empezo: FechaOperativa;
  /** Si ese día no se abría, o se dijo que no se abrió. */
  readonly noSeAbrio: boolean;
  readonly tareas: readonly TareaDelAppcc[];
  readonly registros: readonly RegistroDelAppcc[];
  readonly problemas: number;
}): EstadoDelDia {
  if (sabe.dia > sabe.hoy) return 'por_llegar';
  if (sabe.dia < sabe.empezo) return 'antes';
  const suyos = losQueCuentan(sabe.registros).filter(
    (r) => r.dia === sabe.dia && r.que !== 'cierre' && r.que !== 'no_se_abre',
  );
  if (sabe.noSeAbrio && suyos.length === 0) return 'cerrado';
  const falta = sabe.tareas.some((t) => !t.hecha);
  if (falta) return sabe.dia === sabe.hoy ? 'hoy' : 'no_registrado';
  if (sabe.problemas > 0) return 'problema';
  if (suyos.some((r) => r.tarde)) return 'tarde';
  return 'hecho';
}

/** Cuánto después de la hora de abrir, o de llegar el pedido, se dice que se hizo tarde. Consejo nuestro. */
export const MINUTOS_PARA_DECIR_TARDE = 60;

/** Si algo de la mañana se apuntó tarde. Sin hora de abrir puesta, no se dice nunca. */
export function esTardeParaAbrir(
  minutoDelDia: number,
  abreALas: string | null,
  corte: string,
): boolean {
  if (abreALas === null) return false;
  const aMinutos = (hora: string) => {
    const [h, m] = hora.split(':').map(Number) as [number, number];
    return h * 60 + m;
  };
  // El día del local empieza a la hora de corte: las 00:30 son después de las 23:00.
  const desdeElCorte = (minuto: number) => (minuto - aMinutos(corte) + 1440) % 1440;
  return desdeElCorte(minutoDelDia) > desdeElCorte(aMinutos(abreALas)) + MINUTOS_PARA_DECIR_TARDE;
}

// ── Algo va mal ──────────────────────────────────────────────────────────────

export const DE_QUE_ES_EL_PROBLEMA = [
  'equipo',
  'limpieza',
  'genero',
  'otro',
  'proceso',
  'aceite',
] as const;
export type DeQueEsElProblema = (typeof DE_QUE_ES_EL_PROBLEMA)[number];

export const LAS_CAUSAS: Readonly<Record<DeQueEsElProblema, readonly string[]>> = {
  equipo: ['La puerta estaba abierta', 'No enfría', 'Se fue la luz', 'Se acaba de llenar'],
  limpieza: ['Estaba sucio', 'Hay señales de plagas', 'Falta jabón o papel', 'Algo está roto'],
  genero: ['Llega caliente', 'El envase viene roto o sucio', 'Caducado o sin etiqueta'],
  otro: ['Se ha roto algo', 'Comida en mal estado', 'Una persona está enferma'],
  proceso: ['Era demasiada cantidad', 'Se quedó fuera', 'El equipo no va bien'],
  aceite: ['No había aceite nuevo', 'Se ha usado mucho'],
};
export const OTRA_CAUSA = 'Otra cosa';

export const QUE_SE_HACE_CON_LA_COMIDA = [
  'tirar',
  'otra_camara',
  'cocinar',
  'apartar',
  'nada',
] as const;
export type QueSeHaceConLaComida = (typeof QUE_SE_HACE_CON_LA_COMIDA)[number];

export const NOMBRE_DE_LO_QUE_SE_HACE: Readonly<Record<QueSeHaceConLaComida, string>> = {
  tirar: 'Tirarla',
  otra_camara: 'A otra cámara',
  cocinar: 'Cocinarla ya',
  apartar: 'Apartarla',
  nada: 'No había comida',
};

/** Cuándo se vuelve a medir. **Consejo nuestro**: ninguna norma da un tiempo. */
export const MINUTOS_PARA_VOLVER_A_MEDIR = 30;

export const PARA_DEJARLO_PARA_MANANA = ['Está apagada y vacía', 'Viene el técnico'] as const;

/** Las horas sin resolver a partir de las que se avisa a quien lleva el local. */
export const HORAS_PARA_AVISAR_AL_GERENTE = 24;

// ── Lo que ya se sabe del local, para proponer el plan ───────────────────────

/** Los que llevan la etiqueta que se guarda 60 días (Real Decreto 1021/2022, artículo 8). */
export function pideGuardarLaEtiqueta(nombre: string): boolean {
  return /\b(mejillon|almeja|berberecho|ostra|navaja|vieira|zamburina|coquina|chirla)/.test(
    sinAcentos(nombre),
  );
}

/**
 * Pescado que se sirve crudo, por el nombre. **Un tartar puede ser de carne o de verdura**: si lo dice y no
 * nombra ningún pescado, no lo es. La salsa tártara, tampoco.
 */
function llevaPescadoCrudo(plato: string): boolean {
  if (/boqueron.*vinagre|sashimi|sushi/.test(plato)) return true;
  const conPescado =
    /atun|salmon|bacalao|corvina|lubina|dorada|caballa|boqueron|sardina|pez|pescado|pulpo|gamba|langostino|vieira|marisco/;
  if (conPescado.test(plato)) return /ceviche|\btartar\b|tataki|carpaccio/.test(plato);
  const deOtraCosa =
    /steak|ternera|buey|vaca|wagyu|carne|solomillo|lomo|presa|pato|tomate|aguacate|remolacha|mango|sandia|seta|champinon|verdura/;
  return /ceviche|\btartar\b|tataki/.test(plato) && !deOtraCosa.test(plato);
}

/**
 * Lo que se hace en el local, según los nombres de su carta. **Solo se propone**: quien configura lo
 * quita o lo pone. Lo que no se reconoce no se marca.
 */
export function loQueSeVeEnLaCarta(platos: readonly string[]): readonly LoQueHaceElLocal[] {
  const alguno = (patron: RegExp) => platos.some((p) => patron.test(sinAcentos(p)));
  const hace: LoQueHaceElLocal[] = [];
  if (alguno(/frit|croqueta|calamar|patatas brav|rebozad|empanad[ao]s?\b|churro/))
    hace.push('freir');
  if (alguno(/tortilla|mayonesa|alioli|huevo|tiramisu/)) hace.push('huevo');
  if (platos.some((p) => llevaPescadoCrudo(sinAcentos(p)))) {
    hace.push('pescado_crudo');
  }
  return hace;
}

/** Lo que guardaría la nevera de cocina, según las categorías del Almacén. Sin nada, comida hecha. */
export function loQueGuardaLaCocina(
  productos: readonly {
    readonly nombre: string;
    readonly categoria: string | null;
    readonly esComida: boolean;
  }[],
): readonly LoQueSeGuarda[] {
  const hay = new Set(productos.map(queEsAlLlegar));
  return LO_QUE_SE_GUARDA.filter(
    (que) =>
      que === 'comida_hecha' || (que !== 'congelado' && que !== 'se_sirve_hoy' && hay.has(que)),
  );
}

/** Lo que cuesta tirar una parte de lo que hay, en céntimos. Nulo si de algo no se sabe el precio. */
export function loQueCuestaTirar(
  cosas: readonly {
    readonly cuanto: number;
    readonly hay: number;
    readonly centimos: number | null | undefined;
  }[],
): number | null {
  let suma = 0;
  for (const c of cosas) {
    if (typeof c.centimos !== 'number' || c.hay <= 0) return null;
    suma += (c.centimos * Math.min(c.cuanto, c.hay)) / c.hay;
  }
  // eslint-disable-next-line no-restricted-syntax -- es el motor: una parte de un importe, al céntimo
  return Math.round(suma);
}
