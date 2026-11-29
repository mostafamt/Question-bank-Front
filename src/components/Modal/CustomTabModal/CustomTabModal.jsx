/**
 * @file CustomTabModal.jsx
 * @description Add or edit an author-defined custom tab for a book.
 * Opened with openModal("custom-tab", { bookId, position, tab?, onSaved }).
 * See docs/2026-11-28/CUSTOM_BOOK_TABS_PLAN.md (§3.1, Phase 4).
 */

import React from "react";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import useCustomTabs from "../../../hooks/useCustomTabs";
import {
  CUSTOM_TAB_ICONS,
  DEFAULT_CUSTOM_TAB_ICON,
} from "../../../utils/book-icons";
import {
  MAX_CUSTOM_TABS_PER_SIDE,
  MAX_CUSTOM_TAB_LABEL_LENGTH,
} from "../../../services/customTabs.api";

const CONTENT_TYPE_OPTIONS = [
  { value: "objects", label: "Objects (like Recalls)" },
  { value: "mixed", label: "Mixed: text, links, files, objects (like Enriching Content)" },
];

const POSITION_OPTIONS = [
  { value: "left", label: "Left panel" },
  { value: "right", label: "Right panel" },
];

// otherLabelsRef: read at validation time, so labels that load after the
// dialog opens are still checked
const buildSchema = (otherLabelsRef) =>
  yup.object({
    labelEn: yup
      .string()
      .trim()
      .required("English label is required")
      .max(
        MAX_CUSTOM_TAB_LABEL_LENGTH,
        `Label must be ${MAX_CUSTOM_TAB_LABEL_LENGTH} characters or less`
      )
      .test(
        "unique",
        "A tab with this name already exists in this book",
        (value) =>
          !otherLabelsRef.current.includes((value || "").trim().toLowerCase())
      ),
    labelAr: yup
      .string()
      .trim()
      .max(
        MAX_CUSTOM_TAB_LABEL_LENGTH,
        `Label must be ${MAX_CUSTOM_TAB_LABEL_LENGTH} characters or less`
      ),
    icon: yup.string().required(),
    contentType: yup.string().oneOf(CONTENT_TYPE_OPTIONS.map((o) => o.value)),
    position: yup.string().oneOf(POSITION_OPTIONS.map((o) => o.value)),
    showInReader: yup.boolean(),
  });

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {Function} props.handleCloseModal
 * @param {string} props.bookId
 * @param {"left"|"right"} [props.position] - Sidebar the "+" was clicked in;
 *   when missing (phone), the author picks it
 * @param {Object} [props.tab] - Existing custom tab: edit mode
 * @param {(tab: Object) => void} [props.onSaved] - Called with the saved tab
 */
const CustomTabModal = ({
  open,
  handleCloseModal,
  bookId,
  position,
  tab,
  onSaved,
}) => {
  const isEdit = Boolean(tab);
  const { customTabs, createTab, updateTab } = useCustomTabs(bookId);

  const otherLabels = React.useMemo(
    () =>
      customTabs
        .filter((t) => t._id !== tab?._id)
        .map((t) => t.label.en.toLowerCase()),
    [customTabs, tab]
  );
  const otherLabelsRef = React.useRef(otherLabels);
  otherLabelsRef.current = otherLabels;
  const [schema] = React.useState(() => buildSchema(otherLabelsRef));

  const sideCount = (side) =>
    customTabs.filter((t) => t.position === side).length;
  const isSideFull = (side) => sideCount(side) >= MAX_CUSTOM_TABS_PER_SIDE;

  const defaultPosition =
    tab?.position ||
    position ||
    POSITION_OPTIONS.find((o) => !isSideFull(o.value))?.value ||
    "left";

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      labelEn: tab?.label.en || "",
      labelAr: tab?.label.ar || "",
      icon: tab?.icon || DEFAULT_CUSTOM_TAB_ICON,
      contentType: tab?.contentType || "objects",
      position: defaultPosition,
      showInReader: tab ? tab.modes.includes("reader") : true,
    },
  });

  const selectedPosition = watch("position");
  const sideFull = !isEdit && isSideFull(selectedPosition);

  const onSubmit = async (values) => {
    const label = { en: values.labelEn.trim(), ar: values.labelAr.trim() };
    const modes = values.showInReader ? ["studio", "reader"] : ["studio"];

    const saved = isEdit
      ? await updateTab(tab._id, { label, icon: values.icon, modes })
      : await createTab({
          label,
          icon: values.icon,
          contentType: values.contentType,
          position: values.position,
          modes,
        });

    // On failure the API layer already showed a toast; keep the dialog open
    if (!saved) return;
    handleCloseModal();
    onSaved?.(saved);
  };

  return (
    <Dialog
      open={open}
      onClose={isSubmitting ? undefined : handleCloseModal}
      maxWidth="sm"
      fullWidth
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          {isEdit ? "Edit Tab" : "Add Tab"}
          <Tooltip title="Close">
            <span>
              <IconButton
                aria-label="Close"
                onClick={handleCloseModal}
                disabled={isSubmitting}
              >
                <CloseIcon />
              </IconButton>
            </span>
          </Tooltip>
        </DialogTitle>
        <Divider sx={{ borderColor: "#777" }} />
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
            <Controller
              name="labelEn"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Label (English)"
                  required
                  autoFocus
                  fullWidth
                  disabled={isSubmitting}
                  error={Boolean(errors.labelEn)}
                  helperText={errors.labelEn?.message}
                  inputProps={{ maxLength: MAX_CUSTOM_TAB_LABEL_LENGTH }}
                />
              )}
            />
            <Controller
              name="labelAr"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Label (Arabic)"
                  fullWidth
                  disabled={isSubmitting}
                  error={Boolean(errors.labelAr)}
                  helperText={
                    errors.labelAr?.message ||
                    "Optional. The English label is used when empty."
                  }
                  inputProps={{
                    dir: "rtl",
                    maxLength: MAX_CUSTOM_TAB_LABEL_LENGTH,
                  }}
                />
              )}
            />

            <FormControl>
              <FormLabel id="custom-tab-icon-label">Icon</FormLabel>
              <Controller
                name="icon"
                control={control}
                render={({ field }) => (
                  <ToggleButtonGroup
                    aria-labelledby="custom-tab-icon-label"
                    exclusive
                    value={field.value}
                    // Ignore deselecting: an icon is always selected
                    onChange={(event, value) => value && field.onChange(value)}
                    disabled={isSubmitting}
                    sx={{ flexWrap: "wrap", mt: 1 }}
                  >
                    {Object.entries(CUSTOM_TAB_ICONS).map(
                      ([key, { Icon, label }]) => (
                        <ToggleButton
                          key={key}
                          value={key}
                          aria-label={label}
                          title={label}
                          color="primary"
                        >
                          <Icon />
                        </ToggleButton>
                      )
                    )}
                  </ToggleButtonGroup>
                )}
              />
            </FormControl>

            <Controller
              name="contentType"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth disabled={isSubmitting || isEdit}>
                  <InputLabel id="custom-tab-content-type">Content</InputLabel>
                  <Select
                    {...field}
                    labelId="custom-tab-content-type"
                    label="Content"
                  >
                    {CONTENT_TYPE_OPTIONS.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {isEdit && (
                    <FormHelperText>
                      The content type cannot be changed after the tab is
                      created.
                    </FormHelperText>
                  )}
                </FormControl>
              )}
            />

            {/* The "+" decides the sidebar; only the phone menu has no side */}
            {!isEdit && !position && (
              <Controller
                name="position"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth disabled={isSubmitting}>
                    <InputLabel id="custom-tab-position">Panel</InputLabel>
                    <Select
                      {...field}
                      labelId="custom-tab-position"
                      label="Panel"
                    >
                      {POSITION_OPTIONS.map((option) => (
                        <MenuItem
                          key={option.value}
                          value={option.value}
                          disabled={isSideFull(option.value)}
                        >
                          {option.label}
                          {isSideFull(option.value) ? " (full)" : ""}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            )}

            <Controller
              name="showInReader"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Switch
                      checked={field.value}
                      onChange={(event) => field.onChange(event.target.checked)}
                      disabled={isSubmitting}
                    />
                  }
                  label="Visible in Reader"
                />
              )}
            />

            {sideFull && (
              <FormHelperText error>
                This panel already has {MAX_CUSTOM_TABS_PER_SIDE} custom tabs.
              </FormHelperText>
            )}
          </Box>
        </DialogContent>
        <Divider sx={{ borderColor: "#777" }} />
        <DialogActions sx={{ justifyContent: "space-between" }}>
          <Button
            variant="outlined"
            onClick={handleCloseModal}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isSubmitting || sideFull}
            startIcon={
              isSubmitting ? (
                <CircularProgress size={16} color="inherit" />
              ) : null
            }
          >
            {isEdit ? "Save" : "Add"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default CustomTabModal;
