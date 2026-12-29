import { useState } from 'react';
import {
  DIAS_GRATIS_COMO_MUCHO,
  PLANES_CON_OFERTA,
  TIPOS_DE_CODIGO,
  centimos,
  comoCodigoDeVendedor,
  conSuDescuento,
  elCodigoQueSePropone,
  elPrecioEnLetra,
  laOfertaEnPalabras,
  loQueDescuentaElMes,
  porFraccion,
  porQueNoValeLaOferta,
  type Oferta,
  type PlanConOferta,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Avatar, Aviso, Boton, CAJA, ErrorEnCristiano, clases } from '@estook/ui';
import { IconoHecho } from '@estook/iconos';
import { Cabecera } from '../../armazon/Cabecera.tsx';
import { Carta, Elegir, Grupo, Volver, Flecha } from '../../armazon/piezas.tsx';
import { LO_QUE_OFRECE, elPlan, type VendedorEnLista } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { EN_BLANCO, laOfertaDelBorrador, type Borrador } from './borrador.ts';
import { CuantoEscalonado, CuantoFijo, CuantosDias, DiasGratisAntes, Plazo } from './Cuanto.tsx';
import { FilaDelTipo } from './piezas-de-la-oferta.tsx';

/**
 * Un código nuevo, por pasos (0245, 0247): de quién es, qué ofrece, cuánto y cómo se llama. **Desde la ficha
 * de un vendedor no se pregunta de quién es.** Al generarlo se abre con su QR.
 */

type Paso = 'De quién es' | 'Qué ofrece' | 'Cuánto' | 'El código';

export function CodigoNuevo({
  vendedores,
  de,
  alVolver,
  alGenerar,
}: {
  readonly vendedores: readonly VendedorEnLista[];
  /** El vendedor desde cuya ficha se entra. Nulo: desde «Todos los códigos». */
  readonly de: string | null;
  readonly alVolver: () => void;
  readonly alGenerar: (vendedorId: string, codigoId: string) => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [quien, setQuien] = useState(de);
  const [borrador, setBorrador] = useState<Borrador>(EN_BLANCO);
  const [paso, setPaso] = useState(0);
  const [nombre, setNombre] = useState<string | null>(null);
  const [unaVez, setUnaVez] = useState(false);
  const [seUsa, setSeUsa] = useState<number | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  const vendedor = vendedores.find((v) => v.id === quien);
  const pasos: readonly Paso[] = [
    ...(de === null ? (['De quién es'] as const) : []),
    'Qué ofrece',
    // Hasta que se elige qué ofrece, los pasos son todos: «sin descuento» no tiene cuánto.
    ...(borrador.tipo === 'sin' && paso > (de === null ? 1 : 0) ? [] : (['Cuánto'] as const)),
    'El código',
  ];
  const cual = pasos[paso] ?? 'Qué ofrece';
  const oferta = laOfertaDelBorrador(borrador);
  const noVale = porQueNoValeLaOferta(oferta);
  const usados = new Set(vendedores.flatMap((v) => v.codigos.map((c) => c.codigo)));
  const propuesto =
    vendedor === undefined
      ? ''
      : elCodigoQueSePropone(vendedor.nombre, oferta, (c) => usados.has(c));
  const codigo = nombre ?? propuesto;
  const queda = comoCodigoDeVendedor(codigo);
  const malEscrito =
    queda === null
      ? 'De 3 a 20 letras, números o guiones, sin tildes ni eñes.'
      : usados.has(queda)
        ? 'Ese código ya existe, o existió: cambia una letra.'
        : null;

  function ir(a: number) {
    setError(null);
    setPaso(a);
    window.scrollTo(0, 0);
  }

  async function generar() {
    if (vendedor === undefined || queda === null || enviando) return;
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ codigoId: string }>('admin_crear_un_codigo', {
      vendedor_id: vendedor.id,
      codigo: queda,
      ...oferta,
      una_vez: unaVez,
      se_usa_meses: seUsa,
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    await alGenerar(vendedor.id, respuesta.datos.codigoId);
  }

  const pila = vendedor?.nombre.split(' ')[0] ?? '';
  const atras = paso > 0 && (
    <Boton
      tono="secundario"
      onClick={() => {
        ir(paso - 1);
      }}
    >
      Atrás
    </Boton>
  );

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col">
      <Volver
        a={de === null ? 'Todos los códigos' : (vendedor?.nombre ?? 'Vendedores')}
        alVolver={alVolver}
      />
      <Cabecera titulo={vendedor === undefined ? 'Un código nuevo' : `Un código para ${pila}`} />
      <Pasos pasos={pasos} aqui={paso} alIr={ir} />

      <div className="flex flex-col gap-e4 min-[861px]:gap-[20px]">
        {cual === 'De quién es' && (
          <Carta titulo="De qué vendedor es">
            <ul className="divide-y divide-borde border-t border-borde">
              {vendedores
                .filter((v) => v.bajaEn === null)
                .map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuien(v.id);
                        setNombre(null);
                        ir(paso + 1);
                      }}
                      className="grid w-full grid-cols-[44px_minmax(0,1fr)_20px] items-center gap-e4 px-[18px] py-e4 text-left hover:bg-fondo min-[861px]:px-e5"
                    >
                      <Avatar nombre={v.nombre} tamano={44} />
                      <span className="truncate font-semibold">{v.nombre}</span>
                      <Flecha />
                    </button>
                  </li>
                ))}
            </ul>
          </Carta>
        )}

        {cual === 'Qué ofrece' && (
          <Carta campos titulo="Qué ofrece con este código">
            <div className="flex flex-col gap-[10px]">
              {TIPOS_DE_CODIGO.map((tipo) => (
                <FilaDelTipo
                  key={tipo}
                  tipo={tipo}
                  {...LO_QUE_OFRECE[tipo]}
                  alElegir={() => {
                    setBorrador((b) => ({ ...b, tipo, dias: tipo === 'dias' ? 30 : null }));
                    setNombre(null);
                    ir(paso + 1);
                  }}
                />
              ))}
            </div>
          </Carta>
        )}

        {cual === 'Cuánto' && (
          <>
            <Carta campos titulo={LO_QUE_OFRECE[borrador.tipo].nombre}>
              {borrador.tipo === 'dias' ? (
                <Grupo titulo="Cuántos días" nota={`Hasta ${String(DIAS_GRATIS_COMO_MUCHO)}.`}>
                  <CuantosDias borrador={borrador} alCambiar={setBorrador} />
                </Grupo>
              ) : (
                <>
                  {borrador.tipo === 'fijo' ? (
                    <CuantoFijo borrador={borrador} alCambiar={setBorrador} />
                  ) : (
                    <CuantoEscalonado borrador={borrador} alCambiar={setBorrador} />
                  )}
                  <DiasGratisAntes borrador={borrador} alCambiar={setBorrador} />
                </>
              )}
            </Carta>
            <LoQueSale oferta={oferta} />
            {noVale !== null && <Aviso tono="atencion" titulo={noVale} />}
          </>
        )}

        {cual === 'El código' && vendedor !== undefined && (
          <Carta
            campos
            titulo="El código"
            nota={`${laOfertaEnPalabras(oferta)}. Es de ${vendedor.nombre}.`}
          >
            <label className="flex flex-col gap-[6px] font-semibold">
              Cómo se llama
              <input
                value={codigo}
                maxLength={20}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={malEscrito !== null}
                onChange={(e) => {
                  setNombre(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                }}
                className={clases(CAJA, 'font-bold tracking-[0.04em]')}
              />
              <span
                role={malEscrito === null ? undefined : 'alert'}
                className={clases(
                  'text-secundario font-normal',
                  malEscrito === null ? 'text-texto-suave' : 'text-mal',
                )}
              >
                {malEscrito ?? 'Puedes cambiarlo. Letras, números y guiones.'}
              </span>
            </label>
            <div className="grid grid-cols-1 gap-[22px] min-[861px]:grid-cols-2 min-[861px]:gap-e4">
              <Grupo titulo="Cuántas veces vale">
                <Elegir
                  de="Cuántas veces vale"
                  opciones={[
                    { valor: 'sin', texto: 'Las que quiera' },
                    { valor: 'una', texto: 'Una sola' },
                  ]}
                  elegidas={[unaVez ? 'una' : 'sin']}
                  alElegir={(v) => {
                    setUnaVez(v === 'una');
                  }}
                />
              </Grupo>
              <Grupo titulo="Se puede usar durante">
                <Plazo
                  nombre="Durante cuántos meses se puede usar"
                  meses={seUsa}
                  sinFin="Sin límite"
                  alCambiar={setSeUsa}
                />
              </Grupo>
            </div>
          </Carta>
        )}

        {error !== null && <ErrorEnCristiano error={error} />}

        {cual !== 'De quién es' && (
          <div className="flex justify-between gap-e3 [&>:last-child:not(:first-child)]:ml-auto [&>:last-child:not(:first-child)]:min-w-[200px]">
            {atras}
            {cual === 'Cuánto' && (
              <Boton
                tono="principal"
                disabled={noVale !== null}
                onClick={() => {
                  ir(paso + 1);
                }}
              >
                Siguiente
              </Boton>
            )}
            {cual === 'El código' && (
              <Boton
                tono="principal"
                cargando={enviando}
                textoCargando="Un momento"
                disabled={malEscrito !== null}
                onClick={() => {
                  void generar();
                }}
              >
                Generar el código
              </Boton>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** En qué paso va: a los hechos se vuelve tocándolos. */
function Pasos({
  pasos,
  aqui,
  alIr,
}: {
  readonly pasos: readonly string[];
  readonly aqui: number;
  readonly alIr: (paso: number) => void;
}) {
  return (
    <ol className="my-e5 flex gap-e2">
      {pasos.map((nombre, i) => {
        const hecho = i < aqui;
        const suyo = i === aqui;
        return (
          <li key={nombre} className="flex-1 basis-0" aria-current={suyo ? 'step' : undefined}>
            <button
              type="button"
              disabled={!hecho}
              onClick={() => {
                alIr(i);
              }}
              className={clases(
                'flex h-full w-full flex-col items-start gap-[6px] border-b-4 pt-[10px] pb-e3 text-left text-secundario font-semibold min-[861px]:flex-row min-[861px]:items-center min-[861px]:gap-[10px] min-[861px]:text-cuerpo',
                suyo
                  ? 'border-naranja'
                  : hecho
                    ? 'border-[var(--relleno-bien)]'
                    : 'border-borde text-texto-suave',
              )}
            >
              <b
                aria-hidden
                className={clases(
                  'grid size-[28px] shrink-0 place-items-center rounded-redondo border text-secundario',
                  suyo
                    ? 'border-naranja bg-naranja text-sobre-naranja'
                    : hecho
                      ? 'border-transparent bg-bien-suave text-bien'
                      : 'border-borde-fuerte bg-superficie',
                )}
              >
                {hecho ? <IconoHecho size={15} /> : i + 1}
              </b>
              {nombre}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** Lo que paga el restaurante y lo que se le regala en su primer año, con el plan que se elija. */
function LoQueSale({ oferta }: { readonly oferta: Oferta }) {
  const [plan, setPlan] = useState<PlanConOferta>('pro');
  const { alMes } = elPlan(plan);
  let paga = 0;
  for (let mes = 1; mes <= 12; mes += 1) {
    paga += conSuDescuento(alMes, loQueDescuentaElMes(oferta.escalones, plan, mes));
  }
  const regalado = alMes * 12 - paga + porFraccion(centimos(alMes), (oferta.dias ?? 0) / 30);
  const cifras = [
    ['El restaurante paga', paga],
    ['Le regalamos', regalado],
  ] as const;
  return (
    <section className="flex flex-col gap-[14px] rounded-mayor bg-[var(--tinte-violeta)] px-[18px] py-[22px] min-[861px]:px-e5">
      <p className="flex flex-wrap items-center gap-x-[7px] gap-y-e2 font-semibold">
        <span className="inline-flex items-center gap-[7px]">
          Con un
          <select
            aria-label="Con qué plan"
            value={plan}
            onChange={(e) => {
              setPlan(e.target.value as PlanConOferta);
            }}
            className="min-h-[46px] rounded-medio border border-borde-fuerte bg-superficie px-[10px] font-bold"
          >
            {PLANES_CON_OFERTA.map((p) => (
              <option key={p} value={p}>
                {elPlan(p).nombre}
              </option>
            ))}
          </select>
        </span>
        <span>en sus 12 primeros meses de pago</span>
      </p>
      <dl className="grid grid-cols-1 sm:grid-cols-2">
        {cifras.map(([que, cuanto], i) => (
          <div
            key={que}
            className={clases(
              'flex items-center justify-between gap-e2 py-[9px] sm:flex-col sm:items-start sm:gap-[5px] sm:py-0',
              i > 0 &&
                'border-t border-[color-mix(in_srgb,var(--tinta-violeta)_26%,transparent)] sm:border-t-0 sm:border-l sm:pl-e4',
            )}
          >
            <dt className="text-secundario text-texto-suave">{que}</dt>
            <dd className="text-[18px] font-bold whitespace-nowrap tabular-nums">
              {elPrecioEnLetra(cuanto)} €
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
