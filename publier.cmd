@echo off
rem Double-clique ce fichier pour publier l'app sur GitHub.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publier.ps1"
pause
