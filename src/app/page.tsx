"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Modal from "@/components/Modal";

type Taller = {
  id: number;
  nombre: string;
  cupo_maximo: number;
  cupo_disponible: number;
  inscritos: number;
};

type Inscrito = {
  id: number;
  nombre: string;
  email: string;
  fecha_inscripcion: string;
};

export default function Home() {
  const [talleres, setTalleres] = useState<Taller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Taller | null>(null);
  const [showInscritos, setShowInscritos] = useState(false);
  const [inscritos, setInscritos] = useState<Inscrito[]>([]);
  const [loadingInscritos, setLoadingInscritos] = useState(false);
  const [errorInscritos, setErrorInscritos] = useState<string | null>(null);

  const hasCupo = useMemo(
    () => (t: Taller) => t.cupo_disponible > 0,
    []
  );

  async function load() {
    try {
      setLoading(true);
      const res = await fetch("/api/talleres", { cache: "no-store" });
      if (!res.ok) throw new Error("No se pudo cargar talleres");
      const data: Taller[] = await res.json();
      setTalleres(data);
      setError(null);
    } catch (e: any) {
      setError(e.message ?? "Error cargando talleres");
    } finally {
      setLoading(false);
    }
  }

  async function verInscritos(t: Taller) {
    setSelected(t);
    setShowInscritos(true);
    setLoadingInscritos(true);
    setErrorInscritos(null);
    try {
      const res = await fetch(`/api/talleres/${t.id}/inscritos`, { cache: "no-store" });
      const data: Inscrito[] = await res.json();
      if (!res.ok) throw new Error((data as any)?.error || "No se pudo cargar inscritos");
      setInscritos(data);
    } catch (e: any) {
      setErrorInscritos(e.message ?? "Error cargando inscritos");
    } finally {
      setLoadingInscritos(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="min-h-screen p-6 sm:p-10 font-sans bg-gradient-to-b from-white to-gray-50 text-gray-900">
      <div className="max-w-3xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold">Sistema de Inscripción de Talleres</h1>
          <p className="text-gray-600 mt-2">Bienvenido. Elige un taller y completa tus datos para inscribirte.</p>
        </header>

        {loading && <p>Cargando talleres...</p>}
        {error && <p className="text-red-600">{error}</p>}

        {!loading && !error && (
          <ul className="space-y-3 mb-10">
            {talleres.map((t) => (
              <li key={t.id} className="border rounded-lg p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">{t.nombre}</p>
                  <p className="text-sm text-gray-600">
                    Inscritos: {t.inscritos} / {t.cupo_maximo} · Cupo disponible: {t.cupo_disponible}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="px-3 py-2 rounded border hover:bg-gray-50"
                    onClick={() => verInscritos(t)}
                  >
                    Ver inscritos
                  </button>
                  {hasCupo(t) ? (
                    <Link
                      href={`/talleres/${t.id}`}
                      className="px-4 py-2 rounded font-medium bg-blue-600 text-white hover:bg-blue-700"
                    >
                      Inscribirme
                    </Link>
                  ) : (
                    <span className="px-4 py-2 rounded font-medium bg-gray-200 text-gray-500 cursor-not-allowed">
                      Sin cupo
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

      </div>

      <Modal
        open={showInscritos}
        title={selected ? `Inscritos: ${selected.nombre}` : 'Inscritos'}
        onClose={() => setShowInscritos(false)}
      >
        {loadingInscritos && <p>Cargando...</p>}
        {errorInscritos && <p className="text-red-600">{errorInscritos}</p>}
        {!loadingInscritos && !errorInscritos && (
          inscritos.length > 0 ? (
            <ul className="divide-y">
              {inscritos.map((i) => (
                <li key={i.id} className="py-2">
                  <p className="font-medium">{i.nombre}</p>
                  <p className="text-sm text-gray-600">{i.email}</p>
                  <p className="text-xs text-gray-500">{new Date(i.fecha_inscripcion).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-600">No hay inscritos todavía.</p>
          )
        )}
      </Modal>
    </div>
  );
}
