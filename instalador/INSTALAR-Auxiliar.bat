@echo off
title Instalador - Auxiliar de aprendizado
echo.
echo  Instalando o Auxiliar de aprendizado... aguarde.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; irm 'https://raw.githubusercontent.com/cleytonarthur-debug/auxiliar-aprendizado-extensao/main/instalador/instalar-web.ps1' | iex"
echo.
echo  Pronto. Pode fechar esta janela.
pause >nul