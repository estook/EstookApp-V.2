import { useState } from 'react';
import {
  enMinuscula,
  laOfertaEnPalabras,
  valeAlAno,
  type CodigoDePlan,
  type Oferta,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano } from '@estook/ui';
import type { UnaOferta } from '../pago/contrato.ts';
import type { CualOferta, LoQueSeLleva } from '../pago/susOfertas.ts';
import { LoQueDiceElCodigo } from './ElCodigoDeVendedor.tsx';
import { usarElCodigo } from '../ganchos/usarElCodigo.ts';
import { usarSesion } from './Sesion.tsx';

/**
 * Las ofertas de quien va a pagar por primera vez (0245, 0247): la del código de su vendedor y la que hay
 * para todos. No se suman: con las dos, elige una. Y el sitio para poner el código, hasta el primer pago.
 */
export function SusOfertas({
  lleva,
  anual,
  viendo,
  alElegir,
  alPonerlo,
}: {
  readonly lleva: LoQueSeLleva;
  readonly anual: boolean;
  readonly viendo: CodigoDePlan;
  readonly alElegir: (cual: CualOferta) => void;
  readonly alPonerlo: () => Promise<void>;
}) {
  const [pide, setPide] = useState(false);
  const { codigo, general, eligiendo, oferta } = lleva;
  // Los días gratis que hay para todos ya los dice el título: aquí, lo que da cada una.
  const loDe = (o: UnaOferta) =>
    laOfertaEnPalabras({ ...o, dias: o.codigo === null ? null : o.dias } satisfies Oferta);
  const cambiar = (
    <button
      type="button"
      onClick={() => {
        setPide(true);
      }}
    >
      Cambiar
    </button>
  );
  // Un descuento de unos meses no rebaja el año entero.
  const noValeAlAno = anual && oferta !== null && !valeAlAno(oferta.escalones, viendo);
  const esParaElMes = 'es para el pago al mes: el año ya lleva un mes gratis.';

  return (
    <>
      {codigo !== null && general !== null && eligiendo !== null ? (
        <div className="dos" role="radiogroup" aria-label="Tus ofertas">
          <p>Tienes dos ofertas. Elige una:</p>
          {(
            [
              ['codigo', codigo.codigo ?? '', codigo],
              ['general', 'La de ahora, para todos', general],
            ] as const
          ).map(([valor, nombre, o]) => (
            <label key={valor}>
              <input
                type="radio"
                name="con-que-oferta"
                checked={eligiendo === valor}
                onChange={() => {
                  alElegir(valor);
                }}
              />
              <b>{nombre}</b>
              {loDe(o)}
            </label>
          ))}
          {noValeAlAno && <p>Es para el pago al mes: el año ya lleva un mes gratis.</p>}
        </div>
      ) : codigo !== null && codigo.tipo !== 'sin' ? (
        <p className="cod">
          {noValeAlAno ? (
            <>
              <b>{codigo.codigo}</b> {esParaElMes}
            </>
          ) : (
            <b>
              Con {codigo.codigo}: {enMinuscula(loDe(codigo))}.
            </b>
          )}{' '}
          {cambiar}
        </p>
      ) : (
        <>
          {general !== null && (
            <p className="cod">
              {noValeAlAno ? (
                <>
                  <b>La oferta de ahora</b> {esParaElMes}
                </>
              ) : (
                <>
                  <b>{loDe(general)}.</b> La oferta de ahora.
                </>
              )}
            </p>
          )}
          {codigo !== null ? (
            <p className="cod">
              Código {codigo.codigo} apuntado. {cambiar}
            </p>
          ) : (
            !pide && (
              <button
                type="button"
                className="tienes"
                onClick={() => {
                  setPide(true);
                }}
              >
                ¿Tienes un código de vendedor?
              </button>
            )
          )}
        </>
      )}
      {pide && (
        <PonerElCodigo
          alPonerlo={async () => {
            await alPonerlo();
            setPide(false);
          }}
        />
      )}
    </>
  );
}

function PonerElCodigo({ alPonerlo }: { readonly alPonerlo: () => Promise<void> }) {
  const { cliente } = usarSesion();
  const [escrito, setEscrito] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [poniendo, setPoniendo] = useState(false);
  const como = usarElCodigo(escrito);

  return (
    <form
      className="pide"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (poniendo || escrito.trim() === '') return;
        setPoniendo(true);
        setError(null);
        void cliente
          .ejecutar('poner_mi_codigo', { codigo: escrito.trim() })
          .then(async (respuesta) => {
            if (respuesta.ok) await alPonerlo();
            else setError(respuesta.error);
            setPoniendo(false);
          });
      }}
    >
      <input
        name="codigo_de_vendedor"
        aria-label="Tu código de vendedor"
        value={escrito}
        placeholder="Tu código"
        maxLength={40}
        autoComplete="off"
        autoCapitalize="characters"
        onChange={(evento) => {
          setEscrito(evento.target.value.toUpperCase());
          setError(null);
        }}
      />
      <button type="submit" disabled={poniendo || como === null || como.vale === false}>
        {poniendo ? 'Un momento…' : 'Aplicar'}
      </button>
      <LoQueDiceElCodigo como={como} />
      {error !== null && <ErrorEnCristiano error={error} />}
    </form>
  );
}
