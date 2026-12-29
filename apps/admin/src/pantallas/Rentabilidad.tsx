import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LO_QUE_CUESTA_EL_SERVIDOR,
  comoPorcentaje,
  elMesEnLetra,
  elMesSiguiente,
} from '@estook/dominio';
import { FalloDeLaApi } from '@estook/cliente-api';
import {
  Boton,
  Cargando,
  ErrorEnCristiano,
  EstadoVacio,
  Etiqueta,
  clases,
  type TonoDeEtiqueta,
} from '@estook/ui';
import { IconoAvisos } from '@estook/iconos';
import { Cabecera } from '../armazon/Cabecera.tsx';
import { Carta } from '../armazon/piezas.tsx';
import type { LaRentabilidad } from '../datos/rentabilidad.ts';
import { elNombreDelMes, sinPartir } from '../datos/vendedores.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LosGastos } from './rentabilidad/LosGastos.tsx';
import { LaFranja, LoQueDejanLosClientes, PorMeses } from './rentabilidad/piezas.tsx';
import { elColorDe, euros } from '../datos/rentabilidad.ts';

/**
 * La rentabilidad (0245, apartados 6 y 8; decisión 0251): de lo que han pagado los clientes, cuánto nos queda.
 *
 * Cada línea dice de dónde sale: medida, calculada con una tarifa, supuesta, o escrita por Richi. Lo único que
 * se hace aquí es confirmar los gastos fijos una vez al mes.
 */

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function Rentabilidad({ alVerClientes }: { readonly alVerClientes: () => void }) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [conLosGastos, setConLosGastos] = useState(false);
  const consulta = useQuery({
    queryKey: ['admin_la_rentabilidad'],
    // Lo que se cobra y lo que gasta la IA cambia solo: se vuelve a contar al entrar.
    staleTime: 0,
    queryFn: async () => {
      const respuesta = await cliente.consultar<{ rentabilidad: LaRentabilidad | null }>(
        'admin_la_rentabilidad',
      );
      if (respuesta.ok) return respuesta.datos.rentabilidad;
      // La API de antes no la conoce: es lo mismo que la base sin migrar.
      if (respuesta.error.codigo === 'no_existe') return null;
      throw new FalloDeLaApi(respuesta.error);
    },
  });
  const r = consulta.data;

  return (
    <div className="flex flex-col gap-e5">
      <Cabecera
        titulo="Rentabilidad"
        frase={
          r == null
            ? undefined
            : `${mayuscula(elMesEnLetra(r.mes))}, hasta hoy, sin IVA y antes de impuestos`
        }
      />
      {r === undefined ? (
        consulta.error instanceof FalloDeLaApi ? (
          <ErrorEnCristiano error={consulta.error.error} />
        ) : (
          <Cargando que="la rentabilidad" lineas={6} />
        )
      ) : r === null ? (
        <EstadoVacio
          titulo="La rentabilidad todavía no está puesta"
          frase="Falta actualizar la base de datos y la API. Lo demás del admin funciona igual."
          dibujo="grafica"
        />
      ) : (
        <div className="flex flex-col gap-e4 min-[861px]:gap-[20px]">
          <LoQueNosQueda r={r} />
          <LosGastosPendientes
            r={r}
            alAbrir={() => {
              setConLosGastos(true);
            }}
          />
          <div className="grid grid-cols-1 items-start gap-e4 min-[861px]:gap-e5 min-[1241px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <LaCuenta r={r} />
            <Carta titulo="A dónde va lo cobrado">
              <PorMeses
                partes={['queda', 'comision', 'cuesta', 'fijos']}
                alto={300}
                columnas={r.meses.map((m) => ({
                  mes: m.mes,
                  partes: {
                    queda: m.queda,
                    comision: m.comisiones,
                    cuesta: m.cuesta,
                    fijos: m.fijos,
                  },
                  dice: [
                    elNombreDelMes(m.mes, true),
                    `Cobrado ${euros(m.pagado)}`,
                    `Nos queda ${euros(m.queda)}`,
                    `Comisiones ${euros(m.comisiones)}`,
                    `Cuestan ${euros(m.cuesta)}`,
                    `Fijos ${euros(m.fijos)}`,
                  ],
                }))}
                titulos={['Mes', 'Cobrado', 'Comisiones', 'Cuestan', 'Fijos', 'Nos queda']}
                filas={r.meses.map((m) => [
                  elNombreDelMes(m.mes).slice(0, 3),
                  euros(m.pagado),
                  euros(m.comisiones),
                  euros(m.cuesta),
                  euros(m.fijos),
                  euros(m.queda),
                ])}
              />
            </Carta>
          </div>
          <Carta
            titulo="Lo que deja cada cliente"
            nota="Primero, los que menos dejan. Antes de los gastos fijos."
            accion={
              <Boton tono="secundario" onClick={alVerClientes}>
                Verlos todos
              </Boton>
            }
          >
            {r.clientes.length === 0 ? (
              <p className="border-t border-borde px-[18px] py-e5 text-texto-suave min-[861px]:px-e5">
                Este mes todavía no ha pagado ni ha costado nada ningún cliente.
              </p>
            ) : (
              <LoQueDejanLosClientes
                filas={r.clientes}
                bajo={(c) => c.vendedor?.nombre ?? 'De la web'}
              />
            )}
          </Carta>
        </div>
      )}
      {r != null && conLosGastos && (
        <LosGastos
          pendientes={r.porConfirmar}
          alCerrar={() => {
            setConLosGastos(false);
          }}
          alHecho={async () => {
            await Promise.all([
              cache.invalidateQueries({ queryKey: ['admin_la_rentabilidad'] }),
              cache.invalidateQueries({ queryKey: ['admin_auditoria'] }),
            ]);
            setConLosGastos(false);
          }}
        />
      )}
    </div>
  );
}

function LoQueNosQueda({ r }: { readonly r: LaRentabilidad }) {
  const { pagado, queda, comisiones, fijos, ia, stripe, verifacti, servidor } = r.cuenta;
  return (
    <LaFranja
      de="Lo que nos queda"
      que="Nos queda este mes"
      cifra={queda}
      pie={
        pagado <= 0
          ? 'Este mes todavía no ha entrado ningún cobro'
          : queda < 0
            ? `Se han cobrado ${sinPartir(euros(pagado))}: este mes se gasta más de lo que entra`
            : `${comoPorcentaje(queda / pagado).replace(/\s?%/, '')} € de cada 100 € cobrados`
      }
      partes={[
        { parte: 'queda', cuanto: queda },
        { parte: 'comision', cuanto: comisiones },
        { parte: 'cuesta', cuanto: ia + stripe + verifacti + servidor },
        { parte: 'fijos', cuanto: fijos },
      ]}
    />
  );
}

/** La tira naranja: o ya toca confirmarlos, o se dice cuándo. */
function LosGastosPendientes({
  r,
  alAbrir,
}: {
  readonly r: LaRentabilidad;
  readonly alAbrir: () => void;
}) {
  const { mes, toca } = r.porConfirmar;
  const suMes = elNombreDelMes(mes).toLowerCase();
  return (
    <section className="flex flex-wrap items-center gap-x-[18px] gap-y-e3 rounded-[18px] bg-naranja-suave px-[18px] py-e4 min-[861px]:px-e5">
      <IconoAvisos size={22} className="shrink-0 text-[var(--tinta-naranja)]" />
      <div className="min-w-0 flex-1 basis-[240px]">
        <p className="font-bold">
          {toca
            ? `Toca confirmar los gastos de ${suMes}`
            : `El 1 de ${elNombreDelMes(elMesSiguiente(mes)).toLowerCase()} toca confirmar los gastos de ${suMes}`}
        </p>
        <p className="text-secundario text-texto-suave">
          Vienen escritos del mes anterior: solo se cambia lo que haya cambiado.
        </p>
      </div>
      <div className="flex flex-col max-[860px]:w-full">
        <Boton tono={toca ? 'principal' : 'secundario'} onClick={alAbrir}>
          {toca ? 'Confirmar los gastos' : 'Ver los gastos'}
        </Boton>
      </div>
    </section>
  );
}

// ── La cuenta, línea a línea ─────────────────────────────────────────────────

const DE_LA_CUENTA =
  'grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-[14px] px-[18px] py-[14px] min-[861px]:grid-cols-[14px_minmax(0,1fr)_auto_118px] min-[861px]:px-e5';

const MEDIDO = ['Medido', 'bien'] as const;
const CALCULADO = ['Calculado', 'info'] as const;
const SUPUESTO = ['Supuesto', 'neutro'] as const;
const ESCRITO = ['Lo escribes tú', 'atencion'] as const;

function LaCuenta({ r }: { readonly r: LaRentabilidad }) {
  const c = r.cuenta;
  const conTodo = c.locales - c.localesSoloServidor;
  const porLocal = (cuantos: number, cadaUno: number, donde: string) =>
    cuantos === 0
      ? []
      : ([[`${euros(cadaUno)} por local${donde}`, euros(cuantos * cadaUno)]] as const);
  return (
    <Carta titulo={`La cuenta de ${elNombreDelMes(r.mes).toLowerCase()}`}>
      <Linea
        color="var(--color-texto)"
        nombre="Lo que han pagado los clientes"
        cuanto={c.pagado}
        de={MEDIDO}
        dentro={[
          [
            `${c.tenianQuePagar === 1 ? '1 cliente, a su' : `${String(c.tenianQuePagar)} clientes, a su`} precio normal`,
            euros(c.aPrecioNormal),
          ],
          ['Los descuentos que hemos dado', euros(-c.descuentos)],
          ['Sin cobrar', euros(-c.sinCobrar)],
          ['Devuelto', euros(-c.devuelto)],
        ]}
      />
      <Linea
        color={elColorDe('comision')}
        nombre="Comisiones de los vendedores"
        cuanto={-c.comisiones}
        de={MEDIDO}
        dentro={
          r.porVendedor.length === 0
            ? [['Ningún vendedor ha ganado nada este mes', '']]
            : r.porVendedor.map((v) => [v.nombre, euros(v.importe)])
        }
      />
      <Linea
        color={elColorDe('cuesta')}
        nombre="La IA (Fogón)"
        cuanto={-c.ia}
        de={MEDIDO}
        dentro={[
          ['Se apunta sola, en cada pregunta', euros(c.ia - c.iaDeLaCasa)],
          ...(c.iaDeLaCasa === 0
            ? []
            : ([['Las cuentas de la casa y las de ejemplo', euros(c.iaDeLaCasa)]] as const)),
          ['Tope por local y mes', euros(r.topeDeLaIa)],
        ]}
      />
      <Linea
        color={elColorDe('cuesta')}
        nombre="Stripe"
        cuanto={-c.stripe}
        de={CALCULADO}
        dentro={[['Con su tarifa, sobre lo cobrado con IVA', euros(c.stripe)]]}
      />
      <Linea
        color={elColorDe('cuesta')}
        nombre="Verifacti"
        cuanto={-c.verifacti}
        de={CALCULADO}
        dentro={[
          ['Los locales que cobran con Estook TPV', String(c.localesConTpv)],
          [
            c.nifs === 0
              ? 'El primer NIF, que se paga aunque no lo use nadie'
              : 'Con su tarifa y los tickets de cada uno',
            euros(c.verifacti),
          ],
        ]}
      />
      <Linea
        color={elColorDe('cuesta')}
        nombre="Google, servidor y conector"
        cuanto={-c.servidor}
        de={SUPUESTO}
        dentro={
          c.locales === 0
            ? [['Ningún local este mes', euros(0)]]
            : [
                ...porLocal(conTodo, LO_QUE_CUESTA_EL_SERVIDOR.normal, ''),
                ...porLocal(
                  c.localesSoloServidor,
                  LO_QUE_CUESTA_EL_SERVIDOR.soloServidor,
                  ', en Gestión y en Pausa',
                ),
              ]
        }
      />
      <Linea
        color={elColorDe('fijos')}
        nombre="Gastos fijos"
        cuanto={-c.fijos}
        de={ESCRITO}
        dentro={
          r.gastos.length === 0
            ? [['Este mes no hay ninguno', '']]
            : r.gastos.map((g) => [g.nombre, euros(g.importe)])
        }
      />
      <div
        className={clases(
          DE_LA_CUENTA,
          'rounded-b-mayor border-t border-borde bg-fondo text-[18px] font-bold',
        )}
      >
        <Punto color={elColorDe('queda')} />
        <span>Nos queda</span>
        <span
          className={clases(
            'text-right whitespace-nowrap tabular-nums',
            c.queda < 0 ? 'text-mal' : 'text-bien',
          )}
        >
          {euros(c.queda)}
        </span>
      </div>
    </Carta>
  );
}

function Punto({ color }: { readonly color: string }) {
  return <span aria-hidden className="size-[14px] rounded-[5px]" style={{ background: color }} />;
}

function Linea({
  color,
  nombre,
  cuanto,
  de: [deDonde, tono],
  dentro,
}: {
  readonly color: string;
  readonly nombre: string;
  readonly cuanto: number;
  readonly de: readonly [string, TonoDeEtiqueta];
  readonly dentro: readonly (readonly [string, ReactNode])[];
}) {
  return (
    <details className="border-t border-borde">
      <summary
        className={clases(
          DE_LA_CUENTA,
          'cursor-pointer list-none hover:bg-fondo [&::-webkit-details-marker]:hidden',
        )}
      >
        <Punto color={color} />
        <span className="min-w-0 font-semibold break-words">{nombre}</span>
        <span className="text-right font-semibold whitespace-nowrap tabular-nums">
          {euros(cuanto === 0 ? 0 : cuanto)}
        </span>
        <span className="justify-self-start max-[860px]:hidden">
          <Etiqueta tono={tono}>{deDonde}</Etiqueta>
        </span>
      </summary>
      <dl className="pr-[18px] pb-e4 pl-[46px] text-[15px] min-[861px]:pr-e5 min-[861px]:pl-[52px]">
        {dentro.map(([que, valor], i) => (
          <div
            key={que}
            className={clases(
              'flex justify-between gap-e4 py-[6px]',
              i > 0 && 'border-t border-dashed border-borde',
            )}
          >
            <dt className="min-w-0 break-words">{que}</dt>
            <dd className="font-bold whitespace-nowrap tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
