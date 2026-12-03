# Gym Logbuch

Trainings- und Ernährungs-Tracker fürs Handy, läuft als Web-App (PWA) über GitHub Pages.

- Rotation Push / Pull / Beine; eigene Trainingsarten mit Farbe, wahlweise in der Rotation
- Übungskatalog: Übungen umbenennen, im Training tauschen (nur für dieses Training), Körpergewicht/Zusatzgewicht, Kurzhantel (Volumen ×2)
- Stoppuhr, Kalender, Monatsauswertung (Volumen pro Woche und Übung)
- Ernährung: kcal + Makros mit Tageszielen, Produktsuche über Open Food Facts, Favoriten
- Offline-first: alles wird lokal gespeichert und nach Anmeldung (E-Mail-Code) mit Supabase synchronisiert

## Aufbau

- `index.html` – Layout und Styles
- `app.js` – App-Logik, Sync-Warteschlange (Outbox) für Supabase
- `sw.js` – Offline-Cache
- `vendor/` – supabase-js (lokal eingebunden, damit die App offline startet)

Supabase-Tabellen: `app_state`, `workouts`, `workout_sets`, `food_entries` (alle mit Row Level Security), Views `v_weekly_volume`, `v_daily_nutrition`.

## Update einspielen

Nach Änderungen an `index.html` / `app.js` in `sw.js` die `VERSION` erhöhen, sonst behalten Handys die alte Version im Cache.
