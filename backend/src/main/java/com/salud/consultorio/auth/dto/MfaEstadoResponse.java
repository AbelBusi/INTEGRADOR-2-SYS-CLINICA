package com.salud.consultorio.auth.dto;

import java.time.LocalDateTime;

public record MfaEstadoResponse(
        boolean habilitado,
        LocalDateTime fechaHabilitacion,
        long codigosRecuperacionDisponibles
) {
}
