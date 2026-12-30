import { useState, type ReactNode } from 'react';
import { BILLETES_PARA_PAGAR, lasCifrasDelTelefono } from '@estook/dominio';
import { Hoja, usarElReloj } from '@estook/ui';
import {
  IconoBien,
  IconoCajon,
  IconoCalendario,
  IconoCobrar,
  IconoFogon,
  IconoMoto,
  IconoMovil,
  IconoParaLlevar,
  type Icono,
} from '@estook/iconos';
import type { ElEnvioDeLlevar } from '../datos/tipos.ts';
import { usarElClienteDeLlevar, usarLasCalles } from '../ganchos/usarLoDeLlevar.ts';
import { usarLaCaja } from '../ganchos/usarLaCaja.ts';
import { euros, eurosConSimbolo, laHora, laHoraDeHoy, losCuartosDeAhora } from '../logica/texto.ts';
import { LasCalles } from './LasCalles.tsx';
import {
  loQueFalta,
  sobreLas,
  type ElClienteDelPedido,
  type LosMinutosDeLlevar,
} from './logica.ts';

/**
 * **La hoja del cliente** (M29 · 1 · 1, 0181; maqueta del 11-dic): primero el cliente, luego lo que pide.
 * ¿Cómo se lo lleva?, el teléfono y el nombre (**si ya ha pedido, se le recuerda**: «Usar» pone su nombre y
 * su dirección), la calle si va a domicilio, ¿para cuándo? —lo antes posible, con el tiempo de preparación
 * de Ajustes, o a una hora— y ¿cómo paga?, con cuánto si es en efectivo, para que el repartidor lleve el
 * cambio. «Seguir con el pedido» deja la venta a su nombre.
 *
 * **A domicilio, la hora es la de llegar a su casa** (0253): lo antes posible suma lo que se tarda en llegar.
 * La calle se busca sola al escribirla, y abajo se dice el envío y el pedido mínimo del local (0257). Las
 * calles son una ayuda: se escribe lo que se quiera y se sigue igual.
 */
export function LaHojaDelCliente({
  inicial,
  minutos,
  envio,
  cambiar = false,
  haciendo = false,
  alSeguir,
  alCerrar,
}: {
  readonly inicial: ElClienteDelPedido;
  readonly minutos: LosMinutosDeLlevar;
  /** El envío y el pedido mínimo del local. */
  readonly envio: ElEnvioDeLlevar;
  /** «Cambiar los datos» de un pedido ya mandado (0253): la misma hoja, y guarda en vez de seguir. */
  readonly cambiar?: boolean;
  readonly haciendo?: boolean;
  readonly alSeguir: (cliente: ElClienteDelPedido) => void;
  readonly alCerrar: () => void;
}) {
  const [c, setC] = useState(inicial);
  const [intentado, setIntentado] = useState(false);
  const ahora = usarElReloj(60_000);
  const cuartos = losCuartosDeAhora(new Date(ahora), 5);
  // La hora de uno ya programado, si no es de las de la fila, sale en «Otra hora».
  const [otraHora, setOtraHora] = useState(
    () =>
      inicial.paraLas !== null &&
      !cuartos.some((cuarto) => cuarto.getTime() === inicial.paraLas?.getTime()),
  );
  const conocido = usarElClienteDeLlevar(c.telefono).data ?? null;
  // Bizum, si el local lo usa (0180, 4.2): el mismo ajuste que la venta rápida.
  const conBizum = usarLaCaja().data?.ajustes.conBizum === true || inicial.forma === 'bizum';
  // «Usar» ya puesto: el aviso no vuelve a salir para el mismo teléfono.
  const [usado, setUsado] = useState<string | null>(null);
  // Las calles salen al escribirla, y no con la que ya estaba ni con la que se acaba de elegir.
  const [escribiendoLaCalle, setEscribiendoLaCalle] = useState(false);
  const parecidas = usarLasCalles(c.direccion, c.como === 'domicilio' && escribiendoLaCalle);
  const calles = parecidas.some((x) => x.texto === c.direccion.trim()) ? [] : parecidas;
  const dejarLaCalle = () => {
    setEscribiendoLaCalle(false);
  };
  // En un pedido que ya iba a domicilio, su envío es el que se le dijo: no se repite aquí.
  const conElEnvio = c.como === 'domicilio' && !(cambiar && inicial.como === 'domicilio');
  const poner = (cambios: Partial<ElClienteDelPedido>) => {
    setC((antes) => ({ ...antes, ...cambios }));
  };
  const falta = loQueFalta(c);

  return (
    <Hoja
      abierta
      enMedio
      amplia
      titulo={cambiar ? 'Cambiar los datos' : 'Para llevar del local'}
      alCerrar={alCerrar}
      pie={
        <div className="flex flex-col gap-e2">
          {intentado && falta !== null && (
            <p role="alert" className="text-center letra-[13px] font-bold text-mal">
              {falta}
            </p>
          )}
          <button
            type="button"
            disabled={haciendo}
            onClick={() => {
              setIntentado(true);
              if (falta === null) alSeguir(c);
            }}
            className="min-h-[3.25rem] w-full rounded-[14px] letra-[16px] font-extrabold boton-naranja disabled:opacity-60"
          >
            {cambiar ? 'Guardar' : 'Seguir con el pedido'}
          </button>
        </div>
      }
    >
      {!cambiar && (
        <p className="mb-e3 letra-[13.5px] font-semibold text-texto-tenue">
          Primero, el cliente; luego, lo que pide.
        </p>
      )}
      <div className="grid items-start gap-[18px] md:grid-cols-2">
        <div className="flex flex-col gap-[10px]">
          <Pregunta>¿Cómo se lo lleva?</Pregunta>
          <div className="grid grid-cols-2 gap-e2">
            <Eleccion
              icono={IconoParaLlevar}
              tono="bg-[var(--info-tinte)] text-info"
              puesta={c.como === 'recoge'}
              alElegir={() => {
                poner({ como: 'recoge' });
              }}
              texto="Lo recoge"
              debajo="Pasa por el local"
            />
            <Eleccion
              icono={IconoMoto}
              tono="bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]"
              puesta={c.como === 'domicilio'}
              alElegir={() => {
                poner({ como: 'domicilio' });
              }}
              texto="A domicilio"
              debajo="Lo lleva tu repartidor"
            />
          </div>
          <div className="grid grid-cols-2 gap-e2">
            <Campo
              etiqueta="Teléfono"
              valor={c.telefono}
              tipo="tel"
              maximo={20}
              alCambiar={(telefono) => {
                poner({ telefono });
              }}
            />
            <Campo
              etiqueta="Nombre"
              valor={c.nombre}
              maximo={40}
              alCambiar={(nombre) => {
                poner({ nombre });
              }}
            />
          </div>
          {conocido !== null && usado !== lasCifrasDelTelefono(c.telefono) && (
            <div className="flex items-center gap-[10px] rounded-[14px] bg-bien-suave py-[9px] pl-e3 pr-[10px] letra-[13px] font-bold leading-[1.25] text-bien">
              <IconoBien size={18} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1">
                {conocido.veces === 1
                  ? `${conocido.nombre} ya ha pedido 1 vez`
                  : `${conocido.nombre} ya ha pedido ${String(conocido.veces)} veces`}
                {conocido.direccion !== null && (
                  <small className="block font-semibold text-texto-suave">
                    {[conocido.direccion, conocido.piso].filter((x) => x !== null).join(', ')}
                  </small>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setUsado(lasCifrasDelTelefono(c.telefono));
                  dejarLaCalle();
                  poner({
                    nombre: conocido.nombre,
                    ...(conocido.direccion === null
                      ? {}
                      : {
                          direccion: conocido.direccion,
                          piso: conocido.piso ?? '',
                          nota: conocido.nota ?? '',
                        }),
                  });
                }}
                className="h-9 shrink-0 rounded-[10px] bg-bien px-e3 letra-[13px] font-extrabold text-white"
              >
                Usar
              </button>
            </div>
          )}
          {c.como === 'domicilio' && (
            <div className="grid grid-cols-2 gap-e2">
              <Campo
                etiqueta="Calle y número"
                valor={c.direccion}
                maximo={120}
                ancho
                pista="Calle, número"
                alCambiar={(direccion) => {
                  setEscribiendoLaCalle(true);
                  poner({ direccion });
                }}
              />
              {calles.length > 0 && (
                <div className="col-span-2">
                  <LasCalles
                    calles={calles}
                    alElegir={(calle) => {
                      dejarLaCalle();
                      poner({ direccion: calle.texto });
                    }}
                  />
                </div>
              )}
              <Campo
                etiqueta="Piso y puerta"
                valor={c.piso}
                maximo={40}
                pista="2.º B"
                alEntrar={dejarLaCalle}
                alCambiar={(piso) => {
                  poner({ piso });
                }}
              />
              <Campo
                etiqueta="Para el repartidor"
                valor={c.nota}
                maximo={120}
                pista="Si quieres"
                alEntrar={dejarLaCalle}
                alCambiar={(nota) => {
                  poner({ nota });
                }}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-[10px]">
          <Pregunta>¿Para cuándo?</Pregunta>
          <div className="grid grid-cols-2 gap-e2">
            <Eleccion
              icono={IconoFogon}
              tono="bg-bien-suave text-bien"
              puesta={c.paraLas === null}
              alElegir={() => {
                setOtraHora(false);
                poner({ paraLas: null });
              }}
              texto="Lo antes posible"
              debajo={`Sobre las ${sobreLas(c.como, minutos, ahora)}`}
            />
            <Eleccion
              icono={IconoCalendario}
              tono="bg-[var(--violeta-tinte)] text-[var(--violeta-letra)]"
              puesta={c.paraLas !== null}
              alElegir={() => {
                if (c.paraLas === null) poner({ paraLas: cuartos[1] ?? cuartos[0] ?? null });
              }}
              texto="Programar"
              debajo="A una hora"
            />
          </div>
          {c.paraLas !== null && (
            <div className="flex flex-col gap-e2">
              <div className="flex flex-wrap gap-[6px]">
                {cuartos.map((cuarto) => (
                  <Chip
                    key={cuarto.getTime()}
                    puesto={!otraHora && c.paraLas?.getTime() === cuarto.getTime()}
                    alTocar={() => {
                      setOtraHora(false);
                      poner({ paraLas: cuarto });
                    }}
                  >
                    {laHora(cuarto.toISOString())}
                  </Chip>
                ))}
                <Chip
                  puesto={otraHora}
                  alTocar={() => {
                    setOtraHora(true);
                  }}
                >
                  Otra hora
                </Chip>
              </div>
              {otraHora && (
                <label className="flex flex-col gap-1 letra-[12.5px] font-bold text-texto-tenue">
                  ¿A qué hora?
                  <input
                    type="time"
                    defaultValue={laHora(c.paraLas.toISOString())}
                    onChange={(e) => {
                      const cuando = laHoraDeHoy(e.target.value, new Date(Date.now()));
                      if (cuando !== null) poner({ paraLas: cuando });
                    }}
                    className={CLASE_DEL_CAMPO}
                  />
                </label>
              )}
            </div>
          )}

          <Pregunta>¿Cómo paga?</Pregunta>
          <div className={`grid gap-e2 ${conBizum ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <Eleccion
              icono={IconoCajon}
              tono="bg-bien-suave text-bien"
              puesta={c.forma === 'efectivo'}
              alElegir={() => {
                poner({ forma: 'efectivo' });
              }}
              texto="Efectivo"
            />
            <Eleccion
              icono={IconoCobrar}
              tono="bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]"
              puesta={c.forma === 'tarjeta'}
              alElegir={() => {
                poner({ forma: 'tarjeta', pagaCon: null });
              }}
              texto="Tarjeta"
            />
            {conBizum && (
              <Eleccion
                icono={IconoMovil}
                tono="bg-info-suave text-info"
                puesta={c.forma === 'bizum'}
                alElegir={() => {
                  poner({ forma: 'bizum', pagaCon: null });
                }}
                texto="Bizum"
              />
            )}
          </div>
          {c.forma === 'efectivo' && (
            <>
              <Pregunta>¿Con cuánto paga?</Pregunta>
              <div className="flex flex-wrap gap-[6px]">
                <Chip
                  puesto={c.pagaCon === null}
                  alTocar={() => {
                    poner({ pagaCon: null });
                  }}
                >
                  Justo
                </Chip>
                {BILLETES_PARA_PAGAR.map((b) => (
                  <Chip
                    key={b}
                    puesto={c.pagaCon === b}
                    alTocar={() => {
                      poner({ pagaCon: b });
                    }}
                  >
                    {euros(b).replace(/,00$/, '')} €
                  </Chip>
                ))}
              </div>
            </>
          )}
          {conElEnvio && <ElEnvioYElMinimo envio={envio} />}
        </div>
      </div>
    </Hoja>
  );
}

/** Lo que se le dice al cliente antes de colgar (la maqueta del reparto): el envío y el pedido mínimo. */
function ElEnvioYElMinimo({ envio }: { readonly envio: ElEnvioDeLlevar }) {
  const filas = [
    ...(envio.envioCentimos === null
      ? []
      : [
          {
            que: 'Envío a domicilio',
            como: envio.envioCentimos === 0 ? 'No se cobra' : 'Se suma solo al pedido',
            cuanto: envio.envioCentimos === 0 ? 'Gratis' : eurosConSimbolo(envio.envioCentimos),
          },
        ]),
    ...(envio.pedidoMinimoCentimos === null || envio.pedidoMinimoCentimos === 0
      ? []
      : [
          {
            que: 'Pedido mínimo',
            como: 'Si no llega, avisa y deja seguir',
            cuanto: eurosConSimbolo(envio.pedidoMinimoCentimos),
          },
        ]),
  ];
  if (filas.length === 0) return null;
  return (
    <ul className="mt-1 rounded-[18px] border border-[var(--linea-vidrio)] bg-[var(--relieve)] px-[14px] py-[6px] letra-[15px] font-semibold">
      {filas.map((f, i) => (
        <li
          key={f.que}
          className={`flex items-baseline gap-[10px] py-2 ${i > 0 ? 'border-t border-[var(--linea-vidrio)]' : ''}`}
        >
          <span className="min-w-0 flex-1">
            {f.que}
            <small className="block letra-[13px] text-texto-tenue">{f.como}</small>
          </span>
          <b className="shrink-0 tabular-nums">{f.cuanto}</b>
        </li>
      ))}
    </ul>
  );
}

const CLASE_DEL_CAMPO =
  'h-[46px] w-full rounded-[13px] border-[1.5px] border-[var(--linea-vidrio-fuerte)] bg-[var(--vidrio-firme)] px-[13px] letra-[15px] font-semibold text-texto focus:border-naranja focus:shadow-[0_0_0_3px_var(--naranja-tinte)] focus:outline-none';

function Pregunta({ children }: { readonly children: string }) {
  return <p className="mt-1 letra-[13px] font-extrabold text-texto-tenue">{children}</p>;
}

function Campo({
  etiqueta,
  valor,
  alCambiar,
  maximo,
  tipo = 'text',
  pista,
  ancho = false,
  alEntrar,
}: {
  readonly etiqueta: string;
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
  readonly maximo: number;
  readonly tipo?: 'text' | 'tel';
  readonly pista?: string;
  readonly ancho?: boolean;
  readonly alEntrar?: () => void;
}) {
  return (
    <label
      className={`flex flex-col gap-1 letra-[12.5px] font-bold text-texto-tenue ${ancho ? 'col-span-2' : ''}`}
    >
      {etiqueta}
      <input
        type={tipo}
        inputMode={tipo === 'tel' ? 'tel' : undefined}
        autoComplete="off"
        value={valor}
        maxLength={maximo}
        placeholder={pista}
        onFocus={alEntrar}
        onChange={(e) => {
          alCambiar(e.target.value);
        }}
        className={CLASE_DEL_CAMPO}
      />
    </label>
  );
}

/** Una de dos, grande, con su baldosa de color (maqueta). */
function Eleccion({
  icono: Dibujo,
  tono,
  puesta,
  alElegir,
  texto,
  debajo,
}: {
  readonly icono: Icono;
  readonly tono: string;
  readonly puesta: boolean;
  readonly alElegir: () => void;
  readonly texto: string;
  readonly debajo?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesta}
      onClick={alElegir}
      className={[
        'flex min-h-[60px] items-center gap-[10px] rounded-[15px] border-[1.5px] px-e3 text-left font-extrabold leading-[1.2]',
        puesta
          ? 'border-naranja bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]'
          : 'border-[var(--linea-vidrio-fuerte)] bg-[var(--relieve)] text-texto',
      ].join(' ')}
    >
      <span className={`grid size-[34px] shrink-0 place-items-center rounded-[10px] ${tono}`}>
        <Dibujo size={19} aria-hidden />
      </span>
      <span className="min-w-0">
        {texto}
        {debajo !== undefined && (
          <small className="block letra-[12px] font-semibold text-texto-tenue">{debajo}</small>
        )}
      </span>
    </button>
  );
}

function Chip({
  puesto,
  alTocar,
  children,
}: {
  readonly puesto: boolean;
  readonly alTocar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesto}
      onClick={alTocar}
      className={[
        'h-10 rounded-[11px] px-e3 letra-[14px] font-bold tabular-nums',
        puesto ? 'bg-naranja text-white' : 'bg-[var(--relieve-fuerte)] text-texto',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
