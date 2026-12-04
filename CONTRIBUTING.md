# Mitmachen bei DR.JZ-Game

Schön, dass du dabei bist! Diese Anleitung erklärt, wie wir zusammen am Spiel arbeiten, ohne uns gegenseitig die Arbeit zu überschreiben.

## 1. Einmalig: Projekt einrichten

```bash
git clone https://github.com/denisroppel5-dotcom/DR.JZ-Game.git
cd DR.JZ-Game
```

Trage einmalig deinen Namen und deine E-Mail für Git ein, falls noch nicht geschehen:

```bash
git config --global user.name "Dein Name"
git config --global user.email "deine@email.de"
```

## 2. Vor jeder Arbeit: neuesten Stand holen

```bash
git checkout main
git pull
```

## 3. Eigenen Branch anlegen

Arbeite **nie direkt auf `main`**. Lege für jede Aufgabe einen eigenen Branch an:

```bash
git checkout -b feature/kurze-beschreibung
```

Namensschema für Branches:

| Präfix      | Wofür                         | Beispiel                 |
|-------------|-------------------------------|--------------------------|
| `feature/`  | Neue Funktion                 | `feature/spieler-sprung` |
| `fix/`      | Fehler beheben                | `fix/absturz-im-menue`   |
| `art/`      | Grafiken, Sounds, Musik       | `art/gegner-sprites`     |
| `docs/`     | Anleitungen, Texte            | `docs/steuerung`         |

## 4. Änderungen speichern (Commit)

```bash
git add .
git commit -m "Spieler kann jetzt springen"
```

Tipps für gute Commit-Nachrichten:
- Kurz und klar beschreiben, **was** geändert wurde.
- Lieber mehrere kleine Commits als einen riesigen.

## 5. Hochladen (Push)

```bash
git push -u origin feature/kurze-beschreibung
```

## 6. Pull Request öffnen

1. Gehe auf https://github.com/denisroppel5-dotcom/DR.JZ-Game
2. Klicke auf **„Compare & pull request“**.
3. Beschreibe kurz, was du gemacht hast (gern mit Screenshot).
4. Der andere schaut drüber und übernimmt die Änderungen in `main`.

Nach dem Zusammenführen kannst du deinen Branch löschen und mit Schritt 2 neu anfangen.

## Absprachen im Team

- **Aufgaben** schreiben wir als [Issues](https://github.com/denisroppel5-dotcom/DR.JZ-Game/issues) auf. Wer eine Aufgabe übernimmt, trägt sich dort ein.
- **Kurz absprechen**, wer an welchen Dateien arbeitet. So vermeiden wir Konflikte.
- **Nichts Geheimes hochladen**: keine Passwörter, API-Schlüssel oder privaten Daten.
- **Fremde Inhalte** (Grafiken, Musik, Code) nur verwenden, wenn die Lizenz es erlaubt, und die Quelle angeben.

## Hilfe bei Merge-Konflikten

Wenn Git beim `git pull` oder im Pull Request einen Konflikt meldet:

1. Öffne die betroffene Datei. Die Konfliktstellen sind markiert mit `<<<<<<<`, `=======` und `>>>>>>>`.
2. Entscheide, welche Version bleiben soll (oder kombiniere beide), und entferne die Markierungen.
3. Danach:
   ```bash
   git add .
   git commit -m "Konflikt gelöst"
   git push
   ```

Wenn du nicht weiterweißt: lieber kurz fragen, als etwas zu überschreiben. 🙂
