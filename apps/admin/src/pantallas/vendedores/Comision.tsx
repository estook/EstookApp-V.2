import { useState } from 'react';
import {
  MES_DEL_PAGO_INICIAL_COMO_MUCHO,
  PAGO_INICIAL_COMO_MUCHO,
  PLANES_CON_OFERTA,
  TIPOS_DE_COMISION,
  centimos,
  conSimbolo,
  cuandoSeRecupera,
  desdeEuros,
  porQueNoValeLaComision,
  siVendeAlMes,
  type Comision,
  type PagoInicial,
  type PlanConOferta,
  type TipoDeComision,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Boton, ErrorEnCristiano, clases } from '@estook/ui';
import { Cabecera } from '../../armazon/Cabecera.tsx';
import { Carta, Casilla, ConInterruptor, Grupo, Volver } from '../../armazon/piezas.tsx';
import { COMO_COBRA, elPlan, type VendedorEnLista } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import {
  elBorradorDe,
  laComisionDelBorrador,
  type BorradorDeComision,
} from './borrador-de-la-comision.ts';
import { SU_PARTE } from './borrador.ts';
import { SuContrato, type ContratoElegido } from './Contrato.tsx';
import { CuantoEscalonado, CuantoFijo } from './Cuanto.tsx';
import { Pasos } from './Pasos.tsx';
import { FilaDelTipo } from './piezas-de-la-oferta.tsx';

/** Cómo cobra un vendedor y cuánto (0245, 0248): lo mismo al darlo de alta que al cambiarle la comisión. */

/** Las tres formas, para elegir una. */
export function ComoCobra({
  elegido,
  alElegir,
}: {
  readonly elegido?: TipoDeComision | undefined;
  readonly alElegir: (tipo: TipoDeComision) => void;
}) {
  return (
    <div className="flex flex-col gap-[10px]">
      {TIPOS_DE_COMISION.map((tipo) => (
        <FilaDelTipo
          key={tipo}
          tipo={tipo}
          {...COMO_COBRA[tipo]}
          elegido={tipo === elegido}
          alElegir={() => {
            alElegir(tipo);
          }}
        />
      ))}
    </div>
  );
}

/** Cuánto, y debajo lo que sale con lo que se acaba de escribir. */
export function CuantoCobra({
  borrador: b,
  alCambiar,
}: {
  readonly borrador: BorradorDeComision;
  readonly alCambiar: (b: BorradorDeComision) => void;
}) {
  const comision = laComisionDelBorrador(b);
  const noVale = porQueNoValeLaComision(comision);
  const importes = (
    <LosImportes
      inicial={b.inicial}
      alCambiar={(inicial) => {
        alCambiar({ ...b, inicial });
      }}
    />
  );
  return (
    <>
      <Carta campos titulo={COMO_COBRA[b.tipo].nombre}>
        {b.tipo === 'inicial' ? (
          importes
        ) : (
          <>
            {b.tipo === 'lineal' ? (
              <CuantoFijo borrador={b} alCambiar={alCambiar} que={SU_PARTE} />
            ) : (
              <CuantoEscalonado borrador={b} alCambiar={alCambiar} que={SU_PARTE} />
            )}
            <div className="flex flex-col gap-[18px] border-t border-borde pt-[20px]">
              <ConInterruptor
                titulo="Añadir un pago inicial"
                nota="Cobra algo al empezar, y además su tanto por ciento."
                puesto={b.conInicial}
                alCambiar={(conInicial) => {
                  alCambiar({ ...b, conInicial });
                }}
              />
              {b.conInicial && importes}
            </div>
          </>
        )}
      </Carta>
      {noVale === null ? (
        <SiVende comision={comision} />
      ) : (
        <Aviso tono="atencion" titulo={noVale} />
      )}
    </>
  );
}

function LosImportes({
  inicial,
  alCambiar,
}: {
  readonly inicial: PagoInicial;
  readonly alCambiar: (inicial: PagoInicial) => void;
}) {
  return (
    <>
      <Grupo titulo="Cuánto, por cada local">
        <span className="grid grid-cols-2 gap-x-e2 gap-y-e3 rounded-grande border border-borde bg-fondo px-e2 py-[14px] text-center min-[561px]:grid-cols-4 min-[861px]:px-e4">
          {PLANES_CON_OFERTA.map((p) => {
            const { nombre } = elPlan(p);
            return (
              <span key={p} className="flex flex-col items-center gap-e1">
                <span className="text-etiqueta text-texto-suave">{nombre}</span>
                <Casilla
                  nombre={`Pago inicial con ${nombre}, en euros`}
                  valor={inicial.importes[p] / 100}
                  maximo={PAGO_INICIAL_COMO_MUCHO / 100}
                  salto={0.5}
                  unidad="€"
                  alCambiar={(euros) => {
                    alCambiar({
                      ...inicial,
                      importes: { ...inicial.importes, [p]: desdeEuros(euros) },
                    });
                  }}
                />
              </span>
            );
          })}
        </span>
      </Grupo>
      <p className="flex flex-wrap items-center gap-x-[7px] gap-y-e2 font-semibold">
        <span className="inline-flex flex-wrap items-center gap-[7px]">
          Lo gana cuando el local paga su mes
          <Casilla
            nombre="En qué mes del local lo gana"
            valor={inicial.mes}
            minimo={1}
            maximo={MES_DEL_PAGO_INICIAL_COMO_MUCHO}
            unidad=""
            alCambiar={(mes) => {
              alCambiar({ ...inicial, mes });
            }}
          />
        </span>
        <span className="font-normal text-texto-suave">Si se va antes, no se paga.</span>
      </p>
    </>
  );
}

/** Lo que se le pagaría en tres años, y lo que queda después de pagarle y de lo que cuesta cada local. */
function SiVende({ comision }: { readonly comision: Comision }) {
  const [plan, setPlan] = useState<PlanConOferta>('pro');
  const [locales, setLocales] = useState(3);
  const anos = siVendeAlMes(comision, plan, locales);
  const recupera = cuandoSeRecupera(comision, plan);
  const total = {
    lePagamos: anos.reduce((s, a) => s + a.lePagamos, 0),
    nosQueda: anos.reduce<number | null>(
      (s, a) => (s === null || a.nosQueda === null ? null : s + a.nosQueda),
      0,
    ),
  };
  const columnas = [
    ...anos.map((a) => ({
      cuando: `Meses ${String(12 * a.ano - 11)} a ${String(12 * a.ano)}`,
      ...a,
    })),
    { cuando: 'En total', ...total },
  ];
  const raya = 'border-[color-mix(in_srgb,var(--tinta-violeta)_26%,transparent)]';
  const celda =
    'grid grid-cols-[minmax(0,1fr)_84px_92px] items-center gap-e2 border-t py-[9px] text-right ' +
    'min-[1101px]:grid-cols-1 min-[1101px]:gap-[5px] min-[1101px]:border-t-0 min-[1101px]:border-l min-[1101px]:px-e4 min-[1101px]:py-0 min-[1101px]:text-left';
  return (
    <section className="flex flex-col gap-[14px] rounded-mayor bg-[var(--tinte-violeta)] px-[18px] py-[22px] min-[861px]:px-e5">
      <p className="flex flex-wrap items-center gap-x-[7px] gap-y-e2 font-semibold">
        <span className="inline-flex items-center gap-[7px]">
          Si vende
          <Casilla
            nombre="Cuántos locales vende al mes"
            valor={locales}
            minimo={1}
            maximo={99}
            unidad={['local', 'locales']}
            alCambiar={setLocales}
          />
        </span>
        <span className="inline-flex items-center gap-[7px]">
          de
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
          cada mes
        </span>
      </p>
      <ol className="grid grid-cols-1 min-[1101px]:grid-cols-[116px_repeat(4,minmax(0,1fr))]">
        <li
          aria-hidden
          className={clases(
            celda,
            raya,
            'min-[1101px]:border-l-0 min-[1101px]:pl-0',
            'text-secundario text-texto-suave',
          )}
        >
          <span className="min-h-[21px]" />
          <span className="min-[1101px]:leading-[27px]">Le pagamos</span>
          <span className="min-[1101px]:leading-[27px]">Nos queda</span>
        </li>
        {columnas.map((c) => (
          <li key={c.cuando} className={clases(celda, raya)}>
            <span className="text-left text-secundario text-texto-suave">{c.cuando}</span>
            <b className="text-secundario font-bold whitespace-nowrap tabular-nums min-[1101px]:text-[18px]">
              <span className="sr-only">Le pagamos </span>
              {conSimbolo(centimos(c.lePagamos))}
            </b>
            <b
              className={clases(
                'text-secundario font-bold whitespace-nowrap tabular-nums min-[1101px]:text-[18px]',
                c.nosQueda !== null && (c.nosQueda < 0 ? 'text-mal' : 'text-bien'),
              )}
            >
              <span className="sr-only">Nos queda </span>
              {c.nosQueda === null ? '—' : conSimbolo(centimos(c.nosQueda))}
            </b>
          </li>
        ))}
      </ol>
      <p className="text-secundario text-texto-suave">
        {total.nosQueda === null
          ? 'Lo que cuesta un local de Gestión no está calculado todavía.'
          : `Sin descuentos y sin que ningún local se vaya.${
              recupera === null
                ? ''
                : ` El pago inicial se recupera en el mes ${String(recupera)} de cada local.`
            }`}
      </p>
    </section>
  );
}

const PASOS = ['Cómo cobra', 'Cuánto'] as const;

/** «Cambiar su comisión»: los mismos dos pasos que al darlo de alta. */
export function CambiarLaComision({
  vendedor: v,
  tiene,
  conContratos,
  alVolver,
  alGuardar,
}: {
  readonly vendedor: VendedorEnLista;
  readonly tiene: Comision | null;
  /** Si la API y la base saben guardar su contrato (0249). */
  readonly conContratos: boolean;
  readonly alVolver: () => void;
  readonly alGuardar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [paso, setPaso] = useState(0);
  const [borrador, setBorrador] = useState(() => elBorradorDe(tiene));
  const [contrato, setContrato] = useState<ContratoElegido | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const pila = v.nombre.split(' ')[0] ?? '';
  const comision = laComisionDelBorrador(borrador);

  function ir(a: number) {
    setError(null);
    setPaso(a);
    window.scrollTo(0, 0);
  }

  async function guardar() {
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_cambiar_la_comision', {
      vendedor_id: v.id,
      comision,
      ...(contrato === null ? {} : { contrato }),
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    await alGuardar();
  }

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col">
      <Volver a={v.nombre} alVolver={alVolver} />
      <Cabecera
        titulo={`La comisión de ${pila}`}
        frase="Para los locales que traiga desde hoy. Los de antes siguen igual."
      />
      <Pasos pasos={PASOS} aqui={paso} alIr={ir} />
      <div className="flex flex-col gap-e4 min-[861px]:gap-[20px]">
        {paso === 0 ? (
          <Carta campos titulo={`Cómo cobra ${pila}`}>
            <ComoCobra
              elegido={tiene?.tipo}
              alElegir={(tipo) => {
                setBorrador((b) => ({ ...b, tipo }));
                ir(1);
              }}
            />
          </Carta>
        ) : (
          <>
            <CuantoCobra borrador={borrador} alCambiar={setBorrador} />
            {conContratos && <SuContrato elegido={contrato} alElegir={setContrato} />}
            {error !== null && <ErrorEnCristiano error={error} />}
            <div className="flex justify-between gap-e3">
              <Boton
                tono="secundario"
                onClick={() => {
                  ir(0);
                }}
              >
                Atrás
              </Boton>
              <Boton
                tono="principal"
                cargando={enviando}
                textoCargando="Guardando"
                disabled={porQueNoValeLaComision(comision) !== null}
                onClick={() => {
                  void guardar();
                }}
              >
                Guardar su comisión
              </Boton>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
