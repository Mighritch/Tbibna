import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  Check,
  AlertCircle,
  BookOpen,
  Calendar,
  Award,
  FileText,
  Sparkles,
  ChevronRight,
  Clock,
} from "lucide-react";
import "./Notifications.css";

function formatRelativeDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSec < 60) return "À l'instant";
  if (diffSec < 3600) return `Il y a ${Math.floor(diffSec / 60)} min`;
  if (diffSec < 86400) return `Il y a ${Math.floor(diffSec / 3600)} h`;

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getNotifVisuals(notif) {
  const text = `${notif.titre || ""} ${notif.message || ""} ${notif.lien || ""}`.toLowerCase();

  if (text.includes("examen")) {
    return { Icon: FileText, variant: "exam", tag: "Examen" };
  }
  if (text.includes("cours")) {
    return { Icon: BookOpen, variant: "course", tag: "Cours" };
  }
  if (text.includes("formation")) {
    return { Icon: Award, variant: "training", tag: "Formation" };
  }
  if (text.includes("évènement") || text.includes("evenement")) {
    return { Icon: Calendar, variant: "event", tag: "Évènement" };
  }
  if (text.includes("activité") || text.includes("activite")) {
    return { Icon: Sparkles, variant: "activity", tag: "Activité" };
  }
  return { Icon: Bell, variant: "default", tag: "Notification" };
}

export default function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("ALL"); // "ALL" | "UNREAD"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const eventSourceRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const subscribeMercure = (mercureUrl, topics) => {
      if (!isMounted || !mercureUrl || !Array.isArray(topics) || topics.length === 0) {
        return;
      }

      try {
        const hubUrl = new URL(mercureUrl);
        topics.forEach((topic) => hubUrl.searchParams.append("topic", topic));

        const es = new EventSource(hubUrl.toString());
        eventSourceRef.current = es;

        es.onmessage = (event) => {
          try {
            const incoming = JSON.parse(event.data);
            if (!incoming || !incoming.id) return;

            setNotifications((prev) => {
              if (prev.some((n) => n.id === incoming.id)) {
                return prev;
              }
              return [incoming, ...prev];
            });
          } catch {
            // Ignorer les trames invalides
          }
        };
      } catch {
        // Fallback silencieux si URL Mercure invalide
      }
    };

    const initNotifications = async () => {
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
          subscribeMercure(data.mercureUrl, data.topics);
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

    initNotifications();

    return () => {
      isMounted = false;
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  const markRead = async (id, e) => {
    if (e) e.stopPropagation();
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
  const visibleNotifications =
    filter === "UNREAD"
      ? notifications.filter((n) => !n.lu)
      : notifications;

  return (
    <div className="notifications-page">
      <div className="notifications-bg-glow" aria-hidden="true" />

      <div className="notifications-container">
        <header className="notifications-header">
          <div className="notifications-header__left">
            <div className="notifications-header__badge-icon">
              <Bell size={22} />
              {unread > 0 && <span className="notifications-header__pulse" />}
            </div>
            <div>
              <div className="notifications-title-row">
                <h1 className="notifications-title">Notifications</h1>
                {unread > 0 && (
                  <span className="notifications-unread-pill">
                    {unread} nouvelle{unread > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <p className="notifications-subtitle">
                {unread > 0
                  ? "Restez informé de vos dernières activités sur Tbibna"
                  : "Tout est à jour, aucune notification en attente"}
              </p>
            </div>
          </div>

          <div className="notifications-actions">
            <div className="notifications-filters" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={filter === "ALL"}
                onClick={() => setFilter("ALL")}
                className={`notifications-filter-btn ${
                  filter === "ALL" ? "active" : ""
                }`}
              >
                Toutes
                <span className="notifications-filter-count">
                  {notifications.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === "UNREAD"}
                onClick={() => setFilter("UNREAD")}
                className={`notifications-filter-btn ${
                  filter === "UNREAD" ? "active" : ""
                }`}
              >
                Non lues
                <span className="notifications-filter-count">{unread}</span>
              </button>
            </div>

            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="notifications-mark-all-btn"
              >
                <CheckCheck size={16} />
                <span>Tout marquer comme lu</span>
              </button>
            )}
          </div>
        </header>

        {error && (
          <div className="notifications-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="notifications-skeleton-list" aria-label="Chargement">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="notification-skeleton-card">
                <div className="skeleton-avatar" />
                <div className="skeleton-lines">
                  <div className="skeleton-line skeleton-line--short" />
                  <div className="skeleton-line skeleton-line--long" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleNotifications.length === 0 ? (
          <div className="notifications-empty">
            <div className="notifications-empty-ring">
              <Bell size={30} />
            </div>
            <h2 className="notifications-empty-title">
              {filter === "UNREAD"
                ? "Aucune notification non lue"
                : "Votre boîte est vide"}
            </h2>
            <p className="notifications-empty-text">
              {filter === "UNREAD"
                ? "Vous avez consulté toutes vos notifications récentes."
                : "Les alertes concernant vos cours, examens et évènements apparaîtront ici."}
            </p>
            {filter === "UNREAD" && notifications.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className="notifications-empty-btn"
              >
                Voir l'historique complet
              </button>
            )}
          </div>
        ) : (
          <ul className="notifications-list">
            {visibleNotifications.map((n, index) => {
              const { Icon, variant, tag } = getNotifVisuals(n);

              return (
                <li
                  key={n.id}
                  style={{ animationDelay: `${Math.min(index * 45, 300)}ms` }}
                  className="notification-list-item"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleClick(n)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleClick(n);
                      }
                    }}
                    className={`notification-card ${!n.lu ? "unread" : ""}`}
                  >
                    {!n.lu && <span className="notification-card__accent" />}

                    <span
                      className={`notification-card__icon notification-card__icon--${variant}`}
                    >
                      <Icon size={19} />
                    </span>

                    <div className="notification-card__body">
                      <div className="notification-card__top">
                        <span
                          className={`notification-card__tag notification-card__tag--${variant}`}
                        >
                          {tag}
                        </span>
                        <span className="notification-card__date">
                          <Clock size={12} />
                          {formatRelativeDate(n.createdAt)}
                        </span>
                      </div>

                      <h3 className="notification-card__title">{n.titre}</h3>
                      <p className="notification-card__message">{n.message}</p>
                    </div>

                    <div className="notification-card__right">
                      {!n.lu ? (
                        <>
                          <span
                            className="notification-card__dot"
                            title="Non lue"
                          />
                          <button
                            type="button"
                            onClick={(e) => markRead(n.id, e)}
                            className="notification-card__read-btn"
                            title="Marquer comme lu"
                            aria-label="Marquer comme lu"
                          >
                            <Check size={14} />
                          </button>
                        </>
                      ) : (
                        n.lien && (
                          <ChevronRight
                            size={18}
                            className="notification-card__chevron"
                          />
                        )
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}