# Pasos del alta sin código y la tarjeta de Pay

> **Para qué es esto:** que al crear un vendedor no se cree ningún código solo, y que la tarjeta de Pay diga lo que es ([0252](../decisiones/0252-el-alta-sin-codigo-y-la-tarjeta-de-pay.md)). **Sin migración.**

## 1 · Fusionar

- **Dónde:** en GitHub, la **#372**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 3 · El vendedor

1. En `estook.com/admin/`, entra en **Vendedores** → **Nuevo vendedor**, escribe un nombre de prueba y toca **Siguiente**.
   - **Debe salir:** solo cómo cobra, sin ningún interruptor. Si sale, recarga con **Ctrl + F5**.
2. Termina de crearlo.
   - **Debe salir:** su ficha, que dice que no tiene códigos, con **Generar su primer código**.

## 4 · La web

1. Abre `estook.com` y baja hasta los precios.
2. Pasa los planes con las flechas.
   - **Debe salir:** todas las tarjetas nítidas, y en **Pay**, «El plan Pro, con los pagos con tarjeta integrados en Estook».

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla.
