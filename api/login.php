<?php
// Cargar la configuración y la conexión a la base de datos
require_once 'config.php';

// Iniciar sesión si no está iniciada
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

// Función para enviar respuestas JSON
function json_response($data, $status_code = 200) {
    http_response_code($status_code);
    echo json_encode($data);
    exit;
}

// Conexión a la base de datos
try {
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    json_response(['error' => 'Error de conexión a la base de datos.'], 500);
}

// Solo procesar si el método es POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['error' => 'Método no permitido.'], 405);
}

// Obtener el cuerpo de la solicitud JSON
$input = json_decode(file_get_contents('php://input'), true);

if (!$input || !isset($input['usuario']) || !isset($input['password'])) {
    json_response(['error' => 'Datos de entrada inválidos. Se requiere usuario y contraseña.'], 400);
}

$usuario = trim($input['usuario']);
$password = $input['password'];

if (empty($usuario) || empty($password)) {
    json_response(['error' => 'El usuario y la contraseña no pueden estar vacíos.'], 400);
}

try {
    // Buscar al ejecutivo por su nombre de usuario
    $stmt = $pdo->prepare("
        SELECT id_ejecutivo, usuario, nombre, id_sucursal, password_hash
        FROM ejecutivos
        WHERE usuario = :usuario AND activo = 1
    ");
    $stmt->execute(['usuario' => $usuario]);
    $ejecutivo = $stmt->fetch(PDO::FETCH_ASSOC);

    // Verificar si el ejecutivo existe y si la contraseña es correcta
    if ($ejecutivo && password_verify($password, $ejecutivo['password_hash'])) {
        // Regenerar el ID de sesión para prevenir fijación de sesiones
        session_regenerate_id(true);

        // Almacenar los datos del ejecutivo en la sesión
        $_SESSION['id_ejecutivo'] = $ejecutivo['id_ejecutivo'];
        $_SESSION['usuario'] = $ejecutivo['usuario'];
        $_SESSION['nombre'] = $ejecutivo['nombre'];
        $_SESSION['id_sucursal'] = $ejecutivo['id_sucursal'];
        $_SESSION['last_activity'] = time(); // Para controlar el tiempo de inactividad

        // Preparar los datos para la respuesta (sin el hash de la contraseña)
        $user_data = [
            'idEjecutivo' => $ejecutivo['id_ejecutivo'],
            'usuario' => $ejecutivo['usuario'],
            'nombre' => $ejecutivo['nombre'],
            'idSucursal' => $ejecutivo['id_sucursal'],
        ];

        json_response(['success' => true, 'user' => $user_data]);
    } else {
        // Credenciales incorrectas
        json_response(['error' => 'Usuario o contraseña incorrectos.'], 401);
    }
} catch (PDOException $e) {
    // Error de base de datos
    // En producción, sería mejor registrar este error en un archivo de logs
    json_response(['error' => 'Error en la consulta a la base de datos: ' . $e->getMessage()], 500);
}
?>