"use client";

import { alpha, createTheme } from "@mui/material/styles";

const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "dark",
    primary: {
      main: "#7dc4ff"
    },
    secondary: {
      main: "#ffb454"
    },
    success: {
      main: "#3dd68c"
    },
    warning: {
      main: "#ffb454"
    },
    error: {
      main: "#ff6b7a"
    },
    info: {
      main: "#63a4ff"
    },
    background: {
      default: "#050b14",
      paper: "#0b1424"
    },
    divider: alpha("#d9e4ff", 0.12),
    text: {
      primary: "#f4f7ff",
      secondary: alpha("#f4f7ff", 0.68)
    }
  },
  shape: {
    borderRadius: 20
  },
  typography: {
    fontFamily: "var(--font-body)",
    h1: {
      fontWeight: 700,
      letterSpacing: "-0.06em",
      lineHeight: 1.02
    },
    h3: {
      fontWeight: 700,
      lineHeight: 1.06
    },
    h2: {
      fontWeight: 700,
      letterSpacing: "-0.04em"
    },
    h5: {
      fontWeight: 600,
      lineHeight: 1.12
    },
    h4: {
      fontWeight: 700,
      letterSpacing: "-0.03em"
    },
    h6: {
      fontWeight: 600,
      letterSpacing: "-0.02em",
      lineHeight: 1.18
    },
    button: {
      fontWeight: 600,
      lineHeight: 1.2,
      textTransform: "none"
    },
    overline: {
      fontSize: "0.68rem",
      fontWeight: 700,
      letterSpacing: "0.28em",
      lineHeight: 1.45
    }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ":root": {
          colorScheme: "dark"
        },
        "html, body": {
          minHeight: "100%"
        },
        body: {
          margin: 0,
          background:
            "radial-gradient(circle at top left, rgba(61, 118, 255, 0.2), transparent 28%), radial-gradient(circle at top right, rgba(255, 122, 68, 0.12), transparent 22%), linear-gradient(180deg, #050b14 0%, #08111e 48%, #040811 100%)",
          color: "#f4f7ff"
        },
        "body::before": {
          content: "\"\"",
          position: "fixed",
          inset: 0,
          backgroundImage:
            "linear-gradient(90deg, transparent 0, transparent calc(100% - 1px), rgba(217, 228, 255, 0.05) 100%), linear-gradient(transparent 0, transparent calc(100% - 1px), rgba(217, 228, 255, 0.05) 100%)",
          backgroundSize: "120px 120px",
          maskImage: "linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.16))",
          opacity: 0.22,
          pointerEvents: "none",
          zIndex: -1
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
          background: alpha("#7dc4ff", 0.26)
        },
        "*::-webkit-scrollbar": {
          width: "10px",
          height: "10px"
        },
        "*::-webkit-scrollbar-thumb": {
          background: alpha("#7dc4ff", 0.24),
          borderRadius: "999px"
        },
        "*::-webkit-scrollbar-track": {
          background: alpha("#d9e4ff", 0.04)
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
          backgroundColor: alpha("#0f1b31", 0.9),
          border: `1px solid ${alpha("#d9e4ff", 0.1)}`,
          boxShadow: "0 24px 80px rgba(2, 8, 20, 0.36)",
          backdropFilter: "blur(18px)"
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
          lineHeight: 1.2,
          minHeight: 44,
          paddingBlock: 10,
          paddingInline: 18
        },
        containedPrimary: {
          boxShadow: `0 12px 36px ${alpha("#5cb5ff", 0.28)}`
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          alignItems: "center",
          borderRadius: 999,
          fontWeight: 600,
          height: "auto",
          minHeight: 32,
          paddingBlock: 2
        },
        label: {
          lineHeight: 1.25,
          paddingInline: 10
        }
      }
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          overflow: "visible"
        },
        grouped: {
          borderColor: alpha("#d9e4ff", 0.1),
          borderRadius: "999px !important",
          margin: 0,
          "&:not(:first-of-type)": {
            borderLeft: `1px solid ${alpha("#d9e4ff", 0.1)}`,
            marginLeft: 0
          }
        }
      }
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          alignItems: "center",
          borderColor: alpha("#d9e4ff", 0.12),
          borderRadius: 999,
          color: alpha("#f4f7ff", 0.7),
          lineHeight: 1.2,
          minHeight: 44,
          paddingInline: 16,
          textTransform: "none",
          "&.Mui-selected": {
            backgroundColor: "#7dc4ff",
            color: "#08111f",
            "&:hover": {
              backgroundColor: "#96d3ff"
            }
          }
        }
      }
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          backgroundColor: alpha("#d9e4ff", 0.08),
          borderRadius: 999,
          height: 8
        }
      }
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: alpha("#d9e4ff", 0.08)
        }
      }
    }
  }
});

export default theme;
