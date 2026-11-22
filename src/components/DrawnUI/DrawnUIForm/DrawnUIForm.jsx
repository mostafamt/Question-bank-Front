import React from "react";
import axios from "../../../axios";
import Alert from "@mui/material/Alert";
import { Box, Button, CircularProgress } from "@mui/material";
import ArrayUI from "../ArrayUI/ArrayUI";
import { useForm } from "react-hook-form";
import { emptyValues, fullTextTrim } from "../../../utils/data";
import ObjectUI from "../ObjectUI/ObjectUI";
import { useStore } from "../../../store/store";
import { toast } from "react-toastify";
import Select from "../Select/Select";
import { getAllTypes, getProofEditUrl } from "../../../services/api";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  AUTO_UI_TYPES_MAPPING,
  getSchema,
  groupOneOfFields,
  resolveType,
  searchIfHintExist,
  searchIfRequired,
} from "../../../utils/auto-ui";
import styles from "../../../pages/DrawnUI/drawnUI.module.scss";
import Wrapper from "../Wrapper/Wrapper";
import OneOfUI from "../OneOfUI/OneOfUI";
import { findTypeByName, isSmartObject } from "../../../utils/typeName";
import { RateReviewOutlined, SaveOutlined } from "@mui/icons-material";

const actionButtonSx = {
  minWidth: 180,
  py: 1.25,
  borderRadius: "10px",
  fontSize: "1rem",
  textTransform: "none",
  boxShadow: "none",
};

const DrawnUIForm = ({
  baseType,
  initialValues,
  initialColors,
  objectId,
  onSuccess,
  isMapToFormMode,
}) => {
  const isEditMode = Boolean(objectId) && !isMapToFormMode;
  const isEditMapToForm = Boolean(objectId) && isMapToFormMode;

  const [foundAbstractParameters, setFoundAbstractParameters] =
    React.useState(true);
  const [selectedType, setSelectedType] = React.useState(null);
  const [abstractParameters, setAbstractParameters] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [labels, setLabels] = React.useState([]);
  const [savedObject, setSavedObject] = React.useState(null);
  const [proofLoading, setProofLoading] = React.useState(false);
  const [pendingUploads, setPendingUploads] = React.useState(0);
  const [values, setValues] = React.useState({});
  const { data: state } = useStore();
  const auth = useStore((s) => s.auth);

  const schema = getSchema(abstractParameters, labels);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = useForm({
    resolver: yupResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: async () => getData(),
  });

  // Fields report their uploads here so Save waits until every file is in
  const trackUpload = React.useCallback(async (promise) => {
    setPendingUploads((count) => count + 1);
    try {
      return await promise;
    } finally {
      setPendingUploads((count) => count - 1);
    }
  }, []);

  const getParameters = async () => {
    const res = await axios.get(`/interactive-objects/${objectId}`);
    setSavedObject(res.data);
    return res.data.parameters;
  };

  const onClickProofEdit = async () => {
    // Open the tab before the request so the popup blocker allows it
    const tab = window.open("", "_blank");
    setProofLoading(true);
    const url = await getProofEditUrl(objectId);
    setProofLoading(false);
    if (url && tab) tab.location.href = url;
    else tab?.close();
  };

  const getData = async () => {
    setLoading(true);
    const objects = await getAllTypes();
    const found = findTypeByName(objects, baseType);
    setSelectedType(found);
    const abstractParameter = found?.abstractParameter;
    const foundLabels = found?.labels;
    setLabels(foundLabels);
    setAbstractParameters(abstractParameter);
    setFoundAbstractParameters(Boolean(abstractParameter));
    setLoading(false);
    if (isEditMode) {
      const saved = await getParameters();
      return remapToAbstractKeys(saved, abstractParameter);
    }
    if (isEditMapToForm) {
      const saved = await getParameters();
      const merged = mergeFormValues(saved, initialValues);
      return remapToAbstractKeys(merged, abstractParameter);
    }
    if (isMapToFormMode && initialValues) {
      return remapToAbstractKeys(initialValues, abstractParameter);
    }
    return initialValues ?? emptyValues(abstractParameter);
  };

  const onSubmit = async (formValues) => {
    // The token identifies the author on the backend, so don't save without it
    if (!auth?.token) {
      toast.error("Your session has expired, please log in again.");
      return;
    }
    const corrected = correctArrayKeyLengths(formValues);
    setValues(corrected);
    if (isEditMode || isEditMapToForm) {
      await editObject(corrected);
    } else {
      await saveObject(corrected);
    }
  };

  const onInvalid = (formErrors) => {
    const fields = Object.keys(formErrors).map(fullTextTrim).join(", ");
    toast.error(`Please fix the highlighted fields: ${fields}`);
    // Upload fields have no focusable input, so scroll to the first message instead
    requestAnimationFrame(() => {
      document
        .querySelector("[data-validation-error]")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  // Sends the logged-in user's token so the backend can identify the author
  const authHeaders = () => ({
    headers: { Authorization: `Bearer ${auth.token}` },
  });

  const saveObject = async (formValues) => {
    const data = {
      questionName: state.questionName,
      objectOwner: state.objectOwner,
      domainId: state.domainId,
      subDomainId: state.subDomainId,
      topic: state.topic,
      language: state.language,
      type: state.type,
      IR: state.IR,
      domainName: state.domainName,
      subDomainName: state.subDomainName,
      parameters: { ...formValues },
    };
    try {
      const res = await axios.post("/interactive-objects", data, authHeaders());
      toast.success("Object added successfully");
      window.open(`/show/${res.data}`, "_blank");
      // onSuccess?.();   // disable close modal
    } catch (error) {
      toast.error(error?.message);
    }
  };

  const editObject = async (formValues) => {
    try {
      const res = await axios.patch(
        `/interactive-objects/${objectId}`,
        { parameters: { ...formValues } },
        authHeaders()
      );
      toast.success("Object updated successfully");
      window.open(`/show/${res.data}`, "_blank");
      onSuccess?.();
    } catch (error) {
      toast.error(error?.message);
    }
  };

  const renderSingleField = (key, value, space, level, index, arrayName) => {
    const properties = {
      errors,
      path: level === 1 ? [key] : [arrayName, index, key],
      name: level === 1 ? key : `${arrayName}.${index}.${key}`,
      register,
      space,
      label: key,
      required: searchIfRequired(labels, key),
      type: resolveType(labels, key, value),
      control,
      setValue,
      getValues,
      setError,
      clearErrors,
      trackUpload,
      parseParameters,
      hint: searchIfHintExist(selectedType?.hints, key),
      initialColor: (() => {
        const entry = initialColors?.[key];
        if (!entry) return null;
        if (Array.isArray(entry)) return entry[index] ?? null;
        return entry;
      })(),
    };

    for (const [auto_ui_key, auto_ui_value] of Object.entries(
      AUTO_UI_TYPES_MAPPING
    )) {
      if (auto_ui_key === properties.type) {
        return (
          <Wrapper space={properties.space} hint={properties.hint}>
            {React.cloneElement(auto_ui_value, properties)}
          </Wrapper>
        );
      }
    }

    if (Array.isArray(properties.type)) {
      const object = emptyValues(properties.type[0]);
      return <ArrayUI {...properties} object={object} />;
    } else if (typeof properties.type === "object") {
      return <ObjectUI {...properties} />;
    } else if (properties.type.includes("DropList")) {
      const options = properties.type.split(":")?.[1]?.split(",");
      return (
        <Wrapper space={properties.space} hint={properties.hint}>
          <Select {...properties} options={options} />
        </Wrapper>
      );
    }

    return null;
  };

  const parseParameters = (
    abstractParams,
    space = 4,
    level = 1,
    index = 0,
    arrayName = ""
  ) => {
    let jsx = "";
    const groups = groupOneOfFields(abstractParams, labels);

    for (const group of groups) {
      let item = "";
      if (group.oneOf) {
        item = (
          <OneOfUI
            key={group.fields.map((f) => f.key).join("-")}
            fields={group.fields}
            labels={labels}
            space={space}
            level={level}
            index={index}
            arrayName={arrayName}
            setValue={setValue}
            getValues={getValues}
            renderSingleField={renderSingleField}
          />
        );
      } else {
        item = renderSingleField(
          group.key,
          group.value,
          space,
          level,
          index,
          arrayName
        );
      }
      jsx = (
        <React.Fragment>
          {jsx}
          {item}
        </React.Fragment>
      );
    }

    return (
      <>
        {jsx}
        {level === 1 && (
          <Box className={styles["submit-box"]}>
            {isEditMode && isSmartObject(savedObject) && (
              <Button
                type="button"
                variant="outlined"
                onClick={onClickProofEdit}
                disabled={proofLoading}
                startIcon={
                  proofLoading ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <RateReviewOutlined />
                  )
                }
                sx={{
                  ...actionButtonSx,
                  borderWidth: 1.5,
                  "&:hover": { borderWidth: 1.5 },
                }}
              >
                Proof edit
              </Button>
            )}
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting || pendingUploads > 0}
              startIcon={
                isSubmitting || pendingUploads > 0 ? (
                  <CircularProgress size={18} color="inherit" />
                ) : (
                  <SaveOutlined />
                )
              }
              sx={actionButtonSx}
            >
              {pendingUploads > 0 ? "Uploading…" : "Save"}
            </Button>
          </Box>
        )}
      </>
    );
  };

  if (!foundAbstractParameters) {
    return <Alert severity="error">Abstract Parameters is missing!</Alert>;
  }

  if (loading) {
    return (
      <Box sx={{ textAlign: "center", mt: "4rem" }}>
        <CircularProgress size="4rem" />
      </Box>
    );
  }

  return (
    <>
      <form className="mb-4" onSubmit={handleSubmit(onSubmit, onInvalid)}>
        {isMapToFormMode && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Fields are pre-filled from scanned areas. Review and submit to
            create a new object.
          </Alert>
        )}
        {abstractParameters && parseParameters(abstractParameters)}
      </form>
      <pre>{JSON.stringify(values, null, 4)}</pre>
    </>
  );
};

function correctArrayKeyLengths(formValues) {
  const result = {};
  for (const [key, value] of Object.entries(formValues)) {
    if (Array.isArray(value) && value.length > 0) {
      const base = key.replace(/\s*\d+$/, "").trim();
      result[`${base} ${value.length}`] = value;
    } else {
      result[key] = value;
    }
  }
  return result;
}

function mergeFormValues(saved, scanned) {
  const result = { ...saved };
  for (const [key, value] of Object.entries(scanned ?? {})) {
    const isEmpty = value === null || value === undefined || value === "";
    if (!isEmpty) result[key] = value;
  }
  return result;
}

function remapToAbstractKeys(savedParams, abstractParameter) {
  if (!savedParams || !abstractParameter) return savedParams;
  const result = {};
  for (const [abstractKey, abstractValue] of Object.entries(
    abstractParameter
  )) {
    if (Array.isArray(abstractValue)) {
      const abstractBase = abstractKey
        .replace(/\s*\d+$/, "")
        .trim()
        .toLowerCase();
      const matchingKeys = Object.keys(savedParams).filter(
        (k) =>
          k
            .replace(/\s*\d+$/, "")
            .trim()
            .toLowerCase() === abstractBase
      );
      result[abstractKey] = matchingKeys.flatMap((k) => savedParams[k] ?? []);
    } else {
      result[abstractKey] = savedParams[abstractKey] ?? "";
    }
  }
  return result;
}

export default DrawnUIForm;
