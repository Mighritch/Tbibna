const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPE = "https://www.googleapis.com/auth/meetings.space.created";
const SCRIPT_URL = "https://accounts.google.com/gsi/client";

let scriptPromise;

export function chargerGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        scriptPromise = undefined;
        reject(new Error("Impossible de charger les services Google."));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

function demanderJeton() {
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (reponse) => {
        if (reponse.error || !window.google.accounts.oauth2.hasGrantedAllScopes(reponse, SCOPE)) {
          reject(new Error("Autorisation Google Meet refusée."));
          return;
        }
        resolve(reponse.access_token);
      },
      error_callback: () => reject(new Error("La fenêtre Google a été fermée ou bloquée.")),
    });
    client.requestAccessToken();
  });
}

export async function creerLienMeet() {
  if (!CLIENT_ID) throw new Error("VITE_GOOGLE_CLIENT_ID est manquant dans .env.local.");
  await chargerGoogle();
  const jeton = await demanderJeton();
  const res = await fetch("https://meet.googleapis.com/v2/spaces", {
    method: "POST",
    headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
    body: JSON.stringify({ config: { accessType: "OPEN" } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.meetingUri) {
    throw new Error(data.error?.message || "Impossible de générer le lien Google Meet.");
  }
  return data.meetingUri;
}