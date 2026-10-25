package com.example.clinical.repository;

import com.example.clinical.domain.entity.MedicineCatalog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MedicineCatalogRepository extends JpaRepository<MedicineCatalog, Long> {

    @Query(value = """
            SELECT * FROM medicine_catalog 
            WHERE name ILIKE CONCAT('%', :query, '%') 
               OR short_composition1 ILIKE CONCAT('%', :query, '%') 
            ORDER BY 
               CASE WHEN name ILIKE CONCAT(:query, '%') THEN 0 ELSE 1 END,
               name ASC
            """, nativeQuery = true)
    List<MedicineCatalog> searchMedicines(@Param("query") String query, Pageable pageable);
}
