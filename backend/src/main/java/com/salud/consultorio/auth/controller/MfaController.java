package com.salud.consultorio.auth.controller;

import com.salud.consultorio.auth.dto.*;
import com.salud.consultorio.auth.service.IMfaServicio;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * Configuración de la verificación en dos pasos. Todo se resuelve con el usuario de la sesión
 * (authentication.getName()): nadie puede consultar ni modificar el MFA de otra cuenta.
 */
@RestController
@RequestMapping("api/v1/mfa")
@RequiredArgsConstructor
public class MfaController {

    private final IMfaServicio mfaServicio;

    @GetMapping("/estado")
    public ResponseEntity<MfaEstadoResponse> estado(Authentication authentication) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(mfaServicio.estado(authentication.getName()));
    }

    @PostMapping("/configuracion")
    public ResponseEntity<MfaConfiguracionResponse> iniciar(Authentication authentication) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(mfaServicio.iniciarConfiguracion(authentication.getName()));
    }

    @PostMapping("/activar")
    public ResponseEntity<MfaActivacionResponse> activar(
            Authentication authentication,
            @Valid @RequestBody MfaCodigoRequest dto) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(mfaServicio.activar(authentication.getName(), dto.codigo()));
    }

    @PostMapping("/desactivar")
    public ResponseEntity<MensajeResponse> desactivar(
            Authentication authentication,
            @Valid @RequestBody MfaConfirmacionRequest dto) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new MensajeResponse("Debes iniciar sesión"));
        }

        mfaServicio.desactivar(authentication.getName(), dto.claveAcceso(), dto.codigo());

        return ResponseEntity.ok(new MensajeResponse("Verificación en dos pasos desactivada"));
    }

    @PostMapping("/codigos-recuperacion")
    public ResponseEntity<MfaActivacionResponse> regenerar(
            Authentication authentication,
            @Valid @RequestBody MfaConfirmacionRequest dto) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(mfaServicio.regenerarCodigosRecuperacion(
                authentication.getName(), dto.claveAcceso(), dto.codigo()));
    }

    private boolean sinSesion(Authentication authentication) {
        return authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken;
    }
}
