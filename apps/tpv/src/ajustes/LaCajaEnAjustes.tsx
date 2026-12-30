import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLaCaja, usarRecargarLaCaja } from '../ganchos/usarLaCaja.ts';
import { deEurosACentimos, enLaCasilla } from '../caja/dinero.ts';
import type { AjustesDeLaCaja } from '../caja/tipos.ts';

/** Lo nuevo de R3 · 2 · 1, con lo de fábrica si la API todavía no lo dice. */
type LosAjustes = Required<AjustesDeLaCaja>;

function conLoDeFabrica(a: AjustesDeLaCaja): LosAjustes {
  return {
    ...a,
    contarEscribiendo: a.contarEscribiendo ?? false,
    propinasEnElCajon: a.propinasEnElCajon ?? false,
    retirarDesde: a.retirarDesde ?? RETIRAR_DESDE_DE_FABRICA,
    avisarDesde: a.avisarDesde ?? AVISAR_DESDE_DE_FABRICA,
    liberarAlCobrar: a.liberarAlCobrar ?? false,
    conDescuentos: a.conDescuentos ?? false,
  };
}
import { eurosConSimbolo } from '../logica/texto.ts';
import { AVISAR_DESDE_DE_FABRICA, RETIRAR_DESDE_DE_FABRICA } from '@estook/dominio';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';

/**
 * **Ajustes del TPV › La caja** (R3 · 1, decisión 0144; maqueta del 9-nov, tramo 6): por apartados,
 * no todo junto (Richi, 9-nov). Quién abre y cierra (encargados, o también camareros), el recuento
 * obligatorio al abrir, contar a ciegas, el fondo de siempre, y las formas de pago que se encienden:
 * Bizum y el cheque restaurante.
 *
 * **R3 · 2 · 1** (0152; maqueta corregida del 23-nov): contar escribiendo el total (E6) y las dos
 * cifras de los avisos, retirar (E2) y el descuadre al gerente (E3). **Los descuentos** (R3 · 2 · 2,
 * 0173), en Formas de pago: un interruptor, apagado de fábrica.
 *
 * **Las propinas** (0140; maqueta del 27-nov): un solo interruptor, apagado de fábrica. Apagado, van a
 * un bote aparte y la caja no las cuenta; encendido, se quedan en el cajón y la caja sí. Al cobrar sale
 * siempre «Han dejado propina». «Quédate el cambio» y el reparto se fueron.
 */
export function LaCajaEnAjustes() {
  const caja = usarLaCaja();
  if (caja.data === undefined) return <CargandoOFallo que="la caja" error={caja.error} />;
  return (
    <ElFormulario
      parte="caja"
      inicial={caja.data.ajustes}
      cajon={caja.data.cajon?.nombre ?? null}
    />
  );
}

/**
 * **Ajustes del TPV › Formas de pago y propinas** (Richi, 6-dic: «no veo el tema pagos, si aceptar
 * Bizum, cheques y todo eso»): lo que estaba al fondo de «La caja», con su apartado. Cada forma de
 * pago, qué hace en Estook; las que se encienden, con su interruptor. Se guarda con lo mismo que la
 * caja (`guardar_ajustes_de_la_caja`).
 */
export function LosCobrosEnAjustes() {
  const caja = usarLaCaja();
  if (caja.data === undefined)
    return <CargandoOFallo que="las formas de pago" error={caja.error} />;
  return (
    <ElFormulario
      parte="cobros"
      inicial={caja.data.ajustes}
      cajon={caja.data.cajon?.nombre ?? null}
    />
  );
}

function ElFormulario({
  parte,
  inicial,
  cajon,
}: {
  readonly parte: 'caja' | 'cobros';
  readonly inicial: AjustesDeLaCaja;
  readonly cajon: string | null;
}) {
  const { cliente } = usarSesion();
  const recargar = usarRecargarLaCaja();
  const [ajustes, setAjustes] = useState<LosAjustes>(() => conLoDeFabrica(inicial));
  const [retirar, setRetirar] = useState(() => enLaCasilla(conLoDeFabrica(inicial).retirarDesde));
  const [avisar, setAvisar] = useState(() => enLaCasilla(conLoDeFabrica(inicial).avisarDesde));
  const [fondo, setFondo] = useState(
    inicial.fondoDeSiempre === null ? '' : enLaCasilla(inicial.fondoDeSiempre),
  );
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [guardado, setGuardado] = useState(false);

  async function guardar(nuevos: LosAjustes) {
    setAjustes(nuevos);
    setFallo(null);
    setGuardado(false);
    const r = await cliente.ejecutar('guardar_ajustes_de_la_caja', {
      caja_la_abren: nuevos.cajaLaAbren,
      recuento_al_abrir: nuevos.recuentoAlAbrir,
      contar_a_ciegas: nuevos.contarACiegas,
      fondo_de_siempre: nuevos.fondoDeSiempre,
      con_bizum: nuevos.conBizum,
      con_cheque: nuevos.conCheque,
      contar_escribiendo: nuevos.contarEscribiendo,
      propinas_en_el_cajon: nuevos.propinasEnElCajon,
      retirar_desde: nuevos.retirarDesde,
      avisar_desde: nuevos.avisarDesde,
      // Una API de antes no lo entiende (y rechaza lo que no conoce): solo si ya lo dice.
      ...(inicial.liberarAlCobrar !== undefined
        ? { liberar_al_cobrar: nuevos.liberarAlCobrar }
        : {}),
      ...(inicial.conDescuentos !== undefined ? { con_descuentos: nuevos.conDescuentos } : {}),
    });
    if (r.ok) {
      setGuardado(true);
      await recargar();
    } else setFallo(r.error);
  }

  const cambiar = (que: Partial<LosAjustes>) => void guardar({ ...ajustes, ...que });

  return (
    <div className="flex flex-col gap-e4">
      <h2 className="text-pantalla font-bold">
        {parte === 'caja' ? 'La caja' : 'Formas de pago y propinas'}
      </h2>
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {guardado && <p className="font-bold text-bien">Guardado.</p>}
      <div className="gap-e4 @min-[51em]:columns-2">
        {parte === 'caja' && (
          <Apartado titulo="Abrir y cerrar">
            <div className="flex flex-col gap-e2">
              <span>Quién puede abrir y cerrar la caja</span>
              <div
                // Si los dos no caben en fila con la letra elegida, el segundo baja (0162, entrega 4).
                className="inline-flex w-fit max-w-full flex-wrap rounded-[22px] border border-borde bg-fondo p-e1"
                role="group"
              >
                {(
                  [
                    ['encargados', 'Encargados'],
                    ['todos', 'También camareros'],
                  ] as const
                ).map(([valor, texto]) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={ajustes.cajaLaAbren === valor}
                    onClick={() => {
                      cambiar({ cajaLaAbren: valor });
                    }}
                    className={`min-h-toque whitespace-nowrap rounded-redondo px-e4 font-bold ${
                      ajustes.cajaLaAbren === valor
                        ? 'bg-naranja text-sobre-naranja'
                        : 'text-texto-suave'
                    }`}
                  >
                    {texto}
                  </button>
                ))}
              </div>
              <span className="text-secundario text-texto-tenue">
                {ajustes.cajaLaAbren === 'todos'
                  ? 'Cualquiera del equipo, con su PIN. Lo contado queda a su nombre.'
                  : 'Gerente y jefe de sala, con su PIN. Si abre otro, lo aprueba uno de ellos.'}
              </span>
            </div>
            <Interruptor
              nombre="Recuento obligatorio al abrir"
              detalle={
                ajustes.recuentoAlAbrir
                  ? 'Encendido: al abrir, siempre se cuenta'
                  : 'Apagado: «Contar» o «Está correcto»'
              }
              encendido={ajustes.recuentoAlAbrir}
              alCambiar={(v) => {
                cambiar({ recuentoAlAbrir: v });
              }}
            />
            <label className="flex items-center justify-between gap-e3">
              <span className="flex flex-col">
                <span>El fondo de siempre</span>
                <span className="text-secundario text-texto-tenue">
                  Lo que se propone dejar para mañana. Vacío: lo de la última vez.
                </span>
              </span>
              <input
                inputMode="decimal"
                value={fondo}
                placeholder="0,00"
                onChange={(e) => {
                  setFondo(e.currentTarget.value);
                }}
                onBlur={() => {
                  const c = fondo.trim() === '' ? null : deEurosACentimos(fondo);
                  if (c !== ajustes.fondoDeSiempre && (c !== null || fondo.trim() === '')) {
                    cambiar({ fondoDeSiempre: c });
                  }
                }}
                className="w-[8ch] rounded-chico border border-borde bg-fondo px-e2 py-e1 text-right font-bold tabular-nums"
              />
            </label>
          </Apartado>
        )}

        {parte === 'caja' && (
          <Apartado titulo="Al contar el cajón">
            <Interruptor
              nombre="Contar a ciegas"
              detalle="No se ve lo que debería haber hasta acabar"
              encendido={ajustes.contarACiegas}
              alCambiar={(v) => {
                cambiar({ contarACiegas: v });
              }}
            />
            <Interruptor
              nombre="Contar escribiendo el total"
              detalle="Además de billete a billete. Al abrir, al entregar y al cerrar"
              encendido={ajustes.contarEscribiendo}
              alCambiar={(v) => {
                cambiar({ contarEscribiendo: v });
              }}
            />
          </Apartado>
        )}

        {parte === 'caja' && (
          <Apartado titulo="Avisos">
            <Cifra
              nombre="Retirar, si el cajón pasa de"
              valor={retirar}
              alEscribir={setRetirar}
              alSoltar={() => {
                const c = deEurosACentimos(retirar);
                if (c === null || c < 5000) setRetirar(enLaCasilla(ajustes.retirarDesde));
                else if (c !== ajustes.retirarDesde) cambiar({ retirarDesde: c });
              }}
            />
            <Cifra
              nombre="Al gerente, si falta o sobra más de"
              valor={avisar}
              alEscribir={setAvisar}
              alSoltar={() => {
                const c = deEurosACentimos(avisar);
                if (c === null || c < 100) setAvisar(enLaCasilla(ajustes.avisarDesde));
                else if (c !== ajustes.avisarDesde) cambiar({ avisarDesde: c });
              }}
            />
          </Apartado>
        )}

        {parte === 'cobros' && (
          <Apartado titulo="Formas de pago">
            <Fija
              nombre="Efectivo"
              detalle="Abre el cajón y da el cambio. En el comandero se deja para la caja"
            />
            <Fija
              nombre="Tarjeta"
              detalle="Con el datáfono del local. Estook apunta lo cobrado para el cierre"
            />
            <Interruptor
              nombre="Bizum"
              detalle="Al móvil del local. Estook solo lo apunta"
              encendido={ajustes.conBizum}
              alCambiar={(v) => {
                cambiar({ conBizum: v });
              }}
            />
            <Interruptor
              nombre="Cheque restaurante"
              detalle="Pluxee, Edenred, Up… No dan cambio. Al cerrar se cuentan aparte"
              encendido={ajustes.conCheque}
              alCambiar={(v) => {
                cambiar({ conCheque: v });
              }}
            />
            {inicial.conDescuentos !== undefined && (
              // **Descuentos** (0173; Richi, 9-dic): apagado de fábrica. Encendido, al cobrar sale
              // «Aplicar descuento», pequeño bajo la cifra: 5, 10, 20 % u otro.
              <Interruptor
                nombre="Descuentos"
                detalle={
                  ajustes.conDescuentos
                    ? 'Al cobrar sale «Aplicar descuento»: 5, 10, 20 % u otro. Salen en el cierre de caja'
                    : 'Apagado: al cobrar no sale'
                }
                encendido={ajustes.conDescuentos}
                alCambiar={(v) => {
                  cambiar({ conDescuentos: v });
                }}
              />
            )}
          </Apartado>
        )}

        {parte === 'cobros' && inicial.liberarAlCobrar !== undefined && (
          // **«Liberar mesa después del cobro»** (0167): cómo sale la casilla al cobrar una mesa.
          // Apagado de fábrica (0170): «mejor confundirse y no liberarla».
          <Apartado titulo="Al cobrar una mesa">
            <Interruptor
              nombre="Liberar la mesa al cobrarla entera"
              detalle={
                ajustes.liberarAlCobrar
                  ? 'Encendido: pagada del todo y servida, queda libre. Se puede desmarcar en cada cobro'
                  : 'Apagado (recomendado): pagada, sigue abierta con su cuenta hasta tocar «Liberar»'
              }
              encendido={ajustes.liberarAlCobrar}
              alCambiar={(v) => {
                cambiar({ liberarAlCobrar: v });
              }}
            />
            <p className="rounded-grande bg-info-suave p-e3 text-secundario text-texto">
              Con algo por cobrar o por servir, la mesa nunca se libera sola. Liberarla no hace
              ningún ticket: cada cobro ya tiene el suyo.
            </p>
          </Apartado>
        )}

        {parte === 'cobros' && (
          <Apartado titulo="Propinas en efectivo">
            <Interruptor
              nombre="Las propinas se quedan en el cajón"
              detalle={
                ajustes.propinasEnElCajon
                  ? 'Encendido: la caja las cuenta y al cerrar te dice cuánto sacar'
                  : 'Apagado: van a un bote aparte'
              }
              encendido={ajustes.propinasEnElCajon}
              alCambiar={(v) => {
                cambiar({ propinasEnElCajon: v });
              }}
            />
            <p className="rounded-grande bg-info-suave p-e3 text-secundario text-texto">
              Al cobrar en efectivo sale <b>«Han dejado propina»</b>: todo el cambio o una cantidad.{' '}
              {ajustes.propinasEnElCajon ? (
                <>
                  La caja <b>la cuenta</b>: al cerrar espera el dinero con las propinas.
                </>
              ) : (
                <>
                  La caja <b>no la cuenta</b>: al cerrar espera el dinero sin las propinas.
                </>
              )}
            </p>
          </Apartado>
        )}

        {parte === 'caja' && (
          <Apartado titulo="Cajón">
            <div className="flex items-center justify-between gap-e3">
              <span>{cajon ?? 'Este aparato no tiene cajón'}</span>
              <span className="text-secundario text-texto-tenue">Se cambia en Aparatos</span>
            </div>
            {ajustes.fondoDeSiempre !== null && (
              <span className="text-secundario text-texto-tenue">
                Fondo de siempre: {eurosConSimbolo(ajustes.fondoDeSiempre)}
              </span>
            )}
          </Apartado>
        )}
      </div>
      <p className="text-secundario text-texto-tenue">
        Lo ve quien lleva los Ajustes del TPV (gerente, area manager y dirección).
        {parte === 'caja' && ' Las formas de pago y las propinas, en su apartado.'}
      </p>
    </div>
  );
}

function Apartado({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <section
      aria-label={titulo}
      className="mb-e4 flex break-inside-avoid flex-col gap-e3 rounded-mayor bg-superficie p-e4"
    >
      <h3 className="text-etiqueta font-bold uppercase tracking-wider text-texto-tenue">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

/** Una forma de pago que va siempre: sin interruptor, con «Siempre» a la derecha. */
function Fija({ nombre, detalle }: { readonly nombre: string; readonly detalle: string }) {
  return (
    <div className="flex items-center justify-between gap-e3">
      <span className="flex min-w-0 flex-col">
        <span>{nombre}</span>
        <span className="text-secundario text-texto-tenue">{detalle}</span>
      </span>
      <span className="shrink-0 text-secundario font-bold text-texto-tenue">Siempre</span>
    </div>
  );
}

export function Interruptor({
  nombre,
  detalle,
  encendido,
  alCambiar,
  fuerte = false,
}: {
  readonly nombre: string;
  readonly detalle: string;
  /** El nombre en negrita, si lo de al lado va así. */
  readonly fuerte?: boolean;
  readonly encendido: boolean;
  readonly alCambiar: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-e3">
      <span className="flex min-w-0 flex-col">
        <span className={fuerte ? 'font-bold' : undefined}>{nombre}</span>
        <span className="text-secundario text-texto-tenue">{detalle}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={encendido}
        aria-label={nombre}
        onClick={() => {
          alCambiar(!encendido);
        }}
        className={`relative h-8 w-14 shrink-0 rounded-redondo transition-colors ${encendido ? 'bg-bien' : 'bg-borde'}`}
      >
        <span
          className={`absolute top-1 size-6 rounded-redondo bg-fondo transition-[left] ${encendido ? 'left-7' : 'left-1'}`}
        />
      </button>
    </div>
  );
}

/** Una cifra en euros que se escribe y se guarda al soltarla. */
function Cifra({
  nombre,
  valor,
  alEscribir,
  alSoltar,
}: {
  readonly nombre: string;
  readonly valor: string;
  readonly alEscribir: (texto: string) => void;
  readonly alSoltar: () => void;
}) {
  return (
    <label className="flex items-center justify-between gap-e3">
      <span>{nombre}</span>
      <span className="flex items-center gap-e1">
        <input
          inputMode="decimal"
          value={valor}
          onChange={(e) => {
            alEscribir(e.currentTarget.value);
          }}
          onBlur={alSoltar}
          className="w-[9ch] rounded-chico border border-borde bg-fondo px-e2 py-e1 text-right font-bold tabular-nums"
        />
        <span className="font-bold">€</span>
      </span>
    </label>
  );
}
