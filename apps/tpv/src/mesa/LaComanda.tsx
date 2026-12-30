import { Fragment, useState, type ReactNode } from 'react';
import { centimos, entreFactor, type LosTiposDelLocal } from '@estook/dominio';
import { Boton, Hoja } from '@estook/ui';
import {
  IconoAnadir,
  IconoBorrar,
  IconoCobrar,
  IconoEnviar,
  IconoHecho,
  IconoCuenta,
  IconoImprimir,
  IconoLibre,
  IconoMas,
  IconoMover,
  IconoNota,
  IconoQuitar,
  type Icono,
} from '@estook/iconos';
import type { LaMesa } from '../datos/tipos.ts';
import { cambiarLinea, quitarLinea, type Borrador } from '../logica/comanda.ts';
import type { ElIvaPlegado as ElIvaDeLaCuenta } from '../logica/elIva.ts';
import { elPase, losDeDentro, type LineaALaVista } from '../logica/laCuenta.ts';
import type { ComoVaElGrupo, PaseDeLaComanda } from '../logica/laComanda.ts';
import { loQueEstabaHecho } from '../logica/loHecho.ts';
import { comensales, cuantoLlevan, eurosConSimbolo, laHora, losNombres } from '../logica/texto.ts';
import { Avatar } from '../inicio/Avatar.tsx';
import { ElPlato } from './LaCuenta.tsx';
import { DORADO, Pagado } from './Pagado.tsx';
import { ElIvaPlegado, VerElIva } from '../rapida/ElIvaPlegado.tsx';

/**
 * **La comanda de la mesa** (el rediseño de cristal, 0162, entrega 2 · 2; maqueta del 4-dic): la
 * cabecera con la mesa, quién la lleva y sus tres acciones; los pases; a dónde va lo que se toca; lo
 * pedido **por pases**, cada uno con su estado y lo que suma; y abajo el total con **dos botones**:
 * con algo sin mandar, «Cobrar» y «Mandar 3»; sin nada, «Cuenta» (imprimirla) y «Cobrar 42,50 €».
 *
 * En la caja y la tablet tumbada va a la derecha; en la tablet de pie y el móvil, en una hoja que
 * se abre desde la barra de abajo (`LaMesa`).
 */

/** La cabecera: «Mesa 2», con quién la lleva, los comensales y cuánto llevan; y sus tres acciones. */
export function LaCabeceraDeLaComanda({
  mesa,
  alMover,
  alNota,
  alMas,
}: {
  readonly mesa: LaMesa;
  /** Nulas hasta que llega el plano: las opciones lo necesitan. */
  readonly alMover: (() => void) | null;
  readonly alNota: (() => void) | null;
  readonly alMas: (() => void) | null;
}) {
  const quien = [
    mesa.camarero,
    mesa.paraLas === undefined || mesa.paraLas === null ? null : `para las ${laHora(mesa.paraLas)}`,
    comensales(mesa.personas),
    cuantoLlevan(mesa.minutos),
  ]
    .filter((x) => x !== null)
    .join(' · ');
  const nota = mesa.notaParaCocina;
  return (
    <div className="flex items-start gap-3 border-b border-[var(--linea-vidrio)] px-4 pb-3 pt-4">
      <div className="min-w-0 flex-1">
        <h2 className="[overflow-wrap:break-word] letra-[24px] font-extrabold leading-[1.1] tracking-[-0.01em]">
          {mesa.titulo}
        </h2>
        {/* En dos líneas si no cabe: cortado, «4 h 1…» no decía cuánto llevan (Richi, 4-dic). */}
        <p className="mt-1 flex items-center gap-[6px] letra-[13px] font-semibold leading-[1.3] text-texto-suave">
          {mesa.camarero !== null && <Avatar nombre={mesa.camarero} lado={22} />}
          <span className="min-w-0">{quien}</span>
        </p>
        {nota !== null && (
          <p className="mt-1 [overflow-wrap:break-word] letra-[12.5px] font-bold text-atencion">
            Cocina: {nota}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-[6px]">
        <Accion
          etiqueta="Mover la mesa: cambiar, juntar o pasar"
          icono={IconoMover}
          onClick={alMover}
        />
        <Accion
          etiqueta={nota === null ? 'Nota para cocina' : `Nota para cocina: ${nota}`}
          icono={IconoNota}
          puesta={nota !== null}
          onClick={alNota}
        />
        <Accion etiqueta="Más opciones de la mesa" icono={IconoMas} onClick={alMas} />
      </div>
    </div>
  );
}

function Accion({
  etiqueta,
  icono: Dibujo,
  onClick,
  puesta = false,
}: {
  readonly etiqueta: string;
  readonly icono: Icono;
  readonly onClick: (() => void) | null;
  readonly puesta?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={onClick === null}
      onClick={onClick ?? undefined}
      className={[
        'grid size-[42px] place-items-center rounded-xl disabled:opacity-45',
        puesta ? 'elegido-naranja' : 'relieve text-texto-suave',
      ].join(' ')}
    >
      <Dibujo size={20} />
    </button>
  );
}

const EL_CHIP: Readonly<Record<ComoVaElGrupo, { texto: string; clase: string }>> = {
  servido: { texto: 'Servido', clase: 'bg-[var(--bien-tinte)] text-bien' },
  listo: { texto: 'Listo', clase: 'bg-[var(--bien-tinte)] text-bien' },
  marcha: { texto: 'En marcha', clase: 'bg-[var(--info-tinte)] text-info' },
  espera: { texto: 'En espera', clase: 'bg-[var(--relieve-fuerte)] text-texto-suave' },
  nuevo: { texto: 'Nuevo', clase: 'bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]' },
};

/** «Cafés y copas» (0185, 5.4; maqueta del 13-dic): en su recuadro tostado, aparte de lo de comer. */
const EL_FINAL =
  '-mx-[10px] rounded-[14px] border border-[color-mix(in_srgb,var(--color-seccion-marron)_28%,transparent)] bg-[color-mix(in_srgb,var(--color-seccion-marron)_10%,transparent)] px-[9px] py-1';

const NADA: ReadonlySet<string> = new Set();
const NINGUN_PASE: ReadonlySet<number> = new Set();

/**
 * **Lo pedido, por pases.** Tocar una línea abre lo que se puede hacer con ella (0106): lo nuevo,
 * su nota y su pase; lo mandado, cambiar la nota, cambiarlo por otro, devolverlo o quitarlo. Lo
 * nuevo lleva su − y su + a mano, como en la maqueta.
 */
export function LasLineasDeLaComanda({
  grupos,
  borrador,
  alCambiarElBorrador,
  porPases,
  pases,
  tocaMarchar,
  sinPreguntarAlMarchar,
  alMarchar,
  antes,
  enLaRapida = false,
  enviandose = NADA,
  marchandose = NINGUN_PASE,
}: {
  readonly grupos: readonly PaseDeLaComanda[];
  readonly borrador: Borrador;
  readonly alCambiarElBorrador: (b: Borrador) => void;
  readonly porPases: boolean;
  /** Los pases a los que se puede mover un plato sin mandar. */
  readonly pases: readonly number[];
  /** El pase que ya toca marchar (lo de antes ha salido entero), o nulo. */
  readonly tocaMarchar: number | null;
  /** La cocina solo en papel (0119): nadie tacha, así que marchar va directo, sin preguntar. */
  readonly sinPreguntarAlMarchar: boolean;
  readonly alMarchar: (pase: number) => void;
  /** Lo que va antes de los pases: lo guardado sin internet. */
  readonly antes?: ReactNode;
  /**
   * **En la venta rápida** (0162, entrega 3; la maqueta): las líneas seguidas, sin pases ni «Sin
   * mandar» (ahí todo es nuevo), cada una con su precio por unidad, su − y su +.
   */
  readonly enLaRapida?: boolean;
  /** Los platos que van de camino a la cocina (0215): «Enviando», y no se tocan hasta que lleguen. */
  readonly enviandose?: ReadonlySet<string>;
  /** Los pases que se están marchando (0215): «Enviando» en vez del botón. */
  readonly marchandose?: ReadonlySet<number>;
}) {
  const [tocada, setTocada] = useState<LineaALaVista | null>(null);
  // Marchar no tiene vuelta atrás: si lo de antes aún no ha salido, se pregunta.
  const [antesDeTiempo, setAntesDeTiempo] = useState<number | null>(null);
  const enElBorrador = new Set(borrador.map((l) => l.id));

  function cambiarCuantos(l: LineaALaVista, mas: number) {
    if (l.cantidad + mas <= 0) alCambiarElBorrador(quitarLinea(borrador, l.id));
    else alCambiarElBorrador(cambiarLinea(borrador, l.id, { cantidad: l.cantidad + mas }));
  }

  return (
    <>
      {antes}
      {enLaRapida ? (
        <div>
          {grupos
            .flatMap((g) => g.lineas)
            .map((l, i) => (
              <LineaNueva
                key={l.id}
                linea={l}
                pegada={false}
                enLaRapida
                separada={i > 0}
                conPaso={enElBorrador.has(l.id) && !l.esMenu && !l.delMenu}
                conQuitar={enElBorrador.has(l.id) && l.esMenu}
                alTocar={() => {
                  setTocada(l);
                }}
                alCambiar={(mas) => {
                  cambiarCuantos(l, mas);
                }}
                alQuitar={() => {
                  alCambiarElBorrador(quitarLinea(borrador, l.id));
                }}
              />
            ))}
        </div>
      ) : grupos.length === 0 ? (
        <p className="py-e6 text-center letra-[14px] font-semibold text-texto-tenue">
          Aún no han pedido. Primero, las bebidas.
        </p>
      ) : (
        grupos.map((g) => (
          <section
            key={g.clave}
            aria-label={g.nombre}
            className={g.clave === 'al_final' ? `mb-3 mt-[6px] ${EL_FINAL}` : 'mb-3'}
          >
            <div className="flex items-center gap-2 whitespace-nowrap py-[6px] pl-2 pr-1 letra-[13px] font-extrabold lg:max-xl:gap-[6px] lg:max-xl:letra-[12.5px]">
              {g.nombre}
              {g.marchar !== null && marchandose.has(g.marchar) ? (
                <span
                  className={`inline-flex items-center rounded-[7px] px-2 py-[3px] letra-[11.5px] font-bold ${EL_CHIP.nuevo.clase}`}
                >
                  Enviando
                </span>
              ) : null}
              {g.como !== null && !(g.marchar !== null && marchandose.has(g.marchar)) && (
                <span
                  className={`inline-flex items-center gap-[5px] rounded-[7px] px-2 py-[3px] letra-[11.5px] font-bold ${EL_CHIP[g.como].clase}`}
                >
                  {g.como === 'servido' && <IconoHecho size={12} strokeWidth={2.4} />}
                  {EL_CHIP[g.como].texto}
                </span>
              )}
              {g.marchar !== null && !marchandose.has(g.marchar) && (
                <button
                  type="button"
                  aria-label={
                    g.marchar === tocaMarchar
                      ? `Marchar ${elPase(g.marchar)}`
                      : `Marchar ya ${elPase(g.marchar)}`
                  }
                  onClick={() => {
                    const pase = g.marchar;
                    if (pase === null) return;
                    if (pase === tocaMarchar || sinPreguntarAlMarchar) alMarchar(pase);
                    else setAntesDeTiempo(pase);
                  }}
                  className={[
                    'h-[30px] rounded-[9px] px-[11px] letra-[12.5px] font-extrabold',
                    g.marchar === tocaMarchar ? 'boton-naranja' : 'elegido-naranja',
                  ].join(' ')}
                >
                  Marchar
                </button>
              )}
              <span className="ml-auto font-bold text-texto-tenue">
                {eurosConSimbolo(g.sumaCentimos)}
              </span>
            </div>
            <div>
              {g.lineas.map((l, i) => {
                const anterior = g.lineas[i - 1];
                const nueva = (l.nueva || l.guardada) && l.esEnvio !== true;
                const separada = i > 0 && !nueva && !(anterior?.nueva ?? false);
                const pegada =
                  nueva && anterior !== undefined && (anterior.nueva || anterior.guardada);
                return nueva ? (
                  <LineaNueva
                    key={l.id}
                    linea={l}
                    pegada={pegada}
                    conPaso={enElBorrador.has(l.id) && !l.esMenu && !l.delMenu}
                    conQuitar={enElBorrador.has(l.id) && l.esMenu}
                    enviandose={enviandose.has(l.id)}
                    alTocar={() => {
                      if (!enviandose.has(l.id)) setTocada(l);
                    }}
                    alCambiar={(mas) => {
                      cambiarCuantos(l, mas);
                    }}
                    alQuitar={() => {
                      alCambiarElBorrador(quitarLinea(borrador, l.id));
                    }}
                  />
                ) : (
                  <LineaMandada
                    key={l.id}
                    linea={l}
                    separada={separada}
                    alTocar={() => {
                      setTocada(l);
                    }}
                  />
                );
              })}
            </div>
          </section>
        ))
      )}

      {antesDeTiempo !== null && (
        <Hoja
          abierta
          titulo={`¿Marchar ya ${elPase(antesDeTiempo)}?`}
          alCerrar={() => {
            setAntesDeTiempo(null);
          }}
        >
          <div className="flex flex-col gap-e4 pb-e4">
            <p>
              Lo de antes aún no ha salido entero de cocina. Si la mesa ya va acabando, márchalo: la
              cocina empieza con {elPase(antesDeTiempo)} ahora.
            </p>
            <div className="flex flex-wrap justify-end gap-e2">
              <Boton
                tono="texto"
                onClick={() => {
                  setAntesDeTiempo(null);
                }}
              >
                No, esperar
              </Boton>
              <Boton
                tono="principal"
                onClick={() => {
                  alMarchar(antesDeTiempo);
                  setAntesDeTiempo(null);
                }}
              >
                Marchar {elPase(antesDeTiempo)}
              </Boton>
            </div>
          </div>
        </Hoja>
      )}

      {tocada !== null && (
        <ElPlato
          linea={tocada}
          suyos={losDeDentro(grupos, tocada)}
          borrador={borrador}
          alCambiarElBorrador={alCambiarElBorrador}
          porPases={porPases}
          pases={pases}
          alCerrar={() => {
            setTocada(null);
          }}
        />
      )}
    </>
  );
}

/** Lo de debajo del nombre: lo elegido, la nota, la alergia, el cambio, lo que vuelve. */
function LoDeDebajo({ l }: { readonly l: LineaALaVista }) {
  const partes: { texto: string; clase: string }[] = [];
  if (l.delMenu) partes.push({ texto: 'del menú', clase: '' });
  if (l.detalle !== null) partes.push({ texto: l.detalle, clase: '' });
  if (l.nota !== null) partes.push({ texto: l.nota, clase: '' });
  if (l.quitada !== null) {
    partes.push({ texto: `Quitado${l.quitada === '' ? '' : `: ${l.quitada}`}`, clase: '' });
    // Lo que ya estaba hecho y se fue a merma (0199, 27).
    const hecho = loQueEstabaHecho(l);
    if (hecho !== null) partes.push({ texto: hecho, clase: 'text-[var(--hecho-letra)]' });
  } else {
    if (l.lleva.length > 0) {
      partes.push({ texto: `⚠ Lleva ${losNombres(l.lleva).toLowerCase()}`, clase: 'text-mal' });
    }
    if (l.cambioDe !== null) {
      partes.push({ texto: `En lugar de ${l.cambioDe}`, clase: 'text-[var(--naranja-letra)]' });
    }
    if (l.vuelve !== null) partes.push({ texto: `Vuelve: ${l.vuelve}`, clase: 'text-mal' });
    if (l.salio && l.salioEn !== null) {
      partes.push({ texto: `✓ ${laHora(l.salioEn)}`, clase: 'text-bien' });
    }
  }
  if (partes.length === 0) return null;
  return (
    <small className="mt-px block letra-[12.5px] font-semibold text-texto-tenue [text-decoration:none]">
      <LasPartes partes={partes} />
    </small>
  );
}

/** Cada trozo en lo suyo, con el punto aparte: así la nota o lo elegido se leen y se buscan solos. */
function LasPartes({ partes }: { readonly partes: readonly { texto: string; clase: string }[] }) {
  return partes.map((p, i) => (
    <Fragment key={`${p.texto}-${String(i)}`}>
      {i > 0 && ' · '}
      <span className={p.clase}>{p.texto}</span>
    </Fragment>
  ));
}

function LineaMandada({
  linea: l,
  separada,
  alTocar,
}: {
  readonly linea: LineaALaVista;
  readonly separada: boolean;
  readonly alTocar: () => void;
}) {
  const quitada = l.quitada !== null;
  // **Lo pagado, atenuado y en dorado** (0167): se distingue de lo que falta por servir y de lo
  // servido sin pagar.
  const pagada = !quitada && l.pagadas !== undefined && l.pagadas >= l.cantidad;
  const aMedias = !quitada && l.pagadas !== undefined && l.pagadas > 0 && !pagada;
  return (
    <button
      type="button"
      onClick={alTocar}
      className={[
        'grid w-full grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-[10px] rounded-xl px-2 py-[9px] text-left',
        separada ? 'rounded-t-none border-t border-[var(--linea-vidrio)]' : '',
        quitada ? 'text-texto-tenue' : '',
        pagada ? 'opacity-60' : '',
      ].join(' ')}
    >
      <span className="grid size-[30px] place-items-center rounded-[9px] bg-[var(--relieve-fuerte)] letra-[14px] font-extrabold">
        {l.cantidad}
      </span>
      <span className="min-w-0">
        <b
          className={[
            'block [overflow-wrap:break-word] letra-[15px] font-semibold',
            quitada ? 'line-through' : l.servida ? 'text-texto-suave' : '',
          ].join(' ')}
        >
          {l.nombre}
        </b>
        <LoDeDebajo l={l} />
        {(pagada || aMedias) && (
          <span className="mt-1 flex">
            {pagada ? <Pagado /> : <Pagado pagadas={l.pagadas} de={l.cantidad} />}
          </span>
        )}
      </span>
      <span
        className={[
          'whitespace-nowrap font-bold tabular-nums',
          quitada ? 'line-through' : l.servida ? 'text-texto-suave' : '',
        ].join(' ')}
      >
        {l.importeCentimos === null ? '' : eurosConSimbolo(l.importeCentimos)}
      </span>
    </button>
  );
}

function LineaNueva({
  linea: l,
  pegada,
  enLaRapida = false,
  separada = false,
  conPaso,
  conQuitar,
  enviandose = false,
  alTocar,
  alCambiar,
  alQuitar,
}: {
  readonly linea: LineaALaVista;
  readonly pegada: boolean;
  /** En la venta rápida: sin el tinte naranja ni «Sin mandar», con el precio por unidad. */
  readonly enLaRapida?: boolean;
  /** En la venta rápida, la raya de arriba entre una línea y la anterior. */
  readonly separada?: boolean;
  /** El − y el +: lo nuevo de este aparato, que no es un menú. */
  readonly conPaso: boolean;
  /** Un menú de este aparato: se quita entero, con sus platos. */
  readonly conQuitar: boolean;
  /** De camino a la cocina (0215). */
  readonly enviandose?: boolean;
  readonly alTocar: () => void;
  readonly alCambiar: (mas: number) => void;
  readonly alQuitar: () => void;
}) {
  return (
    <div
      className={
        enLaRapida
          ? [
              'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-1 py-[10px]',
              separada ? 'border-t border-[var(--linea-vidrio)]' : '',
            ].join(' ')
          : [
              'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[10px] gap-y-1 rounded-xl bg-[var(--naranja-tinte)] pb-2 pl-3 pr-[10px] pt-[10px]',
              pegada ? 'mt-1' : '',
            ].join(' ')
      }
    >
      <button type="button" onClick={alTocar} className="row-span-2 min-w-0 text-left">
        <b className="block letra-[15px] font-semibold [overflow-wrap:break-word]">
          {l.cantidad > 1 && !conPaso ? `${String(l.cantidad)} ` : ''}
          {l.nombre}
        </b>
        <small
          className={`mt-px block letra-[12.5px] font-semibold ${enLaRapida ? 'text-texto-tenue' : 'text-[var(--naranja-letra)]'}`}
        >
          <LasPartes
            partes={[
              enLaRapida
                ? l.importeCentimos === null || l.cantidad === 0
                  ? null
                  : `${eurosConSimbolo(entreFactor(centimos(l.importeCentimos), l.cantidad))} / ud.`
                : enviandose
                  ? 'Enviando'
                  : l.guardada
                    ? 'Sin mandar · en otro aparato'
                    : 'Sin mandar',
              l.delMenu ? 'del menú' : null,
              l.detalle,
              l.nota,
            ]
              .filter((x) => x !== null)
              .map((texto) => ({ texto, clase: '' }))}
          />
        </small>
      </button>
      <span className="whitespace-nowrap text-right font-bold tabular-nums">
        {l.importeCentimos === null ? '' : eurosConSimbolo(l.importeCentimos)}
      </span>
      {conPaso ? (
        <div className="flex items-center gap-[2px] justify-self-end rounded-[11px] bg-[var(--relieve-fuerte)] p-[2px]">
          <button
            type="button"
            aria-label={l.cantidad > 1 ? `Uno menos de ${l.nombre}` : `Quitar ${l.nombre}`}
            onClick={() => {
              alCambiar(-1);
            }}
            className="grid size-[34px] place-items-center rounded-[9px]"
          >
            {l.cantidad > 1 ? <IconoQuitar size={17} /> : <IconoBorrar size={17} />}
          </button>
          <span className="min-w-[22px] text-center font-extrabold tabular-nums" aria-live="polite">
            {l.cantidad}
          </span>
          <button
            type="button"
            aria-label={`Uno más de ${l.nombre}`}
            onClick={() => {
              alCambiar(1);
            }}
            className="grid size-[34px] place-items-center rounded-[9px]"
          >
            <IconoAnadir size={17} />
          </button>
        </div>
      ) : conQuitar ? (
        <button
          type="button"
          aria-label={`Quitar ${l.nombre}`}
          onClick={alQuitar}
          className="grid size-[38px] place-items-center justify-self-end rounded-[11px] bg-[var(--relieve-fuerte)]"
        >
          <IconoBorrar size={17} />
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}

/**
 * **El pie de la comanda**: el total con el IVA incluido, y dos botones. Con algo sin mandar,
 * «Cobrar» y **«Mandar 3»**, el naranja; sin nada, «Cuenta» (la imprime la caja o, sin impresora, se
 * enseña en la pantalla, 0169) y **«Cobrar 42,50 €»**.
 */
export function ElPieDeLaComanda({
  totalCentimos,
  porMandar,
  mandando,
  alMandar,
  alCobrar,
  alImprimir,
  sinCobrarPorque,
  sinImprimirPorque,
  avisos,
  conIva = true,
  enHoja = false,
  pagadoCentimos = 0,
  aCobrarCentimos,
  alLiberar = null,
  conImpresora = true,
  imprimeElTicket = false,
  elIva = null,
}: {
  readonly totalCentimos: number;
  /** Lo pagado ya (0167): con algo, «Consumido · Pagado · Pendiente». */
  readonly pagadoCentimos?: number;
  /** Lo que se cobra ahora: en sala, lo mandado que falta. Sin decirlo, el total. */
  readonly aCobrarCentimos?: number;
  /** Pagada del todo y sin nada por mandar (0167): «Liberar mesa» en vez de «Cobrar». */
  readonly alLiberar?: (() => void) | null;
  /** Las unidades sin mandar: «Mandar 3». */
  readonly porMandar: number;
  readonly mandando: boolean;
  readonly alMandar: () => void;
  readonly alCobrar: (() => void) | null;
  readonly alImprimir: (() => void) | null;
  readonly sinCobrarPorque: string;
  readonly sinImprimirPorque: string;
  /** Lo de encima del total: sin internet, lo hecho y lo que falló. */
  readonly avisos?: ReactNode;
  readonly conIva?: boolean;
  /** En la hoja del móvil y la tablet de pie: el marco ya lo pone la hoja. */
  readonly enHoja?: boolean;
  /** Sin impresora para la cuenta, «Cuenta» la enseña en la pantalla (0169). */
  readonly conImpresora?: boolean;
  /** Ya pagada (0214): el botón de imprimir saca su ticket otra vez, y no la cuenta. */
  readonly imprimeElTicket?: boolean;
  /** Lo de llevar (0185, 1 · 2): el IVA de cada tipo, plegado encima del total con «Ver el IVA». */
  readonly elIva?: { readonly iva: ElIvaDeLaCuenta; readonly tipos: LosTiposDelLocal } | null;
}) {
  const [verElIva, setVerElIva] = useState(false);
  return (
    <div
      className={
        enHoja
          ? 'grid gap-[10px]'
          : 'grid gap-[10px] border-t border-[var(--linea-vidrio)] bg-[linear-gradient(180deg,transparent,var(--relieve))] p-[14px]'
      }
    >
      {avisos}
      {pagadoCentimos > 0 && (
        // **Consumido, pagado y pendiente** (0167): lo pagado, en dorado.
        <div className="flex flex-col gap-1 px-1 letra-[13px] font-semibold">
          <span className="flex items-center justify-between text-texto-suave">
            <span>Consumido</span>
            <span className="tabular-nums">{eurosConSimbolo(totalCentimos)}</span>
          </span>
          <span className="flex items-center justify-between">
            <span style={DORADO} className="rounded-[7px] px-[7px] py-[1px] font-extrabold">
              Pagado
            </span>
            <span className="font-bold tabular-nums">−{eurosConSimbolo(pagadoCentimos)}</span>
          </span>
        </div>
      )}
      {elIva !== null && verElIva && <ElIvaPlegado iva={elIva.iva} tipos={elIva.tipos} />}
      <div className="flex items-end justify-between px-1">
        <div>
          <small className="block letra-[13px] font-semibold text-texto-suave">
            {pagadoCentimos > 0 ? 'Pendiente' : 'Total de la mesa'}
          </small>
          {conIva && (
            <small className="block letra-[12px] font-semibold text-texto-tenue">
              IVA incluido
            </small>
          )}
        </div>
        <div className="grid justify-items-end gap-[6px]">
          {elIva !== null && <VerElIva abierto={verElIva} alCambiar={setVerElIva} />}
          <b className="letra-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
            {eurosConSimbolo(Math.max(0, totalCentimos - pagadoCentimos))}
          </b>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {porMandar > 0 ? (
          <>
            <BotonDelPie icono={IconoCobrar} onClick={alCobrar} sinPorque={sinCobrarPorque}>
              Cobrar
            </BotonDelPie>
            <BotonDelPie
              icono={IconoEnviar}
              principal
              cargando={mandando}
              etiqueta={`Mandar ${String(porMandar)}`}
              onClick={alMandar}
              sinPorque=""
            >
              {mandando ? 'Mandando' : `Mandar ${String(porMandar)}`}
            </BotonDelPie>
          </>
        ) : (
          <>
            <BotonDelPie
              icono={conImpresora ? IconoImprimir : IconoCuenta}
              // En papel siempre (0170): sin impresora, al tocarla se dice dónde se añade.
              etiqueta={imprimeElTicket ? 'Imprimir el ticket' : 'Imprimir la cuenta'}
              onClick={alImprimir}
              sinPorque={sinImprimirPorque}
            >
              {imprimeElTicket ? 'Ticket' : 'Cuenta'}
            </BotonDelPie>
            {alLiberar !== null ? (
              <BotonDelPie icono={IconoLibre} principal onClick={alLiberar} sinPorque="">
                Liberar mesa
              </BotonDelPie>
            ) : (
              <BotonDelPie
                icono={IconoCobrar}
                principal={(aCobrarCentimos ?? totalCentimos) > 0}
                onClick={alCobrar}
                sinPorque={sinCobrarPorque}
              >
                {(aCobrarCentimos ?? totalCentimos) > 0
                  ? `Cobrar ${eurosConSimbolo(aCobrarCentimos ?? totalCentimos)}`
                  : 'Cobrar'}
              </BotonDelPie>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function BotonDelPie({
  icono: Dibujo,
  principal = false,
  cargando = false,
  etiqueta,
  onClick,
  sinPorque,
  children,
}: {
  readonly icono: Icono;
  readonly principal?: boolean;
  readonly cargando?: boolean;
  readonly etiqueta?: string;
  readonly onClick: (() => void) | null;
  /** Por qué no se puede, para quien lo toca apagado. */
  readonly sinPorque: string;
  readonly children: string;
}) {
  const apagado = onClick === null || cargando;
  return (
    <button
      type="button"
      aria-label={etiqueta}
      aria-busy={cargando}
      title={onClick === null ? sinPorque : undefined}
      disabled={apagado}
      onClick={onClick ?? undefined}
      className={[
        'flex h-12 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] px-2 letra-[14.5px] font-bold disabled:opacity-50',
        principal
          ? 'boton-naranja-grande'
          : 'border border-[var(--linea-vidrio-fuerte)] bg-[var(--relieve)]',
      ].join(' ')}
    >
      <Dibujo size={20} className="shrink-0" />
      <span className="truncate">{children}</span>
    </button>
  );
}
