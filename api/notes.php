<?php
require_once 'config.php';

if (session_status() == PHP_SESSION_NONE) {
    session_start();
}

header("Access-Control-Allow-Origin: " . (isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : ALLOWED_ORIGIN));
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: POST, DELETE, OPTIONS");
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

if (!isset($_SESSION['id_ejecutivo'])) {
    json_response(['error' => 'No autorizado.'], 401);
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
    $dayOfWeek = date('N', $ts);
    if ($dayOfWeek < 4) {
        return date('Y-m-d', strtotime('last Thursday', $ts));
    } else {
        return date('Y-m-d', strtotime('this Thursday', $ts));
    }
}
$currentWeekStart = getWeekStart('today');

// --- Manejar la creación de una nueva nota (POST) ---
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);

    if (!isset($input['idCliente'], $input['idPrestamo'], $input['diaTemporal'], $input['horarioTemporalInicio'], $input['horarioTemporalFin'])) {
        json_response(['error' => 'Datos de entrada incompletos.'], 400);
    }

    $id_cliente = filter_var($input['idCliente'], FILTER_VALIDATE_INT);
    $id_prestamo = filter_var($input['idPrestamo'], FILTER_VALIDATE_INT);
    $dia_temporal = filter_var($input['diaTemporal'], FILTER_VALIDATE_INT);
    $horario_inicio = $input['horarioTemporalInicio'];
    $horario_fin = $input['horarioTemporalFin'];
    $nota_texto = isset($input['nota']) ? trim($input['nota']) : '';

    // Validar que el préstamo pertenece al cliente y al ejecutivo
    $stmt = $pdo->prepare("SELECT id_cliente FROM prestamos WHERE id_prestamo = :id_prestamo AND id_cliente = :id_cliente");
    $stmt->execute(['id_prestamo' => $id_prestamo, 'id_cliente' => $id_cliente]);
    if ($stmt->rowCount() === 0) {
        json_response(['error' => 'El préstamo no corresponde al cliente especificado.'], 403);
    }

    try {
        $pdo->beginTransaction();

        // Desactivar cualquier otra nota activa para el mismo préstamo y semana
        $stmt_deactivate = $pdo->prepare("
            UPDATE notas_cliente
            SET activa = 0
            WHERE id_prestamo = :id_prestamo AND fecha_semana_inicio = :fecha_semana_inicio AND activa = 1
        ");
        $stmt_deactivate->execute(['id_prestamo' => $id_prestamo, 'fecha_semana_inicio' => $currentWeekStart]);

        // Insertar la nueva nota
        $stmt_insert = $pdo->prepare("
            INSERT INTO notas_cliente
            (id_cliente, id_prestamo, id_ejecutivo, fecha_semana_inicio, dia_temporal, horario_temporal_inicio, horario_temporal_fin, nota)
            VALUES
            (:id_cliente, :id_prestamo, :id_ejecutivo, :fecha_semana_inicio, :dia_temporal, :horario_inicio, :horario_fin, :nota)
        ");
        $stmt_insert->execute([
            'id_cliente' => $id_cliente,
            'id_prestamo' => $id_prestamo,
            'id_ejecutivo' => $id_ejecutivo,
            'fecha_semana_inicio' => $currentWeekStart,
            'dia_temporal' => $dia_temporal,
            'horario_inicio' => $horario_inicio,
            'horario_fin' => $horario_fin,
            'nota' => $nota_texto
        ]);
        $id_nota = $pdo->lastInsertId();

        $pdo->commit();

        json_response(['success' => true, 'message' => 'Nota creada correctamente.', 'idNota' => $id_nota]);

    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        json_response(['error' => 'Error al crear la nota: ' . $e->getMessage()], 500);
    }
}

// --- Manejar la eliminación (desactivación) de una nota (DELETE) ---
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    if (!isset($_GET['id'])) {
        json_response(['error' => 'Se requiere el ID de la nota.'], 400);
    }
    $id_nota = filter_var($_GET['id'], FILTER_VALIDATE_INT);

    // Verificar que la nota pertenece a un cliente del ejecutivo actual
    $stmt_check = $pdo->prepare("
        SELECT n.id_nota FROM notas_cliente n
        WHERE n.id_nota = :id_nota AND n.id_ejecutivo = :id_ejecutivo
    ");
    $stmt_check->execute(['id_nota' => $id_nota, 'id_ejecutivo' => $id_ejecutivo]);

    if ($stmt_check->rowCount() === 0) {
        json_response(['error' => 'Nota no encontrada o no tiene permiso para eliminarla.'], 404);
    }

    // Desactivar la nota
    $stmt_delete = $pdo->prepare("UPDATE notas_cliente SET activa = 0 WHERE id_nota = :id_nota");
    if ($stmt_delete->execute(['id_nota' => $id_nota])) {
        json_response(['success' => true, 'message' => 'Nota eliminada correctamente.']);
    } else {
        json_response(['error' => 'No se pudo eliminar la nota.'], 500);
    }
}
?>