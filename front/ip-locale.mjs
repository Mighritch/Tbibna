import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";

const virtuelle = /virtual|vmware|vbox|vethernet|wsl|docker|bluetooth|vpn|tailscale|loopback/i;
const prioritaire = /wi-?fi|wlan|wireless/i;

const cartes = Object.entries(networkInterfaces())
  .filter(([nom]) => !virtuelle.test(nom))
  .sort(([a], [b]) => prioritaire.test(b) - prioritaire.test(a))
  .flatMap(([, adresses]) => adresses)
  .filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."));

const fichier = new URL(".env.local", import.meta.url);
const autres = existsSync(fichier)
  ? readFileSync(fichier, "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("VITE_PUBLIC_URL="))
  : [];

if (cartes.length) {
  const url = `http://${cartes[0].address}:5173`;
  writeFileSync(fichier, [...autres, `VITE_PUBLIC_URL=${url}`, ""].join("\n"));
  console.log(`Adresse des billets : ${url}`);
} else {
  console.warn("Aucun réseau détecté : connectez le PC au Wi-Fi puis relancez.");
}