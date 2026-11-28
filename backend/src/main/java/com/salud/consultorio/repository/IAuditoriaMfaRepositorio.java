package com.salud.consultorio.repository;

import com.salud.consultorio.model.entity.AuditoriaMfa;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface IAuditoriaMfaRepositorio extends JpaRepository<AuditoriaMfa, Integer> {
}
