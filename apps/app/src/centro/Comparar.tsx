import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  COMO_ES_LA_COMPARACION,
  PERIODOS_PARA_COMPARAR,
  PUNTOS_DE_MAS,
  comoCambiaEnPorcentaje,
  conUnDecimal,
  deUnVistazo,
  type LoQueSeCompara,
  type PeriodoParaComparar,
} from '@estook/dominio';
import { IconoAtencion } from '@estook/iconos';
import { Segmentado, clases } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import { elTonoDelCambio, enPorcentaje, losDiasEnLetra, type Tono } from './comoSeDice.ts';
import type { Comparacion, UnoComparado } from './contrato.ts';
import { Cabeza, Hueco, Marca } from './Piezas.tsx';

const LOS_PERIODOS: Readonly<Record<PeriodoParaComparar, string>> = {
  semana: 'Semana',
  mes: 'Mes',
  ano: 'Año',
};

/** La más larga no llega al final: así se ve que es una medida y no un tope. */
const HASTA_DONDE = 1.14;

/** Una pregunta cada vez: quién gasta más, quién menos, y si va a mejor o a peor (lámina 6). */
export function Comparar() {
  const { cliente } = usarSesion();
  const ancho = usarElAncho();
  const enMovil = ancho === 'movil';
  const [que, setQue] = useState<LoQueSeCompara | null>(null);
  const [periodo, setPeriodo] = useState<PeriodoParaComparar>('semana');
  const consulta = useQuery({
    queryKey: ['comparar_restaurantes', que, periodo],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Comparacion> => {
      const respuesta = await cliente.consultar<Comparacion>('comparar_restaurantes', {
        ...(que === null ? {} : { que }),
        periodo,
      });
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
  const datos = consulta.data;
  const elegido = que ?? datos?.que ?? null;

  const losPeriodos = (
    <Segmentado
      etiqueta="De cuándo"
      opciones={PERIODOS_PARA_COMPARAR.map((p) => ({ valor: p, texto: LOS_PERIODOS[p] }))}
      valor={periodo}
      alElegir={setPeriodo}
      ancho={enMovil}
    />
  );
  const lasPreguntas = datos !== undefined && (
    <div
      role="radiogroup"
      aria-label="Qué se compara"
      className={clases(
        'cc-filtros',
        enMovil &&
          '-mx-[14px] !flex-nowrap overflow-x-auto px-[14px] py-[2px] [scrollbar-width:none]',
      )}
    >
      {datos.sePuede.map((cual) => (
        <button
          key={cual}
          type="button"
          role="radio"
          aria-checked={cual === elegido}
          className="cc-filtro shrink-0"
          onClick={() => {
            setQue(cual);
          }}
        >
          {COMO_ES_LA_COMPARACION[cual].nombre}
        </button>
      ))}
    </div>
  );

  return (
    <div className="cc">
      <Cabeza
        titulo="Comparar"
        soloParaLeer={enMovil}
        frase={
          datos === undefined
            ? ' '
            : `${losDiasEnLetra(datos.desde, datos.hasta)}${datos.laAnterior ? ' · La semana pasada: esta acaba de empezar' : ''}`
        }
      >
        {!enMovil && losPeriodos}
      </Cabeza>
      {lasPreguntas}
      {enMovil && losPeriodos}
      {consulta.isError && datos === undefined && (
        <div className="cc-aviso rojo" role="alert">
          <IconoAtencion size={22} />
          <div className="cuerpo">
            <strong>No hemos podido comparar tus restaurantes</strong>
            <span>Comprueba tu conexión y vuelve a probar.</span>
          </div>
          <button
            type="button"
            className="cc-boton chico"
            onClick={() => {
              void consulta.refetch();
            }}
          >
            Reintentar
          </button>
        </div>
      )}
      {datos === undefined ? (
        !consulta.isError && <Llegando />
      ) : (
        <div
          className={clases('contents', consulta.isPlaceholderData && '[&>*]:opacity-60')}
          aria-busy={consulta.isPlaceholderData}
        >
          {enMovil ? <EnElMovil datos={datos} /> : <EnGrande datos={datos} />}
          <ElMismoProducto datos={datos} />
          {datos.quedaPorSumar && (
            <p className="text-secundario text-texto-suave">
              Todavía faltan días de atrás por sumar. Se terminan de sumar esta noche.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Llegando() {
  return (
    <div className="cc-tarjeta">
      <p role="status" className="sr-only">
        Cargando la comparación
      </p>
      <header>
        <Hueco ancho={320} alto={18} />
      </header>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="cc-fila">
          <Hueco ancho={34} alto={34} />
          <span className="cuerpo">
            <Hueco ancho="100%" alto={24} />
          </span>
        </div>
      ))}
    </div>
  );
}

function comoSeEscribe(datos: Comparacion, valor: number | null): string {
  if (valor === null) return '—';
  if (COMO_ES_LA_COMPARACION[datos.que].enQue === 'porcentaje') return enPorcentaje(valor);
  return datos.que === 'ticket' ? conCentimos(valor) : deUnVistazo(valor);
}

function conCentimos(centimos: number): string {
  return `${(centimos / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

/** «Media del grupo: 31,3 €»: de cada 100 € se habla en euros, que es como se ha preguntado. */
function laMediaEnLetra(datos: Comparacion): string | null {
  const { mediaDelGrupo: media, que } = datos;
  if (media === null) return null;
  const enPuntos = COMO_ES_LA_COMPARACION[que].enQue === 'porcentaje';
  return enPuntos ? `${media.toFixed(1).replace('.', ',')} €` : comoSeEscribe(datos, media);
}

function elCambio(datos: Comparacion, r: UnoComparado): { texto: string; tono: Tono } {
  if (r.cambio === null) return { texto: '—', tono: null };
  const { enQue, subirEsBueno } = COMO_ES_LA_COMPARACION[datos.que];
  if (enQue === 'euros') {
    return { texto: comoCambiaEnPorcentaje(r.cambio), tono: elTonoDelCambio(r.cambio) };
  }
  const signo = r.cambio > 0 ? '+' : r.cambio < 0 ? '−' : '';
  const va = subirEsBueno ? r.cambio : -r.cambio;
  return {
    texto: `${signo}${Math.abs(r.cambio).toFixed(1).replace('.', ',')}`,
    // Menos de un punto a peor es lo normal de una semana a otra.
    tono: va > 0 ? 'bien' : va <= -1 ? 'mal' : null,
  };
}

/** En rojo, el que se pasa de la media del grupo más de lo que se deja pasar. En ventas, ninguno. */
function seSale(datos: Comparacion, r: UnoComparado): boolean {
  const { enQue, subirEsBueno } = COMO_ES_LA_COMPARACION[datos.que];
  if (enQue === 'euros' || subirEsBueno) return false;
  if (r.valor === null || datos.mediaDelGrupo === null) return false;
  return conUnDecimal(r.valor - datos.mediaDelGrupo) > PUNTOS_DE_MAS;
}

function LaBarra({
  datos,
  r,
  fina = false,
}: {
  readonly datos: Comparacion;
  readonly r: UnoComparado;
  readonly fina?: boolean;
}) {
  const tope = Math.max(1, ...datos.restaurantes.map((x) => x.valor ?? 0)) * HASTA_DONDE;
  const parte = (v: number) => `${String((Math.max(0, v) / tope) * 100)}%`;
  return (
    <div aria-hidden className={clases('cc-barra', fina && 'fina')}>
      <span
        className={clases('llena', seSale(datos, r) && 'la-peor')}
        style={{ width: parte(r.valor ?? 0) }}
      />
      {datos.mediaDelGrupo !== null && (
        <span className="media" style={{ left: parte(datos.mediaDelGrupo) }} />
      )}
    </div>
  );
}

function EnGrande({ datos }: { readonly datos: Comparacion }) {
  const entrarEn = usarEntrarEn();
  const media = laMediaEnLetra(datos);
  const como = COMO_ES_LA_COMPARACION[datos.que];
  const ahora = {
    semana: datos.laAnterior ? 'Semana pasada' : 'Esta semana',
    mes: 'Este mes',
    ano: 'Este año',
  }[datos.periodo];
  return (
    <section aria-label={como.pregunta} className="cc-tarjeta">
      <header>
        <h2>{como.pregunta}</h2>
        {media !== null && (
          <span className="ml-auto shrink-0 text-[calc(14px*var(--e))] font-medium text-texto-suave">
            Media del grupo: {media}
          </span>
        )}
      </header>
      <table className="cc-tabla">
        <thead>
          <tr>
            <th scope="col">Restaurante</th>
            <th scope="col" className="w-full">
              <span className="sr-only">Frente a los demás</span>
            </th>
            <th scope="col" className="num">
              {ahora}
            </th>
            <th scope="col" className="num">
              Su media
            </th>
            <th scope="col" className="num">
              Cambio
            </th>
            <th scope="col">
              <span className="sr-only">Entrar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {datos.restaurantes.map((r) => {
            const cambio = elCambio(datos, r);
            return (
              <tr key={r.id}>
                <td>
                  <span className="quien whitespace-nowrap">
                    <Marca id={r.id} nombre={r.nombre} />
                    {r.nombre}
                  </span>
                </td>
                <td>
                  <LaBarra datos={datos} r={r} />
                </td>
                <td className="num text-[calc(15.5px*var(--e))] font-bold">
                  {comoSeEscribe(datos, r.valor)}
                </td>
                <td className="num suave">{comoSeEscribe(datos, r.suMedia)}</td>
                <td className={clases('num', cambio.tono ?? 'suave')}>{cambio.texto}</td>
                <td className="num">
                  <button
                    type="button"
                    aria-label={`Entrar en ${r.nombre}`}
                    className="cc-boton chico"
                    onClick={() => {
                      void entrarEn(r.id);
                    }}
                  >
                    Entrar
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function EnElMovil({ datos }: { readonly datos: Comparacion }) {
  const media = laMediaEnLetra(datos);
  const como = COMO_ES_LA_COMPARACION[datos.que];
  return (
    <section aria-label={como.preguntaCorta} className="cc-tarjeta">
      <header className="!block">
        <h2 className="!text-[calc(16px*var(--e))]">{como.preguntaCorta}</h2>
        <p className="mt-[2px] text-[calc(13.5px*var(--e))] text-texto-suave">
          {media === null ? 'Todavía sin datos' : `La raya es la media del grupo: ${media}`}
        </p>
      </header>
      <ul>
        {datos.restaurantes.map((r) => (
          <li
            key={r.id}
            className="flex flex-col gap-[7px] px-[14px] py-[11px] not-first:border-t not-first:border-[var(--linea)]"
          >
            <span className="flex items-baseline justify-between gap-e3 text-[calc(15px*var(--e))]">
              <span className="min-w-0 truncate font-medium">{r.nombre}</span>
              <b className={clases('shrink-0 tabular-nums', seSale(datos, r) && 'mal')}>
                {comoSeEscribe(datos, r.valor)}
              </b>
            </span>
            <LaBarra datos={datos} r={r} fina />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lo mismo, comprado a dos precios. Solo llega si es seguro que es lo mismo (0230). */
function ElMismoProducto({ datos }: { readonly datos: Comparacion }) {
  const entrarEn = usarEntrarEn();
  const lo = datos.mismoProducto;
  if (lo === null) return null;
  const cuando = {
    semana: datos.laAnterior ? 'la semana pasada' : 'esta semana',
    mes: 'este mes',
    ano: 'este año',
  }[datos.periodo];
  return (
    <div className="cc-aviso ambar">
      <IconoAtencion size={22} />
      <div className="cuerpo">
        <strong>
          {lo.caro.nombre} compra {lo.producto} a {lo.caro.precio}; {lo.barato.nombre}, a{' '}
          {lo.barato.precio}
        </strong>
        <span>
          {lo.mismoProveedor ? 'Es del mismo proveedor. ' : ''}Con lo comprado {cuando}, la
          diferencia son {deUnVistazo(lo.diferencia)}.
        </span>
      </div>
      <button
        type="button"
        className="cc-boton chico"
        onClick={() => {
          void entrarEn(lo.caro.localId, '/almacen/compras/precios');
        }}
      >
        Comparar los precios
      </button>
    </div>
  );
}
