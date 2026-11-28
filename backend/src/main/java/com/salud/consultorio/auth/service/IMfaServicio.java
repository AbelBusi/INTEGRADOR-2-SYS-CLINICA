package com.salud.consultorio.auth.service;

import com.salud.consultorio.auth.dto.MfaActivacionResponse;
import com.salud.consultorio.auth.dto.MfaConfiguracionResponse;
import com.salud.consultorio.auth.dto.MfaEstadoResponse;
import com.salud.consultorio.model.entity.Usuario;

public interface IMfaServicio {

    boolean estaHabilitado(Integer idUsuario);

    MfaEstadoResponse estado(String nombreUsuario);

    MfaConfiguracionResponse iniciarConfiguracion(String nombreUsuario);

    MfaActivacionResponse activar(String nombreUsuario, String codigo);

    void desactivar(String nombreUsuario, String claveAcceso, String codigo);

    MfaActivacionResponse regenerarCodigosRecuperacion(String nombreUsuario, String claveAcceso, String codigo);

    /** Segundo factor del login. Lanza MfaException si el código no es válido o la cuenta está bloqueada. */
    void verificarLogin(Usuario usuario, String codigo, boolean recuperacion);

    boolean confirmarCodigoTotp(Integer idUsuario, String codigo);

}
