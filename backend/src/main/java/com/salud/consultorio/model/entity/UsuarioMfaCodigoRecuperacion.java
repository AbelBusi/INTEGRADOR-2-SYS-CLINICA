package com.salud.consultorio.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
@Builder(toBuilder = true)
@Table(name = "usuario_mfa_recuperacion")
public class UsuarioMfaCodigoRecuperacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_codigo_recuperacion")
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_usuario_mfa", nullable = false)
    private UsuarioMfa usuarioMfa;

    /** Hash BCrypt del código; el código en texto plano solo se muestra una vez. */
    @Column(name = "codigo_hash", nullable = false, length = 100)
    private String codigoHash;

    @Column(name = "usado", nullable = false)
    @Builder.Default
    private boolean usado = false;

    @Column(name = "fec_uso")
    private LocalDateTime fechaUso;

    @CreationTimestamp
    @Column(name = "fec_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

}