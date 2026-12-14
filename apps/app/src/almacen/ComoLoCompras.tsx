import { useState, type ComponentType } from 'react';
import {
  BULTOS,
  ENVASES,
  enPlural,
  presentacionDe,
  type ComoSeCompra,
  type ModoDeCompra,
  type UnidadDelContenido,
} from '@estook/dominio';
import { Campo, Interruptor, Selector, clases } from '@estook/ui';
import { IconoAgua, IconoAlmacen, IconoCarne, type IconoProps } from '@estook/iconos';
import { Cuantos } from '../compras/Comun.tsx';
import { DosOpciones } from './DosOpciones.tsx';

/**
 * «¿Cómo lo compras?» · tres respuestas, y la cuenta hecha (M7, repaso).
 *
 * «Si compran fruta, por kilo; leche, por litro; el queso azul viene en envases
 *  de 250 g. Que el hostelero elija lo que más le valga, rápido y lógico, que no
 *  cueste entenderlo. No explicándolo con texto sino con un buen diseño.»
 *
 * Por eso son **tres tarjetas** con su ejemplo debajo, y según la que se toque,
 * las dos o tres preguntas que tocan —ni una más— y una línea con lo que se va a
 * guardar: «Caja de 6 paquetes de 250 g · 1,5 kg en total». Lo que no se pregunta
 * lo decide `presentacionDe`, en el dominio: en qué se cuenta, cuánto trae lo que
 * se compra y cómo se llama.
 *
 * Con género ya apuntado, **la forma no se cambia** —el libro está en esa
 * unidad— y se dice, en vez de dejar tocar algo que el servidor va a rechazar.
 */
const MODOS: readonly { valor: ModoDeCompra; titulo: string; ejemplo: string }[] = [
  { valor: 'peso', titulo: 'Por peso', ejemplo: 'Fruta, carne, pescado' },
  { valor: 'volumen', titulo: 'Por litros', ejemplo: 'Aceite, leche a granel' },
  { valor: 'unidades', titulo: 'Por unidades', ejemplo: 'Paquetes, latas, botellas, huevos' },
];

function numero(escrito: string): number | null {
  const limpio = escrito.trim().replace(',', '.');
  if (limpio === '') return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function comoTexto(n: number | null): string {
  return n === null ? '' : String(n).replace('.', ',');
}

/** En el alta por pasos (0185, maqueta 4): cada forma, con su icono y lo que se compra así. */
const MODOS_EN_PASOS: readonly {
  valor: ModoDeCompra;
  titulo: string;
  ejemplo: string;
  Icono: ComponentType<IconoProps>;
}[] = [
  { valor: 'peso', titulo: 'Por peso', ejemplo: 'Carne, fruta, pescado', Icono: IconoCarne },
  { valor: 'volumen', titulo: 'Por litros', ejemplo: 'Barril, aceite, leche', Icono: IconoAgua },
  {
    valor: 'unidades',
    titulo: 'Por unidades',
    ejemplo: 'Latas, botellas, huevos',
    Icono: IconoAlmacen,
  },
];

export function ComoLoCompras({
  valor,
  alCambiar,
  formaFija = false,
  enPasos = false,
}: {
  readonly valor: ComoSeCompra;
  readonly alCambiar: (como: ComoSeCompra) => void;
  /** Con género apuntado: la forma de contar no se toca. */
  readonly formaFija?: boolean;
  /**
   * **Como en el alta por pasos** (0185, maqueta 4): las tres tarjetas con su icono y «Cómo viene»
   * en una línea. Pregunta lo mismo que la forma de la ficha: solo se ordena distinto.
   */
  readonly enPasos?: boolean;
}) {
  // Lo escrito se guarda como texto mientras se escribe: «0,» no es un número
  // todavía, y convertirlo a cada tecla borraría la coma.
  const [porBulto, setPorBulto] = useState(comoTexto(valor.porBulto));
  const [contenido, setContenido] = useState(comoTexto(valor.contenido?.cantidad ?? null));
  // La medida se recuerda aparte: elegir «ml» antes de escribir la cifra no
  // puede volver a «g» porque todavía no haya cifra.
  const [medida, setMedida] = useState<UnidadDelContenido>(valor.contenido?.unidad ?? 'g');

  const presentacion = presentacionDe(valor);
  const grande = valor.modo === 'volumen' ? 'l' : 'kg';

  function elegirModo(modo: ModoDeCompra) {
    if (formaFija || modo === valor.modo) return;
    setPorBulto(modo === 'unidades' ? '1' : '');
    setContenido('');
    alCambiar({
      modo,
      unidad: modo === 'peso' ? 'kg' : modo === 'volumen' ? 'l' : 'ud',
      porBulto: modo === 'unidades' ? 1 : null,
      envase: modo === 'unidades' ? 'Unidad' : modo === 'volumen' ? 'Garrafa' : 'Caja',
      contenido: null,
    });
  }

  if (enPasos) {
    return (
      <EnPasos
        valor={valor}
        alCambiar={alCambiar}
        elegirModo={elegirModo}
        porBulto={porBulto}
        setPorBulto={setPorBulto}
        contenido={contenido}
        setContenido={setContenido}
        medida={medida}
        setMedida={setMedida}
        grande={grande}
      />
    );
  }

  return (
    <div className="flex flex-col gap-e3">
      <div>
        <p id="como-lo-compras" className="text-secundario font-medium text-texto-suave">
          ¿Cómo lo compras?
        </p>
        <div
          role="radiogroup"
          aria-labelledby="como-lo-compras"
          className="mt-e2 grid gap-e2 sm:grid-cols-3"
        >
          {MODOS.map((modo) => {
            const puesta = modo.valor === valor.modo;
            return (
              <button
                key={modo.valor}
                type="button"
                role="radio"
                aria-checked={puesta}
                disabled={formaFija && !puesta}
                onClick={() => {
                  elegirModo(modo.valor);
                }}
                className={clases(
                  'flex min-h-toque flex-col items-start gap-e1 rounded-medio border p-e3 text-left',
                  puesta
                    ? 'border-naranja bg-naranja-suave'
                    : 'border-borde-fuerte bg-superficie hover:bg-fondo disabled:opacity-40',
                )}
              >
                <span className="text-cuerpo font-semibold">{modo.titulo}</span>
                <span className="text-secundario text-texto-suave">{modo.ejemplo}</span>
              </button>
            );
          })}
        </div>
        {formaFija && (
          <p className="mt-e2 text-secundario text-texto-suave">
            Ya tiene género apuntado en {valor.unidad}: se sigue contando igual. Lo que sí se cambia
            es cómo te lo traen.
          </p>
        )}
      </div>

      {valor.modo === 'unidades' ? (
        <>
          <div className="grid gap-e3 sm:grid-cols-2">
            <Selector
              etiqueta="Cómo viene cada una"
              opciones={ENVASES.map((e) => ({
                valor: e,
                texto: e === 'Unidad' ? 'Unidad suelta' : e,
              }))}
              value={valor.envase}
              onChange={(e) => {
                alCambiar({ ...valor, envase: e.currentTarget.value });
              }}
            />
            <div className="grid grid-cols-[1fr_auto] items-end gap-e2">
              <Campo
                etiqueta="Qué trae cada una"
                tipo="numero"
                ayuda="Opcional: 250 g, 1 l. Así sé a cuánto sale el kilo."
                value={contenido}
                onChange={(e) => {
                  const escrito = e.currentTarget.value;
                  setContenido(escrito);
                  const n = numero(escrito);
                  alCambiar({
                    ...valor,
                    contenido: n === null ? null : { cantidad: n, unidad: medida },
                  });
                }}
              />
              <Selector
                etiqueta="Medida"
                opciones={(['g', 'kg', 'ml', 'l'] as const).map((u) => ({ valor: u, texto: u }))}
                value={medida}
                onChange={(e) => {
                  const unidad = e.currentTarget.value as UnidadDelContenido;
                  setMedida(unidad);
                  const n = numero(contenido);
                  alCambiar({ ...valor, contenido: n === null ? null : { cantidad: n, unidad } });
                }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-e1">
            <span className="text-secundario font-medium text-texto-suave">
              Cuántas vienen en cada caja
            </span>
            <Cuantos
              etiqueta="Cuántas vienen en cada caja"
              valor={valor.porBulto ?? 1}
              detras={
                (valor.porBulto ?? 1) <= 1
                  ? 'de una en una'
                  : enPlural(valor.envase === 'Unidad' ? 'Unidad' : valor.envase)
              }
              alCambiar={(n) => {
                alCambiar({ ...valor, porBulto: Math.max(1, Math.trunc(n)) });
              }}
            />
          </div>
        </>
      ) : (
        <>
          <Interruptor
            etiqueta={
              valor.modo === 'peso'
                ? 'Viene en cajas o sacos de un peso fijo'
                : 'Viene en garrafas o bidones de un tamaño fijo'
            }
            puesto={valor.porBulto !== null}
            alCambiar={(puesto) => {
              if (!puesto) {
                // Lo escrito se queda: volver a encenderlo lo recupera.
                alCambiar({ ...valor, porBulto: null });
                return;
              }
              const n = numero(porBulto) ?? 5;
              setPorBulto(comoTexto(n));
              alCambiar({ ...valor, porBulto: n });
            }}
          />
          {valor.porBulto !== null && (
            <div className="grid gap-e3 sm:grid-cols-2">
              <Selector
                etiqueta="Cómo viene"
                opciones={BULTOS.map((b) => ({ valor: b, texto: b }))}
                value={valor.envase}
                onChange={(e) => {
                  alCambiar({ ...valor, envase: e.currentTarget.value });
                }}
              />
              <Campo
                etiqueta={`Cuánto trae cada ${valor.envase.toLowerCase()}`}
                tipo="numero"
                detras={grande}
                value={porBulto}
                onChange={(e) => {
                  const escrito = e.currentTarget.value;
                  setPorBulto(escrito);
                  const n = numero(escrito);
                  if (n !== null) alCambiar({ ...valor, porBulto: n });
                }}
              />
            </div>
          )}
        </>
      )}

      <p aria-live="polite" className="rounded-medio bg-fondo px-e3 py-e2 text-cuerpo">
        {presentacion.resumen}
      </p>
    </div>
  );
}

const CAJA_EN_PASOS =
  'min-h-[44px] w-full min-w-0 rounded-medio border border-borde-fuerte bg-superficie px-e3 text-cuerpo';

function EnPasos({
  valor,
  alCambiar,
  elegirModo,
  porBulto,
  setPorBulto,
  contenido,
  setContenido,
  medida,
  setMedida,
  grande,
}: {
  readonly valor: ComoSeCompra;
  readonly alCambiar: (como: ComoSeCompra) => void;
  readonly elegirModo: (modo: ModoDeCompra) => void;
  readonly porBulto: string;
  readonly setPorBulto: (texto: string) => void;
  readonly contenido: string;
  readonly setContenido: (texto: string) => void;
  readonly medida: UnidadDelContenido;
  readonly setMedida: (medida: UnidadDelContenido) => void;
  readonly grande: 'kg' | 'l';
}) {
  return (
    <div className="flex flex-col gap-e4">
      <div role="radiogroup" aria-label="¿Cómo lo compras?" className="grid grid-cols-3 gap-e2">
        {MODOS_EN_PASOS.map((modo) => {
          const puesta = modo.valor === valor.modo;
          return (
            <button
              key={modo.valor}
              type="button"
              role="radio"
              aria-checked={puesta}
              onClick={() => {
                elegirModo(modo.valor);
              }}
              className={clases(
                'flex min-w-0 flex-col items-start gap-[3px] rounded-grande border-[1.5px] p-e3 text-left',
                puesta
                  ? 'border-naranja bg-naranja-suave shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-naranja)_18%,transparent)]'
                  : 'border-borde-fuerte bg-superficie hover:bg-fondo',
              )}
            >
              <modo.Icono
                size={20}
                aria-hidden
                className={clases('mb-e1', puesta ? 'text-naranja' : 'text-texto-suave')}
              />
              <span className="text-cuerpo font-bold leading-tight">{modo.titulo}</span>
              <span className="text-etiqueta leading-snug text-texto-tenue">{modo.ejemplo}</span>
            </button>
          );
        })}
      </div>

      <div>
        <p className="mb-e2 text-secundario font-bold text-texto-suave">Cómo viene</p>
        {valor.modo === 'unidades' ? (
          <PorUnidades
            valor={valor}
            alCambiar={alCambiar}
            contenido={contenido}
            setContenido={setContenido}
            medida={medida}
            setMedida={setMedida}
          />
        ) : (
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-e2 sm:grid-cols-[auto_minmax(0,1fr)_5.5rem_4rem]">
            <DosOpciones
              etiqueta="Suelto o en envase"
              opciones={[
                { valor: false, texto: 'Suelto' },
                { valor: true, texto: 'En envase' },
              ]}
              valor={valor.porBulto !== null}
              alElegir={(enEnvase) => {
                if (!enEnvase) {
                  // Lo escrito se queda: volver a «En envase» lo recupera.
                  alCambiar({ ...valor, porBulto: null });
                  return;
                }
                const n = numero(porBulto) ?? 5;
                setPorBulto(comoTexto(n));
                alCambiar({ ...valor, porBulto: n });
              }}
            />
            {valor.porBulto === null ? (
              <span className="text-secundario text-texto-suave">
                {valor.modo === 'peso' ? 'A tanto el kilo' : 'A tanto el litro'}
              </span>
            ) : (
              <>
                <select
                  aria-label="Cómo viene"
                  value={valor.envase}
                  onChange={(e) => {
                    alCambiar({ ...valor, envase: e.currentTarget.value });
                  }}
                  className={CAJA_EN_PASOS}
                >
                  {BULTOS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <input
                  aria-label={`Cuánto trae cada ${valor.envase.toLowerCase()}`}
                  inputMode="decimal"
                  value={porBulto}
                  onChange={(e) => {
                    const escrito = e.currentTarget.value;
                    setPorBulto(escrito);
                    const n = numero(escrito);
                    if (n !== null) alCambiar({ ...valor, porBulto: n });
                  }}
                  className={clases(CAJA_EN_PASOS, 'text-right tabular-nums')}
                />
                <span className="flex min-h-[44px] items-center justify-center rounded-medio border border-borde-fuerte bg-superficie text-cuerpo">
                  {grande}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * **Por unidades, como las de peso y litros** (Richi, 14-dic, 0187): «Sueltas | En caja» y, en caja,
 * cuántas trae. Antes, elegir «Suelta» dejaba al lado «g, kg, ml, l», como si una barra de pan se
 * pesara: lo que trae cada una solo se pregunta de entrada si es un envase (una lata, un tarro, una
 * bandeja); una unidad o una pieza lo tiene plegado, por si se quiere (para saber a cuánto sale el
 * kilo, o cocinar en gramos). Lo que se guarda es lo de siempre (`presentacionDe`).
 */
function PorUnidades({
  valor,
  alCambiar,
  contenido,
  setContenido,
  medida,
  setMedida,
}: {
  readonly valor: ComoSeCompra;
  readonly alCambiar: (como: ComoSeCompra) => void;
  readonly contenido: string;
  readonly setContenido: (texto: string) => void;
  readonly medida: UnidadDelContenido;
  readonly setMedida: (medida: UnidadDelContenido) => void;
}) {
  const porCaja = Math.max(1, Math.trunc(valor.porBulto ?? 1));
  const enCaja = porCaja > 1;
  // Las de cada caja se recuerdan: «Sueltas» y otra vez «En caja» no vuelve a empezar.
  const [lasDeLaCaja, setLasDeLaCaja] = useState(enCaja ? porCaja : 6);
  const esEnvase = valor.envase !== 'Unidad' && valor.envase !== 'Pieza';
  const [desplegado, setDesplegado] = useState(false);
  const conContenido = esEnvase || desplegado || valor.contenido !== null;
  return (
    <div className="flex flex-col gap-e3">
      <div className="flex flex-wrap items-center gap-e3">
        <DosOpciones
          etiqueta="Sueltas o en caja"
          opciones={[
            { valor: false, texto: 'Sueltas' },
            { valor: true, texto: 'En caja' },
          ]}
          valor={enCaja}
          alElegir={(caja) => {
            alCambiar({ ...valor, porBulto: caja ? lasDeLaCaja : 1 });
          }}
        />
        {enCaja ? (
          <Cuantos
            etiqueta="Cuántas vienen en cada caja"
            valor={porCaja}
            detras={enPlural(valor.envase)}
            alCambiar={(n) => {
              const cuantas = Math.max(2, Math.trunc(n));
              setLasDeLaCaja(cuantas);
              alCambiar({ ...valor, porBulto: cuantas });
            }}
          />
        ) : (
          <span className="text-secundario text-texto-suave">De una en una</span>
        )}
      </div>
      <div
        className={clases(
          'grid items-center gap-e2',
          conContenido
            ? 'grid-cols-[minmax(0,1fr)_5.5rem_4.5rem]'
            : 'grid-cols-[minmax(0,1fr)_auto]',
        )}
      >
        <select
          aria-label="Cómo viene cada una"
          value={valor.envase}
          onChange={(e) => {
            alCambiar({ ...valor, envase: e.currentTarget.value });
          }}
          className={CAJA_EN_PASOS}
        >
          {ENVASES.map((e) => (
            <option key={e} value={e}>
              {e === 'Unidad' ? 'Unidad suelta' : e}
            </option>
          ))}
        </select>
        {conContenido ? (
          <>
            <input
              aria-label="Qué trae cada una"
              inputMode="decimal"
              placeholder="Opcional"
              value={contenido}
              onChange={(e) => {
                const escrito = e.currentTarget.value;
                setContenido(escrito);
                const n = numero(escrito);
                alCambiar({
                  ...valor,
                  contenido: n === null ? null : { cantidad: n, unidad: medida },
                });
              }}
              className={clases(CAJA_EN_PASOS, 'text-right tabular-nums placeholder:text-etiqueta')}
            />
            <select
              aria-label="Medida"
              value={medida}
              onChange={(e) => {
                const unidad = e.currentTarget.value as UnidadDelContenido;
                setMedida(unidad);
                const n = numero(contenido);
                alCambiar({ ...valor, contenido: n === null ? null : { cantidad: n, unidad } });
              }}
              className={CAJA_EN_PASOS}
            >
              {(['g', 'kg', 'ml', 'l'] as const).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDesplegado(true);
            }}
            className="min-h-[44px] rounded-medio px-e2 text-secundario font-bold text-texto-suave underline underline-offset-4"
          >
            + Peso de cada una · opcional
          </button>
        )}
      </div>
      {/* Por unidades, la cuenta del envase: «Caja de 6 tarros de 250 g · 1,5 kg en total». */}
      <p aria-live="polite" className="text-secundario text-texto-suave">
        {presentacionDe(valor).resumen}
      </p>
    </div>
  );
}
