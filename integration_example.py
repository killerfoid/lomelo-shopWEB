"""
Пример интеграции HTML страницы оплаты в бота
Добавьте этот код в handlers/products.py
"""

from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo, Message
from aiogram import F, Router
import json

# URL вашей HTML страницы (замените на свой)
PAYMENT_WEBAPP_URL = "https://killerfoid.github.io/lomelo-shopARTEM/"

# ═══════════════════════════════════════════════════════════════
# 1. КЛАВИАТУРА С WEBAPP КНОПКОЙ
# ═══════════════════════════════════════════════════════════════

def product_card_with_webapp_kb(product_id: int, product_name: str, price: float, 
                                 user_id: int, cart_count: int = 0) -> InlineKeyboardMarkup:
    """
    Клавиатура товара с кнопкой WebApp для оплаты.
    """
    # Формируем URL с параметрами
    webapp_url = (
        f"{PAYMENT_WEBAPP_URL}"
        f"?product={product_name}"
        f"&price={price}"
        f"&product_id={product_id}"
        f"&user_id={user_id}"
    )
    
    buttons = [
        [InlineKeyboardButton(
            text="💳 Оплатить через сайт",
            web_app=WebAppInfo(url=webapp_url)
        )],
        [InlineKeyboardButton(
            text="💰 Оплатить с баланса",
            callback_data=f"buy_with_balance_{product_id}"
        )],
        [InlineKeyboardButton(
            text="⭐ Оплатить Stars",
            callback_data=f"buy_{product_id}"
        )],
    ]
    
    # Добавляем кнопку корзины если есть товары
    if cart_count > 0:
        buttons.append([
            InlineKeyboardButton(
                text=f"🛒 Корзина ({cart_count})",
                callback_data="view_cart"
            )
        ])
    
    buttons.append([
        InlineKeyboardButton(text="⬅️ Назад", callback_data="back_to_category")
    ])
    
    return InlineKeyboardMarkup(inline_keyboard=buttons)


# ═══════════════════════════════════════════════════════════════
# 2. ОБРАБОТЧИК ДАННЫХ ОТ WEBAPP
# ═══════════════════════════════════════════════════════════════

@router.message(F.web_app_data)
async def handle_webapp_payment(message: Message):
    """
    Обрабатывает данные, полученные от WebApp.
    """
    try:
        # Парсим данные
        data = json.loads(message.web_app_data.data)
        
        action = data.get('action')
        user_id = data.get('user_id')
        product_id = data.get('product_id')
        amount = data.get('amount')
        method = data.get('method')
        
        # Проверяем валидность
        if user_id != message.from_user.id:
            await message.answer("❌ Ошибка: неверный пользователь")
            return
        
        product = db.get_product(product_id)
        if not product:
            await message.answer("❌ Товар не найден")
            return
        
        # Обрабатываем в зависимости от метода
        if action == 'pay_stars':
            await handle_stars_payment_from_webapp(message, product, amount)
        
        elif action == 'pay_card':
            await handle_card_payment_from_webapp(message, product, amount)
        
        elif action == 'pay_send':
            await handle_send_payment_from_webapp(message, product, amount)
        
        else:
            await message.answer("❌ Неизвестный метод оплаты")
    
    except Exception as e:
        print(f"Ошибка обработки WebApp данных: {e}")
        await message.answer("❌ Произошла ошибка. Попробуйте снова.")


# ═══════════════════════════════════════════════════════════════
# 3. ОБРАБОТЧИКИ КОНКРЕТНЫХ МЕТОДОВ ОПЛАТЫ
# ═══════════════════════════════════════════════════════════════

async def handle_stars_payment_from_webapp(message: Message, product, amount: float):
    """Оплата Stars после выбора в WebApp."""
    from aiogram.types import LabeledPrice
    
    stars_amount = rub_to_stars(amount)
    
    await message.answer_invoice(
        title=product["name"],
        description=product.get("description") or "Telegram аккаунт",
        payload=f"product_{product['id']}",
        provider_token="",  # Пустой для Stars
        currency="XTR",
        prices=[LabeledPrice(label=product["name"], amount=stars_amount)],
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="⭐ Оплатить", pay=True)]
        ])
    )


async def handle_card_payment_from_webapp(message: Message, product, amount: float):
    """Оплата картой после выбора в WebApp."""
    card_number = db.get_setting("card_number", "Не указан")
    card_holder = db.get_setting("card_holder", "")
    
    text = (
        f"💳 <b>Оплата банковской картой</b>\n\n"
        f"📦 Товар: {product['name']}\n"
        f"💰 Сумма: <b>{amount:.0f}₽</b>\n\n"
        f"<b>Реквизиты для оплаты:</b>\n"
        f"💳 Номер карты: <code>{card_number}</code>\n"
    )
    
    if card_holder:
        text += f"👤 Получатель: {card_holder}\n"
    
    text += (
        f"\n⚠️ После оплаты отправьте скриншот чека в поддержку:\n"
        f"👉 @support_username"
    )
    
    await message.answer(
        text,
        parse_mode="HTML",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="💬 Написать в поддержку", url="https://t.me/support_username")],
            [InlineKeyboardButton(text="🏠 Главное меню", callback_data="back_main")]
        ])
    )


async def handle_send_payment_from_webapp(message: Message, product, amount: float):
    """Оплата через @send после выбора в WebApp."""
    send_username = db.get_setting("send_username", "@send")
    
    text = (
        f"💸 <b>Оплата через @send</b>\n\n"
        f"📦 Товар: {product['name']}\n"
        f"💰 Сумма: <b>{amount:.0f}₽</b>\n\n"
        f"<b>Инструкция:</b>\n"
        f"1. Откройте бота @send\n"
        f"2. Переведите <b>{amount:.0f}₽</b> на кошелек:\n"
        f"   <code>{send_username}</code>\n"
        f"3. После оплаты отправьте скриншот в поддержку\n\n"
        f"⚠️ Поддержка: @support_username"
    )
    
    await message.answer(
        text,
        parse_mode="HTML",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=[
            [InlineKeyboardButton(text="💸 Открыть @send", url="https://t.me/send")],
            [InlineKeyboardButton(text="💬 Поддержка", url="https://t.me/support_username")],
            [InlineKeyboardButton(text="🏠 Главное меню", callback_data="back_main")]
        ])
    )


# ═══════════════════════════════════════════════════════════════
# 4. ПРИМЕР ИСПОЛЬЗОВАНИЯ В show_product
# ═══════════════════════════════════════════════════════════════

@router.callback_query(F.data.startswith("product_"))
async def show_product_with_webapp(call: CallbackQuery):
    """Показывает товар с кнопкой WebApp оплаты."""
    product_id = int(call.data.split("_")[1])
    product = db.get_product(product_id)
    
    if not product:
        await call.answer("❌ Товар не найден.", show_alert=True)
        return
    
    await call.answer()
    cart_count = db.get_cart_count(call.from_user.id)
    
    # Формируем текст
    text = (
        f"📦 <b>{product['name']}</b>\n\n"
        f"💰 Цена: <b>{product['price']:.0f}₽</b>\n"
        f"🛡 Гарантия: {product['guarantee']}\n\n"
    )
    
    if product.get('description'):
        text += f"📝 {product['description']}\n\n"
    
    text += "Выберите способ оплаты:"
    
    # Используем клавиатуру с WebApp
    keyboard = product_card_with_webapp_kb(
        product_id=product_id,
        product_name=product['name'],
        price=product['price'],
        user_id=call.from_user.id,
        cart_count=cart_count
    )
    
    try:
        await call.message.edit_text(
            text,
            parse_mode="HTML",
            reply_markup=keyboard
        )
    except Exception:
        await call.message.answer(
            text,
            parse_mode="HTML",
            reply_markup=keyboard
        )


# ═══════════════════════════════════════════════════════════════
# ИНСТРУКЦИЯ ПО УСТАНОВКЕ:
# ═══════════════════════════════════════════════════════════════
"""
1. Загрузите папку payment_page на хостинг (GitHub Pages, Vercel, Netlify)

2. Получите URL и замените PAYMENT_WEBAPP_URL в начале файла

3. Добавьте обработчик в bot.py:
   router.include_router(router)  # где router из этого файла

4. Замените username поддержки на свой

5. Готово! Теперь при нажатии "Оплатить через сайт" откроется
   красивая HTML страница внутри Telegram
"""
