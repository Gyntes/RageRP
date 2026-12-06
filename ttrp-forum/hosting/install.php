<?php
declare(strict_types=1);

function installer_page(int $status, string $message, bool $showForm): never
{
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    $escaped = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $form = $showForm ? '
      <form method="post">
        <label for="install-token">Одноразовый ключ установки</label>
        <input id="install-token" name="install_token" type="password" required autocomplete="off">
        <button type="submit">Установить таблицы и разделы</button>
      </form>' : '';
    echo '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
        . '<title>Установка форума TTRP-Тула</title><style>body{max-width:680px;margin:12vh auto;padding:24px;background:#121212;color:#e0e0e0;font:16px system-ui}input,button{display:block;width:100%;margin:12px 0;padding:12px}button{background:#e53935;color:#fff;border:0;cursor:pointer}.note{color:#aaa}</style>'
        . '<h1>Установка форума</h1><p>' . $escaped . '</p>' . $form
        . '<p class="note">После установки удалите файл install.php с хостинга.</p></html>';
    exit;
}

function installer_schema(PDO $pdo): void
{
    $statements = [
        "CREATE TABLE IF NOT EXISTS forum_settings (
            setting_key VARCHAR(64) NOT NULL PRIMARY KEY,
            setting_value VARCHAR(255) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS users (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(96) NOT NULL,
            username_key VARCHAR(96) NOT NULL,
            email VARCHAR(254) NOT NULL,
            email_hash CHAR(64) NOT NULL,
            email_verified_at VARCHAR(32) NULL,
            rules_accepted_at VARCHAR(32) NOT NULL,
            server_numbers VARCHAR(32) NULL,
            static_id VARCHAR(7) NULL,
            role ENUM('member','moderator','admin') NOT NULL DEFAULT 'member',
            is_banned TINYINT(1) NOT NULL DEFAULT 0,
            password_hash VARCHAR(255) NOT NULL,
            created_at VARCHAR(32) NOT NULL,
            UNIQUE KEY users_username_key (username_key),
            UNIQUE KEY users_email_hash (email_hash)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS sessions (
            token_hash CHAR(64) NOT NULL PRIMARY KEY,
            user_id BIGINT UNSIGNED NOT NULL,
            expires_at BIGINT NOT NULL,
            KEY sessions_user (user_id),
            KEY sessions_expiry (expires_at),
            CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS email_verification_tokens (
            user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
            token_hash CHAR(64) NOT NULL UNIQUE,
            expires_at BIGINT NOT NULL,
            created_at VARCHAR(32) NOT NULL,
            KEY email_verification_expiry (expires_at),
            CONSTRAINT email_verification_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS crime_forum_sections (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            slug VARCHAR(160) NOT NULL,
            name VARCHAR(240) NOT NULL,
            group_name VARCHAR(120) NOT NULL,
            parent_id BIGINT UNSIGNED NULL,
            server_number SMALLINT UNSIGNED NULL,
            sort_order INT NOT NULL,
            is_closed TINYINT(1) NOT NULL DEFAULT 0,
            UNIQUE KEY crime_sections_slug (slug),
            KEY crime_sections_parent_order (parent_id, sort_order),
            KEY crime_sections_server (server_number, sort_order),
            CONSTRAINT crime_sections_parent_fk FOREIGN KEY (parent_id) REFERENCES crime_forum_sections(id) ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS crime_forum_topics (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            section_id BIGINT UNSIGNED NOT NULL,
            title VARCHAR(100) NOT NULL,
            body TEXT NOT NULL,
            user_id BIGINT UNSIGNED NULL,
            author_name VARCHAR(96) NOT NULL,
            view_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
            created_at VARCHAR(32) NOT NULL,
            is_hidden TINYINT(1) NOT NULL DEFAULT 0,
            is_pinned TINYINT(1) NOT NULL DEFAULT 0,
            is_locked TINYINT(1) NOT NULL DEFAULT 0,
            KEY crime_topics_section_created (section_id, created_at),
            KEY crime_topics_visible (is_hidden, is_pinned, created_at),
            CONSTRAINT crime_topics_section_fk FOREIGN KEY (section_id) REFERENCES crime_forum_sections(id) ON DELETE RESTRICT,
            CONSTRAINT crime_topics_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS crime_forum_replies (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            topic_id BIGINT UNSIGNED NOT NULL,
            user_id BIGINT UNSIGNED NULL,
            author_name VARCHAR(96) NOT NULL,
            body TEXT NOT NULL,
            created_at VARCHAR(32) NOT NULL,
            is_hidden TINYINT(1) NOT NULL DEFAULT 0,
            KEY crime_replies_topic_created (topic_id, created_at),
            CONSTRAINT crime_replies_topic_fk FOREIGN KEY (topic_id) REFERENCES crime_forum_topics(id) ON DELETE CASCADE,
            CONSTRAINT crime_replies_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS crime_forum_announcements (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(100) NOT NULL,
            body TEXT NOT NULL,
            user_id BIGINT UNSIGNED NULL,
            created_at VARCHAR(32) NOT NULL,
            updated_at VARCHAR(32) NOT NULL,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            KEY crime_announcements_active (is_active, created_at),
            CONSTRAINT crime_announcements_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS crime_forum_admin_audit (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            actor_id BIGINT UNSIGNED NULL,
            action VARCHAR(64) NOT NULL,
            entity_type VARCHAR(32) NOT NULL,
            entity_id BIGINT UNSIGNED NULL,
            details LONGTEXT NOT NULL,
            created_at VARCHAR(32) NOT NULL,
            KEY crime_audit_created (created_at),
            CONSTRAINT crime_audit_actor_fk FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS forum_rate_limits (
            rate_key CHAR(64) NOT NULL PRIMARY KEY,
            window_started_at BIGINT NOT NULL,
            request_count INT UNSIGNED NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    ];

    foreach ($statements as $statement) {
        $pdo->exec($statement);
    }
}

function installer_slug(string $name): string
{
    $slug = preg_replace('/[^\p{L}\p{N}]+/u', '-', mb_strtolower($name, 'UTF-8'));
    $slug = trim((string)$slug, '-');
    return $slug === '' ? 'section' : $slug;
}

function installer_seed_sections(PDO $pdo, array $structure): void
{
    if ((int)$pdo->query('SELECT COUNT(*) FROM crime_forum_sections')->fetchColumn() > 0) {
        return;
    }

    $insert = $pdo->prepare(
        'INSERT INTO crime_forum_sections (slug, name, group_name, parent_id, server_number, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $insertNodes = function (array $nodes, string $groupName, ?int $serverNumber, ?int $parentId = null) use (&$insertNodes, $insert, $pdo): void {
        foreach (array_values($nodes) as $order => $node) {
            $name = (string)$node['name'];
            $slug = installer_slug($name) . '-' . bin2hex(random_bytes(4));
            $insert->execute([$slug, $name, $groupName, $parentId, $serverNumber, $order]);
            $id = (int)$pdo->lastInsertId();
            if (!empty($node['children'])) {
                $insertNodes($node['children'], $groupName, $serverNumber, $id);
            }
        }
    };

    foreach ($structure['groups'] as $group) {
        if (!empty($group['servers'])) {
            $serverGroup = $group['title'];
            foreach ($structure['servers'] as $server) {
                $insertNodes($structure['serverTemplate'], $serverGroup, (int)$server['number']);
            }
            continue;
        }
        $insertNodes($group['sections'] ?? [], (string)$group['title'], null);
    }
}

function installer_is_complete(PDO $pdo): bool
{
    try {
        return $pdo->query("SELECT setting_value FROM forum_settings WHERE setting_key = 'installed_at'")->fetchColumn() !== false;
    } catch (PDOException) {
        return false;
    }
}

function installer_database_is_empty(PDO $pdo): bool
{
    $knownTables = [
        'forum_settings',
        'users',
        'sessions',
        'email_verification_tokens',
        'crime_forum_sections',
        'crime_forum_topics',
        'crime_forum_replies',
        'crime_forum_announcements',
        'crime_forum_admin_audit',
        'forum_rate_limits',
    ];
    $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
    if (array_diff($tables, $knownTables) !== []) {
        return false;
    }
    foreach ($tables as $table) {
        if ((int)$pdo->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn() > 0) {
            return false;
        }
    }
    return true;
}

try {
    require_once __DIR__ . '/common.php';
    if (PHP_VERSION_ID < 80100 || !extension_loaded('mbstring') || !extension_loaded('pdo_mysql')) {
        installer_page(503, 'Нужны PHP 8.1+, расширения mbstring и pdo_mysql.', false);
    }
    $pdo = forum_db();
    if (installer_is_complete($pdo)) {
        installer_page(410, 'Форум уже установлен. Удалите install.php.', false);
    }
    if (!installer_database_is_empty($pdo)) {
        installer_page(409, 'Для установки нужна пустая MySQL-база без посторонних таблиц и данных.', false);
    }
    $installToken = (string)($forumConfig['install_token'] ?? '');
    if (strlen($installToken) < 32 || str_contains($installToken, 'CHANGE_ME')) {
        installer_page(503, 'Сначала задайте случайный install_token длиной не менее 32 символов в config.php.', false);
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        installer_page(200, 'Введите одноразовый ключ из config.php для создания таблиц и разделов.', true);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        installer_page(405, 'Метод не поддерживается.', false);
    }
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    $host = (string)($_SERVER['HTTP_HOST'] ?? '');
    $isHttps = !empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off';
    if (!forum_origin_matches_request($origin, $host, $isHttps)) {
        installer_page(403, 'Установка разрешена только с этого сайта.', false);
    }
    $submittedToken = (string)($_POST['install_token'] ?? '');
    if (!hash_equals($installToken, $submittedToken)) {
        installer_page(403, 'Ключ установки не подошёл.', true);
    }

    installer_schema($pdo);
    $pdo->beginTransaction();
    try {
        installer_seed_sections($pdo, forum_structure());
        $pdo->prepare("INSERT INTO forum_settings (setting_key, setting_value) VALUES ('installed_at', ?)")
            ->execute([gmdate('Y-m-d\TH:i:s\Z')]);
        $pdo->prepare("INSERT INTO forum_settings (setting_key, setting_value) VALUES ('registration_verification_v1', ?)")
            ->execute([gmdate('Y-m-d\TH:i:s\Z')]);
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
    installer_page(200, 'Форум установлен. Теперь удалите install.php и создайте первый аккаунт через регистрацию.', false);
} catch (Throwable $error) {
    error_log('Forum installer failed: ' . $error->getMessage());
    installer_page(500, 'Установку завершить не удалось. Проверьте конфигурацию базы данных и журнал PHP.', false);
}
