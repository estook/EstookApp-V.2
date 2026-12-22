import { CREDITOS_DE_FOGON } from '@estook/dominio';
import {
  IconoAdelante,
  IconoAnadir,
  IconoCamara,
  IconoCerrar,
  IconoDocumento,
  IconoEditar,
  IconoEnviar,
  IconoHecho,
  IconoInfo,
} from '@estook/iconos';
import { creditos } from '../fogon/contrato.ts';
import { usarElegirPapel, type ElegirPapel } from '../ganchos/usarElegirPapel.ts';
import { comoImagen, cuantasHojas, type FicheroDeLaFactura } from './papelDeFactura.ts';
import { BotonDeIcono, BotonRedondo, MosaicoDe, Opcion, Pagina, PieDeLaPagina } from './piezas.tsx';

const hojasDe = (n: number) => `${String(n)} ${n === 1 ? 'hoja' : 'hojas'}`;

/** Los dos selectores del sistema: van en la página, sin verse. */
export function LosSelectores({ papel }: { readonly papel: ElegirPapel }) {
  return (
    <>
      <input
        ref={papel.documentos}
        type="file"
        accept="image/*,application/pdf"
        multiple
        aria-label="PDF o fotos de la factura"
        className="hidden"
        onChange={papel.alElegir(false)}
      />
      <input
        ref={papel.foto}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Foto de la factura"
        className="hidden"
        onChange={papel.alElegir(true)}
      />
    </>
  );
}

/** Lo elegido: cada fichero con su primera hoja, cómo se llama y cuántas lleva. */
export function LosFicheros({
  ficheros,
  debajo,
  alCambiar,
}: {
  readonly ficheros: readonly FicheroDeLaFactura[];
  /** En vez de cuántas hojas: «Se guarda, sin leerla con Fogón». */
  readonly debajo?: string;
  readonly alCambiar: (ficheros: readonly FicheroDeLaFactura[]) => void;
}) {
  return (
    <ul
      aria-label="El papel de la factura"
      className="flex flex-col divide-y divide-borde rounded-[22px] border border-borde bg-superficie px-e4 [box-shadow:var(--sombra-tarjeta)]"
    >
      {ficheros.map((f) => (
        <li key={f.clave} className="flex items-center gap-[14px] py-[14px]">
          <img
            src={comoImagen(f.primera)}
            alt=""
            className="h-[82px] w-[62px] shrink-0 rounded-[12px] border border-borde bg-white object-cover object-top"
          />
          <span className="min-w-0 flex-1">
            <b className="block text-cuerpo font-semibold [overflow-wrap:anywhere]">{f.nombre}</b>
            <small className="block text-[0.84375rem] text-texto-tenue">
              {debajo ?? hojasDe(f.hojas)}
            </small>
          </span>
          <BotonDeIcono
            etiqueta={`Quitar ${f.nombre}`}
            alPulsar={() => {
              alCambiar(ficheros.filter((x) => x.clave !== f.clave));
            }}
          >
            <IconoCerrar size={20} />
          </BotonDeIcono>
        </li>
      ))}
    </ul>
  );
}

/** «La factura»: su PDF o sus fotos, y nada se lee hasta «Enviar» (la maqueta aprobada, 5). */
export function ElPapelDeLaFactura({
  ficheros,
  fogonLee,
  yaLeida,
  alCambiar,
  alEnviar,
  alSeguir,
  alEscribir,
  alVolver,
}: {
  readonly ficheros: readonly FicheroDeLaFactura[];
  readonly fogonLee: boolean;
  /** Ya se leyeron estas hojas: se sigue sin gastar otra vez. */
  readonly yaLeida: boolean;
  readonly alCambiar: (ficheros: readonly FicheroDeLaFactura[]) => void;
  readonly alEnviar: () => void;
  readonly alSeguir: () => void;
  readonly alEscribir: () => void;
  readonly alVolver: () => void;
}) {
  const papel = usarElegirPapel(ficheros, alCambiar);
  const hojas = cuantasHojas(ficheros);
  const deCamara = ficheros.at(-1)?.camara === true;

  return (
    <Pagina
      donde="Adjuntar factura"
      alVolver={alVolver}
      paso={[1, 2]}
      titulo="La factura"
      guia="De una en una, con todas sus hojas."
      {...(ficheros.length === 0
        ? {}
        : {
            pie: (
              <PieDeLaPagina
                titulo={hojasDe(hojas)}
                debajo={
                  fogonLee ? creditos(CREDITOS_DE_FOGON.leer_factura) : 'Escribes tú los datos'
                }
              >
                <BotonRedondo
                  tono="principal"
                  disabled={papel.preparando}
                  icono={fogonLee ? <IconoEnviar size={18} /> : <IconoAdelante size={18} />}
                  onClick={fogonLee ? alEnviar : alEscribir}
                >
                  {fogonLee ? 'Enviar' : 'Siguiente'}
                </BotonRedondo>
              </PieDeLaPagina>
            ),
          })}
    >
      {yaLeida && (
        <Opcion
          principal
          mosaico={
            <MosaicoDe color="verde">
              <IconoHecho size={20} />
            </MosaicoDe>
          }
          titulo="Ya está leída"
          debajo="Sigue revisándola, sin gastar otra vez."
          alPulsar={alSeguir}
        />
      )}
      {ficheros.length === 0 ? (
        <>
          <Opcion
            principal
            ocupada={papel.preparando}
            mosaico={
              <MosaicoDe color="naranja">
                <IconoDocumento size={20} />
              </MosaicoDe>
            }
            titulo="El PDF, o fotos que ya tienes"
            debajo="La que te mandan por correo o por WhatsApp."
            alPulsar={() => {
              papel.elegir('ficheros');
            }}
          />
          <Opcion
            ocupada={papel.preparando}
            mosaico={
              <MosaicoDe color="azul">
                <IconoCamara size={20} />
              </MosaicoDe>
            }
            titulo="Hacer una foto"
            debajo="Si te la han dado en papel. Todas sus hojas."
            alPulsar={() => {
              papel.elegir('camara');
            }}
          />
          <Opcion
            disabled={papel.preparando}
            mosaico={
              <MosaicoDe color="verde">
                <IconoEditar size={20} />
              </MosaicoDe>
            }
            titulo="Escribir los datos"
            debajo="Sin Fogón: no gasta créditos."
            alPulsar={alEscribir}
          />
        </>
      ) : (
        <>
          <LosFicheros ficheros={ficheros} alCambiar={alCambiar} />
          <BotonRedondo
            ancho
            cargando={papel.preparando}
            icono={deCamara ? <IconoCamara size={20} /> : <IconoAnadir size={20} />}
            onClick={() => {
              papel.elegir(deCamara ? 'camara' : 'ficheros');
            }}
          >
            {deCamara ? 'Otra foto' : 'Añadir otra hoja'}
          </BotonRedondo>
        </>
      )}
      {papel.noSeAbre !== null && (
        <p role="alert" className="text-secundario text-mal">
          {papel.noSeAbre}
        </p>
      )}
      <LosSelectores papel={papel} />
      <p className="mx-e1 mt-e1 flex items-start gap-[9px] text-[0.84375rem] leading-[1.45] text-texto-suave">
        <span aria-hidden className="mt-px shrink-0 text-texto-tenue">
          <IconoInfo size={18} />
        </span>
        Estook la guarda 6 años, tal como llegó. Si te la han dado en papel, guarda también el
        papel.
      </p>
    </Pagina>
  );
}
