import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  TIPOS_DE_IVA_DE_COMPRA,
  centimos,
  comoSeDiceElTipo,
  conIva,
  sinIva,
  type Centimos,
} from '@estook/dominio';
import { CampoMoneda, aCentimos, clases } from '@estook/ui';
import { enEuros } from '@estook/dominio';
import { IconoFlechaAbajo, IconoFlechaDerecha } from '@estook/iconos';
import { DosOpciones } from './DosOpciones.tsx';
import { comoDinero } from './contrato.ts';

/**
 * Un precio de compra, escrito con IVA o sin él (M7, repaso).
 *
 * «Los precios que pusiste llevan IVA: estaría genial una opción para elegir si
 *  el IVA está incluido o excluido, bien puesta, como lo hacen las mejores.»
 *
 * Es el patrón de las aplicaciones de compras y de contabilidad: **el precio se
 * guarda sin IVA** y se escribe como venga el papel. Debajo del campo, dos
 * pastillas —«Sin IVA», «Con IVA»— y, si lleva, su tipo; y al lado, la otra cifra
 * ya calculada, para ver lo que se va a guardar antes de guardarlo. La cuenta la
 * hace el dominio (`sinIva`), que es su único dueño.
 *
 * Empieza como escribe el local —«apunto los precios con IVA», en Ajustes— y se
 * puede cambiar en cada precio: el ticket del mayorista trae IVA y el albarán del
 * pescadero no.
 */
export function CampoPrecioDeCompra({
  etiqueta,
  ayuda,
  valor,
  alCambiar,
  iva,
  conIvaDeEntrada,
  alElegirTipo,
  antes,
  enPasos,
}: {
  readonly etiqueta: string;
  readonly ayuda?: string;
  /** Lo que se guarda: **sin IVA**, en céntimos. */
  readonly valor: number | null;
  readonly alCambiar: (sinElImpuesto: Centimos | null) => void;
  /** El tipo del producto. Nulo: sin tipo, como en Canarias; entonces solo se escribe sin impuesto. */
  readonly iva: number | null;
  /** Cómo escribe este local: con IVA o sin él. */
  readonly conIvaDeEntrada: boolean;
  /** Si se elige otro tipo aquí, para guardarlo en el producto. */
  readonly alElegirTipo?: (tipo: number) => void;
  /**
   * El precio de ahora, **sin IVA**, para ponerlo a la izquierda y que no se toque
   * (Richi, 19-oct: «a la izquierda el precio de antes, una flecha y el campo»). Se
   * enseña igual que se escribe el nuevo: con IVA o sin él.
   */
  readonly antes?: number | null;
  /**
   * **Como en el alta por pasos** (0185, maqueta 4): el precio grande, «Sin IVA | Con IVA» y, al
   * lado, el tipo **fijo**, en el color de lo que es: ya no se elige a ciegas, sale de «Para
   * Hacienda» en el paso 1 y se cambia allí. Lo que se guarda y cómo se cuenta, lo mismo.
   */
  readonly enPasos?: {
    /** El color del tipo para Hacienda, para la pastilla del IVA. */
    readonly color: string;
    /** Qué precio se escribe, si hay dos (el del barril o el del litro): la etiqueta se elige. */
    readonly cualSeEscribe?: {
      readonly valor: string;
      readonly opciones: readonly { readonly valor: string; readonly texto: string }[];
      readonly alElegir: (valor: string) => void;
    };
    /** La cuenta hecha, debajo: «Sale a 2,20 € el litro». */
    readonly debajo?: ReactNode;
  };
}) {
  const [conElImpuesto, setConElImpuesto] = useState(conIvaDeEntrada && iva !== null);
  const [tipo, setTipo] = useState<number>(iva ?? 0.1);

  // **Lo escrito con IVA, tal cual** (auditoría del 20-oct). Se guarda sin IVA y al
  // céntimo, y al volver a ponerle el IVA uno de cada seis precios al 21 % salía un
  // céntimo distinto: «pongo 0,32 y al salir del campo pone 0,31». Mientras lo guardado
  // sea lo que salió de lo escrito, se enseña lo escrito.
  const [escritoConIva, setEscritoConIva] = useState<{
    readonly con: Centimos;
    readonly sin: Centimos;
    readonly tipo: number;
  } | null>(null);

  // Lo que se ve en el campo, según cómo se esté escribiendo.
  const escrito =
    valor === null
      ? null
      : !conElImpuesto
        ? centimos(valor)
        : escritoConIva !== null && escritoConIva.sin === valor && escritoConIva.tipo === tipo
          ? escritoConIva.con
          : conIva(centimos(valor), tipo);

  function escribir(nuevo: Centimos | null, comoSeEscribe = conElImpuesto, conTipo = tipo) {
    if (nuevo === null) {
      setEscritoConIva(null);
      alCambiar(null);
      return;
    }
    if (!comoSeEscribe) {
      alCambiar(nuevo);
      return;
    }
    const sin = sinIva(nuevo, conTipo);
    setEscritoConIva({ con: nuevo, sin, tipo: conTipo });
    alCambiar(sin);
  }

  const pastilla = (puesta: boolean) =>
    clases(
      'inline-flex min-h-[36px] items-center rounded-redondo border px-e3 text-secundario font-medium',
      puesta
        ? 'border-naranja bg-naranja-suave text-texto'
        : 'border-borde-fuerte bg-superficie text-texto-suave hover:bg-fondo',
    );

  const campo = (
    <CampoMoneda
      etiqueta={etiqueta}
      {...(ayuda === undefined ? {} : { ayuda })}
      valor={escrito}
      alCambiar={(nuevo) => {
        escribir(nuevo);
      }}
    />
  );
  // En el alta por pasos el tipo lo manda «Para Hacienda»: si se vuelve atrás y se cambia, lo
  // escrito con IVA se queda y lo que se guarda se vuelve a sacar con el tipo nuevo.
  useEffect(() => {
    if (enPasos === undefined || iva === null || iva === tipo) return;
    setTipo(iva);
    if (conElImpuesto && escritoConIva !== null) {
      const sin = sinIva(escritoConIva.con, iva);
      setEscritoConIva({ con: escritoConIva.con, sin, tipo: iva });
      alCambiar(sin);
    }
  }, [enPasos, iva, tipo, conElImpuesto, escritoConIva, alCambiar]);

  if (enPasos !== undefined) {
    return (
      <PrecioEnPasos
        etiqueta={etiqueta}
        escrito={escrito}
        guardado={valor}
        alEscribir={escribir}
        iva={iva}
        conElImpuesto={conElImpuesto}
        alElegirComo={setConElImpuesto}
        {...enPasos}
      />
    );
  }

  const deAntes =
    antes === null || antes === undefined
      ? null
      : conElImpuesto
        ? conIva(centimos(antes), tipo)
        : centimos(antes);

  return (
    <div className="flex flex-col gap-e2">
      {deAntes === null ? (
        campo
      ) : (
        <div className="grid grid-cols-[minmax(0,7rem)_auto_minmax(0,1fr)] items-start gap-e2">
          <div className="flex flex-col gap-e1">
            <span className="text-secundario font-medium text-texto-suave">Antes</span>
            <span
              aria-label={`Precio de antes: ${comoDinero(deAntes)}`}
              className="flex min-h-toque items-center rounded-grande bg-fondo px-e3 text-cuerpo tabular-nums text-texto-suave"
            >
              {comoDinero(deAntes)}
            </span>
          </div>
          <span aria-hidden className="mt-[2.4rem] text-texto-tenue">
            <IconoFlechaDerecha size={20} />
          </span>
          {campo}
        </div>
      )}

      {iva !== null && (
        <div className="flex flex-wrap items-center gap-e2">
          <div role="radiogroup" aria-label={`${etiqueta}: con o sin IVA`} className="flex gap-e1">
            {[false, true].map((con) => (
              <button
                key={String(con)}
                type="button"
                role="radio"
                aria-checked={conElImpuesto === con}
                onClick={() => {
                  // Se queda lo que se guarda, y cambia lo que se ve.
                  setConElImpuesto(con);
                }}
                className={pastilla(conElImpuesto === con)}
              >
                {con ? 'Con IVA' : 'Sin IVA'}
              </button>
            ))}
          </div>

          {conElImpuesto && (
            <div role="radiogroup" aria-label="Qué IVA lleva" className="flex gap-e1">
              {TIPOS_DE_IVA_DE_COMPRA.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={tipo === t}
                  onClick={() => {
                    setTipo(t);
                    alElegirTipo?.(t);
                    // Lo escrito se queda: lo que cambia es lo que se guarda.
                    escribir(escrito, true, t);
                  }}
                  className={pastilla(tipo === t)}
                >
                  {comoSeDiceElTipo(t)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {valor !== null && iva !== null && (
        <p aria-live="polite" className="text-secundario text-texto-suave">
          {conElImpuesto
            ? `Se guarda ${comoDinero(valor)} sin IVA (${comoSeDiceElTipo(tipo)}).`
            : `Con IVA serían ${comoDinero(conIva(centimos(valor), tipo))} (${comoSeDiceElTipo(tipo)}).`}
        </p>
      )}
      {iva === null && (
        <p className="text-secundario text-texto-suave">Sin impuesto, como en el albarán.</p>
      )}
    </div>
  );
}

/** El precio del alta por pasos: la caja de la maqueta 4, con la cuenta hecha debajo. */
function PrecioEnPasos({
  etiqueta,
  escrito,
  guardado,
  alEscribir,
  iva,
  conElImpuesto,
  alElegirComo,
  color,
  cualSeEscribe,
  debajo,
}: {
  readonly etiqueta: string;
  readonly escrito: Centimos | null;
  /** Lo que se guarda, sin IVA. */
  readonly guardado: number | null;
  readonly alEscribir: (nuevo: Centimos | null) => void;
  readonly iva: number | null;
  readonly conElImpuesto: boolean;
  readonly alElegirComo: (con: boolean) => void;
  readonly color: string;
  readonly cualSeEscribe?: {
    readonly valor: string;
    readonly opciones: readonly { readonly valor: string; readonly texto: string }[];
    readonly alElegir: (valor: string) => void;
  };
  readonly debajo?: ReactNode;
}) {
  const id = useId();
  // Lo tecleado, tal cual mientras se escribe: como `CampoMoneda`, para que la coma no salte.
  const [tecleando, setTecleando] = useState<string | null>(null);
  const enPantalla = tecleando ?? (escrito === null ? '' : enEuros(escrito));
  return (
    <div className="flex flex-col gap-e3 rounded-[18px] border border-borde p-e3">
      <div className="grid grid-cols-1 items-end gap-e3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-e2">
          {cualSeEscribe === undefined ? (
            <label htmlFor={id} className="text-secundario font-bold text-texto-suave">
              {etiqueta}
            </label>
          ) : (
            <span className="relative inline-flex w-fit items-center gap-e1 text-secundario font-bold text-texto-suave">
              <label htmlFor={id}>{etiqueta}</label>
              <IconoFlechaAbajo size={14} aria-hidden />
              {/* Encima y sin verse, como la unidad de `Campo`: se toca la etiqueta y se elige. */}
              <select
                aria-label="Qué precio tienes a mano"
                value={cualSeEscribe.valor}
                onChange={(e) => {
                  cualSeEscribe.alElegir(e.currentTarget.value);
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
              >
                {cualSeEscribe.opciones.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>
            </span>
          )}
          <div className="relative flex items-center">
            <input
              id={id}
              inputMode="decimal"
              value={enPantalla}
              onChange={(e) => {
                setTecleando(e.target.value);
                alEscribir(aCentimos(e.target.value));
              }}
              onBlur={() => {
                setTecleando(null);
              }}
              className="min-h-[54px] w-full rounded-medio border border-borde-fuerte bg-superficie pl-e3 pr-e7 text-[1.375rem] font-bold tabular-nums text-texto"
            />
            <span
              aria-hidden
              className="absolute right-e3 text-[1.0625rem] font-semibold text-texto-tenue"
            >
              €
            </span>
          </div>
        </div>
        {iva !== null && (
          <div className="flex items-center gap-e2">
            <DosOpciones
              etiqueta={`${etiqueta}: con o sin IVA`}
              opciones={[
                { valor: false, texto: 'Sin IVA' },
                { valor: true, texto: 'Con IVA' },
              ]}
              valor={conElImpuesto}
              alElegir={alElegirComo}
              suave
              alto
            />
            <span
              aria-label={`IVA de compra: ${comoSeDiceElTipo(iva)}`}
              className="flex min-h-[50px] shrink-0 flex-col items-center justify-center rounded-medio px-e3 text-[1rem] font-bold leading-tight"
              style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
            >
              {comoSeDiceElTipo(iva)}
              <small className="text-[0.66rem] font-semibold opacity-85">IVA</small>
            </span>
          </div>
        )}
      </div>
      {iva === null && (
        <p className="text-secundario text-texto-suave">Sin impuesto, como en el albarán.</p>
      )}
      {/* Escrito con IVA, lo que se guarda: el ticket del mayorista trae IVA y se guarda sin él. */}
      {iva !== null && conElImpuesto && guardado !== null && (
        <p aria-live="polite" className="-mt-e1 text-etiqueta text-texto-suave">
          Se guarda {comoDinero(guardado)} sin IVA ({comoSeDiceElTipo(iva)}).
        </p>
      )}
      {debajo}
    </div>
  );
}
