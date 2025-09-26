<?php
require_once 'config.php';

if (session_status() == PHP_SESSION_NONE) {
    session_start();
}

header("Access-Control-Allow-Origin: " . (isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : ALLOWED_ORIGIN));
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit;
}

function json_response($data, $status_code = 200) {
    http_response_code($status_code);
    echo json_encode($data);
    exit;
}

// Verificar si hay una sesión activa y si no ha expirado
if (isset($_SESSION['id_ejecutivo']) && isset($_SESSION['last_activity'])) {
    // Tiempo de inactividad máximo en segundos (24 horas)
    $max_inactive_time = 86400;

    if ((time() - $_SESSION['last_activity']) > $max_inactive_time) {
        // La sesión ha expirado por inactividad
        session_unset();
        session_destroy();
        json_response(['isLoggedIn' => false, 'error' => 'La sesión ha expirado.'], 401);
    } else {
        // La sesión está activa, actualizar el tiempo de actividad
        $_SESSION['last_activity'] = time();

        $user_data = [
            'idEjecutivo' => $_SESSION['id_ejecutivo'],
            'usuario' => $_SESSION['usuario'],
            'nombre' => $_SESSION['nombre'],
            'idSucursal' => $_SESSION['id_sucursal'],
        ];
        json_response(['isLoggedIn' => true, 'user' => $user_data]);
    }
} else {
    // No hay sesión activa
    json_response(['isLoggedIn' => false]);
}
?>