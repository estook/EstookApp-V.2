import { z } from 'zod';
import {
  alergenosDeLaReceta,
  cuandoSeHace,
  direccionDeLaCarta,
  enSuOrden,
  esAlergeno,
  fechaEnElLocal,
  fechaOperativa,
  horaEnElLocal,
  masDias,
  MESES_CONGELADO_DE_FABRICA,
  pareceConHuevoCrudo,
  type FechaOperativa,
} from '@estook/dominio';
import { cartelDeAlergenos, hojaDeAlergenos } from '@estook/documentos';
import { elLocalDeLaSesion } from '../alta.ts';
import { losAlergenosDeLosPlatos, type PlatoConSusAlergenos } from '../appcc-alergenos.ts';
import {
  conSusNombres,
  elDiaDeHoy,
  hayCocina,
  lasEtiquetas,
  losProcesos,
  type UnaEtiqueta,
} from '../appcc-cocina.ts';
import { elPlanOFallo, loQuePuedeEnElAppcc, soloQuienApunta } from '../appcc.ts';
import { laImpresoraDeEtiquetas, type PorDondeSale } from '../comandos/appcc-cocina.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import { elLibroDelLocal } from '../escandallos.ts';

/** Lo que enseña la cocina en el APPCC (0238): qué se enfría o se etiqueta, y los alérgenos. */

// ── Lo que se puede enfriar, etiquetar o congelar ────────────────────────────

/** Lo que se puso la última vez en una etiqueta de esto: se propone lo mismo, y nada si no hay ninguna. */
export interface LaUltimaEtiqueta {
  readonly dias: number | null;
  readonly conHuevoCrudo: boolean;
  readonly cantidad: string | null;
  readonly pegatinas: number;
}

export interface UnaElaboracion {
  readonly clave: string;
  readonly elaboracionId: string | null;
  readonly platoId: string | null;
  readonly nombre: string;
  readonly alergenos: readonly string[];
  readonly conHuevoCrudo: boolean;
  /** «Se hace los domingos», «Ayer, a las 12:20». Nulo si nunca se ha apuntado. */
  readonly cuando: string | null;
  /** Suele hacerse este día: sale lo primero. */
  readonly tocaHoy: boolean;
  readonly ultima: LaUltimaEtiqueta | null;
}

export interface UnProductoDeLaCocina {
  readonly id: string;
  readonly nombre: string;
  readonly alergenos: readonly string[];
  /** Lo que aguanta congelado, en meses. */
  readonly mesesCongelado: number;
  readonly lotes: readonly {
    readonly id: string;
    readonly codigo: string | null;
    readonly llegoEl: string;
    readonly caducaEl: string | null;
    readonly congelado: boolean;
  }[];
  /** Los días que duró abierto la última vez que se etiquetó. */
  readonly diasAbierto: number | null;
}

export interface LoDeLaCocina {
  readonly dia: string;
  readonly nombreDelLocal: string;
  readonly elaboraciones: readonly UnaElaboracion[];
  readonly productos: readonly UnProductoDeLaCocina[];
  readonly impresora: PorDondeSale | null;
  readonly codigosDeHoy: readonly { readonly codigo: string; readonly nombre: string }[];
  readonly puedeAlmacen: boolean;
}

/** Hasta cuándo se mira lo que se suele hacer. */
const DIAS_DE_COSTUMBRE = 60;

const claveDe = (e: {
  readonly elaboracionId: string | null;
  readonly platoId: string | null;
  readonly nombre: string;
}) => e.elaboracionId ?? e.platoId ?? `nombre:${e.nombre.trim().toLocaleLowerCase('es')}`;

const laUltima = (
  etiquetas: readonly UnaEtiqueta[],
  zonaHoraria: string,
): LaUltimaEtiqueta | null => {
  const e = etiquetas.at(-1);
  if (e === undefined) return null;
  const hecho = fechaEnElLocal(new Date(e.hechoEn), zonaHoraria);
  return {
    dias: e.conHora ? null : diasDe(hecho, e.caducaEl),
    conHuevoCrudo: e.conHora,
    cantidad: e.cantidad,
    pegatinas: e.pegatinas,
  };
};

function diasDe(desde: FechaOperativa, hasta: FechaOperativa): number {
  return Math.trunc((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
}

export const appccParaLaCocina = consulta<Record<string, never>, LoDeLaCocina>({
  nombre: 'appcc_para_la_cocina',
  entrada: z.object({}).strict(),
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const dia = elDiaDeHoy(contexto, plan);
    const desde = masDias(dia, -DIAS_DE_COSTUMBRE);
    const etiquetas = await lasEtiquetas(contexto, localId, plan, { desde, hasta: dia });
    const procesos = await losProcesos(contexto, localId, plan, desde, dia, false);
    const libro = await elLibroDelLocal(contexto, localId, false);
    const platos = await contexto.sql<{ id: string; nombre: string; alergenos: string }[]>`
      select id::text as id, nombre, to_json(alergenos)::text as alergenos
        from estook.plato where local_id = ${localId}::uuid and activo order by nombre
    `;

    // Las elaboraciones de los Escandallos, los platos de la carta y lo que se escribió a mano otras veces.
    interface Base {
      readonly elaboracionId: string | null;
      readonly platoId: string | null;
      readonly nombre: string;
      readonly alergenos: readonly string[];
    }
    const bases = new Map<string, Base>();
    const pon = (b: Base) => {
      const clave = claveDe(b);
      if (!bases.has(clave)) bases.set(clave, b);
    };
    for (const e of libro.elaboraciones.values()) {
      if (!e.activo) continue;
      pon({
        elaboracionId: e.id,
        platoId: null,
        nombre: e.nombre,
        alergenos: enSuOrden(
          [
            ...alergenosDeLaReceta(
              libro.recetaDeLaElaboracion.get(e.id)?.lineas ?? [],
              libro.libro,
            ),
          ].filter(esAlergeno),
        ),
      });
    }
    for (const p of platos) {
      pon({
        elaboracionId: null,
        platoId: p.id,
        nombre: p.nombre,
        alergenos: enSuOrden(
          [
            ...alergenosDeLaReceta(libro.recetaDelPlato.get(p.id)?.lineas ?? [], libro.libro),
            ...(JSON.parse(p.alergenos) as string[]),
          ].filter(esAlergeno),
        ),
      });
    }
    const deElaborado = etiquetas.filter((e) => e.tipo === 'elaborado');
    for (const e of deElaborado) {
      if (e.elaboracionId !== null || e.platoId !== null) continue;
      pon({ elaboracionId: null, platoId: null, nombre: e.nombre, alergenos: e.alergenos });
    }
    for (const p of procesos) {
      if (p.que !== 'enfriar' && p.que !== 'recalentar') continue;
      if (p.elaboracionId !== null || p.platoId !== null) continue;
      pon({ elaboracionId: null, platoId: null, nombre: p.nombre, alergenos: [] });
    }

    const elaboraciones = [...bases]
      .map(([clave, b]): UnaElaboracion => {
        const suyas = deElaborado.filter((e) => claveDe(e) === clave);
        const veces = [
          ...suyas.map((e) => ({ dia: e.dia, hora: e.hora })),
          ...procesos
            .filter((p) => p.que === 'enfriar' && claveDe(p) === clave)
            .map((p) => ({ dia: p.dia, hora: p.hora })),
        ];
        const cuando = cuandoSeHace(veces, dia);
        const ultima = laUltima(suyas, plan.zonaHoraria);
        return {
          clave,
          ...b,
          conHuevoCrudo: ultima?.conHuevoCrudo ?? pareceConHuevoCrudo(b.nombre),
          cuando: cuando?.texto ?? null,
          tocaHoy: cuando?.toca ?? false,
          ultima,
        };
      })
      .sort(
        (a, b) =>
          Number(b.tocaHoy) - Number(a.tocaHoy) ||
          Number(b.cuando !== null) - Number(a.cuando !== null) ||
          Number(b.elaboracionId !== null) - Number(a.elaboracionId !== null) ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );

    const lotes = await contexto.sql<
      {
        id: string;
        producto_id: string;
        codigo: string | null;
        llego_el: string;
        caduca_el: string | null;
        congelado: boolean;
      }[]
    >`
      select l.id::text as id, l.producto_id::text as producto_id, l.codigo,
             l.recibido_el::text as llego_el, l.caduca_el::text as caduca_el,
             l.congelado_el is not null as congelado
        from estook.lote l
       where l.local_id = ${localId}::uuid and l.retirado_en is null
         and (l.queda is null or l.queda > 0)
       order by l.caduca_el nulls last, l.recibido_el desc
       limit 3000
    `;
    const productos = await contexto.sql<
      { id: string; nombre: string; alergenos: string; meses: number | null }[]
    >`
      select p.id::text as id, p.nombre, to_json(p.alergenos)::text as alergenos,
             p.congelado_aguanta_meses as meses
        from estook.producto p
        left join estook.categoria_de_producto c on c.id = p.categoria_id
       where p.local_id = ${localId}::uuid and p.activo and coalesce(c.grupo, 'comida') = 'comida'
       order by p.nombre
       limit 3000
    `;
    const puede = await contexto.sql<{ almacen: boolean; nombre: string }[]>`
      select estook.puede_editar('app.almacen', ${localId}::uuid) as almacen, nombre
        from estook.local where id = ${localId}::uuid
    `;
    const impresora = await laImpresoraDeEtiquetas(contexto, localId);
    return {
      dia,
      nombreDelLocal: puede[0]?.nombre ?? '',
      elaboraciones,
      productos: productos.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        alergenos: enSuOrden((JSON.parse(p.alergenos) as string[]).filter(esAlergeno)),
        mesesCongelado: p.meses ?? MESES_CONGELADO_DE_FABRICA,
        lotes: lotes
          .filter((l) => l.producto_id === p.id)
          .map((l) => ({
            id: l.id,
            codigo: l.codigo,
            llegoEl: l.llego_el,
            caducaEl: l.caduca_el,
            congelado: l.congelado,
          })),
        diasAbierto:
          laUltima(
            etiquetas.filter((e) => e.tipo === 'abierto' && e.productoId === p.id),
            plan.zonaHoraria,
          )?.dias ?? null,
      })),
      impresora:
        impresora === null
          ? null
          : { id: impresora.id, nombre: impresora.nombre, deQue: impresora.deQue },
      codigosDeHoy: etiquetas
        .filter((e) => e.dia === dia)
        .map((e) => ({ codigo: e.codigo, nombre: e.nombre })),
      puedeAlmacen: puede[0]?.almacen === true,
    };
  },
});

// ── Los alérgenos ────────────────────────────────────────────────────────────

export interface LosAlergenosDelLocal {
  readonly listo: boolean;
  readonly puedeRevisar: boolean;
  readonly platos: readonly (Omit<PlatoConSusAlergenos, 'lleva'> & { readonly lleva: number })[];
  /** Quién lo revisó la última vez, si está todo revisado y al día. */
  readonly ultima: {
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly dia: string;
    readonly hora: string;
  } | null;
}

async function losPlatosRevisados(contexto: Contexto, localId: string) {
  return (await hayCocina(contexto)) ? losAlergenosDeLosPlatos(contexto, localId) : [];
}

const laUltimaRevision = (platos: readonly PlatoConSusAlergenos[], zonaHoraria: string) => {
  const era = platos
    .flatMap((p) => (p.revisado === null ? [] : [p.revisado]))
    .sort((a, b) => (a.en < b.en ? 1 : -1))[0];
  return era === undefined
    ? null
    : {
        personaId: era.personaId,
        quien: era.quien,
        dia: fechaEnElLocal(new Date(era.en), zonaHoraria),
        hora: horaEnElLocal(new Date(era.en), zonaHoraria),
      };
};

/** La ve todo el equipo que apunta: sirve para contestar en la mesa. Y quien lo lleva, también con el local cerrado. */
export const appccLosAlergenos = consulta<Record<string, never>, LosAlergenosDelLocal>({
  nombre: 'appcc_los_alergenos',
  entrada: z.object({}).strict(),
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    if (!(await loQuePuedeEnElAppcc(contexto, localId)).lleva)
      await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const listo = await hayCocina(contexto);
    const platos = await conSusNombres(
      contexto,
      localId,
      await losPlatosRevisados(contexto, localId),
    );
    return {
      listo,
      puedeRevisar: listo && (await loQuePuedeEnElAppcc(contexto, localId)).lleva,
      platos: platos.map((p) => ({ ...p, lleva: p.lleva.length })),
      ultima: laUltimaRevision(platos, plan.zonaHoraria),
    };
  },
});

/** El cartel de la sala y la hoja con todos los platos (Real Decreto 126/2015, artículo 6). */
export const appccAlergenosEnPdf = consulta<{ forma: 'cartel' | 'hoja' }, UnPdf>({
  nombre: 'appcc_alergenos_en_pdf',
  entrada: z.object({ forma: z.enum(['cartel', 'hoja']) }).strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, { forma }) {
    const localId = elLocalDeLaSesion(contexto);
    const marca = await laMarcaDelLocal(contexto, localId);
    const cuando = hechoEl(contexto.ahora, marca.zonaHoraria);
    if (forma === 'cartel') {
      return hacerElPdf(
        contexto,
        cartelDeAlergenos({
          marca,
          hechoEl: cuando,
          carta: await laCartaConAlergenos(contexto, localId),
        }),
        { nombre: 'cartel-de-alergenos.pdf', pie: '', sinPie: true },
      );
    }
    const platos = await losPlatosRevisados(contexto, localId);
    if (platos.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'No hay platos en la carta: la hoja saldría vacía.',
      });
    }
    const ultima = laUltimaRevision(platos, marca.zonaHoraria);
    return hacerElPdf(
      contexto,
      hojaDeAlergenos({
        marca,
        hechoEl: cuando,
        revisado:
          ultima === null
            ? null
            : `Revisado${ultima.quien === null ? '' : ` por ${ultima.quien}`} el ${enLetra(fechaOperativa(ultima.dia))}, a las ${ultima.hora}`,
        platos: platos.map((p) => ({
          nombre: p.nombre,
          seccion: p.seccion,
          alergenos: p.alergenos,
          trazas: p.trazas,
          sinRevisar: p.revisado === null || p.cambios.length > 0,
        })),
      }),
      {
        nombre: `alergenos-${fechaEnElLocal(contexto.ahora, marca.zonaHoraria)}.pdf`,
        pie: `Alérgenos · ${marca.nombreDelLocal}`,
        apaisado: true,
      },
    );
  },
});

const enLetra = (dia: FechaOperativa) =>
  new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(
    new Date(`${dia}T12:00:00Z`),
  );

/** La carta del QR, si es la de Estook y enseña los alérgenos. Si no, el cartel va sin QR. */
async function laCartaConAlergenos(contexto: Contexto, localId: string): Promise<string | null> {
  const filas = await contexto.sql<
    { direccion: string | null; abre: string; alergenos: boolean }[]
  >`
    select l.direccion_de_la_carta as direccion, coalesce(c.abre, 'estook') as abre,
           coalesce(c.alergenos, true) as alergenos
      from estook.local l left join estook.carta_online c on c.local_id = l.id
     where l.id = ${localId}::uuid
  `;
  const f = filas[0];
  return f?.direccion === undefined || f.direccion === null || f.abre !== 'estook' || !f.alergenos
    ? null
    : direccionDeLaCarta(f.direccion);
}
