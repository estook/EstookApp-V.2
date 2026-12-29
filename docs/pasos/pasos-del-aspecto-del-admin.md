# Pasos del aspecto nuevo del admin

> **Para qué es esto:** poner en marcha la [0246](../decisiones/0246-el-aspecto-del-admin-y-la-auditoria-en-frases.md): el admin a todo lo ancho, con el menú a la izquierda, tema oscuro y la Auditoría en frases. **Sin migración; hay que desplegar la API.**

## 1 · Fusionar, por este orden

- **Dónde:** en GitHub, primero la PR «El admin y los vendedores (0245)», que son solo documentos, y después «El aspecto del admin y la Auditoría en frases (0246)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.
- **Si te lo saltas:** el admin se abre igual, pero los filtros de la Auditoría dan error.

## 3 · Mirarlo en el ordenador

1. Abre `estook.com/admin/` y entra.
   - **Debe salir:** el menú oscuro a la izquierda, con cuatro grupos, y **Clientes** en naranja.
2. Toca una a una las nueve secciones.
   - **Debe salir:** cada una usa el ancho de la pantalla y hace lo mismo que antes.
3. Abajo a la izquierda, toca **la luna**.
   - **Debe salir:** todo en oscuro. Cierra la pestaña y vuelve a entrar: sigue en oscuro. La app de Estook no cambia.

## 4 · La Auditoría

1. Entra en **Auditoría**.
   - **Debe salir:** lo de hoy y lo de cada día, en frases, con el nombre de cada vendedor y de cada cliente en negrita.
2. Toca **Vendedores**, y luego **Accesos**.
   - **Debe salir:** solo lo de cada cosa.
3. Pasa el ratón por una hora.
   - **Debe salir:** desde qué dirección se hizo.

## 5 · En el móvil

1. Abre `estook.com/admin/` en el móvil y entra.
   - **Debe salir:** abajo, **Clientes**, **Vendedores**, **Ventas** y **Más**.
2. Toca **Más**.
   - **Debe salir:** las nueve secciones y **Salir**.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla, sin nombres de clientes.
