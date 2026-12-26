import { useNavigate } from 'react-router-dom';
import { IconoFlechaDerecha } from '@estook/iconos';
import { usarEntrarEn, usarLosMios, usarMisRestaurantes } from '../ganchos/usarElCentro.ts';
import { usarElEsqueleto } from '../ganchos/usarElEsqueleto.tsx';
import { Cabeza, FilaDeRestaurante, TarjetaDelCentro } from './Piezas.tsx';

/** Mi ficha sin haber elegido restaurante (lámina 12): lo que es tuyo en todos, y lo que es de cada uno. */
export function MiFichaEnTodos() {
  const navegar = useNavigate();
  const { abrirMiCuenta } = usarElEsqueleto();
  const entrarEn = usarEntrarEn();
  const mios = usarLosMios();
  const { data } = usarMisRestaurantes();
  const puestoDe = (id: string) => data?.restaurantes.find((r) => r.id === id)?.puesto ?? null;
  const tuyo = [
    // El teléfono no está aquí: es de la ficha que rellena cada restaurante.
    ['Nombre, correo y foto', abrirMiCuenta],
    [
      'PIN y contraseña',
      () => {
        void navegar('/ajustes/cuenta#mi-acceso');
      },
    ],
    [
      'Tus avisos en este móvil',
      () => {
        void navegar('/ajustes/avisos');
      },
    ],
  ] as const;
  return (
    <div className="cc max-w-[720px]">
      <Cabeza titulo="Mi ficha" />
      <TarjetaDelCentro titulo="Tuyo, en todos">
        {tuyo.map(([nombre, alPulsar]) => (
          <button key={nombre} type="button" className="cc-fila" onClick={alPulsar}>
            <span className="cuerpo">
              <span className="nombre">{nombre}</span>
            </span>
            <IconoFlechaDerecha size={17} />
          </button>
        ))}
      </TarjetaDelCentro>
      {mios.length > 0 && (
        <TarjetaDelCentro titulo="De cada restaurante">
          {mios.map((r) => {
            const puesto = puestoDe(r.id);
            return (
              <FilaDeRestaurante
                key={r.id}
                id={r.id}
                nombre={r.nombre}
                tamano={34}
                detalle={`${puesto === null ? 'Tu' : `${puesto} · tu`} contrato, tus horas y tus nóminas`}
                alPulsar={() => {
                  void entrarEn(r.id, '/mi-ficha');
                }}
              />
            );
          })}
        </TarjetaDelCentro>
      )}
    </div>
  );
}
