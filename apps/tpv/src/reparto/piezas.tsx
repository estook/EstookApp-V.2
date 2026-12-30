import type { ReactNode } from 'react';
import {
  elCambioDelRepartidor,
  elCambioDeTodos,
  lasCantidadesDeCambio,
  pagaEnEfectivo,
} from '@estook/dominio';
import { IconoCerrar } from '@estook/iconos';
import { Hoja } from '@estook/ui';
import type { PedidoParaLlevar } from '../datos/tipos.ts';
import { euros, eurosConSimbolo } from '../logica/texto.ts';
import { ElNumero } from '../llevar/ElResguardo.tsx';
import { deEurosACentimos } from '../caja/dinero.ts';
import { enPalabras, loQueFaltaDeCambio, loQuePaga } from './loMio.ts';

/**
 * Lo que se repite en el reparto (0255; maqueta aprobada el 30-dic), igual en la caja y en el móvil: la hoja
 * con su título y lo que va debajo, los botones, y «¿Con cuánto cambio sales?».
 */

export function HojaDelReparto({
  titulo,
  debajo,
  delante,
  pie,
  enMedio = false,
  mediana = false,
  alCerrar,
  children,
}: {
  readonly titulo: string;
  readonly debajo?: string | undefined;
  readonly delante?: ReactNode;
  readonly pie?: ReactNode;
  /** En la caja, en medio; en el móvil de quien reparte sube desde abajo, donde llega el pulgar. */
  readonly enMedio?: boolean;
  /** 760 px en el ordenador, y no 520. */
  readonly mediana?: boolean;
  readonly alCerrar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Hoja
      abierta
      ajustada
      enMedio={enMedio}
      estrecha={!mediana}
      mediana={mediana}
      titulo={titulo}
      alCerrar={alCerrar}
      cabecera={
        <header className="flex shrink-0 items-center gap-e3 px-[18px] pb-e3 pt-e4">
          {delante}
          <h2 className="min-w-0 flex-1 letra-[20px] font-extrabold leading-[1.2]">
            {titulo}
            {debajo !== undefined && (
              <small className="mt-[2px] block letra-[13.5px] font-semibold text-texto-tenue">
                {debajo}
              </small>
            )}
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={alCerrar}
            className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[var(--relieve-fuerte)]"
          >
            <IconoCerrar size={20} aria-hidden />
          </button>
        </header>
      }
      pie={pie === undefined ? undefined : <div className="pie-del-reparto">{pie}</div>}
    >
      <div className="flex flex-col gap-[10px]">{children}</div>
    </Hoja>
  );
}

export type Tono = 'naranja' | 'verde' | 'azul' | 'gris' | 'moto';

export function BotonDelReparto({
  tono,
  children,
  alPulsar,
  apagado = false,
  nombre,
}: {
  readonly tono: Tono;
  readonly children: ReactNode;
  readonly alPulsar: () => void;
  readonly apagado?: boolean;
  /** Para quien no ve, si lo de dentro no basta. */
  readonly nombre?: string;
}) {
  return (
    <button
      type="button"
      disabled={apagado}
      aria-label={nombre}
      onClick={alPulsar}
      className={`boton-del-reparto de-${tono}`}
    >
      {children}
    </button>
  );
}

function sinCeros(centimos: number): string {
  // Con un espacio que no se parte: «50 €» no se queda con el € en la línea de abajo.
  return `${euros(centimos).replace(/,00$/, '')}\u00a0€`;
}

/**
 * **¿Con cuánto cambio sale?** (Richi, 30-dic: «mejor preguntar directamente al repartidor»). De dónde sale,
 * a la vista: lo que hay que devolver en cada puerta y quién no lo necesita. Después, lo justo, tres
 * cantidades redondas **que siempre llegan**, otra cantidad, o sin cambio.
 */
export function ElCambio({
  titulo,
  pedidos,
  yaLleva,
  deQuien,
  mas = false,
  enMedio = false,
  haciendo,
  alElegir,
  alCerrar,
  otra,
  alPonerOtra,
}: {
  readonly titulo: string;
  readonly pedidos: readonly PedidoParaLlevar[];
  readonly yaLleva: number;
  /** «Ya llevas de antes» o «Ya lleva de antes». */
  readonly deQuien: 'mio' | 'suyo';
  /** «Coger más cambio»: la última es «Nada». */
  readonly mas?: boolean;
  readonly enMedio?: boolean;
  readonly haciendo: boolean;
  readonly alElegir: (centimos: number) => void;
  readonly alCerrar: () => void;
  /** Nulo: los botones. Con texto, se escribe la cantidad. */
  readonly otra: string | null;
  readonly alPonerOtra: (texto: string | null) => void;
}) {
  const falta = loQueFaltaDeCambio(pedidos, yaLleva);
  const debajo =
    falta > 0
      ? `Para devolver hacen falta ${eurosConSimbolo(falta)}`
      : deQuien === 'mio'
        ? 'Lo que coges de la caja'
        : 'Lo que se lleva de la caja';
  if (otra !== null) {
    const cantidad = deEurosACentimos(otra);
    return (
      <HojaDelReparto
        titulo={titulo}
        debajo={debajo}
        enMedio={enMedio}
        alCerrar={alCerrar}
        pie={
          <>
            <BotonDelReparto
              tono="gris"
              alPulsar={() => {
                alPonerOtra(null);
              }}
            >
              Volver
            </BotonDelReparto>
            <BotonDelReparto
              tono="verde"
              apagado={haciendo || cantidad === null}
              alPulsar={() => {
                if (cantidad !== null) alElegir(cantidad);
              }}
            >
              Aceptar
            </BotonDelReparto>
          </>
        }
      >
        <CampoDeEuros etiqueta="Cantidad" valor={otra} alCambiar={alPonerOtra} />
      </HojaDelReparto>
    );
  }
  return (
    <HojaDelReparto titulo={titulo} debajo={debajo} enMedio={enMedio} alCerrar={alCerrar}>
      <DeDondeSaleElCambio pedidos={pedidos} yaLleva={yaLleva} deQuien={deQuien} />
      <div className="cantidades-de-cambio">
        {falta > 0 && (
          <BotonDelReparto
            tono="naranja"
            apagado={haciendo}
            alPulsar={() => {
              alElegir(falta);
            }}
          >
            Justo, {eurosConSimbolo(falta)}
          </BotonDelReparto>
        )}
        {lasCantidadesDeCambio(falta).map((c) => (
          <BotonDelReparto
            key={c}
            tono="gris"
            apagado={haciendo}
            alPulsar={() => {
              alElegir(c);
            }}
          >
            {sinCeros(c)}
          </BotonDelReparto>
        ))}
        <BotonDelReparto
          tono="gris"
          apagado={haciendo}
          alPulsar={() => {
            alPonerOtra('');
          }}
        >
          Otra cantidad
        </BotonDelReparto>
        <BotonDelReparto
          tono="gris"
          apagado={haciendo}
          alPulsar={() => {
            alElegir(0);
          }}
        >
          {mas ? 'Nada' : 'Sin cambio'}
        </BotonDelReparto>
      </div>
    </HojaDelReparto>
  );
}

function DeDondeSaleElCambio({
  pedidos,
  yaLleva,
  deQuien,
}: {
  readonly pedidos: readonly PedidoParaLlevar[];
  readonly yaLleva: number;
  readonly deQuien: 'mio' | 'suyo';
}) {
  const enEfectivo = pedidos.filter((p) => pagaEnEfectivo(loQuePaga(p)));
  if (enEfectivo.length === 0) return null;
  const otros = pedidos.filter((p) => !enEfectivo.includes(p));
  const deOtros = enPalabras(
    otros.map((p) => (p.numero == null ? 'otro' : `el ${String(p.numero)}`)),
  );
  return (
    <section aria-label="De dónde sale el cambio" className="caja-del-reparto">
      <ul className="cuentas-del-reparto">
        {enEfectivo.map((p) => {
          const { importe, pagaCon } = loQuePaga(p);
          const cambio = elCambioDelRepartidor(pagaCon, importe);
          return (
            <li key={p.cuentaId}>
              <ElNumero tipo="domicilio" numero={p.numero} clase="numero-suelto" />
              <span>
                {pagaCon === null
                  ? `${eurosConSimbolo(importe)}, no ha dicho con cuánto paga`
                  : `Paga ${eurosConSimbolo(importe)} con ${sinCeros(pagaCon)}`}
              </span>
              {cambio > 0 && <b className="tabular-nums">{eurosConSimbolo(cambio)}</b>}
            </li>
          );
        })}
        {enEfectivo.length > 1 && (
          <li className="total">
            <span>Cambio para los {enEfectivo.length}</span>
            <b className="tabular-nums">
              {eurosConSimbolo(elCambioDeTodos(pedidos.map((p) => loQuePaga(p))))}
            </b>
          </li>
        )}
        {yaLleva > 0 && (
          <li>
            <span>{deQuien === 'mio' ? 'Ya llevas de antes' : 'Ya lleva de antes'}</span>
            <b className="tabular-nums">− {eurosConSimbolo(yaLleva)}</b>
          </li>
        )}
      </ul>
      {otros.length > 0 && (
        <p className="pt-1 letra-[13px] font-semibold text-texto-tenue">
          {deOtros.charAt(0).toUpperCase() + deOtros.slice(1)} no{' '}
          {otros.length > 1 ? 'necesitan' : 'necesita'} cambio.
        </p>
      )}
    </section>
  );
}

export function CampoDeEuros({
  etiqueta,
  valor,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly valor: string;
  readonly alCambiar: (texto: string) => void;
}) {
  return (
    <label className="flex flex-col gap-[5px] letra-[13px] font-bold text-texto-tenue">
      {etiqueta}
      <input
        inputMode="decimal"
        autoComplete="off"
        value={valor}
        placeholder="0,00"
        onChange={(e) => {
          alCambiar(e.target.value);
        }}
        className="h-12 w-full rounded-[13px] border-[1.5px] border-[var(--linea-vidrio-fuerte)] bg-[var(--relieve)] px-[13px] letra-[18px] font-bold text-texto"
      />
    </label>
  );
}

/** Lo que lleva de la caja, con su total: el cambio y cada pedido cobrado en efectivo. */
export function LaCuentaDelReparto({
  deQuien,
  cambio,
  cobrado,
  total,
}: {
  readonly deQuien: 'mio' | 'suyo';
  readonly cambio: number;
  readonly cobrado: readonly {
    readonly cuentaId: string;
    readonly numero: number | null;
    readonly nombre: string | null;
    readonly importe: number;
  }[];
  readonly total: number;
}) {
  return (
    <ul className="cuentas-del-reparto">
      {cambio > 0 && (
        <li>
          <span>{deQuien === 'mio' ? 'Cambio que llevas' : 'Cambio que se llevó'}</span>
          <b className="tabular-nums">{eurosConSimbolo(cambio)}</b>
        </li>
      )}
      {cobrado.map((c) => (
        <li key={c.cuentaId}>
          <span>{[c.numero, c.nombre].filter((x) => x !== null).join(' · ')}</span>
          <b className="tabular-nums">{eurosConSimbolo(c.importe)}</b>
        </li>
      ))}
      <li className="total">
        <span>{deQuien === 'mio' ? 'Tienes que entregar' : 'Tiene que entregar'}</span>
        <b className="tabular-nums">{eurosConSimbolo(total)}</b>
      </li>
    </ul>
  );
}
