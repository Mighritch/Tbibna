import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  LogOut,
  Bell,
  User as UserIcon,
  CheckCheck,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import "./Navbar.css";

const BASE_NAV_LINKS = [{ label: "À propos", href: "#a-propos" }];

function isMedecin(user) {
  if (!user) return false;
  if (Array.isArray(user.roles)) {
    return user.roles.some(
      (r) =>
        r === "ROLE_MEDECIN" ||
        r === "role_medecin" ||
        String(r).toUpperCase().includes("MEDECIN")
    );
  }
  if (user.role) {
    return String(user.role).toUpperCase().includes("MEDECIN");
  }
  return false;
}

function isAdmin(user) {
  if (!user) return false;
  if (Array.isArray(user.roles)) {
    return user.roles.some(
      (r) =>
        r === "ROLE_ADMIN" ||
        r === "role_admin" ||
        String(r).toUpperCase().includes("ADMIN")
    );
  }
  if (user.role) {
    return String(user.role).toUpperCase().includes("ADMIN");
  }
  return false;
}

function isEtudiant(user) {
  if (!user) return false;
  if (Array.isArray(user.roles)) {
    return user.roles.some(
      (r) =>
        r === "ROLE_ETUDIANT" ||
        r === "role_etudiant" ||
        String(r).toUpperCase().includes("ETUDIANT")
    );
  }
  if (user.role) {
    return String(user.role).toUpperCase().includes("ETUDIANT");
  }
  return false;
}

function getNavLinks(user) {
  const medecin = isMedecin(user);
  const admin = isAdmin(user);
  const etudiant = isEtudiant(user);

  let links;

  if (admin) {
    links = [
      { label: "Cours", to: "/dashboard/admin/cours" },
      { label: "Activités", to: "/dashboard/admin/activites" },
      { label: "Examens", to: "/dashboard/admin/examens" },
      { label: "Formations", to: "/dashboard/admin/formations" },
      { label: "Évènements", to: "/dashboard/admin/evenements" },
    ];
  } else if (medecin) {
    links = [
      { label: "Cours", to: "/dashboard/medecin/cours" },
      { label: "Activités", to: "/dashboard/medecin/activites" },
      { label: "Examens", to: "/dashboard/medecin/examens" },
      { label: "Formations", to: "/dashboard/medecin/formations" },
      { label: "Évènements", to: "/dashboard/medecin/evenements" },
    ];
  } else if (etudiant) {
    links = [
      { label: "Cours", to: "/dashboard/etudiant/cours" },
      { label: "Activités", to: "/dashboard/etudiant/activites" },
      { label: "Examens", to: "/dashboard/etudiant/examens" },
      { label: "Formations", to: "/dashboard/etudiant/formations" },
      { label: "Évènements", to: "/dashboard/etudiant/evenements" },
    ];
  } else {
    links = [
      { label: "Cours", href: "#cours" },
      { label: "Activités", href: "#activites" },
      { label: "Examens", href: "#examens" },
      { label: "Formations", href: "#formations" },
    ];
  }

  const base = medecin
    ? BASE_NAV_LINKS.filter((l) => l.label !== "Évènements")
    : BASE_NAV_LINKS;

  return [...links, ...base];
}

function formatNotifDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // États notifications
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);

  const notifDropdownRef = useRef(null);

  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  const navLinks = getNavLinks(user);
  const canSeeNotifications =
    !loading && user && (isMedecin(user) || isEtudiant(user) || isAdmin(user));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Fermer le menu déroulant des notifications si clic à l'extérieur ou Échap
  useEffect(() => {
    if (!notifOpen) return;

    const handleClickOutside = (e) => {
      if (
        notifDropdownRef.current &&
        !notifDropdownRef.current.contains(e.target)
      ) {
        setNotifOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setNotifOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notifOpen]);

  // Chargement de la liste des notifications
  const fetchNotificationsList = async (silent = false) => {
    if (!silent) setNotifLoading(true);
    try {
      const res = await fetch("/api/notifications", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = await res.json();
      const list = data.notifications || [];
      setNotifications(list);
      setUnreadCount(list.filter((n) => !n.lu).length);
    } catch {
      // Silencieux
    } finally {
      if (!silent) setNotifLoading(false);
    }
  };

  // =====================================================
  // Notifications temps réel via Mercure (SSE) + chargement initial
  // =====================================================
  useEffect(() => {
    if (!canSeeNotifications) return;

    let eventSource = null;
    let reconnectTimer = null;
    let isMounted = true;

    const fetchInitialData = async () => {
      try {
        const [countRes, listRes] = await Promise.all([
          fetch("/api/notifications/unread-count", {
            credentials: "include",
            headers: { Accept: "application/json" },
          }),
          fetch("/api/notifications", {
            credentials: "include",
            headers: { Accept: "application/json" },
          }),
        ]);

        if (isMounted && countRes.ok) {
          const countData = await countRes.json();
          setUnreadCount(Number(countData?.count) || 0);
        }

        if (isMounted && listRes.ok) {
          const listData = await listRes.json();
          setNotifications(listData?.notifications || []);
        }
      } catch {
        // Silencieux
      }
    };

    const connectMercure = () => {
      if (!isMounted) return;

      const topics = [];

      if (user.id) {
        topics.push(`/notifications/user/${user.id}`);
      }

      if (Array.isArray(user.roles)) {
        user.roles.forEach((role) => {
          topics.push(`/notifications/role/${role}`);
        });
      }

      if (topics.length === 0) return;

      const url = new URL(
        import.meta.env.VITE_MERCURE_URL ||
          "https://example.com/.well-known/mercure"
      );
      topics.forEach((t) => url.searchParams.append("topic", t));

      eventSource = new EventSource(url.toString(), { withCredentials: true });

      eventSource.onmessage = (event) => {
        if (!isMounted) return;

        try {
          const data = JSON.parse(event.data);

          const newNotif = {
            id: data.id || Date.now(),
            titre: data.titre,
            message: data.message,
            lien: data.lien,
            lu: false,
            createdAt: data.createdAt || new Date().toISOString(),
          };

          // Ajout uniquement en tête de liste + incrémentation du compteur
          setNotifications((prev) => [newNotif, ...prev]);
          setUnreadCount((prev) => prev + 1);
        } catch (e) {
          console.error("Erreur parsing notification Mercure", e);
        }
      };

      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
        }
        if (isMounted) {
          reconnectTimer = setTimeout(connectMercure, 3000);
        }
      };
    };

    fetchInitialData();
    connectMercure();

    return () => {
      isMounted = false;
      if (eventSource) {
        eventSource.close();
      }
      clearTimeout(reconnectTimer);
    };
  }, [canSeeNotifications, user]);

  // Ouverture / fermeture de la liste au clic sur la cloche
  const handleToggleBell = () => {
    const nextState = !notifOpen;
    setNotifOpen(nextState);
    if (nextState) {
      setOpen(false);
      fetchNotificationsList(notifications.length > 0);
    }
  };

  // Marquer une notification comme lue
  const markAsRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, lu: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: "PUT",
        credentials: "include",
      });
    } catch {
      // Silencieux
    }
  };

  // Tout marquer comme lu
  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));
    setUnreadCount(0);

    try {
      await fetch("/api/notifications/read-all", {
        method: "PUT",
        credentials: "include",
      });
    } catch {
      // Silencieux
    }
  };

  // Clic sur une notification dans la liste
  const handleNotificationItemClick = async (notif) => {
    if (!notif.lu) {
      await markAsRead(notif.id);
    }
    setNotifOpen(false);
    if (notif.lien) {
      navigate(notif.lien);
    }
  };

  const displayedUnread = canSeeNotifications ? unreadCount : 0;

  const handleLogout = async () => {
    setOpen(false);
    setNotifOpen(false);
    await logout();
    navigate("/login");
  };

  return (
    <header className={`navbar ${scrolled ? "scrolled" : ""}`}>
      <div className="navbar__container">
        <Link to="/" className="navbar__logo">
          <span className="navbar__logo-icon">
            <img src="/assets/logo.jpg" alt="Tbibna" />
          </span>
          <span className="navbar__logo-text">Tbibna</span>
        </Link>

        <nav className="navbar__nav-desktop">
          {navLinks.map((link) =>
            link.to ? (
              <Link key={link.label} to={link.to} className="navbar__link">
                {link.label}
              </Link>
            ) : (
              <a key={link.label} href={link.href} className="navbar__link">
                {link.label}
              </a>
            )
          )}
        </nav>

        <div className="navbar__right-actions">
          <div className="navbar__desktop-auth">
            <div className="navbar__divider" />
            {loading ? null : user ? (
              <>
                <Link to="/profile" className="navbar__user">
                  <UserIcon size={16} />
                  <span>{user.prenom || user.nom}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="navbar__logout"
                >
                  Se déconnecter
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="navbar__login">
                  Se connecter
                </Link>
                <Link to="/register" className="navbar__cta">
                  Créer un compte
                </Link>
              </>
            )}
          </div>

          {/* 🔔 Cloche + Liste déroulante des notifications (Médecin, Étudiant, Admin) */}
          {canSeeNotifications && (
            <div className="relative" ref={notifDropdownRef}>
              <button
                type="button"
                onClick={handleToggleBell}
                className="navbar__bell"
                aria-expanded={notifOpen}
                aria-haspopup="true"
                aria-label={
                  displayedUnread > 0
                    ? `Notifications (${displayedUnread} non lues)`
                    : "Notifications"
                }
              >
                <Bell size={20} strokeWidth={2} />
                {displayedUnread > 0 && (
                  <span className="navbar__bell-badge">
                    {displayedUnread > 9 ? "9+" : displayedUnread}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed left-3 right-3 top-20 z-50 overflow-hidden rounded-2xl border border-[#E4DFD3] bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-96">
                  {/* En-tête de la liste */}
                  <div className="flex items-center justify-between border-b border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3">
                    <div>
                      <h3 className="font-serif text-base font-bold text-[#0F3D3E]">
                        Notifications
                      </h3>
                      <p className="text-xs text-[#5C5A54]">
                        {displayedUnread > 0
                          ? `${displayedUnread} non lue${displayedUnread > 1 ? "s" : ""}`
                          : "Toutes les notifications sont lues"}
                      </p>
                    </div>

                    {displayedUnread > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1 text-xs font-medium text-[#0F3D3E] transition hover:bg-[#F4F0E6]"
                      >
                        <CheckCheck size={14} />
                        Tout lire
                      </button>
                    )}
                  </div>

                  {/* Liste scrollable */}
                  <div className="navbar__notif-scroll max-h-96 overflow-y-auto divide-y divide-[#E4DFD3]/70">
                    {notifLoading ? (
                      <div className="p-6 text-center text-sm text-[#5C5A54]">
                        Chargement des notifications...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="p-8 text-center">
                        <Bell
                          size={28}
                          className="mx-auto mb-2 text-[#5C5A54]/70"
                        />
                        <p className="text-sm text-[#5C5A54]">
                          Aucune notification pour le moment.
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#E4DFD3]/60">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => handleNotificationItemClick(n)}
                              className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[#FAF8F5] ${
                                n.lu ? "bg-white" : "bg-[#F4F0E6]/70"
                              }`}
                            >
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-[#E8C77E]">
                                <Bell size={14} />
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-semibold text-[#0F3D3E]">
                                    {n.titre}
                                  </p>
                                  <span className="shrink-0 text-[11px] text-[#5C5A54]">
                                    {formatNotifDate(n.createdAt)}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-[#3C3A34]">
                                  {n.message}
                                </p>
                              </div>

                              {!n.lu && (
                                <span
                                  className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#dc2626]"
                                  title="Non lue"
                                />
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setNotifOpen(false);
              setOpen((v) => !v);
            }}
            className="navbar__toggle"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
          >
            {open ? (
              <X size={24} strokeWidth={2} />
            ) : (
              <Menu size={24} strokeWidth={2} />
            )}
          </button>
        </div>
      </div>

      <div className={`navbar__mobile-menu ${open ? "open" : ""}`}>
        <div className="navbar__mobile-inner">
          <nav className="navbar__mobile-nav">
            {navLinks.map((link) =>
              link.to ? (
                <Link
                  key={link.label}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  className="navbar__mobile-link"
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="navbar__mobile-link"
                >
                  {link.label}
                </a>
              )
            )}
          </nav>

          <div className="navbar__mobile-actions">
            {loading ? null : user ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setOpen(false)}
                  className="navbar__mobile-login"
                >
                  <UserIcon size={16} style={{ marginRight: 8 }} />
                  {user.prenom || user.nom}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="navbar__mobile-cta navbar__mobile-logout"
                >
                  <LogOut size={16} style={{ marginRight: 8 }} />
                  Se déconnecter
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="navbar__mobile-login"
                >
                  Se connecter
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="navbar__mobile-cta"
                >
                  Créer un compte
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}