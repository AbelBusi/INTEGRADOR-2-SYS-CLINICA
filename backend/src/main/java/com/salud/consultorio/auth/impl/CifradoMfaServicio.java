package com.salud.consultorio.auth.impl;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

/** Cifrado reversible AES-256-GCM del secreto TOTP. La clave viene de una variable de entorno. */
@Component
public class CifradoMfaServicio {

    private static final int LONGITUD_IV = 12;
    private static final int BITS_TAG = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    @Value("${consultorio.mfa.cifrado-clave}")
    private String claveBase64;

    private SecretKeySpec clave;

    @PostConstruct
    void iniciar() {

        byte[] bytes;

        try {
            bytes = Base64.getDecoder().decode(claveBase64.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("MFA_CIFRADO_CLAVE debe estar en Base64.");
        }

        if (bytes.length != 32) {
            throw new IllegalStateException("MFA_CIFRADO_CLAVE debe tener 32 bytes (Base64 de 256 bits).");
        }

        clave = new SecretKeySpec(bytes, "AES");
    }

    /** El id del usuario va como dato asociado: un secreto copiado a otra cuenta no se puede descifrar. */
    public String cifrar(String plano, Integer idUsuario) {

        try {
            byte[] iv = new byte[LONGITUD_IV];
            RANDOM.nextBytes(iv);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, clave, new GCMParameterSpec(BITS_TAG, iv));
            cipher.updateAAD(aad(idUsuario));

            byte[] cifrado = cipher.doFinal(plano.getBytes(StandardCharsets.UTF_8));

            byte[] salida = new byte[iv.length + cifrado.length];
            System.arraycopy(iv, 0, salida, 0, iv.length);
            System.arraycopy(cifrado, 0, salida, iv.length, cifrado.length);

            return Base64.getEncoder().encodeToString(salida);

        } catch (Exception e) {
            throw new IllegalStateException("No se pudo proteger el secreto de verificación.");
        }
    }

    public String descifrar(String cifradoBase64, Integer idUsuario) {

        try {
            byte[] entrada = Base64.getDecoder().decode(cifradoBase64);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, clave,
                    new GCMParameterSpec(BITS_TAG, entrada, 0, LONGITUD_IV));
            cipher.updateAAD(aad(idUsuario));

            return new String(cipher.doFinal(entrada, LONGITUD_IV, entrada.length - LONGITUD_IV),
                    StandardCharsets.UTF_8);

        } catch (Exception e) {
            throw new IllegalStateException("No se pudo leer el secreto de verificación.");
        }
    }

    private byte[] aad(Integer idUsuario) {
        return ("usuario-mfa:" + idUsuario).getBytes(StandardCharsets.UTF_8);
    }
}
