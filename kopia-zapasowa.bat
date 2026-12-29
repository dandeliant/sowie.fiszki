@echo off
chcp 65001 >nul
rem Sowie Fiszki - kopia zapasowa bazy Supabase (recznie: dwuklik; co tydzien: zaplanuj-kopie.bat).
rem Kopie i log: Dokumenty\SowieFiszki-kopie (backup.log). Argument "auto" = bez pauzy (Harmonogram zadan),
rem "files" = pobierz tez pliki ze Storage (nagrania, zdjecia).
cd /d "%~dp0"
set "EXTRA="
if /i "%~1"=="files" set "EXTRA=--files"
if /i "%~2"=="files" set "EXTRA=--files"
node backup-supabase.js %EXTRA%
set "RC=%ERRORLEVEL%"
if /i "%~1"=="auto" exit /b %RC%
echo.
if "%RC%"=="0" (echo KOPIA GOTOWA. Mozesz zamknac to okno.) else (echo KOPIA SIE NIE UDALA - zrob zdjecie tego okna i wyslij je Claude.)
pause
