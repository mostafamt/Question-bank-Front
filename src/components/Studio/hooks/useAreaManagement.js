import React from "react";
import { toast } from "react-toastify";
import { v4 as uuidv4 } from "uuid";

import { initAreas, initAreasProperties } from "../initializers";
import {
  validateRefAccess,
  processPageAreas,
} from "../services/coordinate.service";
import { deleteAreaByIndex } from "../utils";
import { isDeepBlock } from "../utils";
import {
  DELETED,
  onEditTextField,
  reorder,
  updateAreasProperties,
} from "../../../utils/ocr";
import { TIMEOUTS } from "../constants";
import { capturePageSnapshot } from "../services/pageCapture.service";
import { submitPages } from "../../../api/bookapi";
import { isValidPercentCoords } from "../../../utils/coordinates";

/** Blocks that would be saved with coordinates outside the page */
export const findBlocksWithInvalidCoords = (pageAreasProperties = []) =>
  pageAreasProperties.filter(
    (block) => block.status !== DELETED && !isValidPercentCoords(block)
  );

const useAreaManagement = ({
  pages,
  setPages,
  activePageIndex,
  types,
  studioEditorRef,
  subObject = false,
  type,
  handleSubmit,
  updateAreaPropertyForParent,
  activePageId,
  virtualBlocks,
  refetch,
  pageContainerRef,
  setShowBlocksStyling,
  chapterId,
  isReaderMode = false,
}) => {
  // Store raw pages for deferred conversion (% → px on first image load)
  const rawPagesRef = React.useRef(pages);

  // Ref to the latest recalculateAreas, so async flows (e.g. post-submit
  // resync) always call the version closed over fresh state, not the one
  // captured when the async function started.
  const recalculateAreasRef = React.useRef(null);

  // Start with empty arrays — areas are populated after image loads with real pixel values
  const [areas, setAreas] = React.useState(() => pages.map(() => []));

  const [loadingSubmit, setLoadingSubmit] = React.useState(false);

  const [areasProperties, setAreasProperties] = React.useState(() =>
    initAreasProperties(pages, types)
  );

  const [, setShowVB] = React.useState(false);

  // Track deleted deep block areas for white background rendering during snapshot
  // Structure: deletedDeepBlockAreas[pageIndex] = [{ id, x, y, width, height, unit }, ...]
  const [deletedDeepBlockAreas, setDeletedDeepBlockAreas] = React.useState(() =>
    pages.map(() => [])
  );

  // Keep rawPagesRef aligned with the `pages` prop. It's the source of truth
  // recalculateAreas reads raw block coordinates from, and the lazy useState
  // above only captures `pages` once at mount — if pages arrive asynchronously
  // (e.g. ScanAndUpload starts with [] while its query is loading) this ref
  // would otherwise stay stale forever.
  React.useEffect(() => {
    rawPagesRef.current = pages;
  }, [pages]);

  // When pages grows (e.g. a new page is added, or pages arrive asynchronously
  // after this hook first mounted with pages=[]), extend areasProperties with
  // real data from those pages' blocks — padding with blank arrays here would
  // silently drop already-fetched blocks and make them disappear from
  // StudioActions. `areas` stays blank per new page by design (recalculateAreas
  // fills it in once the image has loaded and pixel conversion is possible).
  React.useEffect(() => {
    setAreas((prev) => {
      if (prev.length >= pages.length) return prev;
      return [...prev, ...Array(pages.length - prev.length).fill([])];
    });
    setAreasProperties((prev) => {
      if (prev.length >= pages.length) return prev;
      const newPages = pages.slice(prev.length);
      return [...prev, ...initAreasProperties(newPages, types)];
    });
    setDeletedDeepBlockAreas((prev) => {
      if (prev.length >= pages.length) return prev;
      return [...prev, ...Array(pages.length - prev.length).fill([])];
    });
  }, [pages, pages.length, types]);

  const getBlockFromBlockId = (id) => {
    if (!id) return null;

    // Search inside areas for all pages
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
      const areaBlock = areasProperties[pageIndex]?.find((a) => {
        return a.id === id;
      });

      if (areaBlock) {
        return {
          ...areaBlock,
          pageIndex,
          type: "area",
        };
      }
    }

    console.warn(`Block with id "${id}" not found.`);
    return null;
  };

  /**
   * Recalculates area pixel coordinates based on the currently loaded image's dimensions.
   *
   * On first call for a page (areas are empty), builds areas from raw API data
   * and converts % → px in one step. On subsequent calls (zoom, virtual blocks),
   * reconverts existing areas using stored percentage metadata.
   */
  const recalculateAreas = () => {
    setAreas((prevState) => {
      const refValidation = validateRefAccess(studioEditorRef);
      if (!refValidation.isValid) return prevState;

      const { dimensions } = refValidation;
      const newAreas = [...prevState];
      const activePageAreas = newAreas[activePageIndex];

      // First load: page has no areas yet — build from raw API data + convert
      if (
        (!activePageAreas || activePageAreas.length === 0) &&
        rawPagesRef.current[activePageIndex]?.blocks?.length
      ) {
        const rawAreas = initAreas([rawPagesRef.current[activePageIndex]])[0];
        newAreas[activePageIndex] = processPageAreas(
          rawAreas,
          areasProperties[activePageIndex],
          dimensions
        );
        return newAreas;
      }

      // Subsequent calls (zoom, virtual blocks): reconvert existing areas
      if (activePageAreas?.length) {
        newAreas[activePageIndex] = processPageAreas(
          activePageAreas,
          areasProperties[activePageIndex],
          dimensions
        );
      }

      return newAreas;
    });
  };

  React.useEffect(() => {
    recalculateAreasRef.current = recalculateAreas;
  });

  // Tell the author when the page has blocks saved outside the page; they are
  // shown at a placeholder position (see processPageAreas)
  const invalidAreasCount =
    areas[activePageIndex]?.filter((area) => area._invalidCoords).length ?? 0;
  React.useEffect(() => {
    if (isReaderMode || !invalidAreasCount) return;
    toast.warning(
      `${invalidAreasCount} block(s) on this page have an invalid saved position. They are outlined in red — move or redraw them, then save.`,
      { toastId: `invalid-coords-${activePageId}` }
    );
  }, [isReaderMode, invalidAreasCount, activePageId]);

  const updateAreaProperty = React.useCallback(
    (idx, property) => {
      setAreasProperties((prevState) => {
        let newTrialAreas = [...prevState];
        if (idx === -1) {
          const lastIndex = idx + areasProperties[activePageIndex].length;
          newTrialAreas[activePageIndex][lastIndex] = {
            ...newTrialAreas[activePageIndex][lastIndex],
            ...property,
          };
        } else {
          newTrialAreas[activePageIndex][idx] = {
            ...newTrialAreas[activePageIndex][idx],
            ...property,
          };
        }
        return newTrialAreas;
      });
    },
    [activePageIndex, areasProperties]
  );

  /**
   * Handle area deletion
   * - First checks if area exists in areas array
   * - Deep blocks: Store for white background rendering, then proceed with deletion
   * - Server areas: Mark as DELETED status (soft delete)
   * - Client areas: Remove from both arrays (hard delete)
   * @param {string} id - Id of the area to delete
   */
  const addDeletedDeepBlockArea = React.useCallback(
    (area, areaProps) => {
      setDeletedDeepBlockAreas((prevState) => {
        const newDeletedAreas = [...prevState];
        newDeletedAreas[activePageIndex] = [
          ...newDeletedAreas[activePageIndex],
          {
            id: areaProps.id,
            x: area._percentX ?? area.x,
            y: area._percentY ?? area.y,
            width: area._percentWidth ?? area.width,
            height: area._percentHeight ?? area.height,
            unit: area._unit || "percentage",
            source: "deep-block",
          },
        ];
        return newDeletedAreas;
      });
    },
    [activePageIndex]
  );

  const updateAreaPropertyById = React.useCallback(
    (id, property) => {
      setAreasProperties((prevState) => {
        const newAreasProperties = [...prevState];
        newAreasProperties[activePageIndex] = newAreasProperties[
          activePageIndex
        ].map((area) => {
          if (area.id === id) {
            return {
              ...area,
              ...property,
            };
          }
          return area;
        });
        return newAreasProperties;
      });
    },
    [activePageIndex]
  );

  const onClickDeleteArea = React.useCallback(
    (id) => {
      // 1. Resolve the real index from the id. The UI list hides soft-deleted
      // areas, so its positions don't match the unfiltered arrays here.
      const idx = (areasProperties[activePageIndex] || []).findIndex(
        (a) => a.id === id
      );

      if (idx === -1) {
        console.warn(`Cannot delete area "${id}": not found in areasProperties`);
        return;
      }

      // 2. Check areas (source of truth for rendered areas)
      const area = areas[activePageIndex]?.[idx];

      if (!area) {
        console.warn(`Cannot delete area "${id}": area not found in areas`);
        return;
      }

      // 3. Get corresponding areaProps for server status check
      const areaProps = areasProperties[activePageIndex][idx];

      // 4. Check if this is a deep block and store coordinates for white rendering
      // Only store if it's server-side (has a snapshot to render the overlay on)
      if (isDeepBlock(areaProps) && areaProps?.isServer) {
        addDeletedDeepBlockArea(area, areaProps);
      }

      // 5. Determine delete strategy based on server status
      if (areaProps?.isServer) {
        // Soft delete: mark as deleted for server sync
        updateAreaPropertyById(id, { status: DELETED });
      } else {
        // Hard delete: remove from both arrays using callback form
        setAreas((prevAreas) =>
          deleteAreaByIndex(prevAreas, activePageIndex, idx)
        );
        setAreasProperties((prevProps) =>
          deleteAreaByIndex(prevProps, activePageIndex, idx)
        );
      }
    },
    [
      activePageIndex,
      areas,
      areasProperties,
      updateAreaPropertyById,
      addDeletedDeepBlockArea,
    ]
  );

  /**
   * Add a manually-drawn white-out rectangle (from the ImageActions "white
   * overlay" tool). Reuses the deep-block white-overlay pipeline — it's
   * rendered by the same WhiteAreaOverlay and baked into the same submit-time
   * snapshot — but is tagged `source: "manual"` so it can be individually
   * removed before submit, unlike deep-block overlays.
   * @param {{x: number, y: number, width: number, height: number, unit?: string}} area
   */
  const addManualWhiteOverlayArea = (area) => {
    setDeletedDeepBlockAreas((prevState) => {
      const newDeletedAreas = [...prevState];
      newDeletedAreas[activePageIndex] = [
        ...newDeletedAreas[activePageIndex],
        {
          id: uuidv4(),
          x: area.x,
          y: area.y,
          width: area.width,
          height: area.height,
          unit: area.unit || "percentage",
          source: "manual",
        },
      ];
      return newDeletedAreas;
    });
  };

  /**
   * Remove a single manual white-out rectangle by id (undo before submit).
   * @param {string} id
   */
  const removeWhiteOverlayArea = (id) => {
    setDeletedDeepBlockAreas((prevState) => {
      const newDeletedAreas = [...prevState];
      newDeletedAreas[activePageIndex] = newDeletedAreas[activePageIndex].filter(
        (area) => area.id !== id
      );
      return newDeletedAreas;
    });
  };

  const onEditText = (id, text) => {
    const newAreasProperties = onEditTextField(
      areasProperties,
      activePageIndex,
      id,
      text
    );
    setAreasProperties(newAreasProperties);
  };

  const syncAreasProperties = (areasToSync = areas) => {
    const newAreasProperties = updateAreasProperties(
      areasProperties,
      activePageIndex,
      areasToSync,
      subObject,
      type,
      pages?.[activePageIndex]?.isNewPage === true
    );
    setAreasProperties(newAreasProperties);
  };

  const onChangeArea = (areasParam) => {
    const isNewAreaAdded = areasParam.length > areasProperties[activePageIndex].length;

    // Add metadata to new areas
    const areasWithMetadata = areasParam.map((area, idx) => {
      // Check if this is an existing area
      const existingArea = areas[activePageIndex]?.[idx];

      if (existingArea) {
        // AreaSelector echoes back the SAME (px) coordinates for every area
        // not currently being dragged/resized — only the one actively being
        // edited gets genuinely fresh values. Detect that by comparing against
        // what we last stored: unchanged means static (preserve _percent*,
        // since area.x/y/width/height here are stale px, not percentages);
        // changed means this is the active area (recompute _percent* from it).
        // Using `existingArea._percentWidth ?? area.width` unconditionally
        // would freeze at a legitimate 0 (mousedown start) forever, since `??`
        // only falls back on null/undefined.
        const hasMoved =
          area.x !== existingArea.x ||
          area.y !== existingArea.y ||
          area.width !== existingArea.width ||
          area.height !== existingArea.height;

        return {
          ...area,
          _unit: existingArea._unit || "percentage",
          _updated: existingArea._updated || false,
          _percentX: hasMoved ? area.x : existingArea._percentX ?? area.x,
          _percentY: hasMoved ? area.y : existingArea._percentY ?? area.y,
          _percentWidth: hasMoved
            ? area.width
            : existingArea._percentWidth ?? area.width,
          _percentHeight: hasMoved
            ? area.height
            : existingArea._percentHeight ?? area.height,
        };
      } else {
        // New area - set metadata (AreaSelector uses percentage)
        return {
          ...area,
          _unit: "percentage",
          _updated: false,
          // Store original percentage coordinates
          _percentX: area.x,
          _percentY: area.y,
          _percentWidth: area.width,
          _percentHeight: area.height,
        };
      }
    });

    const newAreasParam = [...areas];
    newAreasParam[activePageIndex] = areasWithMetadata;
    setAreas(newAreasParam);

    // Sync areasProperties whenever areas change (new area added or existing area moved)
    if (isNewAreaAdded) {
      syncAreasProperties(newAreasParam);
    } else {
      // Check if any existing area has moved
      const hasMovedAreas = areasWithMetadata.some((area, idx) => {
        const existingArea = areas[activePageIndex]?.[idx];
        return existingArea && (
          area.x !== existingArea.x ||
          area.y !== existingArea.y ||
          area.width !== existingArea.width ||
          area.height !== existingArea.height
        );
      });
      if (hasMovedAreas) {
        syncAreasProperties(newAreasParam);
      }
    }
  };

  const onClickSubmit = async () => {
    // Never send coordinates outside the page (e.g. px labelled "percentage")
    const invalidBlocks = findBlocksWithInvalidCoords(
      areasProperties[activePageIndex]
    );
    if (invalidBlocks.length) {
      toast.error(
        `${invalidBlocks.length} block(s) have an invalid position (red dashed outline). Move or redraw them before saving.`
      );
      return;
    }

    setLoadingSubmit(true);
    if (subObject) {
      const id = await handleSubmit(areasProperties[activePageIndex]);
      updateAreaPropertyForParent(-1, { text: id });
      id && toast.success("Sub-Object created successfully!");
      // handleClose();
    } else {
      // Persist any unsaved (pending) pages first so they aren't lost if block
      // submission fails or the session ends before the user hits "Save".
      const hasPendingPage = pages.some((p) => p._isPending);
      if (hasPendingPage) {
        try {
          const pageIds = pages.map((p) => p._id).filter(Boolean);
          await submitPages({ pageIds, chapterId });
          setPages?.((prev) =>
            prev.map((p) => ({ ...p, _isPending: false }))
          );
        } catch {
          toast.error("Failed to save pages before submitting blocks.");
          setLoadingSubmit(false);
          return;
        }
      }

      const hasDeepBlock = areasProperties[activePageIndex]?.some(isDeepBlock);
      const hasManualWhiteOverlay = deletedDeepBlockAreas[activePageIndex]?.some(
        (area) => area.source === "manual"
      );
      let pageSnapshot = null;
      if (hasDeepBlock || hasManualWhiteOverlay) {
        // Snapshot capture flow for deep blocks and manual white-out rectangles
        // White area overlays (deleted deep blocks + manual white-outs) are automatically
        // included in the snapshot. They're rendered in the page and appear as white
        // backgrounds in the final image

        // 1. Temporarily hide area selection borders and backgrounds during capture
        setShowBlocksStyling(false);
        // 2. Give React time to update the DOM
        await new Promise((resolve) => setTimeout(resolve, 50));
        // 3. Capture snapshot (includes white areas for deleted deep blocks)
        pageSnapshot = await capturePageSnapshot(pageContainerRef.current);
        // 4. Restore area selection styling for continued editing
        setShowBlocksStyling(true);
      }
      const id = await handleSubmit(
        activePageId,
        areasProperties[activePageIndex],
        virtualBlocks[activePageIndex],
        pageSnapshot
      );

      if (id) {
        toast.success("Object created successfully!");

        // The submit just persisted every block on this page (created, updated,
        // and deleted alike). Re-sync this page's local state from the server's
        // response so newly-created blocks pick up their real blockId and
        // isServer flag — otherwise a block created and submitted in the same
        // session still looks client-only, and deleting it afterwards only
        // removes it locally instead of soft-deleting it for server sync.
        const refetchResult = await refetch();
        const freshPages = refetchResult?.data;
        const freshPage = Array.isArray(freshPages)
          ? freshPages.find((p) => p._id === activePageId) ??
            freshPages[activePageIndex]
          : null;

        if (freshPage) {
          rawPagesRef.current[activePageIndex] = freshPage;
          const [freshAreasProperties] = initAreasProperties(
            [freshPage],
            types
          );

          setAreasProperties((prev) => {
            const updated = [...prev];
            updated[activePageIndex] = freshAreasProperties;
            return updated;
          });
          // Clear so recalculateAreas rebuilds pixel coordinates from the
          // fresh raw page data instead of reusing stale (possibly deleted) areas.
          setAreas((prev) => {
            const updated = [...prev];
            updated[activePageIndex] = [];
            return updated;
          });
          setDeletedDeepBlockAreas((prev) => {
            const updated = [...prev];
            updated[activePageIndex] = [];
            return updated;
          });

          setTimeout(
            () => recalculateAreasRef.current?.(),
            TIMEOUTS.POST_SUBMIT_SYNC_DELAY
          );
        }
      }
    }
    // clear();
    setLoadingSubmit(false);
  };

  const insertPageAt = (insertAt, newPage) => {
    rawPagesRef.current = [
      ...rawPagesRef.current.slice(0, insertAt),
      newPage,
      ...rawPagesRef.current.slice(insertAt),
    ];
    setAreas((prev) => [
      ...prev.slice(0, insertAt),
      [],
      ...prev.slice(insertAt),
    ]);
    setAreasProperties((prev) => [
      ...prev.slice(0, insertAt),
      [],
      ...prev.slice(insertAt),
    ]);
    setDeletedDeepBlockAreas((prev) => [
      ...prev.slice(0, insertAt),
      [],
      ...prev.slice(insertAt),
    ]);
  };

  const insertPagesAt = (insertAt, newPages) => {
    const emptyArrays = newPages.map(() => []);
    rawPagesRef.current = [
      ...rawPagesRef.current.slice(0, insertAt),
      ...newPages,
      ...rawPagesRef.current.slice(insertAt),
    ];
    setAreas((prev) => [
      ...prev.slice(0, insertAt),
      ...emptyArrays,
      ...prev.slice(insertAt),
    ]);
    setAreasProperties((prev) => [
      ...prev.slice(0, insertAt),
      ...emptyArrays,
      ...prev.slice(insertAt),
    ]);
    setDeletedDeepBlockAreas((prev) => [
      ...prev.slice(0, insertAt),
      ...emptyArrays,
      ...prev.slice(insertAt),
    ]);
  };

  const deletePageAt = (pageIndex) => {
    rawPagesRef.current = rawPagesRef.current.filter((_, idx) => idx !== pageIndex);
    setAreas((prev) => prev.filter((_, idx) => idx !== pageIndex));
    setAreasProperties((prev) => prev.filter((_, idx) => idx !== pageIndex));
    setDeletedDeepBlockAreas((prev) => prev.filter((_, idx) => idx !== pageIndex));
  };

  // Reorder the per-page area structures to match a pages reorder. Must apply the
  // exact same permutation the pages array receives, otherwise blocks would attach
  // to the wrong page (areas/areasProperties are index-aligned with pages).
  const reorderPageAt = (fromIndex, toIndex) => {
    if (fromIndex === toIndex) return;
    rawPagesRef.current = reorder(rawPagesRef.current, fromIndex, toIndex);
    setAreas((prev) => reorder(prev, fromIndex, toIndex));
    setAreasProperties((prev) => reorder(prev, fromIndex, toIndex));
    setDeletedDeepBlockAreas((prev) => reorder(prev, fromIndex, toIndex));
  };

  const onClickToggleVirutalBlocks = () => {
    setShowVB((prevState) => !prevState);
    setTimeout(() => {
      recalculateAreas();
    }, TIMEOUTS.VIRTUAL_BLOCKS_TOGGLE_DELAY);
  };

  return {
    areas,
    setAreas,
    areasProperties,
    setAreasProperties,
    deletedDeepBlockAreas,
    setDeletedDeepBlockAreas,
    addManualWhiteOverlayArea,
    removeWhiteOverlayArea,
    insertPageAt,
    insertPagesAt,
    deletePageAt,
    reorderPageAt,
    getBlockFromBlockId,
    recalculateAreas,
    updateAreaProperty,
    onClickDeleteArea,
    updateAreaPropertyById,
    onEditText,
    syncAreasProperties,
    onChangeArea,
    onClickSubmit,
    loadingSubmit,
    onClickToggleVirutalBlocks,
    loadingSubmit,
  };
};

export default useAreaManagement;
