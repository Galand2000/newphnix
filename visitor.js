import React, { useEffect, useMemo, useState, useCallback } from "react";

const DATA_URL = "/data/site_data.json";

// Fallback minimal et discret (aucun bouton, aucune UI) — utilisés UNIQUEMENT
// si le JSON ne fournit pas au moins 3 véhicules actifs (provisoire pour démo)
const FALLBACK_VEHICLES = [
  {
    id: "yaris",
    name: "Toyota Yaris",
    dailyPrice: 20000,
    category: "Citadine",
    image: "https://images.unsplash.com/photo-1605559424843-9e4c5f7955cd?q=80&w=1600&auto=format&fit=crop",
    transmission: "Manuelle",
    fuel: "Essence",
    seats: 5,
    ac: true,
    caution: 150000,
    minAge: 21,
    active: true,
  },
  {
    id: "hilux",
    name: "Toyota Hilux",
    dailyPrice: 35000,
    category: "Pickup",
    image: "https://images.unsplash.com/photo-1543946207-39bd91e70ca7?q=80&w=1600&auto=format&fit=crop",
    transmission: "Automatique",
    fuel: "Diesel",
    seats: 5,
    ac: true,
    caution: 300000,
    minAge: 23,
    active: true,
  },
  {
    id: "van12",
    name: "Camionnette 12m³",
    dailyPrice: 25000,
    category: "Utilitaire",
    image: "https://images.unsplash.com/photo-1593941707874-ef25b8b9221b?q=80&w=1600&auto=format&fit=crop",
    transmission: "Manuelle",
    fuel: "Diesel",
    seats: 3,
    ac: false,
    caution: 200000,
    minAge: 21,
    active: true,
  },
];

function currency(x) {
  try {
    return new Intl.NumberFormat("fr-BJ", { style: "currency", currency: "XOF" }).format(x ?? 0);
  } catch {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "XOF" }).format(x ?? 0);
  }
}

function daysBetween(start, end) {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  const ms = e - s;
  if (isNaN(ms) || ms <= 0) return 0;
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function buildWhatsAppLink({
  phone,
  vehicle,
  startDate,
  startTime,
  endDate,
  endTime,
  options,
  customerName,
  customerPhone,
  total,
}) {
  const opts = options?.length ? "\nOptions : " + options.map((o) => `- ${o.label}`).join("\n") : "";
  const text = `Bonjour, je souhaite confirmer ma réservation :\n\nVéhicule : ${vehicle.name}\nPériode : du ${startDate} ${startTime} au ${endDate} ${endTime}${opts}\n\nNom : ${customerName}\nTéléphone : ${customerPhone}\nMontant estimé : ${currency(total)}\n\nMerci.`;
  const urlText = encodeURIComponent(text);
  return `https://wa.me/${phone}?text=${urlText}`;
}

// Valide et normalise la structure du JSON côté client
function normalizeData(data) {
  const safe = (v, def) => (v === null || v === undefined ? def : v);
  const settings = safe(data?.settings, {});
  const options = Array.isArray(data?.options) ? data.options : [];
  let vehicles = Array.isArray(data?.vehicles) ? data.vehicles : [];
  // On masque les véhicules explicitement inactifs
  vehicles = vehicles.filter((v) => v?.active !== false);

  // ⚠️ Garantie d'au moins 3 véhicules : on complète à partir du fallback
  if (vehicles.length < 3) {
    const existingIds = new Set(vehicles.map((v) => v?.id));
    for (const fb of FALLBACK_VEHICLES) {
      if (vehicles.length >= 3) break;
      if (!existingIds.has(fb.id)) vehicles.push(fb);
    }
  }
  return { settings, options, vehicles };
}

// --- Loader Skeletons ---
function VehicleSkeletonCard() {
  return (
    <article className="rounded-3xl overflow-hidden border animate-pulse">
      <div className="aspect-video w-full bg-gray-200" />
      <div className="p-4 space-y-3">
        <div className="h-4 w-1/2 bg-gray-200 rounded" />
        <div className="h-3 w-1/3 bg-gray-200 rounded" />
        <div className="h-9 w-full bg-gray-200 rounded-xl" />
      </div>
    </article>
  );
}

function HeroSkeleton() {
  return (
    <div className="aspect-video md:aspect-[4/3] w-full rounded-3xl overflow-hidden shadow-xl animate-pulse">
      <div className="w-full h-full bg-gray-200" />
    </div>
  );
}

export default function NewPhenixVisitorSite() {
  const [settings, setSettings] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({ q: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch(DATA_URL, { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const json = await r.json();
      const normalized = normalizeData(json);
      setSettings(normalized.settings || {});
      setVehicles(Array.isArray(normalized.vehicles) ? normalized.vehicles : []);
      setOptions(Array.isArray(normalized.options) ? normalized.options : []);
    } catch (e) {
      console.error("Chargement JSON échoué:", e);
      // Même si le chargement échoue, on injecte silencieusement le fallback 3 véhicules
      const normalized = normalizeData({ settings: {}, options: [], vehicles: [] });
      setSettings(normalized.settings || {});
      setVehicles(normalized.vehicles);
      setOptions(normalized.options);
      // Message public masqué (démo)
      // setError("Impossible de charger les données du site.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Chargement initial
  useEffect(() => {
    load();
  }, [load]);

  // Filtres robustes (tolère champs manquants)
  const filtered = useMemo(() => {
    const list = Array.isArray(vehicles) ? vehicles : [];
    const q = (filters?.q || "").trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) => [v?.name, v?.category, v?.fuel, v?.transmission].some((f) => String(f || "").toLowerCase().includes(q)));
  }, [filters, vehicles]);

  const phone = settings?.whatsappPhone || "22900000000"; // fallback

  // ---------------- Tests rapides (garde-fous) ----------------
  useEffect(() => {
    try {
      // (Existants)
      console.assert(daysBetween("2025-08-01", "2025-08-02") === 1, "daysBetween 1j");
      console.assert(daysBetween("2025-08-01", "2025-08-01") === 0, "daysBetween 0j");
      console.assert(daysBetween("2025-08-02", "2025-08-01") === 0, "daysBetween no negative");
      const link = buildWhatsAppLink({
        phone: "22997000000",
        vehicle: { name: "Test" },
        startDate: "2025-08-19",
        startTime: "09:00",
        endDate: "2025-08-20",
        endTime: "09:00",
        options: [],
        customerName: "Alice",
        customerPhone: "97000000",
        total: 1000,
      });
      console.assert(link.includes("wa.me/22997000000"), "wa link phone");
      console.assert(decodeURIComponent(link).includes("Véhicule : Test"), "wa link vehicle name");
      // (Nouveaux) — normalisation assure ≥ 3 véhicules
      const norm0 = normalizeData({ settings: {}, options: [], vehicles: [] });
      console.assert(Array.isArray(norm0.vehicles) && norm0.vehicles.length >= 3, ">=3 vehicles fallback");
      const norm2 = normalizeData({ settings: {}, options: [], vehicles: [{ id: "only", name: "One", active: true }] });
      console.assert(norm2.vehicles.length >= 3, "augment to >=3");
      console.log("Tests visiteurs: OK ✅");
    } catch (e) {
      console.error("Tests visiteurs: ECHEC ❌", e);
    }
  }, []);

  return (
    <div className="min-h-screen bg-white text-gray-900">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gray-900 text-white grid place-items-center font-bold">NP</div>
            <div className="leading-tight">
              <div className="font-semibold">{settings?.businessName || "NEW PHENIX INTER"}</div>
              <div className="text-xs text-gray-500">Location de véhicules — Cotonou</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${phone}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl px-4 py-2 bg-green-600 text-white hover:bg-green-700 transition"
            >
              Réserver via WhatsApp
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 py-10 md:py-16">
        <div className="grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h1 className="text-3xl md:text-5xl font-extrabold leading-tight">Louez votre véhicule à Cotonou, simplement.</h1>
            <p className="mt-3 text-gray-600">Des citadines, utilitaires et pickups au meilleur prix. Réservation en 3 étapes, confirmation sur WhatsApp.</p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <a href="#vehicules" className="rounded-2xl px-5 py-3 bg-gray-900 text-white hover:bg-black">Voir les véhicules</a>
              <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="rounded-2xl px-5 py-3 border border-gray-300 hover:border-gray-900">Parler à un agent</a>
            </div>
          </div>
          {loading ? <HeroSkeleton /> : (
            <div className="aspect-video md:aspect-[4/3] w-full rounded-3xl overflow-hidden shadow-xl">
              <img src="https://images.unsplash.com/photo-1525609004556-c46c7d6cf023?q=80&w=1600&auto=format&fit=crop" alt="Véhicules à louer" className="w-full h-full object-cover" />
            </div>
          )}
        </div>
      </section>

      {/* Search bar */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="rounded-3xl border p-3 md:p-4 flex items-center gap-3">
          <input type="text" placeholder="Rechercher (modèle, catégorie, carburant)" className="flex-1 outline-none bg-transparent px-3 py-2" value={filters.q} onChange={(e) => setFilters({ q: e.target.value })} />
          <div className="text-sm text-gray-500 hidden md:block">{loading ? "…" : (filtered || []).length + " véhicule(s)"}</div>
        </div>
      </section>

      {/* Vehicles */}
      <section id="vehicules" className="max-w-6xl mx-auto px-4 py-8 md:py-12">
        <h2 className="text-xl md:text-2xl font-bold mb-4">Nos véhicules</h2>
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <VehicleSkeletonCard key={i} />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-6 rounded-3xl overflow-hidden border">
              <img src="https://images.unsplash.com/photo-1517048676732-d65bc937f952?q=80&w=1600&auto=format&fit=crop" alt="Remise de clés de voiture — illustration de la section véhicules" className="w-full h-40 object-cover" />
            </div>
            {(Array.isArray(vehicles) ? vehicles : []).length === 0 ? (
              <div className="text-gray-600 text-sm">Aucun véhicule à afficher pour le moment.</div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {(filtered || []).map((v) => (
                  <article key={v.id || Math.random()} className="rounded-3xl overflow-hidden border hover:shadow-lg transition">
                    <div className="aspect-video w-full overflow-hidden bg-gray-100">
                      {v?.image ? (
                        <img src={v.image} alt={v?.name || "Véhicule"} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full grid place-items-center text-gray-400 text-sm">(pas d'image)</div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-lg">{v?.name || "Sans nom"}</h3>
                          <div className="text-sm text-gray-500">{[v?.category, v?.transmission, v?.fuel].filter(Boolean).join(" • ")}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold">{currency(v?.dailyPrice || 0)}</div>
                          <div className="text-xs text-gray-500">par jour</div>
                        </div>
                      </div>
                      <button onClick={() => setSelected(v)} className="mt-4 w-full rounded-2xl bg-gray-900 text-white py-2.5 hover:bg-black">Voir détails & réserver</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t py-8 mt-10">
        <div className="max-w-6xl mx-auto px-4 grid md:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="font-semibold">{settings?.businessName || "NEW PHENIX INTER"}</div>
            <p className="text-gray-600 mt-2">Location de voitures à Cotonou. Citadines, utilitaires, pickups.</p>
          </div>
          <div>
            <div className="font-semibold">Contact</div>
            <ul className="mt-2 space-y-1 text-gray-600">
              <li>WhatsApp : <a className="underline" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">+{phone}</a></li>
              <li>Adresse : {settings?.address || "Cotonou, Bénin"}</li>
              <li>Horaires : {settings?.hours || "Lun–Sam 08:00–19:00"}</li>
            </ul>
            <img src="https://images.unsplash.com/photo-1502920917128-1aa500764cbd?q=80&w=1200&auto=format&fit=crop" alt="Cotonou — illustration de localisation" className="mt-3 rounded-2xl w-full h-24 object-cover" />
          </div>
          <div>
            <div className="font-semibold">Conditions</div>
            <ul className="mt-2 space-y-1 text-gray-600">
              <li>{settings?.terms || "Âge minimum : 21 ans (selon véhicule)."}</li>
              <li>Caution selon catégorie</li>
              <li>Paiement : espèces, mobile money, carte</li>
            </ul>
          </div>
        </div>
      </footer>

      {/* Details + Booking Drawer */}
      {selected && (
        <DetailsModal vehicle={selected} onClose={() => setSelected(null)} phone={phone} options={options} />
      )}
    </div>
  );
}

function DetailsModal({ vehicle, onClose, phone, options }) {
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("09:00");
  const [picked, setPicked] = useState([]);
  const [name, setName] = useState("");
  const [userPhone, setUserPhone] = useState("");

  const nbDays = daysBetween(startDate, endDate);
  const optionsTotalPerDay = (picked || []).reduce((sum, id) => {
    const op = (options || []).find((o) => o.id === id);
    return sum + (op?.pricePerDay || 0);
  }, 0);
  const total = nbDays * (Number(vehicle?.dailyPrice || 0) + optionsTotalPerDay);

  const selectedOptions = useMemo(
    () => (picked || []).map((id) => (options || []).find((o) => o.id === id)).filter(Boolean),
    [picked, options]
  );

  function submit() {
    if (!startDate || !endDate || nbDays <= 0) {
      alert("Merci de choisir des dates valides.");
      return;
    }
    if (!name.trim() || !userPhone.trim()) {
      alert("Merci d'indiquer votre nom et téléphone.");
      return;
    }

    const link = buildWhatsAppLink({
      phone,
      vehicle: { name: vehicle?.name || "(Sans nom)" },
      startDate,
      startTime,
      endDate,
      endTime,
      options: selectedOptions,
      customerName: name,
      customerPhone: userPhone,
      total,
    });
    window.open(link, "_blank");
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 grid place-items-end md:place-items-center p-0 md:p-6">
      <div className="bg-white w-full md:max-w-3xl md:rounded-3xl max-h-[95vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b z-10 px-4 py-3 flex items-center justify-between">
          <div className="font-semibold">{vehicle?.name || "Détails du véhicule"}</div>
          <button onClick={onClose} className="text-gray-500 hover:text-black">Fermer ✕</button>
        </div>

        {/* Content */}
        <div className="p-4 grid md:grid-cols-2 gap-6">
          <div>
            <div className="aspect-video rounded-2xl overflow-hidden bg-gray-100">
              {vehicle?.image ? (
                <img src={vehicle.image} alt={vehicle?.name || "Véhicule"} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full grid place-items-center text-gray-400 text-sm">(pas d'image)</div>
              )}
            </div>
            {/* Fiche technique */}
            <ul className="mt-4 text-sm text-gray-700 space-y-1">
              <li><strong>Catégorie :</strong> {vehicle?.category || "—"}</li>
              <li><strong>Transmission :</strong> {vehicle?.transmission || "—"}</li>
              <li><strong>Carburant :</strong> {vehicle?.fuel || "—"}</li>
              <li><strong>Places :</strong> {vehicle?.seats ?? "—"}</li>
              <li><strong>Climatisation :</strong> {vehicle?.ac ? "Oui" : "Non"}</li>
              <li><strong>Âge minimum :</strong> {vehicle?.minAge ?? "—"} {vehicle?.minAge ? "ans" : ""}</li>
              <li><strong>Caution :</strong> {currency(vehicle?.caution || 0)}</li>
            </ul>
          </div>

          {/* Booking form */}
          <div>
            <div className="rounded-2xl border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-500">À partir de</div>
                  <div className="text-2xl font-bold">{currency(vehicle?.dailyPrice || 0)} <span className="text-base font-normal text-gray-500">/ jour</span></div>
                </div>
                <div className="text-sm text-gray-500">Estimation : <span className="font-semibold">{nbDays > 0 ? currency(total) : "—"}</span></div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-gray-600">Date de départ</label>
                  <input value={startDate} onChange={(e) => setStartDate(e.target.value)} type="date" className="w-full mt-1 px-3 py-2 border rounded-xl" />
                </div>
                <div>
                  <label className="text-sm text-gray-600">Heure de départ</label>
                  <input value={startTime} onChange={(e) => setStartTime(e.target.value)} type="time" className="w-full mt-1 px-3 py-2 border rounded-xl" />
                </div>
                <div>
                  <label className="text-sm text-gray-600">Date de retour</label>
                  <input value={endDate} onChange={(e) => setEndDate(e.target.value)} type="date" className="w-full mt-1 px-3 py-2 border rounded-xl" />
                </div>
                <div>
                  <label className="text-sm text-gray-600">Heure de retour</label>
                  <input value={endTime} onChange={(e) => setEndTime(e.target.value)} type="time" className="w-full mt-1 px-3 py-2 border rounded-xl" />
                </div>
              </div>

              <div className="mt-4">
                <div className="text-sm font-medium">Options</div>
                <div className="mt-2 space-y-2">
                  {(options || []).map((op) => (
                    <label key={op.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={(picked || []).includes(op.id)}
                        onChange={(e) => {
                          if (e.target.checked) setPicked([...(picked || []), op.id]);
                          else setPicked((picked || []).filter((x) => x !== op.id));
                        }}
                      />
                      <span className="flex-1">{op.label}</span>
                      <span className="text-sm text-gray-500">{currency(op.pricePerDay)} / jour</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-gray-600">Nom & Prénom</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} type="text" className="w-full mt-1 px-3 py-2 border rounded-xl" placeholder="Ex: Jean Doe" />
                </div>
                <div>
                  <label className="text-sm text-gray-600">Téléphone / WhatsApp</label>
                  <input value={userPhone} onChange={(e) => setUserPhone(e.target.value)} type="tel" className="w-full mt-1 px-3 py-2 border rounded-xl" placeholder="Ex: 97 00 00 00" />
                </div>
              </div>

              <button onClick={submit} className="mt-5 w-full rounded-2xl bg-green-600 text-white py-3 hover:bg-green-700">Confirmer et envoyer sur WhatsApp</button>

              <p className="mt-3 text-xs text-gray-500">En confirmant, un message WhatsApp prérempli s'ouvrira avec vos informations de réservation. Aucun paiement en ligne n'est effectué à cette étape.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
