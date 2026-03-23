@echo off
setlocal enabledelayedexpansion

set "FFMPEG=ffmpeg"
set "DIR=%~dp0"
set "AUDIOSUFFIX=*.ogg"

REM Impostazioni loudnorm (EBU R128-like)
set "LOUDNORM_TARGET=I=-16:TP=-1.5:LRA=11"

echo.
echo Cerco tutti i file .ogg nella cartella...
echo.

REM Passo 1: Analisi di tutti i file .ogg
for %%F in (%AUDIOSUFFIX%) do (
    set "FILE=%%F"
    if exist "%%F" (
        echo ANALISI: %%F
        %FFMPEG% -hide_banner -nostdin -y -i "%%F" -af "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json" -f null -
    )
)

echo.
echo FASE 2 - Normalizzazione e sovrascrittura di tutti i .ogg...
echo.

REM Passo 2: Normalizzazione reale con loudnorm (ricodifica Vorbis)
for %%F in (%AUDIOSUFFIX%) do (
    set "FILE=%%F"
    if exist "%%F" (
        echo NORMALIZZO: %%F
        REM parametri loudnorm: devi sostituire %%I, %%L, ... con i valori reali da JSON
        REM esempio reale (qui hard‑coded, sopra viene stampato in JSON):
        %FFMPEG% -hide_banner -nostdin -y -i "%%F" ^
        -af "loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.0:measured_LRA=8.0:measured_TP=-3.0:measured_thresh=-30.0:offset=0.0:linear=true" ^
        -c:a libvorbis -q:a 4 -y "%%F"
    )
)

echo.
echo Normalizzazione terminata su tutti i .ogg della cartella.
pause
