import {
  cuantoSeParece,
  cuantoSeParecenLosPueblos,
  laCalleQueSePropone,
  elNumeroEscrito,
  CALLES_QUE_SE_PROPONEN,
  type CalleQueSePropone,
} from '@estook/dominio';
import { pedirConTiempo } from './con-tiempo-maximo.ts';

/**
 * **El callejero oficial**, detrás de un puerto (el reparto del local, entrega 4; 0257): CartoCiudad, del
 * Instituto Geográfico Nacional. Con él, al escribir «mayor 12» en la hoja del cliente sale «Calle Mayor,
 * 12» con su código postal.
 *
 * Es gratis, también para un uso comercial, no lleva clave y no pone tope de peticiones; a cambio, **pide que
 * se diga de quién es el dato junto a las calles** («CC BY 4.0 scne.es»; lo investigado, A36). Sus datos son
 * informativos: por eso la calle se propone, nunca se exige.
 *
 * **Solo viaja la calle que se escribe y el municipio del local**: ni el nombre ni el teléfono de nadie. Lo
 * pide el servidor, así que tampoco la dirección de internet del local.
 */

/** Dónde está el local, para no buscar en otra ciudad. */
export interface DondeBusca {
  readonly poblacion: string | null;
  readonly codigoPostal: string | null;
}

export interface Callejero {
  /** Las calles que se parecen a lo escrito, en el municipio del local. Vacía si no hay, o si no contesta. */
  buscar(texto: string, donde: DondeBusca): Promise<readonly CalleQueSePropone[]>;
}

const RAIZ = 'https://www.cartociudad.es/geocoder/api/geocoder/candidates';

/** **Nadie espera a una calle** (0214): si en dos segundos no está, se escribe a mano como siempre. */
const LO_QUE_SE_ESPERA_MS = 2_000;

/** Lo que no es una calle ni un portal, que también lo sabe y aquí estorba. */
const LO_QUE_NO_ES_UNA_CALLE = [
  'municipio',
  'provincia',
  'comunidad autonoma',
  'poblacion',
  'toponimo',
  'expendeduria',
  'punto_recarga_electrica',
  'ngbe',
  'carretera',
];

/** Lo que contesta, solo lo que se lee. */
interface Candidato {
  readonly type?: string;
  readonly address?: string;
  readonly tip_via?: string | null;
  readonly portalNumber?: number | null;
  readonly noNumber?: boolean | null;
  readonly muni?: string;
  readonly provinceCode?: string;
  readonly poblacion?: string | null;
  readonly postalCode?: string | null;
}

class NoContesta extends Error {}

async function losCandidatos(parametros: Record<string, string>): Promise<readonly Candidato[]> {
  const direccion = `${RAIZ}?${new URLSearchParams(parametros).toString()}`;
  const respuesta = await pedirConTiempo(
    direccion,
    { headers: { Accept: 'application/json' } },
    () => new NoContesta('el callejero no contesta'),
    LO_QUE_SE_ESPERA_MS,
  );
  if (!respuesta.ok) throw new NoContesta(`el callejero ha contestado ${String(respuesta.status)}`);
  const cuerpo: unknown = await respuesta.json();
  return Array.isArray(cuerpo) ? (cuerpo as Candidato[]) : [];
}

/** El que más se parece, de su provincia. Primero los municipios; si no, una población, y el suyo. */
function elQueMasSeParece(
  candidatos: readonly Candidato[],
  poblacion: string,
  provincia: string | null,
): string | null {
  const [mejor] = candidatos
    .filter((c) => provincia === null || c.provinceCode === provincia)
    .map((c) => ({
      muni: c.muni ?? '',
      parecido:
        c.type === 'Municipio'
          ? cuantoSeParecenLosPueblos(poblacion, c.muni ?? '') * 2
          : cuantoSeParecenLosPueblos(poblacion, c.poblacion ?? '') * 2 - 1,
      // Sin saber la provincia, solo vale el mismo nombre: hay muchos pueblos que se llaman casi igual.
    }))
    .filter((c) => c.muni !== '' && c.parecido >= (provincia === null ? 5 : 1))
    .sort((a, b) => b.parecido - a.parecido);
  return mejor?.muni ?? null;
}

/**
 * **Cómo se llama el municipio en el callejero**: solo filtra por su nombre oficial, y el del local está como
 * lo escribió el dueño. Se busca por él y, si no sale, por su primera palabra («Palma de Mallorca» es
 * «Palma»). Nulo: se buscará por el código postal.
 */
async function elMunicipioOficial(donde: DondeBusca): Promise<string | null> {
  const poblacion = donde.poblacion?.trim() ?? '';
  if (poblacion === '') return null;
  const provincia = donde.codigoPostal?.slice(0, 2) ?? null;
  const [primera] = poblacion.split(/\s+/).filter((p) => p.length > 3);
  for (const q of new Set([poblacion, primera ?? poblacion])) {
    const suyo = elQueMasSeParece(
      await losCandidatos({
        q,
        limit: '10',
        no_process: [
          'callejero',
          'portal',
          ...LO_QUE_NO_ES_UNA_CALLE.filter((x) => x !== 'municipio' && x !== 'poblacion'),
        ].join(','),
      }),
      poblacion,
      provincia,
    );
    if (suyo !== null) return suyo;
  }
  return null;
}

/** Las que más se parecen a lo escrito; entre ellas, primero la del número. Sin repetir, y pocas. */
function lasQueSeProponen(
  candidatos: readonly Candidato[],
  municipio: string,
  texto: string,
): readonly CalleQueSePropone[] {
  const numero = elNumeroEscrito(texto);
  const suyos = candidatos
    .filter((c) => c.address !== undefined && c.muni === municipio && c.noNumber !== true)
    .map((c) => ({ c, parecido: cuantoSeParece(c.address ?? '', texto) }));
  const loMas = Math.max(0, ...suyos.map((x) => x.parecido));
  const calles = suyos
    .filter((x) => x.parecido === loMas)
    .sort((a, b) => Number(b.c.portalNumber === numero) - Number(a.c.portalNumber === numero))
    .flatMap(({ c }) => {
      const calle = laCalleQueSePropone(
        {
          tipo: c.tip_via ?? null,
          direccion: c.address ?? '',
          municipio,
          numero: c.portalNumber ?? null,
          codigoPostal: c.postalCode ?? null,
        },
        texto,
      );
      return calle === null ? [] : [calle];
    });
  const vistas = new Set<string>();
  return calles
    .filter((c) => {
      const nueva = !vistas.has(c.texto);
      vistas.add(c.texto);
      return nueva;
    })
    .slice(0, CALLES_QUE_SE_PROPONEN);
}

/** El de verdad. Sin clave: siempre está. */
export function callejeroDeCartoCiudad(): Callejero {
  // Un local no cambia de ciudad: su municipio se pregunta una vez por cada función que arranca.
  const municipios = new Map<string, string>();
  return {
    async buscar(texto, donde) {
      const clave = `${donde.poblacion ?? ''}|${donde.codigoPostal ?? ''}`;
      try {
        const municipio = municipios.get(clave) ?? (await elMunicipioOficial(donde));
        // Sin saber cuál es, en su código postal: es el suyo seguro, y de lo que salga se aprende.
        if (municipio === null && donde.codigoPostal === null) return [];
        const candidatos = await losCandidatos({
          q: texto,
          limit: '10',
          no_process: LO_QUE_NO_ES_UNA_CALLE.join(','),
          ...(municipio === null
            ? { cod_postal_filter: donde.codigoPostal ?? '' }
            : { municipio_filter: municipio }),
        });
        const suyo = municipio ?? candidatos[0]?.muni ?? null;
        if (suyo === null) return [];
        municipios.set(clave, suyo);
        return lasQueSeProponen(candidatos, suyo, texto);
      } catch {
        // No contesta, o contesta otra cosa: sin calles que proponer. No es un fallo de nadie.
        return [];
      }
    },
  };
}

/** El de las pruebas: las tres calles de la maqueta, y ninguna más. */
export function callejeroDeMentira(): Callejero {
  const calles = [
    { texto: 'Calle Mayor, 12', codigoPostal: '26001' },
    { texto: 'Calle Mayor, 21', codigoPostal: '26001' },
    { texto: 'Calle Mayor Alta, 4', codigoPostal: '26006' },
  ];
  return {
    buscar: (texto) => Promise.resolve(/mayor/i.test(texto) ? calles : []),
  };
}
