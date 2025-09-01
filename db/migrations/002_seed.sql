-- 002_seed.sql
-- Datos iniciales para talleres culturales, usuarios e inscripciones de ejemplo
BEGIN;

-- Talleres de ejemplo
INSERT INTO public.talleres (nombre, cupo_maximo)
VALUES
  ('Danza Contemporánea', 25),
  ('Teatro Inicial', 20),
  ('Pintura al Óleo', 15),
  ('Fotografía Digital', 18)
ON CONFLICT (nombre) DO NOTHING;

-- Usuarios de ejemplo
INSERT INTO public.usuarios (nombre, email)
VALUES
  ('Ana Gómez', 'ana@example.com'),
  ('Luis Pérez', 'luis@example.com'),
  ('María López', 'maria@example.com')
ON CONFLICT (email) DO NOTHING;

-- Inscripciones de ejemplo (evita duplicados por unique(usuario_id, taller_id))
INSERT INTO public.inscripciones (usuario_id, taller_id)
SELECT u.id, t.id
FROM public.usuarios u
JOIN public.talleres t ON t.nombre = 'Teatro Inicial'
WHERE u.email IN ('ana@example.com', 'luis@example.com')
ON CONFLICT (usuario_id, taller_id) DO NOTHING;

INSERT INTO public.inscripciones (usuario_id, taller_id)
SELECT u.id, t.id
FROM public.usuarios u
JOIN public.talleres t ON t.nombre = 'Pintura al Óleo'
WHERE u.email IN ('maria@example.com')
ON CONFLICT (usuario_id, taller_id) DO NOTHING;

COMMIT;
