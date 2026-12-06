<?php
declare(strict_types=1);

final class ForumHttpError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

function forum_json_response(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function forum_origin_matches_request(string $origin, string $hostHeader, bool $isHttps): bool
{
    $originParts = parse_url($origin);
    $requestParts = parse_url('//' . $hostHeader);
    if (!is_array($originParts) || !is_array($requestParts) ||
        empty($originParts['scheme']) || empty($originParts['host']) ||
        empty($requestParts['host'])) {
        return false;
    }

    $originScheme = strtolower($originParts['scheme']);
    $requestScheme = $isHttps ? 'https' : 'http';
    if ($originScheme !== $requestScheme) {
        return false;
    }
    $defaultPort = $requestScheme === 'https' ? 443 : 80;
    $originPort = $originParts['port'] ?? $defaultPort;
    $requestPort = $requestParts['port'] ?? $defaultPort;
    return strtolower($originParts['host']) === strtolower($requestParts['host']) &&
        $originPort === $requestPort;
}

$forumConfigPath = __DIR__ . '/config.php';
if (!is_file($forumConfigPath)) {
    throw new RuntimeException('Create hosting/config.php from config.example.php first.');
}

$forumConfig = require $forumConfigPath;
if (!is_array($forumConfig)) {
    throw new RuntimeException('hosting/config.php must return an array.');
}

function forum_db(): PDO
{
    global $forumConfig;
    static $connection;
    if ($connection instanceof PDO) {
        return $connection;
    }
    if (!extension_loaded('pdo_mysql')) {
        throw new RuntimeException('The pdo_mysql PHP extension is required.');
    }

    $host = (string)($forumConfig['db_host'] ?? '');
    $port = (int)($forumConfig['db_port'] ?? 3306);
    $database = (string)($forumConfig['db_name'] ?? '');
    $username = (string)($forumConfig['db_user'] ?? '');
    $password = (string)($forumConfig['db_password'] ?? '');
    if ($host === '' || $database === '' || $username === '' || $port < 1 || $port > 65535) {
        throw new RuntimeException('Database settings are incomplete.');
    }

    $connection = new PDO(
        "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
    return $connection;
}

function forum_structure(): array
{
    static $structure;
    if (is_array($structure)) {
        return $structure;
    }
    $contents = file_get_contents(__DIR__ . '/structure.json');
    if ($contents === false) {
        throw new RuntimeException('The forum structure file is missing.');
    }
    $decoded = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($decoded) || !isset($decoded['groups'], $decoded['servers'], $decoded['serverTemplate'])) {
        throw new RuntimeException('The forum structure file is invalid.');
    }
    $structure = $decoded;
    return $structure;
}
