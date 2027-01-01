import { useId, useState, type ReactNode } from 'react';
import {
  esUnCodigoPostal,
  esUnTelefonoEntero,
  seLlegaA,
  type FormaEnLaPuerta,
  type FraseDeLaTienda,
} from '@estook/dominio';
import {
  IconoAnadir,
  IconoCartera,
  IconoCobrar,
  IconoFlechaIzquierda,
  IconoMovil,
  IconoQuitar,
} from '@estook/iconos';
import { laCuenta, losBilletes, type LineaParaVer } from './elCarrito.ts';
import { EstaCerrada } from './LaCartaDePedir.tsx';
import type { LaTienda, LaTiendaAhora } from './laTienda.ts';
import { usarElHabla } from './ganchos/usarElHabla.ts';
import { elNombre, euros, loQuePone, losAlergenosEnLetra } from './piezas.tsx';

export type LaFormaDePagar = FormaEnLaPuerta | 'ahora' | 'aqui';

/** Cómo se puede pagar en esta tienda, en el orden en que sale. Nunca ninguna. */
export function lasFormasDePagar(
  tienda: Pick<LaTienda, 'pagaAqui' | 'pagaOnline' | 'formasEnLaPuerta'>,
  como: 'recoge' | 'domicilio',
): readonly LaFormaDePagar[] {
  const online = tienda.pagaOnline === true;
  const aqui: readonly LaFormaDePagar[] = como === 'recoge' ? ['aqui'] : tienda.formasEnLaPuerta;
  return [
    ...(online ? (['ahora'] as const) : []),
    ...(online && tienda.pagaAqui === false ? [] : aqui),
  ];
}

/** La que ha elegido, si aquí se puede. Sin elegir, con tarjeta si la hay; en la puerta se pregunta. */
export function laFormaElegida(
  datos: Pick<LosDatos, 'forma'>,
  como: 'recoge' | 'domicilio',
  tienda: Pick<LaTienda, 'pagaAqui' | 'pagaOnline' | 'formasEnLaPuerta'>,
): LaFormaDePagar | null {
  const formas = lasFormasDePagar(tienda, como);
  if (datos.forma !== null && formas.includes(datos.forma)) return datos.forma;
  return formas.includes('ahora') ? 'ahora' : como === 'recoge' ? 'aqui' : null;
}

export interface LosDatos {
  readonly nombre: string;
  readonly telefono: string;
  readonly correo: string;
  readonly codigoPostal: string;
  readonly calle: string;
  readonly piso: string;
  readonly nota: string;
  /** `ahora`: con tarjeta, al pedir (0267). `aqui`: al recogerlo. */
  readonly forma: LaFormaDePagar | null;
  readonly pagaCon: number | null;
  /** El instante elegido; nulo, lo antes posible. */
  readonly paraLas: string | null;
}
export const SIN_DATOS: LosDatos = {
  nombre: '',
  telefono: '',
  correo: '',
  codigoPostal: '',
  calle: '',
  piso: '',
  nota: '',
  forma: null,
  pagaCon: null,
  paraLas: null,
};

const ICONO_DE_LA_FORMA = {
  ahora: IconoCobrar,
  aqui: IconoCartera,
  efectivo: IconoCartera,
  tarjeta: IconoCobrar,
  bizum: IconoMovil,
} as const;

const FRASE_DE_LA_FORMA = {
  ahora: 'con_tarjeta_ahora',
  aqui: 'al_recogerlo',
  efectivo: 'efectivo',
  tarjeta: 'tarjeta',
  bizum: 'bizum',
} as const satisfies Readonly<Record<LaFormaDePagar, FraseDeLaTienda>>;

/** Si un correo tiene pinta de correo. Quien de verdad lo mira es el servidor. */
const pareceUnCorreo = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c);

/** Lo primero que falta para pedir, en el orden en que se lee; nulo, nada. */
export function loPrimeroQueFalta(
  datos: LosDatos,
  como: 'recoge' | 'domicilio',
  tienda: Pick<LaTienda, 'codigosPostales' | 'pagaAqui' | 'pagaOnline' | 'formasEnLaPuerta'>,
): Extract<
  FraseDeLaTienda,
  'nombre' | 'telefono' | 'correo' | 'codigo_postal' | 'calle' | 'como_pagas'
> | null {
  if (como === 'domicilio') {
    if (!esUnCodigoPostal(datos.codigoPostal)) return 'codigo_postal';
    if (!seLlegaA(tienda.codigosPostales, datos.codigoPostal)) return 'codigo_postal';
    if (datos.calle.trim().length < 3) return 'calle';
  }
  if (datos.nombre.trim() === '') return 'nombre';
  if (!esUnTelefonoEntero(datos.telefono)) return 'telefono';
  if (datos.correo.trim() !== '' && !pareceUnCorreo(datos.correo.trim())) return 'correo';
  if (laFormaElegida(datos, como, tienda) === null) return 'como_pagas';
  return null;
}

/** Escrito pero mal no es que falte: se dice distinto. */
function yaHaEscrito(datos: LosDatos, cual: FraseDeLaTienda): boolean {
  const escrito: Readonly<Partial<Record<FraseDeLaTienda, string>>> = {
    codigo_postal: datos.codigoPostal,
    calle: datos.calle,
    telefono: datos.telefono,
    correo: datos.correo,
  };
  return (escrito[cual] ?? '').trim() !== '';
}

/** **Tu pedido**: lo que lleva, renglón a renglón, a qué hora, sus datos, cómo paga y un botón. */
export function TuPedido({
  tienda,
  ahora,
  lineas,
  como,
  datos,
  aviso,
  pidiendo,
  volver,
  alCambiarLaLinea,
  alCambiarLosDatos,
  pedir,
}: {
  readonly tienda: LaTienda;
  readonly ahora: LaTiendaAhora;
  readonly lineas: readonly LineaParaVer[];
  readonly como: 'recoge' | 'domicilio';
  readonly datos: LosDatos;
  readonly aviso: string | null;
  readonly pidiendo: boolean;
  readonly volver: () => void;
  readonly alCambiarLaLinea: (linea: LineaParaVer, cuantas: number) => void;
  readonly alCambiarLosDatos: (parte: Partial<LosDatos>) => void;
  readonly pedir: () => void;
}) {
  const { lengua, di } = usarElHabla();
  const [intentado, setIntentado] = useState(false);
  const cuenta = laCuenta(lineas, tienda, como);
  const aCasa = como === 'domicilio';
  const falta = loPrimeroQueFalta(datos, como, tienda);
  const formas = lasFormasDePagar(tienda, como);
  const forma = laFormaElegida(datos, como, tienda);
  const horas = aCasa ? ahora.horasDeLlegar : ahora.horasDeRecoger;
  const mal = (cual: FraseDeLaTienda) => intentado && falta === cual;
  const codigos = tienda.codigosPostales.join(', ');
  const noLlega =
    aCasa &&
    esUnCodigoPostal(datos.codigoPostal) &&
    !seLlegaA(tienda.codigosPostales, datos.codigoPostal);
  const { vende } = tienda;

  return (
    <form
      className="to-pedido"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setIntentado(true);
        if (falta !== null) {
          document.querySelector<HTMLElement>(`[data-dato="${falta}"]`)?.focus();
          return;
        }
        if (!pidiendo) pedir();
      }}
    >
      <header className="to-cab">
        <button type="button" onClick={volver} aria-label={di('seguir')}>
          <IconoFlechaIzquierda size={20} />
        </button>
        <h1>{di('tu_pedido')}</h1>
      </header>
      {!ahora.abierta && <EstaCerrada tienda={tienda} ahora={ahora} />}
      {aviso !== null && (
        <p className="to-aviso" role="alert">
          {aviso}
        </p>
      )}

      <section aria-label={di('tu_pedido')} className="to-caja">
        {lineas.map((l) => {
          const nombre = elNombre(l.plato, lengua);
          return (
            <div key={`${l.platoId}-${l.opciones.join()}`} className="to-linea">
              <div className="to-cuantos">
                <button
                  type="button"
                  aria-label={di('quitar_este', { plato: nombre })}
                  onClick={() => {
                    alCambiarLaLinea(l, -1);
                  }}
                >
                  <IconoQuitar size={16} />
                </button>
                <output>{l.cantidad}</output>
                <button
                  type="button"
                  aria-label={di('anadir_este', { plato: nombre })}
                  onClick={() => {
                    alCambiarLaLinea(l, 1);
                  }}
                >
                  <IconoAnadir size={16} />
                </button>
              </div>
              <span>
                {nombre}
                {l.elegidas.length > 0 && (
                  <small>{l.elegidas.map((o) => loQuePone(o, lengua)).join(', ')}</small>
                )}
                {l.alergenos.length > 0 && (
                  <small>
                    {di('contiene', { alergenos: losAlergenosEnLetra(l.alergenos, lengua) })}
                  </small>
                )}
              </span>
              <b>{euros(l.importeCentimos)}</b>
            </div>
          );
        })}
        {cuenta.envases > 0 && (
          <Renglon
            nombre={di('envase')}
            veces={cuenta.envases}
            importe={euros(cuenta.envases * cuenta.envaseCentimos)}
          />
        )}
        {aCasa && tienda.envioCentimos !== null && (
          <Renglon
            nombre={di('envio')}
            importe={cuenta.envioCentimos === 0 ? di('gratis') : euros(cuenta.envioCentimos)}
          />
        )}
        <div className="to-total">
          <span>
            {di('total')}
            <small>{di('impuestos')}</small>
          </span>
          <b>{euros(cuenta.totalCentimos)}</b>
        </div>
        {cuenta.faltaParaElMinimo > 0 ? (
          <p className="to-falta">{di('minimo', { importe: euros(cuenta.faltaParaElMinimo) })}</p>
        ) : (
          cuenta.faltaParaElEnvioGratis !== null && (
            <p className="to-suave to-gratis">
              {di('para_el_gratis', { importe: euros(cuenta.faltaParaElEnvioGratis) })}
            </p>
          )
        )}
      </section>

      <h2>{di(aCasa ? 'para_casa' : 'para_recoger')}</h2>
      <section className="to-caja">
        <Dato etiqueta={di('hora')}>
          {(id) => (
            <select
              id={id}
              value={datos.paraLas ?? ''}
              onChange={(e) => {
                alCambiarLosDatos({ paraLas: e.target.value === '' ? null : e.target.value });
              }}
            >
              <option value="">
                {di('cuanto_antes')} · {String(aCasa ? ahora.llegaEn : ahora.listoEn)} min
              </option>
              {horas.map((h) => (
                <option key={h.instante} value={h.instante}>
                  {h.hora}
                </option>
              ))}
            </select>
          )}
        </Dato>
        {aCasa && (
          <>
            <Dato
              etiqueta={di('codigo_postal')}
              mal={mal('codigo_postal') || noLlega}
              ayuda={
                noLlega
                  ? di('no_llegamos', { codigo: datos.codigoPostal, codigos })
                  : di('repartimos_en', { codigos })
              }
            >
              {(id, de) => (
                <input
                  id={id}
                  aria-describedby={de}
                  data-dato="codigo_postal"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={5}
                  value={datos.codigoPostal}
                  onChange={(e) => {
                    alCambiarLosDatos({ codigoPostal: e.target.value.replace(/\D/g, '') });
                  }}
                />
              )}
            </Dato>
            <Dato etiqueta={di('calle')} mal={mal('calle')}>
              {(id) => (
                <input
                  id={id}
                  data-dato="calle"
                  autoComplete="street-address"
                  maxLength={110}
                  value={datos.calle}
                  onChange={(e) => {
                    alCambiarLosDatos({ calle: e.target.value });
                  }}
                />
              )}
            </Dato>
            <Dato etiqueta={di('piso')}>
              {(id) => (
                <input
                  id={id}
                  autoComplete="address-line2"
                  maxLength={40}
                  value={datos.piso}
                  onChange={(e) => {
                    alCambiarLosDatos({ piso: e.target.value });
                  }}
                />
              )}
            </Dato>
            <Dato etiqueta={di('nota')}>
              {(id) => (
                <input
                  id={id}
                  maxLength={120}
                  value={datos.nota}
                  onChange={(e) => {
                    alCambiarLosDatos({ nota: e.target.value });
                  }}
                />
              )}
            </Dato>
          </>
        )}
      </section>

      <h2>{di('tus_datos')}</h2>
      <section className="to-caja">
        <Dato etiqueta={di('nombre')} mal={mal('nombre')}>
          {(id) => (
            <input
              id={id}
              data-dato="nombre"
              autoComplete="given-name"
              maxLength={40}
              value={datos.nombre}
              onChange={(e) => {
                alCambiarLosDatos({ nombre: e.target.value });
              }}
            />
          )}
        </Dato>
        <Dato etiqueta={di('telefono')} mal={mal('telefono')}>
          {(id) => (
            <input
              id={id}
              data-dato="telefono"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={datos.telefono}
              onChange={(e) => {
                alCambiarLosDatos({ telefono: e.target.value });
              }}
            />
          )}
        </Dato>
        <Dato etiqueta={di('correo')} mal={mal('correo')} ayuda={di('para_el_correo')}>
          {(id, de) => (
            <input
              id={id}
              aria-describedby={de}
              data-dato="correo"
              type="email"
              autoComplete="email"
              maxLength={120}
              value={datos.correo}
              onChange={(e) => {
                alCambiarLosDatos({ correo: e.target.value });
              }}
            />
          )}
        </Dato>
      </section>

      <h2>{di('como_pagas')}</h2>
      {aCasa || formas.length > 1 || forma === 'ahora' ? (
        <div role="radiogroup" aria-label={di('como_pagas')} className="to-pagos">
          {formas.map((f, i) => {
            const Icono = ICONO_DE_LA_FORMA[f];
            return (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={forma === f}
                {...(i === 0 ? { 'data-dato': 'como_pagas' } : {})}
                className={mal('como_pagas') ? 'mal' : ''}
                onClick={() => {
                  alCambiarLosDatos({ forma: f, pagaCon: null });
                }}
              >
                <Icono size={20} aria-hidden />
                <span>
                  {di(FRASE_DE_LA_FORMA[f])}
                  {f === 'ahora' && <small>{di('se_cobra_al_aceptar')}</small>}
                </span>
              </button>
            );
          })}
          {forma === 'efectivo' && losBilletes(cuenta.totalCentimos).length > 0 && (
            <div className="to-billetes" role="radiogroup" aria-label={di('con_cuanto')}>
              <span>{di('con_cuanto')}</span>
              {[null, ...losBilletes(cuenta.totalCentimos)].map((b) => (
                <button
                  key={b ?? 0}
                  type="button"
                  role="radio"
                  aria-checked={datos.pagaCon === b}
                  onClick={() => {
                    alCambiarLosDatos({ pagaCon: b });
                  }}
                >
                  {b === null ? di('justo') : `${String(b / 100)} €`}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="to-pagos">
          <p>
            <IconoCartera size={20} aria-hidden />
            {di('al_recogerlo')}
          </p>
        </div>
      )}

      <div className="to-legal">
        {lineas.some((l) => l.plato.alcohol) && <p>{di('alcohol')}</p>}
        <p>{di('alergia')}</p>
        <p>
          {di('sin_devolucion')} {di('tus_datos_para')}
        </p>
        <details>
          <summary>{di('quien_vende')}</summary>
          <p>
            {[vende.nombre, vende.nif, vende.direccion, vende.telefono, vende.correo]
              .filter((x) => x != null && x !== '')
              .join(' · ')}
          </p>
        </details>
      </div>

      <div className="to-abajo">
        {intentado && falta !== null && (
          <p role="alert" className="to-falta">
            {di(yaHaEscrito(datos, falta) ? 'revisa' : 'falta', { campo: di(falta) })}
          </p>
        )}
        <button
          type="submit"
          className="to-principal"
          disabled={
            pidiendo || !ahora.abierta || lineas.length === 0 || cuenta.faltaParaElMinimo > 0
          }
        >
          {pidiendo
            ? di(forma === 'ahora' ? 'abriendo_el_pago' : 'pidiendo')
            : di(
                forma === 'ahora'
                  ? 'pedir_y_pagar'
                  : aCasa
                    ? 'pedir_en_la_puerta'
                    : 'pedir_al_recoger',
                { importe: euros(cuenta.totalCentimos) },
              )}
        </button>
      </div>
    </form>
  );
}

function Renglon({
  nombre,
  veces = 1,
  importe,
}: {
  readonly nombre: string;
  readonly veces?: number;
  readonly importe: string;
}) {
  return (
    <div className="to-linea to-suelta">
      <span>
        {veces > 1 ? `${String(veces)} × ` : ''}
        {nombre}
      </span>
      <b>{importe}</b>
    </div>
  );
}

function Dato({
  etiqueta,
  ayuda,
  mal = false,
  children,
}: {
  readonly etiqueta: string;
  readonly ayuda?: string;
  readonly mal?: boolean;
  readonly children: (id: string, ayudaId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`to-dato ${mal ? 'mal' : ''}`}>
      <label htmlFor={id}>{etiqueta}</label>
      {children(id, `${id}-ayuda`)}
      {ayuda !== undefined && <small id={`${id}-ayuda`}>{ayuda}</small>}
    </div>
  );
}
