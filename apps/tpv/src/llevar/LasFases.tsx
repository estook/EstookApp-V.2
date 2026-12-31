import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  IconoAtencion,
  IconoBien,
  IconoEntrar,
  IconoFlechaDerecha,
  IconoFogon,
  IconoIr,
  IconoMoto,
  IconoParaLlevar,
  IconoReloj,
  IconoSinEmpezar as IconoEntregado,
  type Icono,
} from '@estook/iconos';
import { LogoDePlataforma, usarMedia } from '@estook/ui';
import type {
  LoDeLlevar,
  PedidoDeGlovoEnNuevos,
  PedidoDeUberEnNuevos,
  PedidoOnlineEnNuevos,
  PedidoParaLlevar,
} from '../datos/tipos.ts';
import type { LasFasesDeAhora, Pestana } from '../ganchos/usarLasFases.ts';
import { usarLoNuevo } from '../ganchos/usarLoNuevo.ts';
import { laHora } from '../logica/texto.ts';
import { irA } from '../navegar.ts';
import { LaGente } from '../reparto/LaGente.tsx';
import type { LoQueSeHaceConLaGente } from '../reparto/LaGente.tsx';
import { ElNumero, Resguardo, type LoQueSeHaceConEl } from './ElResguardo.tsx';
import {
  CABEN_EN_GRANDE,
  elTipo,
  NOMBRE_DEL_TIPO,
  seHanMovido,
  vaTarde,
  type Fase,
  type Mitad,
} from './lasFases.ts';
import { laHoraDeListo } from './logica.ts';
import { yaSeMira, type DondeSinVer } from './loNuevo.ts';
import { TarjetaCanceladaDeGlovo, TarjetaNuevaDeGlovo } from './LoDeGlovo.tsx';
import { TarjetaCanceladaDeUber, TarjetaNuevaDeUber } from './LoDeUber.tsx';
import {
  cuandoEstaListo,
  TarjetaAnuladaOnline,
  TarjetaNuevaOnline,
  TuTiendaEstaCerrada,
} from './LoOnline.tsx';

/**
 * **Las tres fases de Para llevar** (0253; maqueta aprobada el 30-dic): Nuevos, En curso y Acabados, siempre
 * las mismas y en su sitio. Desde 1024 px, las tres a la vez; por debajo (la tablet de pie y el móvil), en
 * pestañas.
 *
 *   Nuevos     lo que hay que aceptar de la tienda online, Uber Eats y Glovo y, abajo, lo programado
 *   En curso   por hora de salida; con más de cinco, los primeros en grande y el resto en una línea
 *   Acabados   «Por recoger» y «Para repartir», cada uno su pestaña si hay de los dos; y lo entregado hoy
 *
 * **Con el reparto apuntado** (0255), «Para repartir» tiene tres montones: los no entregados, que esperan
 * una decisión; los listos; y lo que va por la calle, en una línea. En la cabecera, quien lleva algo.
 *
 * **Un número dice tres cosas**: gris, cuántos hay; naranja, ha entrado algo que no se ha visto aquí; rojo,
 * hay algo que hacer ya (aceptar, o uno que va tarde).
 */

/** Lo que se hace con lo que hay que aceptar. */
export interface LoDeAceptar {
  readonly alVerElNuevo: (p: PedidoDeUberEnNuevos) => void;
  readonly alAceptar: (p: PedidoDeUberEnNuevos) => void;
  readonly alRechazar: (p: PedidoDeUberEnNuevos) => void;
  readonly alVerElDeGlovo: (p: PedidoDeGlovoEnNuevos) => void;
  readonly alAceptarElDeGlovo: (p: PedidoDeGlovoEnNuevos) => void;
  readonly alCancelarElDeGlovo: (p: PedidoDeGlovoEnNuevos) => void;
  readonly alVerElOnline: (p: PedidoOnlineEnNuevos) => void;
  readonly alAceptarElOnline: (p: PedidoOnlineEnNuevos) => void;
  readonly alRechazarElOnline: (p: PedidoOnlineEnNuevos) => void;
  /** «Abrir caja», con la tienda online cerrada por eso. Nulo: este aparato no la abre. */
  readonly alAbrirLaCaja: (() => void) | null;
}

const LA_MITAD: Readonly<Record<Mitad, { largo: string; corto: string; dibujo: Icono }>> = {
  recoger: { largo: 'Por recoger', corto: 'Recoger', dibujo: IconoParaLlevar },
  repartir: { largo: 'Para repartir', corto: 'Repartir', dibujo: IconoMoto },
};

/** Lo que tarda en volver a contar un toque después de moverse la lista. */
const QUIETO = 400;

/** «tu tienda, Uber Eats y Glovo». */
function enUnaLista(nombres: readonly string[]): string {
  if (nombres.length < 2) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1) ?? ''}`;
}

type ComoVa = '' | 'entra' | 'mal' | 'urge';

function Cuenta({ n, como = '' }: { readonly n: number; readonly como?: ComoVa }) {
  if (n === 0) return null;
  const clase =
    como === 'urge'
      ? 'cuenta-que-late'
      : como === 'entra'
        ? 'cuenta-que-entra'
        : como === 'mal'
          ? 'mal'
          : '';
  return <span className={`cuenta ${clase}`}>{n}</span>;
}

/** Cómo va el número de una lista: tarde, en rojo; con algo sin ver, en naranja. */
function comoVa(
  pedidos: readonly PedidoParaLlevar[],
  fase: Fase,
  ahora: number,
  sinVer: ReadonlySet<DondeSinVer> | undefined,
): ComoVa {
  if (pedidos.some((p) => vaTarde(p, fase, ahora))) return 'mal';
  return sinVer?.has(fase) === true ? 'entra' : '';
}

/** En el móvil y la tablet de pie, las fases en pestañas: las dos de «Acabados», si hay de las dos. */
export function LasPestanas({
  fases,
  ahora,
  pestana,
  alCambiar,
}: {
  readonly fases: LasFasesDeAhora;
  readonly ahora: number;
  readonly pestana: Pestana;
  readonly alCambiar: (nueva: Pestana) => void;
}) {
  const sinVer = usarLoNuevo()?.sinVer;
  const { listas, mitades, fin } = fases;
  const porAceptar = listas?.porAceptar ?? 0;
  const programados = listas?.programados ?? [];
  const boton = (
    id: string,
    puesta: boolean,
    largo: string,
    corto: string,
    n: number,
    como: ComoVa,
    alTocar: () => void,
  ) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={puesta}
      aria-label={`${largo}${n > 0 ? `, ${String(n)}` : ''}${como === 'mal' ? '. Alguno va tarde' : ''}`}
      onClick={alTocar}
      className={id}
    >
      <span className="max-md:hidden">{largo}</span>
      <span className="md:hidden">{corto}</span>
      <Cuenta n={n} como={como} />
    </button>
  );
  return (
    <div role="tablist" aria-label="Para llevar" className="pestanas-de-llevar">
      {boton(
        'nuevos',
        pestana === 'nuevos',
        'Nuevos',
        'Nuevos',
        porAceptar > 0 ? porAceptar : programados.length,
        porAceptar > 0 ? 'urge' : sinVer?.has('programado') === true ? 'entra' : '',
        () => {
          alCambiar('nuevos');
        },
      )}
      {boton(
        'curso',
        pestana === 'curso',
        'En curso',
        'En curso',
        listas?.enCurso.length ?? 0,
        comoVa(listas?.enCurso ?? [], 'curso', ahora, sinVer),
        () => {
          alCambiar('curso');
        },
      )}
      {mitades.length === 0
        ? boton('acabados', pestana === 'acabados', 'Acabados', 'Acabados', 0, '', () => {
            alCambiar('acabados');
          })
        : mitades.map((m) =>
            boton(
              m,
              pestana === 'acabados' && fin === m,
              LA_MITAD[m].largo,
              LA_MITAD[m].corto,
              listas?.[m].length ?? 0,
              comoVa(listas?.[m] ?? [], m, ahora, sinVer),
              () => {
                fases.ponerLaMitad(m);
                alCambiar('acabados');
              },
            ),
          )}
    </div>
  );
}

export function LasFases({
  lo,
  fases,
  ahora,
  diferencia,
  tresColumnas,
  pestana,
  haciendo,
  conTickets,
  hacer,
  aceptar,
  conLaGente,
  banda,
}: {
  readonly lo: LoDeLlevar;
  readonly fases: LasFasesDeAhora;
  readonly ahora: number;
  /** Lo que se adelanta el servidor, para la cuenta atrás de Uber, que cuenta segundos. */
  readonly diferencia: number;
  readonly tresColumnas: boolean;
  readonly pestana: Pestana;
  readonly haciendo: string | null;
  readonly conTickets: boolean;
  readonly hacer: LoQueSeHaceConEl;
  readonly aceptar: LoDeAceptar;
  /** Lo que se hace con quien reparte. Nulo: no se apunta, o esto es un comandero. */
  readonly conLaGente: LoQueSeHaceConLaGente | null;
  /** En el comandero, lo que lleva quien está dentro: «Seguir con el reparto». */
  readonly banda: ReactNode;
}) {
  const nuevo = usarLoNuevo();
  const sinVer = nuevo?.sinVer;
  const muyAncha = usarMedia('(min-width: 2090px)');
  const [verHechos, setVerHechos] = useState(false);
  const { listas, fin, mitades } = fases;
  if (listas === null) return null;
  const { programados, enCurso, porAceptar } = listas;
  const uber = lo.uber;
  const glovo = lo.glovo;
  const conUber = uber?.tienda != null;
  const conGlovo = glovo?.tienda != null;
  const listoALas = laHoraDeListo(ahora, lo.minutosDePreparacion, uber?.tienda ?? null);
  const online = lo.online;
  const conOnline = online?.tienda != null;
  const sinCaja = online?.tienda?.porque === 'sin_caja' && online.tienda.pausa === null;
  const conectadas = [
    conOnline ? 'tu tienda' : null,
    conUber ? 'Uber Eats' : null,
    conGlovo ? 'Glovo' : null,
  ].filter((x) => x !== null);

  const elDe = (p: PedidoParaLlevar, fase: Fase, fino = false) => (
    <Resguardo
      key={p.cuentaId}
      p={p}
      fase={fase}
      ahora={ahora}
      ambar={lo.minutosDelAmbar}
      preparacion={lo.minutosDePreparacion}
      haciendo={haciendo === p.cuentaId}
      apunte={nuevo?.apuntes.get(p.cuentaId)}
      fino={fino}
      hacer={hacer}
    />
  );

  const cancelados =
    (uber?.cancelados.length ?? 0) +
    (glovo?.cancelados.length ?? 0) +
    (online?.anulados.length ?? 0);
  const laDeNuevos = (
    <Lista
      ids={programados.map((p) => p.cuentaId)}
      mira="programado"
      // Lo de aceptar va a todo lo ancho: es lo que hay que hacer ya.
    >
      {sinCaja && <TuTiendaEstaCerrada alAbrirLaCaja={aceptar.alAbrirLaCaja} />}
      {porAceptar + cancelados > 0 && (
        <div className="a-lo-ancho flex flex-col gap-[14px] p-[6px]">
          {online?.nuevos.map((pedido) => (
            <TarjetaNuevaOnline
              key={pedido.id}
              p={pedido}
              diferencia={diferencia}
              listoALas={cuandoEstaListo(pedido, lo, ahora)}
              haciendo={haciendo === pedido.id}
              alAbrir={() => {
                aceptar.alVerElOnline(pedido);
              }}
              alRechazar={() => {
                aceptar.alRechazarElOnline(pedido);
              }}
              alAceptar={() => {
                aceptar.alAceptarElOnline(pedido);
              }}
            />
          ))}
          {online?.anulados.map((pedido) => (
            <TarjetaAnuladaOnline key={pedido.id} p={pedido} />
          ))}
          {conGlovo &&
            glovo.nuevos.map((pedido) => (
              <TarjetaNuevaDeGlovo
                key={pedido.id}
                p={pedido}
                haciendo={haciendo === pedido.id}
                alAbrir={() => {
                  aceptar.alVerElDeGlovo(pedido);
                }}
                alCancelar={() => {
                  aceptar.alCancelarElDeGlovo(pedido);
                }}
                alAceptar={() => {
                  aceptar.alAceptarElDeGlovo(pedido);
                }}
              />
            ))}
          {conGlovo &&
            glovo.cancelados.map((pedido) => (
              <TarjetaCanceladaDeGlovo key={pedido.id} p={pedido} />
            ))}
          {conUber &&
            uber.nuevos.map((pedido) => (
              <TarjetaNuevaDeUber
                key={pedido.id}
                p={pedido}
                diferencia={diferencia}
                listoALas={listoALas}
                haciendo={haciendo === pedido.id}
                alAbrir={() => {
                  aceptar.alVerElNuevo(pedido);
                }}
                alRechazar={() => {
                  aceptar.alRechazar(pedido);
                }}
                alAceptar={() => {
                  aceptar.alAceptar(pedido);
                }}
              />
            ))}
          {conUber &&
            uber.cancelados.map((pedido) => <TarjetaCanceladaDeUber key={pedido.id} p={pedido} />)}
        </div>
      )}
      {/* **Nuevos, para los pedidos** (Richi, 13-dic, 0186): sin la tarjeta de «Conectar». */}
      {porAceptar + cancelados === 0 && !sinCaja && (
        <p className="fase-nada a-lo-ancho">
          {conectadas.length > 0
            ? `Nada por aceptar. Los pedidos de ${enUnaLista(conectadas)} suenan aquí al entrar.`
            : tresColumnas
              ? 'Nada por aceptar.'
              : 'Nada por aceptar. Uber Eats y Glovo se conectan en Ajustes › Integraciones.'}
        </p>
      )}
      {programados.length > 0 && (
        <h3 className="fase-sub a-lo-ancho">
          <IconoReloj size={16} aria-hidden />
          Programados
        </h3>
      )}
      {programados.map((p) => elDe(p, 'programado'))}
    </Lista>
  );

  // En una pantalla muy ancha van de dos en dos: cuatro, para que no quede un hueco.
  const enGrande = enCurso.length > CABEN_EN_GRANDE ? (muyAncha ? 4 : 3) : enCurso.length;
  const luego = enCurso.slice(enGrande);
  const laDeEnCurso = (
    <Lista ids={enCurso.map((p) => p.cuentaId)} mira="curso">
      {enCurso.length === 0 && (
        <p className="fase-nada a-lo-ancho">
          Nada en marcha. Lo que mandes a cocina sale aquí, por su hora.
        </p>
      )}
      {luego.length > 0 && <h3 className="fase-sub a-lo-ancho">Ahora</h3>}
      {enCurso.slice(0, enGrande).map((p) => elDe(p, 'curso'))}
      {luego.length > 0 && (
        <h3 className="fase-sub a-lo-ancho">
          Después <b>{luego.length}</b>
        </h3>
      )}
      {luego.map((p) => elDe(p, 'curso', true))}
    </Lista>
  );

  const suyos = listas[fin];
  const vueltos = fin === 'repartir' ? listas.noEntregados : [];
  const enLaCalle = fin === 'repartir' ? listas.enLaCalle : [];
  const enSuSitio = suyos.filter((p) => !vueltos.includes(p));
  const gente = conLaGente === null ? [] : (lo.gente ?? []);
  const laDeAcabados = (
    <Lista key={fin} ids={suyos.map((p) => p.cuentaId)} mira={fin}>
      {vueltos.length > 0 && (
        <h3 className="fase-sub a-lo-ancho">
          <IconoAtencion size={16} aria-hidden className="text-mal" />
          No entregados <b>{vueltos.length}</b>
        </h3>
      )}
      {vueltos.map((p) => elDe(p, fin))}
      {vueltos.length > 0 && enSuSitio.length > 0 && (
        <h3 className="fase-sub a-lo-ancho">
          <IconoMoto size={16} aria-hidden />
          Para repartir <b>{enSuSitio.length}</b>
        </h3>
      )}
      {suyos.length === 0 && enLaCalle.length === 0 && (
        <p className="fase-nada a-lo-ancho">
          {mitades.length === 0
            ? 'Nada esperando.'
            : fin === 'recoger'
              ? 'Nadie esperando en el mostrador.'
              : 'Nada para sacar.'}
        </p>
      )}
      {enSuSitio.map((p) => elDe(p, fin))}
      {enLaCalle.length > 0 && (
        <h3 className="fase-sub a-lo-ancho">
          <IconoIr size={16} aria-hidden />
          En reparto <b>{enLaCalle.length}</b>
        </h3>
      )}
      {enLaCalle.map((p) => (
        <ElQueVaPorLaCalle key={p.cuentaId} p={p} ahora={ahora} alAbrir={hacer.alAbrir} />
      ))}
      {lo.salieron.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={verHechos}
            onClick={() => {
              setVerHechos(!verHechos);
            }}
            className="fase-sub a-lo-ancho min-h-11 text-left"
          >
            <IconoEntregado size={16} aria-hidden />
            Entregados <b>{lo.salieronHoy}</b>
            <IconoFlechaDerecha
              size={18}
              aria-hidden
              className={`ml-auto transition-transform ${verHechos ? 'rotate-90' : ''}`}
            />
          </button>
          {verHechos && (
            <ul aria-label="Entregados" className="a-lo-ancho flex flex-col gap-[6px]">
              {lo.salieron.map((s) => (
                <LaEntregada
                  key={s.cuentaId}
                  s={s}
                  // Lo que aún hay que traer a la caja se puede abrir, por si no está entregado (0255).
                  suPedido={lo.porTraer?.find((p) => p.cuentaId === s.cuentaId)}
                  alAbrir={hacer.alAbrir}
                />
              ))}
            </ul>
          )}
          {verHechos && lo.salieronHoy > lo.salieron.length && conTickets && (
            <button
              type="button"
              onClick={() => {
                irA('facturas');
              }}
              className="a-lo-ancho min-h-11 justify-self-center px-e3 letra-[14px] font-bold text-[var(--naranja-letra)]"
            >
              Ver los {lo.salieronHoy} de hoy
            </button>
          )}
        </>
      )}
    </Lista>
  );

  if (!tresColumnas) {
    return (
      <div className="fase flex min-h-0 flex-1 flex-col">
        {banda}
        {pestana === 'acabados' && conLaGente !== null && gente.length > 0 && (
          <div className="mb-2 flex shrink-0">
            <LaGente gente={gente} hacer={conLaGente} />
          </div>
        )}
        {pestana === 'nuevos' ? laDeNuevos : pestana === 'curso' ? laDeEnCurso : laDeAcabados}
      </div>
    );
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-3 gap-e3">
      <Columna
        titulo="Nuevos"
        icono={IconoEntrar}
        color="text-[#d93a2b]"
        numero={<Cuenta n={porAceptar} como="urge" />}
        debajo={
          conGlovo && !conUber && !conOnline
            ? 'Aceptar o cancelar'
            : conUber || conOnline
              ? 'Aceptar o rechazar'
              : 'De las plataformas'
        }
      >
        {laDeNuevos}
      </Columna>
      <Columna
        titulo="En curso"
        icono={IconoFogon}
        color="text-[var(--naranja-letra)]"
        numero={<Cuenta n={enCurso.length} como={sinVer?.has('curso') === true ? 'entra' : ''} />}
        debajo="Por hora de salida"
      >
        {laDeEnCurso}
      </Columna>
      <Columna
        titulo="Acabados"
        icono={IconoBien}
        color="text-bien"
        numero={<Cuenta n={listas.recoger.length + listas.repartir.length} />}
        debajo={`Hoy, ${String(lo.salieronHoy)}`}
        gente={
          conLaGente !== null && gente.length > 0 ? (
            <LaGente gente={gente} hacer={conLaGente} />
          ) : null
        }
      >
        {banda}
        {mitades.length > 1 ? (
          <div role="tablist" aria-label="Acabados" className="mitades">
            {mitades.map((m) => {
              const { largo, corto, dibujo: Dibujo } = LA_MITAD[m];
              const n = listas[m].length;
              const como = comoVa(listas[m], m, ahora, sinVer);
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={m === fin}
                  aria-label={`${largo}${n > 0 ? `, ${String(n)}` : ''}${como === 'mal' ? '. Alguno va tarde' : ''}`}
                  onClick={() => {
                    fases.ponerLaMitad(m);
                  }}
                  className={m}
                >
                  <Dibujo size={18} aria-hidden />
                  <span className="largo">{largo}</span>
                  <span className="corto">{corto}</span>
                  <Cuenta n={n} como={como} />
                </button>
              );
            })}
          </div>
        ) : mitades[0] !== undefined ? (
          <LaUnica m={mitades[0]} n={suyos.length} como={comoVa(suyos, fin, ahora, undefined)} />
        ) : null}
        {laDeAcabados}
      </Columna>
    </div>
  );
}

/** Con una sola mitad, su nombre en el mismo sitio: al llegar la otra, los pedidos no se mueven. */
function LaUnica({ m, n, como }: { readonly m: Mitad; readonly n: number; readonly como: ComoVa }) {
  const Dibujo = LA_MITAD[m].dibujo;
  return (
    <h3 className={`mitades de-una ${m}`}>
      <Dibujo size={18} aria-hidden />
      <b className="font-extrabold">{LA_MITAD[m].largo}</b>
      <Cuenta n={n} como={como} />
    </h3>
  );
}

function Columna({
  titulo,
  icono: Dibujo,
  color,
  numero,
  debajo,
  gente = null,
  children,
}: {
  readonly titulo: string;
  readonly icono: Icono;
  readonly color: string;
  readonly numero: ReactNode;
  readonly debajo: string;
  readonly gente?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="fase vidrio flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[22px]"
    >
      <h2 className="fase-cabeza">
        <Dibujo size={20} aria-hidden className={color} />
        <b className="font-extrabold">{titulo}</b>
        {numero}
        {gente ?? <small className="pie">{debajo}</small>}
      </h2>
      {children}
    </section>
  );
}

/**
 * Una lista a la vista: lo suyo deja de avisar. **Justo después de moverse, los toques no cuentan** (0,4 s):
 * al dar por listo el primero sube el segundo, y un toque de más caería en él.
 */
function Lista({
  ids,
  mira,
  children,
}: {
  readonly ids: readonly string[];
  readonly mira: Fase;
  readonly children: ReactNode;
}) {
  const sinVer = usarLoNuevo()?.sinVer.has(mira) === true;
  const antes = useRef(ids);
  const seMovio = useRef(0);
  useLayoutEffect(() => {
    if (seHanMovido(antes.current, ids)) seMovio.current = performance.now();
    antes.current = ids;
  });
  useEffect(() => {
    if (sinVer) yaSeMira(mira);
  }, [sinVer, mira]);
  return (
    <div
      className="fase-lista"
      onClickCapture={(evento) => {
        if (performance.now() - seMovio.current >= QUIETO || seMovio.current === 0) return;
        evento.stopPropagation();
        evento.preventDefault();
      }}
    >
      {children}
    </div>
  );
}

/** Ya va por la calle: no hay nada que hacer con él, así que ocupa una línea. Tocarlo abre su ventana. */
function ElQueVaPorLaCalle({
  p,
  ahora,
  alAbrir,
}: {
  readonly p: PedidoParaLlevar;
  readonly ahora: number;
  readonly alAbrir: (p: PedidoParaLlevar) => void;
}) {
  const llega = p.llegaALas ?? p.saleALas;
  const tarde = Date.parse(llega) < ahora;
  return (
    <button
      type="button"
      onClick={() => {
        alAbrir(p);
      }}
      className="fila-entregada"
    >
      <ElNumero tipo="domicilio" numero={p.numero} />
      <span className="de-quien">
        <b>{p.direccion ?? p.nombre}</b>
        {p.reparto?.nombre} · salió a las {laHora(p.reparto?.salioEn ?? p.saleALas)}
      </span>
      <span className={`tabular-nums ${tarde ? 'tarde' : ''}`}>
        <span className="sr-only">{tarde ? 'Tenía que llegar a las ' : 'Llega a las '}</span>
        {laHora(llega)}
      </span>
    </button>
  );
}

const COMO_PAGO = { efectivo: 'efectivo', tarjeta: 'tarjeta', bizum: 'Bizum' } as const;

function LaEntregada({
  s,
  suPedido,
  alAbrir,
}: {
  readonly s: LoDeLlevar['salieron'][number];
  /** Si aún se puede abrir: entregado en efectivo, y el dinero por traer. */
  readonly suPedido: PedidoParaLlevar | undefined;
  readonly alAbrir: (p: PedidoParaLlevar) => void;
}) {
  const r = s.reparto ?? null;
  const debajo =
    r === null
      ? null
      : [
          r.nombre,
          r.forma === null ? 'ya pagado' : COMO_PAGO[r.forma] + (r.porTraer ? ', por traer' : ''),
        ].join(' · ');
  const tipo = elTipo({
    plataforma: s.plataforma ?? null,
    como: s.como,
    deLaRapida: s.deLaRapida ?? false,
  });
  const dentro = (
    <>
      {tipo === 'uber_eats' || tipo === 'glovo' ? (
        <span className="logo-en-la-fila">
          <LogoDePlataforma id={tipo} tam={30} />
        </span>
      ) : (
        <ElNumero tipo={tipo} numero={s.numero} />
      )}
      <span className="de-quien">
        <b>{s.nombre ?? NOMBRE_DEL_TIPO[tipo]}</b>
        {debajo ?? NOMBRE_DEL_TIPO[tipo]}
      </span>
      <span className="tabular-nums">{laHora(s.salioEn)}</span>
    </>
  );
  if (suPedido === undefined) return <li className="fila-entregada">{dentro}</li>;
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          alAbrir(suPedido);
        }}
        className="fila-entregada"
      >
        {dentro}
      </button>
    </li>
  );
}
