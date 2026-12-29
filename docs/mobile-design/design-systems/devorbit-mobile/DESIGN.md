---
name: "DevOrbit Mobile Design System (Direction B)"
description: "Modern and engaging mobile-first design system for DevOrbit (React Native + Expo) featuring light and dark themes, expressive progress rings, soft-tinted highlight surfaces, and 5-tab navigation."
---

## Overview

DevOrbit Mobile (Direction B — Modern and Engaging) pairs calm, neutral surfaces with expressive progress indicators (circular rings, soft-tinted highlight cards, and pill-shaped active tab states). Every screen is built for one-handed 390×844 interaction with 44–48pt touch targets, clear next actions, and full Light and Dark mode parity.

## Colors

Brand purple (`primary`) is reserved for primary actions, active navigation pills, selected controls, and progress indicators. Semantic colors (`success`, `warning`, `error`, `info`) communicate state only and are paired with soft-tinted containers (`*-soft`) that preserve WCAG AA contrast (`>= 4.5:1`).

```yaml
colors:
  light:
    primary: "#673FD0"
    on-primary: "#FFFFFF"
    primary-soft: "#F2EDFC"
    secondary: "#5E38C4"
    background: "#F8F9FC"
    surface: "#FFFFFF"
    surface-elevated: "#F1F2F7"
    text-primary: "#171821"
    text-secondary: "#626575"
    outline: "#E3E5ED"
    success: "#117045"
    success-soft: "#EAF7F0"
    warning: "#B66B08"
    warning-soft: "#FEF5E7"
    error: "#C73545"
    error-soft: "#FDECEF"
    info: "#3478D4"
    info-soft: "#EDF4FD"
  dark:
    primary: "#B69AFF"
    on-primary: "#171821"
    primary-soft: "#251F3A"
    secondary: "#A78BFA"
    background: "#101116"
    surface: "#181A21"
    surface-elevated: "#22252E"
    text-primary: "#F4F5F9"
    text-secondary: "#ADB2C1"
    outline: "#303440"
    success: "#58D69A"
    success-soft: "#132B22"
    warning: "#F5B95F"
    warning-soft: "#2B2112"
    error: "#FF8490"
    info: "#8BB9FF"
    info-soft: "#15243A"
```

## Typography

**Inter** handles all display, heading, body, and label roles for high legibility on mobile screens. **Space Mono** is used for durations, percentages, day counters, and code metadata with `tabular-nums`.

```yaml
typography:
  display: "28px / 34px · 600"
  screen-title: "24px / 30px · 600"
  section: "18px / 24px · 600"
  card-title: "16px / 22px · 600"
  body: "15px / 22px · 400"
  secondary: "13px / 18px · 400"
  label: "13px / 18px · 500"
  nav: "11px / 14px · 500"
  mono-sm: "12px / 16px · 400"
```

## Spacing, Shapes & Navigation

- **Spacing scale**: `4, 8, 12, 16, 20, 24, 32, 40` logical pixels (`16px` horizontal screen padding, `20px` section spacing, `44–48px` minimum touch targets).
- **Shapes**: `20px` (`xl`) for hero and grouped surface cards, `12px` (`md`) for embedded highlight blocks, `full` for status pills, action buttons, and active tab indicators.
- **Navigation**: Persistent 5-tab bottom bar (`Today`, `Learn`, `Practice`, `Review`, `Profile`) with a `primary-soft` pill around the active icon.

## Motion

- Button press feedback: `80–120ms`
- Control selection: `100–160ms`
- Screen transitions: `180–250ms`
- Bottom sheets: `200–280ms`
- Progress ring & bar updates: `250–400ms`
- Reduced-motion accessibility preferences respected across all transitions.
