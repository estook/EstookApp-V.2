import { useState, type ReactNode } from 'react';
import {
  MOTIVOS_DEL_CAMBIO_DE_PAGO,
  NOMBRE_DE_LA_FORMA_DE_PAGO,
  NOMBRE_DEL_MOTIVO_DEL_CAMBIO,
  importeDelDocumento,
  type FormaDePago,
  type MotivoDelCambioDePago,
} from '@estook/dominio';
import { ErrorEnCristiano, type ErrorDeLaApi } from '../Aviso.tsx';
import { Boton } from '../Boton.tsx';
import { Campo } from '../Campo.tsx';
import { Etiqueta } from '../Tarjeta.tsx';
import { clases } from '../../clases.ts';
import type { ClienteDeFacturas } from '../../ganchos/usarLectura.ts';

/**
 * **Las ventas de hoy** (M20C · 1, decisión 0156; Anexo 11.7; maqueta del 29-nov, pestañas 1 y 2): las
 * cifras de arriba de Tickets, cómo se pagó cada ticket y «Cambiar la forma de pago». Cada forma de
 * pago con su color y su icono, siempre con su nombre escrito (B1: el color nunca va solo).
 */

const TONO_DE_LA_FORMA = {
  efectivo: 'bien',
  tarjeta: 'atencion',
  bizum: 'info',
  cheque: 'neutro',
} as const satisfies Record<FormaDePago, 'bien' | 'atencion' | 'info' | 'neutro'>;

const BARRA_DE_LA_FORMA: Record<FormaDePago, string> = {
  efectivo: 'bg-bien',
  tarjeta: 'bg-atencion',
  bizum: 'bg-info',
  cheque: 'bg-texto-suave',
};

/** El dibujo de cada forma de pago: un billete, una tarjeta, un móvil o un cheque. */
export function IconoDeLaForma({ forma, lado = 14 }: { forma: FormaDePago; lado?: number }) {
  const comun = {
    width: lado,
    height: lado,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (forma === 'efectivo') {
    return (
      <svg {...comun}>
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }
  if (forma === 'tarjeta') {
    return (
      <svg {...comun}>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20M6 15h4" />
      </svg>
    );
  }
  if (forma === 'bizum') {
    return (
      <svg {...comun}>
        <rect x="6" y="2" width="12" height="20" rx="2.5" />
        <path d="M11 18h2" />
      </svg>
    );
  }
  return (
    <svg {...comun}>
      <path d="M4 6h16v12H4z" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  );
}

/** «Efectivo», con su color y su icono. */
export function ChapaDeLaForma({ forma }: { forma: FormaDePago }) {
  return (
    <Etiqueta tono={TONO_DE_LA_FORMA[forma]} icono={<IconoDeLaForma forma={forma} />}>
      {NOMBRE_DE_LA_FORMA_DE_PAGO[forma]}
    </Etiqueta>
  );
}

/** Cómo se pagó un ticket: una forma, o «Efectivo y tarjeta». Sin cobro de la caja, nada. */
export function ComoSePago({ formas }: { formas: readonly FormaDePago[] }): ReactNode {
  if (formas.length === 0) return <span className="text-texto-suave">—</span>;
  return (
    <span className="flex flex-wrap gap-e1">
      {formas.map((f) => (
        <ChapaDeLaForma key={f} forma={f} />
      ))}
    </span>
  );
}

export interface LasCifras {
  readonly soloLoTuyo: boolean;
  readonly total: number;
  readonly tickets: number;
  readonly devoluciones: number;
  readonly porForma: Readonly<Record<FormaDePago, number>>;
  readonly sinCaja: number;
}

function enTexto(n: number, uno: string, varios: string): string {
  return `${String(n)} ${n === 1 ? uno : varios}`;
}

/**
 * **Arriba, lo que importa** (Anexo 11.7): el total, con IVA como en la caja (Richi, 29-nov: «indicando
 * con o sin IVA»), lo cobrado menos lo devuelto, con cuántos tickets y devoluciones, y lo de cada forma
 * de pago con su parte. Efectivo y tarjeta siempre; Bizum y el cheque, si hay algo.
 */
export function LasCifrasDeHoy({
  cifras,
  cuando,
}: {
  readonly cifras: LasCifras;
  /** «Hoy», «Ayer» o las fechas. */
  readonly cuando: string;
}) {
  const formas = (['efectivo', 'tarjeta', 'bizum', 'cheque'] as const).filter(
    (f) => f === 'efectivo' || f === 'tarjeta' || cifras.porForma[f] !== 0,
  );
  const enFormas = formas.reduce((s, f) => s + Math.max(0, cifras.porForma[f]), 0);
  // La parte de cada forma, de 0 a 1: la barra la dibuja tal cual y el texto la escribe sin decimales.
  const parte = (f: FormaDePago) =>
    enFormas <= 0 ? 0 : Math.max(0, cifras.porForma[f]) / enFormas;
  const enPorcentaje = new Intl.NumberFormat('es-ES', {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  return (
    <div
      className={clases(
        'grid gap-e3',
        formas.length <= 2 ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-5',
      )}
    >
      <div
        className={clases(
          'col-span-2 md:col-span-1 flex flex-col gap-e1 rounded-grande border px-e3 py-e3',
          'border-naranja/40 bg-gradient-to-br from-naranja-suave to-superficie',
          formas.length > 2 && 'md:col-span-2',
        )}
      >
        <p className="text-etiqueta font-semibold uppercase tracking-wide text-texto-suave">
          {cifras.soloLoTuyo ? `Lo tuyo, ${cuando.toLowerCase()}` : cuando} · con IVA
        </p>
        <p className="text-titulo font-bold tabular-nums">{importeDelDocumento(cifras.total)}</p>
        <p className="text-etiqueta text-texto-suave">
          {enTexto(cifras.tickets, 'ticket', 'tickets')}
          {cifras.devoluciones > 0
            ? ` · ${enTexto(cifras.devoluciones, 'devolución', 'devoluciones')}`
            : ''}
        </p>
        {enFormas > 0 && (
          <div aria-hidden className="mt-e1 flex h-2 gap-[2px] overflow-hidden rounded-redondo">
            {formas.map((f) => (
              <span
                key={f}
                className={BARRA_DE_LA_FORMA[f]}
                style={{ width: `${String(parte(f) * 100)}%` }}
              />
            ))}
          </div>
        )}
      </div>
      {formas.map((f) => (
        <div
          key={f}
          className="flex flex-col gap-e1 rounded-grande border border-borde bg-superficie px-e3 py-e3"
        >
          <p
            className={clases(
              'flex items-center gap-e1 text-etiqueta font-semibold uppercase tracking-wide',
              f === 'efectivo'
                ? 'text-bien'
                : f === 'tarjeta'
                  ? 'text-atencion'
                  : f === 'bizum'
                    ? 'text-info'
                    : 'text-texto-suave',
            )}
          >
            <IconoDeLaForma forma={f} lado={16} />
            {NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
          </p>
          <p className="text-seccion font-semibold tabular-nums">
            {importeDelDocumento(cifras.porForma[f])}
          </p>
          <div aria-hidden className="h-[5px] overflow-hidden rounded-redondo bg-borde">
            <span
              className={clases('block h-full rounded-redondo', BARRA_DE_LA_FORMA[f])}
              style={{ width: `${String(parte(f) * 100)}%` }}
            />
          </div>
          <p className="text-etiqueta text-texto-suave">{enPorcentaje.format(parte(f))}</p>
        </div>
      ))}
      {cifras.sinCaja !== 0 && (
        <p className="col-span-full text-etiqueta text-texto-suave">
          {importeDelDocumento(cifras.sinCaja)} sin pasar por la caja: facturas hechas a mano o
          señales.
        </p>
      )}
    </div>
  );
}

/** Lo que pide el PIN de un encargado ahí mismo (en Estook TPV, su teclado). */
export type PedirElPinDeUnEncargado = (p: {
  readonly que: string;
  readonly pide: string;
  readonly motivo: string;
  readonly alAprobar: (pin: string) => Promise<ErrorDeLaApi | null>;
  readonly alCancelar: () => void;
}) => ReactNode;

/**
 * **Cambiar la forma de pago** (0156; maqueta, pestaña 2): de qué a qué, por qué (tres, como las
 * devoluciones) y cómo queda la caja de hoy. **El ticket no cambia**. Si quien está no lleva la caja,
 * lo aprueba un encargado con su PIN, ahí mismo.
 */
export function CambiarLaFormaDePago({
  cliente,
  documentoId,
  numero,
  forma,
  importe,
  aQue,
  hoy,
  pedirElPin,
  alHecho,
}: {
  readonly cliente: ClienteDeFacturas;
  readonly documentoId: string;
  readonly numero: string;
  readonly forma: FormaDePago;
  readonly importe: number;
  readonly aQue: readonly FormaDePago[];
  /** Lo de cada forma hoy, para enseñar cómo queda. Nulo si no se sabe (otro día). */
  readonly hoy: Readonly<Record<FormaDePago, number>> | null;
  readonly pedirElPin?: PedirElPinDeUnEncargado | undefined;
  readonly alHecho: () => void;
}) {
  const [a, setA] = useState<FormaDePago>(aQue[0] ?? 'tarjeta');
  const [motivo, setMotivo] = useState<MotivoDelCambioDePago>('se_marco_mal');
  const [nota, setNota] = useState('');
  const [cambioId] = useState(() => crypto.randomUUID());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [conPin, setConPin] = useState(false);

  async function cambiar(pin?: string): Promise<ErrorDeLaApi | null> {
    setEnviando(true);
    setError(null);
    const r = await cliente.ejecutar('cambiar_la_forma_de_pago', {
      cambio_id: cambioId,
      documento_id: documentoId,
      a,
      motivo,
      ...(motivo === 'otro' ? { nota: nota.trim() } : {}),
      ...(pin === undefined ? {} : { pin_del_encargado: pin }),
    });
    setEnviando(false);
    if (r.ok) {
      setConPin(false);
      alHecho();
      return null;
    }
    const fallo = r.error;
    if (fallo.codigo === 'lo_aprueba_un_encargado' && pin === undefined && pedirElPin) {
      setConPin(true);
      return null;
    }
    if (pin === undefined) setError(fallo);
    return fallo;
  }

  if (conPin && pedirElPin) {
    return (
      <>
        {pedirElPin({
          que: 'Cambiar la forma de pago',
          pide: `${NOMBRE_DE_LA_FORMA_DE_PAGO[forma]} → ${NOMBRE_DE_LA_FORMA_DE_PAGO[a]} · ${importeDelDocumento(importe)}`,
          motivo: motivo === 'otro' ? nota.trim() || 'Otro' : NOMBRE_DEL_MOTIVO_DEL_CAMBIO[motivo],
          alAprobar: (pin) => cambiar(pin),
          alCancelar: () => {
            setConPin(false);
          },
        })}
      </>
    );
  }

  const faltaLaNota = motivo === 'otro' && nota.trim().length < 2;
  return (
    <div className="flex flex-col gap-e4">
      <p className="text-secundario text-texto-suave">
        {numero} · {importeDelDocumento(importe)}
      </p>
      <div className="flex flex-col gap-e2">
        <p className="text-secundario">
          Se cobró en <ChapaDeLaForma forma={forma} />. Pasa a:
        </p>
        <div className="flex flex-wrap gap-e2" role="radiogroup" aria-label="Pasa a">
          {aQue.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={a === f}
              onClick={() => {
                setA(f);
              }}
              className={clases(
                'inline-flex min-h-toque items-center gap-e2 rounded-grande border px-e3 font-medium',
                a === f
                  ? 'border-naranja bg-naranja-suave text-texto'
                  : 'border-borde bg-superficie',
              )}
            >
              <IconoDeLaForma forma={f} lado={18} />
              {NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-e2">
        <p className="text-secundario">¿Por qué?</p>
        <div className="flex flex-wrap gap-e2" role="radiogroup" aria-label="Por qué">
          {MOTIVOS_DEL_CAMBIO_DE_PAGO.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={motivo === m}
              onClick={() => {
                setMotivo(m);
              }}
              className={clases(
                'min-h-toque rounded-redondo border px-e3 text-secundario',
                motivo === m
                  ? 'border-naranja bg-naranja-suave font-medium text-texto'
                  : 'border-borde bg-superficie text-texto-suave',
              )}
            >
              {NOMBRE_DEL_MOTIVO_DEL_CAMBIO[m]}
            </button>
          ))}
        </div>
        {motivo === 'otro' && (
          <Campo
            etiqueta="Qué pasó"
            value={nota}
            maxLength={200}
            onChange={(e) => {
              setNota(e.target.value);
            }}
          />
        )}
      </div>
      {hoy !== null && (
        <div className="flex flex-col gap-e2 rounded-grande border border-borde bg-fondo px-e3 py-e3">
          <p className="text-etiqueta font-semibold text-texto-suave">Así queda la caja de hoy</p>
          {[forma, a].map((f) => {
            const antes = hoy[f];
            const despues = f === forma ? antes - importe : antes + importe;
            return (
              <p key={f} className="flex items-center gap-e2 text-secundario">
                <ChapaDeLaForma forma={f} />
                <span className="text-texto-suave line-through tabular-nums">
                  {importeDelDocumento(antes)}
                </span>
                <span aria-hidden>→</span>
                <span className="font-semibold tabular-nums">{importeDelDocumento(despues)}</span>
              </p>
            );
          })}
          <p className="text-etiqueta text-texto-suave">
            El ticket no cambia: Hacienda no guarda cómo se pagó.
          </p>
        </div>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
      <Boton
        tono="principal"
        disabled={faltaLaNota}
        cargando={enviando}
        textoCargando="Cambiando"
        onClick={() => {
          void cambiar();
        }}
      >
        {`Cambiar a ${NOMBRE_DE_LA_FORMA_DE_PAGO[a].toLowerCase()}`}
      </Boton>
    </div>
  );
}
