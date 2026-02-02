# Changelog

All notable changes to DivShot will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-02-02

### Added

- **Element Capture** — Point and click to capture any HTML element as a screenshot
- **Multi-Select Mode** — Hold Shift and click to select multiple elements
  - Automatic stacked composition for vertically-aligned elements
  - Masked composition preserving relative positions for scattered elements
- **Isometric 3D View** — Transform captures into isometric mockups
  - Configurable direction (top-left, top-right)
  - Optional drop shadow effect
- **Clipboard Support** — Copy screenshots directly to clipboard
- **High-Resolution Capture** — Retina-ready screenshots using device pixel ratio
- **Border Radius Preservation** — Rounded corners are correctly captured
- **Settings Panel** — Customizable options including:
  - Save mode (ask, default folder, clipboard)
  - Image format (PNG, JPEG with quality slider)
  - Screenshot style (standard, isometric)
  - Filename patterns with variables
  - Padding/margin option
  - Notification preferences
- **Onboarding Flow** — First-run welcome page with quick setup
- **Keyboard Shortcuts** — `Alt+D` to activate, `Shift+Click` for multi-select, `Esc` to cancel
- **Visual Feedback** — Green overlay highlights, contextual guidance chip, flash effect on capture

### Technical

- Chrome Extension Manifest V3
- Service worker architecture
- Offscreen document for clipboard operations
- No external dependencies — vanilla JavaScript

[1.0.0]: https://github.com/mskayyali/DivShot/releases/tag/v1.0.0
