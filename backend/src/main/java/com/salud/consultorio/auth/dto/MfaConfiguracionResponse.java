package com.salud.consultorio.auth.dto;

/** Se entrega una sola vez, al iniciar la configuración. Después de activar el secreto no se vuelve a mostrar. */
public record MfaConfiguracionResponse(
        String secretoManual,
        String uriOtpauth,
        String qrDataUri
) {
}
