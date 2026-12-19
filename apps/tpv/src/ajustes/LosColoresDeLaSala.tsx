import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MINUTOS_DE_ESPERA,
  MINUTOS_PARA_REVISAR,
  lasHorasParaRevisar,
  MINUTOS_DE_LA_BEBIDA,
  MINUTOS_DE_LA_CAMPANA,
  MINUTOS_PARA_LA_CUENTA,
  MINUTOS_PARA_MARCHAR,
  TOPES_DE_LOS_MINUTOS_DE_ESPERA,
  TOPES_DE_LOS_MINUTOS_PARA_REVISAR,
  TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA,
  TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA,
  TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA,
  TOPES_DE_LOS_MINUTOS_PARA_MARCHAR,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  IconoAnadir,
  IconoAvisos,
  IconoBien,
  IconoCobrar,
  IconoComanda,
  IconoFlechaAbajo,
  IconoFogon,
  IconoModoCocina,
  IconoQuitar,
  IconoReloj,
  IconoSilla,
  IconoVino,
  type Icono,
} from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { DORADO } from '../mesa/Pagado.tsx';

/**
 * **Los colores de la sala** (el rediseño, 0148; Richi, 17-nov: «una guía de colores explicándolos
 * en ajustes»), con **los siete estados de Richi** (4-dic, 0163), cada uno con su color y su icono,
 * y **los minutos de lo que avisa**: **Marchar**, a los minutos de salir el pase anterior (10 de
 * fábrica, y se puede apagar); **Cobro**, al pedir la cuenta o a los minutos de acabar (15); y **la
 * campana**, cuánto dura (3). Van plegadas con sus minutos: se abren y se suben o bajan.
 *
 * **El rojo, con todos sus porqués** (0169; Richi, 7-dic: «unos salen listo en verde, otros en rojo…
 * no entiendo»): la cocina a lo de «tarde» de Cocina y barra, la bebida sin servir a sus minutos, y
 * lo que la sala tiene que hacer y no hace (sin pedir, sin mandar, marchar, la cuenta pedida) a los
 * minutos de espera. Y lo que la mesa lleva encima de su color: la campana, «Pagada», el borde de
 * abierta demasiado (2 h 30 de fábrica, que se cambia aquí, 0170) y quién la lleva.
 *
 * Los minutos solo los cambia quien ajusta el TPV, en la caja; los demás ven los colores.
 */

interface LosMinutos {
  readonly avisoMin: number;
  readonly tardeMin: number;
  readonly suena: boolean;
  readonly minutosParaLaCuenta?: number;
  /** Nulo, apagado (0163). Una API de antes no los dice: no se enseñan para cambiarlos. */
  readonly minutosParaMarchar?: number | null;
  readonly minutosDeLaCampana?: number;
  /** Una bebida sin servir, en rojo a los minutos (0167). Una API de antes no lo dice. */
  readonly minutosDeLaBebida?: number;
  /** Lo que la sala tiene que hacer, en rojo a los minutos (0169). Una API de antes no lo dice. */
  readonly minutosDeEspera?: number;
  /** A los cuántos minutos abierta va la mesa a «A revisar» (0170). Una API de antes no lo dice. */
  readonly minutosParaRevisar?: number;
}

const LOS_FIJOS: readonly {
  nombre: string;
  color: string | null;
  icono: Icono;
  explica: string;
}[] = [
  { nombre: 'Libre', color: null, icono: IconoSilla, explica: 'Mesa disponible' },
  {
    nombre: 'Sin pedir',
    color: 'var(--color-mesa-sin-pedir)',
    icono: IconoComanda,
    explica: 'Sentados sin pedir, o algo sin mandar',
  },
  {
    nombre: 'Bebidas',
    color: 'var(--color-mesa-bebidas)',
    icono: IconoVino,
    explica: 'Solo han pedido de beber',
  },
  {
    nombre: 'Cocina',
    color: 'var(--color-mesa-cocina)',
    icono: IconoModoCocina,
    explica: 'Un pase en marcha y lo que ha salido: «P1 · 2/3»',
  },
  {
    nombre: 'Listo',
    color: 'var(--color-mesa-listo)',
    icono: IconoBien,
    explica: 'Ha salido el pase («P1 listo») o todo («Todo listo»)',
  },
];

export function LosColoresDeLaSala({ conMinutos }: { readonly conMinutos: boolean }) {
  const { cliente } = usarSesion();
  const memoria = useQueryClient();
  // Los mismos datos que Cocina y barra: se guardan con el mismo comando.
  const leido = useQuery({
    queryKey: ['la_cocina_y_la_barra'],
    enabled: conMinutos,
    queryFn: async () => {
      const respuesta = await cliente.consultar<LosMinutos>('la_cocina_y_la_barra');
      if (!respuesta.ok) throw new Error(respuesta.error.quePasa);
      return respuesta.datos;
    },
  });
  const [abierta, setAbierta] = useState<
    'marchar' | 'cuenta' | 'campana' | 'bebida' | 'espera' | 'revisar' | null
  >(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const datos = conMinutos ? leido.data : undefined;

  async function guardar(cambio: {
    minutos_para_marchar?: number | null;
    minutos_para_la_cuenta?: number;
    minutos_de_la_campana?: number;
    minutos_de_la_bebida?: number;
    minutos_de_espera?: number;
    minutos_para_revisar?: number;
  }) {
    if (datos === undefined) return;
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<LosMinutos>('guardar_la_cocina_y_la_barra', {
      aviso_min: datos.avisoMin,
      tarde_min: datos.tardeMin,
      suena: datos.suena,
      ...cambio,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    memoria.setQueryData(['la_cocina_y_la_barra'], respuesta.datos);
    // La sala lo coge en su siguiente vuelta; así, al momento.
    void memoria.invalidateQueries({ queryKey: ['sala', 'el_plano'] });
  }

  const abrir =
    (cual: 'marchar' | 'cuenta' | 'campana' | 'bebida' | 'espera' | 'revisar') => () => {
      setAbierta(abierta === cual ? null : cual);
    };
  return (
    <section aria-label="Los colores de la sala" className="flex max-w-[44rem] flex-col gap-e3">
      <div className="flex flex-col gap-e1">
        <h2 className="text-cifra-media font-bold">Los colores de la sala</h2>
        <span className="text-secundario text-texto-tenue">Iguales en todos los aparatos</span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="@container flex flex-col overflow-hidden rounded-mayor bg-superficie">
        {LOS_FIJOS.map((c) => (
          <Fila
            key={c.nombre}
            nombre={c.nombre}
            color={c.color}
            icono={c.icono}
            explica={c.explica}
          />
        ))}
        <ConMinutos
          nombre="Marchar"
          color="var(--color-mesa-marchar)"
          icono={IconoFogon}
          explica={(n) =>
            n === null
              ? 'Aviso apagado: el siguiente pase lo marchas tú'
              : `A los ${String(n)} min de salir el pase anterior`
          }
          deFabrica={MINUTOS_PARA_MARCHAR}
          minutos={datos === undefined ? undefined : (datos.minutosParaMarchar ?? undefined)}
          apagado={datos?.minutosParaMarchar === null}
          topes={TOPES_DE_LOS_MINUTOS_PARA_MARCHAR}
          abierta={abierta === 'marchar'}
          ocupado={ocupado}
          alAbrir={abrir('marchar')}
          alCambiar={(n) => void guardar({ minutos_para_marchar: n })}
        />
        <ConMinutos
          nombre="Cobro"
          color="var(--color-mesa-cuenta)"
          icono={IconoCobrar}
          explica={(n) => `Al pedir la cuenta, o a los ${String(n ?? 0)} min de acabar`}
          deFabrica={MINUTOS_PARA_LA_CUENTA}
          minutos={datos?.minutosParaLaCuenta}
          topes={TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA}
          abierta={abierta === 'cuenta'}
          ocupado={ocupado}
          alAbrir={abrir('cuenta')}
          alCambiar={(n) => {
            if (n !== null) void guardar({ minutos_para_la_cuenta: n });
          }}
        />
      </div>
      {/* **En rojo, y por qué** (0169): cada rojo de la mesa con sus minutos. */}
      <h3 className="-mb-e1 mt-e2 text-secundario font-bold text-texto-tenue">
        En rojo, y por qué
      </h3>
      <div className="@container flex flex-col overflow-hidden rounded-mayor bg-superficie">
        <Fila
          nombre="Cocina tarde"
          color="var(--color-mesa-retraso)"
          icono={IconoModoCocina}
          explica={
            datos === undefined
              ? 'El pase en cocina más de lo de «tarde» (Cocina y barra)'
              : `El pase a los ${String(datos.tardeMin)} min en cocina (se cambia en Cocina y barra)`
          }
        />
        <ConMinutos
          nombre="Bebida sin servir"
          color="var(--color-mesa-retraso)"
          icono={IconoVino}
          explica={(n) =>
            `Una bebida sin servir a los ${String(n ?? 0)} min: la mesa dice «Sin servir»`
          }
          deFabrica={MINUTOS_DE_LA_BEBIDA}
          minutos={datos?.minutosDeLaBebida}
          topes={TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA}
          abierta={abierta === 'bebida'}
          ocupado={ocupado}
          alAbrir={abrir('bebida')}
          alCambiar={(n) => {
            if (n !== null && datos?.minutosDeLaBebida !== undefined) {
              void guardar({ minutos_de_la_bebida: n });
            }
          }}
        />
        <ConMinutos
          nombre="Espera"
          color="var(--color-mesa-retraso)"
          icono={IconoReloj}
          explica={(n) =>
            `Sin pedir, sin mandar, sin marchar tras el aviso o la cuenta pedida sin cobrar: a los ${String(n ?? 0)} min`
          }
          deFabrica={MINUTOS_DE_ESPERA}
          minutos={datos?.minutosDeEspera}
          topes={TOPES_DE_LOS_MINUTOS_DE_ESPERA}
          abierta={abierta === 'espera'}
          ocupado={ocupado}
          alAbrir={abrir('espera')}
          alCambiar={(n) => {
            if (n !== null && datos?.minutosDeEspera !== undefined) {
              void guardar({ minutos_de_espera: n });
            }
          }}
        />
      </div>
      {/* **Lo que lleva encima**, sin cambiar su color. */}
      <h3 className="-mb-e1 mt-e2 text-secundario font-bold text-texto-tenue">
        Lo que lleva encima
      </h3>
      <div className="@container flex flex-col overflow-hidden rounded-mayor bg-superficie">
        <ConMinutos
          nombre="La campana"
          color="#ffffff"
          icono={IconoAvisos}
          explica={(n) => `La cocina acaba de sacar algo: se ve ${String(n ?? 0)} min`}
          deFabrica={MINUTOS_DE_LA_CAMPANA}
          minutos={datos?.minutosDeLaCampana}
          topes={TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA}
          abierta={abierta === 'campana'}
          ocupado={ocupado}
          alAbrir={abrir('campana')}
          alCambiar={(n) => {
            if (n !== null) void guardar({ minutos_de_la_campana: n });
          }}
        />
        {/* **La copa** (0199, punto 3): blanca con la copa azul, como en la esquina de la mesa. */}
        <FilaConMuestra
          nombre="Bebidas por servir"
          explica="La copa de la esquina: se quita al servir la última o al cobrar"
          muestra={
            <span
              aria-hidden
              className="grid size-[30px] shrink-0 place-items-center rounded-[9px] bg-white text-[var(--color-mesa-bebidas)]"
            >
              <IconoVino size={17} strokeWidth={2.2} />
            </span>
          }
        />
        <FilaConMuestra
          nombre="Pagada, sigue abierta"
          explica="Todo cobrado y la mesa ocupada: «Liberar» cuando se vayan"
          muestra={
            <span
              aria-hidden
              style={DORADO}
              className="grid h-[26px] w-[30px] shrink-0 place-items-center rounded-redondo letra-[8.5px] font-extrabold"
            >
              Pagada
            </span>
          }
        />
        {/* **Abierta demasiado** (0170): 2 h 30 de fábrica, de media en media hora. */}
        <ConMinutos
          nombre={`Más de ${lasHorasParaRevisar(datos?.minutosParaRevisar ?? MINUTOS_PARA_REVISAR)}`}
          color="var(--color-mesa-retraso)"
          icono={IconoReloj}
          muestra={
            <span
              aria-hidden
              className="size-[30px] shrink-0 rounded-[9px] border-[3px] border-dashed border-mal"
            />
          }
          explica={() => 'Abierta desde hace mucho: cóbrala o libérala. Sale en «A revisar»'}
          deFabrica={MINUTOS_PARA_REVISAR}
          minutos={datos?.minutosParaRevisar}
          topes={TOPES_DE_LOS_MINUTOS_PARA_REVISAR}
          paso={30}
          enPalabras={lasHorasParaRevisar}
          abierta={abierta === 'revisar'}
          ocupado={ocupado}
          alAbrir={abrir('revisar')}
          alCambiar={(n) => {
            if (n !== null && datos?.minutosParaRevisar !== undefined) {
              void guardar({ minutos_para_revisar: n });
            }
          }}
        />
        <FilaConMuestra
          nombre="Quién la lleva"
          explica="Sus iniciales en la esquina; las tuyas, con el aro blanco"
          muestra={
            <span
              aria-hidden
              className="grid size-[30px] shrink-0 place-items-center rounded-redondo bg-charcoal letra-[10px] font-extrabold"
            >
              AB
            </span>
          }
        />
      </div>
    </section>
  );
}

/** El cuadradito del color con su icono dentro, como en la mesa del plano (0163). */
function Muestra({
  color,
  icono: Dibujo,
}: {
  readonly color: string | null;
  readonly icono: Icono;
}) {
  // Sobre el amarillo, el naranja, el verde y el blanco de la campana, el icono va oscuro.
  const oscuro =
    color === '#ffffff' ||
    color === 'var(--color-mesa-sin-pedir)' ||
    color === 'var(--color-mesa-cocina)' ||
    color === 'var(--color-mesa-listo)';
  return (
    <span
      aria-hidden
      className={[
        'grid size-[30px] shrink-0 place-items-center rounded-[9px]',
        color === null ? 'mesa-libre-vidrio' : 'mesa-ocupada',
        oscuro ? 'text-[#1d1600]' : color === null ? '' : 'text-white',
      ].join(' ')}
      style={color === null ? undefined : { backgroundColor: color }}
    >
      <Dibujo size={17} strokeWidth={2.2} />
    </span>
  );
}

function Fila({
  nombre,
  color,
  icono,
  explica,
}: {
  readonly nombre: string;
  readonly color: string | null;
  readonly icono: Icono;
  readonly explica: string;
}) {
  return (
    <FilaConMuestra
      nombre={nombre}
      explica={explica}
      muestra={<Muestra color={color} icono={icono} />}
    />
  );
}

/** Una fila sin minutos, con lo que se ve en la mesa a la izquierda. */
function FilaConMuestra({
  nombre,
  explica,
  muestra,
}: {
  readonly nombre: string;
  readonly explica: string;
  readonly muestra: ReactNode;
}) {
  return (
    <div className="flex min-h-[3.75rem] items-center gap-e3 border-b border-borde px-[18px] py-e2 last:border-b-0">
      {muestra}
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b>{nombre}</b>
        <small className="text-secundario text-texto-suave">{explica}</small>
      </span>
    </div>
  );
}

/**
 * Una fila con minutos: plegada, su chapa; abierta, − N min +. **Marchar se puede apagar** (0163):
 * entonces la mesa sigue en «P1 listo» hasta que la marchan.
 */
function ConMinutos({
  nombre,
  color,
  icono,
  explica,
  deFabrica,
  minutos,
  apagado = false,
  topes,
  paso = 1,
  enPalabras = (m: number) => `${String(m)} min`,
  muestra,
  abierta,
  ocupado,
  alAbrir,
  alCambiar,
}: {
  readonly nombre: string;
  readonly color: string;
  readonly icono: Icono;
  readonly explica: (minutos: number | null) => string;
  readonly deFabrica: number;
  /** Sin ellos (quien no ajusta, o una API de antes), la fila no se abre. */
  readonly minutos: number | undefined;
  /** Solo en «Marchar»: el aviso está apagado. Se ofrece apagarlo y encenderlo. */
  readonly apagado?: boolean;
  readonly topes: { readonly minimo: number; readonly maximo: number };
  /** De cuánto en cuánto sube y baja: de minuto en minuto, o de media en media hora (0170). */
  readonly paso?: number;
  /** Cómo se dicen los minutos: «12 min», o «2 h 30» (0170). */
  readonly enPalabras?: (minutos: number) => string;
  /** Lo que se ve en la mesa, si no es el cuadradito de su color (el borde de «A revisar»). */
  readonly muestra?: ReactNode;
  readonly abierta: boolean;
  readonly ocupado: boolean;
  readonly alAbrir: () => void;
  /** Nulo, apagarlo (solo en «Marchar»). */
  readonly alCambiar: (minutos: number | null) => void;
}) {
  const n = minutos ?? deFabrica;
  const seApaga = nombre === 'Marchar';
  if (minutos === undefined && !apagado) {
    return muestra === undefined ? (
      <Fila nombre={nombre} color={color} icono={icono} explica={explica(n)} />
    ) : (
      <FilaConMuestra nombre={nombre} explica={explica(n)} muestra={muestra} />
    );
  }
  return (
    <div className="border-b border-borde last:border-b-0">
      <button
        type="button"
        aria-expanded={abierta}
        onClick={alAbrir}
        className="flex min-h-[3.75rem] w-full items-center gap-e3 px-[18px] py-e2 text-left"
      >
        {muestra ?? <Muestra color={color} icono={icono} />}
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          {/* En lo estrecho (el móvil, la letra grande), los minutos junto al nombre: a la
              derecha dejaban la frase en cuatro renglones. */}
          <span className="flex flex-wrap items-center gap-x-e2 gap-y-e1">
            <b>{nombre}</b>
            {!abierta && <LosMinutos texto={apagado ? 'Apagado' : enPalabras(n)} estrecho />}
          </span>
          <small className="text-secundario text-texto-suave">{explica(apagado ? null : n)}</small>
        </span>
        {!abierta && <LosMinutos texto={apagado ? 'Apagado' : enPalabras(n)} />}
        <IconoFlechaAbajo
          size={20}
          aria-hidden
          className={[
            'shrink-0 text-texto-tenue transition-transform',
            abierta ? 'rotate-180' : '',
          ].join(' ')}
        />
      </button>
      {abierta && (
        <div className="flex flex-wrap items-center justify-end gap-e2 px-[18px] pb-e3">
          {seApaga && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {
                alCambiar(apagado ? deFabrica : null);
              }}
              className="min-h-11 rounded-medio bg-charcoal px-e3 text-secundario font-bold disabled:opacity-40"
            >
              {apagado ? 'Encender el aviso' : 'Apagar el aviso'}
            </button>
          )}
          {!apagado && (
            <div className="flex items-center gap-e2 rounded-grande bg-fondo p-1">
              <button
                type="button"
                aria-label={paso === 1 ? 'Un minuto menos' : `${String(paso)} minutos menos`}
                disabled={ocupado || n - paso < topes.minimo}
                onClick={() => {
                  alCambiar(n - paso);
                }}
                className="grid size-11 place-items-center rounded-medio bg-charcoal disabled:opacity-40"
              >
                <IconoQuitar size={18} aria-hidden />
              </button>
              <span
                className="min-w-[4.5rem] text-center font-extrabold tabular-nums"
                aria-live="polite"
              >
                {enPalabras(n)}
              </span>
              <button
                type="button"
                aria-label={paso === 1 ? 'Un minuto más' : `${String(paso)} minutos más`}
                disabled={ocupado || n + paso > topes.maximo}
                onClick={() => {
                  alCambiar(n + paso);
                }}
                className="grid size-11 place-items-center rounded-medio bg-charcoal disabled:opacity-40"
              >
                <IconoAnadir size={18} aria-hidden />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Los minutos de un color: a la derecha de la fila, o junto al nombre si no hay sitio. */
function LosMinutos({
  texto,
  estrecho = false,
}: {
  readonly texto: string;
  readonly estrecho?: boolean;
}) {
  return (
    <span
      className={[
        'whitespace-nowrap rounded-[9px] bg-charcoal px-[10px] py-[5px] letra-[13.5px] font-extrabold text-texto-suave tabular-nums',
        estrecho ? 'w-fit @min-[30em]:hidden' : '@max-[30em]:hidden',
      ].join(' ')}
    >
      {texto}
    </span>
  );
}
