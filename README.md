# Nicelydone Capy Task API

Disposable Node.js + Express task API for Capy capture.

## API

`GET /api/tasks` returns every task. Pass `q` to search task titles with a
case-insensitive substring match:

```bash
curl "http://localhost:3000/api/tasks?q=quia"
```

- Blank or whitespace-only `q` is ignored and returns all tasks.
- Matching is substring and case-insensitive, so `quia` and `QUIA` return the
  same results and partial titles match.

## Commands

```bash
npm install
npm test
npm start
```
