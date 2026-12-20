import { useState, type ReactNode } from 'react';
import {
  centimos,
  comoSePide,
  conSimbolo,
  nombreDeLaUnidad,
  type DudaDeLaLinea,
  type DudaDelPapel,
} from '@estook/dominio';
import { Boton, Campo } from '@estook/ui';
import { IconoBien } from '@estook/iconos';
import type { AlbaranLeido } from '../fogon/contrato.ts';
import { ElegirProducto } from './ElegirProducto.tsx';
import { enLetra } from './albaranDeFogon.ts';
import {
  esEse,
  esOtro,
  laPregunta,
  llegan,
  mirada,
  traeCada,
  type PorRevisar,
} from './porRevisar.ts';

/**
 * «Revisa estos 2 y listo» (0199, la maqueta de «Registrar compra»): lo que Fogón ha leído y no
 * está claro, con su pregunta y sus botones. Lo que ya está claro no sale aquí: está abajo, en
 * la lista. Hasta que no queda ninguna, no se puede apuntar.
 */

const POR_QUE: Readonly<Partial<Record<DudaDeLaLinea, string>>> = {
  no_se_lee: 'No se lee bien.',
  cuenta: 'Cantidad por precio no da el importe del papel.',
  sin_comprobar: 'El papel no trae con qué comprobarlo.',
  precio_raro: 'El precio no se parece al de siempre: mira la cantidad y la unidad.',
  cantidad_rara: 'Es mucho más de lo que suele llegar.',
  unidad: 'No salen cajas enteras.',
  iva: 'No se sabe su IVA: el precio no se coge del papel.',
  sin_cargo: 'Viene sin cargo: se apunta sin precio.',
  caducidad: 'La caducidad no se entiende o ya ha pasado: ponla tú en la lista.',
};

function loDelPapel(p: PorRevisar): string {
  const cuanto = p.delPapel === null ? '' : enLetra(p.delPapel);
  return [p.texto, `${cuanto} ${p.unidad.toUpperCase()}`.trim()].filter(Boolean).join(' · ');
}

function Tarjeta({ papel, children }: { readonly papel?: string; readonly children: ReactNode }) {
  return (
    <li className="flex flex-col gap-e2 rounded-grande border border-atencion/40 bg-atencion-suave p-e3 text-cuerpo">
      {papel !== undefined && (
        <span className="break-words font-mono text-secundario text-texto-suave">{papel}</span>
      )}
      {children}
    </li>
  );
}

function Botonera({ children }: { readonly children: ReactNode }) {
  return <div className="flex flex-wrap gap-e2 pt-e1">{children}</div>;
}

/** Un número escrito a mano, con su botón. */
function PonUnNumero({
  etiqueta,
  alPonerlo,
}: {
  readonly etiqueta: string;
  readonly alPonerlo: (n: number) => void;
}) {
  const [escrito, setEscrito] = useState('');
  const n = Number(escrito.trim().replace(',', '.'));
  const vale = escrito.trim() !== '' && Number.isFinite(n) && n > 0;
  return (
    <form
      className="flex flex-wrap items-end gap-e2"
      onSubmit={(e) => {
        e.preventDefault();
        if (vale) alPonerlo(n);
      }}
    >
      <div className="w-[10rem]">
        <Campo
          etiqueta={etiqueta}
          inputMode="decimal"
          value={escrito}
          onChange={(e) => {
            setEscrito(e.currentTarget.value);
          }}
        />
      </div>
      <Boton type="submit" tono="principal" disabled={!vale}>
        Listo
      </Boton>
    </form>
  );
}

function UnaDuda({
  p,
  proveedorId,
  alContestar,
  alQuitar,
}: {
  readonly p: PorRevisar;
  readonly proveedorId: string;
  readonly alContestar: (p: PorRevisar) => void;
  readonly alQuitar: () => void;
}) {
  const [aMano, setAMano] = useState(false);
  const contestar = (nueva: PorRevisar) => {
    setAMano(false);
    alContestar(nueva);
  };
  const pregunta = laPregunta(p);
  const noApuntarlo = (
    <Boton tono="texto" onClick={alQuitar}>
      No apuntarlo
    </Boton>
  );

  if (pregunta === 'devolucion') {
    return (
      <Tarjeta papel={loDelPapel(p)}>
        <p>Es una devolución: no entra en el almacén.</p>
        <Botonera>
          <Boton tono="principal" onClick={alQuitar}>
            Entendido
          </Boton>
        </Botonera>
      </Tarjeta>
    );
  }
  if (pregunta === 'repetida') {
    return (
      <Tarjeta papel={loDelPapel(p)}>
        <p>Sale en dos fotos y el papel solo suma una.</p>
        <Botonera>
          <Boton tono="principal" onClick={alQuitar}>
            Dejar una
          </Boton>
          <Boton
            tono="secundario"
            onClick={() => {
              contestar(mirada(p));
            }}
          >
            Han llegado las dos
          </Boton>
        </Botonera>
      </Tarjeta>
    );
  }
  if (p.producto === null || (pregunta === 'es_este' && aMano)) {
    return (
      <Tarjeta papel={loDelPapel(p)}>
        <ElegirProducto
          etiqueta="¿Cuál de tus productos es?"
          yaEstan={new Set()}
          primeroDe={proveedorId}
          alElegir={(producto) => {
            contestar(esOtro(p, producto));
          }}
        />
        <Botonera>{noApuntarlo}</Botonera>
      </Tarjeta>
    );
  }

  const { nombre, formato, factor, unidadDeUso, pesoVariable } = p.producto;
  if (pregunta === 'es_este') {
    return (
      <Tarjeta papel={loDelPapel(p)}>
        <p>
          ¿Es tu <strong>{nombre}</strong>?
        </p>
        <Botonera>
          <Boton
            tono="principal"
            onClick={() => {
              contestar(esEse(p));
            }}
          >
            Sí, es ese
          </Boton>
          <Boton
            tono="secundario"
            onClick={() => {
              setAMano(true);
            }}
          >
            Es otro
          </Boton>
        </Botonera>
      </Tarjeta>
    );
  }
  if (pregunta === 'cuanto_llega' || (pregunta === 'mira' && aMano)) {
    return (
      <Tarjeta papel={loDelPapel(p)}>
        <p>
          ¿Cuánto ha llegado de <strong>{nombre}</strong>?
        </p>
        <PonUnNumero
          etiqueta={`En ${unidadDeUso}`}
          alPonerlo={(n) => {
            contestar(pregunta === 'mira' ? mirada(llegan(p, n)) : llegan(p, n));
          }}
        />
        <Botonera>{noApuntarlo}</Botonera>
      </Tarjeta>
    );
  }
  if (pregunta === 'cuanto_trae') {
    const cada = nombreDeLaUnidad(p.unidad) ?? `«${p.unidad.toUpperCase()}»`;
    const uno = p.puedeTraer.length === 1;
    return (
      <Tarjeta papel={loDelPapel(p)}>
        <p>
          ¿Cuánto trae cada {cada}? Llegan {enLetra(p.delPapel ?? 0)}.
        </p>
        {aMano || p.puedeTraer.length === 0 ? (
          <PonUnNumero
            etiqueta={`En ${unidadDeUso}`}
            alPonerlo={(n) => {
              contestar(traeCada(p, n));
            }}
          />
        ) : (
          <Botonera>
            {p.puedeTraer.map((n) => (
              <Boton
                key={n}
                tono={uno ? 'principal' : 'secundario'}
                onClick={() => {
                  contestar(traeCada(p, n));
                }}
              >
                {enLetra(n)} {unidadDeUso}
              </Boton>
            ))}
            <Boton
              tono={uno ? 'secundario' : 'texto'}
              onClick={() => {
                setAMano(true);
              }}
            >
              {unidadDeUso === 'ud' ? 'Otra cantidad' : 'Otro peso'}
            </Boton>
          </Botonera>
        )}
      </Tarjeta>
    );
  }

  const cantidad = p.cantidad ?? 0;
  const formatos = cantidad / factor;
  return (
    <Tarjeta papel={loDelPapel(p)}>
      <p>
        {nombre}: ¿llegan{' '}
        <strong>
          {pesoVariable || !Number.isInteger(formatos)
            ? `${enLetra(cantidad)} ${unidadDeUso}`
            : comoSePide(formatos, formato, factor, unidadDeUso)}
        </strong>
        ?
      </p>
      <p className="text-secundario text-texto-suave">
        {p.dudas
          .map((d) => POR_QUE[d])
          .filter(Boolean)
          .join(' ')}
      </p>
      <Botonera>
        <Boton
          tono="principal"
          onClick={() => {
            contestar(mirada(p));
          }}
        >
          Sí, está bien
        </Boton>
        <Boton
          tono="secundario"
          onClick={() => {
            setAMano(true);
          }}
        >
          Otra cantidad
        </Boton>
        {noApuntarlo}
      </Botonera>
    </Tarjeta>
  );
}

const DEL_PAPEL: Readonly<Record<Exclude<DudaDelPapel, 'suma'>, string>> = {
  sin_importes: 'El papel no trae importes: no se puede comprobar solo.',
  sin_total: 'No sale el total: puede faltar alguna línea.',
  faltan_hojas: 'El papel tiene más hojas: falta lo que traen.',
  iva: 'No se sabe si los precios llevan el IVA: no se cogen del papel.',
  no_es_un_albaran: 'No parece un albarán.',
  dos_papeles: 'Las hojas son de dos papeles distintos: súbelos por separado.',
};

function loQueDiceLaSuma(diferencia: number | null | undefined): string {
  if (diferencia === null || diferencia === undefined || diferencia === 0) {
    return 'Lo leído no suma lo mismo que el papel.';
  }
  const cuanto = conSimbolo(centimos(Math.abs(diferencia)));
  return `Lo leído suma ${cuanto} ${diferencia > 0 ? 'menos' : 'más'} que el papel.`;
}

export function RevisarLoLeido({
  leido,
  papelMirado,
  alMirarElPapel,
  porRevisar,
  proveedorId,
  alContestar,
  alQuitar,
}: {
  readonly leido: Pick<AlbaranLeido, 'suma' | 'diferenciaCentimos' | 'dudas'>;
  readonly papelMirado: boolean;
  readonly alMirarElPapel: () => void;
  readonly porRevisar: readonly PorRevisar[];
  readonly proveedorId: string;
  readonly alContestar: (p: PorRevisar) => void;
  readonly alQuitar: (clave: string) => void;
}) {
  const dudas = leido.dudas ?? [];
  const elPapel = dudas.length > 0 && !papelMirado;
  const quedan = porRevisar.length + (elPapel ? 1 : 0);

  return (
    <section aria-label="Lo leído" className="flex flex-col gap-e3">
      <h3 aria-live="polite" className="text-titulo font-semibold">
        {quedan === 0
          ? 'Todo claro'
          : quedan === 1
            ? 'Revisa este y listo'
            : `Revisa estos ${String(quedan)} y listo`}
      </h3>
      {leido.suma === 'cuadra' && (
        <p className="flex items-center gap-e2 rounded-grande bg-bien-suave p-e3 text-cuerpo">
          <IconoBien size={18} className="shrink-0 text-bien" />
          Lo leído suma lo mismo que el papel.
        </p>
      )}
      {quedan > 0 && (
        <ul className="flex flex-col gap-e3">
          {elPapel && (
            <Tarjeta>
              {dudas.map((d) => (
                <p key={d}>
                  {d === 'suma' ? loQueDiceLaSuma(leido.diferenciaCentimos) : DEL_PAPEL[d]}
                </p>
              ))}
              <p className="text-secundario text-texto-suave">
                Compara la lista con el papel: que estén todas y con sus cantidades.
              </p>
              <Botonera>
                <Boton tono="principal" onClick={alMirarElPapel}>
                  Ya lo he comparado
                </Boton>
              </Botonera>
            </Tarjeta>
          )}
          {porRevisar.map((p) => (
            <UnaDuda
              key={p.clave}
              p={p}
              proveedorId={proveedorId}
              alContestar={alContestar}
              alQuitar={() => {
                alQuitar(p.clave);
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
