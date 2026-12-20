import { useState } from 'react';
import {
  Aviso,
  Boton,
  Botones,
  Cargando,
  ConMasInfo,
  ErrorEnCristiano,
  EstadoVacio,
  Hoja,
  Selector,
} from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { comoDinero } from '../almacen/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { MisProveedores, SugerenciaDePedido } from './contrato.ts';

/**
 * Hacer un pedido: a quién, y empezar por lo que sugiere Estook.
 *
 * «Pedido sugerido **según los días de reparto**: si el pescado llega martes y
 *  viernes, el del martes cubre hasta el viernes» (Manifiesto 12). Se enseña lo
 * que se pediría, en cajas enteras y con el porqué de cada línea, **antes** de
 * crear nada: así se decide con la cuenta delante, y se puede empezar en blanco.
 */
export function NuevoPedido({
  para,
  alCerrar,
  alAbrir,
}: {
  readonly para: string;
  readonly alCerrar: () => void;
  readonly alAbrir: (pedidoId: string) => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarCompras();
  const [elegido, setElegido] = useState(para);
  const [creando, setCreando] = useState<'sugerencia' | 'blanco' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const proveedores = usarLectura<MisProveedores>('mis_proveedores');
  const sugerencia = usarLectura<SugerenciaDePedido>(
    'sugerencia_de_pedido',
    { proveedor_id: elegido },
    elegido !== '',
  );

  const activos = (proveedores.data?.proveedores ?? []).filter((p) => p.activo);
  const datos = elegido === '' ? undefined : sugerencia.data;

  async function crear(conLaSugerencia: boolean) {
    setCreando(conLaSugerencia ? 'sugerencia' : 'blanco');
    setError(null);
    const respuesta = await cliente.ejecutar<{ pedidoId: string }>('crear_pedido', {
      proveedor_id: elegido,
      con_la_sugerencia: conLaSugerencia,
    });
    setCreando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    alAbrir(respuesta.datos.pedidoId);
  }

  const reparto = datos?.proximoReparto ?? null;

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo="Un pedido nuevo"
      pie={
        <Botones>
          <Boton tono="texto" onClick={alCerrar}>
            Dejarlo
          </Boton>
          <Boton
            tono="secundario"
            disabled={elegido === '' || creando !== null}
            cargando={creando === 'blanco'}
            textoCargando="Creando"
            onClick={() => {
              void crear(false);
            }}
          >
            Empezar en blanco
          </Boton>
          <Boton
            tono="principal"
            disabled={elegido === '' || creando !== null || (datos?.lineas.length ?? 0) === 0}
            cargando={creando === 'sugerencia'}
            textoCargando="Creando"
            onClick={() => {
              void crear(true);
            }}
          >
            {(datos?.lineas.length ?? 0) > 0
              ? `Empezar con esto (${datos?.lineas.length ?? 0})`
              : 'Empezar con lo sugerido'}
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e4">
        {error !== null && <ErrorEnCristiano error={error} />}

        <Selector
          etiqueta="¿A quién se lo pides?"
          obligatorio
          sinElegir="Elige un proveedor"
          cuandoNoHay="Todavía no tienes proveedores. Se dan de alta en Compras · Proveedores."
          opciones={activos.map((p) => ({
            valor: p.id,
            texto: p.tocaPedirHoy ? `${p.nombre} · toca pedir hoy` : p.nombre,
          }))}
          value={elegido}
          onChange={(e) => {
            setElegido(e.currentTarget.value);
          }}
        />

        {elegido !== '' && sugerencia.isPending && (
          <Cargando que="lo que le pediría" forma="lista-foto" lineas={3} />
        )}

        {datos !== undefined && (
          <>
            {/*
              Lo esencial a la vista y el porqué en la «i» (Richi, 9-oct: «hay muchísimo
              texto y abruma»). Aquí había un aviso azul de cuatro renglones.
            */}
            {reparto === null ? (
              <ConMasInfo
                queExplica="Por qué cinco días"
                info="Sin sus días de reparto, cuento cinco días de consumo. Pónselos en su ficha y te diré qué día pedir y hasta qué hora."
              >
                <p className="text-secundario text-texto-suave">No sé qué días reparte.</p>
              </ConMasInfo>
            ) : (
              <p className="text-cuerpo">
                Si lo pides {reparto.pedirCuando}
                {reparto.pedirAntesDe === null ? '' : ` antes de las ${reparto.pedirAntesDe}`},
                llega <strong>{reparto.llegaCuando}</strong>.
              </p>
            )}

            {datos.borradorId !== null && (
              <Aviso
                tono="atencion"
                titulo={`Ya hay un borrador para ${datos.proveedor.nombre}`}
                accion={
                  <Boton
                    tono="secundario"
                    onClick={() => {
                      if (datos.borradorId !== null) alAbrir(datos.borradorId);
                    }}
                  >
                    Abrir el borrador
                  </Boton>
                }
              />
            )}

            {datos.lineas.length === 0 ? (
              <EstadoVacio
                compacto
                dibujo="todo-en-orden"
                acento="var(--color-app-almacen)"
                titulo="Ahora mismo no te falta nada suyo"
                frase={
                  datos.sinNecesidad > 0
                    ? `Lo que le compras llega bien a su siguiente reparto. Si quieres pedirle algo igualmente, empieza en blanco.`
                    : 'Todavía no tiene productos puestos como su proveedor. Empieza en blanco y añade lo que le pides.'
                }
                sinAccionPorque="La sugerencia sale del consumo de cada producto y de sus días de reparto."
              />
            ) : (
              <section className="flex flex-col gap-e2">
                <h3 className="text-seccion font-semibold">Lo que le pediría</h3>
                <ul className="flex flex-col rounded-medio border border-borde">
                  {/* Una línea por producto: qué, cuánto y lo que cuesta. La cuenta, en la «i». */}
                  {datos.lineas.map((l) => (
                    <li
                      key={l.productoId}
                      className="border-b border-borde px-e3 py-e2 last:border-0"
                    >
                      <ConMasInfo
                        queExplica={`Por qué ${l.comoSePide} de ${l.producto}`}
                        info={l.sugerencia.motivo}
                      >
                        {/* El nombre entero arriba: en el móvil, al lado de la cantidad, se
                            cortaba en «Lo…», y es lo primero que se lee. */}
                        <span className="block text-cuerpo font-medium">{l.producto}</span>
                        <span className="flex flex-wrap items-baseline gap-x-e2">
                          <span className="text-cuerpo font-semibold">{l.comoSePide}</span>
                          {l.importeCentimos !== undefined && l.importeCentimos !== null && (
                            <span className="text-secundario text-texto-suave tabular-nums">
                              {comoDinero(l.importeCentimos)}
                            </span>
                          )}
                        </span>
                      </ConMasInfo>
                    </li>
                  ))}
                </ul>
                {datos.totalCentimos !== undefined && (
                  <ConMasInfo
                    queExplica="Qué más hay que saber"
                    info={
                      datos.sinNecesidad > 0
                        ? `Lo demás que le compras (${String(datos.sinNecesidad)}) aguanta hasta su siguiente reparto. Es un borrador: lo cambias antes de mandarlo.`
                        : 'Es un borrador: lo cambias antes de mandarlo.'
                    }
                  >
                    <p className="text-cuerpo">
                      Unos{' '}
                      <strong className="tabular-nums">{comoDinero(datos.totalCentimos)}</strong>{' '}
                      sin impuestos
                    </p>
                  </ConMasInfo>
                )}
                {datos.minimo !== undefined && datos.minimo !== null && !datos.minimo.llega && (
                  <Aviso tono="atencion" titulo="No llega al pedido mínimo">
                    {datos.minimo.frase}
                  </Aviso>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Hoja>
  );
}
