package com.salud.consultorio.service;

/** Segundo factor para confirmar la emisión y la cancelación de descansos médicos. */
public interface IVerificacionDobleFactorServicio {

    String metodo();

    /** El usuario tiene la verificación en dos pasos activada. */
    boolean estaHabilitado(Integer idUsuario);

    /** Valida el código TOTP de 6 dígitos del usuario. */
    boolean verificar(Integer idUsuario, String codigo);
}