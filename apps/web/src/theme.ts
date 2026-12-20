import { createTheme } from "@mui/material/styles";

export const NUMERIC_FONT = '"Barlow Semi Condensed", "Barlow", sans-serif';

export const theme = createTheme({
  palette: {
    primary: { main: "#063d4b" },
    success: { main: "#1c7a5b" },
    text: { primary: "#0c2730", secondary: "#4a626a" },
    background: { default: "#f3f6f6", paper: "#ffffff" },
    divider: "#d7e0e1",
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Barlow", sans-serif',
    button: { textTransform: "none", fontWeight: 600, fontSize: "1rem" },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiToggleButton: { styleOverrides: { root: { paddingBlock: 6 } } },
  },
});
