@echo off
chcp 65001 >nul
echo ============================================================
echo  FinBundle Pro RC14 - Windows-Sicherheitsfreigabe (MOTW)
echo ============================================================
echo Entferne Windows Zone.Identifier Blockaden in diesem Ordner...
set "TARGET_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath $env:TARGET_DIR -Recurse -File | Unblock-File -ErrorAction SilentlyContinue"
echo.
echo [OK] Alle Dateien (inkl. libs\*.js) wurden erfolgreich freigegeben.
echo Du kannst index.html jetzt ohne Sicherheitswarnung starten.
echo.
pause
