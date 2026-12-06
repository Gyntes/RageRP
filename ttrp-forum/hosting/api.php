<?php
declare(strict_types=1);

function api_require_text(mixed $value, string $label, int $minimum, int $maximum): string
{
    if (!is_string($value)) {
        throw new ForumHttpError(400, "Поле «{$label}» заполнено некорректно.");
    }
    $text = trim($value);
    $length = mb_strlen($text, 'UTF-8');
    if ($length < $minimum || $length > $maximum) {
        throw new ForumHttpError(400, "Поле «{$label}» должно содержать от {$minimum} до {$maximum} символов.");
    }
    return $text;
}

function api_request_body(): array
{
    if (!preg_match('/^application\/json(?:\s*;|$)/i', (string)($_SERVER['CONTENT_TYPE'] ?? ''))) {
        throw new ForumHttpError(415, 'Ожидается запрос в формате JSON.');
    }
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 16384) {
        throw new ForumHttpError(413, 'Тело запроса слишком большое.');
    }
    try {
        $body = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        throw new ForumHttpError(400, 'Не удалось прочитать данные запроса.');
    }
    if (!is_array($body)) {
        throw new ForumHttpError(400, 'Ожидается объект JSON.');
    }
    return $body;
}

function api_enforce_same_origin(): void
{
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    $hostHeader = (string)($_SERVER['HTTP_HOST'] ?? '');
    $isHttps = !empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off';
    if (!forum_origin_matches_request($origin, $hostHeader, $isHttps)) {
        throw new ForumHttpError(403, 'Запрос должен быть отправлен с сайта форума.');
    }
}

function api_current_user(PDO $pdo): ?array
{
    $token = (string)($_COOKIE['ttrp_session'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
        return null;
    }
    $query = $pdo->prepare(
        'SELECT users.id, users.username, users.role
         FROM sessions JOIN users ON users.id = sessions.user_id
         WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.is_banned = 0'
    );
    $query->execute([hash('sha256', $token), time()]);
    $user = $query->fetch();
    if (!$user) {
        return null;
    }
    $user['id'] = (int)$user['id'];
    return $user;
}

function api_require_user(PDO $pdo): array
{
    $user = api_current_user($pdo);
    if (!$user) {
        throw new ForumHttpError(401, 'Войдите в аккаунт, чтобы продолжить.');
    }
    return $user;
}

function api_require_role(PDO $pdo, array $roles): array
{
    $user = api_require_user($pdo);
    if (!in_array($user['role'], $roles, true)) {
        throw new ForumHttpError(403, 'Недостаточно прав для этого действия.');
    }
    return $user;
}

function api_limit_requests(PDO $pdo, string $name, int $maximum, int $windowSeconds, ?int $userId = null): void
{
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $key = hash('sha256', $ip . ':' . $name . ':' . (string)$userId);
    $now = time();
    $upsert = $pdo->prepare(
        'INSERT INTO forum_rate_limits (rate_key, window_started_at, request_count) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE
           request_count = IF(window_started_at + ? <= ?, 1, request_count + 1),
           window_started_at = IF(window_started_at + ? <= ?, ?, window_started_at)'
    );
    $upsert->execute([$key, $now, $windowSeconds, $now, $windowSeconds, $now, $now]);
    $query = $pdo->prepare('SELECT request_count FROM forum_rate_limits WHERE rate_key = ?');
    $query->execute([$key]);
    if ((int)$query->fetchColumn() > $maximum) {
        throw new ForumHttpError(429, 'Слишком много попыток. Попробуйте позже.');
    }
}

function api_issue_session(PDO $pdo, array $config, int $userId): void
{
    $token = bin2hex(random_bytes(32));
    $expiresAt = time() + 7 * 24 * 60 * 60;
    $pdo->prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        ->execute([hash('sha256', $token), $userId, $expiresAt]);
    $secure = (bool)($config['cookie_secure'] ?? true);
    setcookie('ttrp_session', $token, [
        'expires' => $expiresAt,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function api_timestamp(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

function api_registration_config(PDO $pdo, array $structure): array
{
    global $forumConfig;
    $siteKey = trim((string)($forumConfig['turnstile_site_key'] ?? ''));
    $secretKey = trim((string)($forumConfig['turnstile_secret_key'] ?? ''));
    $siteUrl = trim((string)($forumConfig['site_url'] ?? ''));
    $mailFrom = trim((string)($forumConfig['mail_from'] ?? ''));
    $verifiedColumn = $pdo->query("SHOW COLUMNS FROM users LIKE 'email_verified_at'")->fetch() !== false;
    $tokenTable = $pdo->query("SHOW TABLES LIKE 'email_verification_tokens'")->fetch() !== false;
    $migrationComplete = $pdo->query(
        "SELECT setting_value FROM forum_settings WHERE setting_key = 'registration_verification_v1'"
    )->fetchColumn() !== false;
    $enabled = $siteKey !== '' && !str_contains($siteKey, 'CHANGE_ME') &&
        $secretKey !== '' && !str_contains($secretKey, 'CHANGE_ME') &&
        filter_var($siteUrl, FILTER_VALIDATE_URL) !== false &&
        strtolower((string)parse_url($siteUrl, PHP_URL_SCHEME)) === 'https' &&
        filter_var($mailFrom, FILTER_VALIDATE_EMAIL) !== false &&
        function_exists('mail') && $verifiedColumn && $tokenTable && $migrationComplete;

    return [
        'enabled' => $enabled,
        'siteKey' => $siteKey,
        'servers' => $structure['servers'],
    ];
}

function api_verify_turnstile(string $token): void
{
    global $forumConfig;
    $secretKey = trim((string)($forumConfig['turnstile_secret_key'] ?? ''));
    if ($secretKey === '' || str_contains($secretKey, 'CHANGE_ME')) {
        throw new ForumHttpError(503, 'Регистрация временно недоступна: CAPTCHA ещё не настроена.');
    }

    $siteUrl = (string)($forumConfig['site_url'] ?? '');
    $expectedHost = strtolower((string)parse_url($siteUrl, PHP_URL_HOST));
    $requestBody = http_build_query([
        'secret' => $secretKey,
        'response' => $token,
        'remoteip' => (string)($_SERVER['REMOTE_ADDR'] ?? ''),
    ]);
    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
            'content' => $requestBody,
            'timeout' => 8,
            'ignore_errors' => true,
        ],
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
        ],
    ]);
    $response = @file_get_contents('https://challenges.cloudflare.com/turnstile/v0/siteverify', false, $context);
    if ($response === false) {
        error_log('Turnstile verification request failed.');
        throw new ForumHttpError(503, 'Не удалось проверить CAPTCHA. Попробуйте позже.');
    }

    $result = json_decode($response, true);
    $hostname = strtolower((string)($result['hostname'] ?? ''));
    if (!is_array($result) || ($result['success'] ?? false) !== true || $hostname !== $expectedHost) {
        throw new ForumHttpError(400, 'Проверка CAPTCHA не пройдена. Попробуйте ещё раз.');
    }
}

function api_send_verification_email(string $email, string $username, string $token): bool
{
    global $forumConfig;
    $siteUrl = rtrim((string)($forumConfig['site_url'] ?? ''), '/');
    $mailFrom = trim((string)($forumConfig['mail_from'] ?? ''));
    if ($siteUrl === '' || filter_var($mailFrom, FILTER_VALIDATE_EMAIL) === false) {
        throw new ForumHttpError(503, 'Отправка писем ещё не настроена.');
    }

    $verificationLink = $siteUrl . '/verify-email.html#token=' . rawurlencode($token);
    $subject = mb_encode_mimeheader('Подтвердите регистрацию на форуме TTRP-Тула', 'UTF-8');
    $body = "Здравствуйте, {$username}!\n\n"
        . "Чтобы подтвердить адрес электронной почты, откройте ссылку и нажмите кнопку подтверждения:\n"
        . "{$verificationLink}\n\n"
        . "Ссылка действует 24 часа. Если вы не регистрировались на форуме, проигнорируйте это письмо.\n";
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'From: ' . mb_encode_mimeheader('TTRP-Тула', 'UTF-8') . ' <' . $mailFrom . '>',
    ];

    return mail($email, $subject, $body, implode("\r\n", $headers));
}

function api_active_server_numbers(array $structure): array
{
    return array_map(static fn(array $server): int => (int)$server['number'], $structure['servers']);
}

function api_public_section(array $section): array
{
    return [
        'id' => $section['id'],
        'name' => $section['name'],
        'topic_count' => $section['topic_count'],
        'message_count' => $section['message_count'],
        'is_closed' => $section['is_closed'],
        'children' => array_map('api_public_section', $section['children']),
    ];
}

function api_flatten_sections(array $sections): array
{
    $flat = [];
    foreach ($sections as $section) {
        $flat[] = $section;
        $flat = array_merge($flat, api_flatten_sections($section['children']));
    }
    return $flat;
}

function api_crime_tree(PDO $pdo, array $structure): array
{
    $activeServers = api_active_server_numbers($structure);
    $serverPlaceholders = implode(',', array_fill(0, count($activeServers), '?'));
    $query = $pdo->prepare(
        "SELECT sections.id, sections.slug, sections.name, sections.group_name,
                sections.parent_id, sections.server_number, sections.sort_order, sections.is_closed,
                (SELECT COUNT(*) FROM crime_forum_topics topics
                 WHERE topics.section_id = sections.id AND topics.is_hidden = 0) AS topic_count,
                (SELECT COUNT(*) FROM crime_forum_replies replies
                 JOIN crime_forum_topics topics ON topics.id = replies.topic_id
                 WHERE topics.section_id = sections.id
                   AND topics.is_hidden = 0 AND replies.is_hidden = 0) AS reply_count
         FROM crime_forum_sections sections
         WHERE sections.server_number IS NULL OR sections.server_number IN ({$serverPlaceholders})
         ORDER BY sections.sort_order, sections.id"
    );
    $query->execute($activeServers);
    $childrenByParent = [];
    foreach ($query->fetchAll() as $row) {
        $row['id'] = (int)$row['id'];
        $row['parent_id'] = $row['parent_id'] === null ? null : (int)$row['parent_id'];
        $row['server_number'] = $row['server_number'] === null ? null : (int)$row['server_number'];
        $key = $row['parent_id'] === null ? 'root' : (string)$row['parent_id'];
        $childrenByParent[$key][] = $row;
    }

    $build = function (?int $parentId, bool $parentClosed = false) use (&$build, $childrenByParent): array {
        $key = $parentId === null ? 'root' : (string)$parentId;
        $result = [];
        foreach ($childrenByParent[$key] ?? [] as $row) {
            $closed = $parentClosed || (int)$row['is_closed'] === 1;
            $children = $build($row['id'], $closed);
            $childTopics = array_sum(array_column($children, 'topic_count'));
            $childReplies = array_sum(array_column($children, 'reply_count'));
            $ownTopics = (int)$row['topic_count'];
            $ownReplies = (int)$row['reply_count'];
            $result[] = [
                'dbId' => $row['id'],
                'id' => $row['slug'],
                'name' => $row['name'],
                'group_name' => $row['group_name'],
                'server_number' => $row['server_number'],
                'topic_count' => $ownTopics + $childTopics,
                'reply_count' => $ownReplies + $childReplies,
                'message_count' => $ownTopics + $ownReplies +
                    array_sum(array_column($children, 'message_count')),
                'is_closed' => $closed,
                'children' => $children,
            ];
        }
        return $result;
    };

    return $build(null);
}

function api_topic_rows(PDO $pdo, array $sectionIds, int $limit): array
{
    if ($sectionIds === []) {
        return [];
    }
    $placeholders = implode(',', array_fill(0, count($sectionIds), '?'));
    $query = $pdo->prepare(
        "SELECT topics.id, topics.title, topics.created_at, topics.view_count,
                sections.slug AS section_slug, sections.name AS section_name,
                sections.group_name, sections.server_number,
                COALESCE(users.username, topics.author_name) AS author_name,
                COALESCE(
                  (SELECT COALESCE(reply_users.username, replies.author_name)
                   FROM crime_forum_replies replies
                   LEFT JOIN users AS reply_users ON reply_users.id = replies.user_id
                   WHERE replies.topic_id = topics.id AND replies.is_hidden = 0
                   ORDER BY replies.created_at DESC, replies.id DESC LIMIT 1),
                  COALESCE(users.username, topics.author_name)
                ) AS last_activity_author,
                (SELECT COUNT(*) FROM crime_forum_replies replies
                 WHERE replies.topic_id = topics.id AND replies.is_hidden = 0) AS reply_count,
                COALESCE(
                  (SELECT replies.created_at FROM crime_forum_replies replies
                   WHERE replies.topic_id = topics.id AND replies.is_hidden = 0
                   ORDER BY replies.created_at DESC, replies.id DESC LIMIT 1),
                  topics.created_at
                ) AS last_activity_at
         FROM crime_forum_topics topics
         JOIN crime_forum_sections sections ON sections.id = topics.section_id
         LEFT JOIN users ON users.id = topics.user_id
         WHERE topics.section_id IN ({$placeholders}) AND topics.is_hidden = 0
         ORDER BY topics.is_pinned DESC, last_activity_at DESC, topics.id DESC
         LIMIT {$limit}"
    );
    $query->execute($sectionIds);
    return array_map(static function (array $row): array {
        foreach (['id', 'view_count', 'reply_count'] as $field) {
            $row[$field] = (int)$row[$field];
        }
        $row['server_number'] = $row['server_number'] === null ? null : (int)$row['server_number'];
        return $row;
    }, $query->fetchAll());
}

function api_find_section(array $sections, string $slug): ?array
{
    foreach ($sections as $section) {
        if ($section['id'] === $slug) {
            return $section;
        }
        $nested = api_find_section($section['children'], $slug);
        if ($nested !== null) {
            return $nested;
        }
    }
    return null;
}

function api_get_announcements(PDO $pdo): array
{
    return $pdo->query(
        "SELECT announcements.id, announcements.title, announcements.body, announcements.created_at,
                users.username AS author_name
         FROM crime_forum_announcements announcements
         LEFT JOIN users ON users.id = announcements.user_id
         WHERE announcements.is_active = 1
         ORDER BY announcements.created_at DESC, announcements.id DESC
         LIMIT 5"
    )->fetchAll();
}

function api_crime_overview(PDO $pdo, array $structure): array
{
    $tree = api_crime_tree($pdo, $structure);
    $groups = [];
    foreach ($structure['groups'] as $group) {
        if (!empty($group['servers'])) {
            $servers = [];
            foreach ($structure['servers'] as $server) {
                $number = (int)$server['number'];
                $sections = array_values(array_filter(
                    $tree,
                    static fn(array $section): bool => $section['server_number'] === $number
                ));
                $servers[] = [
                    ...$server,
                    'sections' => array_map('api_public_section', $sections),
                    'topic_count' => array_sum(array_column($sections, 'topic_count')),
                    'message_count' => array_sum(array_column($sections, 'message_count')),
                ];
            }
            $groups[] = ['title' => $group['title'], 'servers' => $servers];
            continue;
        }
        $sections = array_values(array_filter(
            $tree,
            static fn(array $section): bool => $section['group_name'] === $group['title'] && $section['server_number'] === null
        ));
        $groups[] = [
            'title' => $group['title'],
            'sections' => array_map('api_public_section', $sections),
            'topic_count' => array_sum(array_column($sections, 'topic_count')),
            'message_count' => array_sum(array_column($sections, 'message_count')),
        ];
    }

    $allSections = api_flatten_sections($tree);
    $sectionIds = array_column($allSections, 'dbId');
    $placeholders = implode(',', array_fill(0, count($sectionIds), '?'));
    $statsQuery = $pdo->prepare(
        "SELECT COUNT(DISTINCT CASE WHEN topics.is_hidden = 0 THEN topics.id END) AS topics,
                COUNT(CASE WHEN topics.is_hidden = 0 AND replies.is_hidden = 0 THEN replies.id END) AS replies
         FROM crime_forum_topics topics
         LEFT JOIN crime_forum_replies replies ON replies.topic_id = topics.id
         WHERE topics.section_id IN ({$placeholders})"
    );
    $statsQuery->execute($sectionIds);
    $stats = $statsQuery->fetch();
    $stats['topics'] = (int)$stats['topics'];
    $stats['replies'] = (int)$stats['replies'];
    $stats['members'] = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();

    return [
        'groups' => $groups,
        'latest' => api_topic_rows($pdo, $sectionIds, 4),
        'stats' => $stats,
        'announcements' => api_get_announcements($pdo),
    ];
}

function api_crime_section_page(PDO $pdo, array $structure, string $slug): array
{
    $tree = api_crime_tree($pdo, $structure);
    $section = api_find_section($tree, $slug);
    if ($section === null) {
        throw new ForumHttpError(404, 'Раздел не найден.');
    }
    $descendants = api_flatten_sections([$section]);
    $ids = array_column($descendants, 'dbId');
    $serverGroup = null;
    foreach ($structure['groups'] as $group) {
        if (!empty($group['servers'])) {
            $serverGroup = $group['title'];
            break;
        }
    }
    $details = $section;
    unset($details['dbId'], $details['children']);
    if ($details['server_number'] !== null) {
        $details['group_name'] = $serverGroup;
    }
    return [
        'section' => $details,
        'sections' => array_map('api_public_section', $section['children']),
        'topics' => api_topic_rows($pdo, $ids, 30),
    ];
}

function api_crime_server_page(PDO $pdo, array $structure, int $serverNumber): array
{
    $server = null;
    foreach ($structure['servers'] as $candidate) {
        if ((int)$candidate['number'] === $serverNumber) {
            $server = $candidate;
            break;
        }
    }
    if ($server === null) {
        throw new ForumHttpError(400, 'Неизвестный игровой сервер.');
    }
    $sections = array_values(array_filter(
        api_crime_tree($pdo, $structure),
        static fn(array $section): bool => $section['server_number'] === $serverNumber
    ));
    $allSections = api_flatten_sections($sections);
    $ids = array_column($allSections, 'dbId');
    return [
        'server' => [
            ...$server,
            'topic_count' => array_sum(array_column($sections, 'topic_count')),
            'message_count' => array_sum(array_column($sections, 'message_count')),
        ],
        'sections' => array_map('api_public_section', $sections),
        'topics' => api_topic_rows($pdo, $ids, 30),
    ];
}

function api_is_section_closed(PDO $pdo, int $sectionId): bool
{
    $query = $pdo->prepare('SELECT id, parent_id, is_closed FROM crime_forum_sections WHERE id = ?');
    $visited = [];
    while ($sectionId > 0) {
        if (isset($visited[$sectionId])) {
            throw new RuntimeException('Section parent cycle detected.');
        }
        $visited[$sectionId] = true;
        $query->execute([$sectionId]);
        $row = $query->fetch();
        if (!$row) {
            return false;
        }
        if ((int)$row['is_closed'] === 1) {
            return true;
        }
        $sectionId = $row['parent_id'] === null ? 0 : (int)$row['parent_id'];
    }
    return false;
}

function api_get_topic(PDO $pdo, array $structure, int $topicId, bool $incrementViews = false): array
{
    if ($topicId < 1) {
        throw new ForumHttpError(404, 'Тема не найдена.');
    }
    $query = $pdo->prepare(
        'SELECT sections.id AS section_db_id, sections.server_number
         FROM crime_forum_topics topics
         JOIN crime_forum_sections sections ON sections.id = topics.section_id
         WHERE topics.id = ? AND topics.is_hidden = 0'
    );
    $query->execute([$topicId]);
    $section = $query->fetch();
    $activeServers = api_active_server_numbers($structure);
    if (!$section || ($section['server_number'] !== null && !in_array((int)$section['server_number'], $activeServers, true))) {
        throw new ForumHttpError(404, 'Тема не найдена.');
    }
    if ($incrementViews) {
        $pdo->prepare('UPDATE crime_forum_topics SET view_count = view_count + 1 WHERE id = ?')->execute([$topicId]);
    }

    $query = $pdo->prepare(
        'SELECT topics.id, topics.title, topics.body, topics.created_at, topics.view_count,
                topics.is_locked, topics.section_id,
                sections.slug AS section_slug, sections.name AS section_name,
                sections.group_name, sections.server_number,
                COALESCE(users.username, topics.author_name) AS author_name
         FROM crime_forum_topics topics
         JOIN crime_forum_sections sections ON sections.id = topics.section_id
         LEFT JOIN users ON users.id = topics.user_id
         WHERE topics.id = ? AND topics.is_hidden = 0'
    );
    $query->execute([$topicId]);
    $topic = $query->fetch();
    if (!$topic) {
        throw new ForumHttpError(404, 'Тема не найдена.');
    }
    $replyQuery = $pdo->prepare(
        'SELECT replies.id, replies.body, replies.created_at,
                COALESCE(users.username, replies.author_name) AS author_name
         FROM crime_forum_replies replies
         LEFT JOIN users ON users.id = replies.user_id
         WHERE replies.topic_id = ? AND replies.is_hidden = 0
         ORDER BY replies.created_at, replies.id'
    );
    $replyQuery->execute([$topicId]);
    $replies = array_map(static function (array $reply): array {
        $reply['id'] = (int)$reply['id'];
        return $reply;
    }, $replyQuery->fetchAll());
    $serverGroup = null;
    foreach ($structure['groups'] as $group) {
        if (!empty($group['servers'])) {
            $serverGroup = $group['title'];
            break;
        }
    }
    $topic['id'] = (int)$topic['id'];
    $topic['view_count'] = (int)$topic['view_count'];
    $topic['section_id'] = (int)$topic['section_id'];
    $topic['is_locked'] = (bool)$topic['is_locked'];
    $topic['section_is_closed'] = api_is_section_closed($pdo, $topic['section_id']);
    $topic['server_number'] = $topic['server_number'] === null ? null : (int)$topic['server_number'];
    if ($topic['server_number'] !== null) {
        $topic['group_name'] = $serverGroup;
    }
    $topic['replies'] = $replies;
    return $topic;
}

function api_active_sections_sql(array $activeServers): array
{
    return [
        'sql' => 'server_number IS NULL OR server_number IN (' . implode(',', array_fill(0, count($activeServers), '?')) . ')',
        'parameters' => $activeServers,
    ];
}

function api_admin_overview(PDO $pdo, array $structure, array $user): array
{
    $activeServers = api_active_server_numbers($structure);
    $active = api_active_sections_sql($activeServers);
    $topicsQuery = $pdo->prepare(
        "SELECT topics.id, topics.title, topics.is_hidden, topics.is_pinned, topics.is_locked,
                topics.created_at, sections.name AS section_name,
                (SELECT COUNT(*) FROM crime_forum_replies replies
                 WHERE replies.topic_id = topics.id AND replies.is_hidden = 0) AS reply_count
         FROM crime_forum_topics topics
         JOIN crime_forum_sections sections ON sections.id = topics.section_id
         WHERE sections.{$active['sql']}
         ORDER BY topics.created_at DESC, topics.id DESC LIMIT 100"
    );
    $topicsQuery->execute($active['parameters']);
    $topics = array_map(static function (array $topic): array {
        foreach (['id', 'reply_count'] as $field) {
            $topic[$field] = (int)$topic[$field];
        }
        foreach (['is_hidden', 'is_pinned', 'is_locked'] as $field) {
            $topic[$field] = (bool)$topic[$field];
        }
        return $topic;
    }, $topicsQuery->fetchAll());

    $repliesQuery = $pdo->prepare(
        "SELECT replies.id, replies.topic_id, replies.body, replies.author_name,
                replies.is_hidden, replies.created_at, topics.title AS topic_title
         FROM crime_forum_replies replies
         JOIN crime_forum_topics topics ON topics.id = replies.topic_id
         JOIN crime_forum_sections sections ON sections.id = topics.section_id
         WHERE sections.{$active['sql']}
         ORDER BY replies.created_at DESC, replies.id DESC LIMIT 100"
    );
    $repliesQuery->execute($active['parameters']);
    $replies = array_map(static function (array $reply): array {
        $reply['id'] = (int)$reply['id'];
        $reply['topic_id'] = (int)$reply['topic_id'];
        $reply['is_hidden'] = (bool)$reply['is_hidden'];
        return $reply;
    }, $repliesQuery->fetchAll());
    $result = ['topics' => $topics, 'replies' => $replies];

    if ($user['role'] === 'admin') {
        $result['users'] = array_map(static function (array $account): array {
            $account['id'] = (int)$account['id'];
            $account['is_banned'] = (bool)$account['is_banned'];
            return $account;
        }, $pdo->query(
            'SELECT id, username, role, is_banned, created_at FROM users ORDER BY created_at DESC, id DESC LIMIT 200'
        )->fetchAll());
        $sectionsQuery = $pdo->prepare(
            "SELECT id, slug, name, group_name, parent_id, server_number, sort_order, is_closed
             FROM crime_forum_sections WHERE {$active['sql']}
             ORDER BY group_name, server_number, sort_order, id"
        );
        $sectionsQuery->execute($active['parameters']);
        $result['sections'] = array_map(static function (array $section): array {
            $section['id'] = (int)$section['id'];
            $section['parent_id'] = $section['parent_id'] === null ? null : (int)$section['parent_id'];
            $section['server_number'] = $section['server_number'] === null ? null : (int)$section['server_number'];
            $section['sort_order'] = (int)$section['sort_order'];
            $section['is_closed'] = (bool)$section['is_closed'];
            return $section;
        }, $sectionsQuery->fetchAll());
        $result['groups'] = array_map(static function (array $group) use ($structure): array {
            return [
                'title' => $group['title'],
                'servers' => !empty($group['servers']) ? $structure['servers'] : [],
            ];
        }, $structure['groups']);
        $result['announcements'] = array_map(static function (array $announcement): array {
            $announcement['id'] = (int)$announcement['id'];
            $announcement['is_active'] = (bool)$announcement['is_active'];
            return $announcement;
        }, $pdo->query(
            'SELECT announcements.id, announcements.title, announcements.body, announcements.is_active,
                    announcements.created_at, announcements.updated_at, users.username AS author_name
             FROM crime_forum_announcements announcements
             LEFT JOIN users ON users.id = announcements.user_id
             ORDER BY announcements.created_at DESC, announcements.id DESC LIMIT 100'
        )->fetchAll());
        $result['audit'] = array_map(static function (array $entry): array {
            $entry['id'] = (int)$entry['id'];
            $entry['entity_id'] = $entry['entity_id'] === null ? null : (int)$entry['entity_id'];
            $entry['details'] = json_decode($entry['details'], true, 512, JSON_THROW_ON_ERROR);
            return $entry;
        }, $pdo->query(
            'SELECT audit.id, audit.action, audit.entity_type, audit.entity_id, audit.details,
                    audit.created_at, users.username AS actor_name
             FROM crime_forum_admin_audit audit
             LEFT JOIN users ON users.id = audit.actor_id
             ORDER BY audit.id DESC LIMIT 100'
        )->fetchAll());
    }
    return $result;
}

function api_record_admin_action(PDO $pdo, int $actorId, string $action, string $entityType, ?int $entityId, array $details = []): void
{
    $query = $pdo->prepare(
        'INSERT INTO crime_forum_admin_audit (actor_id, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $query->execute([
        $actorId,
        $action,
        $entityType,
        $entityId,
        json_encode($details, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
        api_timestamp(),
    ]);
}

function api_transaction(PDO $pdo, callable $operation): mixed
{
    $pdo->beginTransaction();
    try {
        $result = $operation();
        $pdo->commit();
        return $result;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function api_get_active_section(PDO $pdo, array $structure, int $sectionId): array
{
    $query = $pdo->prepare('SELECT id, group_name, server_number FROM crime_forum_sections WHERE id = ?');
    $query->execute([$sectionId]);
    $section = $query->fetch();
    $activeServers = api_active_server_numbers($structure);
    if (!$section || ($section['server_number'] !== null && !in_array((int)$section['server_number'], $activeServers, true))) {
        throw new ForumHttpError(404, 'Раздел не найден.');
    }
    $section['id'] = (int)$section['id'];
    $section['server_number'] = $section['server_number'] === null ? null : (int)$section['server_number'];
    return $section;
}

function api_section_slug_part(string $name): string
{
    $part = preg_replace('/[^\p{L}\p{N}]+/u', '-', mb_strtolower($name, 'UTF-8'));
    $part = trim((string)$part, '-');
    return $part === '' ? 'section' : $part;
}

function api_create_section(PDO $pdo, array $structure, array $body): array
{
    $name = api_require_text($body['name'] ?? null, 'название раздела', 2, 80);
    $parentId = null;
    $serverNumber = null;
    if (isset($body['parent_id']) && $body['parent_id'] !== '' && $body['parent_id'] !== null) {
        $parentId = filter_var($body['parent_id'], FILTER_VALIDATE_INT);
        if ($parentId === false || $parentId < 1) {
            throw new ForumHttpError(400, 'Выберите корректный родительский раздел.');
        }
        $parent = api_get_active_section($pdo, $structure, $parentId);
        $groupName = $parent['group_name'];
        $serverNumber = $parent['server_number'];
    } else {
        $groupName = api_require_text($body['group_name'] ?? null, 'группу разделов', 2, 100);
        $group = null;
        foreach ($structure['groups'] as $candidate) {
            if ($candidate['title'] === $groupName) {
                $group = $candidate;
                break;
            }
        }
        if ($group === null) {
            throw new ForumHttpError(400, 'Выберите существующую группу разделов.');
        }
        if (!empty($group['servers'])) {
            $serverNumber = filter_var($body['server_number'] ?? null, FILTER_VALIDATE_INT);
            if ($serverNumber === false || !in_array($serverNumber, api_active_server_numbers($structure), true)) {
                throw new ForumHttpError(400, 'Выберите существующий игровой сервер.');
            }
        }
    }
    $slug = api_section_slug_part($name) . '-' . bin2hex(random_bytes(4));
    $sort = $pdo->prepare(
        'SELECT COALESCE(MAX(sort_order), -1) + 1 FROM crime_forum_sections
         WHERE parent_id <=> ? AND group_name = ? AND server_number <=> ?'
    );
    $sort->execute([$parentId, $groupName, $serverNumber]);
    $sortOrder = (int)$sort->fetchColumn();
    $insert = $pdo->prepare(
        'INSERT INTO crime_forum_sections (slug, name, group_name, parent_id, server_number, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $insert->execute([$slug, $name, $groupName, $parentId, $serverNumber, $sortOrder]);
    return ['id' => (int)$pdo->lastInsertId(), 'slug' => $slug, 'name' => $name];
}

function api_admin_topic(PDO $pdo, array $structure, int $topicId): array
{
    $query = $pdo->prepare(
        'SELECT topics.id, topics.title, sections.server_number
         FROM crime_forum_topics topics JOIN crime_forum_sections sections ON sections.id = topics.section_id
         WHERE topics.id = ?'
    );
    $query->execute([$topicId]);
    $topic = $query->fetch();
    if (!$topic || ($topic['server_number'] !== null && !in_array((int)$topic['server_number'], api_active_server_numbers($structure), true))) {
        throw new ForumHttpError(404, 'Тема не найдена.');
    }
    return $topic;
}

function api_admin_reply(PDO $pdo, array $structure, int $replyId): array
{
    $query = $pdo->prepare(
        'SELECT replies.id, replies.topic_id, sections.server_number
         FROM crime_forum_replies replies
         JOIN crime_forum_topics topics ON topics.id = replies.topic_id
         JOIN crime_forum_sections sections ON sections.id = topics.section_id
         WHERE replies.id = ?'
    );
    $query->execute([$replyId]);
    $reply = $query->fetch();
    if (!$reply || ($reply['server_number'] !== null && !in_array((int)$reply['server_number'], api_active_server_numbers($structure), true))) {
        throw new ForumHttpError(404, 'Ответ не найден.');
    }
    $reply['topic_id'] = (int)$reply['topic_id'];
    return $reply;
}

function api_admin_dispatch(PDO $pdo, array $structure, string $route, array $user): bool
{
    if ($route === '/api/crime-forum/admin' && $_SERVER['REQUEST_METHOD'] === 'GET') {
        api_require_role($pdo, ['admin', 'moderator']);
        forum_json_response(200, api_admin_overview($pdo, $structure, $user));
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !str_starts_with($route, '/api/crime-forum/admin/')) {
        return false;
    }

    $user = api_require_role($pdo, ['admin', 'moderator']);
    api_limit_requests($pdo, 'admin', 120, 600, $user['id']);
    $body = api_request_body();

    if (preg_match('#^/api/crime-forum/admin/topics/(\d+)$#', $route, $match)) {
        $topicId = (int)$match[1];
        $actions = [
            'hide' => ['UPDATE crime_forum_topics SET is_hidden = 1 WHERE id = ?', 'topic.hidden'],
            'show' => ['UPDATE crime_forum_topics SET is_hidden = 0 WHERE id = ?', 'topic.restored'],
            'pin' => ['UPDATE crime_forum_topics SET is_pinned = 1 WHERE id = ?', 'topic.pinned'],
            'unpin' => ['UPDATE crime_forum_topics SET is_pinned = 0 WHERE id = ?', 'topic.unpinned'],
            'lock' => ['UPDATE crime_forum_topics SET is_locked = 1 WHERE id = ?', 'topic.locked'],
            'unlock' => ['UPDATE crime_forum_topics SET is_locked = 0 WHERE id = ?', 'topic.unlocked'],
        ];
        api_transaction($pdo, static function () use ($pdo, $structure, $topicId, $body, $actions, $user): void {
            $topic = api_admin_topic($pdo, $structure, $topicId);
            if (($body['action'] ?? null) === 'delete') {
                $pdo->prepare('DELETE FROM crime_forum_topics WHERE id = ?')->execute([$topicId]);
                api_record_admin_action($pdo, $user['id'], 'topic.deleted', 'topic', $topicId, ['title' => $topic['title']]);
                return;
            }
            $action = $body['action'] ?? '';
            if (!isset($actions[$action])) {
                throw new ForumHttpError(400, 'Неизвестное действие с темой.');
            }
            $pdo->prepare($actions[$action][0])->execute([$topicId]);
            api_record_admin_action($pdo, $user['id'], $actions[$action][1], 'topic', $topicId);
        });
        forum_json_response(200, api_admin_overview($pdo, $structure, $user));
    }

    if (preg_match('#^/api/crime-forum/admin/replies/(\d+)$#', $route, $match)) {
        $replyId = (int)$match[1];
        api_transaction($pdo, static function () use ($pdo, $structure, $replyId, $body, $user): void {
            $reply = api_admin_reply($pdo, $structure, $replyId);
            $action = $body['action'] ?? '';
            if ($action === 'delete') {
                $pdo->prepare('DELETE FROM crime_forum_replies WHERE id = ?')->execute([$replyId]);
                api_record_admin_action($pdo, $user['id'], 'reply.deleted', 'reply', $replyId, ['topicId' => $reply['topic_id']]);
                return;
            }
            if ($action !== 'hide' && $action !== 'show') {
                throw new ForumHttpError(400, 'Неизвестное действие с ответом.');
            }
            $pdo->prepare('UPDATE crime_forum_replies SET is_hidden = ? WHERE id = ?')
                ->execute([$action === 'hide' ? 1 : 0, $replyId]);
            api_record_admin_action(
                $pdo,
                $user['id'],
                $action === 'hide' ? 'reply.hidden' : 'reply.restored',
                'reply',
                $replyId,
                ['topicId' => $reply['topic_id']]
            );
        });
        forum_json_response(200, api_admin_overview($pdo, $structure, $user));
    }

    if (preg_match('#^/api/crime-forum/admin/users/(\d+)$#', $route, $match)) {
        api_require_role($pdo, ['admin']);
        $targetId = (int)$match[1];
        if ($targetId < 1 || $targetId === $user['id'] ||
            !in_array($body['role'] ?? null, ['member', 'moderator', 'admin'], true) ||
            !is_bool($body['is_banned'] ?? null)) {
            throw new ForumHttpError(400, 'Укажите допустимую роль и статус блокировки.');
        }
        api_transaction($pdo, static function () use ($pdo, $user, $targetId, $body): void {
            $query = $pdo->prepare('SELECT id, username, role, is_banned FROM users WHERE id = ? FOR UPDATE');
            $query->execute([$targetId]);
            $target = $query->fetch();
            if (!$target) {
                throw new ForumHttpError(404, 'Пользователь не найден.');
            }
            if ($target['role'] === 'admin' && ($body['role'] !== 'admin' || $body['is_banned'])) {
                $pdo->query("SELECT id FROM users WHERE role = 'admin' AND is_banned = 0 FOR UPDATE")->fetchAll();
                if ((int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_banned = 0")->fetchColumn() <= 1) {
                    throw new ForumHttpError(409, 'Нельзя заблокировать или понизить последнего активного администратора.');
                }
            }
            $pdo->prepare('UPDATE users SET role = ?, is_banned = ? WHERE id = ?')
                ->execute([$body['role'], $body['is_banned'] ? 1 : 0, $targetId]);
            if ($body['is_banned']) {
                $pdo->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$targetId]);
            }
            api_record_admin_action($pdo, $user['id'], 'user.updated', 'user', $targetId, [
                'role' => $body['role'],
                'isBanned' => $body['is_banned'],
            ]);
        });
        forum_json_response(200, api_admin_overview($pdo, $structure, $user));
    }

    if ($route === '/api/crime-forum/admin/sections') {
        api_require_role($pdo, ['admin']);
        $section = api_transaction($pdo, static function () use ($pdo, $structure, $body, $user): array {
            $created = api_create_section($pdo, $structure, $body);
            api_record_admin_action($pdo, $user['id'], 'section.created', 'section', $created['id'], ['name' => $created['name']]);
            return $created;
        });
        forum_json_response(201, ['section' => $section, ...api_admin_overview($pdo, $structure, $user)]);
    }

    if (preg_match('#^/api/crime-forum/admin/sections/(\d+)$#', $route, $match)) {
        api_require_role($pdo, ['admin']);
        $sectionId = (int)$match[1];
        $name = api_require_text($body['name'] ?? null, 'название раздела', 2, 80);
        if (!is_bool($body['is_closed'] ?? null)) {
            throw new ForumHttpError(400, 'Укажите состояние раздела.');
        }
        api_transaction($pdo, static function () use ($pdo, $structure, $sectionId, $name, $body, $user): void {
            api_get_active_section($pdo, $structure, $sectionId);
            $pdo->prepare('UPDATE crime_forum_sections SET name = ?, is_closed = ? WHERE id = ?')
                ->execute([$name, $body['is_closed'] ? 1 : 0, $sectionId]);
            api_record_admin_action($pdo, $user['id'], 'section.updated', 'section', $sectionId, [
                'name' => $name,
                'isClosed' => $body['is_closed'],
            ]);
        });
        forum_json_response(200, api_admin_overview($pdo, $structure, $user));
    }

    if ($route === '/api/crime-forum/admin/announcements') {
        api_require_role($pdo, ['admin']);
        $title = api_require_text($body['title'] ?? null, 'заголовок объявления', 4, 100);
        $text = api_require_text($body['body'] ?? null, 'текст объявления', 2, 4000);
        $announcement = api_transaction($pdo, static function () use ($pdo, $user, $title, $text): array {
            $now = api_timestamp();
            $pdo->prepare(
                'INSERT INTO crime_forum_announcements (title, body, user_id, created_at, updated_at, is_active)
                 VALUES (?, ?, ?, ?, ?, 1)'
            )->execute([$title, $text, $user['id'], $now, $now]);
            $id = (int)$pdo->lastInsertId();
            api_record_admin_action($pdo, $user['id'], 'announcement.created', 'announcement', $id, ['title' => $title]);
            return ['id' => $id, 'title' => $title, 'body' => $text, 'created_at' => $now, 'author_name' => $user['username']];
        });
        forum_json_response(201, ['announcement' => $announcement, ...api_admin_overview($pdo, $structure, $user)]);
    }

    if (preg_match('#^/api/crime-forum/admin/announcements/(\d+)$#', $route, $match)) {
        api_require_role($pdo, ['admin']);
        $announcementId = (int)$match[1];
        $title = api_require_text($body['title'] ?? null, 'заголовок объявления', 4, 100);
        $text = api_require_text($body['body'] ?? null, 'текст объявления', 2, 4000);
        if (!is_bool($body['is_active'] ?? null)) {
            throw new ForumHttpError(400, 'Укажите состояние объявления.');
        }
        api_transaction($pdo, static function () use ($pdo, $user, $announcementId, $title, $text, $body): void {
            $check = $pdo->prepare('SELECT id FROM crime_forum_announcements WHERE id = ?');
            $check->execute([$announcementId]);
            if (!$check->fetch()) {
                throw new ForumHttpError(404, 'Объявление не найдено.');
            }
            $pdo->prepare(
                'UPDATE crime_forum_announcements
                 SET title = ?, body = ?, is_active = ?, updated_at = ? WHERE id = ?'
            )->execute([$title, $text, $body['is_active'] ? 1 : 0, api_timestamp(), $announcementId]);
            api_record_admin_action($pdo, $user['id'], 'announcement.updated', 'announcement', $announcementId, [
                'title' => $title,
                'isActive' => $body['is_active'],
            ]);
        });
        forum_json_response(200, api_admin_overview($pdo, $structure, $user));
    }
    throw new ForumHttpError(404, 'Маршрут не найден.');
}

function api_dispatch(PDO $pdo, array $structure): void
{
    $route = parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/';
    $method = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if ($method === 'POST') {
        api_enforce_same_origin();
    }

    if (api_admin_dispatch($pdo, $structure, $route, api_current_user($pdo) ?? [])) {
        return;
    }

    if ($method === 'GET' && $route === '/api/crime-forum') {
        forum_json_response(200, api_crime_overview($pdo, $structure));
    }
    if ($method === 'GET' && $route === '/api/crime-forum/section') {
        $slug = api_require_text($_GET['slug'] ?? null, 'раздел', 3, 512);
        forum_json_response(200, api_crime_section_page($pdo, $structure, $slug));
    }
    if ($method === 'GET' && $route === '/api/crime-forum/server') {
        $number = filter_var($_GET['number'] ?? null, FILTER_VALIDATE_INT);
        forum_json_response(200, api_crime_server_page($pdo, $structure, $number === false ? 0 : $number));
    }
    if ($method === 'GET' && preg_match('#^/api/crime-forum/topics/(\d+)$#', $route, $match)) {
        forum_json_response(200, api_get_topic($pdo, $structure, (int)$match[1], true));
    }
    if ($method === 'GET' && $route === '/api/auth/registration-config') {
        forum_json_response(200, api_registration_config($pdo, $structure));
    }
    if ($method === 'GET' && $route === '/api/auth/me') {
        forum_json_response(200, ['user' => api_current_user($pdo)]);
    }
    if ($method === 'POST' && $route === '/api/auth/register') {
        api_limit_requests($pdo, 'register', 8, 900);
        $body = api_request_body();
        $registrationConfig = api_registration_config($pdo, $structure);
        if (!$registrationConfig['enabled']) {
            throw new ForumHttpError(503, 'Регистрация временно недоступна: настройка CAPTCHA, почты или базы не завершена.');
        }
        $captchaToken = api_require_text($body['turnstileToken'] ?? null, 'CAPTCHA', 1, 2048);
        api_verify_turnstile($captchaToken);
        $username = api_require_text($body['username'] ?? null, 'имя пользователя', 3, 24);
        if (!preg_match('/^[\p{L}\p{N} -]+$/u', $username) ||
            preg_match('/^\s|\s$/u', $username) ||
            preg_match('/\s{2}/u', $username)) {
            throw new ForumHttpError(400, 'Используйте буквы, цифры, пробелы или дефис.');
        }
        if (!is_array($body['servers'] ?? null) ||
            count($body['servers']) < 1 ||
            count(array_unique($body['servers'])) !== count($body['servers'])) {
            throw new ForumHttpError(400, 'Выберите хотя бы один сервер.');
        }
        $servers = [];
        foreach ($body['servers'] as $server) {
            if (!is_int($server) && !(is_string($server) && ctype_digit($server))) {
                throw new ForumHttpError(400, 'Выберите корректные игровые серверы.');
            }
            $serverNumber = (int)$server;
            if (!in_array($serverNumber, api_active_server_numbers($structure), true)) {
                throw new ForumHttpError(400, 'Выберите корректные игровые серверы.');
            }
            $servers[] = $serverNumber;
        }
        sort($servers, SORT_NUMERIC);
        $staticId = api_require_text($body['staticId'] ?? null, 'статический ID', 7, 7);
        if (!preg_match('/^\d{3}-\d{3}$/', $staticId)) {
            throw new ForumHttpError(400, 'Введите статический ID в формате 123-456.');
        }
        $email = api_require_text($body['email'] ?? null, 'электронную почту', 6, 254);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ForumHttpError(400, 'Введите корректный адрес электронной почты.');
        }
        if (($body['acceptedRules'] ?? false) !== true) {
            throw new ForumHttpError(400, 'Для регистрации необходимо принять правила форума.');
        }
        $password = api_require_text($body['password'] ?? null, 'пароль', 10, 72);
        if (strlen($password) > 72) {
            throw new ForumHttpError(400, 'Пароль не должен превышать 72 байта.');
        }
        $usernameKey = mb_strtolower($username, 'UTF-8');
        $emailKey = mb_strtolower($email, 'UTF-8');
        $token = bin2hex(random_bytes(32));
        $pdo->beginTransaction();
        try {
            $pdo->prepare(
                'INSERT INTO users (username, username_key, email, email_hash, rules_accepted_at, server_numbers, static_id, password_hash, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                $username,
                $usernameKey,
                $email,
                hash('sha256', $emailKey),
                api_timestamp(),
                json_encode($servers, JSON_UNESCAPED_UNICODE),
                $staticId,
                password_hash($password, PASSWORD_DEFAULT),
                api_timestamp(),
            ]);
            $userId = (int)$pdo->lastInsertId();
            $pdo->prepare(
                'INSERT INTO email_verification_tokens (user_id, token_hash, expires_at, created_at)
                 VALUES (?, ?, ?, ?)'
            )->execute([$userId, hash('sha256', $token), time() + 86400, api_timestamp()]);
            if (!api_send_verification_email($email, $username, $token)) {
                error_log('Forum verification email could not be queued.');
                throw new ForumHttpError(503, 'Не удалось отправить письмо. Проверьте почтовые настройки хостинга и попробуйте снова.');
            }
            $pdo->commit();
        } catch (PDOException $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if (($error->errorInfo[1] ?? null) === 1062) {
                throw new ForumHttpError(409, 'Имя пользователя или электронная почта уже зарегистрированы.');
            }
            throw $error;
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        forum_json_response(202, ['verification_pending' => true, 'message' => 'Письмо со ссылкой для подтверждения отправлено на указанный адрес.']);
    }
    if ($method === 'POST' && $route === '/api/auth/verify-email') {
        $body = api_request_body();
        $token = $body['token'] ?? null;
        if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) {
            throw new ForumHttpError(400, 'Ссылка подтверждения недействительна или устарела.');
        }
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare(
                'SELECT users.id, users.username, users.role, tokens.expires_at
                 FROM email_verification_tokens tokens
                 JOIN users ON users.id = tokens.user_id
                 WHERE tokens.token_hash = ? FOR UPDATE'
            );
            $query->execute([hash('sha256', $token)]);
            $verification = $query->fetch();
            if (!$verification || (int)$verification['expires_at'] <= time()) {
                throw new ForumHttpError(400, 'Ссылка подтверждения недействительна или устарела.');
            }
            $pdo->prepare('UPDATE users SET email_verified_at = ? WHERE id = ? AND email_verified_at IS NULL')
                ->execute([api_timestamp(), (int)$verification['id']]);
            $pdo->prepare('DELETE FROM email_verification_tokens WHERE user_id = ?')
                ->execute([(int)$verification['id']]);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        api_issue_session($pdo, $GLOBALS['forumConfig'], (int)$verification['id']);
        forum_json_response(200, [
            'user' => ['id' => (int)$verification['id'], 'username' => $verification['username'], 'role' => $verification['role']],
        ]);
    }
    if ($method === 'POST' && $route === '/api/auth/resend-verification') {
        api_limit_requests($pdo, 'resend-verification', 4, 900);
        $body = api_request_body();
        $email = api_require_text($body['email'] ?? null, 'электронную почту', 6, 254);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ForumHttpError(400, 'Введите корректный адрес электронной почты.');
        }
        $captchaToken = api_require_text($body['turnstileToken'] ?? null, 'CAPTCHA', 1, 2048);
        api_verify_turnstile($captchaToken);

        $emailKey = mb_strtolower($email, 'UTF-8');
        $query = $pdo->prepare(
            'SELECT id, username, email, email_verified_at FROM users WHERE email_hash = ?'
        );
        $query->execute([hash('sha256', $emailKey)]);
        $account = $query->fetch();
        if ($account && $account['email_verified_at'] === null) {
            $token = bin2hex(random_bytes(32));
            $pdo->beginTransaction();
            try {
                $pdo->prepare(
                    'INSERT INTO email_verification_tokens (user_id, token_hash, expires_at, created_at)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), expires_at = VALUES(expires_at), created_at = VALUES(created_at)'
                )->execute([
                    (int)$account['id'],
                    hash('sha256', $token),
                    time() + 86400,
                    api_timestamp(),
                ]);
                if (!api_send_verification_email($account['email'], $account['username'], $token)) {
                    error_log('Forum verification email could not be queued.');
                    throw new ForumHttpError(503, 'Не удалось отправить письмо. Проверьте почтовые настройки хостинга и попробуйте снова.');
                }
                $pdo->commit();
            } catch (Throwable $error) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $error;
            }
        }
        forum_json_response(202, ['message' => 'Если аккаунт существует и email ещё не подтверждён, письмо отправлено повторно.']);
    }
    if ($method === 'POST' && $route === '/api/auth/login') {
        api_limit_requests($pdo, 'login', 10, 900);
        $body = api_request_body();
        $username = api_require_text($body['username'] ?? null, 'имя пользователя', 3, 24);
        $password = api_require_text($body['password'] ?? null, 'пароль', 1, 72);
        $query = $pdo->prepare(
            'SELECT id, username, role, is_banned, password_hash, email_verified_at FROM users WHERE username_key = ?'
        );
        $query->execute([mb_strtolower($username, 'UTF-8')]);
        $account = $query->fetch();
        if (!$account || !password_verify($password, $account['password_hash'])) {
            throw new ForumHttpError(401, 'Неверное имя пользователя или пароль.');
        }
        if ((int)$account['is_banned'] === 1) {
            throw new ForumHttpError(403, 'Ваша учётная запись заблокирована.');
        }
        if ($account['email_verified_at'] === null) {
            throw new ForumHttpError(403, 'Сначала подтвердите электронную почту по ссылке из письма.');
        }
        api_issue_session($pdo, $GLOBALS['forumConfig'], (int)$account['id']);
        forum_json_response(200, [
            'user' => ['id' => (int)$account['id'], 'username' => $account['username'], 'role' => $account['role']],
        ]);
    }
    if ($method === 'POST' && $route === '/api/auth/logout') {
        $token = (string)($_COOKIE['ttrp_session'] ?? '');
        if (preg_match('/^[a-f0-9]{64}$/', $token)) {
            $pdo->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash('sha256', $token)]);
        }
        setcookie('ttrp_session', '', [
            'expires' => 1,
            'path' => '/',
            'secure' => (bool)($GLOBALS['forumConfig']['cookie_secure'] ?? true),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        forum_json_response(200, ['user' => null]);
    }
    if ($method === 'POST' && $route === '/api/crime-forum/topics') {
        $user = api_require_user($pdo);
        api_limit_requests($pdo, 'topic', 5, 600, $user['id']);
        $body = api_request_body();
        $title = api_require_text($body['title'] ?? null, 'заголовок', 8, 100);
        $text = api_require_text($body['body'] ?? null, 'сообщение', 20, 4000);
        $sectionSlug = api_require_text($body['section'] ?? null, 'раздел', 3, 512);
        $query = $pdo->prepare('SELECT id, server_number FROM crime_forum_sections WHERE slug = ?');
        $query->execute([$sectionSlug]);
        $section = $query->fetch();
        if (!$section || ($section['server_number'] !== null &&
            !in_array((int)$section['server_number'], api_active_server_numbers($structure), true))) {
            throw new ForumHttpError(400, 'Выберите существующий раздел.');
        }
        $sectionId = (int)$section['id'];
        if (api_is_section_closed($pdo, $sectionId)) {
            throw new ForumHttpError(403, 'Этот раздел закрыт для новых тем.');
        }
        $pdo->prepare(
            'INSERT INTO crime_forum_topics (section_id, title, body, user_id, author_name, created_at)
             VALUES (?, ?, ?, ?, ?, ?)'
        )->execute([$sectionId, $title, $text, $user['id'], $user['username'], api_timestamp()]);
        forum_json_response(201, api_get_topic($pdo, $structure, (int)$pdo->lastInsertId()));
    }
    if ($method === 'POST' && preg_match('#^/api/crime-forum/topics/(\d+)/replies$#', $route, $match)) {
        $user = api_require_user($pdo);
        api_limit_requests($pdo, 'reply', 12, 600, $user['id']);
        $topicId = (int)$match[1];
        $topic = api_get_topic($pdo, $structure, $topicId);
        if ($topic['is_locked'] || $topic['section_is_closed']) {
            throw new ForumHttpError(403, 'Тема или раздел закрыты для ответов.');
        }
        $body = api_request_body();
        $text = api_require_text($body['body'] ?? null, 'ответ', 2, 3000);
        $createdAt = api_timestamp();
        $pdo->prepare(
            'INSERT INTO crime_forum_replies (topic_id, user_id, author_name, body, created_at)
             VALUES (?, ?, ?, ?, ?)'
        )->execute([$topicId, $user['id'], $user['username'], $text, $createdAt]);
        forum_json_response(201, [
            'id' => (int)$pdo->lastInsertId(),
            'author_name' => $user['username'],
            'body' => $text,
            'created_at' => $createdAt,
        ]);
    }
    throw new ForumHttpError(404, 'Маршрут не найден.');
}

try {
    require_once __DIR__ . '/common.php';
    if (PHP_VERSION_ID < 80100 || !extension_loaded('mbstring')) {
        throw new RuntimeException('PHP 8.1+ and mbstring are required.');
    }
    api_dispatch(forum_db(), forum_structure());
} catch (ForumHttpError $error) {
    forum_json_response($error->status, ['error' => $error->getMessage()]);
} catch (Throwable $error) {
    error_log(sprintf(
        'Forum API failed in %s:%d (%s): %s',
        basename($error->getFile()),
        $error->getLine(),
        get_class($error),
        $error->getMessage()
    ));
    forum_json_response(500, ['error' => 'Внутренняя ошибка сервера.']);
}
