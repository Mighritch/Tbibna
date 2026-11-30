import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, Bell, User as UserIcon } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import "./Navbar.css";

const BASE_NAV_LINKS = [
  { label: "À propos", href: "#a-propos" },
];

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

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState(null);
  const prevCountRef = useRef(null);
  const toastTimerRef = useRef(null);
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  const navLinks = getNavLinks(user);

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

  // =====================================================
  // Notifications quasi temps réel : vérification toutes les 5 s.
  // Si le compteur augmente, un toast s'affiche.
  // setState n'est appelé que dans le callback asynchrone (fetch).
  // =====================================================
  useEffect(() => {
    if (!user) return;

    let isMounted = true;
    prevCountRef.current = null;

    const fetchUnread = async () => {
      if (document.hidden) return; // onglet inactif : on économise les requêtes
      try {
        const res = await fetch("/api/notifications/unread-count", {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!isMounted) return;

        const count = Number(data?.count) || 0;
        const prev = prevCountRef.current;
        prevCountRef.current = count;
        setUnreadCount(count);

        // Nouvelle notification arrivée (pas au premier chargement)
        if (prev !== null && count > prev && data?.latest) {
          setToast({
            titre: data.latest.titre,
            message: data.latest.message,
            lien: data.latest.lien,
          });
          clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => setToast(null), 8000);
        }
      } catch {
        // Silencieux
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 5000);
    document.addEventListener("visibilitychange", fetchUnread);

    return () => {
      isMounted = false;
      clearInterval(interval);
      clearTimeout(toastTimerRef.current);
      document.removeEventListener("visibilitychange", fetchUnread);
    };
  }, [user]);

  // Valeur dérivée : 0 si déconnecté (pas de reset dans l'effet)
  const displayedUnread = user ? unreadCount : 0;

  const handleLogout = async () => {
    setOpen(false);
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
                <button type="button" onClick={handleLogout} className="navbar__logout">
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

          {/* 🔔 Cloche de notifications (visible desktop + mobile) */}
          {!loading && user && (
            <Link
              to="/notifications"
              className="navbar__bell"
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
            </Link>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="navbar__toggle"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
          >
            {open ? <X size={24} strokeWidth={2} /> : <Menu size={24} strokeWidth={2} />}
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

      {/* 🔔 Toast : nouvelle notification */}
      {toast && (
        <div className="fixed right-4 top-20 z-[60] w-[90%] max-w-sm animate-[fadeIn_0.3s_ease-out]">
          <div className="flex items-start gap-3 rounded-2xl border border-[#E4DFD3] bg-white p-4 shadow-lg">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-[#E8C77E]">
              <Bell size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0F3D3E]">{toast.titre}</p>
              <p className="mt-0.5 text-sm text-[#5C5A54]">{toast.message}</p>
              <Link
                to={toast.lien || "/notifications"}
                onClick={() => setToast(null)}
                className="mt-2 inline-block text-sm font-medium text-[#0F3D3E] underline underline-offset-2"
              >
                Voir
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="shrink-0 text-[#5C5A54] hover:text-[#0F3D3E]"
              aria-label="Fermer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}