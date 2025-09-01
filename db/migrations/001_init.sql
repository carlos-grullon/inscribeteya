-- 001_init.sql
-- Esquema inicial para el sistema de inscripción de talleres
-- Tablas: talleres, usuarios, inscripciones
-- Incluye integridad referencial, unicidades y triggers para gestionar cupos

-- Recomendado: ejecutar dentro de una transacción
BEGIN;

-- Extensiones opcionales (descomentar si usas UUIDs)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- CITEXT extension para email case-insensitive (debe existir antes de usarla)
CREATE EXTENSION IF NOT EXISTS citext;

-- Tabla de talleres
CREATE TABLE IF NOT EXISTS public.talleres (
  id            BIGSERIAL PRIMARY KEY,
  nombre        TEXT NOT NULL UNIQUE,
  cupo_maximo   INTEGER NOT NULL CHECK (cupo_maximo >= 0),
  cupo_disponible INTEGER NOT NULL CHECK (cupo_disponible >= 0 AND cupo_disponible <= cupo_maximo),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Asegurar que al crear un taller, por defecto el cupo disponible = cupo máximo
CREATE OR REPLACE FUNCTION public.talleres_set_defaults()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.cupo_disponible IS NULL THEN
    NEW.cupo_disponible := NEW.cupo_maximo;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_talleres_set_defaults ON public.talleres;
CREATE TRIGGER trg_talleres_set_defaults
BEFORE INSERT ON public.talleres
FOR EACH ROW EXECUTE FUNCTION public.talleres_set_defaults();

-- Mantener updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_talleres_touch ON public.talleres;
CREATE TRIGGER trg_talleres_touch
BEFORE UPDATE ON public.talleres
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Tabla de usuarios
CREATE TABLE IF NOT EXISTS public.usuarios (
  id          BIGSERIAL PRIMARY KEY,
  nombre      TEXT NOT NULL,
  email       CITEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_usuarios_touch ON public.usuarios;
CREATE TRIGGER trg_usuarios_touch
BEFORE UPDATE ON public.usuarios
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Tabla de inscripciones
CREATE TABLE IF NOT EXISTS public.inscripciones (
  id                BIGSERIAL PRIMARY KEY,
  usuario_id        BIGINT NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  taller_id         BIGINT NOT NULL REFERENCES public.talleres(id) ON DELETE CASCADE,
  fecha_inscripcion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (usuario_id, taller_id)
);

-- Índices útiles
CREATE INDEX IF NOT EXISTS idx_inscripciones_usuario ON public.inscripciones(usuario_id);
CREATE INDEX IF NOT EXISTS idx_inscripciones_taller ON public.inscripciones(taller_id);

-- Reglas/Triggers para controlar cupos:
-- 1) Antes de insertar una inscripción: validar cupo y decrementar cupo_disponible
CREATE OR REPLACE FUNCTION public.inscripciones_before_insert()
RETURNS TRIGGER AS $$
DECLARE
  disponible INTEGER;
BEGIN
  -- Verificar cupo disponible del taller
  SELECT t.cupo_disponible INTO disponible
  FROM public.talleres t
  WHERE t.id = NEW.taller_id
  FOR UPDATE; -- bloquea la fila para evitar condiciones de carrera

  IF disponible IS NULL THEN
    RAISE EXCEPTION 'Taller % no existe', NEW.taller_id USING ERRCODE = '23503';
  END IF;

  IF disponible <= 0 THEN
    RAISE EXCEPTION 'No hay cupos disponibles para el taller %', NEW.taller_id USING ERRCODE = '23514';
  END IF;

  -- Decrementar cupo disponible
  UPDATE public.talleres
  SET cupo_disponible = cupo_disponible - 1,
      updated_at = NOW()
  WHERE id = NEW.taller_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inscripciones_before_insert ON public.inscripciones;
CREATE TRIGGER trg_inscripciones_before_insert
BEFORE INSERT ON public.inscripciones
FOR EACH ROW EXECUTE FUNCTION public.inscripciones_before_insert();

-- 2) Al eliminar una inscripción: incrementar cupo_disponible
CREATE OR REPLACE FUNCTION public.inscripciones_after_delete()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.talleres
  SET cupo_disponible = cupo_disponible + 1,
      updated_at = NOW()
  WHERE id = OLD.taller_id;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inscripciones_after_delete ON public.inscripciones;
CREATE TRIGGER trg_inscripciones_after_delete
AFTER DELETE ON public.inscripciones
FOR EACH ROW EXECUTE FUNCTION public.inscripciones_after_delete();

COMMIT;
