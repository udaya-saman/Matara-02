# Monthly MIS files

Replace the six CSVs in `MIS CSV` on `main` with the new Gamma MIS exports. Keep one file per outlet for the same reporting month. File names can change. The app reads the outlet from the LOCATION row and the daily and month-to-date targets from TOTAL SYSTEM.

Dates may include the year, or you can put the four-digit year in the filename. For yearless exports like the December 2026 files, the build checks the weekday row above TOTAL SYSTEM against the calendar near the file's commit year. Include the year in the filename when uploading older reports.

GitHub Actions publishes the update after all six reports pass validation. During a partial replacement, the last successful deployment stays live. After deployment, open or refresh the app online to get the new data. The installed app can then use that data offline.

For a local preview, run `node scripts/build-mis-csv.js` from the repository root and serve the generated `_site` folder.
