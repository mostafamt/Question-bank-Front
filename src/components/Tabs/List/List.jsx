import React from "react";
import AddIcon from "@mui/icons-material/Add";
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Tooltip,
} from "@mui/material";
import { useStore } from "../../../store/store";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getTabObjects,
  updateTabObjects,
  getEnrichingContents,
  submitEnrichingContents,
} from "../../../services/api";
import ListItem from "../ListItem/ListItem";
import { useForm } from "react-hook-form";

import styles from "./list.module.scss";
import { LEFT_TAB_NAMES, RIGHT_TAB_NAMES } from "../../Studio/constants";
import GlossaryListItem from "../GlossaryListItem/GlossaryListItem";
import GlossaryLookup from "../GlossaryLookup/GlossaryLookup";
import ReaderEnrichingItems from "../ReaderEnrichingItems/ReaderEnrichingItems";
import { deriveEnrichingContentName } from "./enrichingContent.utils";
import { getTabLabel } from "../../../utils/tabFiltering";
import { useCustomTabsText } from "../../../utils/customTabs.i18n";

/**
 * @param {Object} props
 * @param {{ name: string, label: string }} props.tab
 * @param {() => Promise<Object[]>} [props.fetchItems] - Overrides the built-in
 *   read endpoint (used by custom tabs)
 * @param {(items: Object[]) => Promise<any>} [props.saveItems] - Overrides the
 *   built-in save endpoint (used by custom tabs)
 * @param {"objects"|"mixed"} [props.contentType] - With fetchItems: "mixed"
 *   behaves like Enriching Content (text, links, files, objects)
 */
const List = (props) => {
  const {
    tab,
    chapterId,
    reader,
    changePageById,
    navigateToBlock,
    fetchItems,
    saveItems,
    contentType,
  } = props;

  const { openModal, setFormState } = useStore();
  const { t, language } = useCustomTabsText();

  const [open, setOpen] = React.useState([]);

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = useForm();

  const isCustomTab = Boolean(fetchItems);
  const isEnrichingContent = isCustomTab
    ? contentType === "mixed"
    : tab.name === LEFT_TAB_NAMES.ENRICHING_CONTENT.name;

  const { data: tabObjects, isFetching } = useQuery({
    queryKey: [`tab-objects-${tab.name}`, chapterId],
    queryFn: isCustomTab
      ? fetchItems
      : isEnrichingContent
      ? () => getEnrichingContents(chapterId)
      : () => getTabObjects(chapterId, tab.name),
    refetchOnWindowFocus: false,
  });

  const [objects, setObjects] = React.useState([]);
  const formRef = React.useRef(null);

  const mutation = useMutation({
    mutationFn: (bodyData) => updateTabObjects(chapterId, tab.name, bodyData),
  });

  React.useEffect(() => {
    setFormState((prevState) => ({
      ...prevState,
      activeTab: tab.name,
    }));
  }, [setFormState, tab.name]);

  React.useEffect(() => {
    setOpen(Array(tabObjects?.length).fill(false));
  }, [tabObjects]);

  React.useEffect(() => {
    if (!tabObjects) return;

    if (isEnrichingContent) {
      const mapped = tabObjects.map((item) => ({
        _id:          item._id || `${Date.now()}-${Math.random()}`,
        type:         item.contentType === "url" ? "link" : item.contentType,
        contentValue: item.contentValue,
        name:         deriveEnrichingContentName(
                        item.contentType === "url" ? "link" : item.contentType,
                        item.contentValue
                      ),
        url:          item.url,
        baseType:     item.baseType,
      }));
      setObjects(mapped);
    } else {
      setObjects(tabObjects);
    }
    // Not `tab`: custom tabs get a new tab object whenever the columns are
    // rebuilt (any Studio re-render), which would wipe unsaved picked items
  }, [tabObjects, setObjects, isEnrichingContent]);

  const onClickPlus = () => {
    if (tab.name === RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS.name) {
      // Open glossary modal for adding new term
      openModal("glossary", {
        title: "Add Glossary Term",
        onSubmit: (term, definition) => {
          // Add the new glossary item to the list
          const newItem = {
            _id: Date.now().toString(), // Temporary ID for local use
            isNew: true,
            term,
            definition,
            references: [],
          };
          setObjects((prevState) => [...prevState, newItem]);
          setOpen((prevState) => [...prevState, true]);
        },
      });
    } else if (isEnrichingContent) {
      openModal("enriching-content", {
        onConfirm: ({ type, contentValue }) => {
          const newItem = {
            _id: Date.now().toString(),
            type,
            contentValue,
            name: deriveEnrichingContentName(type, contentValue),
          };
          setObjects((prevState) => [...prevState, newItem]);
        },
      });
    } else {
      openModal("tabs", {
        checkedObjects: objects,
        setCheckedObjects: setObjects,
        source: tab.name,
      });
    }
  };

  const handleClick = (idx) => {
    setOpen((prevState) =>
      prevState.map((item, id) => (id === idx ? !item : item))
    );
  };

  const handlePlay = React.useCallback(
    (item) => {
      if (isEnrichingContent) {
        if (item.type === "text") {
          openModal("text-editor", {
            value: item.contentValue,
            // Reader mode: author items are read-only (no onClickSubmit)
            onClickSubmit: reader
              ? null
              : (newValue) => {
                  setObjects((prev) =>
                    prev.map((obj) =>
                      obj._id === item._id
                        ? { ...obj, contentValue: newValue }
                        : obj
                    )
                  );
                },
          });
        } else if (item.type === "link") {
          openModal("iframe-display", { url: item.contentValue });
        } else if (item.type === "object") {
          openModal("play-object", {
            workingArea: {
              text: item.contentValue,
              contentValue: item.contentValue,
              contentType: item.baseType || "Text MCQ",
              typeOfLabel: item.baseType || "Text MCQ",
            },
          });
        }
        return;
      }

      openModal("play-object", {
        workingArea: {
          text: item._id,
          contentValue: item._id,
          contentType: item.baseType || "Text MCQ",
          typeOfLabel: item.type,
        },
      });
    },
    [openModal, isEnrichingContent, reader]
  );

  const handleDelete = React.useCallback(
    (id) => {
      if (!id) return;

      if (tab.name === RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS.name) {
        setObjects((prevState) =>
          prevState.map((item) =>
            item._id === id ? { ...item, status: "deleted" } : item
          )
        );
      } else {
        setObjects((prevState) => prevState.filter((item) => item._id !== id));
      }
    },
    [setObjects, tab.name]
  );

  const handleEdit = React.useCallback(
    (item) => {
      openModal("glossary", {
        term: item.term,
        definition: item.definition,
        title: "Edit Glossary Term",
        onSubmit: (term, definition) => {
          // Update the item in the list
          setObjects((prevState) =>
            prevState.map((obj) =>
              obj._id === item._id ? { ...obj, term, definition } : obj
            )
          );
        },
      });
    },
    [openModal, setObjects]
  );

  const handleMoveUp = React.useCallback(
    (item) => {
      if (!item?.references?.length) {
        console.warn("Item has no references:", item);
        return;
      }

      const { pageId, blockId } = item.references[0];

      if (navigateToBlock) {
        navigateToBlock(pageId, blockId);
      } else if (changePageById) {
        changePageById(pageId);
      }
    },
    [navigateToBlock, changePageById]
  );

  const handleMoveDown = React.useCallback(
    (item) => {
      if (!item?.references?.length) {
        console.warn("Item has no references:", item);
        return;
      }

      // Navigate to first reference (same as handleMoveUp for now)
      const { pageId, blockId } = item.references[0];

      if (navigateToBlock) {
        navigateToBlock(pageId, blockId);
      } else if (changePageById) {
        changePageById(pageId);
      }
    },
    [navigateToBlock, changePageById]
  );

  // Reader lookup: expand and scroll to the chapter term matching the word
  const handleGlossaryLookup = React.useCallback(
    (word) => {
      const visible = objects.filter((item) => item.status !== "deleted");
      const idx = visible.findIndex(
        (item) => item.term?.trim().toLowerCase() === word.toLowerCase()
      );
      if (idx === -1) return;

      setOpen((prevState) => {
        const next = [...prevState];
        next[idx] = true;
        return next;
      });
      formRef.current
        ?.querySelector(`[data-glossary-idx="${idx}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
    [objects]
  );

  // Author lookup: update the matching term, or add the word as a new term
  const handleAddLookedUpTerm = React.useCallback(
    ({ term, definition }) => {
      const key = term.trim().toLowerCase();
      const existing = objects.find(
        (item) =>
          item.status !== "deleted" && item.term?.trim().toLowerCase() === key
      );

      if (existing) {
        setObjects((prevState) =>
          prevState.map((obj) =>
            obj._id === existing._id ? { ...obj, definition } : obj
          )
        );
        return;
      }

      setObjects((prevState) => [
        ...prevState,
        {
          _id: Date.now().toString(), // Temporary ID for local use
          isNew: true,
          term,
          definition,
          references: [],
        },
      ]);
      setOpen((prevState) => [...prevState, true]);
    },
    [objects]
  );

  const glossaryTerms = React.useMemo(
    () =>
      objects
        .filter((item) => item.status !== "deleted")
        .map((item) => item.term?.trim().toLowerCase()),
    [objects]
  );

  const onSubmitHandler = async () => {
    if (saveItems) {
      await saveItems(objects);
      return;
    }

    if (isEnrichingContent) {
      const payload = objects.map((item) => ({
        contentType:  item.type === "link" ? "url" : item.type,
        contentValue: item.contentValue,
      }));
      await submitEnrichingContents(chapterId, payload);
      return;
    }

    const ids = {
      ids: objects.map((item) => item._id),
    };

    if (tab.name === RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS.name) {
      const glossaryData = objects.map(({ isNew, _id, ...rest }) => {
        if (isNew) {
          return { ...rest, status: "added" };
        }
        if (rest.status === "deleted") {
          return { id: _id, ...rest };
        }
        return { id: _id, ...rest, status: "updated" };
      });
      await mutation.mutateAsync({ glossary: glossaryData });
    } else {
      await mutation.mutateAsync(ids);
    }
  };

  const objectsList = React.useMemo(() => {
    if (isFetching) return <CircularProgress size="1rem" />;
    if (!objects.length) {
      return (
        <p>
          {isCustomTab
            ? t(reader ? "emptyReader" : "emptyAuthor")
            : `${getTabLabel(tab.label, language)} is empty`}
        </p>
      );
    }

    if (tab.name === RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS.name) {
      return objects
        .filter((item) => item.status !== "deleted")
        .map((item, idx) => (
          <GlossaryListItem
            key={item.id || idx}
            item={item}
            handleClick={handleClick}
            idx={idx}
            open={open}
            onPlay={() => handlePlay(item)}
            onEdit={() => handleEdit(item)}
            onDelete={() => handleDelete(item._id)}
            onMoveUp={() => handleMoveUp(item)}
            onMoveDown={() => handleMoveDown(item)}
            reader={reader}
          />
        ));
    } else {
      return objects.map((item) => (
        <ListItem
          key={item._id}
          item={item}
          onPlay={() => handlePlay(item)}
          onDelete={() => handleDelete(item._id)}
          reader={reader}
        />
      ));
    }
  }, [
    objects,
    tab,
    isFetching,
    open,
    handleClick,
    handleDelete,
    handleEdit,
    handlePlay,
    handleMoveUp,
    handleMoveDown,
    reader,
    isCustomTab,
    t,
    language,
  ]);

  const addLabel =
    tab.name === RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS.name
      ? "Add glossary term"
      : "Add item";

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit(onSubmitHandler)}
      className={styles["illustrative-interactions"]}
    >
      {!reader && (
        <div>
          <Tooltip title={addLabel}>
            <IconButton
              onClick={onClickPlus}
              color="primary"
              size="large"
              aria-label={addLabel}
            >
              <AddIcon color="primary" fontSize="large" />
            </IconButton>
          </Tooltip>
        </div>
      )}
      {tab.name === RIGHT_TAB_NAMES.GLOSSARY_KEYWORDS.name && (
        <GlossaryLookup
          chapterId={chapterId}
          onLookup={handleGlossaryLookup}
          onAdd={reader ? undefined : handleAddLookedUpTerm}
          existingTerms={glossaryTerms}
        />
      )}
      <ul>{objectsList}</ul>

      {reader && isEnrichingContent && !isCustomTab && (
        <ReaderEnrichingItems chapterId={chapterId} />
      )}

      {!reader && (
        <Box sx={{ display: "flex", justifyContent: "center" }}>
          <Button
            variant="contained"
            type="submit"
            disabled={mutation.isPending || isSubmitting}
            startIcon={
              mutation.isPending || isSubmitting ? <CircularProgress size="1rem" /> : <></>
            }
          >
            Submit
          </Button>
        </Box>
      )}
    </form>
  );
};

export default List;
