import { useId, useState, type FormEvent } from 'react';
import type { ClienteApi, ErrorDeLaApi } from '@estook/cliente-api';
import { Boton, Campo } from '@estook/ui';
import { AlPie } from '../ajustes/piezas.tsx';
import { BuscarTuLocal, type CasillasDeGoogle } from './BuscarTuLocal.tsx';

/**
 * El nombre, la dirección, el teléfono y cuándo acaba el día de un local: **el mismo
 * formulario en el alta y en Ajustes › Tu local** (la pausa del 8-nov, 0142). Antes solo
 * estaba en el alta, y lo escrito ahí ya no se podía cambiar (Richi: «eso es necesario
 * poder editarlo»). Guarda con `guardar_donde_esta`, que siempre fue de los dos sitios.
 *
 * ── La hora de corte, las 5:00 para todos ────────────────────────────────────
 *
 * Hace falta —lo vendido a la 1:30 del sábado cuenta en el viernes—, pero «¿a qué hora
 * cierras?» confundía: no es la hora de cerrar. Desde la 0171 (Richi, 8-dic: «la misma para
 * todos, a las 5:00, y el día se cierra solo») no se cambia: se dice, plegado, y nada más.
 */
export interface LaFicha {
  readonly nombre: string;
  readonly direccion: string | null;
  readonly codigoPostal: string | null;
  readonly poblacion: string | null;
  readonly provincia: string | null;
  readonly telefono: string | null;
  /** El que ve quien compra por internet (0275). Solo en Ajustes: en el alta no se pregunta todavía. */
  readonly correoParaClientes?: string | null;
  readonly horaDeCorte: string;
}

export function LaFichaDelLocal({
  ficha,
  cliente,
  boton,
  alGuardar,
  alFallar,
  conBuscador,
}: {
  readonly ficha: LaFicha;
  readonly cliente: ClienteApi;
  /** «Continuar» en el alta, «Guardar» en Ajustes. */
  readonly boton: string;
  readonly alGuardar: () => Promise<void>;
  readonly alFallar: (error: ErrorDeLaApi) => void;
  /** En el alta, abierto de entrada; en Ajustes, detrás de «Rellenar desde Google». */
  readonly conBuscador: boolean;
}) {
  const suFormulario = useId();
  const [nombre, setNombre] = useState(ficha.nombre);
  const [direccion, setDireccion] = useState(ficha.direccion ?? '');
  const [codigoPostal, setCodigoPostal] = useState(ficha.codigoPostal ?? '');
  const [poblacion, setPoblacion] = useState(ficha.poblacion ?? '');
  const [provincia, setProvincia] = useState(ficha.provincia ?? '');
  const [telefono, setTelefono] = useState(ficha.telefono ?? '');
  const conCorreo = ficha.correoParaClientes !== undefined;
  const [correo, setCorreo] = useState(ficha.correoParaClientes ?? '');
  const [horario, setHorario] = useState<readonly string[] | null>(null);
  const [deGoogle, setDeGoogle] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const cpMal = codigoPostal !== '' && !/^[0-9]{5}$/.test(codigoPostal);

  /** Lo de Google pisa lo escrito: se acaba de elegir, y se ve antes de guardar. */
  function rellenar(c: CasillasDeGoogle) {
    if (c.nombre !== null) setNombre(c.nombre);
    if (c.direccion !== null) setDireccion(c.direccion);
    if (c.codigoPostal !== null) setCodigoPostal(c.codigoPostal);
    if (c.poblacion !== null) setPoblacion(c.poblacion);
    if (c.provincia !== null) setProvincia(c.provincia);
    if (c.telefono !== null) setTelefono(c.telefono.replace(/[^0-9+ ()-]/g, ''));
    setHorario(c.horario);
    setDeGoogle(true);
  }

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (cpMal) return;
    setEnviando(true);
    const respuesta = await cliente.ejecutar('guardar_donde_esta', {
      nombre: nombre.trim(),
      // Vacío es nulo: una casilla en blanco significa «no lo sé», no «».
      direccion: direccion.trim() || null,
      codigo_postal: codigoPostal.trim() || null,
      poblacion: poblacion.trim() || null,
      provincia: provincia.trim() || null,
      telefono: telefono.trim() || null,
      ...(conCorreo ? { correo_para_clientes: correo.trim() || null } : {}),
    });
    if (!respuesta.ok) {
      alFallar(respuesta.error);
      setEnviando(false);
      return;
    }
    await alGuardar();
    setEnviando(false);
  }

  const guardar = (aLoAncho: boolean) => (
    <Boton
      type="submit"
      form={suFormulario}
      tono="principal"
      ancho={aLoAncho}
      cargando={enviando}
      textoCargando="Guardando"
      disabled={nombre.trim() === '' || cpMal}
    >
      {boton}
    </Boton>
  );

  return (
    <form
      id={suFormulario}
      onSubmit={(evento) => {
        void alEnviar(evento);
      }}
      className="flex flex-col gap-e4"
    >
      {conBuscador && <BuscarTuLocal deEntrada={ficha.nombre} alEncontrar={rellenar} />}

      {deGoogle && (
        <p className="rounded-medio bg-fondo px-e3 py-e2 text-secundario text-texto-suave">
          Rellenado desde Google: cámbialo si algo no está bien.
          {horario !== null && horario.length > 0 && (
            <span className="mt-e1 block text-texto">Abre: {horario.join(' · ')}</span>
          )}
        </p>
      )}

      <Campo
        etiqueta="Cómo se llama"
        name="nombre"
        value={nombre}
        onChange={(evento) => {
          setNombre(evento.target.value);
        }}
        obligatorio
      />

      <Campo
        etiqueta="Dirección"
        name="direccion"
        value={direccion}
        onChange={(evento) => {
          setDireccion(evento.target.value);
        }}
        ayuda="Sale en los documentos que genera Estook."
      />

      <div className="aj-parejas grid gap-e4 sm:grid-cols-2">
        <Campo
          etiqueta="Código postal"
          name="codigo-postal"
          inputMode="numeric"
          value={codigoPostal}
          onChange={(evento) => {
            setCodigoPostal(evento.target.value.slice(0, 5));
          }}
          {...(cpMal ? { error: 'Un código postal son cinco cifras.' } : {})}
        />
        <Campo
          etiqueta="Población"
          name="poblacion"
          value={poblacion}
          onChange={(evento) => {
            setPoblacion(evento.target.value);
          }}
        />
      </div>

      <div className="aj-parejas grid gap-e4 sm:grid-cols-2">
        <Campo
          etiqueta="Provincia"
          name="provincia"
          value={provincia}
          onChange={(evento) => {
            setProvincia(evento.target.value);
          }}
        />
        <Campo
          etiqueta="Teléfono"
          tipo="telefono"
          name="telefono"
          // Richi, 27-nov (la Auditoría 3): que se sepa para qué sirve.
          ayuda="Es el que se usa para las reservas."
          value={telefono}
          onChange={(evento) => {
            setTelefono(evento.target.value);
          }}
        />
      </div>

      {conCorreo && (
        <Campo
          etiqueta="Correo para tus clientes"
          tipo="correo"
          name="correo-para-clientes"
          // El de la cuenta es de una persona: el navegador no lo tiene que proponer aquí.
          autoComplete="off"
          ayuda="Lo ve quien te compra por internet. El de tu cuenta no se enseña a nadie."
          value={correo}
          onChange={(evento) => {
            setCorreo(evento.target.value);
          }}
        />
      )}

      <details className="text-secundario">
        <summary className="min-h-toque cursor-pointer py-e1 text-texto-suave">
          Tu día en Estook acaba a las <b className="text-texto">5:00</b>
        </summary>
        <p className="mt-e2 text-texto-suave">
          Lo que se venda antes de esa hora cuenta para el día anterior: la 1:30 del sábado es del
          viernes. A las 5:00 el día se cierra solo.
        </p>
      </details>

      <AlPie fuera={guardar(true)}>{guardar(false)}</AlPie>
    </form>
  );
}
