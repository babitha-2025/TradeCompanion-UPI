@echo off
cd /d "%~dp0"
echo Installing frontend packages if needed...
if not exist node_modules (
  call npm install
  if errorlevel 1 (
    echo Frontend dependency installation failed.
    pause
    exit /b 1
  )
)
echo Building simplified TradeCompanion interface...
call npm run build
if errorlevel 1 (
  echo Frontend build failed. Please check Node.js and npm installation.
  pause
  exit /b 1
)
echo Starting TradeCompanion UPI (Python Flask + SQLite)...
echo Open http://127.0.0.1:5000 in your browser.
python backend\app.py
pause
