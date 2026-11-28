package com.salud.consultorio.auth.impl;

import com.salud.consultorio.auth.dto.MfaActivacionResponse;
import com.salud.consultorio.auth.dto.MfaConfiguracionResponse;
import com.salud.consultorio.auth.dto.MfaEstadoResponse;
import com.salud.consultorio.auth.exception.MfaException;
import com.salud.consultorio.auth.service.IMfaServicio;
import com.salud.consultorio.model.entity.AuditoriaMfa;
import com.salud.consultorio.model.entity.Usuario;
import com.salud.consultorio.model.entity.UsuarioMfa;
import com.salud.consultorio.model.entity.UsuarioMfaCodigoRecuperacion;
import com.salud.consultorio.model.enums.EventoMfa;
import com.salud.consultorio.repository.IAuditoriaMfaRepositorio;
import com.salud.consultorio.repository.IUsuarioMfaCodigoRecuperacionRepositorio;
import com.salud.consultorio.repository.IUsuarioMfaRepositorio;
import com.salud.consultorio.repository.IUsuarioRepositorio;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.transaction.annotation.Propagation;

/**
 * Los métodos que validan códigos usan noRollbackFor = MfaException: el contador de intentos y la
 * auditoría del fallo deben guardarse aunque la operación termine en error.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MfaServicioImpl implements IMfaServicio {

    private static final int MAXIMO_INTENTOS = 5;
    private static final int MINUTOS_BLOQUEO = 15;
    private static final int TOTAL_CODIGOS_RECUPERACION = 10;
    private static final int LONGITUD_CODIGO_RECUPERACION = 10;
    /** Sin 0/O/1/I/L para que se puedan copiar a mano sin confundirlos. */
    private static final String ALFABETO_RECUPERACION = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private static final String CODIGO_INVALIDO = "MFA_CODIGO_INVALIDO";
    private static final String CODIGO_BLOQUEADO = "MFA_BLOQUEADO";

    private final IUsuarioRepositorio usuarioRepositorio;
    private final IUsuarioMfaRepositorio mfaRepositorio;
    private final IUsuarioMfaCodigoRecuperacionRepositorio recuperacionRepositorio;
    private final IAuditoriaMfaRepositorio auditoriaRepositorio;
    private final CifradoMfaServicio cifrado;
    private final TotpServicio totp;
    private final QrServicio qr;
    private final PasswordEncoder passwordEncoder;

    @Value("${consultorio.mfa.emisor:Centro de Salud José Olaya Balandra}")
    private String emisor;

    @Transactional(readOnly = true)
    @Override
    public boolean estaHabilitado(Integer idUsuario) {
        return mfaRepositorio.existsByUsuarioIdAndHabilitadoTrue(idUsuario);
    }

    @Transactional(readOnly = true)
    @Override
    public MfaEstadoResponse estado(String nombreUsuario) {

        Usuario usuario = usuario(nombreUsuario);

        return mfaRepositorio.findByUsuarioId(usuario.getId())
                .filter(UsuarioMfa::isHabilitado)
                .map(m -> new MfaEstadoResponse(true, m.getFechaHabilitacion(),
                        recuperacionRepositorio.countByUsuarioMfaIdAndUsadoFalse(m.getId())))
                .orElseGet(() -> new MfaEstadoResponse(false, null, 0));
    }

    @Transactional
    @Override
    public MfaConfiguracionResponse iniciarConfiguracion(String nombreUsuario) {

        Usuario usuario = usuario(nombreUsuario);

        UsuarioMfa mfa = mfaRepositorio.buscarParaActualizar(usuario.getId()).orElse(null);

        if (mfa != null && mfa.isHabilitado()) {
            throw new IllegalArgumentException("La verificación en dos pasos ya está activada en tu cuenta.");
        }

        String secreto = totp.generarSecreto();

        if (mfa == null) {
            mfa = UsuarioMfa.builder().usuario(usuario).build();
        }

        // Si había una configuración sin terminar, se reemplaza: el secreto anterior queda inutilizable.
        mfa.setSecretoCifrado(cifrado.cifrar(secreto, usuario.getId()));
        mfa.setHabilitado(false);
        mfa.setUltimoPasoUsado(null);
        mfa.setIntentosFallidos(0);
        mfa.setBloqueadoHasta(null);
        mfaRepositorio.save(mfa);

        auditar(usuario, EventoMfa.CONFIGURACION_INICIADA, null);

        String uri = construirUri(usuario.getUsuario(), secreto);

        return new MfaConfiguracionResponse(secreto, uri, qr.generarDataUri(uri));
    }

    /**
     * Transacción propia: el contador de intentos, el bloqueo temporal y el paso TOTP usado (anti-reutilización)
     * se guardan aunque la operación que lo invoca se revierta.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = MfaException.class)
    @Override
    public boolean confirmarCodigoTotp(Integer idUsuario, String codigo) {

        Usuario usuario = usuarioRepositorio.findById(idUsuario)
                .orElseThrow(() -> new EntityNotFoundException("No existe el usuario"));

        UsuarioMfa mfa = mfaHabilitadoBloqueado(usuario);

        // Si la cuenta ya está bloqueada, el 429 se propaga tal cual.
        validarNoBloqueado(mfa);

        try {
            verificarTotp(usuario, mfa, codigo);
            return true;
        } catch (MfaException e) {
            // Código incorrecto (el fallo ya quedó contado y auditado por registrarFallo).
            return false;
        }
    }

    @Transactional(noRollbackFor = MfaException.class)
    @Override
    public MfaActivacionResponse activar(String nombreUsuario, String codigo) {

        Usuario usuario = usuario(nombreUsuario);

        UsuarioMfa mfa = mfaRepositorio.buscarParaActualizar(usuario.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Primero inicia la configuración de la verificación en dos pasos."));

        if (mfa.isHabilitado()) {
            throw new IllegalArgumentException("La verificación en dos pasos ya está activada en tu cuenta.");
        }

        verificarTotp(usuario, mfa, codigo);

        mfa.setHabilitado(true);
        mfa.setFechaHabilitacion(LocalDateTime.now());
        mfaRepositorio.save(mfa);

        List<String> codigos = generarCodigosRecuperacion(mfa);

        auditar(usuario, EventoMfa.ACTIVADO, null);
        log.info("MFA activado para el usuario id={}", usuario.getId());

        return new MfaActivacionResponse(codigos);
    }

    @Transactional(noRollbackFor = MfaException.class)
    @Override
    public void desactivar(String nombreUsuario, String claveAcceso, String codigo) {

        Usuario usuario = usuario(nombreUsuario);
        UsuarioMfa mfa = mfaHabilitadoBloqueado(usuario);

        confirmarIdentidad(usuario, mfa, claveAcceso, codigo);

        recuperacionRepositorio.deleteAllByUsuarioMfaId(mfa.getId());
        mfaRepositorio.delete(mfa);

        auditar(usuario, EventoMfa.DESACTIVADO, null);
        log.info("MFA desactivado para el usuario id={}", usuario.getId());
    }

    @Transactional(noRollbackFor = MfaException.class)
    @Override
    public MfaActivacionResponse regenerarCodigosRecuperacion(String nombreUsuario, String claveAcceso,
                                                              String codigo) {

        Usuario usuario = usuario(nombreUsuario);
        UsuarioMfa mfa = mfaHabilitadoBloqueado(usuario);

        confirmarIdentidad(usuario, mfa, claveAcceso, codigo);

        List<String> codigos = generarCodigosRecuperacion(mfa);

        auditar(usuario, EventoMfa.CODIGOS_REGENERADOS, null);

        return new MfaActivacionResponse(codigos);
    }

    @Transactional(noRollbackFor = MfaException.class)
    @Override
    public void verificarLogin(Usuario usuario, String codigo, boolean recuperacion) {

        UsuarioMfa mfa = mfaHabilitadoBloqueado(usuario);

        if (recuperacion) {
            consumirCodigoRecuperacion(usuario, mfa, codigo);
        } else {
            verificarTotp(usuario, mfa, codigo);
        }

        auditar(usuario, EventoMfa.LOGIN_VERIFICADO, recuperacion ? "Con código de recuperación" : null);
    }

    /* ------------------------------ Apoyo ------------------------------ */

    private Usuario usuario(String nombreUsuario) {
        return usuarioRepositorio.findByUsuario(nombreUsuario)
                .orElseThrow(() -> new EntityNotFoundException("No existe el usuario"));
    }

    private UsuarioMfa mfaHabilitadoBloqueado(Usuario usuario) {

        return mfaRepositorio.buscarParaActualizar(usuario.getId())
                .filter(UsuarioMfa::isHabilitado)
                .orElseThrow(() -> new IllegalArgumentException(
                        "La verificación en dos pasos no está activada en tu cuenta."));
    }

    /** Pide contraseña + código (TOTP o de recuperación) para operaciones sensibles. */
    private void confirmarIdentidad(Usuario usuario, UsuarioMfa mfa, String claveAcceso, String codigo) {

        validarNoBloqueado(mfa);

        if (claveAcceso == null || !passwordEncoder.matches(claveAcceso, usuario.getClaveAcceso())) {
            throw registrarFallo(usuario, mfa, "Contraseña incorrecta en confirmación",
                    "La contraseña no es correcta.");
        }

        if (esFormatoTotp(codigo)) {
            verificarTotp(usuario, mfa, codigo);
        } else {
            consumirCodigoRecuperacion(usuario, mfa, codigo);
        }
    }

    private void verificarTotp(Usuario usuario, UsuarioMfa mfa, String codigo) {

        validarNoBloqueado(mfa);

        String limpio = codigo == null ? "" : codigo.trim();

        if (!esFormatoTotp(limpio)) {
            throw registrarFallo(usuario, mfa, "Formato de código inválido", mensajeCodigoInvalido());
        }

        String secreto = cifrado.descifrar(mfa.getSecretoCifrado(), usuario.getId());
        Long paso = totp.pasoValido(secreto, limpio, mfa.getUltimoPasoUsado());

        if (paso == null) {
            throw registrarFallo(usuario, mfa, "Código TOTP incorrecto o ya usado", mensajeCodigoInvalido());
        }

        mfa.setUltimoPasoUsado(paso);
        reiniciarIntentos(mfa);
    }

    private void consumirCodigoRecuperacion(Usuario usuario, UsuarioMfa mfa, String codigo) {

        validarNoBloqueado(mfa);

        String normalizado = normalizarCodigoRecuperacion(codigo);

        UsuarioMfaCodigoRecuperacion coincidencia = null;

        if (normalizado.length() == LONGITUD_CODIGO_RECUPERACION) {
            for (UsuarioMfaCodigoRecuperacion c
                    : recuperacionRepositorio.findAllByUsuarioMfaIdAndUsadoFalse(mfa.getId())) {
                if (passwordEncoder.matches(normalizado, c.getCodigoHash())) {
                    coincidencia = c;
                    break;
                }
            }
        }

        if (coincidencia == null) {
            throw registrarFallo(usuario, mfa, "Código de recuperación incorrecto", mensajeCodigoInvalido());
        }

        coincidencia.setUsado(true);
        coincidencia.setFechaUso(LocalDateTime.now());
        recuperacionRepositorio.save(coincidencia);

        reiniciarIntentos(mfa);

        auditar(usuario, EventoMfa.CODIGO_RECUPERACION_USADO, null);
        log.info("Código de recuperación MFA usado por el usuario id={}", usuario.getId());
    }

    private void validarNoBloqueado(UsuarioMfa mfa) {

        LocalDateTime hasta = mfa.getBloqueadoHasta();

        if (hasta == null) {
            return;
        }

        if (hasta.isAfter(LocalDateTime.now())) {
            long minutos = Math.max(1, Duration.between(LocalDateTime.now(), hasta).toMinutes() + 1);
            throw new MfaException(HttpStatus.TOO_MANY_REQUESTS, CODIGO_BLOQUEADO,
                    "Demasiados intentos fallidos. Intenta nuevamente en " + minutos + " minuto(s).");
        }

        reiniciarIntentos(mfa);
        mfaRepositorio.save(mfa);
    }

    /** Registra el fallo y devuelve la excepción a lanzar; contador y auditoría se guardan (noRollbackFor). */
    private MfaException registrarFallo(Usuario usuario, UsuarioMfa mfa, String detalle, String mensaje) {

        mfa.setIntentosFallidos(mfa.getIntentosFallidos() + 1);

        auditar(usuario, EventoMfa.CODIGO_INVALIDO, detalle);

        if (mfa.getIntentosFallidos() >= MAXIMO_INTENTOS) {

            mfa.setBloqueadoHasta(LocalDateTime.now().plusMinutes(MINUTOS_BLOQUEO));
            mfa.setIntentosFallidos(0);
            mfaRepositorio.save(mfa);

            auditar(usuario, EventoMfa.BLOQUEO_TEMPORAL, "Bloqueo de " + MINUTOS_BLOQUEO + " minutos");
            log.warn("MFA bloqueado temporalmente para el usuario id={}", usuario.getId());

            return new MfaException(HttpStatus.TOO_MANY_REQUESTS, CODIGO_BLOQUEADO,
                    "Demasiados intentos fallidos. Intenta nuevamente en " + MINUTOS_BLOQUEO + " minutos.");
        }

        mfaRepositorio.save(mfa);

        return new MfaException(HttpStatus.BAD_REQUEST, CODIGO_INVALIDO, mensaje);
    }

    private String mensajeCodigoInvalido() {
        return "El código no es válido o ya expiró.";
    }

    private void reiniciarIntentos(UsuarioMfa mfa) {
        mfa.setIntentosFallidos(0);
        mfa.setBloqueadoHasta(null);
    }

    private boolean esFormatoTotp(String codigo) {
        return codigo != null && codigo.trim().matches("\\d{6}");
    }

    private List<String> generarCodigosRecuperacion(UsuarioMfa mfa) {

        recuperacionRepositorio.deleteAllByUsuarioMfaId(mfa.getId());

        List<String> visibles = new ArrayList<>();
        List<UsuarioMfaCodigoRecuperacion> guardar = new ArrayList<>();

        for (int i = 0; i < TOTAL_CODIGOS_RECUPERACION; i++) {

            String plano = codigoAleatorio();

            visibles.add(plano.substring(0, 5) + "-" + plano.substring(5));
            guardar.add(UsuarioMfaCodigoRecuperacion.builder()
                    .usuarioMfa(mfa)
                    .codigoHash(passwordEncoder.encode(plano))
                    .build());
        }

        recuperacionRepositorio.saveAll(guardar);

        return visibles;
    }

    private String codigoAleatorio() {

        StringBuilder sb = new StringBuilder(LONGITUD_CODIGO_RECUPERACION);

        for (int i = 0; i < LONGITUD_CODIGO_RECUPERACION; i++) {
            sb.append(ALFABETO_RECUPERACION.charAt(RANDOM.nextInt(ALFABETO_RECUPERACION.length())));
        }

        return sb.toString();
    }

    private String normalizarCodigoRecuperacion(String codigo) {
        return codigo == null ? "" : codigo.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }

    private String construirUri(String nombreUsuario, String secreto) {

        String emisorCodificado = codificar(emisor);

        return "otpauth://totp/" + emisorCodificado + ":" + codificar(nombreUsuario)
                + "?secret=" + secreto
                + "&issuer=" + emisorCodificado
                + "&algorithm=SHA1&digits=6&period=30";
    }

    private String codificar(String texto) {
        return URLEncoder.encode(texto, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private void auditar(Usuario usuario, EventoMfa evento, String detalle) {

        auditoriaRepositorio.save(AuditoriaMfa.builder()
                .usuario(usuario)
                .evento(evento)
                .detalle(detalle)
                .ip(ipCliente())
                .build());
    }

    private String ipCliente() {

        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            return attrs.getRequest().getRemoteAddr();
        }

        return null;
    }
}
