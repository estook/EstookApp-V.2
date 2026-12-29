import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FalloDeLaApi, type ErrorDeLaApi } from '@estook/cliente-api';
import {
  DIAS_DE_OFERTA_MAXIMOS,
  DIAS_DE_OFERTA_MINIMOS,
  PASO_DEL_DESCUENTO,
  PLANES_CON_OFERTA,
  duranteEnLetra,
  elPorcentajeEnLetra,
  elPrecioConOferta,
  elPrecioEnLetra,
  losEscalonesDelGeneral,
  masMeses,
  type DescuentoGeneral,
  type FechaOperativa,
  type PlanConOferta,
} from '@estook/dominio';
import { Aviso, Boton, CAJA, Cargando, ErrorEnCristiano, clases } from '@estook/ui';
import { IconoAcuerdo } from '@estook/iconos';
import { Cabecera } from '../armazon/Cabecera.tsx';
import { Carta, Casilla, ConInterruptor, Elegir, Grupo } from '../armazon/piezas.tsx';
import { comoSeLlamaElDia } from '../datos/auditoria.ts';
import { fechaYHora } from '../datos/cliente.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { Plazo } from './vendedores/Cuanto.tsx';
import { elPlan } from '../datos/vendedores.ts';

/**
 * La oferta general (0245, 0247): para todo el mundo y sin código. Son dos cosas sueltas:
 *
 *   · **el descuento para todos**, que sale en los precios de la web y de la app mientras está encendido
 *   · **los días gratis** (0042), con los que entra quien crea su cuenta
 *
 * Nada cambia hasta que se guarda: esto lo ve todo el que entre en la web. Y solo afecta a quien pague o cree
 * su cuenta a partir de ese momento.
 */

interface Oferta {
  readonly activa: boolean;
  readonly dias: number;
  readonly cambiadaEn: string;
  readonly cambiadaPor: string | null;
  readonly hoy?: FechaOperativa;
  /** Falta con la API de antes, y es nulo sin la 0206. */
  readonly descuento?:
    (DescuentoGeneral & { readonly activo: boolean; readonly acaboEl: string | null }) | null;
}

/** El precio de antes tiene que ser el de verdad (0245): treinta días sin descuento entre uno y otro. */
const DIAS_ENTRE_DOS_DESCUENTOS = 30;
const elDia = (dia: string) => comoSeLlamaElDia(dia, undefined);

type General = DescuentoGeneral & { readonly activo: boolean };
interface Dias {
  readonly activa: boolean;
  readonly dias: number;
}

const losMismos = (a: General, b: General) =>
  a.activo === b.activo &&
  a.porcentaje === b.porcentaje &&
  a.meses === b.meses &&
  a.hasta === b.hasta &&
  a.planes.length === b.planes.length &&
  a.planes.every((p) => b.planes.includes(p));

export function OfertaGeneral() {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const consulta = useQuery({
    queryKey: ['admin_oferta'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<Oferta>('admin_oferta');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  const guardada = consulta.data;

  const [general, setGeneral] = useState<General | null>(null);
  const [dias, setDias] = useState<Dias | null>(null);
  // Lo guardado manda al abrir; después, lo que se toca.
  useEffect(() => {
    if (guardada === undefined) return;
    setDias({ activa: guardada.activa, dias: guardada.dias });
    setGeneral(guardada.descuento ?? null);
  }, [guardada]);

  const puedeCambiar = yo?.nivel === 'total';
  const guardar = async (comando: string, cuerpo: Record<string, unknown>) => {
    const respuesta = await cliente.ejecutar(comando, cuerpo);
    if (!respuesta.ok) return respuesta.error;
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['admin_oferta'] }),
      cache.invalidateQueries({ queryKey: ['admin_auditoria'] }),
    ]);
    return null;
  };

  return (
    <div className="flex flex-col gap-e5">
      <Cabecera
        titulo="Oferta general"
        frase="Para todo el mundo y sin código. Sale en los precios de la web y de la app"
      />
      {guardada === undefined || dias === null ? (
        consulta.error instanceof FalloDeLaApi ? (
          <ErrorEnCristiano error={consulta.error.error} />
        ) : (
          <Cargando que="la oferta" lineas={4} />
        )
      ) : (
        <div className="grid grid-cols-1 items-start gap-e5 min-[1241px]:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-e5">
            {general !== null && guardada.descuento != null && (
              <DescuentoParaTodos
                general={general}
                guardado={guardada.descuento}
                acaboEl={guardada.descuento.acaboEl}
                hoy={guardada.hoy ?? null}
                apagado={!puedeCambiar}
                alCambiar={setGeneral}
                alGuardar={() =>
                  guardar('admin_cambiar_el_descuento_general', {
                    activo: general.activo,
                    porcentaje: general.porcentaje,
                    meses: general.meses,
                    planes: general.planes,
                    hasta: general.hasta,
                  })
                }
              />
            )}
            <DiasParaTodos
              dias={dias}
              guardada={guardada}
              apagado={!puedeCambiar}
              alCambiar={setDias}
              alGuardar={() =>
                guardar('admin_cambiar_oferta', { activa: dias.activa, dias: dias.dias })
              }
            />
            {!puedeCambiar && (
              <p className="text-secundario text-texto-suave">
                Solo la cambia un admin con acceso total.
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-e5">
            <AsiSeVe general={general} dias={dias} />
            <p className="flex items-start gap-e3 rounded-[14px] bg-info-suave px-[18px] py-[14px] font-medium text-info">
              <IconoAcuerdo size={20} aria-hidden className="mt-[2px] shrink-0" />
              <span>
                Este descuento y el de un código no se suman. Quien llega con el código de un
                vendedor ve los dos y elige uno. Sigue siendo cliente de su vendedor.
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** El botón de guardar, que solo sale cuando hay algo sin guardar. */
function Guardar({
  cambiado,
  vale,
  alGuardar,
}: {
  readonly cambiado: boolean;
  readonly vale: boolean;
  readonly alGuardar: () => Promise<ErrorDeLaApi | null>;
}) {
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [hecho, setHecho] = useState(false);
  useEffect(() => {
    if (cambiado) setHecho(false);
  }, [cambiado]);
  if (!cambiado) {
    return hecho ? (
      <p role="status" className="text-secundario font-semibold text-bien">
        Guardado. Queda apuntado en la auditoría.
      </p>
    ) : null;
  }
  return (
    <div className="flex flex-col items-start gap-e3">
      {error !== null && <ErrorEnCristiano error={error} />}
      <Boton
        tono="principal"
        cargando={guardando}
        textoCargando="Guardando"
        disabled={!vale}
        onClick={() => {
          setGuardando(true);
          setError(null);
          void alGuardar().then((fallo) => {
            setGuardando(false);
            setError(fallo);
            setHecho(fallo === null);
          });
        }}
      >
        Guardar
      </Boton>
    </div>
  );
}

function DescuentoParaTodos({
  general: g,
  guardado,
  acaboEl,
  hoy,
  apagado,
  alCambiar,
  alGuardar,
}: {
  readonly general: General;
  readonly guardado: General;
  readonly acaboEl: string | null;
  /** Hoy, dicho por el servidor. */
  readonly hoy: FechaOperativa | null;
  readonly apagado: boolean;
  readonly alCambiar: (g: General) => void;
  readonly alGuardar: () => Promise<ErrorDeLaApi | null>;
}) {
  const cambiado = !losMismos(g, guardado);
  const diasDesde =
    acaboEl === null || hoy === null ? null : (Date.parse(hoy) - Date.parse(acaboEl)) / 86_400_000;
  const demasiadoPronto =
    g.activo && !guardado.activo && diasDesde !== null && diasDesde < DIAS_ENTRE_DOS_DESCUENTOS;
  const pasado = g.hasta !== null && hoy !== null && g.hasta < hoy;
  return (
    <Carta campos>
      <ConInterruptor
        grande
        titulo="Descuento para todos"
        nota={
          cambiado
            ? 'Sin guardar: todavía no lo ve nadie'
            : g.activo
              ? 'Encendido: lo ve quien entre desde ahora'
              : 'Apagado: se ven los precios normales'
        }
        puesto={g.activo}
        apagado={apagado}
        alCambiar={(activo) => {
          alCambiar({ ...g, activo });
        }}
      />
      <Grupo titulo="Cuánto menos pagan">
        <Casilla
          nombre="Cuánto menos pagan, en tanto por ciento"
          valor={g.porcentaje}
          minimo={PASO_DEL_DESCUENTO}
          maximo={100}
          salto={PASO_DEL_DESCUENTO}
          unidad="%"
          apagada={apagado}
          alCambiar={(porcentaje) => {
            alCambiar({ ...g, porcentaje });
          }}
        />
      </Grupo>
      <Grupo titulo="Durante">
        <Plazo
          nombre="Cuántos meses"
          meses={g.meses}
          sinFin="Siempre"
          apagado={apagado}
          alCambiar={(meses) => {
            alCambiar({ ...g, meses });
          }}
        />
      </Grupo>
      <Grupo titulo="En qué planes">
        <Elegir
          de="En qué planes"
          apagado={apagado}
          opciones={PLANES_CON_OFERTA.map((p) => ({ valor: p, texto: elPlan(p).nombre }))}
          elegidas={g.planes}
          alElegir={(plan: PlanConOferta) => {
            const planes = PLANES_CON_OFERTA.filter((p) =>
              p === plan ? !g.planes.includes(p) : g.planes.includes(p),
            );
            // Al menos uno: sin ninguno no habría descuento, y para eso está el interruptor.
            if (planes.length > 0) alCambiar({ ...g, planes });
          }}
        />
      </Grupo>
      <Grupo titulo="Hasta cuándo se ofrece">
        <div className="flex flex-wrap items-center gap-x-[14px] gap-y-e2">
          <Elegir
            de="Hasta cuándo se ofrece"
            apagado={apagado}
            opciones={[
              { valor: 'fecha', texto: 'Hasta un día' },
              { valor: 'no', texto: 'Hasta que lo apague' },
            ]}
            elegidas={[g.hasta === null ? 'no' : 'fecha']}
            alElegir={(cual) => {
              alCambiar({
                ...g,
                hasta: cual === 'no' ? null : (g.hasta ?? (hoy === null ? null : masMeses(hoy, 1))),
              });
            }}
          />
          {g.hasta !== null && (
            <input
              type="date"
              aria-label="Último día de la oferta"
              value={g.hasta}
              min={hoy ?? undefined}
              disabled={apagado}
              onChange={(e) => {
                if (e.target.value !== '') alCambiar({ ...g, hasta: e.target.value });
              }}
              className={clases(CAJA, 'w-auto')}
            />
          )}
        </div>
      </Grupo>
      {g.activo && pasado && <Aviso tono="atencion" titulo="Ese día ya ha pasado" />}
      {demasiadoPronto && acaboEl !== null && (
        <Aviso tono="atencion" titulo="El último descuento acabó hace menos de 30 días">
          Acabó el {elDia(acaboEl)}. Al anunciar una rebaja, el precio tachado tiene que ser el que
          se ha cobrado los últimos 30 días. Se puede encender, pero conviene esperar.
        </Aviso>
      )}
      <Guardar cambiado={cambiado} vale={!(g.activo && pasado)} alGuardar={alGuardar} />
    </Carta>
  );
}

function DiasParaTodos({
  dias: d,
  guardada,
  apagado,
  alCambiar,
  alGuardar,
}: {
  readonly dias: Dias;
  readonly guardada: Oferta;
  readonly apagado: boolean;
  readonly alCambiar: (d: Dias) => void;
  readonly alGuardar: () => Promise<ErrorDeLaApi | null>;
}) {
  const cambiado = d.activa !== guardada.activa || d.dias !== guardada.dias;
  return (
    <Carta campos>
      <ConInterruptor
        grande
        titulo="Días gratis para todos"
        nota={
          cambiado
            ? 'Sin guardar: todavía no lo ve nadie'
            : d.activa
              ? 'Encendido: las cuentas nuevas prueban sin pagar'
              : 'Apagado: las cuentas nuevas pagan al empezar'
        }
        puesto={d.activa}
        apagado={apagado}
        alCambiar={(activa) => {
          alCambiar({ ...d, activa });
        }}
      />
      <Grupo titulo="Cuántos días">
        <Casilla
          nombre="Cuántos días gratis"
          valor={d.dias}
          minimo={DIAS_DE_OFERTA_MINIMOS}
          maximo={DIAS_DE_OFERTA_MAXIMOS}
          unidad={['día', 'días']}
          apagada={apagado}
          alCambiar={(dias) => {
            alCambiar({ ...d, dias });
          }}
        />
      </Grupo>
      <Guardar cambiado={cambiado} vale alGuardar={alGuardar} />
      {guardada.cambiadaPor !== null && (
        <p className="text-secundario text-texto-suave">
          La cambió {guardada.cambiadaPor} el {fechaYHora(guardada.cambiadaEn)}
        </p>
      )}
    </Carta>
  );
}

/** Lo que se va a ver, con lo que hay escrito ahora mismo. */
function AsiSeVe({ general, dias }: { readonly general: General | null; readonly dias: Dias }) {
  const [donde, setDonde] = useState<'web' | 'app'>('web');
  const g = general?.activo === true ? general : null;
  const escalones = g === null ? [] : losEscalonesDelGeneral(g);
  const cartel = [
    ...(g === null
      ? []
      : [`${elPorcentajeEnLetra(g.porcentaje)} menos ${duranteEnLetra(g.meses)}`]),
    ...(dias.activa ? [`${String(dias.dias)} días gratis para probar`] : []),
    ...(g === null || g.hasta === null ? [] : [`hasta el ${elDia(g.hasta)}`]),
  ].join(' · ');
  return (
    <Carta
      titulo="Así se ve"
      accion={
        <Elegir
          de="Dónde"
          opciones={[
            { valor: 'web', texto: 'En la web' },
            { valor: 'app', texto: 'En la app' },
          ]}
          elegidas={[donde]}
          alElegir={setDonde}
        />
      }
    >
      <div className="px-[18px] pt-e2 pb-e5 min-[861px]:px-e5">
        <div className="@container overflow-hidden rounded-[18px] border border-borde bg-fondo">
          <div
            aria-hidden
            className="flex items-center gap-[6px] border-b border-borde bg-superficie px-[14px] py-[10px] text-secundario text-texto-suave"
          >
            {[1, 2, 3].map((n) => (
              <i key={n} className="size-[10px] rounded-redondo bg-borde-fuerte" />
            ))}
            <span className="ml-e2">
              {donde === 'app' ? 'La app · Elige tu plan' : 'estook.com · Precios'}
            </span>
          </div>
          {cartel !== '' && (
            <p className="px-[14px] py-[10px] text-center font-bold text-[#111c1f] [background:linear-gradient(100deg,#ff8a1e,#ff7a00)]">
              {cartel}
            </p>
          )}
          <ul
            className={clases(
              'grid grid-cols-2 gap-[10px] px-[14px] py-[18px]',
              donde === 'web' && '@min-[620px]:grid-cols-4',
            )}
          >
            {PLANES_CON_OFERTA.map((p) => {
              const { nombre, alMes } = elPlan(p);
              const precio = elPrecioConOferta(escalones, p, 'mes', alMes);
              const [luego] = precio.despues;
              return (
                <li
                  key={p}
                  className={clases(
                    'flex min-w-0 flex-col gap-[2px] rounded-grande bg-superficie p-[14px]',
                    p === 'pro' ? 'border-2 border-naranja' : 'border border-borde',
                  )}
                >
                  <b className="font-semibold">{nombre}</b>
                  <s className="min-h-[1.5em] text-texto-suave">
                    {precio.antes === null ? '' : `${elPrecioEnLetra(precio.antes)} €`}
                  </s>
                  <span className="text-[22px] font-bold tracking-[-0.02em] whitespace-nowrap max-[359px]:text-[18px]">
                    {elPrecioEnLetra(precio.precio)} €
                  </span>
                  <span className="text-etiqueta text-texto-suave">al mes, más IVA</span>
                  <span className="min-h-[1.5em] text-etiqueta font-semibold text-bien">
                    {precio.antes === null
                      ? ''
                      : luego === undefined
                        ? 'Para siempre'
                        : `Luego, ${elPrecioEnLetra(luego)} €`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Carta>
  );
}
