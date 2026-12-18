# Secupipe Web

Web-App von Secupipe: Plattform für sichere Software-Lieferketten und Compliance (CRA, NIS2, BSI-Grundschutz).
Ein Produkt mit Modulen. Das Backend liegt im Repo `secupipe-api`.

Angular 22 mit Tailwind; die Design-Tokens orientieren sich an TailAdmin (MIT). Open Source unter AGPL-3.0.

## Lokal starten

Zuerst die API starten (siehe `secupipe-api`), sie läuft auf `127.0.0.1:8090`. Dann:

```bash
npm install
npx ng serve --port 4300
```

App unter http://localhost:4300. Oben in der Seitenleiste wählt man eine der vier Beispielfirmen;
Module werden unter Einstellungen geschaltet. Die API-Adresse steht in `src/app/core/data/api-config.ts`.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/app/core/data/` | Datenmodelle, API-Adresse, zentraler `Store` (lädt alles aus der API) |
| `src/app/shared/ui/` | gemeinsame Bausteine: Icons, Status-Badges, Fristenuhr |
| `src/app/layout/` | Seitenleiste, Kopfzeile, KI-Assistent |
| `src/app/pages/` | Seiten |
| `brand/` | Logo, Icon, Favicon |

## Build

```bash
npx ng build
```

## Anmeldung

WorkOS AuthKit (Umgebung Staging). Die öffentliche Client-ID steht in `src/app/core/data/api-config.ts`.
Erlaubt sind die Adressen `http://localhost:4300` und `https://app.secupipe.com` (Redirect `/callback`).

## Selbstbetrieb

`Dockerfile` baut die App und liefert sie mit nginx aus; nginx leitet `/v1` und `/healthz` an die API weiter
(`API_UPSTREAM`, Standard `api:8090`). Läuft die App weder auf `app.secupipe.com` noch auf dem
Entwicklungsserver (Port 4300), spricht sie die API unter derselben Adresse an und meldet sich über die
Anmeldeseite der API an. Abo, Herkunft und der Cookie-Hinweis von secupipe.com sind dann ausgeblendet.
Den fertigen Aufbau mit Docker Compose beschreibt das Repo `secupipe`.

## Lizenz

GNU Affero General Public License v3.0 (siehe `LICENSE`).
