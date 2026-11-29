package com.salud.consultorio.impl;

import com.salud.consultorio.auth.service.IMfaServicio;
import com.salud.consultorio.service.IVerificacionDobleFactorServicio;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Confirma la emisión y la cancelación de descansos médicos con el TOTP real del médico.
 * Reutiliza el servicio de MFA: mismo bloqueo por intentos, misma auditoría de fallos y misma protección
 * contra reutilización del código. Nunca se persiste ni se registra el código ingresado.
 */
@Service
@RequiredArgsConstructor
public class VerificacionTotpServicioImpl implements IVerificacionDobleFactorServicio {

    private final IMfaServicio mfaServicio;

    @Override
    public String metodo() {
        return "TOTP";
    }

    @Override
    public boolean estaHabilitado(Integer idUsuario) {
        return mfaServicio.estaHabilitado(idUsuario);
    }

    @Override
    public boolean verificar(Integer idUsuario, String codigo) {
        return codigo != null && mfaServicio.confirmarCodigoTotp(idUsuario, codigo);
    }
}