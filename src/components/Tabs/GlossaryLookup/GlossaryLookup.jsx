import React from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  IconButton,
  InputAdornment,
  Link,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import AddIcon from "@mui/icons-material/Add";
import { useQuery } from "@tanstack/react-query";
import { lookupGlossaryWord } from "../../../services/api";

import styles from "./glossaryLookup.module.scss";

/**
 * Search box for the Glossary & Keywords tab: looks up any word for the
 * chapter and shows its definition card. In author mode (`onAdd`) the card
 * can add the word to the chapter glossary.
 *
 * @param {Object} props
 * @param {string} props.chapterId
 * @param {(word: string) => void} [props.onLookup] - Called with each submitted
 *   word (used to reveal a matching chapter term in the list)
 * @param {({ term: string, definition: string }) => void} [props.onAdd] -
 *   Author mode: adds the result (definition text only) to the glossary
 * @param {string[]} [props.existingTerms] - Lowercased chapter terms, so the
 *   add button can say "Update" for a term already in the list
 */
const GlossaryLookup = ({ chapterId, onLookup, onAdd, existingTerms = [] }) => {
  const [input, setInput] = React.useState("");
  const [word, setWord] = React.useState("");
  const [showSummary, setShowSummary] = React.useState(false);

  // Lookups are idempotent reads, so cache them per word
  const { data, isFetching, isError } = useQuery({
    queryKey: ["glossary-lookup", chapterId, word.toLowerCase()],
    queryFn: () => lookupGlossaryWord({ word, chapterId }),
    enabled: Boolean(chapterId && word),
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const result = data?.definition;
  const trimmed = input.trim();
  const resultTerm = data?.term || word;
  const isExisting = existingTerms.includes(resultTerm.trim().toLowerCase());

  const handleAdd = () => {
    onAdd({ term: resultTerm, definition: result.definition });
    handleClear();
  };

  const handleSubmit = () => {
    if (!trimmed) return;
    setWord(trimmed);
    setShowSummary(false);
    onLookup?.(trimmed);
  };

  const handleClear = () => {
    setWord("");
    setInput("");
  };

  return (
    <div className={styles.lookup}>
      <TextField
        size="small"
        fullWidth
        placeholder="Look up a word…"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // The tab list is a <form>; don't submit it
            e.preventDefault();
            handleSubmit();
          }
        }}
        inputProps={{ "aria-label": "Look up a word" }}
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title="Look up">
                <span>
                  <IconButton
                    aria-label="Look up"
                    onClick={handleSubmit}
                    disabled={!trimmed || isFetching}
                    edge="end"
                    size="small"
                  >
                    <SearchIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </InputAdornment>
          ),
        }}
      />

      {word && isFetching && (
        <Box className={styles.status}>
          <CircularProgress size="1rem" />
          <Typography variant="body2" color="text.secondary">
            Finding definition…
          </Typography>
        </Box>
      )}

      {word && !isFetching && (isError || (data && !result?.definition)) && (
        <Typography variant="body2" color="error" className={styles.status}>
          Couldn't find a definition for "{word}".
        </Typography>
      )}

      {word && !isFetching && result?.definition && (
        <Card variant="outlined" className={styles.card}>
          <CardContent>
            <Box className={styles.header}>
              <Typography variant="subtitle1" fontWeight="bold">
                {resultTerm}
              </Typography>
              {result.tag && <Chip label={result.tag} size="small" />}
              <Tooltip title="Close">
                <IconButton
                  aria-label="Close definition"
                  size="small"
                  onClick={handleClear}
                  sx={{ marginInlineStart: "auto" }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>

            <Typography variant="body2">{result.definition}</Typography>

            {result.image && (
              <img
                className={styles.image}
                src={result.image}
                alt={resultTerm}
                loading="lazy"
              />
            )}

            {result.summary && (
              <>
                <Link
                  component="button"
                  type="button"
                  variant="body2"
                  onClick={() => setShowSummary((prev) => !prev)}
                  className={styles.toggle}
                >
                  {showSummary ? "Less" : "More"}
                  {showSummary ? (
                    <ExpandLess fontSize="small" />
                  ) : (
                    <ExpandMore fontSize="small" />
                  )}
                </Link>
                <Collapse in={showSummary} timeout="auto" unmountOnExit>
                  <Typography variant="body2" color="text.secondary">
                    {result.summary}
                  </Typography>
                </Collapse>
              </>
            )}

            {result.explanation && (
              <Link
                href={result.explanation}
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                className={styles.readMore}
              >
                Read more
              </Link>
            )}

            {onAdd && (
              <Button
                variant="contained"
                size="small"
                startIcon={<AddIcon />}
                onClick={handleAdd}
                className={styles.add}
              >
                {isExisting ? "Update definition" : "Add to glossary"}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default GlossaryLookup;
