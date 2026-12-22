import { useState } from 'react';
import { Link } from 'react-router-dom';
import { puedeEditar } from '@estook/permisos';
import { enlaceDeCorreo, enlaceDeWhatsApp } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano, Hoja } from '@estook/ui';
import { IconoChat, IconoDescargar, IconoEnviar, IconoHecho } from '@estook/iconos';
import {
  bajarElDocumento,
  compartirElDocumento,
  sabeCompartir,
  type UnDocumento,
} from '../documentos/BotonDelDocumento.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { Canal, UnPedido } from './contrato.ts';
import { BotonRedondo, EnlaceRedondo } from './piezas.tsx';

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
  const [haciendo, setHaciendo] = useState<'papel' | 'apuntar' | null>(null);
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

  if (por !== null) {
    return (
      <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo="¿Lo has enviado?">
        <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
          <p className="mb-e1 text-[0.90625rem] text-texto-suave">
            {por === 'impreso'
              ? 'Se ha descargado con el pedido ya escrito, sin precios.'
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
            boton: (
              <EnlaceRedondo
                key="whatsapp"
                tono={tono('whatsapp')}
                icono={<IconoChat size={20} />}
                href={enlaceDeWhatsApp(whatsapp, datos.texto)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  setPor('whatsapp');
                }}
              >
                Por WhatsApp
              </EnlaceRedondo>
            ),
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
