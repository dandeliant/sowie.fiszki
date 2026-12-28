@echo off
rem Sowie Fiszki - zaplanuj kopie bazy co tydzien (niedziela 20:00) w Harmonogramie zadan Windows.
rem Dziala tez na baterii, a gdy komputer byl wylaczony - robi kopie po najblizszym wlaczeniu.
rem Usuniecie zadania: schtasks /delete /tn "SowieFiszki kopia bazy" /f
schtasks /create /tn "SowieFiszki kopia bazy" /tr "\"%~dp0kopia-zapasowa.bat\" auto" /sc weekly /d SUN /st 20:00 /f
if errorlevel 1 goto blad
powershell -NoProfile -Command "Set-ScheduledTask -TaskName 'SowieFiszki kopia bazy' -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RunOnlyIfNetworkAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 30)) | Out-Null"
if errorlevel 1 goto blad
echo Zaplanowano: co niedziele o 20:00 (albo po najblizszym wlaczeniu komputera).
pause
exit /b 0
:blad
echo Nie udalo sie utworzyc zadania.
pause
