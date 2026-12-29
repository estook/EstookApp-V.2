import { useId, useRef, useState, type ReactNode } from 'react';
import { TOPE_DEL_CONTRATO, laComisionEnCorto } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Boton, ErrorEnCristiano, clases } from '@estook/ui';
import { IconoDocumento } from '@estook/iconos';
import { Carta } from '../../armazon/piezas.tsx';
import { fechaCorta } from '../../datos/clientes.ts';
import { sinPartir, type ComisionConSusContratos } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';

/**
 * El contrato de cada comisión, en PDF (0249): elegirlo al pactarla, subirlo después y verlo. **Nunca es
 * obligatorio**: si falta, se dice. Uno nuevo no borra el anterior.
 */

/** Lo elegido, listo para mandarlo. */
export interface ContratoElegido {
  readonly nombre: string;
  readonly contenido: string;
}

/** El PDF que se ha elegido, o por qué no vale. */
async function leerElPdf(fichero: File): Promise<ContratoElegido | string> {
  const firma = await fichero.slice(0, 4).text();
  if (firma !== '%PDF') return 'Ese fichero no es un PDF.';
  if (fichero.size > TOPE_DEL_CONTRATO) return 'Ese PDF pesa más de 10 MB.';
  const direccion = await new Promise<string | null>((resolver) => {
    const lector = new FileReader();
    lector.onload = () => {
      resolver(typeof lector.result === 'string' ? lector.result : null);
    };
    lector.onerror = () => {
      resolver(null);
    };
    lector.readAsDataURL(fichero);
  });
  if (direccion === null) return 'No se ha podido leer ese fichero.';
  return {
    nombre: fichero.name.slice(-260),
    contenido: direccion.slice(direccion.indexOf(',') + 1),
  };
}

/** El botón que abre los ficheros. Devuelve el PDF ya leído, o la frase de por qué no vale. */
function BotonDelPdf({
  children,
  tono = 'secundario',
  alElegir,
}: {
  readonly children: string;
  readonly tono?: 'secundario' | 'texto';
  readonly alElegir: (que: ContratoElegido | string) => void;
}) {
  const id = useId();
  const caja = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={caja}
        id={id}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="El contrato, en PDF"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          const fichero = e.target.files?.[0];
          // Para poder elegir otra vez el mismo.
          e.target.value = '';
          if (fichero === undefined) return;
          void leerElPdf(fichero).then(alElegir);
        }}
      />
      <Boton tono={tono} onClick={() => caja.current?.click()}>
        {children}
      </Boton>
    </>
  );
}

/** Un contrato, o que falta: su dibujo, qué es y lo que se puede hacer. */
function Renglon({
  titulo,
  nota,
  falta = false,
  children,
}: {
  readonly titulo: string;
  readonly nota: string;
  readonly falta?: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-[14px] gap-y-e3">
      <span
        aria-hidden
        className={clases(
          'grid size-[44px] shrink-0 place-items-center rounded-[14px]',
          falta
            ? 'bg-atencion-suave text-atencion'
            : 'bg-[var(--tinte-violeta)] text-[var(--tinta-violeta)]',
        )}
      >
        <IconoDocumento size={22} />
      </span>
      <div className="min-w-0 flex-1 basis-[180px]">
        <p className="font-semibold break-words">{titulo}</p>
        <p className="text-secundario text-texto-suave">{nota}</p>
      </div>
      {children !== undefined && (
        <div className="flex flex-wrap gap-e2 max-[560px]:w-full max-[560px]:[&>button]:flex-1">
          {children}
        </div>
      )}
    </div>
  );
}

/** Al darlo de alta y al cambiarle la comisión: se elige aquí y se guarda con ella. */
export function SuContrato({
  elegido,
  alElegir,
}: {
  readonly elegido: ContratoElegido | null;
  readonly alElegir: (contrato: ContratoElegido | null) => void;
}) {
  const [noVale, setNoVale] = useState<string | null>(null);
  return (
    <Carta campos titulo="Su contrato">
      <Renglon
        falta={elegido === null}
        titulo={elegido?.nombre ?? 'Sin contrato todavía'}
        nota={
          elegido === null
            ? 'En PDF. Si no lo tienes, súbelo después en su ficha.'
            : 'Se guarda junto a esta comisión.'
        }
      >
        <BotonDelPdf
          alElegir={(que) => {
            setNoVale(typeof que === 'string' ? que : null);
            if (typeof que !== 'string') alElegir(que);
          }}
        >
          {elegido === null ? 'Elegir el PDF' : 'Elegir otro'}
        </BotonDelPdf>
        {elegido !== null && (
          <Boton
            tono="texto"
            onClick={() => {
              alElegir(null);
            }}
          >
            Quitar
          </Boton>
        )}
      </Renglon>
      <NoVale porque={noVale} />
    </Carta>
  );
}

function NoVale({ porque }: { readonly porque: string | null }) {
  return porque === null ? null : (
    <p role="alert" className="font-medium text-mal">
      {porque}
    </p>
  );
}

/** Los contratos de una comisión, del último al primero, y cómo subir otro. */
export function SusContratos({
  comision,
  alSubir,
}: {
  readonly comision: ComisionConSusContratos;
  readonly alSubir: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [elegido, setElegido] = useState<ContratoElegido | null>(null);
  const [noVale, setNoVale] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const { contratos } = comision;

  const alElegir = (que: ContratoElegido | string) => {
    setError(null);
    setNoVale(typeof que === 'string' ? que : null);
    if (typeof que !== 'string') setElegido(que);
  };

  async function subir(contrato: ContratoElegido) {
    setOcupado('subir');
    setError(null);
    const respuesta = await cliente.ejecutar('admin_subir_el_contrato', {
      comision_id: comision.id,
      contrato,
    });
    if (respuesta.ok) {
      await alSubir();
      setElegido(null);
    } else setError(respuesta.error);
    setOcupado(null);
  }

  async function ver(contratoId: string) {
    setOcupado(contratoId);
    setError(null);
    // La ventana, al tocar: si se abriera después de esperar, el navegador la bloquearía.
    const ventana = window.open('', '_blank');
    const respuesta = await cliente.consultar<{ enlace: string }>('admin_abrir_el_contrato', {
      contrato_id: contratoId,
    });
    setOcupado(null);
    if (!respuesta.ok) {
      ventana?.close();
      setError(respuesta.error);
    } else if (ventana === null) window.location.assign(respuesta.datos.enlace);
    else ventana.location.href = respuesta.datos.enlace;
  }

  return (
    <div className="flex flex-col gap-e4">
      {elegido !== null ? (
        <Renglon titulo={elegido.nombre} nota="Un contrato guardado no se borra. ¿Es este?">
          <Boton
            tono="secundario"
            disabled={ocupado !== null}
            onClick={() => {
              setElegido(null);
            }}
          >
            Cancelar
          </Boton>
          <Boton
            tono="principal"
            cargando={ocupado === 'subir'}
            textoCargando="Guardando"
            onClick={() => {
              void subir(elegido);
            }}
          >
            Guardar
          </Boton>
        </Renglon>
      ) : (
        contratos.length === 0 && (
          <Renglon falta titulo="Falta su contrato" nota="En PDF, de hasta 10 MB.">
            <BotonDelPdf alElegir={alElegir}>Subir el contrato</BotonDelPdf>
          </Renglon>
        )
      )}
      {contratos.map((k, i) => (
        <Renglon
          key={k.id}
          titulo={k.nombre}
          nota={`${i === 0 ? 'Contrato' : 'Contrato anterior'} · subido el ${fechaCorta(k.subidoEn)}`}
        >
          {i === 0 && elegido === null && (
            <BotonDelPdf tono="texto" alElegir={alElegir}>
              Subir otro
            </BotonDelPdf>
          )}
          <Boton
            tono="secundario"
            aria-label={`Ver ${k.nombre}, subido el ${fechaCorta(k.subidoEn)}`}
            cargando={ocupado === k.id}
            textoCargando="Abriendo"
            onClick={() => {
              void ver(k.id);
            }}
          >
            Ver
          </Boton>
        </Renglon>
      ))}
      <NoVale porque={noVale} />
      {error !== null && <ErrorEnCristiano error={error} />}
    </div>
  );
}

/** Las que tuvo antes, cada una con sus fechas y su contrato. */
export function ComisionesDeAntes({
  comisiones,
  alSubir,
}: {
  readonly comisiones: readonly ComisionConSusContratos[];
  readonly alSubir: () => Promise<void>;
}) {
  if (comisiones.length === 0) return null;
  return (
    <Carta
      titulo="Comisiones de antes"
      nota="Siguen valiendo para los locales que trajo con ellas."
    >
      <ul className="divide-y divide-borde border-t border-borde">
        {comisiones.map((c) => (
          <li key={c.id} className="flex flex-col gap-e4 px-[18px] py-[20px] min-[861px]:px-e5">
            <div>
              <p className="font-semibold">{sinPartir(laComisionEnCorto(c.comision))}</p>
              <p className="text-secundario text-texto-suave">{lasFechas(c)}</p>
            </div>
            <SusContratos comision={c} alSubir={alSubir} />
          </li>
        ))}
      </ul>
    </Carta>
  );
}

function lasFechas({ desde, hasta }: ComisionConSusContratos): string {
  if (hasta === null) return `Desde el ${fechaCorta(desde)}`;
  return desde === hasta
    ? `El ${fechaCorta(desde)}`
    : `Del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`;
}
