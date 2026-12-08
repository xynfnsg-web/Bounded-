@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 goto :failed

title Push Bounded to GitHub
echo ==========================================
echo   Push Bounded to xynfnsg-web/Bounded-
echo ==========================================
echo.

where git >nul 2>&1
if errorlevel 1 if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
if errorlevel 1 if exist "%ProgramFiles(x86)%\Git\cmd\git.exe" set "PATH=%ProgramFiles(x86)%\Git\cmd;%PATH%"
if errorlevel 1 if exist "%LOCALAPPDATA%\Programs\Git\cmd\git.exe" set "PATH=%LOCALAPPDATA%\Programs\Git\cmd;%PATH%"
where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git was not found. Install Git for Windows and try again.
    goto :failed
)

git --version
if errorlevel 1 goto :failed

if not exist ".git" (
    echo [*] Creating a Git repository inside this project folder...
    git init -b main
    if errorlevel 1 (
        git init
        if errorlevel 1 goto :failed
        git symbolic-ref HEAD refs/heads/main
        if errorlevel 1 goto :failed
    )
)

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo [ERROR] This folder is not a valid Git repository.
    goto :failed
)

set "GIT_PREFIX="
for /f "delims=" %%R in ('git rev-parse --show-prefix 2^>nul') do set "GIT_PREFIX=%%R"
if not defined GIT_PREFIX (
    for %%R in ("%CD%") do set "PROJECT_ROOT=%%~fR"
) else (
    for /f "delims=" %%R in ('git rev-parse --show-toplevel 2^>nul') do set "GIT_ROOT=%%R"
    echo [ERROR] Git resolved to a parent repository: %GIT_ROOT%
    echo Refusing to stage or push files outside this project.
    goto :failed
)
if not defined PROJECT_ROOT (
    echo [ERROR] This folder is not a valid Git repository.
    goto :failed
)

for /f "delims=" %%B in ('git branch --show-current 2^>nul') do set "CURRENT_BRANCH=%%B"
if not defined CURRENT_BRANCH (
    echo [ERROR] Git is in detached HEAD state. Switch to a branch before pushing.
    goto :failed
)
if /I not "%CURRENT_BRANCH%"=="main" (
    echo [*] Renaming the current branch "%CURRENT_BRANCH%" to main...
    git branch -m main
    if errorlevel 1 (
        echo [ERROR] Could not safely rename the current branch. Resolve the local branch conflict and retry.
        goto :failed
    )
)

set "UNMERGED="
for /f "delims=" %%F in ('git ls-files -u 2^>nul') do set "UNMERGED=1"
if defined UNMERGED (
    echo [ERROR] Unresolved merge conflicts are present. Resolve and stage those files, then run this script again.
    goto :failed
)

set "DEFAULT_REMOTE=https://github.com/xynfnsg-web/Bounded-.git"
set "CURRENT_REMOTE="
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "CURRENT_REMOTE=%%R"
echo.
echo Project folder: %PROJECT_ROOT%
echo Target remote:  %DEFAULT_REMOTE%
if defined CURRENT_REMOTE echo An origin is already configured and will be checked before pushing.
echo.
echo Current Git status:
git status --short
if errorlevel 1 goto :failed
echo.
set "CONFIRM="
set /p "CONFIRM=Stage all project changes, commit, and push to this remote? Type Y to continue: "
if /I not "%CONFIRM%"=="Y" (
    echo [*] Cancelled. No files were staged or pushed.
    set "RESULT=0"
    goto :finish
)

if not defined CURRENT_REMOTE (
    git remote add origin "%DEFAULT_REMOTE%"
    if errorlevel 1 goto :failed
) else if /I not "%CURRENT_REMOTE%"=="%DEFAULT_REMOTE%" (
    echo.
    set "REPLACE_REMOTE="
    set /p "REPLACE_REMOTE=Replace origin with the target above? Type Y to continue: "
    if /I not "%REPLACE_REMOTE%"=="Y" (
        echo [*] Cancelled. The existing origin was not changed.
        set "RESULT=0"
        goto :finish
    )
    git remote set-url origin "%DEFAULT_REMOTE%"
    if errorlevel 1 goto :failed
)

echo.
echo [*] Staging project changes...
git add -A
if errorlevel 1 goto :failed
git status --short
git diff --cached --quiet
if errorlevel 2 goto :failed
if errorlevel 1 (
    echo.
    echo [*] Creating commit...
    git commit -m "Update Bounded"
    if errorlevel 1 goto :failed
) else (
    echo [*] No new staged changes; pushing existing commits.
)

echo.
echo [*] Fetching the remote main branch...
git fetch origin main
if errorlevel 1 goto :failed
git show-ref --verify --quiet refs/remotes/origin/main
if not errorlevel 1 (
    git merge-base --is-ancestor origin/main main
    if errorlevel 1 (
        echo [*] Remote history is not yet in local main; merging it without overwriting remote commits...
        git merge --no-edit --allow-unrelated-histories origin/main
        if errorlevel 1 (
            echo [ERROR] The histories have file conflicts. Resolve and stage the conflicted files, then run this script again.
            goto :failed
        )
    )
)

echo.
echo [*] Pushing main to GitHub (without force)...
git push --set-upstream origin main
if errorlevel 1 goto :failed

echo.
echo [OK] Bounded pushed successfully.
echo If GitHub rejected the push because the remote has newer commits, fetch and merge/rebase them before retrying.
set "RESULT=0"
goto :finish

:failed
set "RESULT=1"
echo.
echo [ERROR] Push failed. Review the Git output above; no force push was attempted.

:finish
echo.
pause
exit /b %RESULT%
