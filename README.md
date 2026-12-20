# x-poll

Live-Umfragen Tool mit getrennter Präsentations- und Moderatoransicht.

## Live-Instanz

**https://x-poll.apps.it25a.de**

- **Login:** Die Anmeldung läuft per SSO mit GitHub.
- **Alleine ausprobieren:** Am besten drei Fenster öffnen: Moderationsansicht, Präsentationsansicht und (z. B. auch auf dem Handy) die Teilnehmeransicht(en).

## Lokal entwickeln

Voraussetzungen: Node.js v26, npm und Docker (für die PostgreSQL-Datenbank).

```sh
# .env Datei anlegen
cp .env.example .env

# npm-Pakete installieren
npm install

# startet PostgreSQL auf Port 5432
docker compose up -d

# legt die Tabellen an
npm run migrate

# Startet den Entwicklungsserver
npm run dev
```

Wenn die `.env` 1:1 auf der `.env.example` basiert sollten keine weiteren Anpassungen von Nöten sein

## Ablauf einer Session

Ein Poll wird im Dashboard angelegt und im Editor mit Fragen gefüllt. Über „Session starten“ öffnet sich die **Moderationsansicht**. Von dort aus steuert man die Session: Fragen weiterschalten, Ergebnisse ein- und ausblenden, richtige Antworten auflösen.
Die **Präsentationsansicht** ist für die Leinwand/Bildschirmübertragung gedacht. Sie wird bewusst nicht selbst bedient, sodass man die Session z. B. vom Handy oder einem zweiten Monitor aus lenken kann.

## Funktionen

- **Dashboard:** Übersicht aller eigenen Polls mit Vorschau, laufende und vergangene Sessions
- **Editor:** Hier können Polls bearbeitet, archiviert, gelöscht und dupliziert werden
- **Live-Sessions:** Beitritt per Code, Link oder QR-Code, eine Antwort pro Person und Frage, Ergebnisse in Echtzeit als Balken, Säulen, Donuts oder Wortwolke
- **Ergebnisse:** Abgeschlossene Sessions werden gespeichert und können später im Dashboard angesehen werden

## Tech Stack

SvelteKit 3 (Svelte 5) · TypeScript · PostgreSQL · Better Auth mit OIDC · Docker

## Dokumentation

Die Projektdokumentation liegt als LaTeX-Quelltext im Ordner [`documentation/`](documentation/).<br>
Die [kompilierte PDF](documentation/main.pdf) liegt im selben Ordner.

**Team (Gruppe B):** Hendrik Bernhardt, Jendrik Riedel, Melvin Focke
