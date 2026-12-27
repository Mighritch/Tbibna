import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MapPin, ExternalLink } from "lucide-react";

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
// Privilégie les résultats proches de la Tunisie, sans exclure l'étranger
const PROXIMITE = "10.18,36.8";
const cache = new Map();

async function geocoder(adresse, signal) {
  if (cache.has(adresse)) return cache.get(adresse);

  const params = new URLSearchParams({
    q: adresse,
    access_token: TOKEN,
    language: "fr",
    proximity: PROXIMITE,
    limit: "1",
  });
  const res = await fetch(`https://api.mapbox.com/search/searchbox/v1/forward?${params}`, { signal });
  if (!res.ok) throw new Error("Service de carte indisponible.");

  const feature = (await res.json()).features?.[0];
  const lieu = feature
    ? {
        coords: feature.geometry.coordinates, // [longitude, latitude]
        libelle: [feature.properties.name, feature.properties.place_formatted].filter(Boolean).join(", "),
      }
    : null;
  cache.set(adresse, lieu);
  return lieu;
}

function Carte({ adresse }) {
  const conteneur = useRef(null);
  const [etat, setEtat] = useState({ adresse: null, lieu: null, erreur: "" });

  useEffect(() => {
    if (!TOKEN) return;
    const controller = new AbortController();
    // Délai pour ne pas lancer une recherche à chaque touche dans le formulaire
    const timer = setTimeout(async () => {
      try {
        const lieu = await geocoder(adresse, controller.signal);
        setEtat({ adresse, lieu, erreur: lieu ? "" : "Lieu introuvable sur la carte." });
      } catch (e) {
        if (e.name !== "AbortError") setEtat({ adresse, lieu: null, erreur: e.message });
      }
    }, 600);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [adresse]);

  const lieu = etat.adresse === adresse ? etat.lieu : null;

  useEffect(() => {
    if (!lieu || !conteneur.current) return;
    mapboxgl.accessToken = TOKEN;
    const map = new mapboxgl.Map({
      container: conteneur.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: lieu.coords,
      zoom: 14,
      cooperativeGestures: true,
    });
    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    new mapboxgl.Marker({ color: "#0F3D3E" }).setLngLat(lieu.coords).addTo(map);

    return () => map.remove();
  }, [lieu]);

  if (!TOKEN) return <p className="text-xs text-red-600">Clé Mapbox manquante (VITE_MAPBOX_TOKEN).</p>;
  if (etat.adresse !== adresse) return <p className="text-xs text-[#737873]">Chargement de la carte...</p>;
  if (!lieu) return <p className="text-xs text-red-600">{etat.erreur}</p>;

  return (
    <div className="space-y-2">
      <div ref={conteneur} className="h-64 w-full overflow-hidden rounded-xl border border-[#E6E1D5]" />
      <p className="text-xs text-[#737873]">Position trouvée : {lieu.libelle}</p>
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${lieu.coords[1]},${lieu.coords[0]}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A6B59] underline"
      >
        <ExternalLink size={13} /> Itinéraire
      </a>
    </div>
  );
}

export default function CarteLocalisation({ adresse, ouverte = false }) {
  const [visible, setVisible] = useState(ouverte);
  const texte = adresse?.trim();
  if (!texte) return null;

  return (
    <div className="w-full space-y-2">
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-expanded={visible}
        className="flex items-center gap-2 text-left"
      >
        <MapPin size={15} className="shrink-0 text-[#2A6B59]" />
        <span>{texte}</span>
        <span className="text-xs font-semibold text-[#2A6B59] underline">
          {visible ? "Masquer la carte" : "Voir la carte"}
        </span>
      </button>
      {visible && <Carte adresse={texte} />}
    </div>
  );
}