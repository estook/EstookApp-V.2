import { useState, type ComponentType } from 'react';
import { Boton, Botones, ErrorEnCristiano, Hoja } from '@estook/ui';
import {
  IconoAgua,
  IconoAtencion,
  IconoBien,
  IconoCubiertos,
  IconoEtiqueta,
  IconoPan,
  IconoRefresco,
  IconoVino,
  type IconoProps,
} from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  TIPOS_PARA_HACIENDA,
  elTipoParaHacienda,
  laPreguntaDeLaDuda,
  type CategoriaFiscal,
  type LoQuePuedeSer,
} from '@estook/dominio';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import type { LosTiposParaHacienda, UnPlato } from './contrato.ts';
import { EL_COLOR, comoTipo, elColorDelTipo, losPorRevisar } from './losTiposDeLaCarta.ts';

/**
 * **Para Hacienda** (0185, maqueta `m29-el-iva-de-cada-plato.html`, escenas 1 a 3): qué es cada
 * plato, con su color y su icono, y lo que paga en el local y para llevar. Los porcentajes los
 * manda la API, del motor fiscal y el territorio del local: aquí no se escribe ninguno.
 */

const EL_ICONO: Readonly<Record<CategoriaFiscal, ComponentType<IconoProps>>> = {
  alimento: IconoCubiertos,
  alimento_basico: IconoPan,
  bebida_refrescante: IconoAgua,
  bebida_refrescante_azucarada: IconoRefresco,
  bebida_alcoholica: IconoVino,
  otros: IconoEtiqueta,
};

/** Lo que es «Comida», «Bebida» u «Otro artículo», con el icono de la maqueta. */
const LO_QUE_ES: readonly {
  readonly que: LoQuePuedeSer;
  readonly texto: string;
  readonly categoria: CategoriaFiscal;
}[] = [
  { que: 'comida', texto: 'Comida', categoria: 'alimento' },
  { que: 'bebida', texto: 'Bebida', categoria: 'bebida_refrescante' },
  { que: 'otro_articulo', texto: 'Otro artículo', categoria: 'otros' },
];

/** El icono del tipo sobre su color, suave. */
export function BaldosaDelTipo({
  categoria,
  lado = 40,
}: {
  readonly categoria: CategoriaFiscal;
  readonly lado?: number;
}) {
  const color = elColorDelTipo(categoria);
  const ElIcono = EL_ICONO[categoria];
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-medio"
      style={{
        width: lado,
        height: lado,
        color,
        background: `color-mix(in srgb, ${color} 14%, transparent)`,
      }}
    >
      <ElIcono size={lado / 2} strokeWidth={2.2} />
    </span>
  );
}

// ── ¿Qué es? ─────────────────────────────────────────────────────────────────

export function ElegirQueEs({
  que,
  alElegir,
}: {
  readonly que: LoQuePuedeSer;
  readonly alElegir: (que: LoQuePuedeSer) => void;
}) {
  return (
    <div className="flex flex-col gap-e2">
      <span className="text-secundario font-medium text-texto-suave" id="que-es-el-plato">
        ¿Qué es?
      </span>
      <div role="radiogroup" aria-labelledby="que-es-el-plato" className="grid grid-cols-3 gap-e2">
        {LO_QUE_ES.map((o) => {
          const elegido = o.que === que;
          return (
            <button
              key={o.que}
              type="button"
              role="radio"
              aria-checked={elegido}
              onClick={() => {
                alElegir(o.que);
              }}
              className={`flex flex-col items-center gap-e2 rounded-grande border-[1.5px] px-e2 pb-e2 pt-e3 text-cuerpo font-bold transition-colors ${
                elegido
                  ? 'border-naranja bg-naranja-suave shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-naranja)_18%,transparent)]'
                  : 'border-borde bg-superficie'
              }`}
            >
              <BaldosaDelTipo categoria={o.categoria} lado={42} />
              <span className="text-center leading-tight">{o.texto}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── La tarjeta: lo que es y lo que paga ──────────────────────────────────────

/**
 * Lo que es, «Propuesto por Estook» o elegido, y lo que paga **en tu local** y **para llevar y
 * reparto**. Si los dos son distintos, el segundo va en el color del tipo: es lo que cambia.
 */
export function TarjetaParaHacienda({
  categoria,
  propuestoPorque,
  tipos,
  alCambiar,
}: {
  readonly categoria: CategoriaFiscal;
  /** Lo que propone Estook y por qué; nulo si lo eligió alguien. */
  readonly propuestoPorque: string | null;
  readonly tipos: LosTiposParaHacienda | undefined;
  readonly alCambiar?: () => void;
}) {
  const tipo = elTipoParaHacienda(categoria);
  const suyos = tipos?.[categoria];
  const cambia =
    suyos !== undefined && suyos.paraLlevar !== null && suyos.paraLlevar !== suyos.enElLocal;
  return (
    <div className="flex flex-col gap-e3 rounded-grande border border-borde bg-fondo px-e4 py-e3">
      <div className="flex items-center gap-e3">
        <BaldosaDelTipo categoria={categoria} />
        <div className="flex min-w-0 flex-col">
          <span className="text-cuerpo font-bold leading-tight">{tipo.nombre}</span>
          {propuestoPorque === null ? (
            <span className="text-secundario text-texto-suave">Elegido por tu local</span>
          ) : (
            <span className="flex items-center gap-e1 text-etiqueta font-semibold text-bien">
              <IconoBien size={14} className="shrink-0" />
              Propuesto por Estook: {propuestoPorque.toLocaleLowerCase('es')}
            </span>
          )}
        </div>
        {alCambiar !== undefined && (
          <span className="ml-auto shrink-0">
            <Boton tono="texto" tamano="s" onClick={alCambiar}>
              Cambiar
            </Boton>
          </span>
        )}
      </div>
      {suyos !== undefined && (
        <div className="grid grid-cols-2 gap-e2">
          <ElTipo texto="En tu local" valor={suyos.enElLocal} color={null} />
          <ElTipo
            texto="Para llevar y reparto"
            valor={suyos.paraLlevar}
            color={cambia ? elColorDelTipo(categoria) : null}
          />
        </div>
      )}
    </div>
  );
}

function ElTipo({
  texto,
  valor,
  color,
}: {
  readonly texto: string;
  readonly valor: number | null;
  readonly color: string | null;
}) {
  return (
    <div className="flex items-baseline justify-between gap-e2 rounded-medio border border-borde bg-superficie px-e3 py-e2 text-etiqueta text-texto-suave">
      <span className="min-w-0 leading-tight">{texto}</span>
      <b
        className="shrink-0 text-[1.25rem] tabular-nums text-texto"
        style={color === null ? undefined : { color }}
      >
        {comoTipo(valor)}
      </b>
    </div>
  );
}

// ── Las seis opciones ────────────────────────────────────────────────────────

/**
 * **«¿Qué es para Hacienda?»**: los seis tipos con sus ejemplos y lo que paga cada uno en el local
 * y para llevar. Lo distinto, en ámbar. Va dentro de la hoja que la abre (sin hoja sobre hoja).
 */
export function LasSeisOpciones({
  elegida,
  tipos,
  alElegir,
}: {
  readonly elegida: CategoriaFiscal;
  readonly tipos: LosTiposParaHacienda | undefined;
  readonly alElegir: (categoria: CategoriaFiscal) => void;
}) {
  return (
    <div className="flex flex-col gap-e2 pt-e3">
      {tipos !== undefined && (
        <div
          aria-hidden="true"
          className="grid grid-cols-[1fr_3.4rem_3.4rem] gap-e1 pl-[4.1rem] pr-e3 text-center text-[0.72rem] font-bold leading-tight text-texto-tenue"
        >
          <span />
          <span>En tu local</span>
          <span>Para llevar</span>
        </div>
      )}
      <div role="radiogroup" aria-label="Qué es para Hacienda" className="flex flex-col gap-e2">
        {TIPOS_PARA_HACIENDA.map((tipo) => {
          const si = tipo.categoria === elegida;
          const suyos = tipos?.[tipo.categoria];
          const distinto = (valor: number | null | undefined) =>
            valor !== null && valor !== undefined && valor !== tipos?.alimento.enElLocal;
          return (
            <button
              key={tipo.categoria}
              type="button"
              role="radio"
              aria-checked={si}
              onClick={() => {
                alElegir(tipo.categoria);
              }}
              className={`grid grid-cols-[2.5rem_1fr_auto] items-center gap-e3 rounded-grande border-[1.5px] px-e3 py-e2 text-left ${
                si ? 'border-naranja bg-naranja-suave' : 'border-borde bg-superficie'
              }`}
            >
              <BaldosaDelTipo categoria={tipo.categoria} />
              <span className="flex min-w-0 flex-col">
                <span className="text-cuerpo font-bold leading-tight">{tipo.nombre}</span>
                <span className="text-etiqueta leading-snug text-texto-tenue">{tipo.ejemplos}</span>
              </span>
              {suyos !== undefined && (
                <span className="grid grid-cols-[3.4rem_3.4rem] gap-e1 text-center">
                  {[suyos.enElLocal, suyos.paraLlevar].map((valor, i) => (
                    <span
                      key={i}
                      className={`rounded-medio py-[3px] text-cuerpo font-extrabold tabular-nums ${
                        distinto(valor) ? 'bg-atencion-suave text-atencion' : 'bg-fondo'
                      }`}
                    >
                      {comoTipo(valor)}
                    </span>
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="px-e1 pt-e1 text-secundario text-texto-suave">
        En tu local todo va al mismo tipo, porque es un servicio de restauración. Para llevar, Uber
        Eats y Glovo, cada cosa va a su tipo.
      </p>
    </div>
  );
}

// ── Por revisar ──────────────────────────────────────────────────────────────

/** El aviso ámbar de arriba de la carta: «3 por revisar para Hacienda». */
export function AvisoPorRevisar({
  cuantos,
  alRevisar,
}: {
  readonly cuantos: number;
  readonly alRevisar: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-e3 rounded-grande border border-atencion/25 bg-atencion-suave px-e4 py-e3"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-medio bg-atencion/15 text-atencion">
        <IconoAtencion size={20} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-cuerpo font-bold text-atencion">
          {cuantos} por revisar para Hacienda
        </span>
        <span className="text-secundario text-texto-suave">
          Estook no sabe seguro qué {cuantos === 1 ? 'es' : 'son'}. Un toque cada uno.
        </span>
      </div>
      <span className="ml-auto shrink-0">
        <Boton tono="secundario" tamano="s" onClick={alRevisar}>
          Revisar
        </Boton>
      </span>
    </div>
  );
}

/**
 * **«Por revisar»**: cada plato dudoso con su pregunta y dos botones, con lo que paga para llevar.
 * Un toque lo guarda. Debajo, lo que ya está, contado por tipos.
 */
export function HojaPorRevisar({
  platos,
  tipos,
  alCerrar,
}: {
  readonly platos: readonly UnPlato[];
  readonly tipos: LosTiposParaHacienda | undefined;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const [guardando, setGuardando] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const porRevisar = losPorRevisar(platos);
  const resto = platos.filter(
    (p) => p.activo && p.paraHacienda !== undefined && p.paraHacienda.dudaCon === null,
  );

  async function decir(platoId: string, categoria: CategoriaFiscal) {
    setGuardando(platoId);
    setError(null);
    const respuesta = await cliente.ejecutar('decir_que_es_el_plato', {
      plato_id: platoId,
      categoria_fiscal: categoria,
    });
    setGuardando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
  }

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo="Por revisar"
      pie={
        <Botones>
          <Boton tono="principal" onClick={alCerrar}>
            Hecho
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e3 pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        {porRevisar.length === 0 && (
          <p aria-live="polite" className="text-cuerpo font-semibold text-bien">
            Todo revisado.
          </p>
        )}
        {porRevisar.map((plato) => {
          const que = plato.paraHacienda;
          if (que === undefined || que.dudaCon === null) return null;
          const duda = laPreguntaDeLaDuda(que.categoria, que.dudaCon);
          return (
            <section
              key={plato.id}
              aria-label={plato.nombre}
              className="flex flex-col gap-e3 rounded-grande border border-borde px-e4 py-e3"
            >
              <div className="flex items-center gap-e3">
                <BaldosaDelTipo categoria={que.categoria} />
                <div className="flex min-w-0 flex-col">
                  <span className="text-cuerpo font-bold">{plato.nombre}</span>
                  <span className="text-secundario text-texto-suave">
                    {duda.pregunta === '¿Qué es?' && que.porque !== null
                      ? `${que.porque}. ¿Qué es?`
                      : duda.pregunta}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-e2">
                {duda.opciones.map((o) => (
                  <button
                    key={o.categoria}
                    type="button"
                    disabled={guardando !== null}
                    aria-label={
                      tipos === undefined
                        ? o.texto
                        : `${o.texto}, ${comoTipo(tipos[o.categoria].paraLlevar)} para llevar`
                    }
                    onClick={() => {
                      void decir(plato.id, o.categoria);
                    }}
                    className="flex min-h-toque items-center justify-center gap-e2 rounded-medio border-[1.5px] border-borde bg-superficie px-e2 py-e1 text-secundario font-bold disabled:opacity-60"
                  >
                    {o.texto}
                    {tipos !== undefined && (
                      <em className="not-italic font-extrabold tabular-nums opacity-75">
                        {comoTipo(tipos[o.categoria].paraLlevar)}
                      </em>
                    )}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        {porRevisar.length > 0 && tipos !== undefined && (
          <p className="text-secundario text-texto-suave">
            El IVA de los botones es el de para llevar. En tu local, todo a{' '}
            {comoTipo(tipos.alimento.enElLocal)}.
          </p>
        )}
        {resto.length > 0 && (
          <div className="flex flex-col gap-e2">
            <span className="text-secundario font-medium text-texto-suave">El resto ya está</span>
            <div className="flex flex-wrap gap-e2">
              {TIPOS_PARA_HACIENDA.map((tipo) => {
                const cuantos = resto.filter(
                  (p) => p.paraHacienda?.categoria === tipo.categoria,
                ).length;
                if (cuantos === 0) return null;
                const color = EL_COLOR[tipo.color];
                return (
                  <span
                    key={tipo.categoria}
                    className="inline-flex h-7 items-center gap-e1 whitespace-nowrap rounded-redondo px-e3 text-etiqueta font-bold"
                    style={{
                      color,
                      background: `color-mix(in srgb, ${color} 14%, transparent)`,
                    }}
                  >
                    {cuantos} · {tipo.nombre.toLocaleLowerCase('es')}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Hoja>
  );
}

// ── En la ficha del plato ────────────────────────────────────────────────────

/**
 * **Para Hacienda, en la ficha** (0185): la tarjeta, con «Cambiar» si se puede editar; si está por
 * revisar, su pregunta y sus dos botones. Guarda al momento, como «Por revisar».
 */
export function ParaHaciendaDelPlato({
  plato,
  tipos,
  puedeCambiar,
  alHecho,
}: {
  readonly plato: UnPlato;
  readonly tipos: LosTiposParaHacienda | undefined;
  readonly puedeCambiar: boolean;
  readonly alHecho?: (frase: string) => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const [eligiendo, setEligiendo] = useState<CategoriaFiscal | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const que = plato.paraHacienda;
  if (que === undefined) return null;

  async function decir(categoria: CategoriaFiscal) {
    setGuardando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('decir_que_es_el_plato', {
      plato_id: plato.id,
      categoria_fiscal: categoria,
    });
    setGuardando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setEligiendo(null);
    alHecho?.('Guardado');
    await refrescar();
  }

  const duda =
    que.dudaCon !== null && puedeCambiar ? laPreguntaDeLaDuda(que.categoria, que.dudaCon) : null;

  return (
    <section aria-label="Para Hacienda" className="flex flex-col gap-e2">
      <h3 className="text-secundario font-semibold text-texto-suave">Para Hacienda</h3>
      {error !== null && <ErrorEnCristiano error={error} />}
      {eligiendo === null ? (
        <TarjetaParaHacienda
          categoria={que.categoria}
          propuestoPorque={que.elegida ? null : que.porque}
          tipos={tipos}
          {...(puedeCambiar
            ? {
                alCambiar: () => {
                  setEligiendo(que.categoria);
                },
              }
            : {})}
        />
      ) : (
        <>
          <LasSeisOpciones elegida={eligiendo} tipos={tipos} alElegir={setEligiendo} />
          <Botones>
            <Boton
              tono="secundario"
              onClick={() => {
                setEligiendo(null);
              }}
            >
              Dejarlo
            </Boton>
            <Boton
              tono="principal"
              cargando={guardando}
              textoCargando="Guardando"
              onClick={() => {
                void decir(eligiendo);
              }}
            >
              Elegir
            </Boton>
          </Botones>
        </>
      )}
      {duda !== null && eligiendo === null && (
        <div className="flex flex-col gap-e2 rounded-grande border border-atencion/25 bg-atencion-suave p-e3">
          <span className="text-secundario font-semibold text-atencion">
            Por revisar: {duda.pregunta}
          </span>
          <div className="grid grid-cols-2 gap-e2">
            {duda.opciones.map((o) => (
              <button
                key={o.categoria}
                type="button"
                disabled={guardando}
                aria-label={
                  tipos === undefined
                    ? o.texto
                    : `${o.texto}, ${comoTipo(tipos[o.categoria].paraLlevar)} para llevar`
                }
                onClick={() => {
                  void decir(o.categoria);
                }}
                className="flex min-h-toque items-center justify-center gap-e2 rounded-medio border-[1.5px] border-borde bg-superficie px-e2 py-e1 text-secundario font-bold disabled:opacity-60"
              >
                {o.texto}
                {tipos !== undefined && (
                  <em className="not-italic font-extrabold tabular-nums opacity-75">
                    {comoTipo(tipos[o.categoria].paraLlevar)}
                  </em>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
