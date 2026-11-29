package com.salud.consultorio.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
@Builder(toBuilder = true)
@Table(name = "usuario_mfa")
public class UsuarioMfa {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_usuario_mfa")
    private Integer id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_usuario", nullable = false, unique = true)
    private Usuario usuario;

    /** Secreto TOTP cifrado con AES-GCM (Base64). Nunca se devuelve después de la activación. */
    @Column(name = "secreto_cifrado", nullable = false, length = 255)
    private String secretoCifrado;

    @Column(name = "habilitado", nullable = false)
    @Builder.Default
    private boolean habilitado = false;

    @Column(name = "fec_habilitacion")
    private LocalDateTime fechaHabilitacion;

    @Column(name = "intentos_fallidos", nullable = false)
    @Builder.Default
    private int intentosFallidos = 0;

    @Column(name = "bloqueado_hasta")
    private LocalDateTime bloqueadoHasta;

    /** Último intervalo de 30 s aceptado: impide reutilizar el mismo código. */
    @Column(name = "ultimo_paso_usado")
    private Long ultimoPasoUsado;

    @CreationTimestamp
    @Column(name = "fec_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

    @UpdateTimestamp
    @Column(name = "fec_actualizacion", nullable = false)
    private LocalDateTime fechaActualizacion;

}