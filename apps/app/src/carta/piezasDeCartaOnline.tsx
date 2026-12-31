import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  DISENOS_DE_LA_CARTA,
  NOMBRE_DEL_DISENO,
  elTextoSobreElColor,
  type DisenoDeLaCarta,
} from '@estook/dominio';
import { IconoAtras, IconoParaLlevar } from '@estook/iconos';
import { aCentimos, clases } from '@estook/ui';
import { enEurosParaEscribir } from './laTiendaOnline.ts';

/**
 * Las piezas de Carta online (0194 y 0265), que comparten «Tu QR y tu web», «Pedidos online», «Elegir platos»
 * e «Integrar en tu web»: las de su maqueta aprobada, `docs/maquetas/pedidos-online.html`.
 */

/** Un interruptor de la maqueta: el nombre a la izquierda, el interruptor verde a la derecha. */
export function Interr({
  etiqueta,
  nota,
  puesto,
  alCambiar,
  disabled = false,
  apagado = false,
}: {
  readonly etiqueta: string;
  readonly nota?: ReactNode;
  readonly puesto: boolean;
  readonly alCambiar: (puesto: boolean) => void;
  readonly disabled?: boolean;
  /** Se ve, pero no sirve ahora (los alérgenos con la carta subida). */
  readonly apagado?: boolean;
}) {
  const id = useId();
  return (
    <div
      className={clases(
        'flex min-h-[34px] items-center justify-between gap-e2 py-[3px] text-[13.5px]',
        apagado && 'opacity-45',
      )}
    >
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        {etiqueta}
        {nota !== undefined && (
          <small className="block text-[11.5px] leading-tight text-texto-tenue">{nota}</small>
        )}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={puesto}
        disabled={disabled || apagado}
        onChange={(e) => {
          alCambiar(e.target.checked);
        }}
        className={clases(
          'relative h-[20px] w-[34px] shrink-0 cursor-pointer appearance-none rounded-redondo transition-colors',
          'bg-borde-fuerte checked:bg-bien disabled:cursor-not-allowed',
          'after:absolute after:left-[2px] after:top-[2px] after:size-4 after:rounded-full after:bg-white after:transition-[left]',
          'checked:after:left-[16px]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naranja',
        )}
      />
    </div>
  );
}

/** Un importe pequeño de la maqueta («Envío [2,00 €]»): se guarda al salir del campo. */
export function Euros({
  etiqueta,
  valor,
  disabled,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly valor: number | null;
  readonly disabled: boolean;
  readonly alCambiar: (centimos: number | null) => void;
}) {
  const id = useId();
  const comoTexto = (v: number | null) => (v === null ? '' : `${enEurosParaEscribir(v)} €`);
  const [texto, setTexto] = useState(comoTexto(valor));
  useEffect(() => {
    setTexto(comoTexto(valor));
  }, [valor]);
  return (
    <span className="inline-flex items-center gap-[6px] whitespace-nowrap text-[13px] text-texto-suave">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        inputMode="decimal"
        value={texto}
        disabled={disabled}
        placeholder="—"
        onChange={(e) => {
          setTexto(e.target.value);
        }}
        onBlur={() => {
          const nuevo = texto.trim() === '' ? null : aCentimos(texto);
          if (nuevo !== null && (nuevo < 0 || nuevo > 50_000)) {
            setTexto(comoTexto(valor));
            return;
          }
          if (nuevo === null && texto.trim() !== '') {
            setTexto(comoTexto(valor));
            return;
          }
          const centimos = nuevo === null ? null : Number(nuevo);
          setTexto(comoTexto(centimos));
          if (centimos !== valor) alCambiar(centimos);
        }}
        className="h-[32px] w-[68px] rounded-[10px] border border-borde-fuerte bg-superficie px-[8px] text-right font-bold text-texto tabular-nums disabled:opacity-55"
      />
    </span>
  );
}

/** Los cuatro diseños, con su dibujo pequeño. */
const DIBUJO_DEL_DISENO: Readonly<Record<DisenoDeLaCarta, string>> = {
  desenfadada:
    'radial-gradient(circle at 50% 30%, #1d1a17 12px, transparent 13px), linear-gradient(#e8562f, #e8562f) 50% 70% / 40px 8px no-repeat, #fbf3e4',
  con_fotos:
    'linear-gradient(160deg, #6b3514, #2a140a) 0 0 / 100% 45% no-repeat, linear-gradient(#fff, #fff) 8px 36px / 40% 20px no-repeat, linear-gradient(#fff, #fff) right 8px top 36px / 40% 20px no-repeat, #f6f4f1',
  clasica:
    'linear-gradient(#a8843a, #a8843a) 50% 22% / 40px 1px no-repeat, repeating-linear-gradient(180deg, transparent 0 9px, #d9cfb8 9px 10px) 50% 80% / 70% 34px no-repeat, #fffdf7',
  de_noche:
    'radial-gradient(60px 40px at 90% 0%, rgba(255, 60, 140, 0.7), transparent 70%), linear-gradient(rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.12)) 8px 30px / 85% 12px no-repeat, linear-gradient(rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.12)) 8px 46px / 85% 12px no-repeat, #0f0d17',
};

export function ElDiseno({
  diseno,
  puede,
  alElegir,
}: {
  readonly diseno: DisenoDeLaCarta;
  readonly puede: boolean;
  readonly alElegir: (diseno: DisenoDeLaCarta) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Diseño"
      className="grid grid-cols-2 gap-[10px] sm:grid-cols-4"
    >
      {DISENOS_DE_LA_CARTA.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={diseno === d}
          disabled={!puede}
          onClick={() => {
            alElegir(d);
          }}
          className={clases(
            'min-w-0 rounded-[14px] border-2 p-[6px] text-center text-[12.5px] font-bold disabled:cursor-not-allowed',
            diseno === d ? 'border-naranja bg-naranja-suave' : 'border-borde',
          )}
        >
          <i
            aria-hidden
            className="mb-[6px] block h-[62px] rounded-[9px]"
            style={{ background: DIBUJO_DEL_DISENO[d] }}
          />
          <span className="block truncate">{NOMBRE_DEL_DISENO[d]}</span>
        </button>
      ))}
    </div>
  );
}

/** La bolsa naranja de los pedidos online: su señal en toda la app. */
export function SenalDeOnline({ tam }: { readonly tam: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center bg-[linear-gradient(145deg,#ff9a3d,#f06a00)] text-[#1d0c00]"
      style={{ width: tam, height: tam, borderRadius: tam * 0.3 }}
    >
      <IconoParaLlevar size={tam * 0.62} />
    </span>
  );
}

/** El logo del local o, sin él, sus iniciales con su color. */
export function LogoDelLocal({
  logo,
  nombre,
  color,
  tam = 42,
}: {
  readonly logo: string | null;
  readonly nombre: string;
  readonly color: string;
  readonly tam?: number;
}) {
  const lado = { width: tam, height: tam, borderRadius: tam * 0.29 };
  if (logo !== null) {
    return <img src={logo} alt="" className="shrink-0 bg-white object-contain" style={lado} />;
  }
  const iniciales = nombre
    .split(/\s+/)
    .filter((p) => p !== '')
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center font-extrabold"
      style={{
        ...lado,
        fontSize: tam * 0.36,
        background: color,
        color: elTextoSobreElColor(color),
      }}
    >
      {iniciales}
    </span>
  );
}

const FONDO_DE_LA_FRANJA = {
  online: 'rgba(255,138,31,0.2)',
  rosa: 'rgba(200,72,130,0.17)',
} as const;

/** La franja de arriba: qué es, cómo está y sus botones. */
export function Franja({
  etiqueta,
  color,
  icono,
  titulo,
  children,
  botones,
}: {
  readonly etiqueta: string;
  readonly color: keyof typeof FONDO_DE_LA_FRANJA;
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly children: ReactNode;
  readonly botones?: ReactNode;
}) {
  return (
    <section
      aria-label={etiqueta}
      className="flex flex-wrap items-center gap-e3 rounded-mayor border border-borde bg-superficie px-e4 py-e3 [box-shadow:var(--sombra-tarjeta)]"
      style={{
        backgroundImage: `linear-gradient(100deg, ${FONDO_DE_LA_FRANJA[color]}, transparent 46%)`,
      }}
    >
      {icono}
      <div className="min-w-0 flex-1">
        <b className="block text-[15.5px]">{titulo}</b>
        <div className="text-[13px] text-texto-suave">{children}</div>
      </div>
      {botones !== undefined && (
        <div className="grid w-full auto-cols-fr grid-flow-col gap-e2 sm:flex sm:w-auto">
          {botones}
        </div>
      )}
    </section>
  );
}

/** Una tarjeta de ajustes, con su dibujo de color. */
export function CajaDeAjustes({
  titulo,
  icono,
  fondo,
  accion,
  children,
}: {
  readonly titulo: string;
  readonly icono: ReactNode;
  /** El degradado del dibujo; nulo, el dibujo ya trae el suyo. */
  readonly fondo: string | null;
  readonly accion?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-mayor border border-borde bg-superficie px-e4 py-e3 [background-image:var(--relleno-tarjeta)] [box-shadow:var(--sombra-tarjeta)]"
    >
      <header className="flex min-h-[34px] items-center gap-[9px]">
        {fondo === null ? (
          icono
        ) : (
          <i
            aria-hidden
            className="grid size-[30px] shrink-0 place-items-center rounded-[10px] text-white"
            style={{ background: fondo }}
          >
            {icono}
          </i>
        )}
        <h3 className="text-[15px] font-semibold">{titulo}</h3>
        {accion !== undefined && <div className="ml-auto">{accion}</div>}
      </header>
      {children !== undefined && <div className="mt-e2">{children}</div>}
    </section>
  );
}

/** Dos o tres opciones a partes iguales: la elegida, en oscuro. */
export function Segmentos<V extends string>({
  etiqueta,
  opciones,
  valor,
  disabled = false,
  alElegir,
  className,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly (readonly [V, string])[];
  readonly valor: V;
  readonly disabled?: boolean;
  readonly alElegir: (valor: V) => void;
  readonly className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className={clases(
        'grid auto-cols-fr grid-flow-col rounded-[13px] border border-borde bg-fondo p-[3px]',
        className,
      )}
    >
      {opciones.map(([v, texto]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === valor}
          disabled={disabled}
          onClick={() => {
            alElegir(v);
          }}
          className={clases(
            'min-h-[38px] rounded-[10px] px-e1 text-center text-[13px] font-semibold leading-tight',
            v === valor ? 'bg-texto text-superficie' : 'text-texto-suave',
          )}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

/** El título de una pantalla de dentro, con la flecha que vuelve. */
export function CabeceraDeDentro({
  titulo,
  nota,
  volverA,
  alVolver,
  children,
}: {
  readonly titulo: string;
  readonly nota?: string;
  readonly volverA: string;
  readonly alVolver: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-e3">
      <button
        type="button"
        aria-label={`Volver a ${volverA}`}
        onClick={alVolver}
        className="grid size-11 shrink-0 place-items-center rounded-[14px] border border-borde bg-superficie"
      >
        <IconoAtras size={20} aria-hidden />
      </button>
      <div className="min-w-0 flex-1">
        <h2 className="text-[20px] font-bold leading-tight">{titulo}</h2>
        {nota !== undefined && <p className="text-[13px] text-texto-suave">{nota}</p>}
      </div>
      {children}
    </header>
  );
}
