# Передача контекста: BMW M5 G90 для RAGE:MP

Дата: 28 ноября 2026 года
Рабочий каталог: `C:\servGTA5`

## Цель

Подготовить BMW M5 G90 2025 для локального тестирования на GTA 5 RP-сервере RAGE:MP. За основу взята предоставленная пользователем модель из `C:\скрины Патрики\2025-bmw-m5-g90\source\2025-bmw-m5-sedan`. Рабочие файлы моделей следует хранить в `modelavto`.

## Что сделано

- Собран YFT-фрагмент автомобиля: [`modelavto/bmw_m5_g90_yft_build/stream/gen8/bmwm5g90.yft`](../modelavto/bmw_m5_g90_yft_build/stream/gen8/bmwm5g90.yft).
- Обновлён локальный DLC-пакет RAGE:MP: [`server/client_packages/game_resources/dlcpacks/bmwm5g90/dlc.rpf`](../server/client_packages/game_resources/dlcpacks/bmwm5g90/dlc.rpf).
- В исходном салоне отделён руль и привязан к стандартной кости GTA `steeringwheel`. Сцена сборки: [`modelavto/bmw_m5_g90_yft_build/bmwm5g90_fragment.blend`](../modelavto/bmw_m5_g90_yft_build/bmwm5g90_fragment.blend).
- Проверка YFT выявила 18 костей, 11 physics-групп, 4 wheel drawables, 6 panel drawables, один skinned drawable руля, 29 встроенных текстур и 34 geometry entries.
- Существующие в исходнике интерьер и emissive-текстуры экранов сохранены. Изображения на 3D-экранах статичны; живые показания выводятся отдельным CEF-слоем.
- Топливо хранится в процентах для приборной панели, но заправка рассчитывается в модельных литрах. По E с водительского места и выключенным двигателем открывается CEF; цена — 300 ₽/л, оплата наличными или с банковского счёта. Сервер проверяет владельца аккаунта, машину, станцию, бак и запас.
- Все 24 стандартные АЗС доступны как отдельные бизнесы за 2 000 000 ₽; каждая начинает с 7 000 л и вмещает до 10 000 л. Данные и резервированные поставки хранятся отдельно в `gas-stations.json`. Продажи облагаются налогом 10%.
- Владелец оформляет поставку 1 000 л за 5 000 ₽ и резервирует 10 000 ₽ водителю. Дальнобойщик нанимается через телефон, принимает рейс на базе, доставляет груз к отмеченной АЗС и получает выплату только после серверной проверки.
- Основной спидометр обновлён по первому референсу; показывает текущую скорость, пробег с десятыми километра, загрязнение и состояние двигателя. Уровень топлива показан участком по дуге спидометра.
- Пробег и грязь сохраняются по моделям Blista/BMW в аккаунте. Грязь растёт на 1 уровень за километр и сбрасывается за 500 ₽ на стандартных автомойках GTA V по E при выключенном двигателе.
- Сохранена CEF-приборка с передачей и оборотами; настроены сигналы поворота и аварийка.
- Административная команда для тестового спавна: `/bmwm5g90`.

## Основные файлы

- Экспортёр и проверка: [`modelavto/export_downloaded_bmw_yft.py`](../modelavto/export_downloaded_bmw_yft.py), [`modelavto/verify_bmw_m5_yft.py`](../modelavto/verify_bmw_m5_yft.py).
- Инструкции по сборке: [`modelavto/BMW_M5_G90_RAGE_MP_BUILD.txt`](../modelavto/BMW_M5_G90_RAGE_MP_BUILD.txt).
- Серверная логика: [`server/resources/ragerp/index.js`](../server/resources/ragerp/index.js), [`server/resources/ragerp/vehicle_fuel.js`](../server/resources/ragerp/vehicle_fuel.js), [`server/resources/ragerp/gas_stations.js`](../server/resources/ragerp/gas_stations.js).
- Клиент и CEF: [`server/client_packages/ragerp/index.js`](../server/client_packages/ragerp/index.js), [`server/client_packages/ragerp/dashboard/`](../server/client_packages/ragerp/dashboard/), [`server/client_packages/ragerp/refuel/`](../server/client_packages/ragerp/refuel/).
- Тесты: [`tests/vehicle_fuel.test.js`](../tests/vehicle_fuel.test.js), [`tests/gas_stations.test.js`](../tests/gas_stations.test.js).
- Документация приборки: [`docs/BMW_M5_G90_Dashboard.md`](BMW_M5_G90_Dashboard.md).

## Проверки и ограничения

- YFT прошёл Blender/Sollumz round-trip; упакованный ресурс из DLC восстановлен и разобран для проверки.
- Изменения АЗС и дальнобойщика ещё не проходили Node.js-тесты и проверку синтаксиса: Node.js/npm отсутствуют в текущей среде. После доступности Node запустить `node --test tests/vehicle_fuel.test.js tests/gas_stations.test.js tests/businesses.test.js tests/courier.test.js`.
- Сервер и игровой RAGE:MP-клиент для этих изменений не запускались. Не подтверждены фактическое отображение CEF, спавн рабочего бензовоза, координаты базы, движение на бензовозе, доставка груза и выплаты в игре.
- При посадке в стартовый автомобиль клиент показывал `Invalid native` для RPM и передачи (`0xE7B12B54`, `0xB4F4E566`). В dashboard отключён raw `mp.game.invoke` fallback для этих двух значений; если RAGE:MP wrapper недоступен, используются безопасные значения и разовое предупреждение. Поведение после переподключения клиента ещё нужно проверить.
- YFT содержит один high-detail LOD. Наличие костей и панелей в модели не доказывает, что игровая анимация уже работает.
- Координаты АЗС и базы, а также рабочий транспорт требуют проверки в клиенте.
- Production/VPS не запускался и не менялся. Реализация предназначена для RAGE:MP; FiveM не настраивался.

## Рекомендуемое продолжение

1. Использовать локальный или staging-сервер RAGE:MP, не production.
2. Загрузить обновлённый DLC и проверить команду `/bmwm5g90` с аккаунта администратора.
3. Проверить модель, коллизии, колёса, руль, все панели, приборку, сигналы и заправку в игре.
4. Исправлять только подтверждённые проблемы; при необходимости отдельно согласовать значения расхода и цены топлива.

## Стартовый текст для следующего чата

> Продолжай работу над BMW M5 G90 2025 для RAGE:MP в `C:\servGTA5`. Сначала прочитай `docs/BMW_M5_G90_Handoff.md`, `docs/BMW_M5_G90_Dashboard.md` и `modelavto/BMW_M5_G90_RAGE_MP_BUILD.txt`. Готовые YFT и DLC находятся в `modelavto/bmw_m5_g90_yft_build/stream/gen8/bmwm5g90.yft` и `server/client_packages/game_resources/dlcpacks/bmwm5g90/dlc.rpf`. Сборка и unit-тесты прошли, но RAGE:MP-клиент и сервер ещё не запускались: фактические игровые анимации, DLC, сигналы и заправку нужно проверить локально. Не затрагивай production/VPS без явного разрешения и не смешивай API RAGE:MP с FiveM.
