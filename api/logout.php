<?php
// Cargar la configuración para asegurar que los parámetros de la cookie son los correctos
require_once 'config.php';

// Iniciar la sesión para poder destruirla
if (session_status() == PHP_SESSION_NONE) {
    session_start();
}

// Establecer cabeceras para CORS
header("Access-Control-Allow-Origin: " . (isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : ALLOWED_ORIGIN));
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Manejar solicitud OPTIONS (preflight)
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Vaciar el array de sesión
$_SESSION = [];

// Si se usan cookies de sesión, se recomienda borrarlas también.
// Nota: ¡Esto destruirá la sesión, y no solo los datos de la sesión!
if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000,
        $params["path"], $params["domain"],
        $params["secure"], $params["httponly"]
    );
}

// Finalmente, destruir la sesión.
session_destroy();

// Enviar una respuesta de éxito
http_response_code(200);
echo json_encode(['success' => true, 'message' => 'Sesión cerrada correctamente.']);
?>