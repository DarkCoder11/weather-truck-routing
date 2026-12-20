import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { useState } from "react";

import type { Place } from "../model/types";
import { usePlaceSearch } from "../model/usePlaceSearch";

const MIN_QUERY_LENGTH = 2;

interface PlaceFieldProps {
  label: string;
  value: Place | null;
  error?: string;
  onChange: (place: Place | null) => void;
}

/** A text field that suggests places while the driver types. */
export function PlaceField({ label, value, error, onChange }: PlaceFieldProps) {
  const [text, setText] = useState(value?.label ?? "");

  const query = text.trim();
  const shouldSearch = query.length >= MIN_QUERY_LENGTH && query !== value?.label;
  const { places, isSearching, hasFailed } = usePlaceSearch(query, shouldSearch);

  function emptyMessage() {
    if (hasFailed) {
      return "Search is not available right now";
    }

    return shouldSearch ? "No places found in the US, Canada or Mexico" : "Type a city or address";
  }

  return (
    <Autocomplete
      size="small"
      value={value}
      inputValue={text}
      options={places}
      loading={isSearching}
      noOptionsText={emptyMessage()}
      filterOptions={(options) => options} // the API already matched them
      getOptionLabel={(place) => place.label}
      getOptionKey={(place) => place.label}
      isOptionEqualToValue={(option, selected) => option.label === selected.label}
      onChange={(_, place) => onChange(place)}
      onInputChange={(_, nextText) => setText(nextText)}
      renderInput={(params) => <TextField {...params} label={label} error={Boolean(error)} helperText={error} />}
    />
  );
}
