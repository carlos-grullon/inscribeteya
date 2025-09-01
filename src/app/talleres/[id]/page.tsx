"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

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

export default function TallerInscripcionPage() {
  const params = useParams();
  const tallerId = Number(params?.id);

  const [taller, setTaller] = useState<Taller | null>(null);
  const [loadingTaller, setLoadingTaller] = useState(true);
  const [errorTaller, setErrorTaller] = useState<string | null>(null);

  const [inscritos, setInscritos] = useState<Inscrito[]>([]);
  const [loadingInscritos, setLoadingInscritos] = useState(true);
  const [errorInscritos, setErrorInscritos] = useState<string | null>(null);

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const hasCupo = useMemo(() => (t: Taller | null) => !!t && t.cupo_disponible > 0, []);
  const isValidName = useMemo(() => nombre.trim().length >= 3, [nombre]);
  const isValidEmail = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), [email]);
  const canSubmit = useMemo(() => hasCupo(taller) && isValidName && isValidEmail && !submitting, [hasCupo, isValidEmail, isValidName, submitting, taller]);

  async function loadTaller() {
    try {
      setLoadingTaller(true);
      const res = await fetch("/api/talleres", { cache: "no-store" });
      if (!res.ok) throw new Error("No se pudo cargar el taller");
      const data: Taller[] = await res.json();
      const found = data.find((x) => Number(x.id) === tallerId) || null;
      if (!found) throw new Error("Taller no encontrado");
      setTaller(found);
      setErrorTaller(null);
    } catch (e: any) {
      setErrorTaller(e.message ?? "Error cargando taller");
    } finally {
      setLoadingTaller(false);
    }
  }

  async function loadInscritos() {
    try {
      setLoadingInscritos(true);
      const res = await fetch(`/api/talleres/${tallerId}/inscritos`, { cache: "no-store" });
      const data: Inscrito[] = await res.json();
      if (!res.ok) throw new Error((data as any)?.error || "No se pudo cargar inscritos");
      setInscritos(data);
      setErrorInscritos(null);
    } catch (e: any) {
      setErrorInscritos(e.message ?? "Error cargando inscritos");
    } finally {
      setLoadingInscritos(false);
    }
  }

  useEffect(() => {
    loadTaller();
    loadInscritos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tallerId]);

  async function inscribirse(e: React.FormEvent) {
    e.preventDefault();
    if (!taller) return;
    if (!isValidName || !isValidEmail) {
      setMessage(!isValidName ? "El nombre debe tener al menos 3 caracteres" : "Ingresa un email válido");
      return;
    }
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/inscripciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tallerId: taller.id, nombre, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Error al inscribirse");
      setMessage("Inscripción registrada ✔");
      setNombre("");
      setEmail("");
      await Promise.all([loadTaller(), loadInscritos()]);
    } catch (e: any) {
      setMessage(e.message ?? "Error al inscribirse");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen p-6 sm:p-10 font-sans bg-gradient-to-b from-white to-gray-50 text-gray-900">
      <div className="max-w-3xl mx-auto">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Inscripción - Taller de {taller?.nombre}</h1>
            {taller && (
              <p className="text-gray-600 mt-1">{taller.nombre} · Inscritos {taller.inscritos}/{taller.cupo_maximo} · Cupo disponible {taller.cupo_disponible}</p>
            )}
          </div>
          <Link href="/" className="text-blue-600 hover:text-blue-700">← Volver</Link>
        </header>

        {loadingTaller && <p>Cargando taller...</p>}
        {errorTaller && <p className="text-red-600">{errorTaller}</p>}

        {!loadingTaller && !errorTaller && (
          <section className="border rounded-2xl bg-white shadow-sm ring-1 ring-black/5 overflow-hidden mb-8">
            <div className="px-5 py-4 border-b border-slate-200 bg-gray-50">
              <h2 className="text-lg font-semibold text-slate-900">Formulario de inscripción</h2>
            </div>
            <form onSubmit={inscribirse} className="p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col">
                  <label className="text-sm text-gray-600 mb-1">Nombre</label>
                  <input
                    className={`border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 ${nombre && !isValidName ? 'border-red-500 focus:ring-red-500/30 focus:border-red-500' : ''}`}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Tu nombre"
                    required
                    minLength={3}
                  />
                  {nombre && !isValidName && (
                    <span className="mt-1 text-xs text-red-600">Mínimo 3 caracteres.</span>
                  )}
                </div>
                <div className="flex flex-col">
                  <label className="text-sm text-gray-600 mb-1">Email</label>
                  <input
                    className={`border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 ${email && !isValidEmail ? 'border-red-500 focus:ring-red-500/30 focus:border-red-500' : ''}`}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@email.com"
                    required
                    pattern="^[^\s@]+@[^\s@]+\.[^\s@]+$"
                  />
                  {email && !isValidEmail && (
                    <span className="mt-1 text-xs text-red-600">Email no válido.</span>
                  )}
                </div>
              </div>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-md font-medium transition ${canSubmit ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-500 cursor-not-allowed'}`}
                  disabled={!canSubmit}
                >
                  {submitting ? 'Enviando...' : (hasCupo(taller) ? 'Confirmar inscripción' : 'Sin cupo')}
                </button>
                {message && (
                  <span className={`text-sm ${message.includes('✔') ? 'text-green-600' : 'text-red-600'}`}>{message}</span>
                )}
              </div>
            </form>
          </section>
        )}

        <section className="border rounded-2xl bg-white shadow-sm ring-1 ring-black/5 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-gray-50">
            <h2 className="text-lg font-semibold text-slate-900">Inscritos</h2>
          </div>
          <div className="p-5">
            {loadingInscritos && <p>Cargando...</p>}
            {errorInscritos && <p className="text-red-600">{errorInscritos}</p>}
            {!loadingInscritos && !errorInscritos && (
              inscritos.length > 0 ? (
                <ol className="list-decimal pl-5 space-y-2">
                  {inscritos.map((i) => (
                    <li key={i.id} className="">
                      <div className="font-medium">{i.nombre}</div>
                      <div className="text-sm text-gray-600">{i.email}</div>
                      <div className="text-xs text-gray-500">{new Date(i.fecha_inscripcion).toLocaleString()}</div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-gray-600">No hay inscritos todavía.</p>
              )
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
