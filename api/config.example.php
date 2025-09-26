<?php
// --- CONFIGURACIÓN DE LA BASE DE DATOS ---
// Reemplaza con tus propios datos de conexión.
define('DB_HOST', 'localhost');
define('DB_USER', 'tu_usuario_db');
define('DB_PASS', 'tu_contraseña_db');
define('DB_NAME', 'tu_nombre_db');

// --- CONFIGURACIÓN DE LA APLICACIÓN ---
// Zona horaria para las funciones de fecha y hora de PHP.
date_default_timezone_set('America/Mexico_City');

// --- CONFIGURACIÓN DE SESIONES ---
// Nombre de la cookie de sesión.
$session_name = 'jipadigital_session';
// La sesión debe durar 24 horas (86400 segundos).
$session_lifetime = 86400;
// Dominio de la cookie (dejar en blanco para el dominio actual).
$cookie_domain = '';
// Ruta de la cookie ( "/" para todo el sitio).
$cookie_path = '/';
// La cookie solo debe enviarse a través de HTTPS. Cambiar a `true` en producción.
$cookie_secure = false;
// La cookie no es accesible a través de JavaScript.
$cookie_httponly = true;
// Política de SameSite para mitigar ataques CSRF.
$cookie_samesite = 'Lax';

// Configurar los parámetros de la cookie de sesión.
session_set_cookie_params([
    'lifetime' => $session_lifetime,
    'path' => $cookie_path,
    'domain' => $cookie_domain,
    'secure' => $cookie_secure,
    'httponly' => $cookie_httponly,
    'samesite' => $cookie_samesite,
]);

// Iniciar la sesión con el nombre personalizado.
session_name($session_name);

// --- MANEJO DE ERRORES ---
// En un entorno de desarrollo, muestra todos los errores.
// En producción, se recomienda desactivarlo y registrar los errores en un archivo.
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

// --- CORS ---
// Orígenes permitidos. Usa '*' para desarrollo, pero sé más específico en producción.
// Ejemplo: 'https://tu-dominio.com'
define('ALLOWED_ORIGIN', '*');
?>