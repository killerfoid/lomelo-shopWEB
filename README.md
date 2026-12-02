# lomeloShop WebApp

Полнофункциональный Telegram WebApp для магазина аккаунтов.

## 🎯 Возможности

### Главная страница
- Навигация по разделам
- Быстрый доступ к магазину, профилю, информации
- Контакт поддержки

### Магазин
- Каталог товаров
- Просмотр категорий
- Оформление заказа

### Профиль
- Информация о пользователе
- Текущий баланс
- История покупок
- Пополнение баланса

### Информация
- Правила использования
- Политика возврата
- Конфиденциальность
- FAQ

### Оплата
Поддерживает 3 способа оплаты:

#### ⭐ Telegram Stars
- Создает инвойс через Telegram Bot API
- Мгновенная оплата через Telegram
- Автоматическое подтверждение

#### 💸 @send (CryptoBot)
- Создает инвойс через CryptoBot API
- Оплата в USDT
- Автоматическая проверка платежа

#### 💳 СБП (Т-Банк)
- Перевод по номеру телефона: +7 953 432-65-84
- Банк: Т-Банк
- Примеры комментариев: за такси, на кофе, долг, подарок
- Кнопка "Я оплатил" отправляет уведомление админу

## 📁 Структура файлов

```
payment_page/
├── index.html      # HTML структура (все страницы)
├── style.css       # Стили (темная тема, градиенты)
├── script.js       # Логика (навигация, оплата, API)
└── README.md       # Документация
```

## 🚀 Развертывание на GitHub Pages

1. Создайте репозиторий на GitHub
2. Загрузите файлы в КОРЕНЬ репозитория:
   - index.html
   - style.css
   - script.js

3. Настройте GitHub Pages:
   - Settings → Pages
   - Source: Deploy from a branch
   - Branch: main / (root)
   - Save

4. Получите URL: `https://username.github.io/repo-name/`

5. Обновите URL в боте (`payment_webapp.py`):
```python
PAYMENT_WEBAPP_URL = "https://killerfoid.github.io/lomelo-shopARTEM/"
```

## 🔗 Интеграция с ботом

### В handlers/products.py

Используйте функцию из `payment_webapp.py`:

```python
from payment_webapp import payment_keyboard_with_webapp

@router.callback_query(F.data.startswith("product_"))
async def show_product(call: CallbackQuery):
    product_id = int(call.data.split("_")[1])
    # ... код получения товара ...
    
    keyboard = payment_keyboard_with_webapp(
        product_id=product_id,
        user_id=call.from_user.id,
        category_id=product['category_id'],
        cart_count=0
    )
```

### Обработка данных от WebApp

Добавьте в `bot.py`:

```python
@router.message(F.web_app_data)
async def handle_webapp_data(message: Message):
    import json
    data = json.loads(message.web_app_data.data)
    
    action = data.get('action')
    
    if action == 'create_stars_invoice':
        # Создать инвойс Stars
        await bot.send_invoice(...)
        
    elif action == 'create_send_invoice':
        # Создать инвойс @send
        invoice = await create_send_invoice(...)
        
    elif action == 'sbp_payment_notification':
        # Уведомить админа о СБП переводе
        await notify_admin_sbp_payment(...)
```

## � Дизайн

- **Цветовая схема**: Темная тема с фиолетово-розовым градиентом
- **Анимации**: Плавные переходы между страницами
- **Адаптивность**: Оптимизирован для мобильных устройств
- **UX**: Интуитивная навигация, понятные иконки

## ⚙️ Параметры URL

WebApp принимает следующие параметры:

```
?product_id=48&user_id=123&product=Товар&desc=Описание&price=49&methods=stars,send,card
```

- `product_id` - ID товара в базе
- `user_id` - Telegram ID пользователя
- `product` - Название товара
- `desc` - Описание товара
- `price` - Цена в рублях
- `methods` - Доступные методы оплаты (через запятую)

## 🔒 Безопасность

- Все данные передаются через Telegram WebApp API
- Проверка подлинности через `initData`
- Защита от CSRF через Telegram подпись
- Нет прямого хранения токенов на клиенте

## 📱 Telegram WebApp API

Используемые методы:

- `tg.ready()` - Инициализация
- `tg.expand()` - Развернуть на весь экран
- `tg.sendData()` - Отправить данные боту
- `tg.close()` - Закрыть WebApp
- `tg.showAlert()` - Показать алерт
- `tg.showPopup()` - Показать popup
- `tg.enableClosingConfirmation()` - Подтверждение закрытия

## 🐛 Отладка

Для тестирования без Telegram:

1. Откройте `index.html` в браузере
2. WebApp будет работать в fallback режиме
3. Проверьте консоль на ошибки

## 📞 Контакты

- Telegram: [@lomeloshop](https://t.me/lomeloshop)
- Поддержка: Встроенная в WebApp

---

**Версия**: 1.0
**Дата**: 2026-12-01
