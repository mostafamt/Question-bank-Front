import React from "react";
import clsx from "clsx";
import { useQuery } from "@tanstack/react-query";
import { CircularProgress, IconButton, Tooltip } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
import { getObject } from "../../../../api/bookapi";
import { getEmbedUrl, isEmbeddableVideoUrl } from "../../../../utils/video";
import { INLINE_PLAYBACK } from "../../constants";
import { INLINE_MODES } from "../../services/inlinePlayback.service";
import { sanitizeHtml } from "../../../../utils/sanitize";
import InlineAudioPlayer from "./InlineAudioPlayer";
import styles from "./inlineBlockPlayer.module.scss";

/**
 * @file InlineBlockPlayer.jsx
 * @description Reader: plays a block inside its own rectangle on the page,
 * in place of the block's click button. Positioned with the same style as
 * the button, so it follows zoom / resize without remounting (iframes and
 * videos keep playing). See docs/2026-12-05/INLINE_BLOCK_PLAYBACK_PLAN.md
 */

/** YouTube / Vimeo embed that starts playing right away */
export const withAutoplay = (url) => {
  try {
    const embed = new URL(url);
    embed.searchParams.set("autoplay", "1");
    return embed.toString();
  } catch {
    return url;
  }
};

const InlineObject = ({ objectId, title }) => {
  // Same query key as PlayObjectModal2, so "Open in full screen" is instant
  const { data: object, isFetching } = useQuery({
    queryKey: ["get-object", objectId],
    queryFn: () => getObject(objectId),
    refetchOnWindowFocus: false,
  });

  if (isFetching && !object) {
    return (
      <div className={styles.message}>
        <CircularProgress size="1.5rem" />
      </div>
    );
  }
  if (!object?.url) {
    return <div className={styles.message}>No object URL is available.</div>;
  }
  return (
    <iframe
      className={styles.media}
      src={object.url}
      title={object.questionName || title}
      frameBorder="0"
      allow="autoplay; fullscreen"
      allowFullScreen
    />
  );
};

/**
 * The block's text (e.g. in the reader's content language, or corrected
 * scan text) over the printed text, scrolling when it is longer
 */
const InlineText = ({ html }) => {
  const clean = React.useMemo(() => sanitizeHtml(html), [html]);
  return (
    <div
      className={styles.text}
      // Arabic / English content: follow the text's own direction
      dir="auto"
      tabIndex={0}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
};

const InlineVideo = ({ src }) =>
  isEmbeddableVideoUrl(src) ? (
    <iframe
      className={styles.media}
      src={withAutoplay(getEmbedUrl(src))}
      title="Video"
      frameBorder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  ) : (
    // Started by the reader's click, so autoplay is allowed
    <video className={styles.media} src={src} controls autoPlay playsInline />
  );

/**
 * @param {Object} props
 * @param {string} props.mode - INLINE_MODES value
 * @param {string} props.src - URL, object id for objects, HTML for text
 * @param {Object} props.areaProps - The block's areasProperties entry
 * @param {Object} props.style - Position (getBlockStyle)
 * @param {boolean} [props.highlighted]
 * @param {Function} props.onClose
 * @param {Function} props.onExpand - Open the block in the modal
 */
const InlineBlockPlayer = ({
  mode,
  src,
  areaProps,
  style,
  highlighted = false,
  onClose,
  onExpand,
}) => {
  const rootRef = React.useRef(null);
  const width = parseFloat(style?.width) || 0;
  const title = areaProps?.label || areaProps?.type || "Block";

  // Move focus into the player so Esc / keyboard controls work right away
  React.useEffect(() => {
    const root = rootRef.current;
    (root?.querySelector("[data-autofocus]") || root)?.focus({
      preventScroll: true,
    });
  }, []);

  const isAudio = mode === INLINE_MODES.AUDIO;
  // Text fills its box, so the buttons would hide the first words
  const toolbarOnHover =
    mode === INLINE_MODES.TEXT || width < INLINE_PLAYBACK.TOOLBAR_MIN_WIDTH;

  return (
    <div
      ref={rootRef}
      className={clsx(
        styles.player,
        isAudio && styles["player-audio"],
        toolbarOnHover && styles["toolbar-on-hover"],
        highlighted && styles.highlighted
      )}
      style={style}
      role="region"
      aria-label={`Playing: ${title}`}
      tabIndex={-1}
      // Wheel / swipe here belongs to the player, not to page navigation
      data-inline-player=""
      onContextMenu={(event) => event.stopPropagation()}
    >
      {isAudio ? (
        <InlineAudioPlayer src={src} width={width} onClose={onClose} />
      ) : (
        <>
          {mode === INLINE_MODES.IMAGE && (
            <img className={styles.image} src={src} alt={title} />
          )}
          {mode === INLINE_MODES.VIDEO && <InlineVideo src={src} />}
          {mode === INLINE_MODES.TEXT && <InlineText html={src} />}
          {mode === INLINE_MODES.OBJECT && (
            <InlineObject objectId={src} title={title} />
          )}
          <div className={styles.toolbar}>
            <Tooltip title="Open in full screen">
              <IconButton
                size="small"
                className={styles["toolbar-button"]}
                onClick={onExpand}
                aria-label="Open in full screen"
              >
                <OpenInFullIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Close">
              <IconButton
                size="small"
                className={styles["toolbar-button"]}
                onClick={onClose}
                aria-label="Close"
                data-autofocus
              >
                <CloseIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
          </div>
        </>
      )}
    </div>
  );
};

export default InlineBlockPlayer;
