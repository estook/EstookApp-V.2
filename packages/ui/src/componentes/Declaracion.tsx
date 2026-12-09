import type { ReactNode } from 'react';
import {
  TITULO_DE_LA_DECLARACION,
  elAnexoDeLaDeclaracion,
  lasFilasDeLaDeclaracion,
  type DatosDeLaDeclaracion,
} from '@estook/dominio';
import { Aviso } from './Aviso.tsx';

/**
 * La declaración responsable de Estook, para leerla en la pantalla (T6 · 1, decisión 0126;
 * Anexo 4.14; **0173**).
 *
 * La Orden HAC/1177/2024 pide que esté **dentro del programa, legible y a mano** (art. 15.3): por
 * eso es una pieza de aquí, la misma en Estook (Ajustes › Facturación) y en Estook TPV (sus
 * Ajustes). **Las filas, en el orden de la ley, salen de `@estook/dominio`**, las mismas que el
 * PDF que hace el servidor.
 */

export type { DatosDeLaDeclaracion };

function Fila({ que, children }: { readonly que: ReactNode; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[2px] border-b border-borde py-e2 last:border-b-0 @min-[30rem]:flex-row @min-[30rem]:gap-e4">
      <dt className="text-secundario text-texto-suave @min-[30rem]:w-[44%] @min-[30rem]:shrink-0">
        {que}
      </dt>
      <dd className="min-w-0 break-words text-cuerpo font-medium">{children}</dd>
    </div>
  );
}

export function DeclaracionResponsable({
  datos,
  pdf,
}: {
  readonly datos: DatosDeLaDeclaracion;
  /** El botón que la baja en PDF: lo pone cada app, que es quien sabe pedirlo. */
  readonly pdf?: ReactNode;
}) {
  return (
    <div className="@container flex flex-col gap-e4">
      {datos.borrador && (
        <Aviso tono="atencion" titulo="Sin firmar">
          Falta que la firme quien hace Estook. Hasta entonces, la facturación de Estook funciona
          solo en pruebas.
        </Aviso>
      )}

      <section aria-label="La declaración">
        <h3 className="text-center text-secundario font-bold tracking-wide">
          {TITULO_DE_LA_DECLARACION}
        </h3>
        <dl className="mt-e2">
          {lasFilasDeLaDeclaracion(datos).map((f) => (
            <Fila
              key={f.letra}
              que={
                <>
                  <span className="font-semibold text-texto">{f.letra})</span> {f.que}
                </>
              }
            >
              {f.valor.tipo === 'texto' ? (
                f.valor.texto
              ) : (
                <div className="flex flex-col gap-e2">
                  {f.valor.descripcion !== null && (
                    <p className="text-secundario font-normal">{f.valor.descripcion}</p>
                  )}
                  <ul className="flex flex-col gap-e1">
                    {f.valor.lista.map((c) => (
                      <li key={c.nombre} className="text-secundario">
                        <span className="font-medium text-texto">{c.nombre}</span>
                        <span className="font-normal text-texto-suave">: {c.queHace}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Fila>
          ))}
        </dl>
      </section>

      <section aria-label="Anexo">
        <h3 className="text-cuerpo font-semibold">Anexo · Información adicional</h3>
        <dl className="mt-e1">
          {elAnexoDeLaDeclaracion(datos).map((a) => (
            <Fila key={a.que} que={a.que}>
              <ul className="flex flex-col gap-e1 text-secundario font-normal">
                {a.lineas.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              {a.enlace !== undefined && (
                <a
                  href={a.enlace}
                  target="_blank"
                  rel="noreferrer"
                  className="text-secundario underline"
                >
                  Abrir
                </a>
              )}
            </Fila>
          ))}
        </dl>
      </section>

      {pdf}
    </div>
  );
}
