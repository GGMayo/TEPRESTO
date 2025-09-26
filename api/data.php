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

// Verificar que el ejecutivo haya iniciado sesión
if (!isset($_SESSION['id_ejecutivo'])) {
    json_response(['error' => 'No autorizado. Por favor, inicie sesión.'], 401);
}

$id_ejecutivo = $_SESSION['id_ejecutivo'];

try {
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    json_response(['error' => 'Error de conexión a la base de datos.'], 500);
}

// --- Lógica para determinar el inicio de la semana (Jueves) ---
function getWeekStart($date) {
    $ts = strtotime($date);
    // El día de la semana (N) de PHP es 1 (Lunes) a 7 (Domingo). Jueves es 4.
    $dayOfWeek = date('N', $ts);
    if ($dayOfWeek < 4) { // Si es Lunes, Martes, Miércoles
        return date('Y-m-d', strtotime('last Thursday', $ts));
    } else { // Si es Jueves, Viernes, Sábado, Domingo
        return date('Y-m-d', strtotime('this Thursday', $ts));
    }
}

$currentWeekStart = getWeekStart('today');

try {
    // 1. Obtener clientes asignados al ejecutivo
    $stmt_clientes = $pdo->prepare("
        SELECT * FROM clientes WHERE id_ejecutivo = :id_ejecutivo AND activo = 1
    ");
    $stmt_clientes->execute(['id_ejecutivo' => $id_ejecutivo]);
    $clientes = $stmt_clientes->fetchAll(PDO::FETCH_ASSOC);

    // 2. Obtener préstamos activos de esos clientes
    $stmt_prestamos = $pdo->prepare("
        SELECT p.*, c.nombre, c.apellido, c.telefono, c.domicilio
        FROM prestamos p
        JOIN clientes c ON p.id_cliente = c.id_cliente
        WHERE c.id_ejecutivo = :id_ejecutivo AND p.estado = 'activo'
    ");
    $stmt_prestamos->execute(['id_ejecutivo' => $id_ejecutivo]);
    $prestamos = $stmt_prestamos->fetchAll(PDO::FETCH_ASSOC);

    // 3. Obtener todos los registros de pago de esos préstamos
    $id_prestamos = array_map(function($p) { return $p['id_prestamo']; }, $prestamos);
    $registros = [];
    if (!empty($id_prestamos)) {
        $placeholders = implode(',', array_fill(0, count($id_prestamos), '?'));
        $stmt_registros = $pdo->prepare("
            SELECT * FROM registro
            WHERE id_prestamo IN ($placeholders)
            ORDER BY fecha_pago DESC
        ");
        $stmt_registros->execute($id_prestamos);
        $registros = $stmt_registros->fetchAll(PDO::FETCH_ASSOC);
    }

    // 4. Obtener las notas activas para la semana actual
    $notas = [];
    if (!empty($id_prestamos)) {
        $stmt_notas = $pdo->prepare("
            SELECT * FROM notas_cliente
            WHERE id_prestamo IN ($placeholders)
            AND fecha_semana_inicio = ?
            AND activa = 1
        ");
        $params = array_merge($id_prestamos, [$currentWeekStart]);
        $stmt_notas->execute($params);
        $notas = $stmt_notas->fetchAll(PDO::FETCH_ASSOC);
    }

    // Función para convertir claves a camelCase
    function toCamelCase($array) {
        $camelCaseArray = [];
        foreach ($array as $key => $value) {
            $newKey = lcfirst(str_replace(' ', '', ucwords(str_replace('_', ' ', $key))));
            if (is_array($value)) {
                $value = toCamelCase($value);
            }
            $camelCaseArray[$newKey] = $value;
        }
        return $camelCaseArray;
    }

    // Combinar y formatear los datos
    $data = [
        'clientes' => array_map('toCamelCase', $clientes),
        'prestamos' => array_map('toCamelCase', $prestamos),
        'registros' => array_map('toCamelCase', $registros),
        'notas' => array_map('toCamelCase', $notas)
    ];

    json_response($data);

} catch (PDOException $e) {
    json_response(['error' => 'Error al obtener los datos: ' . $e->getMessage()], 500);
}
?>