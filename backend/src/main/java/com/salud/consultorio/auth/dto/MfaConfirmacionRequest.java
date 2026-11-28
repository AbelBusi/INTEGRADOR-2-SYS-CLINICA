package com.salud.consultorio.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Confirmación de identidad: contraseña actual + código TOTP (o de recuperación). */
public record MfaConfirmacionRequest(
        @NotBlank(message = "La contraseña es obligatoria")
        @Size(max = 100, message = "La contraseña no es válida")
        String claveAcceso,

        @NotBlank(message = "El código es obligatorio")
        @Size(max = 20, message = "El código no es válido")
        String codigo
) {
}
