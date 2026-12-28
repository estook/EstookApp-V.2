import { useState } from 'react';
import {
  BotonDelAppcc,
  Heroe,
  MosaicoDelControl,
  PastillaDelAppcc,
  TarjetaDeFilas,
} from '@estook/appcc';
import { COMO_ES_EL_PAPEL, enumerar, type PapelDelAppcc } from '@estook/dominio';
import {
  IconoAdelante,
  IconoAtencion,
  IconoFlechaDerecha,
  IconoHecho,
  IconoLuna,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { Aviso, Cargando, Hoja, Segmentado, clases } from '@estook/ui';
import { ComoEsta } from '../appcc/sanidad/ComoEsta.tsx';
import { diaCorto } from '../appcc/sanidad/losDias.ts';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarElAppccDeTodos, usarEntrarEn } from '../ganchos/usarElCentro.ts';
import type { AppccDeLosLocales, UnLocalConSuAppcc } from './contrato.ts';
import { Marca } from './Piezas.tsx';

/** El APPCC de todos los restaurantes (0236, lámina 14): primero lo que va mal, y a cuál hay que ir. */

const HOY = '/servicio/appcc/hoy';
const PAPELES = '/servicio/appcc/papeles';

export function ElAppccDeTodos() {
  const [cuando, setCuando] = useState<'hoy' | '30_dias'>('hoy');
  const consulta = usarElAppccDeTodos(cuando);
  const datos = consulta.data;
  const enMovil = usarElAncho() === 'movil';
  const cuantos = datos?.locales.length ?? 0;
  return (
    <div className="cc">
      <header className="flex flex-wrap items-center justify-between gap-[14px]">
        <div className="flex items-center gap-[13px]">
          <MosaicoDelControl tipo="sanidad" tamano={enMovil ? 42 : 46} />
          <div>
            <p className="text-[0.84375rem] leading-tight text-texto-suave">
              {datos === undefined
                ? 'Tus restaurantes'
                : enMovil
                  ? `${String(cuantos)} ${cuantos === 1 ? 'restaurante' : 'restaurantes'}`
                  : cuando === 'hoy'
                    ? `Hoy, ${datos.hora}`
                    : 'Los últimos 30 días'}
            </p>
            <h1 className="text-[1.5rem] font-extrabold leading-tight tracking-[-0.02em]">APPCC</h1>
          </div>
        </div>
        <Segmentado
          etiqueta="De cuándo"
          opciones={[
            { valor: 'hoy', texto: 'Hoy' },
            { valor: '30_dias', texto: '30 días' },
          ]}
          valor={cuando}
          alElegir={setCuando}
        />
      </header>
      {consulta.isError ? (
        <Aviso tono="mal" titulo="No se ha podido leer el APPCC de tus restaurantes">
          Prueba otra vez dentro de un momento.
        </Aviso>
      ) : datos === undefined ? (
        <Cargando que="el APPCC de tus restaurantes" lineas={6} />
      ) : (
        <LosSuyos datos={datos} />
      )}
    </div>
  );
}

function LosSuyos({ datos }: { readonly datos: AppccDeLosLocales }) {
  const entrarEn = usarEntrarEn();
  const [viendoPapeles, setViendoPapeles] = useState(false);
  const elPeor = datos.locales.find((l) => l.problema !== null);
  const enMovil = usarElAncho() === 'movil';
  return (
    <>
      {elPeor?.problema != null && enMovil && (
        <button
          type="button"
          className="text-left"
          onClick={() => {
            void entrarEn(elPeor.localId, HOY);
          }}
        >
          <Heroe
            tono="mal"
            arriba={`${elPeor.nombre} · ${enMinuscula(desdeCuando(elPeor.problema))}`}
            titulo={elPeor.problema.titulo}
            debajo={enMayuscula(loQueFalta(elPeor.problema))}
          />
        </button>
      )}
      {elPeor?.problema != null && !enMovil && (
        <section
          aria-label="Lo primero"
          className="flex flex-wrap items-center gap-[16px] rounded-[26px] p-[18px] text-white md:px-[22px]"
          style={{
            background:
              'radial-gradient(120% 140% at 100% 0, #f07a5c 0, #b93024 26%, #7c1a12 100%)',
            boxShadow: '0 12px 28px rgb(160 33 21 / 0.27)',
          }}
        >
          <span
            aria-hidden
            className="grid size-[50px] shrink-0 place-items-center rounded-[15px] bg-white/20"
          >
            <IconoAtencion size={26} />
          </span>
          <span className="min-w-[13rem] flex-1">
            <h2 className="text-balance text-[1.25rem] font-extrabold leading-tight tracking-[-0.01em]">
              {elPeor.nombre}: {enMinuscula(elPeor.problema.titulo)}
            </h2>
            <p className="mt-[2px] text-[0.90625rem] text-white/90">{loDelPeor(elPeor.problema)}</p>
          </span>
          <span>
            <BotonDelAppcc
              tono="blanco"
              icono={<IconoAdelante size={20} />}
              onClick={() => {
                void entrarEn(elPeor.localId, HOY);
              }}
            >
              Ver
            </BotonDelAppcc>
          </span>
        </section>
      )}

      <TarjetaDeFilas>
        {datos.locales.map((l) => (
          <UnLocal
            key={l.localId}
            local={l}
            en30Dias={datos.cuando === '30_dias'}
            alEntrar={() => {
              void entrarEn(l.localId, HOY);
            }}
          />
        ))}
      </TarjetaDeFilas>

      {datos.papeles.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setViendoPapeles(true);
          }}
          className="flex min-h-[70px] w-full items-center gap-[13px] rounded-[20px] border border-borde bg-superficie px-[15px] py-[12px] text-left [box-shadow:var(--sombra-tarjeta)] hover:bg-fondo/60"
        >
          <MosaicoDelControl tipo="papel" />
          <span className="min-w-0 flex-1">
            <b className="block text-[1rem] font-bold leading-tight">
              {enLetra(datos.papeles.length)} {datos.papeles.length === 1 ? 'papel' : 'papeles'} que
              mirar en el grupo
            </b>
            <small className="mt-[2px] block text-[0.84375rem] text-texto-suave">
              {queSon(datos.papeles)}
            </small>
          </span>
          <IconoFlechaDerecha size={19} className="shrink-0 text-texto-suave" />
        </button>
      )}

      {viendoPapeles && (
        <Hoja
          abierta
          titulo="Papeles que mirar"
          alCerrar={() => {
            setViendoPapeles(false);
          }}
        >
          <div className="flex flex-col gap-[14px] pt-e4">
            {datos.locales
              .map((l) => ({ l, suyos: datos.papeles.filter((p) => p.localId === l.localId) }))
              .filter(({ suyos }) => suyos.length > 0)
              .map(({ l, suyos }) => (
                <TarjetaDeFilas key={l.localId}>
                  <button
                    type="button"
                    aria-label={`Ver los papeles de ${l.nombre}`}
                    onClick={() => {
                      void entrarEn(l.localId, PAPELES);
                    }}
                    className="flex min-h-[62px] w-full items-center gap-[12px] px-[14px] text-left hover:bg-fondo/60"
                  >
                    <Marca id={l.localId} nombre={l.nombre} tamano={36} />
                    <b className="min-w-0 flex-1 truncate">{l.nombre}</b>
                    <IconoFlechaDerecha size={18} className="text-texto-suave" />
                  </button>
                  {suyos.map((p) => (
                    <div
                      key={`${p.que}·${p.persona ?? ''}`}
                      className="flex min-h-[54px] items-center gap-[12px] px-[14px] py-[8px]"
                    >
                      <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold">
                        {p.persona === null
                          ? COMO_ES_EL_PAPEL[p.que].nombre
                          : `Formación de ${p.persona}`}
                      </span>
                      <ComoEsta estado={p.estado} />
                    </div>
                  ))}
                </TarjetaDeFilas>
              ))}
          </div>
        </Hoja>
      )}
    </>
  );
}

type ElProblema = NonNullable<UnLocalConSuAppcc['problema']>;

const desdeCuando = (p: ElProblema) =>
  p.deHoy ? `Desde las ${p.hora}` : `Desde el ${diaCorto(p.dia, p.dia)}, a las ${p.hora}`;
const loQueFalta = (p: ElProblema) =>
  p.pideMedir ? 'falta volver a medir' : 'falta decir cómo se ha resuelto';

const loDelPeor = (p: ElProblema) =>
  p.quien === null
    ? `${desdeCuando(p)}. ${enMayuscula(loQueFalta(p))}`
    : `${desdeCuando(p)}. Lo lleva ${p.quien}, y ${loQueFalta(p)}`;

const COMO: Readonly<
  Record<
    UnLocalConSuAppcc['como'],
    {
      readonly texto: string;
      readonly tono: 'bien' | 'mal' | 'ojo' | 'nada';
      readonly icono: Icono | null;
      readonly barra: string;
    }
  >
> = {
  al_dia: {
    texto: 'Al día',
    tono: 'bien',
    icono: IconoHecho,
    barra: 'linear-gradient(90deg,#3cc985,#1f8f57)',
  },
  problema: {
    texto: 'Problema',
    tono: 'mal',
    icono: IconoAtencion,
    barra: 'linear-gradient(90deg,#f07a5c,#c23b2c)',
  },
  tarde: {
    texto: 'Tarde',
    tono: 'ojo',
    icono: IconoReloj,
    barra: 'linear-gradient(90deg,#f0ad4e,#c47a00)',
  },
  cerrado: { texto: 'Cerrado', tono: 'nada', icono: IconoLuna, barra: '#8b979a' },
  sin_preparar: { texto: 'Sin preparar', tono: 'nada', icono: null, barra: '#8b979a' },
};

function UnLocal({
  local: l,
  en30Dias,
  alEntrar,
}: {
  readonly local: UnLocalConSuAppcc;
  readonly en30Dias: boolean;
  readonly alEntrar: () => void;
}) {
  const { texto, tono, icono: Suyo, barra } = COMO[l.como];
  const cuenta = l.de === 0 ? null : `${String(l.hechos)} de ${String(l.de)}`;
  const dice = l.como === 'tarde' && en30Dias ? 'Con huecos' : texto;
  return (
    <button
      type="button"
      onClick={alEntrar}
      className={clases(
        'flex min-h-[76px] w-full items-center gap-[13px] px-[15px] py-[11px] text-left md:gap-[18px] md:px-[18px]',
        l.como === 'problema' ? 'bg-mal-suave/50 hover:bg-mal-suave' : 'hover:bg-fondo/60',
      )}
    >
      <Marca id={l.localId} nombre={l.nombre} tamano={46} />
      <span className="min-w-0 flex-1 md:w-[15rem] md:flex-none">
        <b className="block truncate text-[1.03125rem] font-bold leading-tight">{l.nombre}</b>
        <small className="mt-[2px] block text-[0.84375rem] leading-snug text-texto-suave">
          {l.frase}
        </small>
      </span>
      <span
        aria-hidden
        className="hidden h-[14px] min-w-0 flex-1 overflow-hidden rounded-redondo bg-borde/70 md:block"
      >
        <span
          className="block h-full rounded-redondo"
          style={{
            width: `${String(l.de === 0 ? 0 : (l.hechos / l.de) * 100)}%`,
            background: barra,
          }}
        />
      </span>
      <b className="hidden w-[5.5rem] shrink-0 text-right text-[1rem] font-bold tabular-nums md:block">
        {cuenta ?? ''}
      </b>
      <span className="shrink-0 md:hidden">
        <PastillaDelAppcc tono={tono} {...(Suyo === null ? {} : { icono: <Suyo size={14} /> })}>
          <span className="sr-only">{dice}, </span>
          {cuenta ?? dice}
        </PastillaDelAppcc>
      </span>
      <span className="hidden w-[8.25rem] shrink-0 justify-end md:flex">
        <PastillaDelAppcc tono={tono} {...(Suyo === null ? {} : { icono: <Suyo size={14} /> })}>
          {dice}
        </PastillaDelAppcc>
      </span>
    </button>
  );
}

const LETRA = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve'];
const enLetra = (n: number) => LETRA[n] ?? String(n);
const enMinuscula = (t: string) => t.charAt(0).toLocaleLowerCase('es') + t.slice(1);
const enMayuscula = (t: string) => t.charAt(0).toLocaleUpperCase('es') + t.slice(1);

/** «Dos formaciones y un control de plagas»: por lo que son, no por de quién. */
function queSon(papeles: AppccDeLosLocales['papeles']): string {
  const cuantos = new Map<PapelDelAppcc, number>();
  for (const p of papeles) cuantos.set(p.que, (cuantos.get(p.que) ?? 0) + 1);
  return enMayuscula(
    enumerar(
      [...cuantos].map(([que, n]) =>
        que === 'formacion'
          ? n === 1
            ? 'una formación'
            : `${enLetra(n).toLocaleLowerCase('es')} formaciones`
          : `${enMinuscula(COMO_ES_EL_PAPEL[que].nombre)}${n === 1 ? '' : ` (${String(n)})`}`,
      ),
    ),
  );
}
