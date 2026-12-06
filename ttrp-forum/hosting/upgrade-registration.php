<?php
declare(strict_types=1);

function registration_upgrade_page(int $status, string $message, bool $showForm): never
{
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    $escaped = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $form = $showForm ? '
      <form method="post">
        <label for="install-token">Одноразовый ключ из config.php</label>
        <input id="install-token" name="install_token" type="password" required autocomplete="off">
        <button type="submit">Обновить регистрацию</button>
      </form>' : '';
    echo '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
        . '<title>Обновление форума TTRP-Тула</title><style>body{max-width:680px;margin:12vh auto;padding:24px;background:#121212;color:#e0e0e0;font:16px system-ui}input,button{display:block;width:100%;margin:12px 0;padding:12px}button{background:#e53935;color:#fff;border:0;cursor:pointer}</style>'
        . '<h1>Обновление регистрации</h1><p>' . $escaped . '</p>' . $form . '</html>';
    exit;
}

try {
    require_once __DIR__ . '/common.php';
    $pdo = forum_db();
    if ($pdo->query("SELECT setting_value FROM forum_settings WHERE setting_key = 'installed_at'")->fetchColumn() === false) {
        registration_upgrade_page(409, 'Сначала необходимо установить форум.', false);
    }
    if ($pdo->query("SELECT setting_value FROM forum_settings WHERE setting_key = 'registration_profile_fields_v1'")->fetchColumn() !== false) {
        registration_upgrade_page(409, 'Обновление профиля регистрации уже выполнено. Удалите upgrade-registration.php с хостинга.', false);
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        registration_upgrade_page(200, 'Добавляются поля сервера и статического ID для регистрации. Существующие аккаунты сохранят доступ.', true);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        registration_upgrade_page(405, 'Метод не поддерживается.', false);
    }

    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    $host = (string)($_SERVER['HTTP_HOST'] ?? '');
    $isHttps = !empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off';
    if (!forum_origin_matches_request($origin, $host, $isHttps)) {
        registration_upgrade_page(403, 'Обновление разрешено только с этого сайта.', false);
    }

    $installToken = (string)($forumConfig['install_token'] ?? '');
    $submittedToken = (string)($_POST['install_token'] ?? '');
    if (strlen($installToken) < 32 || str_contains($installToken, 'CHANGE_ME') ||
        !hash_equals($installToken, $submittedToken)) {
        registration_upgrade_page(403, 'Ключ установки не подошёл.', true);
    }

    $hasVerifiedColumn = $pdo->query("SHOW COLUMNS FROM users LIKE 'email_verified_at'")->fetch() !== false;
    if (!$hasVerifiedColumn) {
        $pdo->exec('ALTER TABLE users ADD COLUMN email_verified_at VARCHAR(32) NULL');
    }
    if ($pdo->query("SHOW COLUMNS FROM users LIKE 'server_numbers'")->fetch() === false) {
        $pdo->exec('ALTER TABLE users ADD COLUMN server_numbers VARCHAR(32) NULL');
    }
    if ($pdo->query("SHOW COLUMNS FROM users LIKE 'static_id'")->fetch() === false) {
        $pdo->exec('ALTER TABLE users ADD COLUMN static_id VARCHAR(7) NULL');
    }

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS email_verification_tokens (
            user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
            token_hash CHAR(64) NOT NULL UNIQUE,
            expires_at BIGINT NOT NULL,
            created_at VARCHAR(32) NOT NULL,
            KEY email_verification_expiry (expires_at),
            CONSTRAINT email_verification_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    $pdo->beginTransaction();
    try {
        $pdo->exec('UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL');
        $markSetting = $pdo->prepare(
            'INSERT IGNORE INTO forum_settings (setting_key, setting_value) VALUES (?, ?)'
        );
        $markSetting->execute(['registration_verification_v1', gmdate('Y-m-d\TH:i:s\Z')]);
        $markSetting->execute(['registration_profile_fields_v1', gmdate('Y-m-d\TH:i:s\Z')]);
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }

    registration_upgrade_page(200, 'Обновление завершено. Теперь удалите upgrade-registration.php с хостинга.', false);
} catch (Throwable $error) {
    error_log('Forum registration upgrade failed: ' . $error->getMessage());
    registration_upgrade_page(500, 'Обновить регистрацию не удалось. Проверьте конфигурацию базы данных и журнал PHP.', false);
}
