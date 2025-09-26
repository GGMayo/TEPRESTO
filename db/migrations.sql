-- Añadir las columnas de día y horario de cobro a la tabla de préstamos.
-- Se asigna un valor por defecto a los registros existentes para evitar nulos.
ALTER TABLE prestamos
ADD COLUMN dia_cobro TINYINT(1) NOT NULL DEFAULT 4 COMMENT '1=Lunes, 4=Jueves, 5=Viernes, 6=Sábado' AFTER saldo_actual,
ADD COLUMN horario_inicio TIME NOT NULL DEFAULT '09:00:00' AFTER dia_cobro,
ADD COLUMN horario_fin TIME NOT NULL DEFAULT '17:00:00' AFTER horario_inicio;

-- Actualizar registros existentes que no tengan estos valores.
-- Esto asegura que todos los préstamos antiguos sean funcionales con el nuevo sistema.
UPDATE prestamos
SET dia_cobro = 4, horario_inicio = '09:00:00', horario_fin = '17:00:00'
WHERE dia_cobro IS NULL OR horario_inicio IS NULL OR horario_fin IS NULL;

-- Crear la tabla para las notas temporales de los clientes.
-- Estas notas permiten cambiar el día/horario de cobro para una semana específica.
CREATE TABLE IF NOT EXISTS notas_cliente (
    id_nota INT(11) NOT NULL AUTO_INCREMENT,
    id_cliente INT(11) NOT NULL,
    id_prestamo INT(11) NOT NULL,
    id_ejecutivo INT(11) NOT NULL,
    fecha_semana_inicio DATE NOT NULL COMMENT 'Inicio de semana (jueves)',
    dia_temporal TINYINT(1) NOT NULL COMMENT '1=Lunes, 4=Jueves, 5=Viernes, 6=Sábado',
    horario_temporal_inicio TIME NOT NULL,
    horario_temporal_fin TIME NOT NULL,
    nota TEXT,
    fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_nota),
    KEY id_cliente (id_cliente),
    KEY id_prestamo (id_prestamo),
    KEY id_ejecutivo (id_ejecutivo),
    KEY fecha_semana_inicio (fecha_semana_inicio),
    CONSTRAINT notas_cliente_cliente_fk FOREIGN KEY (id_cliente) REFERENCES clientes (id_cliente) ON DELETE CASCADE,
    CONSTRAINT notas_cliente_prestamo_fk FOREIGN KEY (id_prestamo) REFERENCES prestamos (id_prestamo) ON DELETE CASCADE,
    CONSTRAINT notas_cliente_ejecutivo_fk FOREIGN KEY (id_ejecutivo) REFERENCES ejecutivos (id_ejecutivo) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;