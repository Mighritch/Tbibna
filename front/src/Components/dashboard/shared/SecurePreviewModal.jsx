import { useEffect, useRef, useState } from "react";
import {
  X, Play, Pause, Volume2, VolumeX, Maximize, RotateCcw,
  FileText, Video, FileType2, Download, ShieldCheck, Loader2,
} from "lucide-react";

const PLAYBACK_RATES = [1, 1.25, 1.5, 2];

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function CustomVideoPlayer({ src, title }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      video.play();
    } else {
      video.pause();
    }
  };

  const handleSeek = (e) => {
    const video = videoRef.current;
    if (!video || !duration) return;
    const newTime = (Number(e.target.value) / 100) * duration;
    video.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const skip = (seconds) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(Math.max(0, video.currentTime + seconds), duration || 0);
  };

  const handleVolumeChange = (e) => {
    const val = Number(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      setVolume(0.7);
      videoRef.current.volume = 0.7;
    }
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="relative flex flex-col overflow-hidden rounded-xl bg-black select-none"
    >
      <div className="relative flex aspect-video max-h-[68vh] w-full items-center justify-center bg-black">
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="metadata"
          controlsList="nodownload noplaybackrate"
          disablePictureInPicture
          onClick={togglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
            setIsBuffering(false);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          className="h-full w-full cursor-pointer object-contain"
          aria-label={title}
        />

        {isBuffering && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40">
            <Loader2 className="h-10 w-10 animate-spin text-[#F4C95D]" />
          </div>
        )}

        {!isPlaying && !isBuffering && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Lire la vidéo"
            className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-[#0F3D3E]/90 text-[#F4C95D] shadow-xl transition hover:scale-105 hover:bg-[#0F3D3E]"
          >
            <Play size={28} className="ml-1 fill-current" />
          </button>
        )}
      </div>

      {/* Barre de contrôles personnalisée */}
      <div className="space-y-2.5 bg-gradient-to-t from-[#082829] to-[#0F3D3E] px-4 py-3 text-white">
        {/* Barre de progression */}
        <div className="flex items-center gap-3">
          <span className="w-12 text-right font-mono text-xs text-white/80">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={0.1}
            value={progressPercent}
            onChange={handleSeek}
            aria-label="Position de lecture"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/25 accent-[#F4C95D]"
          />
          <span className="w-12 font-mono text-xs text-white/80">
            {formatTime(duration)}
          </span>
        </div>

        {/* Boutons d'action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Lecture"}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-[#F4C95D] transition hover:bg-white/20"
            >
              {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => skip(-10)}
              title="Reculer de 10s"
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw size={14} /> -10s
            </button>

            {/* Volume */}
            <div className="flex items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Activer le son" : "Couper le son"}
                className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
                className="hidden h-1 w-20 cursor-pointer appearance-none rounded-lg bg-white/25 accent-[#F4C95D] sm:block"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Sélecteur de vitesse (1x, 1.25x, 1.5x, 2x) */}
            <div
              role="group"
              aria-label="Vitesse de lecture"
              className="flex items-center rounded-lg border border-white/15 bg-black/25 p-0.5"
            >
              {PLAYBACK_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                    playbackRate === rate
                      ? "bg-[#F4C95D] text-[#0F3D3E]"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Plein écran"
              aria-label="Plein écran"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
            >
              <Maximize size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SecurePreviewModal({ cours, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if ((e.ctrlKey || e.metaKey) && ["s", "p", "u"].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!cours) return null;

  const fileUrl = `/api/cours/${cours.id}/fichier`;
  const isVideo = cours.typeContenu === "video";
  const isPdf = cours.typeContenu === "pdf";

  const TypeIcon = isVideo ? Video : isPdf ? FileText : FileType2;

  return (
    <div
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD3] bg-white shadow-2xl"
      >
        {/* En-tête de la modale */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E4DFD3] bg-[#FBF9F4] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#F4C95D]">
              <TypeIcon size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-base font-bold text-[#0F3D3E] sm:text-lg">
                {cours.titre}
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#5C5A54]">
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <ShieldCheck size={13} /> Lecture sécurisée intégrée
                </span>
                {cours.nomOriginalFichier && (
                  <span className="hidden truncate sm:inline">• {cours.nomOriginalFichier}</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la prévisualisation"
            className="rounded-xl border border-[#E4DFD3] bg-white p-2 text-[#5C5A54] transition hover:bg-[#0F3D3E] hover:text-[#F4C95D]"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corps de la prévisualisation */}
        <div className="flex-1 overflow-y-auto bg-[#1a1a1a] p-2 sm:p-4">
          {isVideo && <CustomVideoPlayer src={fileUrl} title={cours.titre} />}

          {isPdf && (
            <div className="relative h-[74vh] w-full overflow-hidden rounded-xl bg-neutral-900">
              <iframe
                src={`${fileUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`}
                title={cours.titre}
                className="h-full w-full border-0"
              />
            </div>
          )}

          {!isVideo && !isPdf && (
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#FBF9F4] px-6 py-16 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0F3D3E]/10 text-[#0F3D3E]">
                <FileType2 size={32} />
              </div>
              <h3 className="font-serif text-lg font-bold text-[#0F3D3E]">
                Aperçu direct indisponible pour les documents Word
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#5C5A54]">
                Ce cours est au format Word ({cours.nomOriginalFichier || ".docx"}). Vous pouvez le télécharger pour le consulter sur votre appareil.
              </p>
              <a
                href={`/api/cours/${cours.id}/telecharger`}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-[#F4C95D] transition hover:bg-[#082829]"
              >
                <Download size={16} /> Télécharger le document
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}