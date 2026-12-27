import type { ReactNode } from 'react';
import { comoCambiaEnPorcentaje } from '@estook/dominio';
import { IconoFlechaDerecha } from '@estook/iconos';
import { MarcaDelRestaurante, clases } from '@estook/ui';
import { usarElColorDe } from '../ganchos/usarElCentro.ts';
import { elTonoDelCambio, type Detalle } from './comoSeDice.ts';
import './centro.css';

/** Las piezas que se repiten en el Centro de control (0230). Las medidas, en `centro.css`. */

export function Cabeza({
  titulo,
  frase,
  children,
  soloParaLeer = false,
}: {
  readonly titulo: string;
  readonly frase?: ReactNode;
  readonly children?: ReactNode;
  /** En el móvil el título ya está en la barra de arriba: aquí, solo para quien lo oye. */
  readonly soloParaLeer?: boolean;
}) {
  if (soloParaLeer) {
    return (
      <>
        <h1 className="sr-only">{titulo}</h1>
        {children}
      </>
    );
  }
  return (
    <header className="cc-cabeza">
      <div className="min-w-0">
        <h1>{titulo}</h1>
        {frase !== undefined && <p>{frase}</p>}
      </div>
      {children}
    </header>
  );
}

export function TarjetaDelCentro({
  titulo,
  cuantos,
  derecha,
  delante,
  children,
  className,
}: {
  readonly titulo: string;
  readonly cuantos?: number;
  readonly derecha?: ReactNode;
  readonly delante?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <section aria-label={titulo} className={clases('cc-tarjeta', className)}>
      <header>
        {delante}
        <h2 className="min-w-0 truncate">{titulo}</h2>
        {cuantos !== undefined && cuantos > 0 && <span className="cc-numero">{cuantos}</span>}
        {derecha !== undefined && <span className="ml-auto min-w-0 shrink">{derecha}</span>}
      </header>
      {children}
    </section>
  );
}

/** Desde cuántos se compacta la lista, y se busca y se filtra por zona (lámina 5). */
export const MUCHOS = 9;

/** Las iniciales de un restaurante, en su color. */
export function Marca({
  id,
  nombre,
  tamano,
}: {
  readonly id: string;
  readonly nombre: string;
  readonly tamano?: number;
}) {
  const colorDe = usarElColorDe();
  return (
    <MarcaDelRestaurante
      nombre={nombre}
      color={colorDe(id)}
      {...(tamano === undefined ? {} : { tamano })}
    />
  );
}

export function UnaCifra({
  titulo,
  valor,
  detalle,
}: {
  readonly titulo: string;
  readonly valor: string;
  readonly detalle: Detalle;
}) {
  return (
    <div className="cc-cifra">
      <dt>{titulo}</dt>
      <dd>
        <span className="valor block">{valor}</span>
        <span className={clases('detalle block', detalle.tono)}>{detalle.texto}</span>
      </dd>
    </div>
  );
}

/** 2,4 px por punto desde la raya del medio, hasta donde llega el carril. */
const PX_POR_PUNTO = 2.4;
const LA_MITAD = 66;

export function Frente({ cambio }: { readonly cambio: number }) {
  const tono = elTonoDelCambio(cambio);
  const largo = Math.min(LA_MITAD, Math.max(cambio === 0 ? 0 : 4, Math.abs(cambio) * PX_POR_PUNTO));
  return (
    <span className="cc-frente">
      <span aria-hidden className="carril">
        <span
          className={clases('trozo', tono)}
          style={{ width: largo, left: cambio < 0 ? LA_MITAD - largo : LA_MITAD }}
        />
      </span>
      <span className={clases(tono ?? 'text-texto-suave')}>{comoCambiaEnPorcentaje(cambio)}</span>
    </span>
  );
}

/** Un restaurante en una fila que entra: en el móvil, en Mi ficha y donde se elige a cuál ir. */
export function FilaDeRestaurante({
  id,
  nombre,
  detalle,
  cifra,
  alPulsar,
  tamano = 38,
  sinFlecha = false,
}: {
  readonly id: string;
  readonly nombre: string;
  readonly detalle?: string | null;
  readonly cifra?: ReactNode;
  readonly alPulsar: () => void;
  readonly tamano?: number;
  readonly sinFlecha?: boolean;
}) {
  return (
    <button type="button" className="cc-fila" onClick={alPulsar}>
      <Marca id={id} nombre={nombre} tamano={tamano} />
      <span className="cuerpo">
        <span className="nombre">{nombre}</span>
        {detalle !== undefined && detalle !== null && <span className="de">{detalle}</span>}
      </span>
      {cifra}
      {!sinFlecha && <IconoFlechaDerecha size={17} />}
    </button>
  );
}

export function Hueco({ ancho, alto }: { readonly ancho: number | string; readonly alto: number }) {
  return (
    <span
      aria-hidden
      className="cc-hueco"
      style={{ width: ancho, maxWidth: '100%', height: alto }}
    />
  );
}
