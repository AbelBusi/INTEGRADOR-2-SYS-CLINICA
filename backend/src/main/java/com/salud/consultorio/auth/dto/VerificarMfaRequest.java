package com.salud.consultorio.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VerificarMfaRequest(
        @NotBlank(message = "El token es obligatorio")
        String tokenMfa,

        @NotBlank(message = "El código es obligatorio")
        @Size(max = 20, message = "El código no es válido")
        String codigo,

        boolean recuperacion
) {
}
