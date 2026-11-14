"use client";

import { alpha, createTheme } from "@mui/material/styles";

const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    // Restrained, high-contrast palette: semantic colours carry meaning (gain/loss/warning),
    // everything else stays neutral.
    primary: {
      main: "#2f5b9a"
    },
    secondary: {
      main: "#8a6a2f"
    },
    success: {
      main: "#1f7a4d"
    },
    warning: {
      main: "#a86512"
    },
    error: {
      main: "#b3363a"
    },
    info: {
      main: "#2f5b9a"
    },
    background: {
      default: "#f5f6f8",
      paper: "#ffffff"
    },
    divider: alpha("#1b2533", 0.1),
    text: {
      primary: "#1b2533",
      secondary: "#5b6675"
    }
  },
  shape: {
    borderRadius: 8
  },
  typography: {
    fontFamily: "var(--font-body)",
    h1: {
      fontWeight: 700,
      letterSpacing: "-0.06em",
      lineHeight: 0.95
    },
    h2: {
      fontWeight: 700,
      letterSpacing: "-0.04em"
    },
    h4: {
      fontWeight: 700,
      letterSpacing: "-0.03em"
    },
    h6: {
      fontWeight: 600,
      letterSpacing: "-0.02em"
    },
    button: {
      fontWeight: 600,
      textTransform: "none"
    },
    overline: {
      fontSize: "0.7rem",
      fontWeight: 600,
      letterSpacing: "0.08em",
      lineHeight: 1.6
    }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ":root": {
          colorScheme: "light"
        },
        "html, body": {
          minHeight: "100%"
        },
        body: {
          margin: 0,
          background: "#f5f6f8",
          color: "#1b2533",
          // Numbers line up in columns everywhere.
          fontVariantNumeric: "tabular-nums"
        },
        a: {
          color: "inherit",
          textDecoration: "none"
        },
        img: {
          display: "block",
          maxWidth: "100%"
        },
        "::selection": {
          background: alpha("#2f5b9a", 0.26)
        },
        "*::-webkit-scrollbar": {
          width: "10px",
          height: "10px"
        },
        "*::-webkit-scrollbar-thumb": {
          background: alpha("#1b2533", 0.18),
          borderRadius: "999px"
        },
        "*::-webkit-scrollbar-track": {
          background: alpha("#1b2533", 0.04)
        }
      }
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0
      },
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: "#ffffff",
          border: `1px solid ${alpha("#1b2533", 0.1)}`,
          boxShadow: "none"
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600,
          paddingBlock: 6,
          paddingInline: 14
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600
        },
        sizeSmall: {
          fontSize: "0.72rem",
          height: 22
        },
        label: {
          paddingInline: 8
        }
      }
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        grouped: {
          borderColor: alpha("#1b2533", 0.1)
        }
      }
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: alpha("#1b2533", 0.12),
          borderRadius: 6,
          color: alpha("#1b2533", 0.7),
          paddingInline: 16,
          textTransform: "none",
          "&.Mui-selected": {
            backgroundColor: "#2f5b9a",
            color: "#ffffff",
            "&:hover": {
              backgroundColor: "#3d6fb6"
            }
          }
        }
      }
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          backgroundColor: alpha("#1b2533", 0.08),
          borderRadius: 999,
          height: 8
        }
      }
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottomColor: alpha("#1b2533", 0.08),
          fontVariantNumeric: "tabular-nums"
        },
        head: {
          color: "#5b6675",
          fontSize: "0.75rem",
          fontWeight: 600,
          whiteSpace: "nowrap"
        }
      }
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 8
        }
      }
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: alpha("#1b2533", 0.08)
        }
      }
    }
  }
});

export default theme;
