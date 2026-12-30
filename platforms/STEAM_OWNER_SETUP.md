# META GAMES → Steam: разовая настройка владельца

Короткий чек-лист для `mpaykin1`. После этих шагов пуш в `main` сам собирает Windows-папку и, если секреты уже лежат в GitHub, заливает билд в Steam beta.

## 1. Steamworks

1. Зарегистрироваться на [partner.steamgames.com](https://partner.steamgames.com/), пройти проверку личности (KYC), указать налоговые и банковские данные.
2. Оплатить Steam Direct **$100** за приложение META GAMES.
3. Создать приложение и запомнить **AppID**.
4. Создать Windows depot и запомнить **DepotID**.
5. В Steamworks → Builds создать ветку **`beta`** (закрытая тестовая).
6. Launch option: `META GAMES.exe`, рабочая папка — корень depot.

## 2. Аккаунт сборщика и `steamcmd`

1. Создать отдельный Steam-аккаунт сборщика с правами **Edit App Metadata** и **Publish App Changes To Steam**.
2. Один раз войти этим аккаунтом в `steamcmd` на своём компьютере, подтвердить Steam Guard.
3. Забрать файл `config.vdf` (логин-токен, не пароль магазина) и сохранить его целиком.
4. Создать Publisher Web API key в Steamworks и узнать свой **SteamID64** — он нужен, чтобы публичный `default` подтверждался кнопкой в мобильном приложении Steam.

## 3. GitHub Secrets в `mpaykin1/meta6`

Settings → Secrets and variables → Actions:

| Secret | Что положить |
| --- | --- |
| `STEAM_APP_ID` | AppID приложения |
| `STEAM_DEPOT_ID` | DepotID Windows |
| `STEAM_USERNAME` | логин аккаунта сборщика |
| `STEAM_PASSWORD` | пароль сборщика, если `steamcmd` его ещё просит |
| `STEAM_CONFIG_VDF` | содержимое `config.vdf` или его Base64 |
| `STEAM_PUBLISHER_WEB_API_KEY` | Publisher Web API key |
| `STEAM_CONFIRM_STEAMID` | SteamID64 владельца, который жмёт Confirm |
| `STEAM_PROMOTE_PUBLIC` | `true`, если после beta нужно сразу запросить выход в `default` |

Пока секретов нет, GitHub Actions всё равно собирает и проверяет Windows-пакет, а шаг выгрузки в Steam пропускается.

## 4. Что происходит само

1. PR и пуш в `main` собирают распакованную папку `win-unpacked` (не portable `.exe`).
2. Если секреты есть, `steamcmd` заливает depot и ставит билд на ветку `beta`.
3. Если включён `STEAM_PROMOTE_PUBLIC` или ручной запуск с галочкой promote, Action вызывает `ISteamApps/SetAppBuildLive/v2` с `betakey=public`.
4. Владельцу приходит пуш в Steam на телефоне: одна кнопка **Confirm**. После этого Steam обновляет приложение у игроков.

`appId` оболочки остаётся `com.mpaykin.metagames`, адрес сохранений — `app://meta-games`. Эти значения не менять.
