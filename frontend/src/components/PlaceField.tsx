import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { useEffect, useState } from "react";

import { type Place, searchPlaces } from "../api";

const DEBOUNCE_MS = 250;

interface Props {
  label: string;
  value: Place | null;
  onChange: (place: Place | null) => void;
  error: string | false;
}

export function PlaceField({ label, value, onChange, error }: Props) {
  const [text, setText] = useState(value?.label ?? "");
  const [options, setOptions] = useState<Place[]>([]);
  const [status, setStatus] = useState<"idle" | "searching" | "failed">("idle");
  const query = text.trim();
  const shouldSearch = query.length >= 2 && query !== value?.label;

  useEffect(() => {
    if (!shouldSearch) {
      setOptions([]);
      setStatus("idle");
      return;
    }
    const controller = new AbortController();
    setStatus("searching");
    const timer = setTimeout(async () => {
      try {
        setOptions(await searchPlaces(query, controller.signal));
        setStatus("idle");
      } catch {
        if (!controller.signal.aborted) setStatus("failed");
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, shouldSearch]);

  return (
    <Autocomplete
      size="small"
      value={value}
      inputValue={text}
      options={options}
      loading={status === "searching"}
      filterOptions={(all) => all} // the API already matched them
      getOptionLabel={(place) => place.label}
      getOptionKey={(place) => place.label}
      isOptionEqualToValue={(a, b) => a.label === b.label}
      onChange={(_, place) => onChange(place)}
      onInputChange={(_, next) => setText(next)}
      noOptionsText={
        status === "failed"
          ? "Search is not available right now"
          : shouldSearch
            ? "No places found in the US, Canada or Mexico"
            : "Type a city or address"
      }
      renderInput={(params) => (
        <TextField {...params} label={label} error={Boolean(error)} helperText={error || undefined} />
      )}
    />
  );
}
