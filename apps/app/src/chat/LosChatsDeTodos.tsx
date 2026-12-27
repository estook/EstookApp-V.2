import { useNavigate } from 'react-router-dom';
import { EstadoVacio, clases, usarElReloj } from '@estook/ui';
import { Hueco, Marca } from '../centro/Piezas.tsx';
import { usarMisChats } from '../ganchos/usarElCentro.ts';
import { cuandoEnLaLista, type CanalEnLista } from './contrato.ts';
import { SiTeSuena } from './SiTeSuena.tsx';

/** El chat sin haber elegido restaurante (0230, lámina 12): cada conversación, debajo del suyo. */
export function LosChatsDeTodos({ canalAbierto }: { readonly canalAbierto: string | null }) {
  const navegar = useNavigate();
  const consulta = usarMisChats();
  const ahora = new Date(usarElReloj(60_000));
  const datos = consulta.data;
  return (
    <div className="cc min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-fondo px-[14px] py-e4">
      <header className="cc-cabeza">
        <h1>Chat</h1>
      </header>
      <SiTeSuena />
      {consulta.isError && datos === undefined && (
        <p className="text-secundario text-texto-suave">
          No se ha podido leer el chat. Vuelve a intentarlo en un momento.
        </p>
      )}
      {datos === undefined && !consulta.isError && (
        <div className="cc-tarjeta">
          <p role="status" className="sr-only">
            Cargando las conversaciones
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="cc-fila">
              <span className="cuerpo flex flex-col gap-e2">
                <Hueco ancho={110} alto={14} />
                <Hueco ancho={190} alto={12} />
              </span>
            </div>
          ))}
        </div>
      )}
      {datos?.restaurantes.length === 0 && (
        <EstadoVacio
          compacto
          dibujo="equipo"
          titulo="Todavía no se ha hablado de nada"
          frase="Aquí salen las conversaciones de tus restaurantes. Para empezar una, entra en el restaurante."
          sinAccionPorque="Se empieza dentro de cada restaurante."
        />
      )}
      {datos?.restaurantes.map((r) => (
        <section key={r.localId} aria-label={r.restaurante} className="cc-tarjeta shrink-0">
          <header className="!px-[14px]">
            <Marca id={r.localId} nombre={r.restaurante} tamano={28} />
            <h2 className="min-w-0 truncate">{r.restaurante}</h2>
          </header>
          <ul>
            {r.canales.map((canal) => (
              <li key={canal.id}>
                <UnChat
                  canal={canal}
                  abierto={canal.id === canalAbierto}
                  ahora={ahora}
                  alAbrir={() => {
                    void navegar(`/chat/${canal.id}`);
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function UnChat({
  canal,
  abierto,
  ahora,
  alAbrir,
}: {
  readonly canal: CanalEnLista;
  readonly abierto: boolean;
  readonly ahora: Date;
  readonly alAbrir: () => void;
}) {
  const loUltimo = canal.ultimo;
  const entreDos = canal.tipo === 'privado' && canal.otros.length === 1;
  const quien =
    loUltimo === null
      ? ''
      : loUltimo.esMio
        ? 'Tú: '
        : entreDos
          ? ''
          : `${loUltimo.autor ?? 'Alguien'}: `;
  return (
    <button
      type="button"
      onClick={alAbrir}
      aria-current={abierto ? 'page' : undefined}
      aria-label={`${canal.nombre}${canal.sinLeer > 0 ? `, ${String(canal.sinLeer)} sin leer` : ''}`}
      className={clases('cc-fila !px-[14px]', abierto && '!bg-naranja-suave')}
    >
      <span className="cuerpo">
        <span className="nombre truncate !font-bold">{canal.nombre}</span>
        <span className="de truncate">
          {quien}
          {loUltimo?.vista}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-[3px]">
        <span className="text-[calc(13px*var(--e))] text-texto-suave">
          {loUltimo === null ? '' : cuandoEnLaLista(loUltimo.en, ahora)}
        </span>
        {canal.sinLeer > 0 && (
          <span className="cc-numero !bg-[#c4372b] !text-white">{canal.sinLeer}</span>
        )}
      </span>
    </button>
  );
}
