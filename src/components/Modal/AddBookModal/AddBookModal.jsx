import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Divider,
  IconButton,
  CircularProgress,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Typography,
  Tooltip,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { toast } from "react-toastify";
import { createBook } from "../../../api/bookapi";
import { domainList, languageList } from "../../../config";
import VisuallyHiddenInput from "../../VisuallyHiddenInput/VisuallyHiddenInput";

const INITIAL_FORM = {
  title: "",
  description: "",
  objectives: "",
  language: "en",
  domainId: "",
  domainName: "",
  file: null,
};


const BookForm = ({ form, setForm, titleError, setTitleError, disabled }) => {
  const handleDomainChange = (e) => {
    const id = e.target.value;
    const domain = domainList.find((d) => d.id === id);
    setForm({ domainId: id, domainName: domain?.name || "" });
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
      <TextField
        label="Title"
        value={form.title}
        onChange={(e) => {
          setForm({ title: e.target.value });
          if (e.target.value.trim()) setTitleError("");
        }}
        error={!!titleError}
        helperText={titleError}
        disabled={disabled}
        fullWidth
        autoFocus
        required
      />
      <TextField
        label="Description"
        value={form.description}
        onChange={(e) => setForm({ description: e.target.value })}
        disabled={disabled}
        fullWidth
        multiline
        rows={3}
      />
      <TextField
        label="Objectives"
        value={form.objectives}
        onChange={(e) => setForm({ objectives: e.target.value })}
        disabled={disabled}
        fullWidth
        multiline
        rows={3}
      />
      <Box sx={{ display: "flex", gap: 2 }}>
        <FormControl fullWidth disabled={disabled}>
          <InputLabel>Language</InputLabel>
          <Select
            value={form.language}
            label="Language"
            onChange={(e) => setForm({ language: e.target.value })}
          >
            {languageList.map((l) => (
              <MenuItem key={l.code} value={l.code}>{l.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl fullWidth disabled={disabled}>
          <InputLabel>Domain</InputLabel>
          <Select value={form.domainId} label="Domain" onChange={handleDomainChange}>
            <MenuItem value=""><em>None</em></MenuItem>
            {domainList.map((d) => (
              <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Button component="label" variant="outlined" disabled={disabled}>
          {form.file ? "Replace Book Preface" : "Upload Book Preface"}
          <VisuallyHiddenInput
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              const selected = e.target.files?.[0] || null;
              if (selected && selected.type !== "application/pdf") {
                toast.error("Please select a PDF file");
                e.target.value = "";
                return;
              }
              setForm({ file: selected });
              e.target.value = "";
            }}
          />
        </Button>
        {form.file && (
          <>
            <Typography variant="body2" noWrap sx={{ flex: 1 }}>
              {form.file.name}
            </Typography>
            <Tooltip title="Remove file">
              <span>
                <IconButton
                  size="small"
                  aria-label="Remove file"
                  onClick={() => setForm({ file: null })}
                  disabled={disabled}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </>
        )}
      </Box>
    </Box>
  );
};


const AddBookModal = ({ open, handleCloseModal, onBookCreated }) => {
  const [form, setFormRaw] = useState(INITIAL_FORM);
  const [titleError, setTitleError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setForm = (patch) => setFormRaw((prev) => ({ ...prev, ...patch }));

  const reset = () => {
    setFormRaw(INITIAL_FORM);
    setTitleError("");
  };

  const handleClose = () => {
    reset();
    handleCloseModal();
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      setTitleError("Title is required");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        language: form.language,
        description: form.description,
        objectives: form.objectives,
        ...(form.domainId && { domainId: form.domainId, domainName: form.domainName }),
        file: form.file,
      };

      const newBook = await createBook(payload);
      toast.success(newBook?.message || "Book created");
      if (newBook?.pdfImportStatus === "processing") {
        toast.info(
          "Preface pages are being processed and may take a moment to appear."
        );
      }
      handleClose();
      onBookCreated?.(newBook);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || error?.message || "Failed to create book"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}
      PaperProps={{ sx: { mt: 8 } }}
    >
      <DialogTitle
        sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
      >
        Add Book
        <Tooltip title="Close">
          <span>
            <IconButton
              aria-label="Close"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              <CloseIcon />
            </IconButton>
          </span>
        </Tooltip>
      </DialogTitle>
      <Divider sx={{ borderColor: "#777" }} />
      <DialogContent>
        <BookForm
          form={form}
          setForm={setForm}
          titleError={titleError}
          setTitleError={setTitleError}
          disabled={isSubmitting}
        />
      </DialogContent>
      <Divider sx={{ borderColor: "#777" }} />
      <DialogActions sx={{ justifyContent: "space-between" }}>
        <Button variant="outlined" onClick={handleClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddBookModal;
