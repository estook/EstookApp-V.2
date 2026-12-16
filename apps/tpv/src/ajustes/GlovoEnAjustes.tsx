import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  IconoAtencion,
  IconoBien,
  IconoDocumento,
  IconoEnchufe,
  IconoPersona,
  IconoReloj,
  IconoUbicacion,
} from '@estook/iconos';
import { ErrorEnCristiano, Hoja, Interruptor } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LasIntegraciones } from '../datos/tipos.ts';
import { LogoDeGlovo } from '../llevar/LoDeGlovo.tsx';

/**
 * **Glovo en Ajustes › Integraciones** (M29 · Glovo · 1, decisión 0184; maqueta del 12-dic):
 *
 *   · **la tarjeta**: el código del local en Glovo, «Aceptar solos», desde cuándo y «Desconectar»
 *   · **conectar en dos pasos**: Estook da el código del local («EST-7K2QX9»), el dueño se lo da a su
 *     gestor de Glovo, y queda «Esperando a Glovo» en ámbar hasta que llega el primer pedido con ese
 *     código: entonces sale en verde, solo
 */

type GlovoEnLasIntegraciones = NonNullable<LasIntegraciones['glovo']>;

/** «hoy», o «el 9 de diciembre»: solo para leerlo, la fecha que cuenta la guarda el servidor. */
function laFecha(iso: string, ahora: number): string {
  const fecha = new Date(iso);
  if (fecha.toDateString() === new Date(ahora).toDateString()) return 'hoy';
  return `el ${fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
}

export function LaTarjetaDeGlovo({
  glovo,
  alCambiar,
  loQueSeLleva,
}: {
  readonly glovo: GlovoEnLasIntegraciones;
  readonly alCambiar: () => Promise<void>;
  /** Su comisión y su envase (0190): van entre «Aceptar solos» y desde cuándo está conectada. */
  readonly loQueSeLleva?: ReactNode;
}) {
  const { cliente } = usarSesion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [seguro, setSeguro] = useState(false);
  const tienda = glovo.tienda;
  if (tienda === null) return null;
  const activa = tienda.activaEn !== null;

  async function hacer(nombre: string, entrada: Record<string, unknown>) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar(nombre, entrada);
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alCambiar();
  }

  return (
    <section aria-label="Glovo" className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5">
      <span className="flex items-center gap-e2 text-seccion font-bold">
        <LogoDeGlovo tam={26} />
        Glovo
      </span>
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className="flex items-center gap-e3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[var(--info-tinte)] text-info">
          <IconoUbicacion size={18} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">
            Tu código en Glovo:{' '}
            <span className="tabular-nums tracking-[0.04em]">{tienda.codigo}</span>
          </span>
          <span className="text-secundario text-texto-tenue">
            Así sabe Glovo que los pedidos son de este local
          </span>
        </span>
        <span
          className={`inline-flex items-center gap-[6px] whitespace-nowrap letra-[13px] font-bold ${activa ? 'text-bien' : 'text-atencion'}`}
        >
          {activa ? (
            <span aria-hidden className="punto-de-la-tienda" />
          ) : (
            <IconoReloj size={16} aria-hidden />
          )}
          {activa ? 'Abierta' : 'Esperando a Glovo'}
        </span>
      </div>
      <Interruptor
        etiqueta="Aceptar solos"
        ayuda="Entran aceptados y van a cocina, y suenan igual. Los acepta la caja encendida."
        puesto={tienda.aceptarSolos}
        disabled={ocupado}
        alCambiar={(puesto) => void hacer('guardar_lo_de_glovo', { aceptar_solos: puesto })}
      />
      {loQueSeLleva}
      <div className="flex flex-wrap items-center gap-e3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-[var(--relieve-fuerte)]">
          <IconoEnchufe size={18} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">
            Conectado desde {laFecha(tienda.conectadaEn, Date.now())}
          </span>
          <span className="text-secundario text-texto-tenue">
            Al desconectar, los pedidos siguen en la web de Glovo
          </span>
        </span>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            if (seguro) void hacer('desconectar_glovo', {});
            else setSeguro(true);
          }}
          className="rounded-[10px] px-e3 py-e2 letra-[14px] font-bold text-mal disabled:opacity-60"
        >
          {seguro ? '¿Seguro? Desconectar' : 'Desconectar'}
        </button>
      </div>
    </section>
  );
}

/** «Conectar Glovo», en dos pasos (la hoja de la maqueta). */
export function HojaDeConectarGlovo({
  alCerrar,
  alCambiar,
}: {
  readonly alCerrar: () => void;
  readonly alCambiar: () => Promise<unknown>;
}) {
  const { cliente } = usarSesion();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // El código se pide al abrir, una vez: el servidor da siempre el mismo al local.
  const pedido = useRef(false);
  useEffect(() => {
    if (pedido.current) return;
    pedido.current = true;
    setOcupado(true);
    void cliente.ejecutar<{ codigo: string }>('conectar_glovo', {}).then(async (respuesta) => {
      setOcupado(false);
      if (!respuesta.ok) {
        setError(respuesta.error);
        return;
      }
      setCodigo(respuesta.datos.codigo);
      await alCambiar();
    });
  }, [cliente, alCambiar]);

  async function copiar() {
    if (codigo === null) return;
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
    } catch {
      // Sin permiso para el portapapeles: el código se ve grande, se dicta.
    }
  }

  const boton =
    'min-h-[3.25rem] w-full rounded-[14px] letra-[16px] font-extrabold boton-naranja disabled:opacity-60';

  return (
    <Hoja
      abierta
      enMedio
      titulo="Conectar Glovo"
      alCerrar={alCerrar}
      pie={
        paso === 1 ? (
          <button
            type="button"
            disabled={ocupado || codigo === null}
            onClick={() => {
              setPaso(2);
            }}
            className={boton}
          >
            Código enviado
          </button>
        ) : (
          <button type="button" onClick={alCerrar} className={boton}>
            Entendido
          </button>
        )
      }
    >
      <p className="mb-e3 letra-[13px] font-semibold text-texto-tenue">Paso {paso} de 2</p>
      <div aria-hidden className="mb-e4 grid grid-cols-2 gap-e2">
        {[1, 2].map((n) => (
          <span
            key={n}
            className={`h-[5px] rounded-redondo ${n <= paso ? 'bg-naranja' : 'bg-[var(--relieve-fuerte)]'}`}
          />
        ))}
      </div>
      {error !== null && (
        <div className="mb-e3">
          <ErrorEnCristiano error={error} />
        </div>
      )}

      {paso === 1 ? (
        <div className="flex flex-col gap-e3">
          <div className="tu-codigo-de-glovo flex items-center gap-e3 rounded-[16px] px-[14px] py-e3">
            <span className="min-w-0 flex-1 leading-[1.2]">
              <small className="block letra-[12.5px] font-bold text-texto-suave">
                Tu código para Glovo
              </small>
              <b className="letra-[24px] font-extrabold tabular-nums tracking-[0.06em]">
                {codigo ?? '…'}
              </b>
            </span>
            <button
              type="button"
              disabled={codigo === null}
              onClick={() => void copiar()}
              className="vidrio-firme inline-flex h-10 shrink-0 items-center gap-[6px] rounded-[12px] border border-borde px-[14px] letra-[13.5px] font-extrabold disabled:opacity-60"
            >
              {copiado ? (
                <IconoBien size={16} aria-hidden />
              ) : (
                <IconoDocumento size={16} aria-hidden />
              )}
              {copiado ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <div className="flex items-start gap-e3 rounded-[14px] bg-[var(--relieve)] p-e3">
            <span className="grid size-[36px] shrink-0 place-items-center rounded-[11px] bg-[var(--info-tinte)] text-info">
              <IconoPersona size={18} aria-hidden />
            </span>
            <span className="leading-[1.3]">
              <b className="block letra-[14.5px]">Pídeselo a tu gestor de Glovo</b>
              <span className="letra-[13px] text-texto-suave">
                Dile que quieres recibir los pedidos de este local en Estook y dale este código.
              </span>
            </span>
          </div>
          <div className="flex items-start gap-e3 rounded-[14px] bg-atencion-suave p-e3">
            <span className="grid size-[36px] shrink-0 place-items-center rounded-[11px] bg-[var(--naranja-tinte)] text-atencion">
              <IconoAtencion size={18} aria-hidden />
            </span>
            <span className="leading-[1.3]">
              <b className="block letra-[14.5px]">Solo un programa acepta tus pedidos</b>
              <span className="letra-[13px] text-texto-suave">
                Si hoy los aceptas con otro TPV o programa, al conectar deja de hacerlo ese. La
                tablet de Glovo puede quedarse, de respaldo.
              </span>
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-e3 py-e3 text-center">
          <span className="grid size-[56px] place-items-center rounded-redondo bg-atencion-suave text-atencion">
            <IconoReloj size={26} aria-hidden />
          </span>
          <b className="letra-[17px] font-extrabold">Esperando a Glovo</b>
          <p className="letra-[13.5px] leading-[1.35] text-texto-suave">
            Cuando Glovo lo active, el primer pedido entrará solo en Para llevar y Glovo saldrá aquí
            en verde.
          </p>
        </div>
      )}
    </Hoja>
  );
}
