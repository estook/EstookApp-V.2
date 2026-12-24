import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BotonDeLaCampana } from '../avisos/LosAvisos.tsx';
import {
  COMO_SE_VE_LOS_RECOMENDADOS,
  comoSeVeElNombre,
  elDestinoDeLaLinea,
  type ColorDeLaBotonera,
  type IconoDeLaSeccion,
} from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import {
  Boton,
  EL_ICONO,
  EstadoVacio,
  elAcentoDelColor,
  filtrarPorParecido,
  laBaldosa,
} from '@estook/ui';
import {
  IconoAtras,
  IconoBuscar,
  IconoCerrar,
  IconoMas,
  IconoTamanoGrande,
  IconoTamanoLista,
  IconoTamanoNormal,
  type Icono,
} from '@estook/iconos';
import type { LaCartaDeLaSala, LaMesa, PaginaDeLaSala, PlatoDeLaSala } from '../datos/tipos.ts';
import type { Borrador } from '../logica/comanda.ts';
import {
  LOS_TAMANOS,
  elPaseDeLaSeccion,
  elTamanoDe,
  type DeQueEsLaSeccion,
  type ElTamano,
} from '../logica/elCatalogo.ts';
import type { PestanaDelPase } from '../logica/losPases.ts';
import { eurosConSimbolo } from '../logica/texto.ts';
import { irA } from '../navegar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { ponerElTamano, usarLosTamanos } from '../ganchos/usarLosTamanos.ts';
import { ElMenuDelDia } from './ElMenuDelDia.tsx';
import { ElProducto } from './ElProducto.tsx';
import { usarLoQueSePide } from '../ganchos/usarLoQueSePide.tsx';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';

/**
 * **El catálogo de la mesa** (el rediseño de cristal, 0162, entrega 2 · 2; maqueta del 4-dic):
 *
 * - **En la caja y la tablet**: arriba «← Sala», el nombre de la sección con cuántos productos tiene,
 *   y las herramientas: buscar y **los tres tamaños** (Lista, Normal y Grande). Debajo, **el raíl de
 *   secciones** a la izquierda, cada una con su icono en su color y cuántos productos lleva, y los
 *   platos al lado.
 * - **En el móvil**: la cabecera con volver, la mesa, buscar y «···»; los pases; las secciones en
 *   una fila que se desliza; a dónde va lo que se toca con los tamaños al lado, y los platos.
 *
 * **Al tocar una sección se marca su pase** (la maqueta): lo de beber a Bebidas, los postres al
 * Postre, y la comida se queda en el pase marcado si sigue abierto. El tamaño se guarda por sección
 * en este aparato (`usarLosTamanos`). «Recomendados», la primera si la casa recomienda algo (0120);
 * el **Menú**, la última los días que hay.
 */

const MENU = 'menu';
const RECOMENDADOS = 'recomendados';

const EL_ICONO_DEL_TAMANO: Readonly<Record<ElTamano, Icono>> = {
  lista: IconoTamanoLista,
  normal: IconoTamanoNormal,
  grande: IconoTamanoGrande,
};

interface LaSeccion {
  readonly id: string;
  readonly nombre: string;
  readonly icono: IconoDeLaSeccion;
  readonly color: ColorDeLaBotonera | null;
  readonly cuantos: number;
  readonly deQue: DeQueEsLaSeccion | null;
}

export function ElCatalogo({
  carta,
  error,
  mesa,
  borrador,
  alCambiarElBorrador,
  marcada,
  alMarcar,
  enMovil,
  alVolver,
  alMas,
  encima,
  notaDelPase,
  enLaRapida,
}: {
  readonly carta: LaCartaDeLaSala | undefined;
  /** Por qué no hay carta, si no se ha podido leer: sin ella no hay nada que tocar. */
  readonly error: unknown;
  readonly mesa: LaMesa;
  readonly borrador: Borrador;
  readonly alCambiarElBorrador: (b: Borrador) => void;
  readonly marcada: PestanaDelPase;
  readonly alMarcar: (p: PestanaDelPase) => void;
  readonly enMovil: boolean;
  /** «← Sala»: en la mesa. La venta rápida es un sitio, no tiene a dónde volver. */
  readonly alVolver?: () => void;
  /**
   * El «···» de la mesa: en el móvil, en su cabecera; en la tablet de pie, al lado de las
   * herramientas (la comanda va en una hoja). Nulo hasta que llega el plano; sin él, no sale.
   */
  readonly alMas?: (() => void) | null;
  /** Lo que va entre la cabecera y las secciones: los pases (en el móvil y la tablet de pie). */
  readonly encima?: ReactNode;
  /** A dónde va lo que se toca, en el móvil al lado de los tamaños. */
  readonly notaDelPase?: string | null;
  /**
   * **En la venta rápida** (0162, entrega 3): sin «Sala» ni cabecera propia en el móvil (la pone la
   * barra de arriba), y al lado de los tamaños, «Aquí | Llevar» y la lupa (la maqueta).
   */
  readonly enLaRapida?: { readonly alLado: ReactNode };
}) {
  const { yo } = usarSesion();
  const paginas = useMemo(() => carta?.paginas ?? [], [carta]);
  const recomendados = carta?.recomendados ?? [];
  const menus = carta?.menus ?? [];
  const [pagina, setPagina] = useState<string | null>(null);
  const [buscando, setBuscando] = useState('');
  const [conBuscador, setConBuscador] = useState(false);
  const tamanos = usarLosTamanos();
  const pide = usarLoQueSePide({
    paginas,
    mesa,
    borrador,
    alCambiarElBorrador,
    marcada,
    alMarcar,
  });

  // Sin elegir todavía: con «Bebidas» marcada (la mesa recién abierta), la primera sección de lo
  // que prepara la barra; si no, «Recomendados»; si no, la primera.
  const normales = paginas.filter((g) => (g.deSiempre ?? null) === null);
  const deBeber = normales.find((g) => deQueEs(g) === 'bebida');
  const deFabrica =
    marcada === 'bebidas' && deBeber !== undefined
      ? deBeber.id
      : recomendados.length > 0
        ? RECOMENDADOS
        : (normales[0]?.id ?? paginas[0]?.id);
  const elegida = pagina ?? deFabrica;
  const laDeAhora: PaginaDeLaSala | typeof MENU | typeof RECOMENDADOS | undefined =
    elegida === MENU && menus.length > 0
      ? MENU
      : elegida === RECOMENDADOS && recomendados.length > 0
        ? RECOMENDADOS
        : (paginas.find((g) => g.id === elegida) ?? paginas[0]);
  const idDeAhora = typeof laDeAhora === 'object' ? laDeAhora.id : (laDeAhora ?? '');

  const secciones: readonly LaSeccion[] = [
    ...(recomendados.length > 0
      ? [
          {
            id: RECOMENDADOS,
            nombre: 'Recomendados',
            icono: COMO_SE_VE_LOS_RECOMENDADOS.icono,
            color: COMO_SE_VE_LOS_RECOMENDADOS.color,
            cuantos: recomendados.length,
            deQue: null,
          },
        ]
      : []),
    ...paginas.map((g) => ({
      id: g.id,
      nombre: g.nombre,
      icono: g.icono ?? comoSeVeElNombre(g.nombre).icono,
      color: g.color,
      cuantos: g.platos.length,
      deQue: deQueEs(g),
    })),
    ...(menus.length > 0
      ? [
          {
            id: MENU,
            nombre: menus.length === 1 ? 'Menú' : 'Menús',
            icono: 'chef-hat' as const,
            color: 'naranja' as const,
            cuantos: menus.length,
            deQue: null,
          },
        ]
      : []),
  ];

  function abrir(s: LaSeccion) {
    setBuscando('');
    setConBuscador(false);
    setPagina(s.id);
    if (mesa.porPases && s.deQue !== null) {
      alMarcar(elPaseDeLaSeccion(s.deQue, marcada, mesa, borrador));
    }
  }

  const texto = buscando.trim();
  const encontradas = useMemo<readonly PlatoDeLaSala[]>(() => {
    if (texto === '') return [];
    const vistos = new Set<string>();
    const todos = paginas
      .flatMap((g) => g.platos)
      .filter((p) => (vistos.has(p.id) ? false : (vistos.add(p.id), true)));
    return filtrarPorParecido(todos, texto, (p) => p.nombre);
  }, [texto, paginas]);

  // El color de la sección de cada plato, para sus iniciales: lo encontrado y «Recomendados»
  // vienen de varias.
  const colorDe = useMemo(() => {
    const mapa = new Map<string, ColorDeLaBotonera | null>();
    for (const g of paginas) for (const p of g.platos) if (!mapa.has(p.id)) mapa.set(p.id, g.color);
    return (p: PlatoDeLaSala) => mapa.get(p.id) ?? p.color;
  }, [paginas]);

  const platos: readonly PlatoDeLaSala[] =
    texto !== ''
      ? encontradas
      : laDeAhora === RECOMENDADOS
        ? recomendados
        : typeof laDeAhora === 'object'
          ? laDeAhora.platos
          : [];
  const conTamanos = texto !== '' || laDeAhora !== MENU;
  // Lo encontrado se ve en el tamaño de la sección de la que se viene.
  const tamano = elTamanoDe(tamanos, idDeAhora);
  const titulo =
    texto !== ''
      ? `Buscando «${texto}»`
      : (secciones.find((s) => s.id === idDeAhora)?.nombre ?? 'La carta');
  const cuantosSeVen = laDeAhora === MENU && texto === '' ? menus.length : platos.length;

  const lasHerramientas = (
    <div className="vidrio flex shrink-0 items-center gap-[6px] rounded-2xl p-1">
      {conBuscador ? (
        <Buscador
          valor={buscando}
          alCambiar={setBuscando}
          alCerrar={() => {
            setBuscando('');
            setConBuscador(false);
          }}
          ancho="w-[220px]"
        />
      ) : (
        <button
          type="button"
          aria-label="Buscar un producto"
          title="Buscar"
          onClick={() => {
            setConBuscador(true);
          }}
          className="grid size-11 place-items-center rounded-xl text-texto-suave"
        >
          <IconoBuscar size={20} />
        </button>
      )}
      {conTamanos && (
        <>
          <span
            aria-hidden="true"
            className="mx-0.5 h-[26px] w-px bg-[var(--linea-vidrio-fuerte)]"
          />
          <LosTamanos
            elegido={tamano}
            alElegir={(t) => {
              ponerElTamano(idDeAhora, t);
            }}
            clase="size-11"
          />
        </>
      )}
    </div>
  );

  const losPlatos =
    carta === undefined ? (
      <div className="p-e6">
        <CargandoOFallo que="los productos" error={error} />
      </div>
    ) : texto !== '' && encontradas.length === 0 ? (
      <p className="py-e5 text-center text-texto-suave">Nada se parece a «{texto}».</p>
    ) : texto === '' && laDeAhora === MENU ? (
      <ElMenuDelDia
        menus={menus}
        mesa={mesa}
        borrador={borrador}
        alCambiarElBorrador={alCambiarElBorrador}
        avisar={pide.avisar}
      />
    ) : texto === '' && (paginas.length === 0 || laDeAhora === undefined) ? (
      <SinBotones
        montada={carta.montada}
        montaLaBotonera={puedeEditar(yo.permisos, 'accion.ajustes_del_tpv')}
      />
    ) : (
      <div className={laRejilla(tamano, enMovil)}>
        {platos.map((p) => (
          <ElProducto
            key={p.id}
            plato={p}
            tamano={tamano}
            enMovil={enMovil}
            color={colorDe(p)}
            cuantos={pide.cuantos(p)}
            alergias={pide.alergias}
            alPedir={() => {
              pide.pedir(p);
            }}
            alMantener={() => {
              pide.mantener(p);
            }}
          />
        ))}
      </div>
    );

  const elPan =
    pide.panQueSeOfrece !== null && texto === '' ? (
      <div className="relieve mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[15px] py-2 pl-4 pr-2">
        <span className="letra-[13px] font-semibold text-texto-suave">¿Pan para la mesa?</span>
        <button
          type="button"
          onClick={pide.ponerElPan}
          className="relieve-fuerte ml-auto min-h-10 rounded-xl px-4 letra-[14px] font-bold"
        >
          {pide.panQueSeOfrece.nombre} para {String(pide.comensales)} ·{' '}
          {eurosConSimbolo(pide.panQueSeOfrece.precioCentimos * pide.comensales)}
        </button>
      </div>
    ) : null;

  if (enMovil) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {enLaRapida === undefined && (
          <div className="flex h-[58px] shrink-0 items-center gap-[10px] px-4">
            <BotonRedondo etiqueta="Volver al plano" onClick={alVolver ?? (() => undefined)}>
              <IconoAtras size={20} />
            </BotonRedondo>
            <h1 className="min-w-0 flex-1 [overflow-wrap:break-word] letra-[26px] font-extrabold tracking-[-0.015em]">
              {mesa.titulo}
            </h1>
            <BotonDeLaCampana />
            <BotonRedondo
              etiqueta="Más opciones de la mesa"
              {...(alMas === undefined || alMas === null ? { apagado: true } : { onClick: alMas })}
            >
              <IconoMas size={20} />
            </BotonRedondo>
          </div>
        )}
        <div
          className={[
            'min-h-0 flex-1 overflow-y-auto px-[14px] [scrollbar-width:none]',
            enLaRapida === undefined ? 'pb-[110px]' : 'pb-[100px] pt-[2px]',
          ].join(' ')}
        >
          {encima !== undefined && encima !== null && <div className="mb-[10px]">{encima}</div>}
          <FilaDeSecciones
            secciones={secciones}
            puesta={texto === '' ? idDeAhora : null}
            alAbrir={abrir}
          />
          {/* **La lupa, a la derecha y en su fila** (6-dic, Richi): el campo se abre en el hueco de
              la izquierda, en la misma fila; antes salía arriba y empujaba toda la carta hacia abajo. */}
          <div className="-mt-0.5 mb-[10px] flex min-h-[44px] items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {conBuscador ? (
                <Buscador
                  valor={buscando}
                  alCambiar={setBuscando}
                  alCerrar={() => {
                    setBuscando('');
                    setConBuscador(false);
                  }}
                  ancho="w-full"
                  sinLupa
                />
              ) : (
                <>
                  {enLaRapida?.alLado}
                  {enLaRapida === undefined && (
                    <span className="min-w-0 [overflow-wrap:break-word] letra-[12px] font-semibold text-texto-tenue">
                      {notaDelPase ?? ''}
                    </span>
                  )}
                </>
              )}
            </div>
            <BotonRedondo
              etiqueta={conBuscador ? 'Cerrar el buscador' : 'Buscar un producto'}
              puesto={conBuscador}
              onClick={() => {
                if (conBuscador) setBuscando('');
                setConBuscador(!conBuscador);
              }}
            >
              {conBuscador ? <IconoCerrar size={20} /> : <IconoBuscar size={20} />}
            </BotonRedondo>
            {conTamanos && (
              <div className="vidrio flex shrink-0 rounded-2xl p-[3px]">
                <LosTamanos
                  elegido={tamano}
                  alElegir={(t) => {
                    ponerElTamano(idDeAhora, t);
                  }}
                  clase="h-[38px] w-10"
                />
              </div>
            )}
          </div>
          {elPan}
          {losPlatos}
        </div>
        {pide.lasHojas}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[10px]">
      <div className="flex min-h-14 shrink-0 items-center gap-2">
        {alVolver !== undefined && (
          <button
            type="button"
            aria-label="Sala, volver al plano"
            onClick={alVolver}
            className="vidrio flex h-[52px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl pl-3 pr-4 letra-[14px] font-bold"
          >
            <IconoAtras size={20} />
            Sala
          </button>
        )}
        <div className="flex min-w-0 flex-1 items-baseline gap-[10px] px-[6px]">
          <h2 className="[overflow-wrap:break-word] letra-[26px] font-extrabold tracking-[-0.015em]">
            {titulo}
          </h2>
          <span className="shrink-0 whitespace-nowrap letra-[14px] font-bold text-texto-tenue">
            {cuantosSeVen} {cuantosSeVen === 1 ? 'producto' : 'productos'}
          </span>
        </div>
        {lasHerramientas}
        {/* **La campana, también dentro de la mesa** (6-dic): los avisos ya no salen encima de la
            pantalla; aquí no está la barra de arriba, y la cocina que llama tiene que verse. */}
        {alVolver !== undefined && (
          <div className="vidrio flex shrink-0 items-center rounded-2xl p-[6px]">
            <BotonDeLaCampana />
          </div>
        )}
        {alMas !== undefined && (
          <button
            type="button"
            aria-label="Más opciones de la mesa"
            title="Más opciones de la mesa"
            disabled={alMas === null}
            onClick={alMas ?? undefined}
            className="vidrio grid size-[52px] shrink-0 place-items-center rounded-2xl text-texto-suave disabled:opacity-45"
          >
            <IconoMas size={20} />
          </button>
        )}
      </div>
      {encima}
      <div className="grid min-h-0 flex-1 grid-cols-[max(168px,calc(168px*var(--escala)))_minmax(0,1fr)] gap-3 xl:grid-cols-[max(192px,calc(192px*var(--escala)))_minmax(0,1fr)]">
        <nav
          aria-label="Las secciones de la botonera"
          className="vidrio flex min-h-0 flex-col gap-1 overflow-y-auto rounded-[22px] p-2 [scrollbar-width:none]"
        >
          {secciones.map((s) => (
            <BotonDeSeccion
              key={s.id}
              seccion={s}
              puesta={texto === '' && s.id === idDeAhora}
              enRail
              alAbrir={abrir}
            />
          ))}
        </nav>
        <section
          aria-label="Lo que se pide"
          className="vidrio relative min-h-0 overflow-y-auto rounded-[22px] p-3 [scrollbar-width:thin]"
        >
          {elPan}
          {losPlatos}
        </section>
      </div>
      {pide.lasHojas}
    </div>
  );
}

/** De qué es una sección, para marcar su pase: la de la barra, de beber; la del postre, postre. */
function deQueEs(g: PaginaDeLaSala): DeQueEsLaSeccion {
  if (g.pase === 'bebidas') return 'bebida';
  if (g.pase === 'postre') return 'postre';
  const deLaBarra =
    g.platos.length > 0 && g.platos.every((p) => elDestinoDeLaLinea(p.quienLoPrepara) === 'barra');
  return deLaBarra ? 'bebida' : 'comida';
}

/** Las columnas de cada tamaño, las de la maqueta en la caja, la tablet y el móvil. */
function laRejilla(tamano: ElTamano, enMovil: boolean): string {
  if (enMovil) {
    if (tamano === 'lista') return 'grid grid-cols-1 gap-2';
    if (tamano === 'grande') return 'grid grid-cols-2 gap-[10px]';
    // Tres en pequeña y normal; con la letra grande, dos: en tres no cabía el nombre.
    return 'grid grid-cols-[repeat(auto-fill,minmax(max(104px,calc(104px*var(--escala))),1fr))] gap-2';
  }
  if (tamano === 'lista')
    return 'grid grid-cols-[repeat(auto-fill,minmax(calc(250px*var(--escala)),1fr))] gap-2';
  if (tamano === 'grande') {
    return 'grid grid-cols-[repeat(auto-fill,minmax(calc(200px*var(--escala)),1fr))] gap-3 xl:grid-cols-[repeat(auto-fill,minmax(calc(226px*var(--escala)),1fr))]';
  }
  return 'grid grid-cols-[repeat(auto-fill,minmax(calc(134px*var(--escala)),1fr))] gap-[10px] xl:grid-cols-[repeat(auto-fill,minmax(calc(152px*var(--escala)),1fr))] xl:gap-3';
}

function LosTamanos({
  elegido,
  alElegir,
  clase,
}: {
  readonly elegido: ElTamano;
  readonly alElegir: (t: ElTamano) => void;
  readonly clase: string;
}) {
  return (
    <div role="group" aria-label="El tamaño de los platos" className="flex gap-[6px]">
      {LOS_TAMANOS.map((t) => {
        const Dibujo = EL_ICONO_DEL_TAMANO[t.id];
        return (
          <button
            key={t.id}
            type="button"
            aria-label={t.nombre}
            title={t.nombre}
            aria-pressed={elegido === t.id}
            onClick={() => {
              alElegir(t.id);
            }}
            className={[
              'grid place-items-center rounded-xl',
              clase,
              elegido === t.id ? 'bg-texto text-fondo' : 'text-texto-suave',
            ].join(' ')}
          >
            <Dibujo size={20} />
          </button>
        );
      })}
    </div>
  );
}

function Buscador({
  valor,
  alCambiar,
  alCerrar,
  ancho,
  sinLupa = false,
}: {
  readonly valor: string;
  readonly alCambiar: (v: string) => void;
  readonly alCerrar: () => void;
  readonly ancho: string;
  /**
   * En el móvil la lupa está al lado, hecha «×»: el campo no repite la lupa ni se cierra al
   * salir de él (al tocar la «×» se cerraría y la «×» lo volvería a abrir).
   */
  readonly sinLupa?: boolean;
}) {
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    campo.current?.focus();
  }, []);
  return (
    <label
      className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--relieve-fuerte)] px-3 ${ancho}`}
    >
      {!sinLupa && <IconoBuscar size={20} className="shrink-0 text-texto-suave" />}
      <input
        ref={campo}
        type="search"
        aria-label="Buscar un producto"
        placeholder="Buscar producto"
        autoComplete="off"
        value={valor}
        onChange={(e) => {
          alCambiar(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') alCerrar();
        }}
        onBlur={() => {
          if (!sinLupa && valor.trim() === '') alCerrar();
        }}
        className="min-w-0 flex-1 bg-transparent letra-[15px] outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {valor !== '' && !sinLupa && (
        <button
          type="button"
          aria-label="Borrar lo buscado"
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={() => {
            alCambiar('');
          }}
          className="grid size-7 shrink-0 place-items-center rounded-lg text-texto-suave"
        >
          <IconoCerrar size={16} />
        </button>
      )}
    </label>
  );
}

function BotonDeSeccion({
  seccion: s,
  puesta,
  enRail,
  alAbrir,
}: {
  readonly seccion: LaSeccion;
  readonly puesta: boolean;
  readonly enRail: boolean;
  readonly alAbrir: (s: LaSeccion) => void;
}) {
  const ElIcono = EL_ICONO[s.icono];
  const estilo = { '--sc': elAcentoDelColor(s.color) } as CSSProperties;
  if (enRail) {
    return (
      <button
        type="button"
        aria-pressed={puesta}
        aria-label={s.nombre}
        onClick={() => {
          alAbrir(s);
        }}
        style={estilo}
        className={[
          'flex min-h-[58px] shrink-0 items-center gap-2 rounded-[15px] p-[6px] text-left letra-[13px] font-bold leading-[1.15] xl:gap-[10px] xl:px-2 xl:py-[7px] xl:letra-[14px]',
          puesta ? 'seccion-puesta' : 'text-texto-suave',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={`grid size-[34px] shrink-0 place-items-center rounded-xl xl:size-[38px] ${laBaldosa(s.color)}`}
        >
          <ElIcono size={19} strokeWidth={2.2} />
        </span>
        {/* Las palabras enteras (Richi, 6-dic: «Recomendados» se partía en «Recomendado-s»): solo
            una que no quepa sola se corta, por sus sílabas. */}
        <span className="flex min-w-0 flex-col items-start hyphens-auto [overflow-wrap:break-word]">
          {s.nombre}
          <i
            aria-hidden="true"
            className="mt-[2px] letra-[12px] font-bold not-italic text-texto-tenue"
          >
            {s.cuantos}
          </i>
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={puesta}
      aria-label={s.nombre}
      data-puesta={puesta ? 'si' : undefined}
      onClick={() => {
        alAbrir(s);
      }}
      style={estilo}
      className={[
        'flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[13px] pl-[6px] pr-[13px] letra-[14px] font-bold',
        puesta ? 'seccion-puesta' : 'text-texto-suave',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={`grid size-8 shrink-0 place-items-center rounded-[10px] ${laBaldosa(s.color)}`}
      >
        <ElIcono size={17} strokeWidth={2.2} />
      </span>
      {s.nombre}
      <i aria-hidden="true" className="letra-[12px] font-bold not-italic text-texto-tenue">
        {s.cuantos}
      </i>
    </button>
  );
}

/** Las secciones del móvil, en una fila que se desliza; la puesta, siempre a la vista. */
function FilaDeSecciones({
  secciones,
  puesta,
  alAbrir,
}: {
  readonly secciones: readonly LaSeccion[];
  readonly puesta: string | null;
  readonly alAbrir: (s: LaSeccion) => void;
}) {
  const fila = useRef<HTMLElement>(null);
  // Como en la maqueta: la puesta, la primera a la vista, con su margen de 14 px.
  useEffect(() => {
    const laFila = fila.current;
    const boton = laFila?.querySelector<HTMLElement>('[data-puesta="si"]');
    if (laFila === null || boton === null || boton === undefined) return;
    laFila.scrollLeft +=
      boton.getBoundingClientRect().left - laFila.getBoundingClientRect().left - 14;
  }, [puesta]);
  return (
    <nav
      ref={fila}
      aria-label="Las secciones de la botonera"
      className="-mx-[14px] flex gap-[6px] overflow-x-auto px-[14px] pb-[10px] pt-0.5 [scrollbar-width:none]"
    >
      {secciones.map((s) => (
        <BotonDeSeccion
          key={s.id}
          seccion={s}
          puesta={s.id === puesta}
          enRail={false}
          alAbrir={alAbrir}
        />
      ))}
    </nav>
  );
}

function BotonRedondo({
  etiqueta,
  onClick,
  apagado = false,
  puesto = false,
  children,
}: {
  readonly etiqueta: string;
  readonly onClick?: () => void;
  readonly apagado?: boolean;
  readonly puesto?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={apagado}
      onClick={onClick}
      className={[
        'grid size-[42px] shrink-0 place-items-center rounded-[13px] disabled:opacity-45',
        puesto ? 'bg-texto text-fondo' : 'relieve',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

function SinBotones({
  montada,
  montaLaBotonera,
}: {
  readonly montada: boolean;
  readonly montaLaBotonera: boolean;
}) {
  return montada ? (
    <EstadoVacio
      compacto
      titulo="Aún no hay botones"
      frase="Pon lo que se vende aquí en Ajustes del TPV › Productos y precios: toda la carta, lo que elijas o productos nuevos."
      dibujo="platos"
      {...(montaLaBotonera
        ? {
            accion: (
              <Boton
                tono="principal"
                onClick={() => {
                  irA('ajustes/productos');
                }}
              >
                Montar los botones
              </Boton>
            ),
          }
        : { sinAccionPorque: 'Los botones los monta quien lleva el local.' })}
    />
  ) : (
    <EstadoVacio
      compacto
      titulo="La carta está vacía"
      frase="Pon tus platos con su precio en Estook › Carta y saldrán aquí, sección a sección."
      dibujo="platos"
      sinAccionPorque="La carta se cambia en Estook, no en la sala."
    />
  );
}
