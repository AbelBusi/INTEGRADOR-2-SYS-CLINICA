package com.salud.consultorio.auth.controller;

import com.salud.consultorio.auth.dto.*;
import com.salud.consultorio.auth.service.IAuthServicio;
import com.salud.consultorio.auth.service.IRecuperacionClaveServicio;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final IAuthServicio authServicio;
    private final IRecuperacionClaveServicio recuperacionServicio;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> autenticar(
            @RequestBody final InicioSolicitud dto
    ) {

        return ResponseEntity.ok(authServicio.ingresar(dto));

    }

    @PostMapping("/seleccionar-rol")
    public ResponseEntity<TokenResponse> seleccionarRol(
            @Valid @RequestBody SeleccionarRolRequest dto
    ) {

        return ResponseEntity.ok(authServicio.seleccionarRol(dto));

    }

    @PostMapping("/verificar-mfa")
    public ResponseEntity<LoginResponse> verificarMfa(
            @Valid @RequestBody VerificarMfaRequest dto
    ) {

        return ResponseEntity.ok(authServicio.verificarMfa(dto));

    }

    @GetMapping("/perfiles")
    public ResponseEntity<List<PerfilDTO>> perfiles(Authentication authentication) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(authServicio.misPerfiles(authentication.getName()));

    }

    @PostMapping("/cambiar-perfil")
    public ResponseEntity<TokenResponse> cambiarPerfil(
            Authentication authentication,
            @Valid @RequestBody CambiarPerfilRequest dto
    ) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok(authServicio.cambiarPerfil(authentication.getName(), dto.idRol()));

    }

    @PostMapping("/refresh")
    public TokenResponse refrescarToken(
            @RequestHeader(HttpHeaders.AUTHORIZATION) final String authHeader) {

        return authServicio.refrescarToken(authHeader);

    }

    @PostMapping("/cambiar-clave")
    public ResponseEntity<MensajeResponse> cambiarClave(
            Authentication authentication,
            @Valid @RequestBody CambiarClaveRequest dto) {

        if (sinSesion(authentication)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new MensajeResponse("Debes iniciar sesión para cambiar tu contraseña"));
        }

        authServicio.cambiarClave(authentication.getName(), dto);

        return ResponseEntity.ok(new MensajeResponse(
                "Contraseña actualizada correctamente. Inicia sesión con tu nueva contraseña"));

    }

    @PostMapping("/recuperar-clave")
    public ResponseEntity<MensajeResponse> recuperarClave(@Valid @RequestBody RecuperarClaveRequest dto) {
        recuperacionServicio.solicitarCodigo(dto.usuario(), dto.numeroDocumento(), dto.canal(), dto.destino());
        return ResponseEntity.ok(new MensajeResponse(
                "Si los datos son correctos, se envió un código al medio indicado"));
    }

    @PostMapping("/verificar-codigo")
    public ResponseEntity<MensajeResponse> verificarCodigo(@Valid @RequestBody VerificarCodigoRequest dto) {
        recuperacionServicio.verificarCodigo(dto.usuario(), dto.codigo());
        return ResponseEntity.ok(new MensajeResponse("Código válido"));
    }

    @PostMapping("/restablecer-clave")
    public ResponseEntity<MensajeResponse> restablecerClave(@Valid @RequestBody RestablecerClaveRequest dto) {
        recuperacionServicio.restablecerClave(dto.usuario(), dto.codigo(), dto.nuevaClave());
        return ResponseEntity.ok(new MensajeResponse("Contraseña actualizada correctamente"));
    }

    private boolean sinSesion(Authentication authentication) {
        return authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken;
    }

}