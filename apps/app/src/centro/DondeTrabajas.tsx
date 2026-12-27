import { usarSesion } from '../sesion/Sesion.tsx';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import { cuandoEsElTurno, elDiaEnLetra } from './comoSeDice.ts';
import type { MisRestaurantes, UnRestaurante } from './contrato.ts';
import { Cabeza, FilaDeRestaurante, Marca, TarjetaDelCentro } from './Piezas.tsx';

/** Quien trabaja en varios y no lleva cifras no ve dinero: ve dónde trabaja hoy (lámina 13). */
export function DondeTrabajas({ datos }: { readonly datos: MisRestaurantes }) {
  const { yo } = usarSesion();
  const entrarEn = usarEntrarEn();
  const deHoy = datos.restaurantes
    .filter((r) => r.turnoDeHoy !== null)
    .sort((a, b) => (a.turnoDeHoy?.entra ?? '').localeCompare(b.turnoDeHoy?.entra ?? ''));
  const otros = datos.restaurantes.filter((r) => r.turnoDeHoy === null);
  const entrar = (r: UnRestaurante) => {
    void entrarEn(r.id);
  };
  return (
    <div className="cc max-w-[640px]">
      <Cabeza titulo={`Hola, ${yo?.nombre ?? ''}`} frase={elDiaEnLetra(datos.hoy)} />
      {deHoy.length > 0 && (
        <TarjetaDelCentro titulo="Hoy trabajas en">
          {deHoy.map((r, i) => (
            <div
              key={r.id}
              className="flex flex-col gap-e3 px-[14px] py-[12px] not-first:border-t not-first:border-[var(--linea)] md:px-[22px]"
            >
              <span className="flex items-center gap-e3">
                <Marca id={r.id} nombre={r.nombre} tamano={44} />
                <span className="min-w-0">
                  <span className="block text-[calc(15px*var(--e))] font-bold">{r.nombre}</span>
                  <span className="block text-[calc(14px*var(--e))] text-texto-suave">
                    De {r.turnoDeHoy?.entra} a {r.turnoDeHoy?.sale}
                    {r.puesto === null ? '' : ` · ${r.puesto}`}
                  </span>
                </span>
              </span>
              <button
                type="button"
                className={`cc-boton ancho${i === 0 ? ' principal' : ''}`}
                aria-label={`Entrar en ${r.nombre}`}
                onClick={() => {
                  entrar(r);
                }}
              >
                Entrar
              </button>
            </div>
          ))}
        </TarjetaDelCentro>
      )}
      {otros.length > 0 && (
        <TarjetaDelCentro
          titulo={
            deHoy.length === 0
              ? 'Tus restaurantes'
              : otros.length === 1
                ? 'Tu otro restaurante'
                : 'Tus otros restaurantes'
          }
        >
          {otros.map((r) => (
            <FilaDeRestaurante
              key={r.id}
              id={r.id}
              nombre={r.nombre}
              detalle={
                r.proximoTurno === null
                  ? r.puesto
                  : `Tu próximo turno: ${cuandoEsElTurno(r.proximoTurno, datos.hoy)}`
              }
              alPulsar={() => {
                entrar(r);
              }}
            />
          ))}
        </TarjetaDelCentro>
      )}
    </div>
  );
}
