# Cat Image Replacer

A polished Google Chrome extension built with Manifest V3 that replaces images on the current webpage with random cat images from the Cat API. It includes a popup UI, auto-replace support, restoration, dynamic website support, and a clean modern experience.

## Features

- Replace all visible images on the active page with random cat photos
- Restore original images without refreshing the page
- Auto-replace on newly loaded pages when enabled
- Supports dynamically injected images with MutationObserver
- Modern popup with gradient buttons and toggle controls
- Badge updates to show the number of replaced images
- Context menu actions for quick replacements
- Keyboard shortcut support for fast toggling

## Project Structure

- manifest.json — extension configuration and permissions
- popup.html — popup UI markup
- popup.css — responsive popup styling
- popup.js — popup logic and message handling
- background.js — service worker and badge/context menu logic
- content.js — page injection and image replacement logic
- icons/ — extension icon assets
- README.md — project documentation

## Installation

1. Open Chrome and navigate to chrome://extensions
2. Enable Developer Mode
3. Click Load unpacked
4. Select the extension folder

## Permissions

- activeTab: to interact with the current page
- storage: to save auto-replace preferences
- scripting: to inject and run content logic
- tabs: to communicate with the active tab
- contextMenus: to add quick actions in the browser context menu

## Usage

- Click the extension icon to open the popup
- Press Replace Images to swap current page images with cats
- Use Restore Images to recover the original visuals
- Enable Auto Replace to apply the effect on future pages

## Screenshots

Add screenshots to the repository root or docs folder if you want to show the popup and an example page.

## Notes

The extension uses the public Cat API endpoint:
https://api.thecatapi.com/v1/images/search

If the API is unavailable, the extension displays a friendly error message instead of failing silently.
