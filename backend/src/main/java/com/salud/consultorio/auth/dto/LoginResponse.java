package com.salud.consultorio.auth.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record LoginResponse(
        TokenResponse sesion,
        @JsonProperty("requiere_seleccion_rol") boolean requiereSeleccionRol,
        @JsonProperty("token_seleccion") String tokenSeleccion,
        List<PerfilDTO> perfiles,
        @JsonProperty("requiere_mfa") boolean requiereMfa,
        @JsonProperty("token_mfa") String tokenMfa
) {

    public static LoginResponse conSesion(TokenResponse sesion) {
        return new LoginResponse(sesion, false, null, null, false, null);
    }

    public static LoginResponse conSeleccion(String tokenSeleccion, List<PerfilDTO> perfiles) {
        return new LoginResponse(null, true, tokenSeleccion, perfiles, false, null);
    }

    /** Credenciales correctas pero falta el segundo factor: solo se entrega un token temporal. */
    public static LoginResponse conMfa(String tokenMfa) {
        return new LoginResponse(null, false, null, null, true, tokenMfa);
    }

}