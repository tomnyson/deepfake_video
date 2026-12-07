@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==============================================
echo   CAI DAT TOOL DOI MAT (FaceFusion 3.9.2)
echo ==============================================

where git >nul 2>nul || (echo [LOI] Chua co Git. Tai tai: https://git-scm.com/download/win & pause & exit /b 1)
where python >nul 2>nul || (echo [LOI] Chua co Python 3.12. Tai tai: https://www.python.org/downloads/ ^(nho tich "Add to PATH"^) & pause & exit /b 1)
where ffmpeg >nul 2>nul || (echo [LOI] Chua co ffmpeg. Mo PowerShell va chay: winget install Gyan.FFmpeg  ^(roi mo lai cua so nay^) & pause & exit /b 1)

if not exist facefusion (
	git clone --depth 1 --branch 3.9.2 https://github.com/facefusion/facefusion.git facefusion || (echo [LOI] Khong tai duoc FaceFusion & pause & exit /b 1)
)

if not exist venv (
	python -m venv venv || (echo [LOI] Khong tao duoc moi truong Python & pause & exit /b 1)
)
call venv\Scripts\activate.bat
python -m pip install --upgrade pip -q

echo.
echo Chon loai card do hoa:
echo   1. NVIDIA (CUDA 12) - nhanh nhat, can cai CUDA 12 + cuDNN 9
echo   2. Card bat ky (NVIDIA/AMD/Intel) qua DirectML - de cai nhat
echo   3. Khong co card roi (chay CPU, rat cham)
set /p CHON="Nhap 1, 2 hoac 3: "
set ORT=directml
if "%CHON%"=="1" set ORT=cuda@12
if "%CHON%"=="3" set ORT=default

cd facefusion
python install.py %ORT% --skip-conda || (echo [LOI] Cai thu vien that bai & pause & exit /b 1)
cd ..

echo.
echo Xong! Lan chay dau tien FaceFusion se tu tai model (vai tram MB).
echo Doc HUONG_DAN.txt de biet cach dung.
pause
