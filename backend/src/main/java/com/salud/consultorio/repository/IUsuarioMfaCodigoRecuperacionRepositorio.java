package com.salud.consultorio.repository;

import com.salud.consultorio.model.entity.UsuarioMfaCodigoRecuperacion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface IUsuarioMfaCodigoRecuperacionRepositorio
        extends JpaRepository<UsuarioMfaCodigoRecuperacion, Integer> {

    List<UsuarioMfaCodigoRecuperacion> findAllByUsuarioMfaIdAndUsadoFalse(Integer idUsuarioMfa);

    long countByUsuarioMfaIdAndUsadoFalse(Integer idUsuarioMfa);

    void deleteAllByUsuarioMfaId(Integer idUsuarioMfa);
}
