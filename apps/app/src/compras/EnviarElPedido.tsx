import { useState, type AnchorHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { puedeEditar } from '@estook/permisos';
import { enlaceDeCorreo, enlaceDeWhatsApp } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano, Hoja } from '@estook/ui';
import {
  IconoChat,
  IconoDescargar,
  IconoDocumento,
  IconoEnviar,
  IconoFlechaDerecha,
  IconoHecho,
} from '@estook/iconos';
import { esUnMovil } from '../alta/queAparato.ts';
import {
  bajarElDocumento,
  comoFichero,
  compartirElDocumento,
  sabeCompartir,
  type UnDocumento,
} from '../documentos/BotonDelDocumento.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { Canal, UnPedido } from './contrato.ts';
import { BotonRedondo, EnlaceRedondo, Opcion } from './piezas.tsx';

/** El verde de WhatsApp, oscurecido hasta que el blanco se lee encima. */
const VERDE = {
  backgroundColor: '#0f8042',
  backgroundImage: 'linear-gradient(135deg, #0f8042, #0d7139)',
} as const;

/**
 * WhatsApp no deja que una app abra **un chat concreto con un fichero puesto**: o su chat con el
 * texto, o el PDF y el texto con el chat a elegir. Lo segundo lo hace la hoja de compartir del móvil.
 */
const SABE_CON_EL_PDF = () =>
  esUnMovil() && sabeCompartir(new File(['%PDF'], 'pedido.pdf', { type: 'application/pdf' }));

/** «Por WhatsApp», entero y en verde: abre el chat de ese proveedor. */
function PorWhatsApp(resto: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className'>) {
  return (
    <a
      {...resto}
      className="flex w-full items-center gap-[13px] rounded-[20px] py-[13px] pl-e3 pr-e4 text-white [box-shadow:var(--sombra-tarjeta)] hover:brightness-110 [[data-cocina=si]_&]:bg-[#0a5a2e]! [[data-cocina=si]_&]:bg-none!"
      style={VERDE}
    >
      <span
        aria-hidden
        className="grid size-[42px] shrink-0 place-items-center rounded-[13px] bg-white/20"
      >
        <IconoChat size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[1rem] font-bold leading-snug">Por WhatsApp</b>
        <small className="block text-[0.84375rem] leading-snug">
          Abre su chat, con el pedido escrito
        </small>
      </span>
      <IconoFlechaDerecha size={20} aria-hidden className="shrink-0" />
    </a>
  );
}

/**
 * «Enviar a Frutas Antonio» (0199, 24): por donde se le pide a ese proveedor, primero.
 *
 * Después se pregunta **si se ha enviado**, porque abrir WhatsApp no es enviar: la persona puede
 * cerrarlo, y apuntarlo en ese momento sería mentir. Lo mismo sirve para avisarle de un cambio.
 */
export function EnviarElPedido({
  datos,
  dia,
  resumen,
  porUnCambio,
  alCerrar,
  alEnviar,
}: {
  readonly datos: UnPedido;
  readonly dia: string | null;
  /** «4 productos · 224,30 € · llega mañana». */
  readonly resumen: string;
  /** Ya lo tenía: se le manda otra vez, con lo que ha cambiado. */
  readonly porUnCambio: boolean;
  readonly alCerrar: () => void;
  readonly alEnviar: () => Promise<void>;
}) {
  const { cliente, permisos } = usarSesion();
  const { pedido, proveedor } = datos;
  const falta = datos.entrega?.falta ?? null;
  /** Por dónde se acaba de abrir: falta decir si ha salido. */
  const [por, setPor] = useState<Canal | null>(null);
  const [papel, setPapel] = useState<File | null>(null);
  const [haciendo, setHaciendo] = useState<'papel' | 'con_pdf' | 'apuntar' | null>(null);
  const [conPdf] = useState(SABE_CON_EL_PDF);
  /** El PDF ya hecho, por si el móvil pide otro toque para compartirlo. */
  const [listo, setListo] = useState<File | null>(null);
  /** Se ha mandado con el PDF, y no abriendo su chat. */
  const [fueConPdf, setFueConPdf] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function apuntar(canal: Canal) {
    setHaciendo('apuntar');
    setError(null);
    const respuesta = await cliente.ejecutar('enviar_pedido', {
      pedido_id: pedido.id,
      canal,
      ...(dia === null ? {} : { llega_el: dia }),
    });
    if (!respuesta.ok) {
      setHaciendo(null);
      setError(respuesta.error);
      return;
    }
    await alEnviar();
    alCerrar();
  }

  async function descargar() {
    setHaciendo('papel');
    setError(null);
    const respuesta = await cliente.consultar<UnDocumento>('pedido_en_pdf', {
      pedido_id: pedido.id,
    });
    setHaciendo(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setPapel(bajarElDocumento(respuesta.datos));
    setPor('impreso');
  }

  /** El PDF y el pedido escrito, a la vez. El chat lo elige la persona. */
  async function mandarConElPdf() {
    setHaciendo('con_pdf');
    setError(null);
    // Por si WhatsApp deja fuera el texto al llevar un fichero: queda copiado para pegarlo.
    await navigator.clipboard.writeText(datos.texto).catch(() => undefined);
    let fichero = listo;
    if (fichero === null) {
      const respuesta = await cliente.consultar<UnDocumento>('pedido_en_pdf', {
        pedido_id: pedido.id,
      });
      if (!respuesta.ok) {
        setHaciendo(null);
        setError(respuesta.error);
        return;
      }
      fichero = comoFichero(respuesta.datos);
    }
    const como = await compartirElDocumento(fichero, datos.texto);
    setHaciendo(null);
    setListo(fichero);
    if (como !== 'compartido') return;
    setFueConPdf(true);
    setPor('whatsapp');
  }

  if (por !== null) {
    return (
      <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo="¿Lo has enviado?">
        <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
          <p className="mb-e1 text-[0.90625rem] text-texto-suave">
            {por === 'impreso'
              ? 'Se ha descargado con el pedido ya escrito, sin precios.'
              : fueConPdf
                ? 'Van el PDF y el pedido escrito. Si el texto no ha salido, pégalo: está copiado.'
                : 'Se ha abierto con el pedido ya escrito.'}
          </p>
          {error !== null && <ErrorEnCristiano error={error} />}
          {papel !== null && sabeCompartir(papel) && (
            <BotonRedondo
              ancho
              onClick={() => {
                void compartirElDocumento(papel);
              }}
            >
              Compartir el PDF
            </BotonRedondo>
          )}
          <div className="grid grid-cols-2 gap-[10px]">
            <BotonRedondo onClick={alCerrar}>Todavía no</BotonRedondo>
            <BotonRedondo
              tono="principal"
              icono={<IconoHecho size={20} />}
              cargando={haciendo === 'apuntar'}
              onClick={() => {
                void apuntar(por);
              }}
            >
              Sí, enviado
            </BotonRedondo>
          </div>
        </div>
      </Hoja>
    );
  }

  const { whatsapp, correo } = proveedor;
  // Al que se le pide de palabra no se le abre nada: el botón principal es decir que ya está.
  const dePalabra =
    proveedor.comoSePide === 'telefono' ||
    proveedor.comoSePide === 'web' ||
    proveedor.comoSePide === 'comercial'
      ? proveedor.comoSePide
      : null;
  const primero: Canal =
    dePalabra ??
    (proveedor.comoSePide === 'correo' && correo !== null
      ? 'correo'
      : whatsapp !== null
        ? 'whatsapp'
        : correo !== null
          ? 'correo'
          : 'impreso');
  const tono = (canal: Canal) => (canal === primero ? 'principal' : 'secundario');

  const cadaUno: readonly { readonly canal: Canal; readonly boton: React.ReactNode }[] = [
    ...(whatsapp === null
      ? []
      : [
          {
            canal: 'whatsapp' as const,
            boton: (() => {
              const suChat = {
                href: enlaceDeWhatsApp(whatsapp, datos.texto),
                target: '_blank',
                rel: 'noreferrer',
                onClick: () => {
                  setPor('whatsapp');
                },
              };
              return primero === 'whatsapp' ? (
                <PorWhatsApp key="whatsapp" {...suChat} />
              ) : (
                <EnlaceRedondo key="whatsapp" icono={<IconoChat size={20} />} {...suChat}>
                  Por WhatsApp
                </EnlaceRedondo>
              );
            })(),
          },
        ]),
    ...(correo === null
      ? []
      : [
          {
            canal: 'correo' as const,
            boton: (
              <EnlaceRedondo
                key="correo"
                tono={tono('correo')}
                icono={<IconoEnviar size={20} />}
                href={enlaceDeCorreo(correo, datos.asunto, datos.texto)}
                onClick={() => {
                  setPor('correo');
                }}
              >
                Por correo
              </EnlaceRedondo>
            ),
          },
        ]),
    {
      canal: 'impreso' as const,
      boton: (
        <BotonRedondo
          key="impreso"
          tono={tono('impreso')}
          ancho
          icono={<IconoDescargar size={20} />}
          cargando={haciendo === 'papel'}
          onClick={() => {
            void descargar();
          }}
        >
          Descargar PDF
        </BotonRedondo>
      ),
    },
  ];
  const losDemas = cadaUno.filter((c) => c.canal !== primero);
  const yaEsta = (
    <BotonRedondo
      tono={dePalabra === null ? 'texto' : 'principal'}
      ancho
      cargando={haciendo === 'apuntar'}
      onClick={() => {
        void apuntar(dePalabra ?? 'telefono');
      }}
    >
      {porUnCambio
        ? 'Ya se lo he dicho'
        : dePalabra === 'web'
          ? 'Ya lo he pedido en su web'
          : dePalabra === 'comercial'
            ? 'Ya se lo he pedido a su comercial'
            : 'Ya se lo he pedido por teléfono'}
    </BotonRedondo>
  );

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      alCerrar={alCerrar}
      titulo={
        porUnCambio ? `Enviárselo otra vez a ${proveedor.nombre}` : `Enviar a ${proveedor.nombre}`
      }
    >
      <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
        <p className="mb-e1 text-[0.90625rem] tabular-nums text-texto-suave">{resumen}</p>
        {error !== null && <ErrorEnCristiano error={error} />}
        {dePalabra === null ? cadaUno.find((c) => c.canal === primero)?.boton : yaEsta}
        {whatsapp !== null && conPdf && (
          <Opcion
            mosaico={
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-[13px] text-white"
                style={VERDE}
              >
                <IconoDocumento size={20} />
              </span>
            }
            titulo={listo === null ? 'WhatsApp con el PDF' : 'El PDF está listo: enviarlo'}
            debajo={
              haciendo === 'con_pdf'
                ? 'Preparando el PDF…'
                : listo === null
                  ? 'Van los dos. El chat lo eliges tú'
                  : 'Toca otra vez y elige el chat'
            }
            ocupada={haciendo === 'con_pdf'}
            alPulsar={() => {
              void mandarConElPdf();
            }}
          />
        )}
        {losDemas.length > 0 && (
          <div
            className={
              losDemas.length === 2
                ? 'grid grid-cols-2 gap-[10px] [&>*]:ms-0! [[data-cocina=si]_&]:gap-e3 max-sm:[&>*]:px-e2 max-[359px]:[&>*>svg]:hidden'
                : 'grid gap-[10px]'
            }
          >
            {losDemas.map((c) => c.boton)}
          </div>
        )}
        {dePalabra === null && yaEsta}
        {falta !== null && (
          <p className="rounded-grande bg-atencion-suave px-[14px] py-[10px] text-secundario text-atencion">
            {falta === 'la dirección'
              ? 'El PDF sale sin la dirección de entrega: este local no la tiene puesta. '
              : `En el PDF, a la dirección de entrega le falta ${falta}. `}
            {puedeEditar(permisos, 'app.ajustes') ? (
              <Link to="/ajustes/local#datos-del-local" className="font-semibold underline">
                Ponerla en Ajustes
              </Link>
            ) : (
              'Se pone en Ajustes: lo hace un gerente.'
            )}
          </p>
        )}
        {whatsapp === null && correo === null && dePalabra === null && (
          <p className="text-secundario text-texto-suave">
            Pon su WhatsApp o su correo en su ficha y el pedido saldrá ya escrito.
          </p>
        )}
      </div>
    </Hoja>
  );
}
