package com.salud.consultorio.repository;

import com.salud.consultorio.model.entity.UsuarioMfa;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface IUsuarioMfaRepositorio extends JpaRepository<UsuarioMfa, Integer> {

    Optional<UsuarioMfa> findByUsuarioId(Integer idUsuario);

    boolean existsByUsuarioIdAndHabilitadoTrue(Integer idUsuario);

    /** Con bloqueo de fila: evita que intentos simultáneos esquiven el límite o reutilicen un código. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM UsuarioMfa m WHERE m.usuario.id = :idUsuario")
    Optional<UsuarioMfa> buscarParaActualizar(@Param("idUsuario") Integer idUsuario);
}