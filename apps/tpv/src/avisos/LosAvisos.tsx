import { Fragment, useEffect, useRef } from 'react';
import {
  IconoAvisos,
  IconoBien,
  IconoCaja,
  IconoCalendario,
  IconoCerrar,
  IconoDescargar,
  IconoDinero,
  IconoImprimir,
  IconoOlla,
  type Icono,
} from '@estook/iconos';
import { Hoja } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarAcciones } from '../ganchos/usarLaSala.ts';
import {
  cerrarLaCampana,
  abrirLaCampana,
  darPorVistos,
  usarLaCampana,
  usarLosAvisos,
} from '../ganchos/usarLosAvisos.ts';
import { tocar } from '../cocina/sonidos.ts';
import { irA } from '../navegar.ts';
import type { AvisoDelTpv, ClaseDeAviso } from './losAvisos.ts';
import { actualizarLaCaja, actualizarLaWeb } from '../ganchos/usarLaVersionNueva.ts';

/**
 * **Los avisos, en la campana** (el rediseño, entrega 2 · 2, 0148; Richi, 6-dic: «son repetitivos…
 * mejor que se avise en la campana, con la campana agitándose cada 2,5 segundos»). Antes salían
 * también apilados encima de la pantalla, y lo de «Ahora» se decía tres veces. Ahora **la campana
 * se agita** mientras haya alguno sin ver, y al abrirla quedan vistos; **se quedan en ella** hasta
 * que alguien los atiende. La cocina que llama a una mesa tuya **vibra**; la impresora, en la caja,
 * **suena** una vez por aviso nuevo.
 */

const COMO_SE_VE: Readonly<
  Record<ClaseDeAviso, { readonly icono: Icono; readonly color: string }>
> = {
  cocina: { icono: IconoOlla, color: 'bg-mesa-cocina text-sobre-mesa-cocina' },
  efectivo: { icono: IconoDinero, color: 'bg-mesa-sin-pedir text-sobre-mesa-sin-pedir' },
  impresora: { icono: IconoImprimir, color: 'bg-mal-suave text-mal' },
  cancelado: { icono: IconoCerrar, color: 'bg-mal text-fondo' },
  retirar: { icono: IconoCaja, color: 'bg-mesa-sin-pedir text-sobre-mesa-sin-pedir' },
  reserva: { icono: IconoCalendario, color: 'bg-[var(--base-fechas)] text-white' },
  version: { icono: IconoDescargar, color: 'bg-naranja text-sobre-naranja' },
};

/** La hoja de la campana, con lo que suena y vibra. Va una vez, para todo lo de la sala. */
export function LosAvisos() {
  const { aparato } = usarSesion();
  const avisos = usarLosAvisos();
  const { abierta } = usarLaCampana();
  const vistos = useRef<Set<string> | null>(null);

  // Vibra con la cocina que llama a una mesa mía; suena con la impresora, en la caja. Una vez por
  // aviso nuevo, y no con los que ya había al entrar.
  useEffect(() => {
    const antes = vistos.current;
    vistos.current = new Set(avisos.map((a) => a.id));
    if (antes === null) return;
    const nuevos = avisos.filter((a) => !antes.has(a.id));
    if (nuevos.some((a) => a.clase === 'cocina' && a.mio) && 'vibrate' in navigator) {
      navigator.vibrate([200, 100, 200]);
    }
    if (nuevos.some((a) => a.clase === 'impresora') && aparato.funcion === 'caja') tocar('aviso');
  }, [avisos, aparato.funcion]);

  // Con la campana abierta, lo que hay queda visto: deja de agitarse.
  useEffect(() => {
    if (abierta) darPorVistos(avisos.map((a) => a.id));
  }, [abierta, avisos]);

  return (
    <Hoja abierta={abierta} ajustada titulo="Avisos" alCerrar={cerrarLaCampana}>
      {avisos.length === 0 ? (
        <div className="flex flex-col items-center gap-e2 py-e6 text-center text-texto-suave">
          <IconoBien size={28} aria-hidden className="text-bien" />
          <span className="font-bold text-texto">Todo en orden</span>
          <span className="text-secundario">Aquí se quedan los avisos hasta que se atienden.</span>
        </div>
      ) : (
        <ul aria-label="Todos los avisos" className="flex flex-col gap-e2 pb-e2">
          {avisos.map((a) => (
            <li key={a.id}>
              <ElAviso aviso={a} />
            </li>
          ))}
        </ul>
      )}
    </Hoja>
  );
}

function ElAviso({ aviso: a }: { readonly aviso: AvisoDelTpv }) {
  const ejecutar = usarAcciones();
  const { icono: Dibujo, color } = COMO_SE_VE[a.clase];
  const resolver = () => {
    if (a.boton === null) return;
    const hace = a.boton.hace;
    // «Actualizar ahora» puede no poder (queda algo por imprimir): la campana se queda y lo dice.
    if (hace.tipo === 'actualizar_la_caja') {
      void actualizarLaCaja();
      return;
    }
    cerrarLaCampana();
    if (hace.tipo === 'actualizar_la_web') actualizarLaWeb();
    else if (hace.tipo === 'ya_voy') void ejecutar('ya_voy', { cuenta_id: hace.cuentaId });
    else irA(hace.donde);
  };
  return (
    <div className="relieve flex items-center gap-e3 rounded-[16px] p-[10px]">
      <span
        aria-hidden
        className={['flex size-10 shrink-0 items-center justify-center rounded-[12px]', color].join(
          ' ',
        )}
      >
        <Dibujo size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="font-bold [overflow-wrap:break-word]">
          <SinHuerfano texto={a.titulo} />
        </span>
        <span className="text-secundario text-texto-tenue [overflow-wrap:break-word]">
          {a.detalle}
        </span>
      </span>
      {a.boton !== null && (
        <button
          type="button"
          onClick={resolver}
          aria-label={`${a.boton.texto}: ${a.titulo}`}
          className={[
            'min-h-toque shrink-0 rounded-[12px] px-e3 text-secundario font-bold',
            a.clase === 'efectivo'
              ? 'bg-mesa-cuenta text-sobre-mesa-cuenta'
              : a.clase === 'retirar'
                ? 'bg-atencion text-fondo'
                : a.clase === 'version'
                  ? 'boton-naranja'
                  : 'relieve-fuerte',
          ].join(' ')}
        >
          {a.boton.texto}
        </button>
      )}
    </div>
  );
}

/**
 * **La campana**, arriba: cuántos avisos hay, y dentro, todos. **Se agita cada 2,5 segundos**
 * mientras haya alguno sin ver (Richi, 6-dic), y se para al abrirla; vuelve con el siguiente.
 */
export function BotonDeLaCampana({ conTexto = false }: { readonly conTexto?: boolean }) {
  const avisos = usarLosAvisos();
  const { abierta, vistos } = usarLaCampana();
  const cuantos = avisos.length;
  const sinVer = !abierta && avisos.some((a) => !vistos.has(a.id));
  return (
    <button
      type="button"
      aria-label={cuantos === 0 ? 'Avisos' : `Avisos: ${String(cuantos)}`}
      aria-expanded={abierta}
      onClick={abrirLaCampana}
      className={
        conTexto
          ? 'relative flex min-h-toque flex-1 flex-col items-center justify-center gap-[2px] rounded-grande text-etiqueta font-semibold text-texto-suave'
          : 'relieve relative flex size-10 shrink-0 items-center justify-center rounded-[12px]'
      }
    >
      <span
        aria-hidden
        className={sinVer ? 'campana-agitada' : undefined}
        data-sin-ver={sinVer || undefined}
      >
        <IconoAvisos size={conTexto ? 22 : 20} aria-hidden />
      </span>
      {conTexto && <span>Avisos</span>}
      {cuantos > 0 && (
        <span
          aria-hidden
          className={[
            'absolute flex min-w-5 items-center justify-center rounded-redondo bg-naranja px-[5px] text-etiqueta font-bold text-sobre-naranja',
            conTexto ? 'right-[calc(50%-1.4rem)] top-e1' : '-right-e1 -top-e1',
          ].join(' ')}
        >
          {cuantos}
        </span>
      )}
    </button>
  );
}

/**
 * Que el aviso baje de renglón bien: el «·» nunca empieza renglón, y un último dato corto (los
 * comensales: «· 4») va pegado al anterior en vez de quedarse solo. El texto es el mismo.
 */
function SinHuerfano({ texto }: { readonly texto: string }) {
  const trozos = texto.split(' · ');
  const n = trozos.length;
  if (n < 2) return <>{texto}</>;
  const ultimo = trozos[n - 1] ?? '';
  const penultimo = trozos[n - 2] ?? '';
  const pegar = ultimo.length <= 4 && penultimo.length + ultimo.length <= 24;
  const cabeza = pegar ? trozos.slice(0, -2) : trozos.slice(0, -1);
  return (
    <>
      {cabeza.map((t, i) => (
        <Fragment key={i}>
          {t}
          <span className="whitespace-nowrap"> ·</span>{' '}
        </Fragment>
      ))}
      {pegar ? <span className="whitespace-nowrap">{`${penultimo} · ${ultimo}`}</span> : ultimo}
    </>
  );
}
