# =====================================================================
# publier.ps1 : envoie la version actuelle de l'app sur GitHub.
# GitHub Pages la met en ligne en 1 à 2 minutes ; l'iPad la reçoit
# dès qu'on ouvre l'app ou qu'on revient dedans avec le wifi (elle se recharge toute seule).
#
# Utilisation : double-clic sur publier.cmd (ou Claude le lance pour toi).
# =====================================================================
param([string]$Message = "Mise à jour de l'app")

# Les messages d'information de Git (ex. "LF will be replaced by CRLF") ne doivent pas
# arrêter le script : on vérifie plutôt le code de retour de chaque commande.
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot

# 1. Nouveau numéro de version (date et heure) pour que l'iPad voie la mise à jour.
$sw = Join-Path $PSScriptRoot 'sw.js'
$version = Get-Date -Format 'yyyy-MM-dd-HHmm'
$text = [IO.File]::ReadAllText($sw)
$text = $text -replace "const VERSION = '[^']*';", "const VERSION = '$version';"
[IO.File]::WriteAllText($sw, $text, (New-Object Text.UTF8Encoding $false))

# 2. Enregistrer les changements et les envoyer sur GitHub.
git add -A
git commit -m "$Message (version $version)"
if ($LASTEXITCODE -ne 0) { Write-Host "Rien à publier."; exit 0 }
git push origin main
if ($LASTEXITCODE -ne 0) { Write-Host "Échec de l'envoi : vérifie la connexion internet." -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "Publié (version $version). En ligne dans 1 à 2 minutes :" -ForegroundColor Green
Write-Host "https://foufighterz.github.io/gym-biblio/"
