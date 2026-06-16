import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDuration } from '@/lib/utils';

interface AudioPlayerProps {
  src: string;
  className?: string;
  coverSrc?: string | null;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ src, className, coverSrc }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;

    // ensure cross origin (for signed urls and CORS)
    try { a.crossOrigin = 'anonymous'; } catch {}

    const onTime = () => setCurrentTime(a.currentTime);
    const onLoaded = () => {
      console.debug('Audio loadedmetadata', { src: a.src, duration: a.duration });
      setDuration(a.duration || 0);
    };
    const onEnd = () => setIsPlaying(false);
    const onError = () => {
      console.error('Audio load error for src', src);
      setError('Erro ao carregar o áudio');
    };

    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onLoaded);
    a.addEventListener('ended', onEnd);
    a.addEventListener('error', onError);

    // ensure element loads current src
    try { a.load(); } catch (e) { console.debug('audio.load() error', e); }

    const onOtherPlay = (e: Event) => {
      const playingEl = (e as CustomEvent).detail as HTMLAudioElement | null;
      if (playingEl && audioRef.current && playingEl !== audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener('audio-play', onOtherPlay as EventListener);

    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onLoaded);
      a.removeEventListener('ended', onEnd);
      a.removeEventListener('error', onError);
      window.removeEventListener('audio-play', onOtherPlay as EventListener);
    };
  }, [src]);

  const toggle = async () => {
    if (!audioRef.current) return;
    try {
      console.debug('Audio toggle', { src: audioRef.current.src, isPlaying });
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        // notify other players to pause
        window.dispatchEvent(new CustomEvent('audio-play', { detail: audioRef.current }));
        try {
          await audioRef.current.play();
          setIsPlaying(true);
          setError(null);
        } catch (playErr) {
          console.error('Audio play error', playErr, 'src=', audioRef.current?.src);
          setError('Não foi possível reproduzir o áudio');
        }
      }
    } catch (e) {
      console.error('Audio play error', e, 'src=', audioRef.current?.src);
      setError('Erro inesperado ao reproduzir');
    }
  };

  const retryPlay = async () => {
    if (!audioRef.current) return;
    try {
      setError(null);
      audioRef.current.load();
      await audioRef.current.play();
      setIsPlaying(true);
    } catch (e) {
      console.error('Retry play failed', e, 'src=', audioRef.current?.src);
      setError('Erro ao tentar reproduzir (retry)');
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = v;
      setCurrentTime(v);
    }
  };

  return (
    <div className={`w-full max-w-full rounded-3xl border bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 border-slate-100 dark:border-slate-700 p-3 shadow-sm ${className || ''}`}>
      <audio ref={audioRef} src={src} preload="metadata" crossOrigin="anonymous" className="hidden" />

      <div className="flex items-center gap-3 w-full">
        <Button
          variant="secondary"
          size="icon"
          onClick={toggle}
          className="h-12 w-12 rounded-3xl bg-[#25D366]/10 text-[#25D366] shadow-sm hover:bg-[#25D366]/20 dark:bg-[#25D366]/10 dark:text-[#25D366]"
        >
          {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </Button>

        <div className="flex-1 min-w-0 w-full">
          <input
            type="range"
            min={0}
            max={duration || 0}
            value={currentTime}
            onChange={handleSeek}
            className="audio-range w-full h-4 cursor-pointer accent-[#25D366]"
            style={
              {
                WebkitAppearance: 'slider-horizontal',
                '--range-progress': `${duration ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0}%`,
              } as React.CSSProperties
            }
          />
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {formatDuration(Math.floor(currentTime))} / {formatDuration(Math.floor(duration))}
            </span>
            <span className="text-slate-600 dark:text-slate-400">Áudio</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={retryPlay} className="text-[#25D366] underline">
              Tentar novamente
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AudioPlayer;
