import { useState } from 'react';
import { centimos } from '@estook/dominio';
import { Campo, CampoMoneda, Hoja, Interruptor } from '@estook/ui';
import { IconoAdelante, IconoDocumento, IconoHecho } from '@estook/iconos';
import type { DatosAEscribir, DatosDeLaFactura } from './cuentaDeLaFactura.ts';
import { usarElegirPapel } from '../ganchos/usarElegirPapel.ts';
import { LosFicheros, LosSelectores } from './ElPapelDeLaFactura.tsx';
import type { ElProveedor } from './ElProveedorDelPapel.tsx';
import type { FicheroDeLaFactura } from './papelDeFactura.ts';
import { BotonRedondo, MosaicoDe, Opcion, Pagina, PieDeLaPagina } from './piezas.tsx';
import { ListaDeProveedores } from './QueHaLlegado.tsx';

/** «Los datos de la factura»: sin Fogón, o para corregir lo leído (la maqueta aprobada, 6). */
export function LosDatosDeLaFactura({
  donde,
  datos: deEntrada,
  proveedor: suProveedor,
  hoy,
  aviso = null,
  papel,
  siguiente,
  alSeguir,
  alVolver,
}: {
  readonly donde: string;
  readonly datos: DatosAEscribir;
  readonly proveedor: ElProveedor | null;
  readonly hoy: string;
  /** Lo que no se ha leído bien. */
  readonly aviso?: string | null;
  /** El papel que se guardará con ella. Sin él, ya está guardada y aquí no se toca. */
  readonly papel?: {
    readonly ficheros: readonly FicheroDeLaFactura[];
    readonly leido: boolean;
    readonly alCambiar: (ficheros: readonly FicheroDeLaFactura[]) => void;
  };
  readonly siguiente: string;
  readonly alSeguir: (datos: DatosDeLaFactura, proveedor: ElProveedor) => void;
  readonly alVolver: () => void;
}) {
  const [datos, setDatos] = useState(deEntrada);
  const [proveedor, setProveedor] = useState(suProveedor);
  const [eligiendo, setEligiendo] = useState(false);
  const [mirado, setMirado] = useState(false);
  const elegir = usarElegirPapel(papel?.ficheros ?? [], papel?.alCambiar ?? (() => undefined));
  const pon = (que: Partial<DatosAEscribir>) => {
    setDatos((antes) => ({ ...antes, ...que }));
  };

  const numero = (datos.numero ?? '').trim();
  const { fecha, baseCentimos: base, totalCentimos: total } = datos;
  const errores = {
    proveedor: proveedor === null ? 'Elige de quién es.' : null,
    numero: numero === '' ? 'Escribe su número.' : null,
    fecha:
      fecha === null || fecha === ''
        ? 'Escribe su fecha.'
        : hoy !== '' && fecha > hoy
          ? 'Ese día todavía no ha llegado.'
          : null,
    base: base === null || base < 0 ? 'Escribe la base.' : null,
    total: total !== null && base !== null && total < base ? 'Es menor que la base.' : null,
  };
  const error = (cual: keyof typeof errores) =>
    mirado && errores[cual] !== null ? { error: errores[cual] } : {};

  function seguir() {
    setMirado(true);
    if (Object.values(errores).some((e) => e !== null)) return;
    if (proveedor === null || fecha === null || base === null) return;
    alSeguir(
      {
        esAbono: datos.esAbono === true,
        numero,
        fecha,
        venceEl: datos.venceEl === '' ? null : datos.venceEl,
        baseCentimos: base,
        totalCentimos: total,
        cargosCentimos: datos.cargosCentimos ?? 0,
      },
      proveedor,
    );
  }

  return (
    <Pagina
      donde={donde}
      alVolver={alVolver}
      {...(papel === undefined ? {} : { paso: [1, 2] as const })}
      titulo="Los datos de la factura"
      guia="Como los pone el papel."
      pie={
        <PieDeLaPagina titulo="">
          <BotonRedondo
            tono="principal"
            icono={
              siguiente === 'Siguiente' ? <IconoAdelante size={18} /> : <IconoHecho size={18} />
            }
            onClick={seguir}
          >
            {siguiente}
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      {aviso !== null && (
        <p className="rounded-[18px] bg-atencion-suave px-e4 py-[13px] text-[0.90625rem] font-medium text-atencion">
          {aviso}
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-[12px] gap-y-e4 rounded-[22px] border border-borde bg-superficie p-e4 [box-shadow:var(--sombra-tarjeta)]">
        <div className="col-span-2">
          <button
            type="button"
            aria-label={
              proveedor === null ? 'Elegir el proveedor' : `Proveedor: ${proveedor.nombre}. Cambiar`
            }
            onClick={() => {
              setEligiendo(true);
            }}
            className="block w-full text-left"
          >
            <span className="block text-secundario font-medium">Proveedor</span>
            <span className="mt-e1 flex min-h-toque items-center rounded-medio border border-borde-fuerte bg-superficie px-e3 text-cuerpo font-medium hover:bg-fondo">
              {proveedor?.nombre ?? <span className="text-texto-tenue">Elige de quién es</span>}
            </span>
          </button>
          {mirado && errores.proveedor !== null && (
            <p className="mt-e1 text-secundario text-mal">{errores.proveedor}</p>
          )}
        </div>
        <Campo
          etiqueta="Número"
          maxLength={60}
          value={datos.numero ?? ''}
          {...error('numero')}
          onChange={(e) => {
            pon({ numero: e.currentTarget.value });
          }}
        />
        <Campo
          etiqueta="Fecha"
          tipo="fecha"
          {...(hoy === '' ? {} : { max: hoy })}
          value={fecha ?? ''}
          {...error('fecha')}
          onChange={(e) => {
            pon({ fecha: e.currentTarget.value });
          }}
        />
        <CampoMoneda
          etiqueta="Base, sin IVA"
          valor={base === null ? null : centimos(base)}
          {...error('base')}
          alCambiar={(valor) => {
            pon({ baseCentimos: valor });
          }}
        />
        <CampoMoneda
          etiqueta="Total, con IVA"
          valor={total === null ? null : centimos(total)}
          {...error('total')}
          alCambiar={(valor) => {
            pon({ totalCentimos: valor });
          }}
        />
        <Campo
          etiqueta="Vence"
          tipo="fecha"
          value={datos.venceEl ?? ''}
          onChange={(e) => {
            pon({ venceEl: e.currentTarget.value });
          }}
        />
        <CampoMoneda
          etiqueta="Portes o envases"
          valor={
            datos.cargosCentimos === null || datos.cargosCentimos === 0
              ? null
              : centimos(datos.cargosCentimos)
          }
          alCambiar={(valor) => {
            pon({ cargosCentimos: valor ?? 0 });
          }}
        />
        <div className="col-span-2">
          <Interruptor
            etiqueta="Es un abono"
            ayuda="Te devuelven dinero: por algo que devolviste, o que te cobraron de más."
            puesto={datos.esAbono === true}
            disabled={papel === undefined}
            alCambiar={(esAbono) => {
              pon({ esAbono });
            }}
          />
        </div>
      </div>
      {papel !== undefined &&
        (papel.ficheros.length > 0 ? (
          <LosFicheros
            ficheros={papel.ficheros}
            {...(papel.leido ? {} : { debajo: 'Se guarda, sin leerla con Fogón' })}
            alCambiar={papel.alCambiar}
          />
        ) : (
          <Opcion
            ocupada={elegir.preparando}
            mosaico={
              <MosaicoDe color="naranja">
                <IconoDocumento size={20} />
              </MosaicoDe>
            }
            titulo="Añadir su PDF o una foto"
            debajo="Se guarda 6 años, sin leerla con Fogón."
            alPulsar={() => {
              elegir.elegir('ficheros');
            }}
          />
        ))}
      {elegir.noSeAbre !== null && (
        <p role="alert" className="text-secundario text-mal">
          {elegir.noSeAbre}
        </p>
      )}
      <LosSelectores papel={elegir} />
      {eligiendo && (
        <Hoja
          abierta
          alCerrar={() => {
            setEligiendo(false);
          }}
          titulo="¿De quién es la factura?"
        >
          <div className="flex flex-col gap-[10px] pt-e3">
            <ListaDeProveedores
              alElegir={(p) => {
                setProveedor({ id: p.id, nombre: p.nombre });
                setEligiendo(false);
              }}
            />
          </div>
        </Hoja>
      )}
    </Pagina>
  );
}
