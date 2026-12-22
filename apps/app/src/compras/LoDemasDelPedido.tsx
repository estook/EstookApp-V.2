import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano, Hoja } from '@estook/ui';
import {
  IconoBorrar,
  IconoChat,
  IconoDescargar,
  IconoDocumento,
  IconoEditar,
  IconoEnviar,
  IconoNota,
} from '@estook/iconos';
import { ElegirConversacion } from '../chat/AlChat.tsx';
import { bajarElDocumento, type UnDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LineaEnPantalla } from './cambiosDelPedido.ts';
import { cuandoSeDejo } from './cuandoFue.ts';
import type { UnPedido } from './contrato.ts';
import { BotonRedondo, CajaDePrecio, CajaLarga, MosaicoDe, Opcion } from './piezas.tsx';
import { copiarTexto } from './utilidades.ts';

/**
 * Los tres puntos del pedido (0199, 24): lo que se hace de vez en cuando, para que en la página
 * quede un solo botón principal.
 */
export function LoDemasDelPedido({
  datos,
  alDia,
  alCerrar,
  alCambiar,
  alVolverAEnviar,
  alPonerNota,
  alCancelar,
  alFallar,
}: {
  readonly datos: UnPedido;
  /** Guarda lo que falte y vuelve a leerlo: el PDF y el texto los escribe el servidor. */
  readonly alDia: () => Promise<boolean>;
  readonly alCerrar: () => void;
  readonly alCambiar?: () => void;
  readonly alVolverAEnviar?: () => void;
  readonly alPonerNota?: (nota: string | null) => void;
  readonly alCancelar: () => Promise<void>;
  readonly alFallar: (error: ErrorDeLaApi) => void;
}) {
  const { cliente } = usarSesion();
  const { pedido, proveedor } = datos;
  const [en, setEn] = useState<'menu' | 'nota' | 'chat' | 'cancelar'>('menu');
  const [haciendoElPdf, setHaciendoElPdf] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const abierto = pedido.estado === 'borrador' || pedido.estado === 'enviado';
  const vacio = datos.lineas.length === 0;

  async function descargar() {
    setHaciendoElPdf(true);
    setError(null);
    if (await alDia()) {
      const respuesta = await cliente.consultar<UnDocumento>('pedido_en_pdf', {
        pedido_id: pedido.id,
      });
      if (respuesta.ok) {
        bajarElDocumento(respuesta.datos);
        alCerrar();
        return;
      }
      setError(respuesta.error);
    }
    setHaciendoElPdf(false);
  }

  if (en === 'chat') {
    return <ElegirConversacion tarjeta={{ tipo: 'pedido', id: pedido.id }} alCerrar={alCerrar} />;
  }
  if (en === 'nota' && alPonerNota !== undefined) {
    return (
      <LaNota
        de={pedido.notas ?? ''}
        alCerrar={alCerrar}
        alPoner={(nota) => {
          alPonerNota(nota);
          alCerrar();
        }}
      />
    );
  }
  if (en === 'cancelar') {
    return (
      <Cancelar datos={datos} alCerrar={alCerrar} alCancelar={alCancelar} alFallar={alFallar} />
    );
  }

  const quienLoHizo = pedido.quienLoHizo ?? 'Alguien que ya no está';
  return (
    <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo={`Pedido ${String(pedido.numero)}`}>
      <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
        <p className="mb-e1 text-[0.90625rem] text-texto-suave">
          Lo empezó {quienLoHizo} · {cuandoSeDejo(pedido.creadoEn)}
        </p>
        {error !== null && <ErrorEnCristiano error={error} />}
        {alCambiar !== undefined && (
          <Opcion
            mosaico={
              <MosaicoDe color="naranja">
                <IconoEditar size={20} />
              </MosaicoDe>
            }
            titulo="Cambiar el pedido"
            debajo="Avisa tú al proveedor del cambio."
            alPulsar={alCambiar}
          />
        )}
        {alVolverAEnviar !== undefined && (
          <Opcion
            mosaico={
              <MosaicoDe color="verde">
                <IconoEnviar size={20} />
              </MosaicoDe>
            }
            titulo="Enviarlo otra vez"
            alPulsar={alVolverAEnviar}
          />
        )}
        {alPonerNota !== undefined && (
          <Opcion
            mosaico={
              <MosaicoDe color="naranja">
                <IconoNota size={20} />
              </MosaicoDe>
            }
            titulo="Nota para el proveedor"
            debajo="Sale al final del pedido."
            alPulsar={() => {
              setEn('nota');
            }}
          />
        )}
        <Opcion
          mosaico={
            <MosaicoDe color="azul">
              <IconoDescargar size={20} />
            </MosaicoDe>
          }
          titulo="Descargar el PDF"
          ocupada={haciendoElPdf}
          disabled={vacio}
          alPulsar={() => {
            void descargar();
          }}
        />
        <Opcion
          mosaico={
            <MosaicoDe color="azul">
              <IconoDocumento size={20} />
            </MosaicoDe>
          }
          titulo={copiado ?? 'Copiar el texto'}
          debajo="Para pegarlo en su web o donde se lo pidas."
          disabled={vacio}
          alPulsar={() => {
            void copiarTexto(datos.texto).then((bien) => {
              setCopiado(bien ? 'Copiado' : 'Este navegador no deja copiar');
            });
          }}
        />
        <Opcion
          mosaico={
            <MosaicoDe color="morado">
              <IconoChat size={20} />
            </MosaicoDe>
          }
          titulo="Compartirlo por el chat"
          alPulsar={() => {
            setEn('chat');
          }}
        />
        {abierto && (
          <Opcion
            mosaico={
              <MosaicoDe color="rojo">
                <IconoBorrar size={20} />
              </MosaicoDe>
            }
            titulo="Cancelar el pedido"
            {...(pedido.estado === 'enviado'
              ? { debajo: `Díselo tú a ${proveedor.nombre}: Estook no se lo dice.` }
              : {})}
            alPulsar={() => {
              setEn('cancelar');
            }}
          />
        )}
      </div>
    </Hoja>
  );
}

function LaNota({
  de,
  alCerrar,
  alPoner,
}: {
  readonly de: string;
  readonly alCerrar: () => void;
  readonly alPoner: (nota: string | null) => void;
}) {
  const [nota, setNota] = useState(de);
  return (
    <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo="Nota para el proveedor">
      <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
        <CajaLarga
          etiqueta="Nota para el proveedor"
          ejemplo="Traedlo antes de las diez, por la puerta de atrás"
          valor={nota}
          alCambiar={setNota}
        />
        <BotonRedondo
          tono="principal"
          ancho
          onClick={() => {
            alPoner(nota.trim() === '' ? null : nota.trim());
          }}
        >
          Guardar la nota
        </BotonRedondo>
      </div>
    </Hoja>
  );
}

/** El precio que se espera pagar en este pedido. No cambia el del producto. */
export function ElPrecio({
  linea,
  alCerrar,
  alPoner,
}: {
  readonly linea: LineaEnPantalla;
  readonly alCerrar: () => void;
  readonly alPoner: (precioCentimos: number | null) => void;
}) {
  const [precio, setPrecio] = useState(linea.precioCentimos);
  return (
    <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo={linea.producto}>
      <form
        className="flex flex-col gap-[10px] pb-e2 pt-e3"
        onSubmit={(e) => {
          e.preventDefault();
          alPoner(precio);
        }}
      >
        <p className="mb-e1 text-[0.90625rem] text-texto-suave">
          Lo que esperas pagar en este pedido, sin IVA. Al recibirlo se compara con lo que te
          cobran.
        </p>
        <CajaDePrecio
          etiqueta={linea.formato ?? `Por ${linea.unidadDeUso}`}
          nombre={`Precio de ${linea.producto}`}
          valor={precio}
          alCambiar={setPrecio}
        />
        <BotonRedondo type="submit" tono="principal" ancho>
          Guardar el precio
        </BotonRedondo>
      </form>
    </Hoja>
  );
}

/** Cancelar. Nada se borra: queda cancelado, con quién, cuándo y por qué. */
function Cancelar({
  datos,
  alCerrar,
  alCancelar,
  alFallar,
}: {
  readonly datos: UnPedido;
  readonly alCerrar: () => void;
  readonly alCancelar: () => Promise<void>;
  readonly alFallar: (error: ErrorDeLaApi) => void;
}) {
  const { cliente } = usarSesion();
  const [motivo, setMotivo] = useState('');
  const [cancelando, setCancelando] = useState(false);
  // Uno que nadie ha recibido no hay que explicarlo; uno enviado, sí.
  const enviado = datos.pedido.estado === 'enviado';

  async function cancelar() {
    setCancelando(true);
    const respuesta = await cliente.ejecutar('cancelar_pedido', {
      pedido_id: datos.pedido.id,
      motivo: motivo.trim() === '' ? 'Sin llegar a enviarlo' : motivo.trim(),
    });
    if (respuesta.ok) await alCancelar();
    else alFallar(respuesta.error);
    alCerrar();
  }

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      alCerrar={alCerrar}
      titulo={`¿Cancelar el pedido ${String(datos.pedido.numero)}?`}
    >
      <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
        <p className="mb-e1 text-[0.90625rem] text-texto-suave">
          {enviado
            ? `${datos.proveedor.nombre} puede estar preparándolo. Cancélalo aquí y díselo tú: Estook no se lo dice.`
            : 'Todavía no se ha enviado. Queda apuntado como cancelado.'}
        </p>
        <CajaLarga
          etiqueta="¿Por qué se cancela?"
          ejemplo={
            enviado ? '¿Por qué? Lo trae otro, nos hemos equivocado…' : '¿Por qué? (si quieres)'
          }
          valor={motivo}
          alCambiar={setMotivo}
        />
        <div className="grid grid-cols-2 gap-[10px]">
          <BotonRedondo onClick={alCerrar}>No cancelar</BotonRedondo>
          <BotonRedondo
            tono="peligro"
            disabled={enviado && motivo.trim() === ''}
            cargando={cancelando}
            onClick={() => {
              void cancelar();
            }}
          >
            Cancelarlo
          </BotonRedondo>
        </div>
      </div>
    </Hoja>
  );
}
