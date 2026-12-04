import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MINUTOS_PARA_LA_CUENTA,
  MINUTOS_PARA_MARCHAR,
  TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA,
  TOPES_DE_LOS_MINUTOS_PARA_MARCHAR,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoAnadir, IconoFlechaAbajo, IconoQuitar } from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { HORAS_PARA_AVISAR } from '../logica/comoVaLaMesa.ts';

/**
 * **Los colores de la sala** (el rediseño, 0148; Richi, 17-nov: «una guía de colores explicándolos
 * en ajustes»), y desde el rediseño de cristal (0162; Richi, 4-dic) **con los minutos de los dos
 * que avisan**: **Marchar**, a los minutos de salir el pase anterior (10 de fábrica), y **¿Cuenta?**,
 * a los minutos de acabar de comer (15). Son las dos últimas filas, plegadas con sus minutos: se
 * abren y se suben o bajan. Antes, los de «¿Cuenta?» estaban en Cocina y barra.
 *
 * Los minutos solo los cambia quien ajusta el TPV, en la caja; los demás ven los colores.
 */

interface LosMinutos {
  readonly avisoMin: number;
  readonly tardeMin: number;
  readonly suena: boolean;
  readonly minutosParaLaCuenta?: number;
  /** Una API de antes no los dice: no se enseñan para cambiarlos. */
  readonly minutosParaMarchar?: number;
}

const LOS_FIJOS: readonly { nombre: string; color: string | null; explica: string }[] = [
  { nombre: 'Libre', color: null, explica: 'Nadie sentado' },
  {
    nombre: 'Te toca',
    color: 'var(--color-mesa-te-toca)',
    explica: 'Sentados sin pedir o algo sin mandar',
  },
  { nombre: 'Bebida', color: 'var(--color-mesa-bebida)', explica: 'Han pedido de beber' },
  {
    nombre: 'Bebida lista',
    color: 'var(--color-mesa-bebida-lista)',
    explica: 'La bebida espera en la barra',
  },
  {
    nombre: 'Esperando',
    color: 'var(--color-mesa-esperando)',
    explica: 'La cocina está con lo suyo',
  },
  { nombre: 'Comiendo', color: 'var(--color-mesa-comiendo)', explica: 'Todo servido' },
];

export function LosColoresDeLaSala({ conMinutos }: { readonly conMinutos: boolean }) {
  const { cliente } = usarSesion();
  const memoria = useQueryClient();
  // Los mismos datos que Cocina y barra: se guardan con el mismo comando.
  const leido = useQuery({
    queryKey: ['la_cocina_y_la_barra'],
    enabled: conMinutos,
    queryFn: async () => {
      const respuesta = await cliente.consultar<LosMinutos>('la_cocina_y_la_barra');
      if (!respuesta.ok) throw new Error(respuesta.error.quePasa);
      return respuesta.datos;
    },
  });
  const [abierta, setAbierta] = useState<'marchar' | 'cuenta' | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const datos = conMinutos ? leido.data : undefined;

  async function guardar(cambio: {
    minutos_para_marchar?: number;
    minutos_para_la_cuenta?: number;
  }) {
    if (datos === undefined) return;
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<LosMinutos>('guardar_la_cocina_y_la_barra', {
      aviso_min: datos.avisoMin,
      tarde_min: datos.tardeMin,
      suena: datos.suena,
      ...cambio,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    memoria.setQueryData(['la_cocina_y_la_barra'], respuesta.datos);
    // La sala lo coge en su siguiente vuelta; así, al momento.
    void memoria.invalidateQueries({ queryKey: ['sala', 'el_plano'] });
  }

  const marchar = datos?.minutosParaMarchar;
  const cuenta = datos?.minutosParaLaCuenta;
  return (
    <section aria-label="Los colores de la sala" className="flex max-w-[44rem] flex-col gap-e3">
      <div className="flex flex-col gap-e1">
        <h2 className="text-cifra-media font-bold">Los colores de la sala</h2>
        <span className="text-secundario text-texto-tenue">Iguales en todos los aparatos</span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="flex flex-col overflow-hidden rounded-mayor bg-superficie">
        {LOS_FIJOS.map((c) => (
          <Fila key={c.nombre} nombre={c.nombre} color={c.color} explica={c.explica} />
        ))}
        <ConMinutos
          nombre="Marchar"
          color="var(--color-mesa-marchar)"
          explica={(n) => `A los ${String(n)} min de salir el pase anterior`}
          deFabrica={MINUTOS_PARA_MARCHAR}
          minutos={marchar}
          topes={TOPES_DE_LOS_MINUTOS_PARA_MARCHAR}
          abierta={abierta === 'marchar'}
          ocupado={ocupado}
          alAbrir={() => {
            setAbierta(abierta === 'marchar' ? null : 'marchar');
          }}
          alCambiar={(n) => void guardar({ minutos_para_marchar: n })}
        />
        <ConMinutos
          nombre="¿Cuenta?"
          color="var(--color-mesa-cuenta)"
          explica={(n) => `A los ${String(n)} min de acabar de comer`}
          deFabrica={MINUTOS_PARA_LA_CUENTA}
          minutos={cuenta}
          topes={TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA}
          abierta={abierta === 'cuenta'}
          ocupado={ocupado}
          alAbrir={() => {
            setAbierta(abierta === 'cuenta' ? null : 'cuenta');
          }}
          alCambiar={(n) => void guardar({ minutos_para_la_cuenta: n })}
        />
      </div>
      {/* Lo que no es un color de mesa, pero también se ve en el plano. */}
      <ul className="flex flex-col gap-e3 rounded-mayor bg-superficie p-e4">
        <li className="flex items-center gap-e3">
          <span
            aria-hidden
            className="size-[26px] shrink-0 rounded-[8px] border-[3px] border-dashed border-mal"
          />
          <span className="flex flex-col leading-tight">
            <span className="font-bold">Más de {HORAS_PARA_AVISAR} h</span>
            <span className="text-secundario text-texto-suave">
              Abierta desde hace mucho: cóbrala o ciérrala
            </span>
          </span>
        </li>
        <li className="flex items-center gap-e3">
          <span
            aria-hidden
            className="grid size-[26px] shrink-0 place-items-center rounded-redondo bg-charcoal text-[10px] font-extrabold"
          >
            AB
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-bold">Quién la lleva</span>
            <span className="text-secundario text-texto-suave">
              Sus iniciales en la esquina; las tuyas, con el aro blanco
            </span>
          </span>
        </li>
      </ul>
    </section>
  );
}

function Muestra({ color }: { readonly color: string | null }) {
  return (
    <span
      aria-hidden
      className={[
        'size-[26px] shrink-0 rounded-[8px]',
        color === null ? 'mesa-libre-vidrio' : '',
      ].join(' ')}
      style={color === null ? undefined : { backgroundColor: color }}
    />
  );
}

function Fila({
  nombre,
  color,
  explica,
}: {
  readonly nombre: string;
  readonly color: string | null;
  readonly explica: string;
}) {
  return (
    <div className="flex min-h-[3.75rem] items-center gap-e3 border-b border-borde px-[18px] py-e2">
      <Muestra color={color} />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b>{nombre}</b>
        <small className="text-secundario text-texto-suave">{explica}</small>
      </span>
    </div>
  );
}

/** Una de las dos filas con minutos: plegada, su chapa; abierta, − N min +. */
function ConMinutos({
  nombre,
  color,
  explica,
  deFabrica,
  minutos,
  topes,
  abierta,
  ocupado,
  alAbrir,
  alCambiar,
}: {
  readonly nombre: string;
  readonly color: string;
  readonly explica: (minutos: number) => string;
  readonly deFabrica: number;
  /** Sin ellos (quien no ajusta, o una API de antes), la fila no se abre. */
  readonly minutos: number | undefined;
  readonly topes: { readonly minimo: number; readonly maximo: number };
  readonly abierta: boolean;
  readonly ocupado: boolean;
  readonly alAbrir: () => void;
  readonly alCambiar: (minutos: number) => void;
}) {
  const n = minutos ?? deFabrica;
  if (minutos === undefined) {
    return <Fila nombre={nombre} color={color} explica={explica(n)} />;
  }
  return (
    <div className="border-b border-borde last:border-b-0">
      <button
        type="button"
        aria-expanded={abierta}
        onClick={alAbrir}
        className="flex min-h-[3.75rem] w-full items-center gap-e3 px-[18px] py-e2 text-left"
      >
        <Muestra color={color} />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <b>{nombre}</b>
          <small className="text-secundario text-texto-suave">{explica(n)}</small>
        </span>
        {!abierta && (
          <span className="whitespace-nowrap rounded-[9px] bg-charcoal px-[10px] py-[5px] text-[13.5px] font-extrabold text-texto-suave tabular-nums">
            {n} min
          </span>
        )}
        <IconoFlechaAbajo
          size={20}
          aria-hidden
          className={[
            'shrink-0 text-texto-tenue transition-transform',
            abierta ? 'rotate-180' : '',
          ].join(' ')}
        />
      </button>
      {abierta && (
        <div className="flex justify-end px-[18px] pb-e3">
          <div className="flex items-center gap-e2 rounded-grande bg-fondo p-1">
            <button
              type="button"
              aria-label="Un minuto menos"
              disabled={ocupado || n <= topes.minimo}
              onClick={() => {
                alCambiar(n - 1);
              }}
              className="grid size-11 place-items-center rounded-medio bg-charcoal disabled:opacity-40"
            >
              <IconoQuitar size={18} aria-hidden />
            </button>
            <span
              className="min-w-[4.5rem] text-center font-extrabold tabular-nums"
              aria-live="polite"
            >
              {n} min
            </span>
            <button
              type="button"
              aria-label="Un minuto más"
              disabled={ocupado || n >= topes.maximo}
              onClick={() => {
                alCambiar(n + 1);
              }}
              className="grid size-11 place-items-center rounded-medio bg-charcoal disabled:opacity-40"
            >
              <IconoAnadir size={18} aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
