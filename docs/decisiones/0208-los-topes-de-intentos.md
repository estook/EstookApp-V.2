# 0208 · Los topes de intentos, y lo que quedaba de seguridad

**Fecha**: 23-dic-2026 · **Estado**: construido · **Con la API y sin migración**

Sale de la parte 2 de [la auditoría a fondo](../auditorias/la-auditoria-a-fondo.md). Richi: «sí, arréglalos».

## 1 · Las reglas

- **Los topes cuentan de uno en uno**, por persona, por correo o por aparato: contraseña, segundo factor, PIN, código de registro y código para vincular. Los números no cambian: cinco y quince minutos para una persona; diez y cinco minutos para un aparato.
- **Un aparato parado por fallar el PIN lo está para todos los PIN**, también el de quien aprueba o cobra. Lo que no pide PIN sigue: el servicio no se para.
- **Quien ya está dentro también gasta intentos** al decir su contraseña, y en el admin al repetir su código.
- **Un código vincula un aparato.**
- **Las contraseñas se guardan con 600.000 vueltas**, lo que pide OWASP para PBKDF2 con SHA-256 ([su guía](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), mirada el 23-dic). La de cada uno se pone al día sola la próxima vez que entra con ella: nadie la cambia.
- **La lista de quién tiene acceso es de Equipo**: la ve quien ve Equipo en ese local.
- **GitHub**: las piezas de otros que llevan claves van fijadas por su huella, y cada trabajo solo puede leer si no dice otra cosa.
- **Librerías**: `hono` 4.13.27 y `node-forge` 1.4.5.

## 2 · Dónde vive

`servidor/aplicacion/los-intentos.ts` es el único sitio del candado. Las pruebas: `los-intentos-ya-dentro.prueba.ts`, y `herramientas/los-intentos-a-la-vez.mjs`, que lanza treinta a la vez contra un PostgreSQL de verdad y corre en GitHub, en «Migraciones reversibles».

## 3 · El efecto rebote, mirado

- **El PIN sigue en 210.000 vueltas**: su huella tiene que salir siempre igual para encontrarlo, y la caja sin internet la comprueba así.
- **Entrar tarda lo mismo con cuenta que sin ella**, también con las contraseñas de antes.
- **Volver a una API anterior** no deja a nadie fuera: las vueltas van dentro de lo guardado.
- **La caja para Windows** lleva `node-forge` dentro: lo estrena con su próxima versión.
- **La lista de accesos** solo la pide la pantalla de Equipo › Personas.

## 4 · Lo que decidió la IA

- El candado espera su turno en vez de contestar que no: un doble toque no da un error.
- `react-router` 7 y `zod` 4 se quedan para su propia entrega: tocan media app.
