import { useState } from 'react';
import { IconoAnadir, IconoHecho, IconoQuitar } from '@estook/iconos';
import { BotonRedondo } from '../compras/piezas.tsx';
import { numeroEscrito } from '../compras/utilidades.ts';

/**
 * «¿Cuánto hay?», con − y + y el número también escrito (0199, 27). Lo que se guarda en gramos o en
 * mililitros se cuenta en kilos o en litros: nadie dice «cuatro mil seiscientos gramos».
 */
export function CuantoHay({
  nombre,
  unidadDeUso,
  guardando,
  alGuardar,
}: {
  readonly nombre: string;
  readonly unidadDeUso: string;
  readonly guardando: boolean;
  /** En la unidad de uso del producto. */
  readonly alGuardar: (cuanto: number) => void;
}) {
  const [escrito, setEscrito] = useState('');
  const enGrande = unidadDeUso === 'g' || unidadDeUso === 'ml';
  const unidad = unidadDeUso === 'g' ? 'kg' : unidadDeUso === 'ml' ? 'l' : unidadDeUso;
  const cuanto = numeroEscrito(escrito);
  const mover = (paso: number) => {
    const nuevo = Number(Math.max(0, (cuanto ?? 0) + paso).toFixed(3));
    setEscrito(String(nuevo).replace('.', ','));
  };
  const boton =
    'grid size-[56px] shrink-0 place-items-center rounded-redondo border border-borde-fuerte/60 bg-superficie hover:bg-fondo disabled:opacity-40';
  return (
    <form
      className="flex flex-col gap-e4"
      onSubmit={(e) => {
        e.preventDefault();
        if (cuanto !== null) alGuardar(enGrande ? Number((cuanto * 1000).toFixed(2)) : cuanto);
      }}
    >
      <h3 className="text-center text-[1.25rem] font-bold leading-tight">¿Cuánto hay?</h3>
      <div
        role="group"
        aria-label={`Cuánto hay de ${nombre}`}
        className="flex items-center justify-center gap-[14px]"
      >
        <button
          type="button"
          aria-label="Uno menos"
          disabled={(cuanto ?? 0) <= 0}
          onClick={() => {
            mover(-1);
          }}
          className={boton}
        >
          <IconoQuitar size={24} />
        </button>
        {/* El tamaño va en la etiqueta: con el dedo, los campos lo heredan (base.css, los 16 px). */}
        <label className="flex min-w-[9rem] items-baseline justify-center gap-e2 text-[2.625rem] font-extrabold leading-none">
          <input
            aria-label={`Cuánto hay, en ${unidad}`}
            inputMode="decimal"
            autoFocus
            placeholder="0"
            value={escrito}
            onChange={(e) => {
              setEscrito(e.currentTarget.value);
            }}
            style={{ width: `${String(Math.min(Math.max(escrito.length, 1), 7) + 0.4)}ch` }}
            className="rounded-medio bg-transparent text-center text-[1em] font-extrabold tabular-nums text-texto placeholder:text-texto-tenue"
          />
          <span className="text-[1.375rem] text-texto-suave">{unidad}</span>
        </label>
        <button
          type="button"
          aria-label="Uno más"
          onClick={() => {
            mover(1);
          }}
          className={boton}
        >
          <IconoAnadir size={24} />
        </button>
      </div>
      <BotonRedondo
        tono="principal"
        ancho
        type="submit"
        disabled={cuanto === null}
        cargando={guardando}
        icono={<IconoHecho size={20} />}
      >
        Guardar
      </BotonRedondo>
    </form>
  );
}
