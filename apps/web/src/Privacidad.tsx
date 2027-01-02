import { Apartado, ElTitular, Lista, PaginaLegal, TITULAR } from './Legal.tsx';
import { LOS_PROVEEDORES } from './losProveedores.ts';

/**
 * La política de privacidad (0042). Dice lo que Estook hace **de verdad** con los
 * datos: si un día se añade un proveedor que los toque, se añade en `losProveedores.ts`.
 */
export function Privacidad() {
  return (
    <PaginaLegal titulo="Política de privacidad" pagina="privacidad">
      <Apartado titulo="Quién trata tus datos">
        <p>El responsable de los datos de tu cuenta es:</p>
        <ElTitular />
      </Apartado>

      <Apartado titulo="Qué datos guardamos">
        <Lista>
          <li>
            <strong>De tu cuenta:</strong> tu nombre, tu correo y tu contraseña, que se guarda
            cifrada de forma que nadie, tampoco nosotros, puede leerla. Si entras con Google, el
            identificador que Google nos da y tu correo; nunca tu contraseña de Google.
          </li>
          <li>
            <strong>De tu negocio:</strong> lo que tú y tu equipo escribís en Estook: locales,
            productos, proveedores, pedidos, inventarios, horarios, cierres de caja.
          </li>
          <li>
            <strong>Cómo nos conociste:</strong> al crear la cuenta, el código de vendedor si lo
            pones, las marcas de campaña del enlace por el que llegaste y el nombre de la web de la
            que venías (por ejemplo, «google.es»), nunca la dirección entera. Viaja en el enlace y
            no se guarda en tu navegador. Si llegas por el enlace de un vendedor, sumamos una visita
            a su código ese día: solo el número, sin saber quién eres ni desde dónde.
          </li>
          <li>
            <strong>Si nos escribes o nos llamas:</strong> tu nombre, tu correo o tu teléfono y lo
            que nos cuentas, para contestarte.
          </li>
          <li>
            <strong>Lo que aceptaste:</strong> qué versión de las condiciones y de esta política, y
            qué día.
          </li>
          <li>
            <strong>Técnicos:</strong> el aparato y el navegador desde el que entras, la dirección
            IP y la hora, para cuidar la seguridad de tu cuenta y para que veas tus sesiones
            abiertas; y los errores de la aplicación, para arreglarlos.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="Para qué y con qué base">
        <Lista>
          <li>
            Darte el servicio que has contratado y mantener tu cuenta: es la ejecución del contrato.
          </li>
          <li>
            Protegerla —limitar intentos, avisar de entradas nuevas, registrar quién hace qué— y
            arreglar fallos: es nuestro interés legítimo en que Estook sea seguro.
          </li>
          <li>
            Saber qué vendedor o qué campaña te trajo, para aplicarte su descuento y saber qué nos
            funciona: es nuestro interés legítimo en llevar nuestro negocio.
          </li>
          <li>
            Contestarte cuando nos escribes: es nuestro interés legítimo en atenderte, o lo que hace
            falta antes de contratar.
          </li>
          <li>Cumplir obligaciones legales, como las fiscales cuando haya facturas.</li>
        </Lista>
        <p>
          Los datos que pedimos para crear la cuenta hacen falta para darte el servicio: sin ellos
          no podemos abrirla.
        </p>
        <p>No vendemos tus datos ni los usamos para publicidad.</p>
      </Apartado>

      <Apartado titulo="Los datos de tu equipo">
        <p>
          Lo que escribes sobre las personas de tu equipo (nombres, contratos, nóminas, horarios,
          fichajes) es tuyo: tú eres el responsable y Estook lo trata por encargo tuyo, solo para
          darte el servicio, como dice el <a href="/contrato-de-datos/">contrato de datos</a>.
        </p>
        <p>
          <strong>Si trabajas en un local que usa Estook:</strong> al fichar desde tu móvil se pide
          la ubicación, solo en ese momento, para saber a cuántos metros del local estás; se guardan
          los metros, no el sitio. Si no la das, fichas igual. También puedes fichar al llegar, en
          Estook TPV o en la tablet del local, donde no se pide. Para ver, corregir o borrar tus
          datos, habla con tu local, que es el responsable.
        </p>
      </Apartado>

      <Apartado titulo="Los datos de quien reserva o pide su factura">
        <p>
          Cuando alguien reserva en la web de reservas de un local o pide allí su factura, lo que
          escribe (su nombre, su teléfono, su correo y lo que quiera contar al local) es de ese
          local: el local es el responsable y Estook lo trata por su encargo, solo para esa reserva
          o esa factura. Solo se le escribe por lo suyo; las novedades y ofertas del local, solo si
          marca su casilla. Esas páginas no usan cookies ni guardan nada en el navegador, y la
          dirección IP solo se usa para limitar los intentos de la última hora.
        </p>
        <p>
          Con cada reserva, el local guarda la ficha de ese cliente por su teléfono: las veces que
          ha venido, lo que suele pedir y una nota. Sus alergias, solo si él dice que sí, para que
          la próxima vez su mesa ya salga con ellas. Esa ficha es de ese local y ningún otro la ve;
          se borra sola a los ocho meses de su última reserva, o antes si lo pide al local.
        </p>
      </Apartado>

      <Apartado titulo="Los datos de quien hace un pedido online">
        <p>
          Cuando alguien pide en la tienda online de un local, su nombre, su teléfono, su correo si
          lo da y, a domicilio, su dirección son de ese local: el local es el responsable y Estook
          los trata por su encargo, solo para preparar y entregar ese pedido. Se borran solos a los
          ocho meses; si el pedido no llega a pagarse, al día siguiente.
        </p>
        <p>
          La página recuerda en el navegador lo que se está pidiendo, para no perderlo al recargar,
          y el enlace del pedido hecho, para poder volver a él: se borra al acabar, y a las doce
          horas ya no se usa. Si se paga con tarjeta, guarda también lo escrito mientras se está en
          la página de pago: se borra al volver y, si no se vuelve, a la hora ya no se usa. La
          tarjeta se pone en la página de Tapaya: Estook no la ve ni la guarda.
        </p>
      </Apartado>

      <Apartado titulo="Quién nos ayuda a darte el servicio">
        <p>Usamos estas empresas, cada una solo para lo suyo:</p>
        <Lista>
          {LOS_PROVEEDORES.map((p) => (
            <li key={p.nombre}>
              <strong>{p.nombre}</strong>, {p.quien}: {p.paraQue}.
            </li>
          ))}
        </Lista>
        <p>
          Cuando alguno trata datos fuera del Espacio Económico Europeo, lo hace con las garantías
          que exige el Reglamento General de Protección de Datos: el Marco de Privacidad de Datos
          entre la Unión Europea y Estados Unidos o las cláusulas contractuales tipo de la Comisión
          Europea. Si quieres saber cuál aplica a cada una, pregúntanos.
        </p>
      </Apartado>

      <Apartado titulo="Cuánto tiempo">
        <p>
          Mientras tengas la cuenta. Si te das de baja, tienes 60 días para llevarte tus datos;
          después los borramos o quitamos lo que permita saber de quién son, salvo lo que la ley
          obligue a guardar y durante el tiempo que obligue. El detalle está en el{' '}
          <a href="/contrato-de-datos/#cuando-te-vas">contrato de datos</a>.
        </p>
      </Apartado>

      <Apartado titulo="Tus derechos">
        <p>
          Puedes pedir ver tus datos, corregirlos, borrarlos, llevártelos, limitar su uso u oponerte
          a él escribiendo a <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a>. Si crees que
          no los tratamos bien, puedes reclamar ante la Agencia Española de Protección de Datos
          (aepd.es).
        </p>
      </Apartado>

      <Apartado titulo="Cookies">
        <p>
          Estook no usa cookies de publicidad ni de análisis. Para mantenerte dentro, la aplicación
          guarda tu sesión en tu navegador; es imprescindible para que funcione y por eso no te
          pedimos permiso para ello.
        </p>
        <p>
          La web recuerda, solo mientras tienes la pestaña abierta, que ya has visto la presentación
          del inicio, para no repetírtela. Al cerrar la pestaña se borra.
        </p>
      </Apartado>

      <Apartado titulo="Cambios">
        <p>
          Si cambiamos algo importante de esta política, te lo diremos dentro de la aplicación antes
          de que se aplique.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
