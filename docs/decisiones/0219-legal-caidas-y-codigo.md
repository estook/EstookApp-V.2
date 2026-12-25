# 0219 · Legal, caídas y código

**25 de diciembre de 2026.** La parte 5 de [la auditoría a fondo](../auditorias/la-auditoria-a-fondo.md), pedida por Richi. Lo mirado, punto a punto, y lo que decide él, en [su informe](../auditorias/auditoria-2026-12-25-parte-5-legal-caidas-y-codigo.md). **Con la API; sin migración y sin caja nueva.**

## 1 · La copia de seguridad no servía para volver a abrir

Cada lunes se copiaba, se restauraba y se contaba, y salía en verde. Pero se copiaba **sin los permisos**: recuperada en una base aparte, había 1.168 líneas de permisos distintas y la API no podía leer ni una tabla. Ahora van en la copia, con los roles que nombran, y cada semana **se ensaya entera**: se descifra, se restaura en otra base, se comparan los permisos con los de verdad y se lee como lee la API. Con reloj: dos segundos.

## 2 · Si lo caído es Estook, el TPV también sigue

Con el internet bien y la base caída, la API decía «ha fallado algo nuestro»: el TPV no pasaba a trabajar solo, y lo guardado que intentaba subir se daba por fallido. Ahora la base que no contesta, y un 502, 503 o 504 de lo que hay delante, son **lo mismo que no tener internet**.

## 3 · Enterarnos antes que el cliente

- **`/salud/entera`** dice si van la API, la base y el reloj de cada hora, y contesta un 503 si algo no va. `/salud` seguía en verde con la base caída. No enseña nada de nadie.
- Lo vigila Sentry cada minuto: **lo enciende Richi**, porque es su cuenta.

## 4 · Nadie espera a un servicio de fuera para siempre

Al correo, a Google y a Stripe se les esperaba sin límite. Ahora, diez segundos (Stripe, veinte) y el fallo que cada pantalla ya sabía explicar. Una petición a la calle sin tiempo máximo no pasa las pruebas.

## 5 · El registro para la Inspección

- **Un fichaje que apunta un encargado salía como si lo hubiera hecho el trabajador**: «Móvil, sin ubicación». Ahora pone **«Apuntado a mano»**, quién y por qué, en la hoja y en el PDF; y si la hora la puso el aparato sin internet, también lo dice.
- Una celda que empieza por «=», «+», «-» o «@» ya no la ejecuta Excel. En las tres hojas que tenían su copia de esa función.

## 6 · Los datos personales y Sentry

El navegador mandaba a Sentry la dirección IP, y la política de privacidad decía que no. Ahora se quita, y con ella correos, teléfonos y NIF que vayan en un error. A la política le faltaban cuatro proveedores (Verifacti, Uber Eats, Glovo y Cloudflare); al contrato, tres. Hay un [plan si hay una brecha](../legal/si-hay-una-brecha.md) y otro [si algo se cae](../si-algo-se-cae.md).

## 7 · Lo demás

- Las flechas de día en Reservas rompían la pantalla si se tocaban antes de que llegara el primero.
- Dos precios de la IA estaban viejos: lo que se relee con Sonnet cuesta la mitad, y Haiku, cinco veces más con más de 100.000 tokens. El tope de 1,65 € por local los cuenta bien.

## 8 · El efecto rebote, mirado

- **Quién lee el fallo «sin conexión»**: el cliente de la API, el TPV, la app y el admin. La app enseña «Estook no responde», y no manda a mirar el internet.
- **Un 503 que sí es nuestro**, con su explicación, se sigue enseñando tal cual.
- **La versión de producción con la base ya cambiada** (la 0188), y **la API nueva con lo que mandan las apps de hoy**: sus pruebas, pasadas.
- **La hoja del registro** tiene dos columnas más al final: las de antes no se mueven. Su huella cambia si se vuelve a sacar un mes con un fichaje a mano; las ya entregadas valen con la suya.

## 9 · Lo que decidió la IA

- Los segundos de espera, y que con cualquier 502, 503 o 504 sin nuestra firma se trabaje como sin internet.
- Que el fichaje a mano se llame «Apuntado a mano», y que sus dos columnas vayan al final de la hoja.
- Que un ensayo con un permiso distinto ponga la copia en rojo.
