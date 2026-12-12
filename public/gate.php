<?php
declare(strict_types=1);

const SESSION_DAYS = 30;

function usersFile(): string
{
    $dir = __DIR__;
    $folder = basename($dir);
    while ($dir !== dirname($dir) && basename($dir) !== 'public_html') {
        $dir = dirname($dir);
    }
    $outside = basename($dir) === 'public_html' ? dirname(dirname($dir)) : dirname(__DIR__);
    if ($folder === 'public_html') {
        $folder = 'root';
    }
    return $outside . '/' . $folder . '.htpasswd';
}

function loadUsers(): array
{
    $file = usersFile();
    $lines = is_readable($file) ? file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : false;
    $users = [];
    foreach ($lines ?: [] as $line) {
        $parts = explode(':', trim($line), 2);
        if (count($parts) === 2 && $parts[0] !== '' && $parts[0][0] !== '#') {
            $users[$parts[0]] = $parts[1];
        }
    }
    return $users;
}

function apr1Bits(int $value, int $count): string
{
    $itoa = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    $out = '';
    for (; $count > 0; $count--, $value >>= 6) {
        $out .= $itoa[$value & 0x3f];
    }
    return $out;
}

function apr1(string $password, string $salt): string
{
    $salt = substr($salt, 0, 8);
    $len = strlen($password);
    $mix = md5($password . $salt . $password, true);
    $ctx = $password . '$apr1$' . $salt;
    for ($i = $len; $i > 0; $i -= 16) {
        $ctx .= substr($mix, 0, min(16, $i));
    }
    for ($i = $len; $i > 0; $i >>= 1) {
        $ctx .= ($i & 1) ? "\0" : $password[0];
    }
    $final = md5($ctx, true);
    for ($i = 0; $i < 1000; $i++) {
        $next = ($i & 1) ? $password : $final;
        $next .= ($i % 3) ? $salt : '';
        $next .= ($i % 7) ? $password : '';
        $next .= ($i & 1) ? $final : $password;
        $final = md5($next, true);
    }
    $c = array_values(unpack('C*', $final));
    return '$apr1$' . $salt . '$'
        . apr1Bits(($c[0] << 16) | ($c[6] << 8) | $c[12], 4)
        . apr1Bits(($c[1] << 16) | ($c[7] << 8) | $c[13], 4)
        . apr1Bits(($c[2] << 16) | ($c[8] << 8) | $c[14], 4)
        . apr1Bits(($c[3] << 16) | ($c[9] << 8) | $c[15], 4)
        . apr1Bits(($c[4] << 16) | ($c[10] << 8) | $c[5], 4)
        . apr1Bits($c[11], 2);
}

function passwordMatches(string $password, string $hash): bool
{
    if (strncmp($hash, '$apr1$', 6) === 0) {
        $salt = explode('$', $hash)[2] ?? '';
        return $salt !== '' && hash_equals($hash, apr1($password, $salt));
    }
    return password_verify($password, $hash);
}

function basePath(): string
{
    $script = $_SERVER['SCRIPT_NAME'] ?? '';
    if (basename($script) === 'gate.php') {
        $base = str_replace('\\', '/', dirname($script));
    } else {
        $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: '';
        $here = realpath(__DIR__) ?: __DIR__;
        $base = $root !== '' && strncmp($here, $root, strlen($root)) === 0 ? str_replace('\\', '/', substr($here, strlen($root))) : '';
    }
    return rtrim($base, '/') . '/';
}

function startSession(): void
{
    session_name('KMSESS_' . substr(md5(__DIR__), 0, 8));
    session_set_cookie_params([
        'lifetime' => SESSION_DAYS * 86400,
        'path' => basePath(),
        'secure' => isSecure(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.gc_maxlifetime', (string) (SESSION_DAYS * 86400));
    session_start();
}

function requestedPath(): string
{
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $uri = rawurldecode($uri);
    $base = basePath();
    $rel = strncmp($uri, $base, strlen($base)) === 0 ? substr($uri, strlen($base)) : ltrim($uri, '/');
    if ($rel === 'gate.php') {
        $rel = '';
    }
    if ($rel === '' || substr($rel, -1) === '/') {
        $rel .= 'index.html';
    }
    return $rel;
}

function wantsPage(string $rel): bool
{
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    return substr($rel, -5) === '.html' || strpos($accept, 'text/html') !== false;
}

function json(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
}

function login(): void
{
    $id = trim((string) ($_POST['id'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');
    $users = loadUsers();
    $hash = $users[$id] ?? null;
    if (!is_string($hash) || $password === '' || strlen($password) > 256 || !passwordMatches($password, $hash)) {
        usleep(800000);
        json(401, ['ok' => false, 'message' => 'IDかパスワードが違います。']);
        return;
    }
    session_regenerate_id(true);
    $_SESSION['km_user'] = $id;
    json(200, ['ok' => true]);
}

function serveFile(string $rel): void
{
    $root = realpath(__DIR__);
    $path = realpath(__DIR__ . '/' . $rel);
    $blocked = '/(^|\/)\.|\.(php|phtml|ini|log)$/i';
    if ($root === false || $path === false || !is_file($path) || strncmp($path, $root . DIRECTORY_SEPARATOR, strlen($root) + 1) !== 0 || preg_match($blocked, $rel)) {
        if (wantsPage($rel) && !preg_match('/\.[a-z0-9]+$/i', basename($rel))) {
            $path = $root . '/index.html';
        } else {
            http_response_code(404);
            echo 'Not Found';
            return;
        }
    }
    $types = [
        'html' => 'text/html; charset=utf-8',
        'js' => 'text/javascript; charset=utf-8',
        'mjs' => 'text/javascript; charset=utf-8',
        'css' => 'text/css; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'webmanifest' => 'application/manifest+json; charset=utf-8',
        'wasm' => 'application/wasm',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'svg' => 'image/svg+xml',
        'ico' => 'image/x-icon',
        'txt' => 'text/plain; charset=utf-8',
        'onnx' => 'application/octet-stream',
    ];
    $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
    header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
    header('X-Content-Type-Options: nosniff');
    $hashed = strpos($path, DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR) !== false;
    header('Cache-Control: ' . ($hashed ? 'private, max-age=31536000, immutable' : 'private, no-cache'));
    header('Content-Length: ' . (string) filesize($path));
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') {
        return;
    }
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    readfile($path);
}

function loginPage(): void
{
    http_response_code(401);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Frame-Options: DENY');
    readfile(__DIR__ . '/login.html');
}

function isSecure(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || ($_SERVER['SERVER_PORT'] ?? '') === '443';
}

$host = $_SERVER['HTTP_HOST'] ?? '';
if (!isSecure() && $host !== '' && !preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $host)) {
    header('Location: https://' . $host . ($_SERVER['REQUEST_URI'] ?? '/'), true, 301);
    exit;
}

startSession();
$rel = requestedPath();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'POST' && ($_POST['action'] ?? '') === 'login') {
    login();
    exit;
}
if ($method === 'POST' && ($_POST['action'] ?? '') === 'logout') {
    $_SESSION = [];
    session_destroy();
    json(200, ['ok' => true]);
    exit;
}

$user = $_SESSION['km_user'] ?? null;
if (!is_string($user) || !array_key_exists($user, loadUsers())) {
    if (wantsPage($rel)) {
        loginPage();
    } else {
        http_response_code(401);
        header('Cache-Control: no-store');
        echo 'Unauthorized';
    }
    exit;
}
session_write_close();
serveFile($rel === 'login.html' ? 'index.html' : $rel);
