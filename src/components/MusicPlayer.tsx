import { useEffect, useRef, useState } from 'preact/hooks';
import { toast } from '@/utils/toast';

export interface Track {
  id: string;
  title: string;
  releasedAt: string;
  audioUrl: string;
  fileName: string;
  coverUrl?: string;
  downloads: number;
}

interface MusicPlayerProps {
  tracks: Track[];
}

const numberFormatter = new Intl.NumberFormat('pt-BR');

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';

  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.28-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4" width="4" height="16" rx="1.2" />
      <rect x="14" y="4" width="4" height="16" rx="1.2" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

interface TrackRowProps {
  track: Track;
  isActive: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  downloads: number;
  downloading: boolean;
  onToggle: (id: string) => void;
  onSeek: (id: string, seconds: number) => void;
  onDuration: (id: string, seconds: number) => void;
  onDownload: (track: Track) => void;
}

function TrackRow({
  track,
  isActive,
  isPlaying,
  currentTime,
  duration,
  downloads,
  downloading,
  onToggle,
  onSeek,
  onDuration,
  onDownload,
}: TrackRowProps) {
  const rowRef = useRef<HTMLElement>(null);
  const onDurationRef = useRef(onDuration);
  onDurationRef.current = onDuration;

  // Carrega apenas os metadados (duração) das faixas que entram na tela.
  useEffect(() => {
    if (duration > 0) return;

    const node = rowRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    let probe: HTMLAudioElement | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();

        probe = new Audio();
        probe.preload = 'metadata';
        probe.src = track.audioUrl;

        const cleanup = () => {
          if (!probe) return;
          probe.removeEventListener('loadedmetadata', handleMetadata);
          probe.src = '';
          probe = null;
        };

        const handleMetadata = () => {
          if (probe && Number.isFinite(probe.duration) && probe.duration > 0) {
            onDurationRef.current(track.id, probe.duration);
          }
          cleanup();
        };

        probe.addEventListener('loadedmetadata', handleMetadata);
        probe.addEventListener('error', cleanup, { once: true });
      },
      { rootMargin: '300px 0px' },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (probe) {
        probe.src = '';
        probe = null;
      }
    };
  }, [track.audioUrl, track.id, duration]);

  const percent =
    isActive && duration > 0
      ? Math.min(Math.max((currentTime / duration) * 100, 0), 100)
      : 0;

  function handleSeek(event: MouseEvent) {
    if (!isActive || duration <= 0) return;

    const bar = event.currentTarget as HTMLElement;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(
      Math.max((event.clientX - rect.left) / rect.width, 0),
      1,
    );

    onSeek(track.id, ratio * duration);
  }

  return (
    <article
      class={`mp-track${isActive ? ' is-active' : ''}`}
      ref={rowRef}
      data-id={track.id}
    >
      <div class="mp-track-head">
        <div class={`mp-art${track.coverUrl ? ' has-cover' : ''}`}>
          {track.coverUrl && <img src={track.coverUrl} alt="" loading="lazy" />}

          <button
            type="button"
            class="mp-play"
            onClick={() => onToggle(track.id)}
            aria-label={`${isActive && isPlaying ? 'Pausar' : 'Reproduzir'} ${track.title}`}
          >
            {isActive && isPlaying ? <PauseIcon /> : <PlayIcon />}
          </button>
        </div>

        <div class="mp-info">
          <h3 class="mp-title">{track.title}</h3>
          <p class="mp-date">Lançado em {track.releasedAt}</p>
        </div>

        <div class="mp-actions">
          <span class="mp-count" title="Downloads">
            <DownloadIcon />
            {numberFormatter.format(downloads)} downloads
          </span>

          <button
            type="button"
            class={`mp-download${isActive ? ' is-primary' : ''}`}
            onClick={() => onDownload(track)}
            disabled={downloading}
          >
            <DownloadIcon />
            {downloading ? 'Baixando...' : 'Baixar faixa'}
          </button>
        </div>
      </div>

      <div class="mp-progress-row">
        <span class="mp-time mp-time-current">
          {formatTime(isActive ? currentTime : 0)}
        </span>

        <button
          type="button"
          class="mp-progress"
          onClick={handleSeek}
          aria-label={`Avançar em ${track.title}`}
          disabled={!isActive || duration <= 0}
        >
          <span style={{ width: `${percent}%` }} />
        </button>

        <span class="mp-time mp-time-total">
          {duration > 0 ? formatTime(duration) : '--:--'}
        </span>
      </div>
    </article>
  );
}

export default function MusicPlayer({ tracks }: MusicPlayerProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [downloads, setDownloads] = useState<Record<string, number>>(() =>
    Object.fromEntries(tracks.map((track) => [track.id, track.downloads])),
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const shouldPlayOnLoad = useRef(false);
  const playRecorded = useRef(false);
  const activeTrack = tracks.find((track) => track.id === activeId) ?? null;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeId) return;

    playRecorded.current = false;
    setCurrentTime(0);

    if (shouldPlayOnLoad.current) {
      shouldPlayOnLoad.current = false;
      void audio.play().catch(() => setIsPlaying(false));
    }
  }, [activeId]);

  function toggleTrack(id: string) {
    const audio = audioRef.current;

    if (activeId === id && audio) {
      if (audio.paused) {
        void audio.play().catch(() => setIsPlaying(false));
      } else {
        audio.pause();
      }
      return;
    }

    shouldPlayOnLoad.current = true;
    setActiveId(id);
  }

  function registerPlay() {
    const track = activeTrack;

    if (!track || playRecorded.current) return;

    playRecorded.current = true;

    void fetch('/api/music/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: track.id }),
    }).catch(() => {
      // A reprodução não deve interromper a experiência de escuta.
    });
  }

  function seek(id: string, seconds: number) {
    if (activeId !== id) return;

    const audio = audioRef.current;
    if (!audio) return;

    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }

  function registerDuration(id: string, seconds: number) {
    setDurations((previous) =>
      previous[id] ? previous : { ...previous, [id]: seconds },
    );
  }

  async function downloadTrack(track: Track) {
    if (downloadingId) return;
    setDownloadingId(track.id);

    try {
      const response = await fetch(track.audioUrl);
      if (!response.ok) {
        throw new Error(`Status: ${response.status}`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = track.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);

      const counter = await fetch('/api/music/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: track.id }),
      });

      if (counter.ok) {
        const data = await counter.json();
        setDownloads((previous) => ({
          ...previous,
          [track.id]: data.downloads,
        }));
      } else {
        setDownloads((previous) => ({
          ...previous,
          [track.id]: (previous[track.id] ?? 0) + 1,
        }));
      }

      toast('Música baixada com sucesso!', 'success');
    } catch {
      toast('Falha no download.', 'error');
    } finally {
      setDownloadingId(null);
    }
  }

  if (tracks.length === 0) {
    return <p class="mp-empty">Nenhuma faixa disponível ainda.</p>;
  }

  return (
    <>
      <div class="mp-list">
        {tracks.map((track) => (
          <TrackRow
            key={track.id}
            track={track}
            isActive={activeId === track.id}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={durations[track.id] ?? 0}
            downloads={downloads[track.id] ?? track.downloads}
            downloading={downloadingId === track.id}
            onToggle={toggleTrack}
            onSeek={seek}
            onDuration={registerDuration}
            onDownload={downloadTrack}
          />
        ))}
      </div>

      <audio
        ref={audioRef}
        class="mp-audio"
        src={activeTrack?.audioUrl}
        preload="metadata"
        onPlay={() => {
          setIsPlaying(true);
          registerPlay();
        }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) =>
          setCurrentTime(event.currentTarget.currentTime)
        }
        onLoadedMetadata={(event) => {
          if (!activeId) return;
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) {
            registerDuration(activeId, value);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
          playRecorded.current = false;
        }}
      />
    </>
  );
}
