# Pasos de quién fue y los topes

> **Para qué es esto:** poner en marcha la [0210](../decisiones/0210-quien-fue-y-topes-que-no-dependen-de-la-direccion.md). **No hay migración.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Quién fue, y topes que no dependen de la dirección (0210)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre la caja.

## 3 · Probarlo en la caja para Windows

1. Con internet, entra con el PIN de un **camarero**.
2. **Quita internet** y espera a que la caja lo diga.
3. **Abrir el cajón › Sacar**, 1 €, y teclea **tu PIN**. El cajón se abre.
4. **Vuelve a poner internet.** En unos segundos, «Por subir» se queda vacío, y en «Cómo va» sale 1 € sacado a tu nombre.
5. **Si se queda esperando**, entra con tu PIN: tiene que subir. Si no sube, dime la frase que sale.
