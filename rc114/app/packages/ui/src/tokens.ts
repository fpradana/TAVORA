// React Native handoff tokens; prototype CSS is independent.
export const tokens = {
  "version": "0.05",
  "theme": "light",
  "color": {
    "canvas": "#F5F5F1",
    "surface": "#FFFFFF",
    "surfaceSubtle": "#F1F3EF",
    "text": "#192720",
    "textMuted": "#59665F",
    "border": "#D9DED8",
    "fieldBorder": "#AEBBB1",
    "brand": "#17463C",
    "brandPressed": "#10362E",
    "selected": "#E4EEE8",
    "nav": "#142E27",
    "navSelected": "#345147",
    "navText": "#E8EEE9",
    "danger": "#A52928",
    "dangerSurface": "#FFF0ED",
    "warning": "#865400",
    "warningSurface": "#FFF4D9",
    "success": "#216344",
    "focus": "#146D9B"
  },
  "spacing": {
    "xs": 4,
    "sm": 8,
    "md": 12,
    "lg": 16,
    "xl": 20,
    "2xl": 24,
    "3xl": 32,
    "4xl": 40
  },
  "radius": {
    "small": 4,
    "control": 8,
    "panel": 10,
    "pill": 999
  },
  "typography": {
    "family": "system",
    "display": {
      "size": 28,
      "weight": 700,
      "lineHeight": 34
    },
    "heading": {
      "size": 20,
      "weight": 650,
      "lineHeight": 26
    },
    "body": {
      "size": 14,
      "weight": 400,
      "lineHeight": 21
    },
    "label": {
      "size": 13,
      "weight": 600,
      "lineHeight": 19
    },
    "caption": {
      "size": 12,
      "weight": 400,
      "lineHeight": 18
    },
    "money": {
      "size": 24,
      "weight": 700,
      "lineHeight": 30,
      "numeric": "tabular-nums"
    }
  },
  "layout": {
    "compactMax": 780,
    "mediumMax": 1180,
    "desktopNavWidth": 206,
    "railWidth": 68,
    "cartWidth": 342,
    "webMinTarget": 44,
    "nativeMinTarget": 48
  }
} as const;
