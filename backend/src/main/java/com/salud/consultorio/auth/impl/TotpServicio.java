package com.salud.consultorio.auth.impl;

import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;

/** TOTP (RFC 6238): HMAC-SHA1, 6 dígitos, intervalos de 30 s. Compatible con Google Authenticator. */
@Component
public class TotpServicio {

    private static final int PERIODO_SEGUNDOS = 30;
    private static final int DIGITOS = 6;
    /** Tolera ±1 intervalo por diferencia de reloj entre el teléfono y el servidor. */
    private static final int VENTANA = 1;
    private static final int BYTES_SECRETO = 20;
    private static final String ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final SecureRandom RANDOM = new SecureRandom();

    public String generarSecreto() {
        byte[] bytes = new byte[BYTES_SECRETO];
        RANDOM.nextBytes(bytes);
        return codificarBase32(bytes);
    }

    /**
     * Devuelve el intervalo al que pertenece el código, o null si no es válido.
     * Se rechazan intervalos iguales o anteriores al último usado (un código sirve una sola vez).
     */
    public Long pasoValido(String secretoBase32, String codigo, Long ultimoPasoUsado) {

        byte[] clave = decodificarBase32(secretoBase32);
        long actual = Instant.now().getEpochSecond() / PERIODO_SEGUNDOS;
        byte[] recibido = codigo.getBytes(StandardCharsets.UTF_8);

        Long coincidencia = null;

        for (int d = -VENTANA; d <= VENTANA; d++) {

            long paso = actual + d;

            if (ultimoPasoUsado != null && paso <= ultimoPasoUsado) {
                continue;
            }

            byte[] esperado = generar(clave, paso).getBytes(StandardCharsets.UTF_8);

            if (MessageDigest.isEqual(esperado, recibido)) {
                coincidencia = paso;
            }
        }

        return coincidencia;
    }

    private String generar(byte[] clave, long paso) {

        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(clave, "HmacSHA1"));

            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(paso).array());

            int desplazamiento = hash[hash.length - 1] & 0x0F;
            int binario = ((hash[desplazamiento] & 0x7F) << 24)
                    | ((hash[desplazamiento + 1] & 0xFF) << 16)
                    | ((hash[desplazamiento + 2] & 0xFF) << 8)
                    | (hash[desplazamiento + 3] & 0xFF);

            int modulo = 1;
            for (int i = 0; i < DIGITOS; i++) {
                modulo *= 10;
            }

            return String.format("%0" + DIGITOS + "d", binario % modulo);

        } catch (Exception e) {
            throw new IllegalStateException("No se pudo calcular el código de verificación.");
        }
    }

    private String codificarBase32(byte[] datos) {

        StringBuilder salida = new StringBuilder();
        int buffer = 0;
        int bits = 0;

        for (byte b : datos) {
            buffer = (buffer << 8) | (b & 0xFF);
            bits += 8;

            while (bits >= 5) {
                salida.append(ALFABETO.charAt((buffer >> (bits - 5)) & 31));
                bits -= 5;
            }
        }

        if (bits > 0) {
            salida.append(ALFABETO.charAt((buffer << (5 - bits)) & 31));
        }

        return salida.toString();
    }

    private byte[] decodificarBase32(String texto) {

        ByteBuffer salida = ByteBuffer.allocate(texto.length() * 5 / 8 + 1);
        int buffer = 0;
        int bits = 0;

        for (char c : texto.toCharArray()) {

            int valor = ALFABETO.indexOf(c);

            if (valor < 0) {
                continue;
            }

            buffer = (buffer << 5) | valor;
            bits += 5;

            if (bits >= 8) {
                salida.put((byte) ((buffer >> (bits - 8)) & 0xFF));
                bits -= 8;
            }
        }

        byte[] resultado = new byte[salida.position()];
        salida.flip();
        salida.get(resultado);
        return resultado;
    }
}
