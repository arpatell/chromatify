import { createTheme, type Theme } from '@mui/material/styles';

// Chromatify is dark-only; MUI supplies dialogs and the snackbar, styled to match App.css.
export const appTheme: Theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#cdf564' },
    background: { default: '#141414', paper: '#1e1e1e' },
    text: { primary: '#f4f1ea', secondary: '#b5b1a8' },
  },
  typography: { fontFamily: 'Archivo, sans-serif', button: { textTransform: 'none', fontWeight: 700 } },
  shape: { borderRadius: 16 },
  components: {
    MuiCssBaseline: { styleOverrides: { body: { minHeight: '100dvh' } } },
    MuiDialog: { styleOverrides: { paper: { backgroundImage: 'none', borderRadius: 24 } } },
    MuiSnackbarContent: { styleOverrides: { root: { background: '#f4f1ea', color: '#141414', borderRadius: 999, fontWeight: 600 } } },
  },
});
