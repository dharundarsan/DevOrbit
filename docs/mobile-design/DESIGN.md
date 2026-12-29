---
name: "DevOrbit Design System"
description: "Dark-first developer learning and practice workspace with crisp violet accents, modular density, and clear daily focus hierarchy."
---

## Overview

DevOrbit ("Your entire developer universe.") is a focused, dark-mode developer learning and practice platform. The interface balances high-clarity technical precision with approachable momentum: deep obsidian surfaces reduce eye strain during long coding and study sessions, while soft violet accents highlight active plans, daily progress, and primary actions.

Every screen prioritizes immediate scannability—surfacing what to do right now, how far along the user is, and what comes next—without burying workflows behind nested forms or ambiguous tabs.

## Colors

The palette uses an obsidian-tinted neutral scale (`surface` through `surface-container-highest`) to establish clear depth without harsh pure black (`#000000`), paired with a signature electric violet (`primary` and `primary-container`) for primary actions, active states, and progress indicators. Semantic green (`success`) is reserved strictly for completed days and tasks, and warm amber (`warning`) for breaks or due-soon reminders.

```yaml
colors:
  success: "#4ADE80"
  on-success: "#052E16"
  success-container: "#14532D"
  on-success-container: "#BBF7D0"
  warning: "#FBBF24"
  on-warning: "#451A03"
  light:
    primary: "#6B38D4"
    on-primary: "#FFFFFF"
    primary-container: "#8455EF"
    on-primary-container: "#FFFBFF"
    secondary: "#665396"
    on-secondary: "#FFFFFF"
    secondary-container: "#C9B3FD"
    on-secondary-container: "#544183"
    tertiary: "#855000"
    on-tertiary: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FEF7FF"
    on-background: "#1D1A23"
    surface: "#FEF7FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8F1FE"
    surface-container: "#F3EBF8"
    surface-container-high: "#EDE5F3"
    surface-container-highest: "#E7E0ED"
    on-surface: "#1D1A23"
    on-surface-variant: "#494454"
    outline: "#7B7486"
    outline-variant: "#CBC3D7"
  dark:
    primary: "#D0BCFF"
    on-primary: "#3C0091"
    primary-container: "#A078FF"
    on-primary-container: "#14003B"
    secondary: "#D0BCFF"
    on-secondary: "#372464"
    secondary-container: "#513E7F"
    on-secondary-container: "#C3ADF7"
    tertiary: "#FFB869"
    on-tertiary: "#482900"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#15121B"
    on-background: "#E7E0ED"
    surface: "#15121B"
    surface-container-lowest: "#0F0D15"
    surface-container-low: "#1D1A23"
    surface-container: "#211E27"
    surface-container-high: "#2C2832"
    surface-container-highest: "#37333D"
    on-surface: "#E7E0ED"
    on-surface-variant: "#CBC3D7"
    outline: "#958EA0"
    outline-variant: "#494454"
```

## Typography

**Space Grotesk** gives page titles and plan headers crisp geometric authority. **Geist** handles all UI controls, task descriptions, and navigation with high legibility at small sizes. **Space Mono** is used for durations, day counters, keyboard shortcuts, and timestamps with `tabular-nums`.

```yaml
typography:
  display-md:
    fontFamily: "Space Grotesk"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Space Grotesk"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Geist"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Geist"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

DevOrbit uses a persistent 240px left sidebar (`surface-container-lowest`) paired with a fluid main workspace (`surface`) bounded to `max-w-6xl` for comfortable reading and scanning. A strict 4px/8px spacing grid keeps cards, task rows, and form controls aligned.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on tonal surface stepping (`surface` → `surface-container-low` → `surface-container` → `surface-container-high`) combined with subtle `1px` ghost borders (`outline-variant`). Avoid heavy drop shadows on dark surfaces; reserve elevated contrast for active session banners, focused inputs, and primary CTAs.

## Shapes

Corners are crisp and modern: `8px` (`DEFAULT`) for buttons, inputs, and day tiles; `12px` (`md`) for cards and panels; `16px` (`lg`) for hero focus containers; and `9999px` (`full`) for status pills and progress bars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are snappy and functional (`100ms` for hover/focus state changes, `200ms` for panel or tab switches). Nothing bounces or loops decoratively; only active session timers or progress indicators convey live state.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is direct, encouraging, and action-oriented. Use sentence case for all headings, tabs, buttons, and labels ("Start today's session", "21-Day DSA Pattern Sprint"). Every action button starts with a verb ("Start session", "Open task", "Add day"). Empty states always explain *why* nothing is shown and offer one clear next action. Durations use `min` or `min/day` in `tabular-nums`, and dates use `DD MMM YYYY`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
