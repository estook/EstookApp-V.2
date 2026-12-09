@echo off
rem Abre la maqueta de la web en tu navegador.
rem Hace falta un servidorcito: con doble clic en index.html la intro no arranca.
rem Deja esta ventana abierta mientras la miras; para cerrarla, ciérrala o pulsa Ctrl+C.
cd /d "%~dp0"
rem Los fotogramas del fuego no se guardan dos veces en el repositorio: se copian de la web.
if not exist "fuego\v" xcopy /e /i /q "..\..\..\apps\web\public\fuego" "fuego" >nul
echo Abriendo la maqueta en http://localhost:5192/index.html ...
start "" cmd /c "timeout /t 2 >nul & start "" http://localhost:5192/index.html"
python -m http.server 5192 --bind 127.0.0.1
if errorlevel 1 (
  echo.
  echo No se ha podido arrancar. Comprueba que Python esta instalado: python --version
  pause
)
