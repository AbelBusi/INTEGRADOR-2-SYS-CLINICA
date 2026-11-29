package com.salud.consultorio.auth.impl;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.Map;

/** Genera el QR como PNG en data URI (usa solo zxing-core; el PNG se dibuja con ImageIO). */
@Component
public class QrServicio {

    private static final int PIXELES_POR_MODULO = 6;

    public String generarDataUri(String contenido) {

        try {
            BitMatrix matriz = new QRCodeWriter().encode(
                    contenido, BarcodeFormat.QR_CODE, 0, 0,
                    Map.of(EncodeHintType.MARGIN, 2,
                            EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M));

            int ancho = matriz.getWidth() * PIXELES_POR_MODULO;
            int alto = matriz.getHeight() * PIXELES_POR_MODULO;

            BufferedImage imagen = new BufferedImage(ancho, alto, BufferedImage.TYPE_INT_RGB);

            for (int y = 0; y < alto; y++) {
                for (int x = 0; x < ancho; x++) {
                    boolean negro = matriz.get(x / PIXELES_POR_MODULO, y / PIXELES_POR_MODULO);
                    imagen.setRGB(x, y, negro ? 0x000000 : 0xFFFFFF);
                }
            }

            ByteArrayOutputStream salida = new ByteArrayOutputStream();
            ImageIO.write(imagen, "png", salida);

            return "data:image/png;base64," + Base64.getEncoder().encodeToString(salida.toByteArray());

        } catch (WriterException | IOException e) {
            throw new IllegalStateException("No se pudo generar el código QR.");
        }
    }
}
