@echo off
chcp 65001 >nul
cd /d "%~dp0"
call venv\Scripts\activate.bat
echo 1. Chay thu 10 giay (nen lam truoc)
echo 2. Chay toan bo video
set /p CHON="Nhap 1 hoac 2: "
if "%CHON%"=="1" goto THU
python doi_mat.py doi --cau-hinh cau_hinh.json
goto HET

:THU
set /p TU="Bat dau tu giay thu may (vd 130): "
python doi_mat.py doi --cau-hinh cau_hinh.json --thu 10 --tu %TU%

:HET
pause
