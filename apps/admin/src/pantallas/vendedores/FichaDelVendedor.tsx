import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  centimos,
  conSimbolo,
  laComisionEnCorto,
  planPorCodigo,
  type CifrasDeUnVendedor,
} from '@estook/dominio';
import { FalloDeLaApi } from '@estook/cliente-api';
import { Avatar, Boton, Cargando, ErrorEnCristiano, Etiqueta, clases } from '@estook/ui';
import { IconoEtiqueta } from '@estook/iconos';
import { Carta, Pestanas, Volver } from '../../armazon/piezas.tsx';
import { elContrato, fechaCorta, laActividad, type ClienteEnLista } from '../../datos/clientes.ts';
import {
  NO_DEJA_NADA,
  elNombreDelMes,
  COMO_COBRA,
  cuantoTiempo,
  sinPartir,
  type FichaDeVendedor,
  type LoQueGanaConUnCliente,
} from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { ComisionesDeAntes, SusContratos } from './Contrato.tsx';
import { SusDatos } from './DatosDelVendedor.tsx';
import { ListaDeCodigos } from './FilaDeCodigo.tsx';
import { HojaDelCodigo } from './HojaDelCodigo.tsx';
import { LaFranja, LoQueDejanLosClientes, PorMeses } from '../rentabilidad/piezas.tsx';
import { euros } from '../../datos/rentabilidad.ts';
import { ApuntarElPago, SusPagos } from './Pagos.tsx';
import { TablaDeLaComision } from './piezas-de-la-oferta.tsx';

/** La ficha de un vendedor, a pantalla entera (0245): sus clientes, sus códigos, su comisión y sus pagos. */

export type PestanaDeLaFicha = 'clientes' | 'codigos' | 'comision' | 'pagos';

const PESTANAS = [
  { id: 'clientes', nombre: 'Clientes' },
  { id: 'codigos', nombre: 'Códigos' },
] as const;
const CON_COMISION = [
  ...PESTANAS,
  { id: 'comision', nombre: 'Comisión' },
  { id: 'pagos', nombre: 'Pagos' },
] as const;

export function FichaDelVendedor({
  vendedorId,
  pestana,
  alCambiarPestana,
  codigoAbierto,
  alAbrirCodigo,
  alVolver,
  alGenerar,
  alCambiarSuComision,
  alCambiar,
}: {
  readonly vendedorId: string;
  readonly pestana: PestanaDeLaFicha;
  readonly alCambiarPestana: (pestana: PestanaDeLaFicha) => void;
  readonly codigoAbierto: string | null;
  readonly alAbrirCodigo: (codigoId: string | null) => void;
  readonly alVolver: () => void;
  readonly alGenerar: () => void;
  readonly alCambiarSuComision: () => void;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [susDatos, setSusDatos] = useState(false);
  const [pagando, setPagando] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: ['admin_un_vendedor', vendedorId],
    staleTime: 0,
    queryFn: async () => {
      const respuesta = await cliente.consultar<FichaDeVendedor>('admin_un_vendedor', {
        vendedor_id: vendedorId,
      });
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });

  const ficha = consulta.data;
  if (ficha === undefined) {
    return (
      <div className="flex flex-col gap-e4">
        <Volver a="Vendedores" alVolver={alVolver} />
        {consulta.error instanceof FalloDeLaApi ? (
          <ErrorEnCristiano error={consulta.error.error} />
        ) : (
          <Cargando que="la ficha" lineas={5} />
        )}
      </div>
    );
  }
  const v = ficha.vendedor;
  const pila = v.nombre.split(' ')[0] ?? '';
  const codigo = v.codigos.find((c) => c.id === codigoAbierto);
  const c = ficha.comisiones ?? null;
  const suya = c?.comision ?? null;
  // Lo que nos deja, mes a mes: el último es el que está en curso (0251).
  const deja = c === null ? null : (ficha.deja ?? null);
  const esteMes = deja?.meses.at(-1);
  const [laDeAhora, ...lasDeAntes] = c?.lasQueHaTenido ?? [];
  const desde =
    v.bajaEn === null
      ? `con nosotros desde el ${fechaCorta(v.altaEn)}`
      : `de baja desde el ${fechaCorta(v.bajaEn)}`;

  return (
    <div className="flex flex-col">
      <Volver a="Vendedores" alVolver={alVolver} />
      <div className="mt-e2 flex flex-wrap items-end gap-e4">
        <div className="flex min-w-0 flex-1 basis-[260px] items-center gap-[18px]">
          <Avatar nombre={v.nombre} tamano={72} />
          <div className="min-w-0">
            <h1 className="text-cifra break-words tracking-[-0.02em]">{v.nombre}</h1>
            <p className="mt-e1 text-texto-suave">
              {suya === null
                ? desde.charAt(0).toUpperCase() + desde.slice(1)
                : `${sinPartir(laComisionEnCorto(suya))} · ${desde}`}
            </p>
          </div>
        </div>
        <div className="flex gap-e3 max-[860px]:w-full max-[860px]:flex-col">
          <Boton
            tono="secundario"
            onClick={() => {
              setSusDatos(true);
            }}
          >
            Sus datos
          </Boton>
          {v.bajaEn === null && (
            <Boton tono="principal" icono={<IconoEtiqueta size={20} />} onClick={alGenerar}>
              Generar un código
            </Boton>
          )}
        </div>
      </div>

      <div className="mt-e5 flex flex-col gap-e5">
        {ficha.clientes.length > 0 &&
          (c === null ? (
            <SusCifras cifras={v.cifras} />
          ) : (
            <LaFranja
              violeta
              de="Lo que gana este mes"
              que={
                c.baja === null
                  ? `${pila} gana este mes`
                  : c.baja.aunGana
                    ? 'De baja, y aún gana'
                    : 'De baja: lo último que ganó'
              }
              cifra={c.gana}
              pie={cuantosPagan(v.cifras)}
              partes={
                esteMes === undefined
                  ? [
                      { parte: 'antes', cuanto: c.pagado - c.gana },
                      { parte: 'comision', cuanto: c.gana },
                    ]
                  : [
                      { parte: 'queda', cuanto: esteMes.queda },
                      { parte: 'comision', cuanto: esteMes.comision },
                      { parte: 'cuesta', cuanto: esteMes.cuesta },
                    ]
              }
            />
          ))}
        <div className="flex flex-col gap-e5">
          <Pestanas
            de={`Lo de ${v.nombre}`}
            pestanas={c === null ? PESTANAS : CON_COMISION}
            activa={pestana}
            alElegir={alCambiarPestana}
          />
          {c !== null && pestana === 'pagos' ? (
            deja === null || ficha.clientes.length === 0 ? (
              <SusPagos vendedorId={v.id} comisiones={c} alApuntar={setPagando} />
            ) : (
              <div className="grid grid-cols-1 items-start gap-e4 min-[861px]:gap-e5 min-[1241px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-e4">
                  <SusPagos vendedorId={v.id} comisiones={c} alApuntar={setPagando} />
                </div>
                <Carta titulo="Lo que nos deja, mes a mes">
                  <PorMeses
                    partes={['queda', 'comision', 'cuesta']}
                    alto={250}
                    columnas={deja.meses.map((m) => ({
                      mes: m.mes,
                      partes: m,
                      dice: [
                        elNombreDelMes(m.mes, true),
                        `Pagan ${euros(m.pagado)}`,
                        `Nos queda ${euros(m.queda)}`,
                        `Comisión ${euros(m.comision)}`,
                        `Cuestan ${euros(m.cuesta)}`,
                      ],
                    }))}
                    titulos={['Mes', 'Pagan', 'Comisión', 'Cuestan', 'Nos queda']}
                    filas={deja.meses.map((m) => [
                      elNombreDelMes(m.mes).slice(0, 3),
                      euros(m.pagado),
                      euros(m.comision),
                      euros(m.cuesta),
                      euros(m.queda),
                    ])}
                  />
                </Carta>
              </div>
            )
          ) : c !== null && pestana === 'comision' ? (
            suya === null ? (
              <Vacia
                titulo={`${pila} no tiene comisión`}
                frase="Cuenta para los locales que traiga desde el día que se la pongas."
              >
                {v.bajaEn === null && (
                  <Boton tono="principal" onClick={alCambiarSuComision}>
                    Poner su comisión
                  </Boton>
                )}
              </Vacia>
            ) : (
              <>
                <Carta
                  titulo={COMO_COBRA[suya.tipo].nombre}
                  nota={`Lo que gana cada mes por cada local, al precio normal.${laDeAhora === undefined ? '' : ` Desde el ${fechaCorta(laDeAhora.desde)}.`}`}
                  accion={
                    v.bajaEn === null && (
                      <Boton tono="secundario" onClick={alCambiarSuComision}>
                        Cambiar su comisión
                      </Boton>
                    )
                  }
                >
                  <div className="px-[14px] pb-[20px] min-[861px]:px-e5">
                    <TablaDeLaComision comision={suya} />
                  </div>
                  {laDeAhora !== undefined && (
                    <div className="border-t border-borde px-[18px] py-[20px] min-[861px]:px-e5">
                      <SusContratos comision={laDeAhora} alSubir={alCambiar} />
                    </div>
                  )}
                </Carta>
                <ComisionesDeAntes comisiones={lasDeAntes} alSubir={alCambiar} />
              </>
            )
          ) : pestana === 'clientes' ? (
            ficha.clientes.length === 0 ? (
              <Vacia
                titulo="Todavía no ha traído a nadie"
                frase="Dale su código y su primer cliente saldrá aquí."
              />
            ) : (
              <Carta>
                {deja === null ? (
                  <SusClientes clientes={ficha.clientes} pila={pila} gana={c?.clientes ?? null} />
                ) : (
                  <LoQueDejanLosClientes
                    comision={`Gana ${pila}`}
                    filas={ficha.clientes.map((x) => ({
                      ...(deja.clientes[x.organizacionId] ?? NO_DEJA_NADA),
                      cliente: x,
                      mes: c?.clientes[x.organizacionId]?.mes ?? null,
                      porque: c?.clientes[x.organizacionId]?.porque ?? '',
                    }))}
                    bajo={(x) => x.vendedor?.codigo}
                  />
                )}
              </Carta>
            )
          ) : v.codigos.length === 0 ? (
            <Vacia
              titulo={`${pila} no tiene códigos`}
              frase="Con descuento o sin él: así se sabe a quién ha traído."
            >
              {v.bajaEn === null && (
                <Boton tono="principal" icono={<IconoEtiqueta size={20} />} onClick={alGenerar}>
                  Generar su primer código
                </Boton>
              )}
            </Vacia>
          ) : (
            <Carta
              titulo={`Los códigos de ${pila}`}
              nota="Quien llega con uno cuenta como cliente suyo."
            >
              <ListaDeCodigos
                codigos={v.codigos.map((c) => ({ codigo: c }))}
                alAbrir={alAbrirCodigo}
              />
            </Carta>
          )}
        </div>
      </div>

      {codigo !== undefined && (
        <HojaDelCodigo
          codigo={codigo}
          vendedor={v}
          alCerrar={() => {
            alAbrirCodigo(null);
          }}
          alHecho={alCambiar}
        />
      )}
      {susDatos && (
        <SusDatos
          vendedor={v}
          comisiones={c}
          alCerrar={() => {
            setSusDatos(false);
          }}
          alHecho={alCambiar}
        />
      )}
      {pagando !== null && (
        <ApuntarElPago
          vendedorId={v.id}
          mes={pagando}
          alCerrar={() => {
            setPagando(null);
          }}
          alHecho={async () => {
            await alCambiar();
            setPagando(null);
          }}
        />
      )}
    </div>
  );
}

const cuantosPagan = (c: CifrasDeUnVendedor) =>
  `${String(c.pagando)} de sus ${c.traidos === 1 ? '1 cliente' : `${String(c.traidos)} clientes`} ya pagan`;

export function Vacia({
  titulo,
  frase,
  children,
}: {
  readonly titulo: string;
  readonly frase: string;
  readonly children?: React.ReactNode;
}) {
  return (
    <Carta>
      <div className="flex flex-col items-center gap-e2 px-[28px] py-[48px] text-center">
        <h2 className="text-seccion font-semibold">{titulo}</h2>
        <p className="text-secundario text-texto-suave">{frase}</p>
        {children}
      </div>
    </Carta>
  );
}

/** Con la API o la base de antes de las comisiones: lo que dejan sus clientes al mes y cómo les va. */
function SusCifras({ cifras: c }: { readonly cifras: CifrasDeUnVendedor }) {
  const lasDemas = [
    ['Traídos este mes', String(c.esteMes)],
    ['En días gratis', String(c.enPrueba)],
    ['Se están yendo', String(c.seVan)],
    ['Sin pagar', String(c.sinPagar)],
    ['Lo usan', String(c.loUsan)],
    ['Dormidos', String(c.dormidos)],
    ['Llevan, de media', cuantoTiempo(c.diasDeMedia)],
  ] as const;
  return (
    <section
      aria-label="Sus cifras"
      className="grid items-center gap-x-[44px] gap-y-[20px] rounded-[24px] px-[20px] py-[22px] text-white min-[861px]:grid-cols-[auto_minmax(0,1fr)] min-[861px]:px-[28px] [background:radial-gradient(110%_160%_at_100%_0%,rgba(255,122,0,0.55),transparent_52%),linear-gradient(115deg,#4a32a0_0%,#33246f_50%,#1b1b38_100%)]"
    >
      <div>
        <p className="font-semibold">Sus clientes dejan al mes</p>
        <p className="text-[40px] leading-[1.05] font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums min-[861px]:text-[46px]">
          {conSimbolo(centimos(c.alMes))}
        </p>
        <p className="text-secundario text-white/85">{cuantosPagan(c)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-e4 gap-y-e3 sm:grid-cols-4">
        {lasDemas.map(([que, valor]) => (
          <div key={que} className="flex flex-col-reverse justify-end">
            <dt className="text-etiqueta text-white/85">{que}</dt>
            <dd className="text-[18px] font-bold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const DE_CLIENTE =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[14px] gap-y-e1 px-[18px] min-[861px]:gap-e4 min-[861px]:px-e5';
const SIN_GANAR = 'min-[861px]:grid-cols-[minmax(170px,1.6fr)_minmax(0,1.4fr)_minmax(84px,0.6fr)]';
const CON_LO_QUE_GANA =
  'min-[861px]:grid-cols-[minmax(170px,1.6fr)_minmax(0,1.2fr)_minmax(90px,0.6fr)_minmax(120px,0.8fr)]';

const cuanto = (c: number) => conSimbolo(centimos(c));

function SusClientes({
  clientes,
  pila,
  gana,
}: {
  readonly clientes: readonly ClienteEnLista[];
  readonly pila: string;
  /** Lo que gana con cada uno este mes. Nulo: con la API o la base de antes. */
  readonly gana: Readonly<Record<string, LoQueGanaConUnCliente>> | null;
}) {
  const columnas = clases(DE_CLIENTE, gana === null ? SIN_GANAR : CON_LO_QUE_GANA);
  return (
    <>
      <div
        aria-hidden
        className={clases(
          columnas,
          'pt-e4 pb-[10px] text-secundario font-semibold text-texto-suave max-[860px]:hidden',
        )}
      >
        <span>Cliente</span>
        <span>Cómo está</span>
        <span className="text-right">{gana === null ? 'Paga al mes' : 'Ha pagado'}</span>
        {gana !== null && <span className="text-right">Gana {pila}</span>}
      </div>
      <ul className="divide-y divide-borde min-[861px]:border-t min-[861px]:border-borde">
        {clientes.map((c) => {
          const contrato = elContrato(c);
          const actividad = laActividad(c.actividad);
          const suyo = gana?.[c.organizacionId];
          return (
            <li key={c.organizacionId} className={clases(columnas, 'py-e4')}>
              <span className="min-w-0 font-semibold break-words">
                {c.nombre}
                <span className="block text-secundario font-normal text-texto-suave">
                  {[
                    c.plan === null ? 'Sin plan' : (planPorCodigo(c.plan)?.nombre ?? c.plan),
                    suyo?.mes == null ? undefined : `mes ${String(suyo.mes)}`,
                    c.vendedor?.codigo,
                    `desde el ${fechaCorta(c.alta)}`,
                  ]
                    .filter((x) => x !== undefined)
                    .join(' · ')}
                </span>
              </span>
              <span className="flex flex-wrap gap-e2 max-[860px]:col-span-2 max-[860px]:row-start-2">
                <Etiqueta tono={contrato.tono}>{contrato.texto}</Etiqueta>
                <Etiqueta tono={actividad.tono}>{actividad.texto}</Etiqueta>
              </span>
              <span className="text-right font-semibold whitespace-nowrap tabular-nums">
                {suyo !== undefined
                  ? cuanto(suyo.pagado)
                  : c.cuotaAlMes === null
                    ? '—'
                    : cuanto(c.cuotaAlMes)}
                {suyo !== undefined && (
                  <span className="block text-secundario font-normal text-texto-suave min-[861px]:hidden">
                    este mes
                  </span>
                )}
              </span>
              {suyo !== undefined && (
                <span className="text-right font-semibold tabular-nums max-[860px]:col-span-2 max-[860px]:text-left">
                  <span className="font-normal text-texto-suave min-[861px]:hidden">
                    Gana {pila}{' '}
                  </span>
                  <span className="whitespace-nowrap">{cuanto(suyo.gana)}</span>
                  <span className="text-secundario font-normal text-texto-suave min-[861px]:block">
                    <span className="min-[861px]:hidden">{suyo.porque === '' ? '' : ' · '}</span>
                    {suyo.porque}
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
