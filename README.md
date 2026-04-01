# ny_sports_webapp_dash

Local-first New York sports dashboard with no package install required.

## What is here

- `index.html`: the app shell
- `styles.css`: responsive dashboard styling and motion
- `data.js`: local demo data for New York teams across major leagues
- `app.js`: client-side rendering, filtering, and selection logic
- `serve.ps1`: PowerShell helper for a local Python web server

## Run it locally

From PowerShell in this folder:

```powershell
.\serve.ps1
```

Then open [http://localhost:8000](http://localhost:8000).

If you want a different port:

```powershell
.\serve.ps1 -Port 9000
```

## Notes

- This version is intentionally zero-dependency because Node and npm are not available in the current sandbox.
- The dashboard uses local demo data so the project is immediately runnable offline.
- The UI supports league filtering, team selection, schedule scanning, standings context, and a detailed inspector panel.

## Good next steps

1. Replace demo data in `data.js` with a real sports feed.
2. Add a small API layer when a runtime and package manager are available.
3. Introduce persistence for saved teams or favorite leagues.
