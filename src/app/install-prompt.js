"use client";

import { useEffect, useRef, useState } from "react";

const instructions = {
  en: {
    title: "Install TripSheetHQ",
    ios: "In Safari, open the Share menu and tap Add to Home Screen. If you see Open as Web App, turn it on, then tap Add.",
    android: "Open your browser menu and look for Install app or Add to Home screen.",
    desktop: "Look for an install icon in the address bar or an Install app option in your browser menu.",
    installed: "TripSheetHQ is open as an installed app.",
    close: "Close",
  },
  fr: {
    title: "Installer TripSheetHQ",
    ios: "Dans Safari, ouvrez le menu Partager et touchez Sur l’écran d’accueil. Si l’option Ouvrir comme app web s’affiche, activez-la, puis touchez Ajouter.",
    android: "Ouvrez le menu du navigateur et cherchez Installer l’application ou Ajouter à l’écran d’accueil.",
    desktop: "Cherchez l’icône d’installation dans la barre d’adresse ou l’option Installer l’application dans le menu du navigateur.",
    installed: "TripSheetHQ est ouvert en tant qu’application installée.",
    close: "Fermer",
  },
  es: {
    title: "Instalar TripSheetHQ",
    ios: "En Safari, abre el menú Compartir y toca Añadir a pantalla de inicio. Si aparece Abrir como app web, activa la opción y toca Añadir.",
    android: "Abre el menú del navegador y busca Instalar aplicación o Añadir a la pantalla de inicio.",
    desktop: "Busca el icono de instalación en la barra de direcciones o la opción Instalar aplicación en el menú del navegador.",
    installed: "TripSheetHQ está abierto como aplicación instalada.",
    close: "Cerrar",
  },
};

function installMode() {
  if (navigator.standalone || window.matchMedia("(display-mode: standalone)").matches) return "installed";
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/i.test(navigator.userAgent) ? "android" : "desktop";
}

export default function InstallPrompt() {
  const nativePrompt = useRef(null);
  const dialog = useRef(null);
  const [help, setHelp] = useState({ language: "en", mode: "desktop" });

  useEffect(() => {
    const capturePrompt = (event) => {
      event.preventDefault();
      nativePrompt.current = event;
    };
    const clearPrompt = () => { nativePrompt.current = null; };
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", clearPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", clearPrompt);
    };
  }, []);

  const openInstall = async () => {
    const mode = installMode();
    if (nativePrompt.current && mode !== "installed") {
      const prompt = nativePrompt.current;
      nativePrompt.current = null;
      try {
        await prompt.prompt();
        return;
      } catch {
        // Show manual steps if the browser can no longer open its prompt.
      }
    }
    const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
    const language = languages
      .map((locale) => locale?.split("-")[0].toLowerCase())
      .find((code) => Object.hasOwn(instructions, code)) || "en";
    setHelp({ language, mode });
    dialog.current.showModal();
  };

  const copy = instructions[help.language];
  return (
    <>
      <button type="button" onClick={openInstall}>Install app</button>
      <dialog ref={dialog} className="install-dialog" aria-labelledby="install-title" lang={help.language}>
        <h2 id="install-title">{copy.title}</h2>
        <p>{copy[help.mode]}</p>
        <form method="dialog">
          <button type="submit">{copy.close}</button>
        </form>
      </dialog>
    </>
  );
}
