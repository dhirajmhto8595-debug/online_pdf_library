# Online PDF Library

Public PDF reading library. Admin-only upload and delete.

## Requirements
- Node.js 20 or newer
- npm

## Setup
1. Extract the ZIP.
2. Open this folder in VS Code.
3. Open Terminal in VS Code.
4. Run `npm install`.
5. Copy `.env.example` to `.env`.
6. Edit `.env` and set a strong admin password and session secret.
7. Run `npm start`.
8. Open `http://localhost:3000`.
9. Admin page: `http://localhost:3000/admin`.

## Uploading
Login with the credentials from `.env`. Enter a title, level, course/stream, document type and select a PDF. The PDF will appear on the public homepage.

## Important
- Only upload PDFs you own or are allowed to distribute.
- The viewer hides the obvious download link, but it cannot prevent screenshots, screen recording, browser developer tools, or all forms of copying.
- For production, use HTTPS, a persistent session store, backups, malware scanning, and persistent file storage. The default Express MemoryStore is for local demonstration only and is not suitable for production.
- This starter stores metadata in `data/library.json` and PDFs in `uploads/`. Back up both folders.
- Do not publish `.env`, `uploads/`, or admin credentials in a public code repository.
