import { useState } from 'react';
import {
  BotonDelAppcc,
  FilaDelControl,
  FlechaDeSeguir,
  MosaicoDelControl,
  Nota,
  PastillaDelAppcc,
  type TipoDeControl,
} from '@estook/appcc';
import { enGrados, fechaOperativa, masDias } from '@estook/dominio';
import {
  IconoAbrirFuera,
  IconoAtras,
  IconoCandado,
  IconoDescargar,
  IconoInspeccion,
} from '@estook/iconos';
import { Aviso, Cargando, clases, ErrorEnCristiano, Hoja, LogoDelLocal } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { usarBajar } from '../../ganchos/usarBajar.ts';
import type {
  ApartadoParaSanidad,
  BloqueParaSanidad,
  FilaParaSanidad,
  LoParaSanidad,
} from './contrato.ts';
import { diaLargo } from './losDias.ts';

/**
 * Para Sanidad (0236, lámina 11): lo que se le enseña a quien inspecciona. A pantalla entera, solo se puede
 * mirar y bajar, y del equipo van las iniciales.
 */

const TIPO_DEL_APARTADO: Readonly<Record<ApartadoParaSanidad, TipoDeControl>> = {
  plan: 'papel',
  peligros: 'mal',
  temperaturas: 'frio',
  limpieza: 'limpio',
  genero: 'genero',
  problemas: 'arreglo',
  alergenos: 'alergeno',
  trazabilidad: 'lote',
  formacion: 'formacion',
  residuos: 'aceite',
};

const FECHAS = [
  { valor: '30', texto: '30 días' },
  { valor: '91', texto: '3 meses' },
  { valor: '365', texto: '1 año' },
  { valor: 'otras', texto: 'Otras' },
] as const;
type Fechas = (typeof FECHAS)[number]['valor'];

export function ParaSanidad({
  hoy,
  alCerrar,
}: {
  readonly hoy: string;
  readonly alCerrar: () => void;
}) {
  const { yo } = usarSesion();
  const [fechas, setFechas] = useState<Fechas>('91');
  const [otras, setOtras] = useState({
    desde: masDias(fechaOperativa(hoy), -30),
    hasta: hoy,
  });
  const [apartado, setApartado] = useState<ApartadoParaSanidad | null>(null);
  const { bajar, bajando, bajado, error } = usarBajar();
  const { desde, hasta } =
    fechas === 'otras'
      ? otras
      : { desde: masDias(fechaOperativa(hoy), -Number(fechas)) as string, hasta: hoy };
  const bien =
    desde !== '' && hasta !== '' && desde <= hasta && desde >= masDias(fechaOperativa(hoy), -731);
  const lectura = usarLectura<LoParaSanidad>('appcc_para_sanidad', { desde, hasta }, bien, true);
  const dentro = usarLectura<LoParaSanidad>(
    'appcc_para_sanidad',
    { desde, hasta, apartado: apartado ?? '' },
    bien && apartado !== null,
  );
  const datos = lectura.data;
  const elAbierto = dentro.data?.apartado ?? null;

  return (
    <Hoja
      abierta
      todaLaPantalla
      alCerrar={alCerrar}
      titulo="Para Sanidad"
      cabecera={
        <header className="flex shrink-0 items-center gap-[12px] border-b border-borde px-e4 pb-[10px] pt-[calc(10px+env(safe-area-inset-top))] md:px-e6">
          <LogoDelLocal
            nombre={yo?.local?.nombre ?? ''}
            logo={yo?.local?.logo ?? null}
            colorDeMarca={yo?.local?.colorDeMarca ?? null}
            alto={36}
          />
          <b className="min-w-0 flex-1 truncate text-[1rem]">
            {datos?.nombreDelLocal ?? yo?.local?.nombre ?? ''}
          </b>
          <button
            type="button"
            onClick={alCerrar}
            className="inline-flex min-h-toque items-center gap-[8px] rounded-redondo px-[12px] font-bold hover:bg-borde/60"
          >
            <IconoCandado size={18} /> Salir
          </button>
        </header>
      }
    >
      <div className="mx-auto flex w-full max-w-[74rem] flex-col gap-[14px] pt-[16px] md:px-e3 lg:gap-e4 lg:pt-e5">
        <section
          className="flex flex-wrap items-center gap-[16px] rounded-[26px] p-[18px] text-white lg:px-[24px]"
          style={{
            background:
              'radial-gradient(120% 140% at 100% 0, #1fb3ad 0, #0a6f6f 26%, #0a3f45 100%)',
            boxShadow: '0 12px 28px rgb(10 97 99 / 0.27)',
          }}
        >
          <span
            aria-hidden
            className="grid size-[56px] shrink-0 place-items-center rounded-[17px] bg-white/15 max-[389px]:hidden"
          >
            <IconoInspeccion size={28} />
          </span>
          <span className="min-w-[11rem] flex-1">
            <h2 className="text-[1.5rem] font-extrabold leading-tight tracking-[-0.02em]">
              Para Sanidad
            </h2>
            <p className="text-[0.90625rem] text-white/90">
              Solo se puede mirar.
              {datos !== undefined &&
                ` Lo abre ${datos.quien}, ${diaLargo(datos.dia, datos.dia)} a las ${datos.hora}`}
            </p>
          </span>
          <span className="flex gap-[10px] max-md:w-full [&>button:last-child]:max-md:flex-1">
            <BotonDelAppcc
              icono={<IconoDescargar size={20} />}
              cargando={bajando === 'appcc_para_sanidad_en_pdf'}
              disabled={!bien || bajando !== null}
              onClick={() => {
                void bajar('appcc_para_sanidad_en_pdf', { desde, hasta });
              }}
            >
              PDF
            </BotonDelAppcc>
            <BotonDelAppcc
              tono="blanco"
              icono={<IconoDescargar size={20} />}
              cargando={bajando === 'appcc_para_sanidad_en_hoja'}
              disabled={!bien || bajando !== null}
              onClick={() => {
                void bajar('appcc_para_sanidad_en_hoja', { desde, hasta });
              }}
            >
              Hoja de cálculo
            </BotonDelAppcc>
          </span>
        </section>
        {error !== null && <ErrorEnCristiano error={error} />}
        {bajado !== null && <Nota>Descargado: {bajado}</Nota>}

        <div className="flex flex-wrap items-center gap-[12px]">
          <b className="text-[0.9375rem]">Fechas</b>
          <Pastillas etiqueta="Fechas" opciones={FECHAS} valor={fechas} alElegir={setFechas} />
          <span className="text-[0.84375rem] text-texto-suave md:ml-auto">
            {bien
              ? `Del ${diaLargo(desde, hoy)} al ${diaLargo(hasta, hoy)}`
              : 'De la primera a la última, y dos años como mucho'}
          </span>
        </div>
        {fechas === 'otras' && (
          <div className="flex flex-wrap gap-[12px]">
            {(['desde', 'hasta'] as const).map((cual) => (
              <label
                key={cual}
                className="flex items-center gap-[8px] text-secundario font-semibold"
              >
                {cual === 'desde' ? 'Desde el' : 'Hasta el'}
                <input
                  type="date"
                  max={hoy}
                  value={otras[cual]}
                  onChange={(e) => {
                    const { value } = e.currentTarget;
                    setOtras((antes) => ({ ...antes, [cual]: value }));
                  }}
                  className="min-h-toque rounded-[14px] border-2 border-borde-fuerte/60 bg-superficie px-[10px] text-cuerpo"
                />
              </label>
            ))}
          </div>
        )}

        {apartado !== null ? (
          <div className="flex flex-col gap-[14px]">
            <button
              type="button"
              onClick={() => {
                setApartado(null);
              }}
              className="inline-flex min-h-toque items-center gap-[7px] self-start font-bold"
            >
              <IconoAtras size={19} /> Todos los apartados
            </button>
            {dentro.isError ? (
              <NoSeLee />
            ) : elAbierto === null || dentro.isPlaceholderData ? (
              <Cargando que="los registros" lineas={6} />
            ) : (
              <>
                <h2 className="flex items-center gap-[12px] text-[1.375rem] font-extrabold tracking-[-0.01em]">
                  <MosaicoDelControl tipo={TIPO_DEL_APARTADO[elAbierto.clave]} />
                  {elAbierto.nombre}
                </h2>
                {elAbierto.bloques.map((b) => (
                  <UnBloque key={b.titulo} bloque={b} />
                ))}
              </>
            )}
          </div>
        ) : lectura.isError ? (
          <NoSeLee />
        ) : datos === undefined ? (
          <Cargando que="los registros" lineas={6} />
        ) : (
          <div className="grid overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)] md:grid-cols-2">
            {datos.apartados.map((a, i) => (
              <div
                key={a.clave}
                className={clases(i > 0 && 'border-t border-borde', i === 1 && 'md:border-t-0')}
              >
                <FilaDelControl
                  tipo={TIPO_DEL_APARTADO[a.clave]}
                  titulo={a.nombre}
                  debajo={a.resumen}
                  aLaDerecha={<FlechaDeSeguir />}
                  alPulsar={() => {
                    setApartado(a.clave);
                  }}
                />
              </div>
            ))}
          </div>
        )}
        <p className="pb-[8px] text-[0.8125rem] text-texto-suave">
          Los registros llevan la hora en que se apuntaron; lo de madrugada cuenta en el día de ese
          servicio. Del equipo, solo las iniciales.
        </p>
      </div>
    </Hoja>
  );
}

const NoSeLee = () => (
  <Aviso tono="mal" titulo="No se han podido leer los registros">
    Están guardados. Prueba otra vez dentro de un momento.
  </Aviso>
);

function Pastillas<V extends string>({
  etiqueta,
  opciones,
  valor,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: V; readonly texto: string }[];
  readonly valor: V;
  readonly alElegir: (valor: V) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className="inline-flex max-w-full rounded-redondo border border-borde bg-superficie p-[4px]"
    >
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          onClick={() => {
            alElegir(o.valor);
          }}
          className={clases(
            'min-h-[44px] whitespace-nowrap rounded-redondo px-[14px] text-[0.875rem] font-semibold max-[389px]:px-[9px]',
            o.valor === valor ? 'bg-texto text-superficie' : 'text-texto-suave hover:text-texto',
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Cuántas filas se pintan de una vez: un año de una nevera son miles. */
const DE_UNA_VEZ = 40;

function UnBloque({ bloque: b }: { readonly bloque: BloqueParaSanidad }) {
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);
  return (
    <section
      aria-label={b.titulo}
      className="overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
    >
      <header className="px-[16px] py-[12px]">
        <h3 className="text-[1rem] font-extrabold">{b.titulo}</h3>
        {b.debajo !== null && <p className="text-[0.84375rem] text-texto-suave">{b.debajo}</p>}
      </header>
      {b.grafica !== null && <LaGrafica {...b.grafica} />}
      {b.filas.length === 0 ? (
        <p className="border-t border-borde px-[16px] py-[13px] text-secundario text-texto-suave">
          {b.vacio}
        </p>
      ) : (
        <ul>
          {b.filas.slice(0, cuantas).map((f, i) => (
            <UnaFila key={String(i)} fila={f} deQue={b.titulo} />
          ))}
        </ul>
      )}
      {b.filas.length > cuantas && (
        <button
          type="button"
          className="min-h-[52px] w-full border-t border-borde font-bold hover:bg-fondo/60"
          onClick={() => {
            setCuantas(cuantas + DE_UNA_VEZ * 4);
          }}
        >
          Ver más ({String(b.filas.length - cuantas)})
        </button>
      )}
    </section>
  );
}

const TONO = { bien: 'bien', tarde: 'ojo', mal: 'malSuave', falta: 'mal' } as const;

function UnaFila({ fila: f, deQue }: { readonly fila: FilaParaSanidad; readonly deQue: string }) {
  const cuando = [f.cuando, f.hora].filter((t) => t !== null).join(' · ');
  return (
    <li className="flex flex-wrap items-center gap-x-[14px] gap-y-[4px] border-t border-borde px-[16px] py-[10px] text-[0.90625rem]">
      {cuando !== '' && (
        <span className="shrink-0 text-[0.84375rem] tabular-nums text-texto-suave max-md:basis-full md:w-[7.5rem]">
          {cuando}
        </span>
      )}
      <span className="min-w-[9rem] flex-1">
        {/* El nombre del bloque no se repite en cada línea: ahí manda la medida. */}
        <b className="block font-semibold leading-snug">
          {f.titulo === deQue && f.dato !== null ? f.dato : f.titulo}
        </b>
        {f.debajo !== null && (
          <small className="block text-[0.8125rem] text-texto-suave">{f.debajo}</small>
        )}
        {f.partes.map((p) => (
          <span key={p.que} className="mt-[2px] block text-[0.84375rem]">
            <b className="font-semibold">{p.que}.</b> {p.texto}
          </span>
        ))}
      </span>
      {f.dato !== null && f.titulo !== deQue && (
        <span className="max-w-full text-[0.875rem] font-semibold">{f.dato}</span>
      )}
      {f.enlace !== null && (
        <a
          href={f.enlace}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-toque items-center gap-[6px] font-bold underline-offset-4 hover:underline"
        >
          <IconoAbrirFuera size={16} /> Ver
        </a>
      )}
      {f.quien !== null && <span className="text-[0.84375rem] text-texto-suave">{f.quien}</span>}
      {f.estado !== null &&
        (f.como === null ? (
          <span className="max-w-full text-[0.8125rem] text-texto-suave">{f.estado}</span>
        ) : (
          <PastillaDelAppcc tono={TONO[f.como]}>{f.estado}</PastillaDelAppcc>
        ))}
    </li>
  );
}

/** La temperatura de cada día con su límite. Lo mismo que va en el PDF. */
function LaGrafica({ limite, puntos }: NonNullable<BloqueParaSanidad['grafica']>) {
  const ANCHO = 600;
  const ALTO = 110;
  const grados = [...puntos.map((p) => p.grados), limite];
  const margen = Math.max(1, (Math.max(...grados) - Math.min(...grados)) * 0.2);
  const alto = Math.max(...grados) + margen;
  const bajo = Math.min(...grados) - margen;
  const y = (v: number) => ((alto - v) / (alto - bajo)) * ALTO;
  const x = (i: number) => (puntos.length < 2 ? 0 : (i / (puntos.length - 1)) * ANCHO);
  return (
    <div className="flex items-stretch gap-[8px] px-[16px] pb-[14px]">
      <span className="relative w-[52px] shrink-0 text-[0.75rem] font-bold text-mal">
        <span
          className="absolute -translate-y-1/2 whitespace-nowrap"
          style={{ top: `${String((y(limite) / ALTO) * 100)}%` }}
        >
          {enGrados(limite)}
        </span>
      </span>
      <svg
        viewBox={`0 0 ${String(ANCHO)} ${String(ALTO)}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${String(puntos.length)} medidas, límite ${enGrados(limite)}`}
        className="h-[110px] min-w-0 flex-1 rounded-[10px]"
      >
        <rect width={ANCHO} height={y(limite)} fill="var(--color-mal)" opacity="0.1" />
        <rect
          y={y(limite)}
          width={ANCHO}
          height={ALTO - y(limite)}
          fill="var(--color-bien)"
          opacity="0.12"
        />
        <line
          x2={ANCHO}
          y1={y(limite)}
          y2={y(limite)}
          stroke="var(--color-mal)"
          strokeWidth="1.5"
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={puntos.map((p, i) => `${x(i).toFixed(1)},${y(p.grados).toFixed(1)}`).join(' ')}
          fill="none"
          stroke="#14a0a2"
          strokeWidth="2.2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
