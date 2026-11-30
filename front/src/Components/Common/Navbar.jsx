import { useEffect, useState } from "react";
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
  // Nombre de notifications non lues (optionnel, silencieux)
  // Adapte l'URL à ton API. Si elle n'existe pas : badge masqué.
  // setState n'est appelé que dans le callback asynchrone (fetch),
  // jamais de façon synchrone dans le corps de l'effet.
  // =====================================================
  useEffect(() => {
    if (!user) return;

    let isMounted = true;

    const fetchUnread = async () => {
      try {
        const res = await fetch("/api/notifications/unread-count", {
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted) setUnreadCount(Number(data?.count) || 0);
      } catch {
        // Silencieux
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 60000); // toutes les 60 s

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user]);

  // Valeur dérivée : 0 si déconnecté (pas besoin de reset dans l'effet)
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
    </header>
  );
}