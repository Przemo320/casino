# Respect Casino · serwer i strona

Panel administratora jest dostępny pod adresem głównym. Gracze korzystają ze strony `/activate/`. Serwer obsługuje wyłącznie wirtualne żetony. Aplikacja komunikuje się z nim przez HTTPS. Dane logowania do PostgreSQL trafiają tylko do ustawień serwera.

## 1. Przygotuj oddzielną bazę

1. W [Neon](https://console.neon.tech) utwórz nowy projekt dla Respect Casino. Wybierz region możliwie blisko usługi Render.
2. Jeśli masz zachować graczy, najpierw wykonaj procedurę „Przeniesienie starej bazy” poniżej. W przeciwnym razie zaczniesz z pustą listą graczy.
3. Wybierz **Connect**, sprawdź nazwę projektu, bazy i roli. Włącz **Connection pooling** i skopiuj pełny adres PostgreSQL (host z `-pooler`). Zachowaj parametry dodane przez Neon. Nie wpisuj adresu do plików źródłowych ani do aplikacji zegarka.
4. W innych projektach, których adresy z hasłami ujawniono, zmień hasła i zaktualizuj ich konfigurację. W Neon wybierz projekt, gałąź, **Roles** i **Reset password** dla właściwej roli. Zmień również stare dane Render, jeśli baza jest aktywna. Usunięcie pliku z repozytorium pozostawia jego historię.

## 2. Zaktualizuj istniejący Web Service na Render

Aplikacja korzysta z `https://roulette-choy.onrender.com`. Zachowaj tę usługę i domenę, aby załączony APK łączył się z Twoim serwerem.

- Rozpakuj archiwum. W katalogu głównym repozytorium serwera umieść zawartość katalogu `casino-main`, w tym `package.json`, `src` i `public`. Zastąp oba stare pliki startowe i usuń poprzedni plik `.env` z repozytorium, jeżeli był śledzony. Zrób prywatną kopię potrzebnych ustawień przed zmianą.
- W [Render](https://dashboard.render.com) otwórz usługę i **Environment**. Ustaw wartości poniżej bez zewnętrznych cudzysłowów. Zastąp stare powiązanie `DATABASE_URL` z bazą Render. Nie usuwaj starej bazy przed weryfikacją danych.
- Przy środowisku Node użyj komendy budowania `npm ci --omit=dev --ignore-scripts` oraz startowej `npm start`. W środowisku Docker projekt ma gotowy `Dockerfile`. Render ustawia port. Pozostaw ustawienia Node 22 z projektu.
- Wybierz ścieżkę kontroli stanu `/ping` i uruchom wdrożenie. Tabele powstaną podczas startu. Po pierwszym wdrożeniu sprawdź też `/health`.

| Zmienna | Co wpisać |
| --- | --- |
| DATABASE_URL | Pełny adres nowej bazy z Neon. |
| ADMIN_PASSWORD | Własne, unikalne hasło od 12 do 128 znaków. Bez niego panel blokuje logowanie. |
| ADMIN_USERNAME | Domyślnie admin. |
| SELF_PING | true włącza ping, false wyłącza. Na Render jest domyślnie włączony. |
| PUBLIC_URL | Można usunąć, aby użyć RENDER_EXTERNAL_URL. Przy własnej domenie wpisz pełny adres HTTPS bez ścieżki. Powinien odpowiadać adresowi używanemu w przeglądarce. |
| TRUST_PROXY_HOPS | 1 dla standardowej konfiguracji z jednym proxy Render. |
| FIREBASE_SERVICE_ACCOUNT | Opcjonalny prywatny JSON z dotychczasowego projektu Firebase, gdy chcesz wysyłać powiadomienia. Trzymaj go wyłącznie na serwerze. |

Nie trzeba ustawiać DB_SSL ani DB_SSL_REJECT_UNAUTHORIZED. Dla zdalnej bazy połączenie wymaga TLS z weryfikacją certyfikatu. Sterownik ma włączoną obsługę channel binding. Limit puli to pięć połączeń.

## 3. Sprawdź wdrożenie

- `/ping` zwraca OK bez połączenia z bazą. Pierwsze automatyczne żądanie następuje po 30 sekundach, kolejne co 5 minut przez publiczny adres HTTPS. W logach szukaj „Self-ping enabled” i „Self-ping OK”. Przy błędzie sprawdź domenę i ewentualne przekierowania.
- `/health` sprawdza PostgreSQL. Oczekiwana odpowiedź zawiera `"ok":true`. Częste odpytywanie tej ścieżki może podtrzymywać pracę bazy.
- Zaloguj się do panelu. Na zegarku otwórz parowanie, na stronie `/activate/` wpisz kod i wybierz konto. Kod działa przez 10 minut. Sprawdź gracza w zakładce Użytkownicy i historię po jednej rundzie online.
- Darmowa usługa Render może zostać uśpiona, zrestartowana lub zawieszona po wyczerpaniu limitu godzin. Samoping działa, dopóki działa proces. Zatrzymaną usługę wybudzi pierwsze zewnętrzne żądanie, o ile Render pozwala na jej uruchomienie. Stała praca zużywa wspólny limit godzin. Dla niezależnej kontroli dostępności można użyć zewnętrznego monitora HTTP GET na `/ping`.

## Przeniesienie starej bazy (opcjonalne, przed wdrożeniem)

Samo ustawienie DATABASE_URL nie przenosi historii. Jeśli baza Render nadal jest dostępna, zatrzymaj na czas kopiowania zapisy graczy. Użyj prywatnego komputera z narzędziami PostgreSQL w wersji obsługującej bazę źródłową. Wybierz **pustą** bazę docelową. W Neon wyłącz **Connection pooling** tylko do pobrania bezpośredniego adresu do odtworzenia danych.

W PowerShell ustaw lokalne zmienne środowiskowe OLD_DATABASE_URL (zewnętrzny adres starej bazy) oraz NEON_DIRECT_URL (bezpośredni adres nowej). Nie zapisuj haseł w skrypcie. Uruchom w prywatnym katalogu poza repozytorium.

```powershell
if (!$env:OLD_DATABASE_URL -or !$env:NEON_DIRECT_URL) { throw "Brakuje adresów baz" }
if (Test-Path .\casino.dump) { throw "Plik kopii już istnieje" }
pg_dump -Fc --no-owner --no-acl -d "$env:OLD_DATABASE_URL" -f casino.dump
if ($LASTEXITCODE -ne 0) { throw "Eksport nie powiódł się" }
pg_restore --single-transaction --no-owner --no-acl -d "$env:NEON_DIRECT_URL" casino.dump
if ($LASTEXITCODE -ne 0) { throw "Import nie powiódł się" }
```

Porównaj liczbę graczy i sumę żetonów w obu bazach poleceniem `SELECT count(*), sum(credits) FROM players;`. Jeśli baza ma tabelę casino_rounds, sprawdź też liczbę rund. Po weryfikacji ustaw w Render adres z włączonym poolingiem. Kopia zawiera prywatne dane graczy i sesji. Zabezpiecz ją. Jeśli stara baza wygasła i nie masz kopii, ten projekt nie odtworzy poprzednich danych.

## Lokalnie

Node.js 22.9+ lub 24. Uruchom `npm ci --ignore-scripts` i `npm test`. Domyślnie testy korzystają z lokalnego PGlite. Nie ustawiaj TEST_DATABASE_URL na bazę działającej aplikacji. Do uruchomienia skopiuj `.env.example` do prywatnego `.env`, ustaw adres odrębnej bazy, hasło oraz TRUST_PROXY_HOPS na 0 i użyj `npm start`. Adres lokalny to http://localhost:3000.

Zachowano zgodność z grami z przesłanego projektu. Część rozliczeń pochodzi z zegarka, więc ranking zakłada zaufanie do klienta. Gra służy wyłącznie zabawie.

[Neon – połączenia](https://neon.com/docs/connect/connect-from-any-app) · [Neon – migracja](https://neon.com/docs/import/migrate-from-postgres) · [Render – limity](https://render.com/docs/free)
