import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoAnadir } from '@estook/iconos';
import {
  Boton,
  CAJA,
  DosisDeLasCopas,
  ErrorEnCristiano,
  Hoja,
  LaBaldosaDeLaSeccion,
  Segmentado,
  elTextoDeLasDosis,
  usarLasDosisDeLaCasa,
} from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import { comoSeVeLaSeccionDeLaCarta, type MiCarta, type UnaSeccion } from './contrato.ts';
import { elColorDelTipo } from './losTiposDeLaCarta.ts';
import {
  ETIQUETA_CORTA_PARA_HACIENDA,
  PARA_HACIENDA_DEL_TIPO,
  elParaHaciendaDelTipo,
  losDeSerieQueFaltan,
  type ParaHaciendaDelTipo,
  type TipoDeSerie,
} from './bebidasPorTipos.ts';

const OPCIONES_DE_HACIENDA = PARA_HACIENDA_DEL_TIPO.map((valor) => ({
  valor,
  texto: ETIQUETA_CORTA_PARA_HACIENDA[valor],
}));

type CuandoSale = 'con_la_comida' | 'al_final';

const OPCIONES_DE_CUANDO: readonly { readonly valor: CuandoSale; readonly texto: string }[] = [
  { valor: 'con_la_comida', texto: 'Con la comida' },
  { valor: 'al_final', texto: 'Al final' },
];

/**
 * **Tipos de bebida** (0185, maqueta 2, escena «Tipos de bebida»; 0190, la parte 2), en el «⋯» de
 * Bebidas.
 *
 *   · **Los del local**, cada uno con qué es para Hacienda y cuándo sale: se cambian con un toque, y
 *     sus bebidas lo heredan (salvo la que lo tenga elegido, como el carajillo).
 *   · **Los de serie que faltan** (Aguas, Refrescos… Licores y chupitos): se añaden con un toque. No se
 *     crean solos: una página vacía en el TPV no le sirve a nadie.
 *   · **Nuevo tipo** (Kombuchas, Sidras): su nombre y dos preguntas. Quién lo prepara, la barra, solo.
 *
 * Renombrarlo, su color, su icono, su orden o quitarlo: el lápiz de su tarjeta, como una sección.
 */
export function TiposDeBebida({
  bebidas,
  secciones,
  alCerrar,
}: {
  /** La parte de Bebidas: sus tipos (secciones) y sus bebidas. */
  readonly bebidas: MiCarta;
  /** Toda la carta: un tipo nuevo no puede llamarse como una sección de Comida. */
  readonly secciones: readonly UnaSeccion[];
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [nombre, setNombre] = useState('');
  const [hacienda, setHacienda] = useState<ParaHaciendaDelTipo>('bebida_refrescante');
  const [cuando, setCuando] = useState<CuandoSale>('con_la_comida');
  /** «Dosis de las copas · 50 ml» (0190, la parte 3): el pie de la maqueta. */
  const dosis = usarLasDosisDeLaCasa(cliente);
  const [cambiandoLasDosis, setCambiandoLasDosis] = useState(false);
  const faltan = losDeSerieQueFaltan(secciones);
  const nombreLimpio = nombre.trim();
  const yaExiste = secciones.some(
    (s) => s.nombre.trim().toLocaleLowerCase('es') === nombreLimpio.toLocaleLowerCase('es'),
  );

  async function hacer(nombreDelComando: string, entrada: Record<string, unknown>) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar(nombreDelComando, entrada);
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return false;
    }
    await refrescar();
    return true;
  }

  async function anadirDeSerie(tipo: TipoDeSerie) {
    await hacer('crear_seccion', {
      nombre: tipo.nombre,
      icono: tipo.icono,
      color: tipo.color,
      categoria_fiscal: tipo.paraHacienda,
      sale_al_final: tipo.saleAlFinal,
    });
  }

  async function anadirNuevo() {
    const hecho = await hacer('crear_seccion', {
      nombre: nombreLimpio,
      // De beber: así un tipo vacío ya sale en Bebidas (0190, la parte 1: una sección vacía va por
      // su dibujo). Se cambia con el lápiz.
      icono: cuando === 'al_final' ? 'coffee' : 'cup-soda',
      categoria_fiscal: hacienda,
      sale_al_final: cuando === 'al_final',
    });
    if (hecho) setNombre('');
  }

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo="Tipos de bebida"
      pie={
        <div className="flex flex-wrap justify-end gap-[10px]">
          <Boton
            tono="secundario"
            onClick={() => {
              setCambiandoLasDosis(true);
            }}
          >
            {elTextoDeLasDosis(dosis.datos)}
          </Boton>
          <Boton
            tono="principal"
            disabled={nombreLimpio === '' || yaExiste}
            cargando={ocupado}
            textoCargando="Añadiendo"
            onClick={() => void anadirNuevo()}
          >
            Añadir tipo
          </Boton>
        </div>
      }
    >
      <div className="flex flex-col gap-e4">
        {error !== null && <ErrorEnCristiano error={error} />}
        <ul aria-label="Tus tipos de bebida" className="flex flex-col">
          {bebidas.secciones.map((s) => (
            <UnTipo
              key={s.id}
              seccion={s}
              paraHacienda={elParaHaciendaDelTipo(
                s,
                bebidas.platos.filter((p) => p.seccionId === s.id),
              )}
              ocupado={ocupado}
              alCambiar={(cambio) => void hacer('cambiar_seccion', { seccion_id: s.id, ...cambio })}
            />
          ))}
        </ul>

        {faltan.length > 0 && (
          <div className="flex flex-col gap-e2">
            <span className="text-etiqueta font-semibold text-texto-suave">De serie</span>
            <div className="flex flex-wrap gap-e2">
              {faltan.map((t) => (
                <button
                  key={t.nombre}
                  type="button"
                  disabled={ocupado}
                  onClick={() => void anadirDeSerie(t)}
                  className="flex min-h-toque items-center gap-e2 rounded-redondo border border-dashed border-borde bg-superficie py-e1 pl-e1 pr-e3 text-secundario font-semibold"
                >
                  <LaBaldosaDeLaSeccion icono={t.icono} color={t.color} lado={26} />
                  <IconoAnadir size={14} aria-hidden />
                  {t.nombre}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Nuevo tipo: el nombre y dos preguntas, en su caja naranja, como en la maqueta. */}
        <section
          aria-label="Nuevo tipo"
          className="@container grid gap-e3 rounded-grande border-[1.5px] border-naranja bg-naranja/5 px-e4 py-e3"
        >
          <Pregunta texto="Nuevo tipo" htmlFor="nuevo-tipo-de-bebida">
            <input
              id="nuevo-tipo-de-bebida"
              placeholder="Kombuchas"
              value={nombre}
              maxLength={80}
              aria-invalid={yaExiste || undefined}
              className={`${CAJA} ${yaExiste ? 'border-mal' : ''}`}
              onChange={(evento) => {
                setNombre(evento.target.value);
              }}
            />
          </Pregunta>
          {yaExiste && <p className="text-secundario text-mal">Ya hay uno que se llama así.</p>}
          <Pregunta texto="Para Hacienda">
            <Segmentado
              etiqueta="Qué es para Hacienda"
              valor={hacienda}
              opciones={OPCIONES_DE_HACIENDA}
              alElegir={setHacienda}
            />
          </Pregunta>
          <Pregunta texto="¿Cuándo sale?">
            <Segmentado
              etiqueta="Cuándo sale"
              valor={cuando}
              opciones={OPCIONES_DE_CUANDO}
              alElegir={setCuando}
            />
          </Pregunta>
        </section>
        <p className="text-secundario text-texto-suave">
          Cada bebida hereda lo de su tipo. Si una es distinta, como el carajillo, se cambia en
          ella.
        </p>
        {cambiandoLasDosis && (
          <DosisDeLasCopas
            cliente={cliente}
            alCerrar={() => {
              setCambiandoLasDosis(false);
            }}
            alCambiadas={async () => {
              await Promise.all([dosis.otraVez(), refrescar()]);
            }}
          />
        )}
      </div>
    </Hoja>
  );
}

/** Una fila de «Nuevo tipo»: lo que se pregunta a la izquierda y la respuesta a la derecha. */
function Pregunta({
  texto,
  htmlFor,
  children,
}: {
  readonly texto: string;
  readonly htmlFor?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 items-center gap-e2 @min-[26rem]:grid-cols-[120px_minmax(0,1fr)]">
      {htmlFor === undefined ? (
        <span className="text-secundario font-bold text-texto-suave">{texto}</span>
      ) : (
        <label htmlFor={htmlFor} className="text-secundario font-bold text-texto-suave">
          {texto}
        </label>
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Lo que viene después al tocar la pastilla de Hacienda: Sin alcohol → Con azúcar → Con alcohol. */
function elSiguiente(paraHacienda: ParaHaciendaDelTipo | null): ParaHaciendaDelTipo {
  const donde = paraHacienda === null ? -1 : PARA_HACIENDA_DEL_TIPO.indexOf(paraHacienda);
  return (
    PARA_HACIENDA_DEL_TIPO[(donde + 1) % PARA_HACIENDA_DEL_TIPO.length] ?? 'bebida_refrescante'
  );
}

/**
 * Un tipo del local, en una fila como la maqueta: su dibujo, su nombre y dos pastillas, **qué es para
 * Hacienda** y **cuándo sale**. Cada pastilla se cambia con un toque (la de Hacienda pasa a la
 * siguiente; la de cuándo sale, a la otra).
 */
function UnTipo({
  seccion,
  paraHacienda,
  ocupado,
  alCambiar,
}: {
  readonly seccion: UnaSeccion;
  readonly paraHacienda: ParaHaciendaDelTipo | null;
  readonly ocupado: boolean;
  readonly alCambiar: (cambio: {
    readonly categoria_fiscal?: ParaHaciendaDelTipo;
    readonly sale_al_final?: boolean;
  }) => void;
}) {
  const seVe = comoSeVeLaSeccionDeLaCarta(seccion);
  const alFinal = seccion.saleAlFinal === true;
  const color = paraHacienda === null ? null : elColorDelTipo(paraHacienda);
  const dice = paraHacienda === null ? 'Sin decir' : ETIQUETA_CORTA_PARA_HACIENDA[paraHacienda];
  const siguiente = elSiguiente(paraHacienda);
  return (
    <li className="grid grid-cols-[34px_minmax(0,1fr)_auto_auto] items-center gap-e2 border-t border-borde py-e1 first:border-t-0">
      <LaBaldosaDeLaSeccion icono={seVe.icono} color={seVe.color} lado={34} />
      <b className="truncate text-cuerpo font-bold">{seccion.nombre}</b>
      <button
        type="button"
        disabled={ocupado}
        aria-label={`${seccion.nombre}, para Hacienda: ${dice}. Cambiar a ${ETIQUETA_CORTA_PARA_HACIENDA[siguiente]}`}
        title="Cambiar"
        onClick={() => {
          alCambiar({ categoria_fiscal: siguiente });
        }}
        className="flex min-h-toque items-center"
      >
        <span
          className="inline-flex h-6 items-center rounded-redondo px-e2 text-[11.5px] font-bold whitespace-nowrap"
          style={
            color === null
              ? undefined
              : { color, background: `color-mix(in srgb, ${color} 13%, transparent)` }
          }
        >
          {dice}
        </span>
      </button>
      <button
        type="button"
        disabled={ocupado}
        aria-label={`${seccion.nombre}, sale ${alFinal ? 'al final' : 'con la comida'}. Cambiar a ${alFinal ? 'con la comida' : 'al final'}`}
        title="Cambiar"
        onClick={() => {
          alCambiar({ sale_al_final: !alFinal });
        }}
        className="flex min-h-toque items-center"
      >
        <span
          className={`inline-flex h-6 items-center rounded-redondo px-e2 text-[11.5px] font-bold whitespace-nowrap ${alFinal ? 'bg-seccion-marron/15 text-seccion-marron' : 'bg-borde/40 text-texto-suave'}`}
        >
          {alFinal ? 'Al final' : 'Con la comida'}
        </span>
      </button>
    </li>
  );
}
