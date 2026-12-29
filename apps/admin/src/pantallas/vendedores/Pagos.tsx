import { useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  RETENCIONES,
  centimos,
  comoPorcentaje,
  conSimbolo,
  elMesEnLetra,
  elMesSiguiente,
  loQueSeLePaga,
  type Retencion,
} from '@estook/dominio';
import { FalloDeLaApi, type ErrorDeLaApi } from '@estook/cliente-api';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  Cargando,
  ErrorEnCristiano,
  Etiqueta,
  PanelLateral,
  bajarElPdf,
  clases,
} from '@estook/ui';
import { IconoAvisos, IconoDescargar, IconoHecho } from '@estook/iconos';
import { Carta, Elegir, Grupo } from '../../armazon/piezas.tsx';
import { fechaCorta } from '../../datos/clientes.ts';
import {
  clientes,
  elNombreDelMes,
  sinPartir,
  type ElPagoDeUnMes,
  type LasComisiones,
  type LasDeUnVendedor,
  type UnPagoDelMes,
} from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';

/**
 * Los pagos de los vendedores (0245, 0248). **Estook no mueve dinero**: el día 1 cierra el mes anterior y hace
 * la cuenta; Richi paga desde su banco, con la factura del vendedor, y aquí se apunta.
 */

const euros = (c: number) => conSimbolo(centimos(c));
// ── La franja de arriba ──────────────────────────────────────────────────────

/** Una cifra grande y, al lado, cómo se reparte lo que han pagado los clientes. */
export function LaFranja({
  de,
  que,
  comision,
  pagado,
  pie,
  violeta = false,
}: {
  readonly de: string;
  readonly que: string;
  readonly comision: number;
  readonly pagado: number;
  readonly pie: string;
  readonly violeta?: boolean;
}) {
  const queda = pagado - comision;
  const partes = [
    { nombre: 'Queda, antes de lo que cuestan', cuanto: queda, color: 'var(--relleno-bien)' },
    { nombre: 'Comisión', cuanto: comision, color: 'var(--relleno-violeta)' },
  ];
  const total = partes.reduce((s, p) => s + Math.max(0, p.cuanto), 0);
  return (
    <section
      aria-label={de}
      className={clases(
        'grid items-center gap-x-[44px] gap-y-[20px] rounded-[24px] px-[20px] py-[22px] text-white min-[861px]:grid-cols-[auto_minmax(0,1fr)] min-[861px]:px-[28px]',
        violeta
          ? '[background:radial-gradient(110%_160%_at_100%_0%,rgba(255,122,0,0.55),transparent_52%),linear-gradient(115deg,#4a32a0_0%,#33246f_50%,#1b1b38_100%)]'
          : '[background:radial-gradient(120%_160%_at_100%_0%,rgba(255,122,0,0.5),transparent_55%),linear-gradient(115deg,#0f5f45_0%,#123b3a_48%,#1a2230_100%)]',
      )}
    >
      <div>
        <p className="font-semibold">{que}</p>
        <p className="text-[40px] leading-[1.05] font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums min-[861px]:text-[46px]">
          {euros(comision)}
        </p>
        <p className="text-secundario text-white/85">{pie}</p>
      </div>
      {total > 0 && (
        <div>
          <div aria-hidden className="mt-e2 mb-e3 flex h-[22px] gap-[3px]">
            {partes.map((p) => (
              <i
                key={p.nombre}
                className="min-w-[4px] rounded-[5px] [box-shadow:0_0_0_1px_rgba(255,255,255,0.35)]"
                style={{ flex: Math.max(p.cuanto, 0.001), background: p.color }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-[22px] gap-y-[6px] text-secundario">
            {partes.map((p) => (
              <li key={p.nombre} className="inline-flex items-baseline gap-[7px]">
                <i
                  aria-hidden
                  className="size-[11px] shrink-0 rounded-[3px] [box-shadow:0_0_0_1px_rgba(255,255,255,0.35)]"
                  style={{ background: p.color }}
                />
                <span>
                  {p.nombre} <b className="whitespace-nowrap">{euros(p.cuanto)}</b> ·{' '}
                  {comoPorcentaje(Math.max(0, p.cuanto) / total)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ── Lo que falta por pagar, en la lista de vendedores ────────────────────────

export function LoQueFaltaPorPagar({
  comisiones: c,
  alVer,
}: {
  readonly comisiones: LasComisiones;
  readonly alVer: () => void;
}) {
  const faltan = c.pagos.filter((p) => !p.pagado);
  if (c.pagos.length === 0 || c.ultimoCerrado === null) return null;
  const mes = elNombreDelMes(c.ultimoCerrado);
  if (faltan.length === 0) {
    return (
      <section className="flex items-center gap-e3 rounded-[14px] bg-bien-suave px-[18px] py-[14px] font-medium text-bien">
        <IconoHecho size={22} className="shrink-0" />
        <span>{mes} está pagado entero.</span>
      </section>
    );
  }
  const cuantos = faltan.length === 1 ? 'falta 1 pago' : `faltan ${String(faltan.length)} pagos`;
  return (
    <section className="flex flex-wrap items-center gap-x-[18px] gap-y-e3 rounded-[18px] bg-naranja-suave px-[18px] py-e4 min-[861px]:px-e5">
      <IconoAvisos size={22} className="shrink-0 text-[var(--tinta-naranja)]" />
      <div className="min-w-0 flex-1 basis-[240px]">
        <p className="font-bold">
          {mes} está cerrado: {cuantos},{' '}
          {sinPartir(euros(faltan.reduce((s, p) => s + p.importe, 0)))}
        </p>
        <p className="text-secundario text-texto-suave">
          Lo pagas tú desde el banco, con la factura de cada uno. Aquí se apunta.
        </p>
      </div>
      <div className="flex flex-col max-[860px]:w-full">
        <Boton tono="secundario" onClick={alVer}>
          Ver los pagos
        </Boton>
      </div>
    </section>
  );
}

const DE_UN_PAGO =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-e4 gap-y-e2 px-[18px] py-e4';

/** «Pagos de noviembre»: los del último mes cerrado, y los de antes que falten. */
export function HojaDeLosPagos({
  comisiones: c,
  alApuntar,
  alCerrar,
}: {
  readonly comisiones: LasComisiones;
  readonly alApuntar: (pago: UnPagoDelMes) => void;
  readonly alCerrar: () => void;
}) {
  const ultimo = c.ultimoCerrado ?? c.mes;
  return (
    <PanelLateral
      abierta
      amplio
      titulo={`Pagos de ${elNombreDelMes(ultimo).toLowerCase()}`}
      alCerrar={alCerrar}
    >
      <ul className="-mx-e4 divide-y divide-borde">
        {c.pagos.map((p) => (
          <li
            key={`${p.vendedorId}:${p.mes}`}
            className={clases(DE_UN_PAGO, 'min-[421px]:grid-cols-[minmax(0,1fr)_auto_auto]')}
          >
            <span className="min-w-0 font-semibold break-words">
              {p.nombre}
              <span className="block text-secundario font-normal text-texto-suave">
                {p.mes === ultimo ? '' : `${elNombreDelMes(p.mes, true)} · `}
                {clientes(p.clientes)}
              </span>
            </span>
            <span className="text-right font-semibold whitespace-nowrap tabular-nums">
              {euros(p.importe)}
            </span>
            <span className="max-[420px]:col-span-2 max-[420px]:justify-self-start">
              {p.pagado ? (
                <Etiqueta tono="bien">Pagado</Etiqueta>
              ) : (
                <Boton
                  tono="secundario"
                  aria-label={`Apuntar el pago de ${p.nombre}`}
                  onClick={() => {
                    alApuntar(p);
                  }}
                >
                  Apuntar
                </Boton>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-e4 text-secundario text-texto-suave">
        Estook no mueve dinero: hace la cuenta y guarda qué se pagó y cuándo.
      </p>
    </PanelLateral>
  );
}

// ── Apuntar un pago ──────────────────────────────────────────────────────────

const POR_QUE_NO = {
  impago: 'No ha pagado: no cuenta',
  baja: 'Se dio de baja: no cuenta',
  sin_cobro: 'Ese mes no se le cobró: no cuenta',
} as const;

export function ApuntarElPago({
  vendedorId,
  mes,
  alCerrar,
  alHecho,
}: {
  readonly vendedorId: string;
  readonly mes: string;
  readonly alCerrar: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [elegida, setElegida] = useState<Retencion | null>(null);
  const [factura, setFactura] = useState('');
  const [elDia, setElDia] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const consulta = useQuery({
    queryKey: ['admin_un_vendedor', vendedorId, 'pago', mes],
    staleTime: 0,
    queryFn: async () => {
      const respuesta = await cliente.consultar<ElPagoDeUnMes>('admin_el_pago_de_un_mes', {
        vendedor_id: vendedorId,
        mes,
      });
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  const p = consulta.data;
  const pagadoEl = elDia ?? p?.hoy ?? '';
  const nombreDelMes = elNombreDelMes(mes);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (p === undefined) return;
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_apuntar_el_pago_al_vendedor', {
      vendedor_id: vendedorId,
      mes,
      retencion,
      factura,
      pagado_el: pagadoEl,
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    await alHecho();
  }

  // La que se le puso la última vez, o la normal.
  const retencion = elegida ?? RETENCIONES.find((r) => r === p?.retencionDeAntes) ?? 15;
  const cuenta = loQueSeLePaga(p?.comision ?? 0, retencion);

  return (
    <PanelLateral
      abierta
      amplio
      titulo={p === undefined ? nombreDelMes : `${nombreDelMes} de ${p.nombre}`}
      alCerrar={alCerrar}
    >
      {p === undefined ? (
        <div className="pt-e4">
          {consulta.error instanceof FalloDeLaApi ? (
            <ErrorEnCristiano error={consulta.error.error} />
          ) : (
            <Cargando que="los cobros de ese mes" lineas={4} />
          )}
        </div>
      ) : (
        <form
          onSubmit={(evento) => {
            void alEnviar(evento);
          }}
          className="flex flex-col gap-[20px] pt-e4"
        >
          <LoComprobado pago={p} />
          <dl>
            <Renglon que="Su comisión" cuanto={cuenta.comision} />
            <Renglon que="IVA, 21 %" cuanto={cuenta.iva} />
            {retencion > 0 && (
              <Renglon
                que={`Retención de IRPF, ${String(retencion)} %`}
                cuanto={-cuenta.retencion}
              />
            )}
            <Renglon que="Hay que pagarle" cuanto={cuenta.total} total />
          </dl>
          <Grupo titulo="Su retención">
            <Elegir
              de="Su retención"
              opciones={RETENCIONES.map((r) => ({
                valor: String(r),
                texto: r === 0 ? 'Es una empresa' : `${String(r)} %`,
              }))}
              elegidas={[String(retencion)]}
              alElegir={(v) => {
                setElegida(RETENCIONES.find((r) => String(r) === v) ?? 15);
              }}
            />
          </Grupo>
          <Campo
            etiqueta="Número de su factura"
            name="factura"
            value={factura}
            maxLength={60}
            autoComplete="off"
            ayuda="La factura la hace el vendedor. Estook no la hace por él."
            onChange={(evento) => {
              setFactura(evento.target.value);
            }}
            obligatorio
          />
          <Campo
            etiqueta="Pagado el"
            tipo="fecha"
            name="pagado_el"
            value={pagadoEl}
            min={`${elMesSiguiente(mes)}-01`}
            max={p.hoy}
            onChange={(evento) => {
              setElDia(evento.target.value);
            }}
            obligatorio
          />
          <p className="text-secundario text-texto-suave">
            Compruébalo antes: un pago apuntado no se cambia. El IVA y la retención, por confirmar
            con un asesor antes del primer pago de verdad.
          </p>
          {error !== null && <ErrorEnCristiano error={error} />}
          <Botones>
            <Boton type="submit" tono="principal" cargando={enviando} textoCargando="Apuntando">
              Apuntar el pago
            </Boton>
            <Boton tono="secundario" onClick={alCerrar}>
              Cancelar
            </Boton>
          </Botones>
        </form>
      )}
    </PanelLateral>
  );
}

function Renglon({
  que,
  cuanto,
  total = false,
}: {
  readonly que: string;
  readonly cuanto: number;
  readonly total?: boolean;
}) {
  return (
    <div
      className={clases(
        'flex justify-between gap-e4 border-t border-borde py-[10px]',
        total && 'text-[18px] font-bold',
      )}
    >
      <dt>{que}</dt>
      <dd className="font-bold whitespace-nowrap tabular-nums">{euros(cuanto)}</dd>
    </div>
  );
}

/** Qué locales pagaron ese mes. Los que no cuentan, arriba, en rojo y con su porqué. */
function LoComprobado({ pago: p }: { readonly pago: ElPagoDeUnMes }) {
  const mes = elNombreDelMes(p.mes).toLowerCase();
  const pagaron = p.pagaron.length;
  const noCuentan = p.noCuentan.length;
  const linea = (clave: string, cliente: string, nota: string, cuanto: number) => (
    <li
      key={clave}
      className="flex justify-between gap-e3 border-t border-[color-mix(in_srgb,currentColor_26%,transparent)] py-e2"
    >
      <span className="min-w-0 break-words">
        {cliente}
        <span className="block text-secundario">{nota}</span>
      </span>
      <b className="whitespace-nowrap tabular-nums">{euros(cuanto)}</b>
    </li>
  );
  const lista = (que: string, hijos: ReactNode) => (
    <ul aria-label={que} className="text-mal">
      {hijos}
    </ul>
  );
  return (
    <section
      aria-label="Lo comprobado"
      className="flex flex-col gap-[10px] rounded-grande bg-bien-suave px-e4 py-[14px] text-bien"
    >
      <p className="flex gap-e3">
        <IconoHecho size={22} className="shrink-0" />
        <span>
          <b>Comprobado con los cobros de Stripe</b>
          <span className="block text-secundario">
            {pagaron === 1 ? '1 local pagó' : `${String(pagaron)} locales pagaron`} {mes}
            {noCuentan === 0
              ? ''
              : ` y ${noCuentan === 1 ? '1 no cuenta' : `${String(noCuentan)} no cuentan`}`}
          </span>
        </span>
      </p>
      {noCuentan > 0 &&
        lista(
          'Los que no cuentan',
          p.noCuentan.map((l, i) => linea(String(i), l.cliente, POR_QUE_NO[l.motivo], 0)),
        )}
      {(p.devueltos.length > 0 || p.arrastre !== 0) &&
        lista('Lo que se resta', [
          ...p.devueltos.map((l, i) =>
            linea(
              `d${String(i)}`,
              l.cliente,
              `Se le devolvieron ${sinPartir(euros(-l.pagado))}`,
              l.importe,
            ),
          ),
          ...(p.arrastre === 0
            ? []
            : [linea('arrastre', 'Del mes anterior', 'Quedó pendiente de restar', p.arrastre)]),
        ])}
      {pagaron > 0 && (
        <details>
          <summary className="min-h-[28px] cursor-pointer font-semibold">
            Ver los que pagaron
          </summary>
          <ul className="mt-e2">
            {p.pagaron.map((l, i) =>
              linea(
                String(i),
                l.cliente,
                `Pagó ${sinPartir(euros(l.pagado))}${l.porque === '' ? '' : ` · ${l.porque}`}`,
                l.importe,
              ),
            )}
          </ul>
        </details>
      )}
      {p.despues.length > 0 && (
        <p className="border-t border-[color-mix(in_srgb,currentColor_26%,transparent)] pt-e2 text-secundario">
          Después de cerrarse se ha devuelto{' '}
          {p.despues.length === 1 ? 'un cobro' : `${String(p.despues.length)} cobros`}:{' '}
          {euros(p.despues.reduce((s, x) => s + x.importe, 0))}. Se resta en el mes siguiente.
        </p>
      )}
    </section>
  );
}

// ── En su ficha ──────────────────────────────────────────────────────────────

export function SusPagos({
  vendedorId,
  comisiones: c,
  alApuntar,
}: {
  readonly vendedorId: string;
  readonly comisiones: LasDeUnVendedor;
  readonly alApuntar: (mes: string) => void;
}) {
  const { cliente } = usarSesion();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [bajando, setBajando] = useState(false);
  const [ultimo] = c.meses;

  async function descargar(mes: string) {
    setBajando(true);
    setError(null);
    const respuesta = await cliente.consultar<Parameters<typeof bajarElPdf>[0]>(
      'admin_el_resumen_de_un_vendedor',
      { vendedor_id: vendedorId, mes },
    );
    setBajando(false);
    if (respuesta.ok) bajarElPdf(respuesta.datos);
    else setError(respuesta.error);
  }

  if (ultimo === undefined) {
    return (
      <Carta>
        <div className="flex flex-col items-center gap-e2 px-[28px] py-[48px] text-center">
          <h2 className="text-seccion font-semibold">Todavía no hay ningún mes cerrado</h2>
          <p className="text-secundario text-texto-suave">
            El día 1 se cierra el mes anterior, y sale aquí lo que hay que pagarle.
          </p>
        </div>
      </Carta>
    );
  }
  return (
    <>
      <Carta
        titulo="Sus pagos"
        nota="Un mes cerrado no cambia. Si después se devuelve un cobro, se resta en el siguiente."
        accion={
          <Boton
            tono="secundario"
            icono={<IconoDescargar size={20} />}
            cargando={bajando}
            textoCargando="Un momento"
            onClick={() => {
              void descargar(ultimo.mes);
            }}
          >
            Descargar su resumen
          </Boton>
        }
      >
        <ul className="divide-y divide-borde border-t border-borde">
          {c.meses.map((m) => (
            <li
              key={m.mes}
              className={clases(
                DE_UN_PAGO,
                'min-[861px]:grid-cols-[minmax(0,1fr)_auto_190px] min-[861px]:px-e5',
              )}
            >
              <span className="min-w-0 font-semibold">
                {elNombreDelMes(m.mes, true)}
                <span className="block text-secundario font-normal text-texto-suave">
                  {clientes(m.clientes)} · pagaron {sinPartir(euros(m.pagado))}
                  {m.pago === null
                    ? ''
                    : ` · pagado el ${fechaCorta(m.pago.pagadoEl)}, factura ${m.pago.factura}`}
                </span>
              </span>
              <span className="text-right font-semibold whitespace-nowrap tabular-nums">
                {euros(m.importe)}
              </span>
              <span className="max-[860px]:col-span-2 max-[860px]:justify-self-start min-[861px]:justify-self-end">
                {m.pago !== null ? (
                  <Etiqueta tono="bien">Pagado</Etiqueta>
                ) : m.importe > 0 ? (
                  <Boton
                    tono="principal"
                    aria-label={`Apuntar el pago de ${elMesEnLetra(m.mes)}`}
                    onClick={() => {
                      alApuntar(m.mes);
                    }}
                  >
                    Apuntar el pago
                  </Boton>
                ) : (
                  <Etiqueta tono="neutro">
                    {m.importe < 0 ? 'Se resta después' : 'Nada que pagar'}
                  </Etiqueta>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Carta>
      {error !== null && <ErrorEnCristiano error={error} />}
      {c.baja !== null && (
        <Aviso
          tono="info"
          titulo={
            c.baja.aunGana
              ? `Está de baja y sigue ganando hasta el ${fechaCorta(c.baja.ganaHasta)}, por los clientes que paguen.`
              : `Está de baja: dejó de ganar el ${fechaCorta(c.baja.ganaHasta)}.`
          }
        />
      )}
    </>
  );
}
