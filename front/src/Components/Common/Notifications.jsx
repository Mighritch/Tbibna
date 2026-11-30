import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, AlertCircle } from "lucide-react";

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Chargement + rafraîchissement toutes les 5 s
  useEffect(() => {
    let isMounted = true;

    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/notifications", {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error("Impossible de charger les notifications.");
        const data = await res.json();
        if (isMounted) {
          setNotifications(data.notifications || []);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    const initialTimeout = setTimeout(fetchNotifications, 0);
    const interval = setInterval(() => {
      if (!document.hidden) fetchNotifications();
    }, 5000);

    return () => {
      isMounted = false;
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, []);

  const markRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, lu: true } : n))
    );
    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: "PUT",
        credentials: "include",
      });
    } catch {
      // Silencieux
    }
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));
    try {
      await fetch("/api/notifications/read-all", {
        method: "PUT",
        credentials: "include",
      });
    } catch {
      // Silencieux
    }
  };

  const handleClick = async (n) => {
    if (!n.lu) await markRead(n.id);
    if (n.lien) navigate(n.lien);
  };

  const unread = notifications.filter((n) => !n.lu).length;

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-[#5C5A54]">
              {unread > 0
                ? `${unread} non lue${unread > 1 ? "s" : ""}`
                : "Vous êtes à jour"}
            </p>
          </div>

          {unread > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
            >
              <CheckCheck size={16} />
              Tout marquer comme lu
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[#5C5A54]">Chargement...</p>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-[#E4DFD3] bg-white p-10 text-center shadow-sm">
            <Bell size={32} className="mx-auto mb-3 text-[#5C5A54]" />
            <p className="text-sm text-[#5C5A54]">Aucune notification pour le moment.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {notifications.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => handleClick(n)}
                  className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:shadow-md ${
                    n.lu
                      ? "border-[#E4DFD3] bg-white"
                      : "border-[#0F3D3E]/30 bg-[#F4F0E6]"
                  }`}
                >
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-[#E8C77E]">
                    <Bell size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-[#0F3D3E]">
                        {n.titre}
                      </span>
                      <span className="shrink-0 text-xs text-[#5C5A54]">
                        {formatDate(n.createdAt)}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm text-[#3C3A34]">
                      {n.message}
                    </span>
                  </span>
                  {!n.lu && (
                    <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#dc2626]" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
