import { useState, type ReactNode } from 'react';
import { FotoDeProducto, clases, fondoDegradado, type NombreDeDegradado } from '@estook/ui';
import { IconoEditar, IconoHecho, IconoHistorial, IconoReparto } from '@estook/iconos';
import type { PreguntaDeLoContado } from '../ganchos/usarLoYaContado.ts';
import { comoConsta, elDiaDe } from '../almacen/contratoDeLoQueNoCuadra.ts';
import { cuantosProductos } from './contrato.ts';
import { Bloque, BotonRedondo, Fila, Filas, Pagina, PieDeLaPagina } from './piezas.tsx';

/**
 * «¿Ya estaba cuando contaste?» (0199, 27, la C; `docs/maquetas/los-pasos-1-2-y-3.html`): la compra
 * llegó antes de contar y se registra ahora. Con «Sí», la compra, la factura y el precio se guardan
 * igual y el almacén no sube: lo contado ya la tenía.
 */
export function YaEstaba({
  donde,
  proveedor,
  pregunta,
  alVolver,
  alGuardar,
}: {
  readonly donde: string;
  readonly proveedor: string;
  readonly pregunta: PreguntaDeLoContado;
  readonly alVolver: () => void;
  readonly alGuardar: (yaEstaban: readonly string[]) => void;
}) {
  const { productos, entra, hoy, llego } = pregunta;
  const [ya, setYa] = useState<ReadonlySet<string>>(
    new Set(productos.filter((p) => p.ya).map((p) => p.productoId)),
  );
  const poner = (id: string, si: boolean) => {
    setYa((antes) => {
      const nuevos = new Set(antes);
      if (si) nuevos.add(id);
      else nuevos.delete(id);
      return nuevos;
    });
  };
  const llega = (id: string) =>
    entra.filter((l) => l.productoId === id).reduce((suma, l) => suma + l.cuanto, 0);
  const seConto = [...new Set(productos.map((p) => p.contadoEl))];
  const uno = productos.length === 1;
  const mismoDia = seConto.every((d) => d === llego);

  return (
    <Pagina
      donde={donde}
      alVolver={alVolver}
      ancha
      titulo={proveedor}
      guia={`Llegó ${elDiaDe(llego, hoy)} · ${cuantosProductos(entra.length)}`}
      pie={
        <PieDeLaPagina titulo={cuantosProductos(entra.length)}>
          <BotonRedondo
            tono="principal"
            icono={<IconoHecho size={20} />}
            onClick={() => {
              alGuardar([...ya]);
            }}
          >
            Guardar la compra
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      <div className="grid items-start gap-e4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <section
          aria-labelledby="ya-estaba"
          className="overflow-hidden rounded-[22px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
        >
          <header
            className="flex items-center gap-[13px] px-e4 py-[14px] text-white"
            style={fondoDegradado('vacaciones')}
          >
            <span
              aria-hidden
              className="grid size-[46px] shrink-0 place-items-center rounded-[15px] bg-white/20"
            >
              <IconoHistorial size={25} />
            </span>
            <span className="min-w-0">
              <h2 id="ya-estaba" className="text-[1.0625rem] font-bold leading-tight">
                ¿Ya estaba cuando contaste?
              </h2>
              <p className="text-secundario leading-snug">
                {uno ? 'Se contó' : `Se contaron estos ${String(productos.length)}`}{' '}
                {mismoDia ? 'el mismo día en que llegó' : 'después de que llegara'}
              </p>
            </span>
          </header>
          <div className="px-e4 pb-e2">
            <ol className="relative grid grid-cols-3 py-e3 text-center text-secundario leading-snug">
              <span
                aria-hidden
                className="absolute inset-x-[16%] top-[31px] h-1 rounded-redondo [background:linear-gradient(90deg,#2563eb,#0c7a72,#ff7a00)]"
              />
              <Momento degradado="vacaciones" cuando={llego} hoy={hoy} que="Llegó">
                <IconoReparto size={20} />
              </Momento>
              <Momento
                degradado="historial"
                cuando={seConto.sort().at(-1) ?? hoy}
                hoy={hoy}
                que="Se contó"
              >
                <IconoHecho size={20} />
              </Momento>
              <Momento degradado="horas" cuando={hoy} hoy={hoy} que="Lo registras">
                <IconoEditar size={20} />
              </Momento>
            </ol>
            <ul className="divide-y divide-borde border-t border-borde">
              {productos.map((p) => {
                const si = ya.has(p.productoId);
                return (
                  <li key={p.productoId} className="flex flex-wrap items-center gap-e3 py-[10px]">
                    <FotoDeProducto
                      nombre={p.nombre}
                      categoria={p.categoria}
                      enlace={p.miniatura}
                      lado={48}
                    />
                    <span className="min-w-[7rem] flex-1">
                      <b className="block text-cuerpo font-semibold leading-snug [overflow-wrap:anywhere]">
                        {p.nombre}
                      </b>
                      <small className="block text-secundario leading-snug tabular-nums text-texto-suave">
                        {si ? 'Sigue en ' : `Pasa de ${comoConsta(p.hay, p.unidadDeUso)} a `}
                        <b className={clases('font-bold', si ? 'text-bien' : 'text-atencion')}>
                          {comoConsta(si ? p.hay : p.hay + llega(p.productoId), p.unidadDeUso)}
                        </b>
                      </small>
                    </span>
                    <span
                      role="group"
                      aria-label={`${p.nombre}: ¿ya estaba?`}
                      className="grid shrink-0 grid-cols-2 rounded-[13px] bg-fondo p-[3px] max-[359px]:w-full"
                    >
                      {([true, false] as const).map((valor) => (
                        <button
                          key={String(valor)}
                          type="button"
                          aria-pressed={si === valor}
                          onClick={() => {
                            poner(p.productoId, valor);
                          }}
                          className={clases(
                            'min-h-toque rounded-[10px] px-[17px] text-[0.875rem] font-bold',
                            si === valor
                              ? 'text-white [[data-cocina=si]_&]:bg-[#0a5a2e]! [[data-cocina=si]_&]:bg-none!'
                              : 'text-texto-suave',
                          )}
                          style={si === valor ? fondoDegradado('contrato') : undefined}
                        >
                          {valor ? 'Sí' : 'No'}
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        <div className="max-lg:hidden">
          <Bloque titulo="La compra">
            <Filas>
              {entra.map((l, i) => (
                <li key={`${l.productoId}-${String(i)}`}>
                  <Fila titulo={l.nombre}>
                    <span className="shrink-0 text-secundario tabular-nums text-texto-suave">
                      {comoConsta(l.cuanto, l.unidadDeUso)}
                    </span>
                  </Fila>
                </li>
              ))}
            </Filas>
          </Bloque>
        </div>
      </div>
    </Pagina>
  );
}

function Momento({
  degradado,
  cuando,
  hoy,
  que,
  children,
}: {
  readonly degradado: NombreDeDegradado;
  readonly cuando: string;
  readonly hoy: string;
  readonly que: string;
  readonly children: ReactNode;
}) {
  const dia =
    cuando === hoy
      ? 'Hoy'
      : new Date(`${cuando}T12:00:00Z`).toLocaleDateString('es-ES', {
          weekday: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        });
  return (
    <li className="relative flex flex-col items-center gap-[5px]">
      <span
        aria-hidden
        className="grid size-[42px] place-items-center rounded-[13px] text-white"
        style={fondoDegradado(degradado)}
      >
        {children}
      </span>
      <span>
        <b className="block font-bold first-letter:uppercase">{dia}</b>
        {que}
      </span>
    </li>
  );
}
