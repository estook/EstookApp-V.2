import { useState, type ReactNode } from 'react';
import type { ColorDeLaBotonera, IconoDeLaSeccion, ParaHaciendaDelTipo } from '@estook/dominio';
import { IconoAnadir, IconoEditar, IconoFlechaDerecha } from '@estook/iconos';
import { ErrorEnCristiano, type ErrorDeLaApi } from '../Aviso.tsx';
import { Boton } from '../Boton.tsx';
import { Hoja } from '../Hoja.tsx';
import { Tarjeta } from '../Tarjeta.tsx';
import { LaBaldosaDeLaSeccion } from '../../secciones/LaBaldosaDeLaSeccion.tsx';
import type { ClienteDeFacturas } from '../../ganchos/usarLectura.ts';
import {
  ETIQUETA_PARA_HACIENDA,
  comoEuros,
  comoSeVeLaSeccionDeLaCarta,
  elColorDelTipo,
  esDistintaDeSuTipo,
  lasBebidasPorTipos,
  loQueDejaEnCentimos,
  type BebidaDeLaCarta,
  type CartaDeBebidas,
  type CosteDeLaBebida,
  type SeccionDeLaCarta,
} from './laCartaDeBebidas.ts';

/** Lo que se abre al tocar el lápiz de un tipo: la hoja de su sección (nombre, color, icono, orden). */
export interface TipoEnHoja {
  readonly id: string;
  readonly nombre: string;
  readonly color: ColorDeLaBotonera | null;
  readonly icono: IconoDeLaSeccion;
}

/**
 * **Carta › Bebidas, por tipos** (0185, maqueta 2, escena «Carta › Bebidas»; 0190, las partes 2 y 3),
 * **la misma en Estook y en Estook TPV**: en el TPV es Ajustes › Productos › Bebidas, lo que antes era
 * «Monta tus bebidas» (0190, 8.5).
 *
 *   · Arriba, **los tipos en pastillas**: «Todas · 42» y cada uno, para mirar solo ese.
 *   · **Cada tipo en su tarjeta**: su icono y su color, quién lo prepara y cuándo sale («Barra · con la
 *     comida»), y qué es para Hacienda a la derecha. Dentro, **cada bebida con su coste, su precio y
 *     lo que te deja** (sin IVA, en euros), solo a quien ve costes; a los demás, su precio.
 *   · **Cada bebida dice su tipo y se cambia con un toque** (0190, 8.2): la flecha de su fila. Donde
 *     no se puede cambiar la carta (el TPV), no sale.
 *
 * Tocar una bebida la abre: en Estook, su ficha; en el TPV, su botón.
 */
export function BebidasPorTipos<S extends SeccionDeLaCarta, P extends BebidaDeLaCarta>({
  datos,
  costeDe,
  veCostes,
  alAbrir,
  alAnadir,
  alEditarTipo,
  tieneLapiz,
  tipoInicial = null,
  cambiarDeTipo,
  aviso,
}: {
  readonly datos: CartaDeBebidas<S, P>;
  readonly costeDe: ReadonlyMap<string, CosteDeLaBebida>;
  /** Solo a quien ve los costes (Escandallos). */
  readonly veCostes: boolean;
  readonly alAbrir: (bebida: P) => void;
  readonly alAnadir: (seccionId: string | null) => void;
  readonly alEditarTipo?: (tipo: TipoEnHoja) => void;
  /** Qué tipos llevan el lápiz. Sin decirlo, todos, para quien puede cambiar la carta. */
  readonly tieneLapiz?: (seccionId: string) => boolean;
  /** El tipo que se mira al abrir; sin él, todos. */
  readonly tipoInicial?: string | null;
  /** Cambiar de tipo es cambiar el plato de sección: con la sesión, y lo que se hace después. */
  readonly cambiarDeTipo?: {
    readonly cliente: ClienteDeFacturas;
    readonly alCambiado: () => Promise<void> | void;
  };
  /** Lo que se dice entre los tipos y las bebidas (0199, punto 24: «Tenemos la foto de 7…»). */
  readonly aviso?: ReactNode;
}) {
  const conCostes = veCostes && costeDe.size > 0;
  const { tipos, sinTipo } = lasBebidasPorTipos(datos);
  const [mirando, setMirando] = useState<string | null>(
    datos.secciones.some((s) => s.id === tipoInicial) ? tipoInicial : null,
  );
  const [cambiando, setCambiando] = useState<P | null>(null);
  const total = tipos.reduce((n, t) => n + t.bebidas.length, 0) + sinTipo.length;
  // El IVA de lo que se sirve en el local: con él, el precio sin IVA de cada bebida. El de las bebidas
  // en el local es el mismo para todas (restauración); si no hay regla, «Te deja» no se inventa.
  const tipoEnElLocal = datos.tiposParaHacienda?.bebida_refrescante.enElLocal ?? null;
  const visibles = mirando === null ? tipos : tipos.filter((t) => t.seccion.id === mirando);
  const puedeCambiar = datos.puedeEditar && cambiarDeTipo !== undefined;

  return (
    <div className="flex flex-col gap-e4">
      {/* Los tipos, arriba (la maqueta: «Todas · 42», Cervezas, Vinos y cava…). */}
      {tipos.length > 1 && (
        <nav
          aria-label="Tipos de bebida"
          className="-mx-e1 flex gap-e2 overflow-x-auto px-e1 pb-e1 [scrollbar-width:none]"
        >
          <Pastilla
            puesta={mirando === null}
            alPulsar={() => {
              setMirando(null);
            }}
          >
            Todas · {total}
          </Pastilla>
          {tipos.map((t) => (
            <Pastilla
              key={t.seccion.id}
              puesta={mirando === t.seccion.id}
              alPulsar={() => {
                setMirando(t.seccion.id);
              }}
            >
              {t.seccion.nombre}
            </Pastilla>
          ))}
        </nav>
      )}

      {aviso}

      <div className="columns-1 gap-e4 lg:columns-2">
        {visibles.map((t) => {
          const seVe = comoSeVeLaSeccionDeLaCarta(t.seccion);
          return (
            <div key={t.seccion.id} className="mb-e4 break-inside-avoid">
              <Tarjeta pegado>
                <CabeceraDelTipo
                  nombre={t.seccion.nombre}
                  icono={seVe.icono}
                  color={seVe.color}
                  saleAlFinal={t.seccion.saleAlFinal === true}
                  paraHacienda={t.paraHacienda}
                  {...(alEditarTipo !== undefined &&
                  (tieneLapiz?.(t.seccion.id) ?? datos.puedeEditar)
                    ? {
                        alEditar: () => {
                          alEditarTipo({
                            id: t.seccion.id,
                            nombre: t.seccion.nombre,
                            color: seVe.color,
                            icono: seVe.icono,
                          });
                        },
                      }
                    : {})}
                />
                <TablaDeBebidas
                  titulo={t.seccion.nombre}
                  bebidas={t.bebidas}
                  delTipo={t.paraHacienda}
                  veCostes={conCostes}
                  costeDe={costeDe}
                  tipoEnElLocal={tipoEnElLocal}
                  alAbrir={alAbrir}
                  {...(puedeCambiar && tipos.length > 1 ? { alCambiar: setCambiando } : {})}
                />
                {datos.puedeEditar && (
                  <div className="px-e3 pb-e3">
                    <Boton
                      tono="texto"
                      icono={<IconoAnadir size={16} />}
                      onClick={() => {
                        alAnadir(t.seccion.id);
                      }}
                    >
                      Añadir aquí
                    </Boton>
                  </div>
                )}
              </Tarjeta>
            </div>
          );
        })}
        {mirando === null && sinTipo.length > 0 && (
          <div className="mb-e4 break-inside-avoid">
            <Tarjeta pegado>
              <CabeceraDelTipo
                nombre="Sin tipo"
                icono="cup-soda"
                color={null}
                saleAlFinal={false}
                paraHacienda={null}
                frase={puedeCambiar ? 'Ponle su tipo con la flecha' : 'Su tipo se pone en Estook'}
              />
              <TablaDeBebidas
                titulo="Sin tipo"
                bebidas={sinTipo}
                delTipo={null}
                veCostes={conCostes}
                costeDe={costeDe}
                tipoEnElLocal={tipoEnElLocal}
                alAbrir={alAbrir}
                {...(puedeCambiar && tipos.length > 0 ? { alCambiar: setCambiando } : {})}
              />
            </Tarjeta>
          </div>
        )}
      </div>

      {cambiando !== null && cambiarDeTipo !== undefined && (
        <CambiarDeTipo
          bebida={cambiando}
          secciones={datos.secciones}
          cliente={cambiarDeTipo.cliente}
          alCambiado={cambiarDeTipo.alCambiado}
          alCerrar={() => {
            setCambiando(null);
          }}
        />
      )}
    </div>
  );
}

function Pastilla({
  puesta,
  alPulsar,
  children,
}: {
  readonly puesta: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesta}
      onClick={alPulsar}
      className={`flex min-h-toque shrink-0 items-center rounded-redondo border px-e4 text-secundario font-semibold whitespace-nowrap ${puesta ? 'border-transparent bg-texto text-superficie' : 'border-borde bg-superficie text-texto'}`}
    >
      {children}
    </button>
  );
}

/** Qué es para Hacienda, en su color (el de los seis tipos de la 0185). */
function EtiquetaParaHacienda({
  paraHacienda,
  corta = false,
}: {
  readonly paraHacienda: ParaHaciendaDelTipo;
  readonly corta?: boolean;
}) {
  const color = elColorDelTipo(paraHacienda);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-redondo font-bold whitespace-nowrap ${corta ? 'px-e2 text-[11px] leading-[18px]' : 'px-e3 py-[3px] text-etiqueta'}`}
      style={{ color, background: `color-mix(in srgb, ${color} 13%, transparent)` }}
    >
      {ETIQUETA_PARA_HACIENDA[paraHacienda]}
    </span>
  );
}

function CabeceraDelTipo({
  nombre,
  icono,
  color,
  saleAlFinal,
  paraHacienda,
  frase,
  alEditar,
}: {
  readonly nombre: string;
  readonly icono: IconoDeLaSeccion;
  readonly color: ColorDeLaBotonera | null;
  readonly saleAlFinal: boolean;
  readonly paraHacienda: ParaHaciendaDelTipo | null;
  readonly frase?: string;
  readonly alEditar?: () => void;
}) {
  return (
    <header className="flex items-center gap-e3 px-e4 pt-e4 pb-e2">
      <LaBaldosaDeLaSeccion icono={icono} color={color} lado={40} />
      <div className="flex min-w-0 flex-1 flex-col leading-tight">
        <h2 className="truncate text-cuerpo font-bold">{nombre}</h2>
        <span className="text-etiqueta text-texto-suave">
          {frase ?? `Barra · ${saleAlFinal ? 'al final' : 'con la comida'}`}
        </span>
      </div>
      {paraHacienda !== null && <EtiquetaParaHacienda paraHacienda={paraHacienda} />}
      {alEditar !== undefined && (
        <Boton tono="texto" tamano="s" aria-label={`Cambiar el tipo ${nombre}`} onClick={alEditar}>
          <IconoEditar size={16} />
        </Boton>
      )}
    </header>
  );
}

function TablaDeBebidas<P extends BebidaDeLaCarta>({
  titulo,
  bebidas,
  delTipo,
  veCostes,
  costeDe,
  tipoEnElLocal,
  alAbrir,
  alCambiar,
}: {
  readonly titulo: string;
  readonly bebidas: readonly P[];
  readonly delTipo: ParaHaciendaDelTipo | null;
  readonly veCostes: boolean;
  readonly costeDe: ReadonlyMap<string, CosteDeLaBebida>;
  readonly tipoEnElLocal: number | null;
  readonly alAbrir: (bebida: P) => void;
  readonly alCambiar?: (bebida: P) => void;
}) {
  if (bebidas.length === 0) {
    return <p className="px-e4 pb-e2 text-secundario text-texto-suave">Sin bebidas todavía.</p>;
  }
  return (
    <table aria-label={titulo} className="w-full text-secundario">
      <thead>
        <tr className="text-left text-etiqueta font-semibold text-texto-tenue">
          <th className="px-e4 py-e2">Bebida</th>
          {veCostes && <th className="px-e2 py-e2 text-right">Coste</th>}
          <th className="px-e2 py-e2 text-right">Precio</th>
          {veCostes && <th className="px-e2 py-e2 text-right">Te deja</th>}
          {alCambiar !== undefined && (
            <th className="w-0 pr-e3">
              <span className="sr-only">Tipo</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {bebidas.map((b) => {
          const coste = costeDe.get(b.id)?.costeCentimos ?? null;
          const deja = loQueDejaEnCentimos(b.precioCentimos, tipoEnElLocal, coste);
          const distinta = esDistintaDeSuTipo(b, delTipo);
          const debajo =
            b.vinculadoA === null
              ? b.descripcion
              : [b.vinculadoA.nombre, b.vinculadoA.racion].filter((x) => x !== null).join(' · ');
          return (
            <tr key={b.id} className="border-t border-borde">
              <td className="px-e4 py-e2">
                <button
                  type="button"
                  onClick={() => {
                    alAbrir(b);
                  }}
                  className="flex min-w-0 flex-col text-left"
                >
                  <span className="flex flex-wrap items-center gap-e1 font-semibold">
                    {b.nombre}
                    {distinta !== null && <EtiquetaParaHacienda paraHacienda={distinta} corta />}
                    {b.agotado !== null && (
                      <span className="text-[11px] font-bold text-mal">Agotado</span>
                    )}
                  </span>
                  {debajo !== null && debajo !== '' && (
                    <span className="truncate text-etiqueta text-texto-tenue">{debajo}</span>
                  )}
                </button>
              </td>
              {veCostes && (
                <td className="px-e2 py-e2 text-right whitespace-nowrap tabular-nums text-texto-suave">
                  {coste === null ? '—' : comoEuros(coste)}
                </td>
              )}
              <td className="px-e2 py-e2 text-right font-semibold whitespace-nowrap tabular-nums">
                {b.precioCentimos === null ? 'Sin precio' : comoEuros(b.precioCentimos)}
              </td>
              {veCostes && (
                <td
                  className={`px-e2 py-e2 text-right font-bold whitespace-nowrap tabular-nums ${deja !== null && deja < 0 ? 'text-mal' : 'text-bien'}`}
                >
                  {deja === null ? '—' : comoEuros(deja)}
                </td>
              )}
              {alCambiar !== undefined && (
                <td className="pr-e3 text-right">
                  <Boton
                    tono="texto"
                    tamano="s"
                    aria-label={`Cambiar de tipo: ${b.nombre}`}
                    title="Cambiar de tipo"
                    onClick={() => {
                      alCambiar(b);
                    }}
                  >
                    <IconoFlechaDerecha size={16} className="shrink-0" />
                  </Boton>
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * **¿De qué tipo es?** Un toque y la bebida pasa a ese tipo: de sección en la carta y de página en el
 * TPV, y hereda lo que el tipo es para Hacienda si nadie lo eligió en ella (0190, 8.2).
 */
function CambiarDeTipo({
  bebida,
  secciones,
  cliente,
  alCambiado,
  alCerrar,
}: {
  readonly bebida: BebidaDeLaCarta;
  readonly secciones: readonly SeccionDeLaCarta[];
  readonly cliente: ClienteDeFacturas;
  readonly alCambiado: () => Promise<void> | void;
  readonly alCerrar: () => void;
}) {
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [moviendo, setMoviendo] = useState<string | null>(null);

  async function mover(seccionId: string) {
    setMoviendo(seccionId);
    setError(null);
    const respuesta = await cliente.ejecutar('cambiar_plato', {
      plato_id: bebida.id,
      version: bebida.version,
      seccion_id: seccionId,
    });
    setMoviendo(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alCambiado();
    alCerrar();
  }

  return (
    <Hoja abierta ajustada alCerrar={alCerrar} titulo={`¿De qué tipo es ${bebida.nombre}?`}>
      {error !== null && <ErrorEnCristiano error={error} />}
      <ul className="flex flex-col pt-e2">
        {secciones.map((s) => {
          const seVe = comoSeVeLaSeccionDeLaCarta(s);
          const suyo = s.id === bebida.seccionId;
          return (
            <li key={s.id} className="border-b border-borde last:border-0">
              <button
                type="button"
                aria-pressed={suyo}
                disabled={suyo || moviendo !== null}
                onClick={() => void mover(s.id)}
                className="flex min-h-[3.5rem] w-full items-center gap-e3 py-e2 text-left disabled:opacity-100"
              >
                <LaBaldosaDeLaSeccion icono={seVe.icono} color={seVe.color} lado={36} suave />
                <span className="min-w-0 flex-1 text-cuerpo font-semibold">{s.nombre}</span>
                {suyo && <span className="text-secundario font-semibold text-bien">Ahora</span>}
                {moviendo === s.id && (
                  <span className="text-secundario text-texto-suave">Cambiando…</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Hoja>
  );
}
