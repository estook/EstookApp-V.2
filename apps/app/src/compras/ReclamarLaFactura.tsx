import { useState } from 'react';
import { enlaceDeCorreo, enlaceDeWhatsApp } from '@estook/dominio';
import { Aviso, Cargando, ErrorEnCristiano, Hoja } from '@estook/ui';
import { IconoChat, IconoDocumento, IconoEnviar, IconoHecho } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { FACTURAS, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { UnaFactura } from './contrato.ts';
import { BotonRedondo, EnlaceRedondo, Pagina } from './piezas.tsx';
import { copiarTexto } from './utilidades.ts';

/**
 * «Así le llega» (0199, 25; la maqueta aprobada, 9): el mensaje para el proveedor, ya escrito.
 *
 * **Lo envía la persona** desde su WhatsApp o su correo. Después se pregunta si ha salido, como con
 * un pedido: abrir WhatsApp no es enviar.
 */
export function ReclamarLaFactura({ facturaId }: { readonly facturaId: string }) {
  const { cliente } = usarSesion();
  const { ir, volver } = usarPorPasos(FACTURAS);
  const refrescar = usarRefrescarCompras();
  const lectura = usarLectura<UnaFactura>('una_factura', { factura_id: facturaId });
  const [abierto, setAbierto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [apuntando, setApuntando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const alVolver = () => {
    volver({ factura: facturaId });
  };
  const datos = lectura.data;
  const donde = datos === undefined ? 'Reclamar' : `Factura ${datos.factura.numero}`;

  if (datos === undefined) {
    return (
      <Pagina donde={donde} alVolver={alVolver} titulo="Así le llega">
        {lectura.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir esta factura">
            Vuelve a intentarlo dentro de un momento.
          </Aviso>
        ) : (
          <Cargando que="el mensaje" lineas={3} />
        )}
      </Pagina>
    );
  }
  if (datos.reclamar === null) {
    return (
      <Pagina donde={donde} alVolver={alVolver} titulo="No hay nada que reclamar">
        <Aviso tono="bien" titulo={datos.factura.comoVa?.frase ?? 'Cuadra'}>
          {datos.factura.proveedor} · {datos.factura.numero}
        </Aviso>
      </Pagina>
    );
  }
  const { texto, asunto, whatsapp, correo } = datos.reclamar;

  async function apuntar() {
    setApuntando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('reclamar_factura', { factura_id: facturaId });
    setApuntando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    ir({ factura: facturaId }, true);
  }

  const seHaAbierto = () => {
    setAbierto(true);
  };
  const porCorreo = (tono: 'principal' | 'secundario') =>
    correo !== null && (
      <EnlaceRedondo
        tono={tono}
        icono={<IconoEnviar size={20} />}
        href={enlaceDeCorreo(correo, asunto, texto)}
        onClick={seHaAbierto}
      >
        {tono === 'principal' ? 'Enviar por correo' : 'Por correo'}
      </EnlaceRedondo>
    );
  const copiar = (
    <BotonRedondo
      ancho
      tono={whatsapp === null && correo === null ? 'principal' : 'secundario'}
      icono={copiado ? <IconoHecho size={20} /> : <IconoDocumento size={20} />}
      onClick={() => {
        void copiarTexto(texto).then(setCopiado);
      }}
    >
      {copiado ? 'Copiado' : 'Copiar'}
    </BotonRedondo>
  );

  return (
    <Pagina
      donde={donde}
      alVolver={alVolver}
      titulo="Así le llega"
      guia="Lo puedes cambiar antes de enviarlo."
    >
      {error !== null && !abierto && <ErrorEnCristiano error={error} />}
      <div className="whitespace-pre-line rounded-[20px] rounded-bl-[6px] bg-bien-suave px-[18px] py-e4 text-cuerpo leading-normal text-texto [overflow-wrap:anywhere]">
        {texto}
      </div>
      {whatsapp !== null ? (
        <>
          <EnlaceRedondo
            tono="principal"
            icono={<IconoChat size={20} />}
            href={enlaceDeWhatsApp(whatsapp, texto)}
            target="_blank"
            rel="noreferrer"
            onClick={seHaAbierto}
          >
            Enviar por WhatsApp
          </EnlaceRedondo>
          <div
            className={
              correo === null ? 'grid gap-[10px]' : 'grid grid-cols-2 gap-[10px] [&>*]:ms-0!'
            }
          >
            {porCorreo('secundario')}
            {copiar}
          </div>
        </>
      ) : (
        <>
          {porCorreo('principal')}
          {copiar}
        </>
      )}
      {whatsapp === null && correo === null && (
        <p className="text-center text-secundario text-texto-suave">
          Pon su WhatsApp o su correo en su ficha y saldrá ya escrito.
        </p>
      )}
      {copiado && (
        <BotonRedondo
          tono="texto"
          ancho
          cargando={apuntando}
          onClick={() => {
            void apuntar();
          }}
        >
          Ya se lo he enviado
        </BotonRedondo>
      )}
      {abierto && (
        <Hoja
          abierta
          ajustada
          estrecha
          alCerrar={() => {
            setAbierto(false);
          }}
          titulo="¿Lo has enviado?"
        >
          <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
            <p className="mb-e1 text-[0.90625rem] text-texto-suave">
              La factura queda como reclamada hasta que os pongáis de acuerdo.
            </p>
            {error !== null && <ErrorEnCristiano error={error} />}
            <div className="grid grid-cols-2 gap-[10px]">
              <BotonRedondo
                onClick={() => {
                  setAbierto(false);
                }}
              >
                Todavía no
              </BotonRedondo>
              <BotonRedondo
                tono="principal"
                icono={<IconoHecho size={20} />}
                cargando={apuntando}
                onClick={() => {
                  void apuntar();
                }}
              >
                Sí, enviado
              </BotonRedondo>
            </div>
          </div>
        </Hoja>
      )}
    </Pagina>
  );
}
