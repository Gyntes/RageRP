@echo off
setlocal
set "PROJECT_ROOT=%~dp0.."
for %%F in (index.html forum.html topic.html admin.html style.css structure.json ttrp-tula-logo.jpg) do (
  copy /Y "%PROJECT_ROOT%\prototype\%%F" "%~dp0%%F" >nul || exit /b 1
)
echo Hosting files synchronized from "%PROJECT_ROOT%\prototype"
