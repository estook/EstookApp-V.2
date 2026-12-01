import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type {
  ComoVaElFirmadorDeLaCaja,
  LoQueNoCuadraDelCertificado,
  ResultadoDePonerElCertificado,
} from '@estook/impresion';
import { IconoCandado } from '@estook/iconos';
import { Boton, Campo, ErrorEnCristiano } from '@estook/ui';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Ajustes del TPV › Facturación › Tu certificado** (T6 · 3, decisión 0158; maqueta aprobada el
 * 30-nov, apartados 2 y 5). Solo en la caja para Windows, que es la que firma:
 *
 *   · se elige el fichero del certificado (.p12 o .pfx) y se escribe su contraseña **una vez**;
 *   · la caja lo abre y hace **las cuatro comprobaciones** (de quién es, cualificado, en vigor, no
 *     revocado) y lo guarda cifrado en su disco: la contraseña no se guarda y la clave no sale;
 *   · «Usar este certificado» se lo dice a Estook, con la sesión de quien lleva la facturación;
 *   · **si caduca**, avisa antes y, el día que caduca, deja elegir: poner el nuevo o volver a
 *     VERI*FACTU. Nada cambia solo (la 2A de Richi). Mientras, los cobros salen con justificante.
 */

const POR_QUE: Readonly<
  Record<LoQueNoCuadraDelCertificado['que'], (p: LoQueNoCuadraDelCertificado) => string>
> = {
  otro_titular: (p) =>
    p.que === 'otro_titular' && p.nifDelCertificado !== null
      ? `Es de otra persona o empresa (NIF ${p.nifDelCertificado}). Tiene que ser el de tu empresa o el de representante de la sociedad.`
      : 'No se sabe de quién es. Tiene que ser el de tu empresa.',
  no_cualificado: () => 'No es cualificado. Pide uno a la FNMT.',
  autofirmado: () => 'Lo ha hecho el propio ordenador, como los de Windows. Pide uno a la FNMT.',
  caducado: (p) =>
    p.que === 'caducado'
      ? `Ha caducado: venció el ${p.hasta.toLocaleDateString('es-ES')}.`
      : 'Ha caducado.',
  todavia_no: () => 'Todavía no está en vigor.',
  no_sirve_para_firmar: () => 'Este certificado no sirve para firmar.',
};

function elDia(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function TuCertificado({ nifDeLaEmpresa }: { readonly nifDeLaEmpresa: string }) {
  const caja = laCajaParaWindows();
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [como, setComo] = useState<ComoVaElFirmadorDeLaCaja | null>(null);
  const [poniendo, setPoniendo] = useState(false);
  const [fichero, setFichero] = useState<Uint8Array | null>(null);
  const [contrasena, setContrasena] = useState('');
  const [resultado, setResultado] = useState<ResultadoDePonerElCertificado | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const mirar = useCallback(async () => {
    const va = (await caja?.comoVaElFirmador?.()) ?? null;
    setComo(va);
  }, [caja]);

  useEffect(() => {
    void mirar();
    const reloj = setInterval(() => void mirar(), 30_000);
    return () => {
      clearInterval(reloj);
    };
  }, [mirar]);

  // Una caja de antes de la 1.5.0, o el TPV en el navegador: aquí no se firma.
  if (caja?.ponerElCertificado === undefined) return null;
  const ponerlo = caja.ponerElCertificado;

  async function comprobar() {
    if (fichero === null) return;
    setOcupado(true);
    setResultado(null);
    const r = await ponerlo(
      fichero,
      contrasena,
      nifDeLaEmpresa,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    // La contraseña no se queda ni en la pantalla.
    setContrasena('');
    setOcupado(false);
    setResultado(r);
  }

  async function usarlo() {
    if (resultado?.ok !== true) return;
    setOcupado(true);
    setError(null);
    const r = await cliente.ejecutar('poner_el_certificado_de_la_caja', resultado.datos);
    setOcupado(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setResultado(null);
    setFichero(null);
    setPoniendo(false);
    await mirar();
    await cache.invalidateQueries({ queryKey: ['mi_facturacion'] });
  }

  async function volverAVerifactu() {
    setOcupado(true);
    setError(null);
    const r = await cliente.ejecutar('elegir_la_modalidad', { modalidad: 'verifactu' });
    setOcupado(false);
    if (!r.ok) setError(r.error);
    await cache.invalidateQueries({ queryKey: ['mi_facturacion'] });
  }

  const caducado = como?.caducado === true;
  const pocos =
    como?.diasQueQuedan !== null && como?.diasQueQuedan !== undefined && como.diasQueQuedan <= 7;

  return (
    <section
      aria-label="Tu certificado"
      className="flex flex-col gap-e3 rounded-grande border border-borde bg-superficie p-e4"
    >
      <div className="flex items-center gap-e3">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-grande bg-gradient-to-br from-naranja to-naranja-oscuro text-sobre-naranja"
        >
          <IconoCandado size={20} />
        </span>
        <span className="min-w-0">
          <span className="block text-cuerpo font-semibold">Tu certificado</span>
          <span className="block text-secundario text-texto-suave">
            {como?.conCertificado === true && como.hasta !== null
              ? `${como.nombre ?? ''} · hasta el ${elDia(como.hasta)}`
              : 'El de tu empresa o el de quien la representa. Firma tus tickets sin envío.'}
          </span>
        </span>
      </div>

      {caducado && !poniendo && (
        <div className="flex flex-col gap-e3 rounded-grande bg-mal-suave p-e4 text-center">
          <p className="text-cuerpo font-semibold">Ha caducado el certificado</p>
          <p className="text-secundario">
            Los cobros salen con justificante. Los tickets se harán en cuanto elijas.
          </p>
          <Boton
            tono="principal"
            ancho
            onClick={() => {
              setPoniendo(true);
            }}
          >
            Poner el certificado nuevo
          </Boton>
          <Boton tono="secundario" ancho cargando={ocupado} onClick={() => void volverAVerifactu()}>
            Pasar a VERI*FACTU
          </Boton>
          <p className="text-etiqueta text-texto-suave">
            Con VERI*FACTU te quedas hasta el 31 de diciembre.
          </p>
        </div>
      )}

      {!caducado && pocos && como.hasta !== null && (
        <p className="rounded-grande bg-atencion-suave p-e3 text-secundario font-medium">
          {`El certificado caduca el ${elDia(como.hasta)}. Renuévalo en la FNMT y ponlo aquí.`}
        </p>
      )}

      {(poniendo || como?.conCertificado !== true) && (
        <div className="flex flex-col gap-e3">
          <label className="flex flex-col gap-e1 text-secundario font-medium text-texto-suave">
            El fichero del certificado (.p12 o .pfx)
            <input
              type="file"
              accept=".p12,.pfx,application/x-pkcs12"
              className="text-cuerpo text-texto"
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f === undefined) return;
                void f.arrayBuffer().then((b) => {
                  setFichero(new Uint8Array(b));
                  setResultado(null);
                });
              }}
            />
          </label>
          <Campo
            tipo="contrasena"
            etiqueta="Contraseña del certificado"
            ayuda="La que pusiste al descargarlo. No se guarda."
            value={contrasena}
            autoComplete="off"
            onChange={(ev) => {
              setContrasena(ev.target.value);
            }}
          />
          <Boton
            tono="principal"
            cargando={ocupado}
            disabled={fichero === null || contrasena === ''}
            onClick={() => void comprobar()}
          >
            Comprobar
          </Boton>
        </div>
      )}

      {resultado !== null && !resultado.ok && (
        <ul className="flex flex-col gap-e2">
          {resultado.porque === 'contrasena' && (
            <li className="rounded-grande bg-mal-suave p-e3 text-secundario">
              La contraseña no es esa.
            </li>
          )}
          {resultado.porque === 'no_se_lee' && (
            <li className="rounded-grande bg-mal-suave p-e3 text-secundario">
              Ese fichero no es un certificado (.p12 o .pfx).
            </li>
          )}
          {resultado.porque === 'revocado' && (
            <li className="rounded-grande bg-mal-suave p-e3 text-secundario">
              Este certificado está revocado: pide otro a la FNMT.
            </li>
          )}
          {resultado.problemas.map((p) => (
            <li key={p.que} className="rounded-grande bg-mal-suave p-e3 text-secundario">
              {POR_QUE[p.que](p)}
            </li>
          ))}
        </ul>
      )}

      {resultado?.ok === true && (
        <div className="flex flex-col gap-e2">
          <p className="text-cuerpo font-semibold">Comprobado</p>
          <ul className="flex flex-col gap-e1 text-secundario">
            <li>✓ Es de tu empresa · NIF {resultado.datos.nif}</li>
            <li>✓ Es cualificado · {resultado.datos.emisor}</li>
            <li>✓ Está en vigor · hasta el {elDia(resultado.datos.hasta)}</li>
            <li>
              {resultado.revocacion === 'bueno'
                ? '✓ No está revocado · preguntado ahora al emisor'
                : '· No se ha podido preguntar si está revocado: la caja lo mira en cuanto pueda'}
            </li>
          </ul>
          <p className="rounded-grande bg-bien-suave p-e3 text-secundario">
            Se guarda cifrado en esta caja. Solo sirve para firmar tus tickets.
          </p>
          <Boton tono="principal" ancho cargando={ocupado} onClick={() => void usarlo()}>
            Usar este certificado
          </Boton>
        </div>
      )}

      {error !== null && <ErrorEnCristiano error={error} />}
    </section>
  );
}
