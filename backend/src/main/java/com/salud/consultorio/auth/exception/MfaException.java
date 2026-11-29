package com.salud.consultorio.auth.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Error del segundo factor. Se usa 400/429 (no 401) para que el front no lo confunda con sesión vencida. */
@Getter
public class MfaException extends RuntimeException {

    private final HttpStatus estado;
    private final String codigo;

    public MfaException(HttpStatus estado, String codigo, String mensaje) {
        super(mensaje);
        this.estado = estado;
        this.codigo = codigo;
    }
}
