# Автоматическая безопасная синхронизация с GitHub

В Windows Task Scheduler задача `RageRP-GitHub-AutoSync` запускает `tools/github-safe-sync.ps1` раз в час для `origin/main` под текущей учётной записью и только во время её входа в систему.

## Поведение

- Новые отсутствующие файлы и обновления файлов, не изменённых локально, копируются в рабочую папку.
- Если файл отличается от последней версии, применённой синхронизатором, или от чистого `HEAD`, он пропускается и записывается в лог.
- Локально удалённые файлы и файлы, удалённые на GitHub, автоматически не восстанавливаются/не удаляются.
- Runtime `F:\RAGEMP\server-files` не изменяется; сервер не перезапускается.
- Синхронизация не перемещает ветку `main`, не меняет индекс, не коммитит и не выполняет `git pull`.

Манифест и журнал хранятся вне репозитория в `%LOCALAPPDATA%\RageRP-GitHub-Sync\<id-репозитория>\`.

## Управление задачей

Проверить задачу:

```powershell
Get-ScheduledTask -TaskName 'RageRP-GitHub-AutoSync'
```

Удалить только расписание, не файлы проекта:

```powershell
Unregister-ScheduledTask -TaskName 'RageRP-GitHub-AutoSync' -Confirm:$false
```

Запустить синхронизацию вручную:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File F:\servGTA\tools\github-safe-sync.ps1
```
