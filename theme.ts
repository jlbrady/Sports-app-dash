"use client";

import { alpha, createTheme } from "@mui/material/styles";

const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: {
      main: "#6a9ee8"
    },
    secondary: {
      main: "#dda45c"
    },
    success: {
      main: "#58ab84"
    },
    warning: {
      main: "#dda45c"
    },
    error: {
      main: "#d98a94"
    },
    info: {
      main: "#7aa7e0"
    },
    background: {
      default: "#f2f5f9",
      paper: "#ffffff"
    },
    divider: alpha("#243040", 0.1),
    text: {
      primary: "#232c38",
      secondary: "#66717f"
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
      fontSize: "0.68rem",
      fontWeight: 700,
      letterSpacing: "0.28em"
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
          background:
            "radial-gradient(circle at 12% 0%, rgba(106, 158, 232, 0.10), transparent 34%), radial-gradient(circle at 92% 4%, rgba(221, 164, 92, 0.07), transparent 28%), linear-gradient(180deg, #f7f9fc 0%, #f1f5fa 52%, #eaeff6 100%)",
          color: "#232c38"
        },
        "body::before": {
          content: "\"\"",
          position: "fixed",
          inset: 0,
          backgroundImage:
            "linear-gradient(90deg, transparent 0, transparent calc(100% - 1px), rgba(36, 48, 64, 0.035) 100%), linear-gradient(transparent 0, transparent calc(100% - 1px), rgba(36, 48, 64, 0.035) 100%)",
          backgroundSize: "120px 120px",
          maskImage: "linear-gradient(180deg, rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.05))",
          opacity: 0.6,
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
          background: alpha("#6a9ee8", 0.26)
        },
        "*::-webkit-scrollbar": {
          width: "10px",
          height: "10px"
        },
        "*::-webkit-scrollbar-thumb": {
          background: alpha("#243040", 0.18),
          borderRadius: "999px"
        },
        "*::-webkit-scrollbar-track": {
          background: alpha("#243040", 0.04)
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
          border: `1px solid ${alpha("#243040", 0.08)}`,
          boxShadow: "0 10px 28px rgba(31, 45, 66, 0.07)",
          backdropFilter: "blur(10px)"
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
          paddingBlock: 10,
          paddingInline: 18
        },
        containedPrimary: {
          boxShadow: `0 8px 18px ${alpha("#6a9ee8", 0.28)}`
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600
        },
        label: {
          paddingInline: 10
        }
      }
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        grouped: {
          borderColor: alpha("#243040", 0.1)
        }
      }
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: alpha("#243040", 0.12),
          borderRadius: 999,
          color: alpha("#232c38", 0.7),
          paddingInline: 16,
          textTransform: "none",
          "&.Mui-selected": {
            backgroundColor: "#6a9ee8",
            color: "#ffffff",
            "&:hover": {
              backgroundColor: "#84b3ee"
            }
          }
        }
      }
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          backgroundColor: alpha("#243040", 0.08),
          borderRadius: 999,
          height: 8
        }
      }
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: alpha("#243040", 0.08)
        }
      }
    }
  }
});

export default theme;
