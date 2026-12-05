/**
 * @file usePlayBlock.js
 * @description Hook for handling block playback in reader mode
 * Manages opening the appropriate modal based on block type
 */

import React from "react";
import { STUDIO_MODALS, determineModalForArea } from "../services/modal.service";

/**
 * Hook for handling block playback
 * @param {Object} params - Hook parameters
 * @param {Function} params.openModal - Function to open modals
 * @param {Function} params.setFormState - Function to set form state in store
 * @param {Function} [params.playInline] - Reader: (area, areaProps) => boolean;
 *   plays the block inside its rectangle on the page, false → use the modal
 * @returns {Object} Play block handlers
 */
const usePlayBlock = ({ openModal, setFormState, playInline }) => {
  /**
   * Open the block in the modal for its type (also "Open in full screen")
   * @param {Object} area - Area coordinates
   * @param {Object} areaProps - Area properties
   */
  const playInModal = React.useCallback(
    (area, areaProps) => {
      if (!areaProps) return;

      const { isComplex } = determineModalForArea(areaProps);

      // Object ids are checked first so an object block is never sent to the
      // raw video/audio player, whatever its typeOfLabel resolves to
      if (isComplex) {
        // Set the activeId in the store for PlayObjectModal2
        setFormState({ activeId: areaProps.text });
        openModal(STUDIO_MODALS.PLAY_OBJECT);
      } else if (areaProps.typeOfLabel === "video") {
        openModal(STUDIO_MODALS.VIDEO_PLAYER, {
          url: areaProps.video || areaProps.text,
        });
      } else if (areaProps.typeOfLabel === "audio") {
        openModal(STUDIO_MODALS.AUDIO_PLAYER, {
          url: areaProps.audio || areaProps.text,
        });
      } else {
        // Handle text and image types in quill modal
        openModal(STUDIO_MODALS.QUILL, {
          workingArea: {
            blockId: areaProps.blockId,
            contentType: areaProps.type,
            text: areaProps.text,
            typeOfLabel: areaProps.typeOfLabel,
            image: areaProps.image,
            label: areaProps.label,
          },
          updateAreaPropertyById: () => {},
          readOnly: true,
        });
      }
    },
    [openModal, setFormState]
  );

  /**
   * Handle playing a block - inside its rectangle when it can, otherwise in
   * the modal for its type
   * @param {Object} area - Area coordinates
   * @param {Object} areaProps - Area properties
   */
  const onPlayBlock = React.useCallback(
    (area, areaProps) => {
      if (!areaProps) return;
      if (playInline?.(area, areaProps)) return;
      playInModal(area, areaProps);
    },
    [playInline, playInModal]
  );

  /**
   * Check if a block is playable (has content)
   * @param {Object} areaProps - Area properties
   * @returns {boolean} True if block can be played
   */
  const isBlockPlayable = React.useCallback((areaProps) => {
    if (!areaProps) return false;
    return Boolean(areaProps.text || areaProps.image || areaProps.blockId);
  }, []);

  /**
   * Get play button label based on block type
   * @param {Object} areaProps - Area properties
   * @returns {string} Button label
   */
  const getPlayLabel = React.useCallback((areaProps) => {
    if (!areaProps) return "View";

    const { isComplex } = determineModalForArea(areaProps);
    return isComplex ? "Play" : "View";
  }, []);

  return {
    onPlayBlock,
    playInModal,
    isBlockPlayable,
    getPlayLabel,
  };
};

export default usePlayBlock;
