package com.salud.consultorio.auth.dto;

import java.util.List;

public record MfaActivacionResponse(List<String> codigosRecuperacion) {
}
