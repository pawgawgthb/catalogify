# Catalogify Front

Edytor szablonów A4 i katalogów produktów w React oraz TypeScript. Aplikacja znajduje się bezpośrednio w `front/` i zachowuje dotychczasowe projekty przeglądarkowe. Katalog `PoC/` nie jest już używany.

## Uruchomienie

Wymagany **Node.js 24 LTS** (`.nvmrc`) i npm. Polecenia wykonuj w `front/`:

```bash
nvm use
npm ci
npm run dev
```

Adres domyślny: http://localhost:5173. Serwer deweloperski i podgląd produkcyjny nasłuchują lokalnie; `--host 0.0.0.0` udostępnia je w sieci, jeżeli jest to potrzebne.

```bash
npm run build
npm run preview
```

Build zapisuje artefakty w `dist/`. Host statyczny powinien serwować pliki z tego katalogu, z obsługą `index.html` jako strony wejściowej. Katalog `public/data` jest kopiowany do buildu. Sam build może być serwowany statycznie. Przygotowana konfiguracja Docker używa serwera Node, który dodatkowo przekazuje ruch API do Symfony. Nie zawiera integracji z Symfony API ani mechanizmu logowania.

## Kontrole jakości

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npx playwright install chromium
npm run test:e2e
```

`npm run check` wykonuje wszystkie kontrole wraz z buildem i testami przeglądarkowymi. `npm run format` formatuje źródła, konfigurację i dokumentację. Testy E2E uruchamiają własny serwer na porcie 4173; nie korzystają z ręcznie uruchomionej wersji aplikacji. `npm run test:watch` uruchamia testy logiki w trybie obserwowania zmian.

TypeScript obejmuje również konfigurację narzędzi i testy. Kod aplikacji korzysta z `strict`, `noUncheckedIndexedAccess`, kontroli nieużywanego kodu i zakazu wymuszania istnienia wartości przez `!`. ESLint sprawdza m.in. reguły hooków i zależności efektów. Testy sprawdzają publiczne operacje modułów oraz rzeczywiste działania w przeglądarce.

## Struktura i odpowiedzialności

```text
src/
  app/                 start aplikacji i granica błędów renderowania
  domain/              model dokumentu, geometria, operacje szablonów, skład katalogu
  features/
    editor/            widoki edytora, reducer i koordynacja działań użytkownika
    catalog/           książka, strony, nawigacja i dopasowanie rozkładówki
    source/            konfiguracja i informacje o zestawie demonstracyjnym
  infrastructure/      CSV, walidacja danych, localStorage, pobieranie plików, izolowany HTML
  shared/              wspólne renderowanie bloków i hooki przeglądarkowe
  templates/           fabryki oraz gotowe szablony
  designs/signal/      źródłowy HTML i CSS szablonu SIGNAL
  styles/              styl bazowy i jawna kolejność stylów funkcjonalnych
tests/
  unit/                skład, operacje stanu, migracje i walidacja zapisów
  e2e/                 funkcje edytora, książka i obsługa błędów wejścia
```

- **Logika dokumentu** nie zależy od React, localStorage ani DOM. `composeCatalog` tworzy przypisania rekordów do stron; geometria utrzymuje bloki w granicach slotów.
- **Reducer** przyjmuje nazwane, typowane działania i atomowo zmienia stan. Wybór strony, przeniesienie bloku czy zmiana źródła nie wymagają synchronizowania kilku niezależnych stanów w widoku.
- **Kontroler edytora** koordynuje działania, komunikaty, zapis i generowanie. Wewnętrzny Context łączy widoki z kontrolerem bez przekazywania dziesiątek parametrów przez kolejne poziomy drzewa.
- **Adaptery danych** odpowiadają za skutki uboczne. Repozytorium projektu przyjmuje dostęp do Storage jako zależność; testy używają pamięciowego adaptera. Zod sprawdza dane z sieci, plików i zapisów przed przekazaniem ich do edytora.
- **Widoki** prezentują stan i wywołują polecenia. Wspólny renderer bloków i wspólne przeliczenie mm → px utrzymują zgodność edytora oraz katalogu.
- **Hooki przeglądarkowe** obsługują pełny ekran, fokus dialogu, skalowanie i gesty wskaźnika. Zwalniają nasłuchiwanie po zakończeniu gestu, zmianie strony lub odmontowaniu.

Nową operację edytora dodawaj jako działanie reducera, z testem zachowania stanu. Nowy format danych dodawaj przez adapter wejścia oraz walidację, bez umieszczania parsowania w komponentach. Nowy szablon jest definicją danych w `templates/`, nie nową gałęzią renderera. Podgląd katalogu jest ładowany osobno, dopiero po otwarciu książki.

## Praca projektanta

1. Wybierz szablon z listy albo utwórz nowy. Każdy ma niezależne strony, HTML/CSS, sloty i bloki.
2. Wklej HTML i CSS i zastosuj stronę. Podgląd aktualizuje się na żywo; zastosowanie odblokowuje dodawanie pól.
3. Użyj danych przykładowych lub wgraj CSV UTF-8 z unikalnymi nagłówkami. Import obsługuje separator przecinkowy i średnikowy, BOM, cytowanie oraz opisy wielowierszowe. Limit pliku wynosi 20 MB.
4. Wybierz typ pola: nagłówek, tekst, zdjęcia lub ikony. Dodawaj pola przyciskiem + lub przeciągając je na A4. Ten sam typ i tę samą kolumnę można umieszczać wielokrotnie.
5. Przesuwaj bloki, zmieniaj ich rozmiar i formatowanie. Jednostki dokumentu to milimetry, niezależne od zoomu. Strzałki przesuwają blok o 1 mm, Shift o 10 mm; Delete usuwa blok.
6. Ustaw strony i sloty. „Rozdziel na 2 strony” rozdziela nagłówki/zdjęcia oraz opisy/ikony. „2 × 1/2”, „3 × 1/3” i „Powiel slot” powtarzają zawartość wybranego slotu. Można również podać dowolne wymiary, np. 1/3 + 2/3.
7. „Rekord w grupie” wskazuje względny wiersz CSV. Ten sam numer na kilku stronach oznacza kontynuację tego samego produktu. Numery w całym cyklu muszą tworzyć ciąg od 1 bez luk.
8. „Generuj” powtarza cykl stron dla całego CSV. Przy końcu danych nieistniejące rekordy nie są renderowane; całkowicie pusta strona jest pomijana.
9. Książka zajmuje całe okno; „Pełny ekran” wykorzystuje monitor. Strzałki zmieniają rozkładówkę, lista otwiera konkretną stronę, Escape wyłącza pełny ekran lub zamyka podgląd.
10. „Szablon strony N” zmienia układ pojedynczej strony z zachowaniem przypisanych rekordów. Układ o zbyt małej liczbie slotów jest wyłączony. Ponowne generowanie zachowuje poprawne przypisania powiązane z tą samą stroną szablonu i grupą danych.

| Konfiguracja                          | Wynik dla 1000 rekordów                 |
| ------------------------------------- | --------------------------------------- |
| Jeden produkt na jednej stronie       | 1000 stron                              |
| Jeden produkt na dwóch stronach       | 2000 stron                              |
| Dwa produkty na stronie               | 500 stron                               |
| Trzy produkty na stronie              | 334 strony, ostatnia z jednym produktem |
| Dwa produkty rozłożone na dwie strony | 1000 stron                              |

HTML/CSS stanowią tło całej strony. Bloki danych mają osobne formatowanie w inspektorze. Podział treści jest ręczny; tekst nie przelewa się automatycznie do następnego bloku. Zbyt długi tekst jest przycinany. W zdjęciach i ikonach separatorem wielu wartości jest `|`. Zdjęcia są linkami URL, a ikony tekstem/Unicode.

## Zapis i zgodność

„Zapisz” zapisuje projekt wyłącznie po kliknięciu. „Wczytaj zapis” odtwarza bibliotekę, bieżącą stronę i indywidualne przypisania. Przeglądarkowa książka jest migawką w pamięci i po odświeżeniu wymaga ponownego wygenerowania.

Klucz `catalogify-template-poc-v1` pozostaje bez zmian dla zgodności z poprzednią aplikacją. Zapisy wersji 1 i 2 są migrowane do obecnego modelu. Nieobsługiwane wersje, niepoprawne identyfikatory i uszkodzone dane są odrzucane przed zmianą bieżącego projektu. Zapis projektu opartego na demo przechowuje referencję do zestawu zamiast powielać rekordy w localStorage.

„Eksport JSON” zawiera `schemaVersion: 3`, bibliotekę `templates[].pages[]`, sloty z `recordOffset`, bloki z `slotId`, dane i przypisania stron. Zachowane pola `template` i `components` opisują aktywną stronę dla zgodności z wcześniejszym eksportem. Import JSON nie jest obecnie obsługiwany.

Nowy CSV usuwa poprzednie powiązania i indywidualne przypisania w całej bibliotece, ponieważ nagłówki nowego źródła mogą być inne. Błędny CSV nie zmienia projektu. Biblioteka nie wymaga backendu; nie jest współdzielona między urządzeniami.

## Szablon SIGNAL

Otwórz `/?template=signal-editorial`, następnie kliknij „Generuj”. Pierwszy arkusz pokazuje nazwę i galerię, drugi nazwę, opis i parametry tego samego produktu. Źródła HTML oraz wspólny CSS znajdują się w `src/designs/signal/`; definicja bloków w `src/templates/presets.ts`. Pliki nie wymagają zewnętrznych fontów ani skryptów. Elementy `data-field` są rezerwacjami na dane; bloki edytora dostarczają ich wartości.

## Dane demonstracyjne

Domyślny zestaw ma 1000 rekordów: 802 unikalne produkty z [publicznej kategorii Vobis](https://vobis.pl/smartfony-i-smartwatche/smartfony.html) i 198 oznaczonych powtórzeń testowych. Zrzut z 6 grudnia 2026 obejmuje listy z 37 stron; pierwszych 120 produktów uzupełniono z kart szczegółowych. Opisy są opracowaniami parametrów, a galerie zawierają 1–6 rzeczywistych adresów HTTPS. Kompletność i aktualna dostępność oferty nie są gwarantowane.

`public/data/` zawiera CSV do pobrania, JSON do startu aplikacji i manifest źródeł. Surowe zdjęcia nie są kopiowane do repozytorium. Obrazy w testach E2E są zastępowane lokalną grafiką, przy zachowaniu rzeczywistych adresów `src`.

`npm run data:vobis` odtwarza zestaw przez publiczne strony, z cache w `/tmp/catalogify-vobis-cache`. `VOBIS_CACHE_DIR` wskazuje nowy cache, `VOBIS_DETAIL_LIMIT` ustawia liczbę kart szczegółowych, a `npm run data:vobis -- --from-cache` odbudowuje CSV/JSON bez sieci. Pobieranie danych nie jest częścią buildu ani CI.

## Renderowanie HTML

Dane szablonu są oczyszczane przez DOMPurify i wyświetlane w ramce `sandbox=""`, z CSP blokującą skrypty i formularze. Style szablonu są odizolowane od interfejsu. Dopuszczone linki zdjęć i fontów mogą wykonywać żądania do zewnętrznych serwerów. Ten frontend nie zawiera serwerowego pipeline'u bezpiecznego renderowania PDF ani pełnego edytora DTP.

## Docker i komunikacja z Symfony

Polecenia Compose wykonuj z katalogu głównego repozytorium (poziom wyżej niż `front/`):

```bash
docker compose up -d --build frontend
```

Frontend będzie pod http://localhost:5173, a backend pozostaje na porcie skonfigurowanym przez `NGINX_PORT` (obecnie 8080). `FRONTEND_PORT` zmienia port frontendu. Polecenie uruchamia również zależne usługi backendu. Aby pracować tylko nad edytorem bez backendu:

```bash
docker compose up -d --build --no-deps frontend
```

Serwis `frontend` używa Node 24, bind mountu źródeł i HMR. Zależności i cache npm mają osobne wolumeny; kontener nie korzysta z hostowego `node_modules`. Przy starcie `npm ci` synchronizuje zależności z lockfile. Proces działa jako użytkownik `node` (UID 1000). Brak backendu nie blokuje edytora, ale wywołania `/api` wymagają uruchomienia Nginxa i Symfony.

### Adresy i przepływ żądań

| Kierunek                   | Development               | Production              |
| -------------------------- | ------------------------- | ----------------------- |
| Przeglądarka → frontend    | `http://localhost:5173`   | `http://localhost:8082` |
| Kod React → API            | względne `/api/...`       | względne `/api/...`     |
| Node/Vite → backend        | `http://nginx:80/api/...` | `http://php:80/api/...` |
| Symfony → serwer frontendu | `http://frontend:5173`    | `http://frontend:3000`  |

W produkcyjnym Compose Nginx współdzieli przestrzeń sieciową PHP (`network_mode: service:php`), dlatego adresem HTTP backendu jest `php:80`. Nie kierujemy HTTP do portu FPM 9000. Backend i frontend korzystają ze wspólnej sieci Compose; usługi komunikują się nazwami, nie opublikowanymi portami hosta.

React może używać np. `fetch('/api/attribute-types', { headers: { Authorization: 'Bearer …' } })`. Proxy zachowuje prefiks `/api`, query string, statusy, body, Authorization i cookies. Ruch przeglądarkowy pozostaje w jednej domenie, więc ten przepływ nie wymaga dodatkowego CORS. W kontenerze PHP dostępne są `FRONTEND_INTERNAL_URL` i `FRONTEND_PUBLIC_URL`, przygotowane do użycia w przyszłych usługach Symfony. Pierwszy służy wywołaniom serwerowym, drugi adresom przeznaczonym dla użytkownika. Sam backend nie może wywołać kodu React działającego w przeglądarce — aktualizacje interfejsu wymagają żądań klienta lub późniejszego kanału SSE/WebSocket.

`API_PROXY_TARGET` jest ustawieniem serwerowym i nie trafia do bundla React. Compose ustawia go automatycznie. Poza Dockerem skopiuj `front/.env.example` do `front/.env.local`, jeśli port backendu jest inny niż 8080. Parametry Dockera, takie jak `FRONTEND_PORT`, ustawiaj w środowisku lub głównym pliku `.env.local` przekazanym Compose przez `--env-file`; plik `front/.env.local` jest czytany przez Vite, nie przez Compose z katalogu repozytorium.

### Obraz produkcyjny na Node

```bash
docker compose -f docker-compose.prod.yaml up -d --build frontend
```

Ta konfiguracja wymaga zmiennych i sekretów backendu już używanych przez `docker-compose.prod.yaml`. `PROD_FRONTEND_PORT` domyślnie wynosi 8082. `PROD_FRONTEND_PUBLIC_URL` ustaw na publiczny adres aplikacji (domyślnie `http://localhost:8082`); przy zmianie portu lub domeny zmień również ten adres. Publikowany port jest przypięty do `127.0.0.1` i może być udostępniony przez zewnętrzny reverse proxy z TLS.

Dockerfile ma etapy `development`, `build`, `production-dependencies` i `production`. Finalny obraz zawiera zbudowane `dist/`, produkcyjne zależności i serwer Node/Fastify — bez źródeł React, Vite ani narzędzi testowych. Serwer obsługuje SPA, statyczne zasoby, proxy API, `/healthz`, cache plików z hashem i zamknięcie po SIGTERM. Kontener produkcyjny używa systemu plików tylko do odczytu i nie wymaga uprawnień root.

Samodzielny start buildu bez Dockera:

```bash
npm run build
API_PROXY_TARGET=http://127.0.0.1:8080 npm start
```

Node nasłuchuje wtedy na porcie 3000 (`PORT` i `HOST` są konfigurowalne). `npm run preview` pozostaje narzędziem lokalnej inspekcji buildu; wdrożenie kontenerowe uruchamia `npm start`/serwer Node, a nie serwer Vite.

### Testy obrazów

Z katalogu `front/`:

```bash
docker build --target production -t catalogify-frontend:prod .
docker build --target development -t catalogify-frontend:dev .
npm run test:docker
```

Test tworzy izolowaną sieć i tymczasowy backend kontraktowy. Sprawdza oba kontenery, proxy JSON/JWT, statusy API, komunikację zwrotną backend → frontend i użytkownika procesu. Usuwa wyłącznie utworzone przez siebie kontenery oraz sieć. Test nie uruchamia istniejących baz danych ani nie zapisuje rekordów w Symfony. Dodatkowe testy HTTP serwera Node są częścią `npm test`; CI buduje oba obrazy i wykonuje test Docker.
