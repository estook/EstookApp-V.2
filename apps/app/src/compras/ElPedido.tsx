import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { comoVaElMinimo, totalDelPedido } from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Cargando, ErrorEnCristiano, clases, sinAcentos } from '@estook/ui';
import {
  IconoAlmacen,
  IconoAtencion,
  IconoAtras,
  IconoEnviar,
  IconoEquipo,
  IconoFogon,
  IconoHecho,
  IconoMas,
} from '@estook/iconos';
import { comoDinero, conUnidadDeUso, type MisProductos } from '../almacen/contrato.ts';
import { CADA_MINUTO } from '../datos/alDia.ts';
import type { FogonYYo } from '../fogon/contrato.ts';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPaginaPorPasos } from '../ganchos/laCabecera.ts';
import { usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { AjustarConFogon } from './AjustarConFogon.tsx';
import {
  componer,
  conLaLinea,
  hayCambios,
  sinCantidad,
  type LineaEnPantalla,
} from './cambiosDelPedido.ts';
import { cuandoSeDejo, diaEnCorto } from './cuandoFue.ts';
import { CuandoLlega } from './CuandoLlega.tsx';
import { EnviarElPedido } from './EnviarElPedido.tsx';
import { ElPrecio, LoDemasDelPedido } from './LoDemasDelPedido.tsx';
import { POR_DONDE, cuantosProductos, type AyudaConElPedido } from './contrato.ts';
import { QuienLoRellena } from './QuienLoRellena.tsx';
import { usarElPedido } from '../ganchos/usarElPedido.ts';
import {
  Bloque,
  BotonMas,
  BotonRedondo,
  CajaDeBuscar,
  Contador,
  Fila,
  Filas,
  MosaicoDe,
  Pastilla,
} from './piezas.tsx';

/** Los que se enseñan sin buscar. Un mayorista tiene cientos, y esos se buscan. */
const A_LA_VISTA = 12;

/**
 * Un pedido, **en una sola página** (0199, 24), como `docs/maquetas/compras-el-pedido.html`.
 *
 * Es la misma para empezarlo, seguirlo, mirarlo cuando ya está enviado y para el cocinero al que le
 * han pedido que lo rellene. Un botón principal en cada momento: enviarlo, recibirlo o avisar de que
 * está listo. Se guarda solo.
 *
 * **Enviarlo lo hace quien puede comprometer el dinero del local** (0032). Estook no lo manda por su
 * cuenta: abre WhatsApp o el correo con el pedido escrito, sin un precio, y se apunta cuando la
 * persona dice que lo ha enviado.
 */
export function ElPedido({ pedidoId }: { readonly pedidoId: string }) {
  const { permisos } = usarSesion();
  const navegar = useNavigate();
  const cache = useQueryClient();
  const { ir, volver } = usarPorPasos();
  const albaran = usarAbiertoEnLaDireccion('albaran');
  const proveedorAbierto = usarAbiertoEnLaDireccion('proveedor');
  usarPaginaPorPasos();

  /** Uno ya enviado se mira; para tocarlo hay que decirlo («Cambiar el pedido»). */
  const [cambiandoElEnviado, setCambiandoElEnviado] = useState(false);
  const { consulta, cambios, cambiar, guardar, dejarlo, releer, error, setError } = usarElPedido(
    pedidoId,
    cambiandoElEnviado,
  );
  const ayuda = usarLectura<AyudaConElPedido>('ayuda_con_el_pedido', { pedido_id: pedidoId });
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});

  const [abierta, setAbierta] = useState<'enviar' | 'cambiado' | 'invitar' | 'mas' | null>(null);
  const [conFogon, setConFogon] = useState(false);
  const [precioDe, setPrecioDe] = useState<LineaEnPantalla | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const datos = consulta.data;
  const esperando = ayuda.data?.invitados.some((i) => !i.terminada) === true;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pedidoId, datos?.pedido.estado]);
  // Mientras otra persona lo rellena, lo que va poniendo se ve sin tocar nada.
  useEffect(() => {
    if (!esperando) return;
    const cada = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void cache.invalidateQueries({ queryKey: ['un_pedido'] });
      void cache.invalidateQueries({ queryKey: ['ayuda_con_el_pedido'] });
    }, CADA_MINUTO);
    return () => {
      clearInterval(cada);
    };
  }, [esperando, cache]);

  if (datos === undefined) {
    return (
      <Marco titulo="Pedido" alVolver={volver}>
        {consulta.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir este pedido">
            Puede que ya no esté, o que sea de otro local.
          </Aviso>
        ) : (
          <Cargando que="el pedido" lineas={5} />
        )}
      </Marco>
    );
  }

  const { pedido, proveedor } = datos;
  const lleva = datos.puedeEnviar;
  const borrador = pedido.estado === 'borrador';
  const enviado = pedido.estado === 'enviado';
  // Un cocinero, solo mientras no se ha enviado (0199, 23).
  const sePuedeCambiar = datos.puedeTocar && (borrador || (enviado && lleva && cambiandoElEnviado));
  const conPrecios = datos.puedeVerPrecios;
  const editaPrecios = puedeEditar(permisos, 'dato.precio_de_compra');
  const aMi = ayuda.data?.aMi ?? null;

  const lineas = componer(datos.lineas, cambios);
  const dentro = new Set(lineas.map((l) => l.productoId));

  // Un borrador de hace días tenía un día que ya pasó: el que vale es su próximo reparto.
  const leido = pedido.llegaEl;
  const pasado = borrador && (leido === null || leido < datos.hoy);
  const elDia =
    cambios.llegaEl !== undefined
      ? cambios.llegaEl
      : pasado
        ? (datos.proximoReparto?.llega ?? null)
        : leido;
  const cuando = elDia === null ? null : diaEnCorto(elDia, datos.hoy).frase;

  const notas = cambios.notas === undefined ? pedido.notas : cambios.notas;
  const total = totalDelPedido(lineas);
  const minimo =
    conPrecios && sePuedeCambiar && lineas.length > 0
      ? comoVaElMinimo(total, proveedor.minimoCentimos ?? null, proveedor.portesCentimos ?? null)
      : null;

  const poner = (l: LineaEnPantalla, cantidad: number) => {
    cambiar((antes) => conLaLinea(antes, l, { cantidad }));
  };

  /** Lo que falte, guardado y vuelto a leer: el mensaje lo escribe el servidor. */
  async function alDia(): Promise<boolean> {
    setOcupado(true);
    if (elDia !== leido) cambiar((antes) => ({ ...antes, llegaEl: elDia }));
    const fallo = await guardar();
    if (fallo === null) await consulta.refetch();
    setOcupado(false);
    return fallo === null;
  }

  // ── Cómo está ──────────────────────────────────────────────────────────────

  const losInvitados = ayuda.data?.invitados ?? [];
  const quienRellena = losInvitados.find((i) => !i.terminada) ?? losInvitados[0];
  const estado = (() => {
    if (borrador && aMi !== null) {
      return aMi.terminada ? (
        <Linea
          tono="bien"
          titulo={`${aMi.quien} ya lo sabe`}
          debajo="Puedes cambiarlo hasta que lo envíe."
        />
      ) : (
        <Linea
          quien={aMi.quien}
          titulo={`${aMi.quien} te ha pedido que lo rellenes`}
          debajo={lleva ? 'Cuando acabes, envíalo.' : `Pon lo que falta. Lo envía ${aMi.quien}.`}
        />
      );
    }
    if (borrador && quienRellena !== undefined) {
      return quienRellena.terminada ? (
        <Linea
          tono="bien"
          titulo={`${quienRellena.nombre} ya lo ha rellenado`}
          debajo="Revísalo y envíalo."
        />
      ) : (
        <Linea
          quien={quienRellena.nombre}
          titulo={`${quienRellena.nombre} lo está rellenando`}
          debajo="Te avisamos cuando acabe."
        />
      );
    }
    if (enviado) {
      const como = [
        ...(cuando === null ? [] : [`Llega ${cuando}.`]),
        ...(lleva && pedido.quienLoEnvio !== null
          ? [
              `Lo envió ${pedido.quienLoEnvio}${pedido.enviadoPorCanal === null ? '' : ` ${POR_DONDE[pedido.enviadoPorCanal]}`}.`,
            ]
          : []),
      ].join(' ');
      return (
        <Linea
          tono="bien"
          titulo={`Enviado ${pedido.enviadoEn === null ? '' : enMinuscula(cuandoSeDejo(pedido.enviadoEn))}`}
          debajo={como}
        />
      );
    }
    if (pedido.estado === 'cancelado') {
      return (
        <Linea
          tono="atencion"
          titulo={`Cancelado ${pedido.canceladoEn === null ? '' : enMinuscula(cuandoSeDejo(pedido.canceladoEn))}`}
          debajo={pedido.motivoDeCancelacion ?? ''}
        />
      );
    }
    if (pedido.estado === 'recibido' || pedido.estado === 'recibido_con_incidencias') {
      return (
        <Linea
          tono={pedido.estado === 'recibido' ? 'bien' : 'atencion'}
          titulo={`Recibido ${pedido.recibidoEn === null ? '' : enMinuscula(cuandoSeDejo(pedido.recibidoEn))}`}
          debajo={[
            ...(pedido.estado === 'recibido' ? [] : ['Con incidencias.']),
            ...(pedido.quienLoRecibio === null ? [] : [`Lo recibió ${pedido.quienLoRecibio}.`]),
          ].join(' ')}
        />
      );
    }
    return null;
  })();

  const alChat = () => {
    void navegar('/chat');
  };

  // ── El botón de cada momento ───────────────────────────────────────────────

  const principal = (() => {
    if (borrador && !lleva && aMi !== null) {
      return aMi.terminada ? (
        <BotonRedondo ancho onClick={alChat}>
          Volver al chat
        </BotonRedondo>
      ) : (
        <ListoAvisar pedidoId={pedidoId} quien={aMi.quien} guardar={guardar} alAcabar={releer} />
      );
    }
    if (borrador && lleva) {
      return (
        <BotonRedondo
          tono="principal"
          ancho
          icono={<IconoEnviar size={20} />}
          disabled={lineas.length === 0}
          cargando={ocupado}
          onClick={() => {
            void alDia().then((bien) => {
              if (bien) setAbierta('enviar');
            });
          }}
        >
          Enviar el pedido
        </BotonRedondo>
      );
    }
    if (enviado && cambiandoElEnviado) {
      return (
        <BotonRedondo
          tono="principal"
          ancho
          icono={<IconoHecho size={20} />}
          disabled={!hayCambios(cambios) || lineas.length === 0}
          cargando={ocupado}
          onClick={() => {
            void alDia().then((bien) => {
              if (!bien) return;
              setCambiandoElEnviado(false);
              setAbierta('cambiado');
            });
          }}
        >
          Guardar los cambios
        </BotonRedondo>
      );
    }
    if (enviado && lleva && datos.puedeTocar && editaPrecios) {
      return (
        <BotonRedondo
          tono="principal"
          ancho
          icono={<IconoAlmacen size={20} />}
          onClick={() => {
            ir({ pedido: pedidoId, recibir: '1' });
          }}
        >
          Recibir el pedido
        </BotonRedondo>
      );
    }
    if (!lleva) {
      return (
        <BotonRedondo ancho onClick={alChat}>
          Volver al chat
        </BotonRedondo>
      );
    }
    return null;
  })();

  const sinGuardar = error !== null && hayCambios(cambios);
  return (
    <Marco
      titulo={proveedor.nombre}
      {...(lleva
        ? {
            alTocarElTitulo: () => {
              proveedorAbierto.abrir(proveedor.id);
            },
          }
        : {})}
      debajo={
        sinGuardar && !cambiandoElEnviado ? (
          <span className="font-semibold text-mal">Sin guardar: se está reintentando</span>
        ) : (
          `Pedido ${String(pedido.numero)}${borrador && lleva ? ' · se guarda solo' : ''}`
        )
      }
      alVolver={() => {
        if (cambiandoElEnviado) {
          dejarlo();
          setCambiandoElEnviado(false);
        } else volver();
      }}
      {...(lleva
        ? {
            alAbrirMas: () => {
              setAbierta('mas');
            },
          }
        : {})}
    >
      {error !== null && !(sinGuardar && error.codigo === 'sin_conexion') && (
        <div className="mb-[14px]">
          <ErrorEnCristiano error={error} />
        </div>
      )}
      {!cambiandoElEnviado && estado}
      {cambiandoElEnviado && (
        <Linea
          tono="atencion"
          titulo={`${proveedor.nombre} ya tiene este pedido`}
          debajo="Cámbialo aquí y avísale tú del cambio."
        />
      )}

      <div className="max-lg:flex max-lg:flex-1 max-lg:flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-[18px]">
        <div className="flex min-w-0 flex-col gap-[12px] max-lg:pb-[14px] lg:gap-[14px]">
          {sePuedeCambiar && lleva && (
            <CuandoLlega
              dia={elDia}
              hoy={datos.hoy}
              reparto={datos.proximoReparto}
              alCambiar={(dia) => {
                cambiar((antes) => ({ ...antes, llegaEl: dia }));
              }}
            />
          )}
          {borrador && !lleva && cuando !== null && elDia !== null && (
            <p className="flex items-center gap-[9px] px-e1 text-[0.90625rem] text-texto-suave">
              <IconoAlmacen size={18} aria-hidden />
              Llega {cuando}, {diaEnCorto(elDia, datos.hoy).entero}
            </p>
          )}

          {borrador && lleva && (
            <Ayudas
              puedeInvitar={ayuda.data?.puedePedirAyuda === true && ayuda.data.aQuien.length > 0}
              hablaFogon={fogon.data?.habla === true}
              conFogon={conFogon}
              alInvitar={() => {
                setAbierta('invitar');
              }}
              alFogon={() => {
                setConFogon((antes) => !antes);
              }}
            />
          )}
          {conFogon && borrador && lleva && (
            <AjustarConFogon
              pedidoId={pedidoId}
              lineas={lineas}
              alPoner={(ajustes) => {
                const deAntes = lineas;
                cambiar((antes) =>
                  ajustes.reduce(
                    (suma, a) =>
                      conLaLinea(
                        suma,
                        deAntes.find((l) => l.productoId === a.productoId) ?? sinCantidad(a),
                        { cantidad: a.ahora },
                      ),
                    antes,
                  ),
                );
              }}
              alDeshacer={(ajustes) => {
                cambiar((antes) =>
                  ajustes.reduce(
                    (suma, a) =>
                      conLaLinea(suma, suma.lineas[a.productoId]?.de ?? sinCantidad(a), {
                        cantidad: a.antes,
                      }),
                    antes,
                  ),
                );
              }}
              alCerrar={() => {
                setConFogon(false);
              }}
            />
          )}

          {minimo !== null && !minimo.llega && (
            <Linea
              tono="atencion"
              titulo={`Faltan ${comoDinero(minimo.falta)} para su pedido mínimo, sin IVA`}
              debajo={
                (proveedor.portesCentimos ?? 0) > 0
                  ? `Puedes enviarlo igual: son ${comoDinero(proveedor.portesCentimos ?? 0)} de portes.`
                  : 'Puedes enviarlo igual.'
              }
              junta
            />
          )}

          <Bloque
            titulo={sePuedeCambiar || borrador ? 'En el pedido' : 'Lo que se ha pedido'}
            junto={cuantosProductos(lineas.length)}
          >
            {lineas.length === 0 ? (
              <p className="py-e2 text-cuerpo text-texto-suave">
                {sePuedeCambiar ? 'Añade lo que quieras pedir.' : 'No lleva nada.'}
              </p>
            ) : (
              <Filas>
                {lineas.map((l) => (
                  <li key={l.productoId}>
                    <Fila
                      titulo={l.producto}
                      debajo={
                        <LoDelProducto
                          l={l}
                          conPrecios={conPrecios}
                          conLoQueQueda={sePuedeCambiar}
                          elPrecioSeCambia={sePuedeCambiar && editaPrecios}
                        />
                      }
                      {...(sePuedeCambiar && editaPrecios
                        ? {
                            alTocarElTexto: {
                              que: 'Cambiar el precio',
                              hacer: () => {
                                setPrecioDe(l);
                              },
                            },
                          }
                        : {})}
                    >
                      {sePuedeCambiar ? (
                        <Contador
                          de={`Cuántos de ${l.producto}`}
                          valor={l.cantidad}
                          alCambiar={(cantidad) => {
                            // Vacío o a cero mientras se teclea no lo saca: lo quita la papelera.
                            if (cantidad !== null && cantidad > 0) poner(l, cantidad);
                          }}
                          alQuitar={{
                            etiqueta: `Quitar ${l.producto}`,
                            hacer: () => {
                              poner(l, 0);
                            },
                          }}
                        />
                      ) : (
                        <b className="shrink-0 pr-e1 text-[1.0625rem] font-semibold tabular-nums">
                          {l.cantidad.toLocaleString('es-ES')}
                        </b>
                      )}
                    </Fila>
                  </li>
                ))}
              </Filas>
            )}
          </Bloque>

          {(notas ?? '') !== '' && (
            <Bloque titulo="Nota para el proveedor">
              <p className="whitespace-pre-wrap text-cuerpo text-texto-suave">{notas}</p>
            </Bloque>
          )}

          {sePuedeCambiar && (
            <Anadir
              suyos={(datos.susProductos ?? []).map(sinCantidad)}
              dentro={dentro}
              conPrecios={conPrecios}
              alAnadir={(l) => {
                poner(l, 1);
              }}
            />
          )}

          {lleva && datos.albaranes.length > 0 && (
            <Bloque titulo="Lo que llegó">
              <Filas>
                {datos.albaranes.map((a) => (
                  <li key={a.id}>
                    <Fila
                      titulo={`Albarán ${a.numero ?? 'sin número'}`}
                      debajo={diaEnCorto(a.fecha, datos.hoy).entero}
                      alPulsar={() => {
                        albaran.abrir(a.id);
                      }}
                    >
                      {a.conIncidencias && <Pastilla tono="atencion">Con incidencias</Pastilla>}
                    </Fila>
                  </li>
                ))}
              </Filas>
            </Bloque>
          )}
        </div>

        <Resumen
          cifra={conPrecios ? comoDinero(total.total) : cuantosProductos(lineas.length)}
          debajo={
            conPrecios
              ? `${cuantosProductos(lineas.length)} · ${total.sinPrecio > 0 ? `${String(total.sinPrecio)} sin precio` : 'sin IVA'}`
              : sePuedeCambiar
                ? 'Se guarda solo'
                : ''
          }
        >
          {principal}
          {borrador && lleva && aMi !== null && !aMi.terminada && (
            <ListoAvisar
              pedidoId={pedidoId}
              quien={aMi.quien}
              guardar={guardar}
              alAcabar={releer}
              segundo
            />
          )}
        </Resumen>
      </div>

      {(abierta === 'enviar' || abierta === 'cambiado') && (
        <EnviarElPedido
          datos={datos}
          dia={elDia}
          resumen={[
            cuantosProductos(lineas.length),
            ...(conPrecios ? [`${comoDinero(total.total)} sin IVA`] : []),
            cuando === null ? 'sin día de entrega' : `llega ${cuando}`,
          ].join(' · ')}
          porUnCambio={abierta === 'cambiado'}
          alCerrar={() => {
            setAbierta(null);
          }}
          alEnviar={releer}
        />
      )}
      {abierta === 'invitar' && ayuda.data !== undefined && (
        <QuienLoRellena
          pedidoId={pedidoId}
          ayuda={ayuda.data}
          guardar={guardar}
          alCerrar={() => {
            setAbierta(null);
          }}
          alPedir={releer}
        />
      )}
      {abierta === 'mas' && (
        <LoDemasDelPedido
          datos={datos}
          alDia={alDia}
          alCerrar={() => {
            setAbierta(null);
          }}
          {...(enviado && !cambiandoElEnviado
            ? {
                alCambiar: () => {
                  setAbierta(null);
                  setCambiandoElEnviado(true);
                },
                alVolverAEnviar: () => {
                  setAbierta('cambiado');
                },
              }
            : {})}
          {...(sePuedeCambiar
            ? {
                alPonerNota: (notas: string | null) => {
                  cambiar((antes) => ({ ...antes, notas }));
                },
              }
            : {})}
          alCancelar={releer}
          alFallar={setError}
        />
      )}
      {precioDe !== null && (
        <ElPrecio
          linea={precioDe}
          alCerrar={() => {
            setPrecioDe(null);
          }}
          alPoner={(precio) => {
            cambiar((antes) => conLaLinea(antes, precioDe, { precioCentimos: precio }));
            setPrecioDe(null);
          }}
        />
      )}
    </Marco>
  );
}

const enMinuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

// ── Las piezas de la página ──────────────────────────────────────────────────

function Marco({
  titulo,
  debajo,
  alVolver,
  alTocarElTitulo,
  alAbrirMas,
  children,
}: {
  readonly titulo: string;
  readonly debajo?: ReactNode;
  readonly alVolver: () => void;
  readonly alTocarElTitulo?: () => void;
  readonly alAbrirMas?: () => void;
  readonly children: ReactNode;
}) {
  const redondo =
    'grid size-toque shrink-0 place-items-center rounded-redondo border border-borde-fuerte/60 bg-superficie text-texto hover:bg-fondo';
  const texto = (
    <span className="block text-[1.25rem] font-bold leading-[1.15] tracking-[-0.015em] lg:text-[1.5rem]">
      {titulo}
    </span>
  );
  return (
    <section
      aria-label={`Pedido a ${titulo}`}
      // Llega hasta la barra de la app: aquí no hay botón redondo al que dejarle sitio.
      className="mx-auto flex min-h-[calc(100dvh-var(--alto-barra-movil)*2-env(safe-area-inset-top)-env(safe-area-inset-bottom)-var(--spacing-e4))] w-full max-w-[1000px] flex-col anima-aparece max-lg:-mb-[calc(56px+var(--spacing-e3)*2)] lg:min-h-0"
    >
      <div className="mb-[12px] flex items-center gap-[10px] lg:mb-e4 lg:gap-[12px]">
        <button type="button" aria-label="Volver" onClick={alVolver} className={redondo}>
          <IconoAtras size={20} />
        </button>
        <MosaicoDe nombre={titulo} grande />
        <div className="min-w-0 flex-1">
          <h1 className="min-w-0 [overflow-wrap:anywhere]">
            {alTocarElTitulo === undefined ? (
              texto
            ) : (
              <button
                type="button"
                title="Ver su ficha"
                onClick={alTocarElTitulo}
                className="relative max-w-full text-left [[data-cocina=si]_&]:min-h-toque decoration-borde-fuerte before:absolute before:-inset-x-e1 before:-inset-y-[11px] before:content-[''] underline-offset-4 hover:underline"
              >
                {texto}
              </button>
            )}
          </h1>
          {debajo !== undefined && (
            <p role="status" className="text-[0.84375rem] text-texto-suave">
              {debajo}
            </p>
          )}
        </div>
        {alAbrirMas !== undefined && (
          <button type="button" aria-label="Más opciones" onClick={alAbrirMas} className={redondo}>
            <IconoMas size={20} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

const TONO_DE_LINEA = {
  naranja: 'bg-naranja-suave',
  bien: 'bg-bien-suave [&>svg]:text-bien',
  atencion: 'bg-atencion-suave [&>svg]:text-atencion',
} as const;

/** «Marcos lo está rellenando»: cómo está el pedido, en una línea con su color. */
function Linea({
  tono = 'naranja',
  quien,
  titulo,
  debajo,
  junta = false,
}: {
  readonly tono?: keyof typeof TONO_DE_LINEA;
  readonly quien?: string;
  readonly titulo: string;
  readonly debajo: string;
  /** Entre otras cosas de la página, que ya ponen su aire. */
  readonly junta?: boolean;
}) {
  return (
    <div
      className={clases(
        'flex items-center gap-[12px] rounded-[18px] px-[15px] py-[12px] text-[0.875rem] leading-[1.4] text-texto-suave [&>svg]:shrink-0',
        !junta && 'mb-[14px]',
        TONO_DE_LINEA[tono],
      )}
    >
      {quien !== undefined ? (
        <MosaicoDe nombre={quien} />
      ) : tono === 'atencion' ? (
        <IconoAtencion size={22} aria-hidden />
      ) : (
        <IconoHecho size={22} aria-hidden />
      )}
      <span className="min-w-0">
        <b className="block text-[0.9375rem] font-semibold text-texto">{titulo}</b>
        {debajo}
      </span>
    </div>
  );
}

function Ayudas({
  puedeInvitar,
  hablaFogon,
  conFogon,
  alInvitar,
  alFogon,
}: {
  readonly puedeInvitar: boolean;
  readonly hablaFogon: boolean;
  readonly conFogon: boolean;
  readonly alInvitar: () => void;
  readonly alFogon: () => void;
}) {
  if (!puedeInvitar && !hablaFogon) return null;
  return (
    <div
      className={clases(
        'grid gap-[10px] [[data-cocina=si]_&]:gap-e3 [&>*]:ms-0! [&_svg]:text-[color-mix(in_oklab,var(--color-naranja)_62%,var(--color-texto))]',
        // En un móvil estrecho no caben los dos con su icono: la letra baja un punto (lección 357).
        'max-lg:[&>button]:gap-[7px] max-lg:[&>button]:px-[6px] max-lg:[&>button]:text-[0.84375rem] max-[359px]:[&>button]:whitespace-normal max-[359px]:[&>button]:leading-tight',
        puedeInvitar && hablaFogon && 'grid-cols-2',
      )}
    >
      {puedeInvitar && (
        <BotonRedondo icono={<IconoEquipo size={20} />} onClick={alInvitar}>
          Que lo rellene otro
        </BotonRedondo>
      )}
      {hablaFogon && (
        <BotonRedondo icono={<IconoFogon size={20} />} aria-expanded={conFogon} onClick={alFogon}>
          Ajustar con Fogón
        </BotonRedondo>
      )}
    </div>
  );
}

/** «Caja de 5 kg · 9,80 €» y, debajo, lo que queda en el almacén. */
function LoDelProducto({
  l,
  conPrecios,
  conLoQueQueda,
  elPrecioSeCambia = false,
}: {
  readonly l: LineaEnPantalla;
  readonly conPrecios: boolean;
  readonly conLoQueQueda: boolean;
  /** Se subraya: tocando lo escrito se cambia. */
  readonly elPrecioSeCambia?: boolean;
}) {
  const precio = l.precioCentimos === null ? 'sin precio' : comoDinero(l.precioCentimos);
  const envase = l.formato ?? conUnidadDeUso(l.factor, l.unidadDeUso);
  return (
    <>
      <span className="block">
        {envase}
        {conPrecios && (
          <>
            {' · '}
            {elPrecioSeCambia ? (
              <span className="whitespace-nowrap underline decoration-borde-fuerte decoration-dotted underline-offset-[3px] group-hover:decoration-texto">
                {precio}
              </span>
            ) : (
              precio
            )}
          </>
        )}
      </span>
      {l.nota !== null && l.nota !== '' && <span className="block">{l.nota}</span>}
      {conLoQueQueda && <LoQueQueda l={l} />}
    </>
  );
}

function LoQueQueda({ l }: { readonly l: LineaEnPantalla }) {
  if (l.hayAhora <= 0) return <span className="block font-semibold text-mal">No queda</span>;
  return (
    <span className="block">
      {l.hayAhora === 1 ? 'Queda' : 'Quedan'} {conUnidadDeUso(l.hayAhora, l.unidadDeUso)}
    </span>
  );
}

/**
 * Lo que sirve ese proveedor y todavía no está. Buscando salen también los de otros: a veces se le
 * pide algo que no se le había comprado nunca.
 */
function Anadir({
  suyos,
  dentro,
  conPrecios,
  alAnadir,
}: {
  readonly suyos: readonly LineaEnPantalla[];
  readonly dentro: ReadonlySet<string>;
  readonly conPrecios: boolean;
  readonly alAnadir: (l: LineaEnPantalla) => void;
}) {
  const [texto, setTexto] = useState('');
  const [todos, setTodos] = useState(false);
  const buscado = texto.trim();
  const buscando = buscado.length >= 2;
  const deTodos = usarLectura<MisProductos>(
    'mis_productos',
    { texto: buscado, limite: '12' },
    buscando,
    true,
  );

  const fuera = suyos.filter(
    (l) => !dentro.has(l.productoId) && sinAcentos(l.producto).includes(sinAcentos(buscado)),
  );
  const suyosSon = new Set(suyos.map((l) => l.productoId));
  const deOtros = buscando
    ? (deTodos.data?.productos ?? []).filter((p) => !suyosSon.has(p.id) && !dentro.has(p.id))
    : [];
  const aLaVista = todos || buscado !== '' ? fuera : fuera.slice(0, A_LA_VISTA);

  return (
    <Bloque titulo="Añadir">
      <CajaDeBuscar etiqueta="Busca un producto" valor={texto} alCambiar={setTexto} />
      <Filas>
        {aLaVista.map((l) => (
          <li key={l.productoId}>
            <Fila
              titulo={l.producto}
              debajo={<LoDelProducto l={l} conPrecios={conPrecios} conLoQueQueda />}
            >
              <BotonMas
                etiqueta={`Añadir ${l.producto}`}
                alPulsar={() => {
                  alAnadir(l);
                  setTexto('');
                }}
              />
            </Fila>
          </li>
        ))}
        {deOtros.map((p) => {
          const l = sinCantidad({
            productoId: p.id,
            producto: p.nombre,
            formato: p.formato,
            factor: p.factor,
            unidadDeUso: p.unidadDeUso,
            hayAhora: p.cantidad,
          });
          return (
            <li key={p.id}>
              <Fila
                titulo={p.nombre}
                debajo={
                  <>
                    <LoDelProducto l={l} conPrecios={false} conLoQueQueda={false} />
                    <span className="block">
                      {p.proveedor === null ? 'Sin proveedor' : `Se le compra a ${p.proveedor}`}
                    </span>
                  </>
                }
              >
                <BotonMas
                  etiqueta={`Añadir ${p.nombre}`}
                  alPulsar={() => {
                    alAnadir(l);
                    setTexto('');
                  }}
                />
              </Fila>
            </li>
          );
        })}
      </Filas>
      {aLaVista.length === 0 && deOtros.length === 0 && (
        <p className="py-e3 text-cuerpo text-texto-suave">
          {buscado === ''
            ? suyos.length === 0
              ? 'Todavía no le compras nada: búscalo por su nombre.'
              : 'Ya está todo en el pedido.'
            : buscando && deTodos.isFetching
              ? 'Buscando…'
              : `No hay ningún producto que se llame «${buscado}».`}
        </p>
      )}
      {aLaVista.length < fuera.length && (
        <BotonRedondo
          tono="texto"
          ancho
          onClick={() => {
            setTodos(true);
          }}
        >
          Ver los {fuera.length - aLaVista.length} que faltan
        </BotonRedondo>
      )}
    </Bloque>
  );
}

/** El total y el botón: a la derecha en el ordenador, pegado abajo en el móvil. */
function Resumen({
  cifra,
  debajo,
  children,
}: {
  readonly cifra: string;
  readonly debajo: string;
  readonly children: ReactNode;
}) {
  return (
    <aside
      aria-label="Resumen del pedido"
      className={clases(
        'border-borde [background:linear-gradient(150deg,color-mix(in_srgb,var(--color-naranja)_15%,var(--color-superficie)),var(--color-superficie)_65%)]',
        'max-lg:sticky max-lg:bottom-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom))] max-lg:z-10 max-lg:-mx-e3 max-lg:mt-auto max-lg:flex max-lg:items-center max-lg:gap-[14px] max-lg:rounded-t-[22px] max-lg:border-t max-lg:px-e3 max-lg:py-[12px] max-lg:shadow-[0_-14px_30px_-22px_rgb(20_30_35/0.6)] max-lg:[[data-teclado]_&]:bottom-0',
        // El botón encoge antes que salirse: un nombre largo, a dos líneas; a 320, sin su icono.
        'max-lg:[&_button]:min-w-0 max-lg:[&_button]:whitespace-normal max-lg:[&_button]:leading-tight max-[359px]:[&_button]:px-e3 max-[359px]:[&_button>svg]:hidden',
        'lg:sticky lg:top-[calc(var(--alto-barra-escritorio)+1.25rem)] lg:grid lg:gap-[14px] lg:rounded-[22px] lg:border lg:p-[18px] lg:[box-shadow:var(--sombra-tarjeta)]',
      )}
    >
      <span className="max-lg:shrink-0">
        <b className="block text-[1.125rem] font-bold leading-tight tracking-[-0.01em] tabular-nums lg:text-[1.5625rem]">
          {cifra}
        </b>
        {debajo !== '' && (
          <small className="block text-[0.78125rem] text-texto-suave lg:text-[0.84375rem]">
            {debajo}
          </small>
        )}
      </span>
      {children}
    </aside>
  );
}

/** «Listo, avisar a Rosa»: guarda lo que falte y le avisa. */
function ListoAvisar({
  pedidoId,
  quien,
  guardar,
  alAcabar,
  segundo = false,
}: {
  readonly pedidoId: string;
  readonly quien: string;
  readonly guardar: () => Promise<ErrorDeLaApi | null>;
  readonly alAcabar: () => Promise<void>;
  /** Quien también puede enviarlo tiene «Enviar el pedido» de principal. */
  readonly segundo?: boolean;
}) {
  const { cliente } = usarSesion();
  const [avisando, setAvisando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  async function avisar() {
    setAvisando(true);
    setError(null);
    // Primero lo puesto, y después el aviso: si no, le llegaría lo de antes.
    if ((await guardar()) === null) {
      const respuesta = await cliente.ejecutar('he_terminado_el_pedido', { pedido_id: pedidoId });
      if (respuesta.ok) await alAcabar();
      else setError(respuesta.error);
    }
    setAvisando(false);
  }
  return (
    <div className="min-w-0 flex-1">
      {error !== null && <ErrorEnCristiano error={error} />}
      <BotonRedondo
        tono={segundo ? 'secundario' : 'principal'}
        ancho
        {...(segundo ? {} : { icono: <IconoHecho size={20} /> })}
        cargando={avisando}
        onClick={() => {
          void avisar();
        }}
      >
        Listo, avisar a {quien}
      </BotonRedondo>
    </div>
  );
}
