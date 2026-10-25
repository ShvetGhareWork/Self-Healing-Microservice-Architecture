package com.example.clinical.repository;

import org.springframework.data.repository.NoRepositoryBean;
import org.springframework.data.repository.Repository;

import java.util.Optional;

/**
 * Base repository contract for append-only clinical records.
 * Deliberately excludes delete, deleteAll, deleteById, and mutating update operations.
 */
@NoRepositoryBean
public interface ImmutableRepository<T, ID> extends Repository<T, ID> {

    <S extends T> S save(S entity);

    <S extends T> Iterable<S> saveAll(Iterable<S> entities);

    Optional<T> findById(ID id);

    boolean existsById(ID id);

    Iterable<T> findAll();

    long count();
}
