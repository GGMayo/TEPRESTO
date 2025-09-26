<?php
require_once 'config.php';

if (session_status() == PHP_SESSION_NONE) {
    session_start();
}

header("Access-Control-Allow-Origin: " . (isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : ALLOWED_ORIGIN));
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: POST, OPTIONS");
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

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['error' => 'Método no permitido.'], 405);
}

$input = json_decode(file_get_contents('php://input'), true);

if (!isset($input['idPrestamo'], $input['montoPago'], $input['fechaPago'])) {
    json_response(['error' => 'Datos de entrada incompletos.'], 400);
}

$id_prestamo = filter_var($input['idPrestamo'], FILTER_VALIDATE_INT);
$monto_pago = filter_var($input['montoPago'], FILTER_VALIDATE_FLOAT);
$fecha_pago = $input['fechaPago']; // Se validará el formato más adelante

// --- Funciones de ayuda para la lógica de semanas ---
function getWeekInfo($date_str) {
    $date = new DateTime($date_str);
    $dayOfWeek = (int)$date->format('N'); // 1 (Lunes) a 7 (Domingo)
    if ($dayOfWeek < 4) { // Lunes, Martes, Miércoles
        $date->modify('last Thursday');
    } else { // Jueves, Viernes, Sábado, Domingo
        $date->modify('this Thursday');
    }
    $start = $date->format('Y-m-d');
    $date->modify('+6 days');
    $end = $date->format('Y-m-d');
    return ['start' => $start, 'end' => $end];
}

$currentWeek = getWeekInfo('today');
$paymentWeek = getWeekInfo($fecha_pago);

if ($paymentWeek['start'] !== $currentWeek['start']) {
    json_response(['error' => 'Solo se pueden registrar pagos para la semana en curso (Jueves a Miércoles).'], 400);
}

try {
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Iniciar transacción
    $pdo->beginTransaction();

    // 1. Obtener datos del préstamo y verificar que pertenece al ejecutivo
    $stmt = $pdo->prepare("
        SELECT p.*
        FROM prestamos p
        JOIN clientes c ON p.id_cliente = c.id_cliente
        WHERE p.id_prestamo = :id_prestamo AND c.id_ejecutivo = :id_ejecutivo
    ");
    $stmt->execute(['id_prestamo' => $id_prestamo, 'id_ejecutivo' => $_SESSION['id_ejecutivo']]);
    $prestamo = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$prestamo) {
        json_response(['error' => 'Préstamo no encontrado o no asignado a este ejecutivo.'], 404);
    }

    // 2. Validaciones de negocio
    if ((float)$prestamo['saldo_actual'] <= 0) {
        json_response(['error' => 'Este préstamo ya ha sido liquidado.'], 400);
    }

    // Calcular la semana de pago esperada
    $fecha_prestamo_dt = new DateTime($prestamo['fecha_prestamo']);
    $fecha_pago_dt = new DateTime($fecha_pago);

    // Anclar al primer jueves
    $dayOfWeekPrestamo = (int)$fecha_prestamo_dt->format('N');
    if ($dayOfWeekPrestamo < 4) $fecha_prestamo_dt->modify('last Thursday');
    else $fecha_prestamo_dt->modify('this Thursday');

    $interval = $fecha_prestamo_dt->diff($fecha_pago_dt);
    $dias_transcurridos = $interval->days;
    $semana_pago_actual = floor($dias_transcurridos / 7);

    if ($semana_pago_actual != $prestamo['semana_pagada']) {
         json_response(['error' => 'Ya se ha registrado un pago para esta semana o se está intentando saltar una semana.'], 400);
    }

    // 3. Validar monto del pago
    $pago_semanal = (float)$prestamo['pago_semanal'];
    $saldo_actual = (float)$prestamo['saldo_actual'];
    $monto_esperado = ($saldo_actual < $pago_semanal) ? $saldo_actual : $pago_semanal;

    // Usar una pequeña tolerancia para comparar flotantes
    if (abs($monto_pago - $monto_esperado) > 0.01) {
        json_response(['error' => 'El monto del pago es incorrecto. Debe ser ' . number_format($monto_esperado, 2)], 400);
    }

    // 4. Insertar el registro de pago
    $stmt_insert = $pdo->prepare("
        INSERT INTO registro (id_prestamo, id_cliente, id_ejecutivo, monto_pago, fecha_pago, semana_pagada)
        VALUES (:id_prestamo, :id_cliente, :id_ejecutivo, :monto_pago, :fecha_pago, :semana_pagada)
    ");
    $stmt_insert->execute([
        'id_prestamo' => $id_prestamo,
        'id_cliente' => $prestamo['id_cliente'],
        'id_ejecutivo' => $_SESSION['id_ejecutivo'],
        'monto_pago' => $monto_pago,
        'fecha_pago' => $fecha_pago,
        'semana_pagada' => $prestamo['semana_pagada'] + 1
    ]);
    $id_registro = $pdo->lastInsertId();

    // 5. Actualizar el préstamo
    $nuevo_saldo = $saldo_actual - $monto_pago;
    $nueva_semana_pagada = $prestamo['semana_pagada'] + 1;

    $stmt_update = $pdo->prepare("
        UPDATE prestamos
        SET
            saldo_actual = :nuevo_saldo,
            semana_pagada = :nueva_semana_pagada,
            ultima_fecha_pago = :fecha_pago,
            estado = IF(:nuevo_saldo <= 0, 'liquidado', estado)
        WHERE id_prestamo = :id_prestamo
    ");
    $stmt_update->execute([
        'nuevo_saldo' => $nuevo_saldo,
        'nueva_semana_pagada' => $nueva_semana_pagada,
        'fecha_pago' => $fecha_pago,
        'id_prestamo' => $id_prestamo
    ]);

    // Confirmar transacción
    $pdo->commit();

    json_response([
        'success' => true,
        'message' => 'Pago registrado correctamente.',
        'idRegistro' => $id_registro,
        'idPrestamo' => $id_prestamo,
        'nuevoSaldo' => $nuevo_saldo,
        'semanaPagada' => $nueva_semana_pagada
    ]);

} catch (Exception $e) {
    // Revertir transacción en caso de error
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    json_response(['error' => 'Error en el servidor: ' . $e->getMessage()], 500);
}
?>