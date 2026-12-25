import {
  elCambioEnPapel,
  esAlergeno,
  horaEnElLocal,
  type Alergeno,
  type LineaDeLaComanda,
  type LoQueCambio,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import {
  comoLineaDelPapel,
  dejarEnLaCola,
  elNombreDeQuien,
  elNombreDelAparato,
  laImpresoraDe,
  loDelLocalParaImprimir,
  saleEnPapel,
  type Sitio,
} from './impresion.ts';
import { enUnPuntoDeGuardado } from './punto-de-guardado.ts';
import { elTituloDeLaCuenta, lasCuentas, losPlatos, type FilaDeLinea } from './sala.ts';

/**
 * **Los cambios llegan a la cocina** (0218, la A y la B de la 0217).
 *
 * Lo que cambia después de mandar sale en papel y en la pantalla con lo de antes tachado y lo nuevo en
 * grande. Aquí se guarda lo de antes (`cambios`, la 0188) y se deja su papel, en la cocina y en la barra,
 * cada una con lo suyo. **Solo de lo mandado y por salir**: de lo servido y de lo que aún no se ha mandado
 * no se avisa a nadie.
 */

export const SITIOS = ['cocina', 'barra'] as const;

/** Lo que se guarda de cada cambio. Quién, por su id: su nombre se lee al enseñarlo. */
export interface UnCambio {
  readonly que: 'nota' | 'pase' | 'alergia' | 'nota_de_la_mesa' | 'mesa' | 'junta';
  readonly antes: string | number | readonly string[] | null;
  readonly ahora: string | number | readonly string[] | null;
  readonly en: string;
  readonly por: string | null;
  /** A quién se avisó, en lo de toda la mesa: el que no tenía nada por salir no lo cuenta. */
  readonly sitios?: readonly Sitio[];
  /** Al juntar, los platos que vienen de la otra mesa: a los demás no les cambia nada. */
  readonly lineas?: readonly string[];
}

const QUE: ReadonlySet<string> = new Set([
  'nota',
  'pase',
  'alergia',
  'nota_de_la_mesa',
  'mesa',
  'junta',
]);

/** Los que caben (lo vigila la base, 0188). Con más, se quedan los últimos. */
const CABEN = 50;

/** Los cambios guardados. Tolerante: con la API antes que la migración, ninguno (lección 225). */
export function losCambiosDe(valor: unknown): readonly UnCambio[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter(
    (c: unknown): c is UnCambio =>
      typeof c === 'object' &&
      c !== null &&
      'que' in c &&
      QUE.has(String(c.que)) &&
      'en' in c &&
      typeof c.en === 'string',
  );
}

/** Mandado y por salir: lo único de lo que se avisa. */
export function estaPorSalir(l: FilaDeLinea): boolean {
  return (
    l.mandada_en !== null && l.salio_en === null && l.quitada_en === null && l.destino !== 'ninguno'
  );
}

/** En qué sitios hay algo por salir. */
export function losSitiosPorSalir(lineas: readonly FilaDeLinea[]): readonly Sitio[] {
  return SITIOS.filter((s) => lineas.some((l) => l.destino === s && estaPorSalir(l)));
}

/** Cuántas veces ha cambiado ya eso mismo, contando esta: a la segunda, el papel lo dice. */
export function laVez(
  cambios: readonly UnCambio[],
  que: readonly UnCambio['que'][],
  sitio?: Sitio,
): number {
  return (
    1 +
    cambios.filter(
      (c) => que.includes(c.que) && (sitio === undefined || (c.sitios ?? []).includes(sitio)),
    ).length
  );
}

type LoNuevo = Omit<UnCambio, 'en' | 'por'>;

/**
 * Guarda lo que ha cambiado de un plato o de la mesa. **Con la API desplegada antes que la migración no
 * falla** (lección 225): la columna no existe, y el cambio se hace igual, sin lo de antes en la pantalla.
 */
export async function guardarLosCambios(
  contexto: Contexto,
  de: { readonly lineaId: string } | { readonly cuentaId: string },
  yaHabia: readonly UnCambio[],
  nuevos: readonly LoNuevo[],
): Promise<void> {
  if (nuevos.length === 0) return;
  const en = contexto.ahora.toISOString();
  const todos = JSON.stringify(
    [...yaHabia, ...nuevos.map((n) => ({ ...n, en, por: contexto.personaId }))].slice(-CABEN),
  );
  try {
    await enUnPuntoDeGuardado(contexto, async (aparte) => {
      if ('lineaId' in de) {
        await aparte.sql`
          update estook.linea_de_cuenta set cambios = ${todos}::text::jsonb
           where id = ${de.lineaId}::uuid
        `;
      } else {
        await aparte.sql`
          update estook.cuenta set cambios = ${todos}::text::jsonb where id = ${de.cuentaId}::uuid
        `;
      }
    });
  } catch (fallo) {
    if (!esQueFaltaLaColumna(fallo)) throw fallo;
  }
}

function esQueFaltaLaColumna(fallo: unknown): boolean {
  return (
    typeof fallo === 'object' && fallo !== null && 'code' in fallo && String(fallo.code) === '42703'
  );
}

export interface ElCambioParaUnSitio {
  readonly sitio: Sitio;
  readonly cambio: LoQueCambio;
  readonly vez: number;
}

/**
 * **Los papeles de un cambio, sin parar el servicio** (como `alPapelSinPararElServicio`): en su impresora,
 * detrás de lo que esa mesa tenga por imprimir. Si algo falla al dejarlos, el cambio se guarda igual.
 */
export async function losCambiosAlPapel(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  cambios: readonly ElCambioParaUnSitio[],
): Promise<void> {
  if (cambios.length === 0 || contexto.porLaCaja === true) return;
  try {
    await enUnPuntoDeGuardado(contexto, async (aparte) => {
      const local = await loDelLocalParaImprimir(aparte, localId);
      if (local === null) return;
      const enPapel = cambios.filter((c) => saleEnPapel(local, c.sitio));
      if (enPapel.length === 0) return;
      const [cuenta] = await lasCuentas(aparte, localId, [cuentaId]);
      if (cuenta === undefined) return;
      const quien = await elNombreDeQuien(aparte);
      const aparato = await elNombreDelAparato(aparte);
      for (const { sitio, cambio, vez } of enPapel) {
        const impresoraId = await laImpresoraDe(aparte, localId, sitio);
        if (impresoraId === null) continue;
        const papel = elCambioEnPapel({
          sitio,
          hora: horaEnElLocal(aparte.ahora, local.zonaHoraria),
          mesa: elTituloDeLaCuenta(cuenta),
          cambio,
          vez,
          quien,
          aparato,
        });
        await dejarEnLaCola(aparte, localId, impresoraId, 'comanda', papel, cuentaId);
      }
    });
  } catch {
    // La sala sigue: la franja de «no sale» lo dirá si la impresora no recibe nada.
  }
}

/** Un plato, como lo escribe el papel. */
export function elPlatoDelPapel(l: FilaDeLinea): LineaDeLaComanda {
  return comoLineaDelPapel(l);
}

function deLosCatorce(cuales: readonly string[]): Alergeno[] {
  return cuales.filter((a): a is Alergeno => esAlergeno(a));
}

/** El papel de una alergia nueva en un sitio, con los platos por salir que la llevan. */
export function laAlergiaNueva(
  nuevas: readonly string[],
  porSalir: readonly FilaDeLinea[],
): Extract<LoQueCambio, { que: 'alergia' }> {
  const cuales = deLosCatorce(nuevas);
  return {
    que: 'alergia',
    nuevas: cuales,
    platos: porSalir.flatMap((l) => {
      const lleva = cuales.filter((a) => l.alergenos.includes(a));
      return lleva.length === 0 ? [] : [{ cantidad: l.cantidad, nombre: l.nombre, lleva }];
    }),
  };
}

/** Lo que cambia al tocar la alergia de la mesa: lo que se añade, lo que se quita, o las dos cosas. */
export function loQueCambiaDeLaAlergia(
  antes: readonly string[],
  ahora: readonly string[],
  porSalir: readonly FilaDeLinea[],
): LoQueCambio[] {
  const nuevas = ahora.filter((a) => !antes.includes(a));
  const quitadas = deLosCatorce(antes.filter((a) => !ahora.includes(a)));
  return [
    ...(quitadas.length === 0
      ? []
      : [{ que: 'alergia_quitada' as const, quitadas, quedan: deLosCatorce(ahora) }]),
    ...(nuevas.length === 0 ? [] : [laAlergiaNueva(nuevas, porSalir)]),
  ];
}

/** Cuántos platos se cambiaron, uno por otro, hasta llegar a este: «Croquetas» → «Bravas» → «Lubina». */
export function losDeAntesDe(
  lineaId: string,
  platos: readonly FilaDeLinea[],
): readonly FilaDeLinea[] {
  const cadena: FilaDeLinea[] = [];
  let suId = lineaId;
  while (cadena.length < CABEN) {
    const anterior = platos.find((l) => l.cambiada_por === suId);
    if (anterior === undefined) break;
    cadena.unshift(anterior);
    suId = anterior.id;
  }
  return cadena;
}

/**
 * **Si un plato sustituye a otro que aún tenía por hacer quien lo prepara**: el mismo sitio, y sin salir.
 * Si lo de antes ya había salido o era de otro sitio, para quien lo hace es un plato nuevo y nada más.
 */
export function sustituyeEnSuSitio(antes: FilaDeLinea, nueva: FilaDeLinea): boolean {
  return antes.destino === nueva.destino && antes.salio_en === null;
}

/** Los platos por salir de una mesa y de un sitio. */
export async function loPorSalirDe(
  contexto: Contexto,
  cuentaId: string,
): Promise<readonly FilaDeLinea[]> {
  return (await losPlatos(contexto, [cuentaId])).filter(estaPorSalir);
}

// ═══ En la pantalla de cocina y de la barra ════════════════════════════════════

/** La franja de la tarjeta: «CAMBIO», «ALERGIA NUEVA» o «CAMBIO DE MESA», con quién y desde cuándo. */
export interface AvisoDeCambio {
  readonly que: 'cambio' | 'alergia' | 'mesa';
  readonly en: string;
  /** Los segundos que hace: la tarjeta late el primer minuto, y su reloj puede ir a otra hora. */
  readonly hace: number;
  readonly quien: string | null;
  /** En «ALERGIA NUEVA», cuáles. */
  readonly alergias: readonly string[];
}

/** Lo que cambió en una tarjeta, con lo de antes. Vacío y nulo si no hay nada por hacer que lo note. */
export interface LosCambiosDeLaTarjeta {
  readonly avisos: readonly AvisoDeCambio[];
  /** De dónde viene («Mesa 4»), o de dónde vienen los platos de la que se juntó. */
  readonly mesaDeAntes: readonly string[];
  /** La nota para cocina de antes. Nula si no ha cambiado o si no la había. */
  readonly notaDeAntes: string | null;
  readonly alergiasQuitadas: readonly string[];
}

/** Lo que cambió en un plato por salir, con lo de antes. */
export interface LosCambiosDelPlato {
  readonly notaDeAntes: string | null;
  readonly paseDeAntes: number | null;
  /** En el cambiado por otro del mismo sitio: el nuevo, que ya enseña lo de antes tachado en su fila. */
  readonly enSuLugar: string | null;
}

function elUltimo<T>(lista: readonly T[]): T | undefined {
  return lista[lista.length - 1];
}

const comoLista = (v: UnCambio['antes']): readonly string[] =>
  Array.isArray(v) ? v.map((x) => String(x)) : [];
const comoTexto = (v: UnCambio['antes']): string | null => (typeof v === 'string' ? v : null);

/** Lo de antes de un plato, solo mientras está por salir. */
export function losCambiosDelPlato(
  l: FilaDeLinea,
  platos: readonly FilaDeLinea[],
): LosCambiosDelPlato {
  const cambios = estaPorSalir(l) ? losCambiosDe(l.cambios) : [];
  const pase = elUltimo(cambios.filter((c) => c.que === 'pase'))?.antes;
  const nuevo = l.cambiada_por === null ? undefined : platos.find((x) => x.id === l.cambiada_por);
  return {
    notaDeAntes: comoTexto(elUltimo(cambios.filter((c) => c.que === 'nota'))?.antes ?? null),
    paseDeAntes: typeof pase === 'number' ? pase : null,
    enSuLugar: nuevo !== undefined && sustituyeEnSuSitio(l, nuevo) ? nuevo.id : null,
  };
}

/** Lo de antes que enseña el plato nuevo: «1 Croquetas». Nulo si para este sitio es un plato más. */
export function loQueSustituye(l: FilaDeLinea, platos: readonly FilaDeLinea[]): string | null {
  if (l.cambio_de === null) return null;
  const antes = platos.find((x) => x.cambiada_por === l.id);
  return antes === undefined || sustituyeEnSuSitio(antes, l) ? l.cambio_de : null;
}

/**
 * **Las franjas de una tarjeta** (0218), en su orden: la alergia, el cambio y la mesa. **Solo si queda
 * algo por salir que se mandó antes**: a lo que se pide después no le ha cambiado nada, y al salir lo
 * último, la franja se va sola. La cocina no toca nada.
 */
export function losCambiosDeLaTarjeta(
  cuenta: { readonly alergias: readonly string[]; readonly cambios?: unknown },
  sitio: Sitio,
  platos: readonly FilaDeLinea[],
  ahora: Date,
  quienEs: (id: string | null) => string | null,
): LosCambiosDeLaTarjeta {
  const porSalir = platos.filter((l) => l.destino === sitio && estaPorSalir(l));
  const leTocan = losCambiosDe(cuenta.cambios).filter(
    (c) =>
      (c.sitios ?? []).includes(sitio) &&
      porSalir.some(
        (l) =>
          Date.parse(l.mandada_en ?? '') <= Date.parse(c.en) &&
          (c.que !== 'junta' || (c.lineas ?? []).includes(l.id)),
      ),
  );
  const deLaMesa = (...que: UnCambio['que'][]) => leTocan.filter((c) => que.includes(c.que));

  const alergias = deLaMesa('alergia');
  const nuevas = cuenta.alergias.filter((a) =>
    alergias.some((c) => comoLista(c.ahora).includes(a) && !comoLista(c.antes).includes(a)),
  );
  const conNuevas = alergias.filter((c) =>
    comoLista(c.ahora).some((a) => nuevas.includes(a) && !comoLista(c.antes).includes(a)),
  );
  const conQuitadas = alergias.filter((c) =>
    comoLista(c.antes).some((a) => !cuenta.alergias.includes(a)),
  );
  const quitadas = [
    ...new Set(
      conQuitadas.flatMap((c) => comoLista(c.antes)).filter((a) => !cuenta.alergias.includes(a)),
    ),
  ];

  const deLosPlatos = porSalir.flatMap((l): { en: string; por: string | null }[] => {
    const suyos = losCambiosDe(l.cambios);
    const antes = platos.find((x) => x.cambiada_por === l.id);
    return [
      ...suyos,
      // Antes de la 0188 la nota de antes no se guardaba: se avisa igual, sin ella.
      ...(suyos.length === 0 && l.nota_cambiada_en !== null
        ? [{ en: l.nota_cambiada_en, por: null }]
        : []),
      ...(loQueSustituye(l, platos) !== null && l.mandada_en !== null
        ? [{ en: l.mandada_en, por: antes?.quitada_por ?? null }]
        : []),
    ];
  });

  const notas = deLaMesa('nota_de_la_mesa');
  const mesas = deLaMesa('mesa', 'junta');
  const aviso = (
    que: AvisoDeCambio['que'],
    cuales: readonly { readonly en: string; readonly por: string | null }[],
    lasNuevas: readonly string[] = [],
  ): AvisoDeCambio[] => {
    const ultimo = elUltimo([...cuales].sort((a, b) => Date.parse(a.en) - Date.parse(b.en)));
    if (ultimo === undefined) return [];
    return [
      {
        que,
        en: ultimo.en,
        hace: Math.max(0, Math.floor((ahora.getTime() - Date.parse(ultimo.en)) / 1000)),
        quien: quienEs(ultimo.por),
        alergias: lasNuevas,
      },
    ];
  };
  return {
    avisos: [
      ...aviso('alergia', conNuevas, nuevas),
      ...aviso('cambio', [...deLosPlatos, ...notas, ...conQuitadas]),
      ...aviso('mesa', mesas),
    ],
    // La última vez que cambió de sitio, y las que se juntaron a ella.
    mesaDeAntes: [
      ...new Set(
        [...deLaMesa('junta'), ...deLaMesa('mesa').slice(-1)].flatMap(
          (c) => comoTexto(c.antes) ?? [],
        ),
      ),
    ],
    notaDeAntes: comoTexto(elUltimo(notas)?.antes ?? null),
    alergiasQuitadas: quitadas,
  };
}
