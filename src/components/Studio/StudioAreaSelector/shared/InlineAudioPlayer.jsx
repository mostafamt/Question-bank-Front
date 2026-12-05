import React from "react";
import clsx from "clsx";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CloseIcon from "@mui/icons-material/Close";
import { INLINE_PLAYBACK } from "../../constants";
import styles from "./inlineBlockPlayer.module.scss";

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds)) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/**
 * Compact audio player that fits any block rectangle, even a thin one:
 * play/pause, a seekable progress bar, the elapsed time when there is room,
 * and close. (The native <audio controls> needs ~250px of width.)
 *
 * @param {Object} props
 * @param {string} props.src - Audio URL
 * @param {number} props.width - Rectangle width (px)
 * @param {Function} props.onClose
 */
const InlineAudioPlayer = ({ src, width, onClose }) => {
  const audioRef = React.useRef(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [time, setTime] = React.useState({ current: 0, duration: 0 });

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  };

  const seek = (event) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    audio.currentTime = ratio * audio.duration;
  };

  const onSeekKey = (event) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (event.key === "ArrowRight") audio.currentTime += 5;
    else if (event.key === "ArrowLeft") audio.currentTime -= 5;
    else return;
    event.preventDefault();
  };

  const progress = time.duration ? (time.current / time.duration) * 100 : 0;
  const showTime = width >= INLINE_PLAYBACK.AUDIO_TIME_MIN_WIDTH;

  return (
    <div className={styles.audio}>
      {/* Started by the reader's click, so autoplay is allowed */}
      <audio
        ref={audioRef}
        src={src}
        autoPlay
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) =>
          setTime({
            current: e.currentTarget.currentTime,
            duration: e.currentTarget.duration,
          })
        }
        onLoadedMetadata={(e) =>
          setTime((prev) => ({ ...prev, duration: e.currentTarget.duration }))
        }
      />
      <button
        type="button"
        className={styles["audio-button"]}
        onClick={togglePlay}
        aria-label={isPlaying ? "Pause" : "Play"}
        data-autofocus
      >
        {isPlaying ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
      </button>
      <div
        className={styles["audio-progress"]}
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(time.duration) || 0}
        aria-valuenow={Math.round(time.current)}
        onClick={seek}
        onKeyDown={onSeekKey}
      >
        <div className={styles["audio-progress-fill"]} style={{ width: `${progress}%` }} />
      </div>
      {showTime && (
        <span className={styles["audio-time"]}>{formatTime(time.current)}</span>
      )}
      <button
        type="button"
        className={clsx(styles["audio-button"], styles["audio-close"])}
        onClick={onClose}
        aria-label="Close"
      >
        <CloseIcon fontSize="small" />
      </button>
    </div>
  );
};

export default InlineAudioPlayer;
