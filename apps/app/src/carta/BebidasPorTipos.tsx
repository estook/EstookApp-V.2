import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { ColorDeLaBotonera, IconoDeLaSeccion } from '@estook/dominio';
import { IconoAnadir, IconoEditar, IconoFlechaDerecha } from '@estook/iconos';
import { puedeVer } from '@estook/permisos';
import { Boton, ErrorEnCristiano, Hoja, LaBaldosaDeLaSeccion, Tarjeta } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import { comoDinero } from '../almacen/contrato.ts';
import type { PlatoEnLaLista } from '../escandallos/contrato.ts';
import { comoSeVeLaSeccionDeLaCarta, type MiCarta, type UnPlato } from './contrato.ts';
import { elColorDelTipo } from './losTiposDeLaCarta.ts';
import {
  ETIQUETA_PARA_HACIENDA,
  esDistintaDeSuTipo,
  lasBebidasPorTipos,
  loQueDejaEnCentimos,
  type ParaHaciendaDelTipo,
} from './bebidasPorTipos.ts';

type ElCoste = NonNullable<PlatoEnLaLista['coste']>;

/** Lo que se abre al tocar el lápiz de un tipo: la hoja de su sección (nombre, color, icono, orden). */
interface TipoEnHoja {
  readonly id: string;
  readonly nombre: string;
  readonly color: ColorDeLaBotonera | null;
  readonly icono: IconoDeLaSeccion;
}

/**
 * **Carta › Bebidas, por tipos** (0185, maqueta 2, escena «Carta › Bebidas»; 0190, la parte 2).
 *
 *   · Arriba, **los tipos en pastillas**: «Todas · 42» y cada uno, para mirar solo ese.
 *   · **Cada tipo en su tarjeta**: su icono y su color, quién lo prepara y cuándo sale («Barra · con la
 *     comida»), y qué es para Hacienda a la derecha. Dentro, **cada bebida con su coste, su precio y
 *     lo que te deja** (sin IVA, en euros), solo a quien ve costes; a los demás, su precio.
 *   · **Todas, también las de a mano** (la maqueta): antes «Lo que deja» solo enseñaba lo que se
 *     montaba solo, y con ello el pan y la burrata (Richi, 16-dic). Ahora es Bebidas: solo bebidas.
 *   · **Cada bebida dice su tipo y se cambia con un toque** (0190, 8.2): la flecha de su fila.
 *
 * Tocar una bebida abre su ficha, como en Comida.
 */
export function BebidasPorTipos({
  datos,
  costeDe,
  alAbrir,
  alAnadir,
  alEditarTipo,
}: {
  readonly datos: MiCarta;
  readonly costeDe: ReadonlyMap<string, ElCoste>;
  readonly alAbrir: (id: string) => void;
  readonly alAnadir: (seccionId: string | null) => void;
  readonly alEditarTipo: (tipo: TipoEnHoja) => void;
}) {
  const { permisos } = usarSesion();
  const veCostes = puedeVer(permisos, 'app.escandallos') && costeDe.size > 0;
  const { tipos, sinTipo } = lasBebidasPorTipos(datos);
  const [mirando, setMirando] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState<UnPlato | null>(null);
  const total = tipos.reduce((n, t) => n + t.bebidas.length, 0) + sinTipo.length;
  // El IVA de lo que se sirve en el local: con él, el precio sin IVA de cada bebida. El de las bebidas
  // en el local es el mismo para todas (restauración); si no hay regla, «Te deja» no se inventa.
  const tipoEnElLocal = datos.tiposParaHacienda?.bebida_refrescante.enElLocal ?? null;
  const visibles = mirando === null ? tipos : tipos.filter((t) => t.seccion.id === mirando);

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
                  {...(datos.puedeEditar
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
                  veCostes={veCostes}
                  costeDe={costeDe}
                  tipoEnElLocal={tipoEnElLocal}
                  alAbrir={alAbrir}
                  {...(datos.puedeEditar && tipos.length > 1 ? { alCambiar: setCambiando } : {})}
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
                frase="Ponle su tipo con la flecha"
              />
              <TablaDeBebidas
                titulo="Sin tipo"
                bebidas={sinTipo}
                delTipo={null}
                veCostes={veCostes}
                costeDe={costeDe}
                tipoEnElLocal={tipoEnElLocal}
                alAbrir={alAbrir}
                {...(datos.puedeEditar && tipos.length > 0 ? { alCambiar: setCambiando } : {})}
              />
            </Tarjeta>
          </div>
        )}
      </div>

      {cambiando !== null && (
        <CambiarDeTipo
          bebida={cambiando}
          datos={datos}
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

function TablaDeBebidas({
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
  readonly bebidas: readonly UnPlato[];
  readonly delTipo: ParaHaciendaDelTipo | null;
  readonly veCostes: boolean;
  readonly costeDe: ReadonlyMap<string, ElCoste>;
  readonly tipoEnElLocal: number | null;
  readonly alAbrir: (id: string) => void;
  readonly alCambiar?: (bebida: UnPlato) => void;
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
                    alAbrir(b.id);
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
                <td className="px-e2 py-e2 text-right tabular-nums text-texto-suave">
                  {coste === null ? '—' : comoDinero(coste)}
                </td>
              )}
              <td className="px-e2 py-e2 text-right font-semibold tabular-nums">
                {b.precioCentimos === null ? 'Sin precio' : comoDinero(b.precioCentimos)}
              </td>
              {veCostes && (
                <td
                  className={`px-e2 py-e2 text-right font-bold tabular-nums ${deja !== null && deja < 0 ? 'text-mal' : 'text-bien'}`}
                >
                  {deja === null ? '—' : comoDinero(deja)}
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
  datos,
  alCerrar,
}: {
  readonly bebida: UnPlato;
  readonly datos: MiCarta;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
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
    await refrescar();
    alCerrar();
  }

  return (
    <Hoja abierta ajustada alCerrar={alCerrar} titulo={`¿De qué tipo es ${bebida.nombre}?`}>
      {error !== null && <ErrorEnCristiano error={error} />}
      <ul className="flex flex-col pt-e2">
        {datos.secciones.map((s) => {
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
