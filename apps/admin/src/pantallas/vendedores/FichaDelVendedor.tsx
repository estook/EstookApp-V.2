import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { centimos, conSimbolo, planPorCodigo, type CifrasDeUnVendedor } from '@estook/dominio';
import { FalloDeLaApi } from '@estook/cliente-api';
import { Avatar, Boton, Cargando, ErrorEnCristiano, Etiqueta, clases } from '@estook/ui';
import { IconoEtiqueta } from '@estook/iconos';
import { Carta, Pestanas, Volver } from '../../armazon/piezas.tsx';
import { elContrato, fechaCorta, laActividad, type ClienteEnLista } from '../../datos/clientes.ts';
import { cuantoTiempo, type FichaDeVendedor } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { SusDatos } from './DatosDelVendedor.tsx';
import { ListaDeCodigos } from './FilaDeCodigo.tsx';
import { HojaDelCodigo } from './HojaDelCodigo.tsx';

/** La ficha de un vendedor, a pantalla entera (0245): sus cifras, sus clientes y sus códigos. */

export type PestanaDeLaFicha = 'clientes' | 'codigos';

const PESTANAS = [
  { id: 'clientes', nombre: 'Clientes' },
  { id: 'codigos', nombre: 'Códigos' },
] as const;

export function FichaDelVendedor({
  vendedorId,
  pestana,
  alCambiarPestana,
  codigoAbierto,
  alAbrirCodigo,
  alVolver,
  alGenerar,
  alCambiar,
}: {
  readonly vendedorId: string;
  readonly pestana: PestanaDeLaFicha;
  readonly alCambiarPestana: (pestana: PestanaDeLaFicha) => void;
  readonly codigoAbierto: string | null;
  readonly alAbrirCodigo: (codigoId: string | null) => void;
  readonly alVolver: () => void;
  readonly alGenerar: () => void;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [susDatos, setSusDatos] = useState(false);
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

  return (
    <div className="flex flex-col">
      <Volver a="Vendedores" alVolver={alVolver} />
      <div className="mt-e2 flex flex-wrap items-end gap-e4">
        <div className="flex min-w-0 flex-1 basis-[260px] items-center gap-[18px]">
          <Avatar nombre={v.nombre} tamano={72} />
          <div className="min-w-0">
            <h1 className="text-cifra break-words tracking-[-0.02em]">{v.nombre}</h1>
            <p className="mt-e1 text-texto-suave">
              {v.bajaEn === null
                ? `Con nosotros desde el ${fechaCorta(v.altaEn)}`
                : `De baja desde el ${fechaCorta(v.bajaEn)}`}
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
        {ficha.clientes.length > 0 && <SusCifras cifras={v.cifras} />}
        <div className="flex flex-col gap-e5">
          <Pestanas
            de={`Lo de ${v.nombre}`}
            pestanas={PESTANAS}
            activa={pestana}
            alElegir={alCambiarPestana}
          />
          {pestana === 'clientes' ? (
            ficha.clientes.length === 0 ? (
              <Vacia
                titulo="Todavía no ha traído a nadie"
                frase="Dale su código y su primer cliente saldrá aquí."
              />
            ) : (
              <Carta>
                <SusClientes clientes={ficha.clientes} />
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
          alCerrar={() => {
            setSusDatos(false);
          }}
          alHecho={alCambiar}
        />
      )}
    </div>
  );
}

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

/** La franja violeta: lo que dejan sus clientes al mes y cómo les va. */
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
        <p className="text-secundario text-white/85">
          {c.pagando} de sus {c.traidos === 1 ? '1 cliente' : `${String(c.traidos)} clientes`} ya
          pagan
        </p>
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
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[14px] gap-y-e1 px-[18px] min-[861px]:grid-cols-[minmax(170px,1.6fr)_minmax(0,1.4fr)_minmax(84px,0.6fr)] min-[861px]:gap-e4 min-[861px]:px-e5';

function SusClientes({ clientes }: { readonly clientes: readonly ClienteEnLista[] }) {
  return (
    <>
      <div
        aria-hidden
        className={clases(
          DE_CLIENTE,
          'pt-e4 pb-[10px] text-secundario font-semibold text-texto-suave max-[860px]:hidden',
        )}
      >
        <span>Cliente</span>
        <span>Cómo está</span>
        <span className="text-right">Paga al mes</span>
      </div>
      <ul className="divide-y divide-borde min-[861px]:border-t min-[861px]:border-borde">
        {clientes.map((c) => {
          const contrato = elContrato(c);
          const actividad = laActividad(c.actividad);
          return (
            <li key={c.organizacionId} className={clases(DE_CLIENTE, 'py-e4')}>
              <span className="min-w-0 font-semibold break-words">
                {c.nombre}
                <span className="block text-secundario font-normal text-texto-suave">
                  {[
                    c.plan === null ? 'Sin plan' : (planPorCodigo(c.plan)?.nombre ?? c.plan),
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
                {c.cuotaAlMes === null ? '—' : conSimbolo(centimos(c.cuotaAlMes))}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
