@echo off
chcp 65001 >nul
cd /d "%~dp0"
call venv\Scripts\activate.bat
set /p VIDEO="Ten file video (vd 1_ok.mp4): "
set /p GIAY="Xem o giay thu may (vd 12.5): "
python doi_mat.py xem --video "%VIDEO%" --giay %GIAY%
pause
