// ═══════════════════════════════════════════════════════════
// ИНИЦИАЛИЗАЦИЯ TELEGRAM WEB APP
// ═══════════════════════════════════════════════════════════

let tg = window.Telegram?.WebApp;
let currentPage = 'home';
let selectedPaymentMethod = null;
let currentProduct = null;
let sbpData = {};
let uploadedFile = null;

// URL API сервера (замените на ваш реальный URL после деплоя)
const API_URL = 'http://localhost:8080';  // Локально для теста
// const API_URL = 'https://ваш-домен.com';  // В продакшене

// Инициализация при загрузке
document.addEventListener('DOMContentLoaded', () => {
    if (tg) {
        tg.ready();
        tg.expand();
        tg.enableClosingConfirmation();
        
        // Получаем параметры из URL
        const urlParams = new URLSearchParams(window.location.search);
        const productId = urlParams.get('product_id');
        const userId = urlParams.get('user_id');
        
        // Если есть product_id, открываем страницу оплаты
        if (productId && userId) {
            currentProduct = {
                id: productId,
                name: urlParams.get('product') || 'Telegram аккаунт',
                desc: urlParams.get('desc') || 'Гарантия на момент покупки',
                price: parseFloat(urlParams.get('price')) || 0,
                userId: userId,
                methods: (urlParams.get('methods') || 'stars,send,card').split(',')
            };
            
            loadPaymentPage();
            navigateTo('payment');
        } else {
            loadProfileData();
            loadShopProducts();  // Загружаем товары
        }
    }
});

// ═══════════════════════════════════════════════════════════
// НАВИГАЦИЯ
// ═══════════════════════════════════════════════════════════

function navigateTo(page) {
    // Скрываем все страницы
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    
    // Показываем нужную
    document.getElementById(page + 'Page').classList.add('active');
    currentPage = page;
    
    // Загружаем методы если открываем страницу пополнения
    if (page === 'topup') {
        loadTopupMethods();
    }
    
    // Прокручиваем вверх
    window.scrollTo(0, 0);
}

// ═══════════════════════════════════════════════════════════
// ПРОФИЛЬ
// ═══════════════════════════════════════════════════════════

function loadProfileData() {
    if (tg && tg.initDataUnsafe.user) {
        const user = tg.initDataUnsafe.user;
        const firstName = user.first_name || '';
        const lastName = user.last_name || '';
        const username = user.username || 'username';
        const userId = user.id;
        
        document.getElementById('userName').textContent = firstName + (lastName ? ' ' + lastName : '');
        document.getElementById('userId').textContent = 'ID: ' + userId;
        document.getElementById('userUsername').textContent = '@' + username;
        
        // Загружаем аватарку
        if (user.photo_url) {
            const avatar = document.getElementById('userAvatar');
            avatar.src = user.photo_url;
            avatar.style.display = 'block';
            document.getElementById('avatarPlaceholder').style.display = 'none';
        }
        
        // Обновляем реферальную ссылку
        document.getElementById('refLink').textContent = `https://t.me/lomeloShopsBot?start=ref${userId}`;
    }
    
    // Загружаем данные профиля из бота
    sendDataToBot({action: 'get_profile_data'});
}

function topUpBalance() {
    navigateTo('topup');
}

// ═══════════════════════════════════════════════════════════
// РЕФЕРАЛЬНАЯ СИСТЕМА
// ═══════════════════════════════════════════════════════════

function getReferralLink() {
    if (tg && tg.initDataUnsafe.user) {
        return `https://t.me/lomeloShopsBot?start=ref${tg.initDataUnsafe.user.id}`;
    }
    return 'https://t.me/lomeloShopsBot?start=ref123456';
}

function toggleTooltip() {
    const tooltip = document.getElementById('refTooltip');
    tooltip.classList.toggle('show');
}

// ═══════════════════════════════════════════════════════════
// АККОРДЕОН
// ═══════════════════════════════════════════════════════════

function toggleAccordion(button) {
    const content = button.nextElementSibling;
    const isActive = button.classList.contains('active');
    
    // Закрываем все аккордеоны
    document.querySelectorAll('.accordion-btn').forEach(btn => {
        btn.classList.remove('active');
        const c = btn.nextElementSibling;
        if (c && c.classList.contains('accordion-content')) {
            c.classList.remove('show');
        }
    });
    
    // Открываем текущий, если он был закрыт
    if (!isActive && content) {
        button.classList.add('active');
        content.classList.add('show');
    }
}

function openExternal(url) {
    if (tg) {
        tg.openLink(url);
    } else {
        window.open(url, '_blank');
    }
}

// Алиас для открытия Telegram ссылок
function openTelegramLink(url) {
    openExternal(url);
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА
// ═══════════════════════════════════════════════════════════

function loadPaymentPage() {
    if (!currentProduct) return;
    
    document.getElementById('payProductName').textContent = currentProduct.name;
    document.getElementById('payProductDesc').textContent = currentProduct.desc;
    document.getElementById('payTotalPrice').textContent = currentProduct.price + '₽';
    
    // Скрываем недоступные методы оплаты на основе доступных методов
    document.querySelectorAll('.payment-option').forEach(option => {
        const method = option.dataset.method;
        if (currentProduct.methods && currentProduct.methods.includes(method)) {
            option.style.display = 'flex';
        } else {
            option.style.display = 'none';
        }
    });
}

function selectPaymentMethod(method) {
    selectedPaymentMethod = method;
    
    // Снимаем выделение
    document.querySelectorAll('.payment-option').forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Выделяем выбранный
    document.querySelector(`[data-method="${method}"]`).classList.add('selected');
    
    // Активируем кнопку
    const btn = document.getElementById('payBtn');
    btn.disabled = false;
    btn.textContent = 'Оплатить ' + currentProduct.price + '₽';
}

async function processPayment() {
    if (!selectedPaymentMethod || !currentProduct) return;
    
    switch (selectedPaymentMethod) {
        case 'stars':
            await payWithStars();
            break;
        case 'send':
            await payWithSend();
            break;
        case 'card':
            showSbpModal();
            break;
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА STARS
// ═══════════════════════════════════════════════════════════

async function payWithStars() {
    showLoader();
    
    try {
        // Отправляем запрос боту на создание заявки Stars
        if (tg) {
            const invoiceData = {
                action: 'create_stars_invoice',
                product_id: currentProduct.id,
                user_id: currentProduct.userId,
                amount: currentProduct.price
            };
            
            tg.sendData(JSON.stringify(invoiceData));
            
            setTimeout(() => {
                hideLoader();
                showSuccess('Заявка создана! Проверьте бота');
                setTimeout(() => tg.close(), 2000);
            }, 1000);
        }
    } catch (error) {
        hideLoader();
        if (tg) {
            tg.showAlert('Ошибка создания заявки: ' + error.message);
        }
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА @SEND (CRYPTOBOT)
// ═══════════════════════════════════════════════════════════

async function payWithSend() {
    showLoader();
    
    try {
        const invoiceData = {
            action: 'create_send_invoice',
            product_id: currentProduct.id,
            user_id: currentProduct.userId,
            amount: currentProduct.price
        };
        
        if (tg) {
            tg.sendData(JSON.stringify(invoiceData));
            
            setTimeout(() => {
                hideLoader();
                showSuccess('Заявка создана! Проверьте бот');
                setTimeout(() => tg.close(), 2000);
            }, 1000);
        }
    } catch (error) {
        hideLoader();
        if (tg) {
            tg.showAlert('Ошибка: ' + error.message);
        }
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА СБП
// ═══════════════════════════════════════════════════════════

function showSbpModal() {
    document.getElementById('sbpAmount').textContent = currentProduct.price + '₽';
    openModal('sbpModal');
}

function sbpNext() {
    const userName = document.getElementById('sbpUserName').value.trim();
    const bank = document.querySelector('input[name="bank"]:checked').value;
    const comment = document.getElementById('sbpComment').value;
    
    if (!userName) {
        if (tg) {
            tg.showAlert('Укажите ваше имя');
        } else {
            alert('Укажите ваше имя');
        }
        return;
    }
    
    if (!comment) {
        if (tg) {
            tg.showAlert('Выберите комментарий');
        } else {
            alert('Выберите комментарий');
        }
        return;
    }
    
    // Сохраняем данные
    sbpData = {
        userName: userName,
        bank: bank === 'tbank' ? 'Т-Банк' : 'ВТБ',
        bankValue: bank,
        comment: comment,
        amount: currentProduct.price
    };
    
    // Показываем подтверждение
    document.getElementById('confirmName').textContent = sbpData.userName;
    document.getElementById('confirmBank').textContent = sbpData.bank + ' (+7 953 432-65-84)';
    document.getElementById('confirmComment').textContent = sbpData.comment;
    document.getElementById('confirmAmount').textContent = sbpData.amount + '₽';
    
    closeModal('sbpModal');
    openModal('sbpReceiptModal');
}

function sbpBack() {
    closeModal('sbpReceiptModal');
    openModal('sbpModal');
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Проверка типа файла
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
        if (tg) {
            tg.showAlert('Выберите JPG, PNG или PDF файл');
        } else {
            alert('Выберите JPG, PNG или PDF файл');
        }
        return;
    }
    
    // Проверка размера (макс 10MB)
    if (file.size > 10 * 1024 * 1024) {
        if (tg) {
            tg.showAlert('Файл слишком большой. Максимум 10MB');
        } else {
            alert('Файл слишком большой. Максимум 10MB');
        }
        return;
    }
    
    uploadedFile = file;
    
    // Показываем превью
    document.getElementById('uploadArea').style.display = 'none';
    document.getElementById('filePreview').style.display = 'block';
    document.getElementById('fileName').textContent = file.name;
    document.getElementById('sbpConfirmBtn').disabled = false;
}

function confirmSbpPayment() {
    if (!uploadedFile) {
        if (tg) {
            tg.showAlert('Загрузите чек об оплате');
        } else {
            alert('Загрузите чек об оплате');
        }
        return;
    }
    
    closeModal('sbpReceiptModal');
    showLoader();
    
    // Конвертируем файл в base64
    const reader = new FileReader();
    reader.onload = function(e) {
        const base64 = e.target.result;
        
        // Отправляем данные боту
        const paymentData = {
            action: 'sbp_payment_with_receipt',
            product_id: currentProduct.id,
            user_id: currentProduct.userId,
            amount: currentProduct.price,
            userName: sbpData.userName,
            bank: sbpData.bank,
            comment: sbpData.comment,
            receipt: base64,
            fileName: uploadedFile.name
        };
        
        if (tg) {
            tg.sendData(JSON.stringify(paymentData));
        }
        
        setTimeout(() => {
            hideLoader();
            showSuccess('Заявка отправлена! Администратор проверит платёж и чек');
            setTimeout(() => {
                if (tg) tg.close();
            }, 3000);
        }, 1500);
    };
    
    reader.readAsDataURL(uploadedFile);
}

// ═══════════════════════════════════════════════════════════
// МОДАЛЬНЫЕ ОКНА
// ═══════════════════════════════════════════════════════════

function openModal(modalId) {
    document.getElementById(modalId).classList.add('show');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
    
    // Сброс формы при закрытии
    if (modalId === 'sbpModal') {
        navigateTo('home');
    }
    
    if (modalId === 'sbpReceiptModal') {
        // Сброс файла
        uploadedFile = null;
        document.getElementById('uploadArea').style.display = 'block';
        document.getElementById('filePreview').style.display = 'none';
        document.getElementById('sbpConfirmBtn').disabled = true;
        document.getElementById('fileInput').value = '';
    }
}

function closeSuccessModal() {
    closeModal('successModal');
    if (tg) {
        tg.close();
    } else {
        navigateTo('home');
    }
}

function showSuccess(title, message) {
    // Если передан только один аргумент, используем его как сообщение
    if (message === undefined) {
        message = title;
        title = 'Оплата успешна!';
    }
    document.getElementById('successTitle').textContent = title;
    document.getElementById('successMessage').textContent = message;
    openModal('successModal');
}

// ═══════════════════════════════════════════════════════════
// ЛОАДЕР
// ═══════════════════════════════════════════════════════════

function showLoader(text) {
    const loaderText = document.getElementById('loaderText');
    if (text) {
        loaderText.textContent = text;
    } else {
        loaderText.textContent = 'Обработка платежа...';
    }
    document.getElementById('loader').classList.add('show');
}

function hideLoader() {
    document.getElementById('loader').classList.remove('show');
}

// ═══════════════════════════════════════════════════════════
// УТИЛИТЫ
// ═══════════════════════════════════════════════════════════

function copyText(text) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            if (tg) {
                tg.showPopup({
                    title: 'Скопировано!',
                    message: text,
                    buttons: [{type: 'ok'}]
                });
            } else {
                alert('Скопировано: ' + text);
            }
        });
    } else {
        // Fallback для старых браузеров
        const input = document.createElement('input');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        
        if (tg) {
            tg.showAlert('Скопировано: ' + text);
        } else {
            alert('Скопировано: ' + text);
        }
    }
}

// ═══════════════════════════════════════════════════════════
// ОБРАБОТКА ДАННЫХ ОТ БОТА
// ═══════════════════════════════════════════════════════════

if (tg) {
    tg.onEvent('invoice_closed', (data) => {
        if (data.status === 'paid') {
            showSuccess('Оплата успешна! Товар будет доставлен');
        } else if (data.status === 'cancelled') {
            if (tg) tg.showAlert('Оплата отменена');
        }
    });
}


// ═══════════════════════════════════════════════════════════
// ПОДДЕРЖКА
// ═══════════════════════════════════════════════════════════

let currentTickets = [];
let currentTicketId = null;

function switchTab(tab) {
    // Переключаем активную вкладку
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    if (tab === 'create') {
        document.querySelector('.tab-btn:first-child').classList.add('active');
        document.getElementById('createTicket').classList.add('active');
    } else {
        document.querySelector('.tab-btn:last-child').classList.add('active');
        document.getElementById('listTickets').classList.add('active');
        loadTickets();
    }
}

function submitTicket() {
    const subject = document.getElementById('ticketSubject').value.trim();
    const message = document.getElementById('ticketMessage').value.trim();
    
    if (!subject || !message) {
        if (tg) {
            tg.showAlert('Заполните все поля');
        } else {
            alert('Заполните все поля');
        }
        return;
    }
    
    if (message.length < 10) {
        if (tg) {
            tg.showAlert('Описание слишком короткое (минимум 10 символов)');
        } else {
            alert('Описание слишком короткое');
        }
        return;
    }
    
    showLoader('Создание обращения...');
    
    // Отправляем обращение боту
    const ticketData = {
        action: 'create_support_ticket',
        user_id: tg?.initDataUnsafe?.user?.id,
        subject: subject,
        message: message
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(ticketData));
    }
    
    setTimeout(() => {
        hideLoader();
        document.getElementById('ticketSubject').value = '';
        document.getElementById('ticketMessage').value = '';
        showSuccess('Обращение создано!', 'Мы ответим в ближайшее время');
        setTimeout(() => {
            closeSuccessModal();
            switchTab('list');
        }, 2000);
    }, 1000);
}

function loadTickets() {
    // Запрашиваем список обращений у бота
    if (tg) {
        const data = {
            action: 'get_support_tickets',
            user_id: tg.initDataUnsafe.user.id
        };
        // В реальности бот отправит данные через onEvent
        // Пока показываем заглушку
        displayTickets([]);
    }
}

function displayTickets(tickets) {
    const container = document.getElementById('ticketsList');
    
    if (tickets.length === 0) {
        container.innerHTML = '<p class="empty-state">У вас пока нет обращений</p>';
        return;
    }
    
    container.innerHTML = tickets.map(ticket => `
        <div class="ticket-item" onclick="openTicket(${ticket.id})">
            <div class="ticket-item-header">
                <div class="ticket-item-title">${ticket.subject}</div>
                <span class="ticket-status ${ticket.status}">${getStatusText(ticket.status)}</span>
            </div>
            <div class="ticket-item-preview">${ticket.lastMessage}</div>
            <div class="ticket-item-footer">
                <span>Обращение #${ticket.id}</span>
                <span>${ticket.date}</span>
            </div>
        </div>
    `).join('');
}

function getStatusText(status) {
    const texts = {
        'open': 'Открыто',
        'waiting': 'Ожидает ответа',
        'closed': 'Закрыто'
    };
    return texts[status] || status;
}

function openTicket(ticketId) {
    currentTicketId = ticketId;
    
    // Запрашиваем детали обращения
    if (tg) {
        const data = {
            action: 'get_ticket_details',
            user_id: tg.initDataUnsafe.user.id,
            ticket_id: ticketId
        };
        // Бот отправит данные
    }
    
    // Временно показываем заглушку
    document.getElementById('ticketViewId').textContent = ticketId;
    document.getElementById('ticketViewSubject').textContent = 'Загрузка...';
    document.getElementById('ticketViewStatus').className = 'ticket-status open';
    document.getElementById('ticketViewStatus').textContent = 'Открыто';
    
    navigateTo('ticketView');
}

function displayTicketMessages(messages) {
    const container = document.getElementById('ticketMessages');
    
    container.innerHTML = messages.map(msg => `
        <div class="ticket-message ${msg.isAdmin ? 'admin' : 'user'}">
            <div class="ticket-message-header">
                <span class="ticket-message-author">${msg.isAdmin ? '👨‍💼 Поддержка' : '👤 Вы'}</span>
                <span class="ticket-message-time">${msg.time}</span>
            </div>
            <div class="ticket-message-text">${msg.text}</div>
        </div>
    `).join('');
    
    // Прокручиваем вниз
    container.scrollTop = container.scrollHeight;
}

function sendTicketReply() {
    const text = document.getElementById('ticketReplyText').value.trim();
    
    if (!text) {
        if (tg) tg.showAlert('Напишите сообщение');
        return;
    }
    
    showLoader();
    
    // Отправляем ответ
    const data = {
        action: 'reply_to_ticket',
        user_id: tg?.initDataUnsafe?.user?.id,
        ticket_id: currentTicketId,
        message: text
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
    
    setTimeout(() => {
        hideLoader();
        document.getElementById('ticketReplyText').value = '';
        showSuccess('Сообщение отправлено');
    }, 1000);
}

// ═══════════════════════════════════════════════════════════
// ПОПОЛНЕНИЕ БАЛАНСА
// ═══════════════════════════════════════════════════════════

let selectedTopupMethod = null;

function setTopupAmount(amount) {
    document.getElementById('topupAmount').value = amount;
}

function selectTopupMethod(method) {
    selectedTopupMethod = method;
    
    // Снимаем выделение со всех
    document.querySelectorAll('#topupPage .payment-option').forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Выделяем выбранный
    document.querySelector(`#topupPage [data-method="${method}"]`).classList.add('selected');
    
    // Активируем кнопку
    const amount = document.getElementById('topupAmount').value;
    const btn = document.getElementById('topupBtn');
    
    if (amount && parseFloat(amount) > 0) {
        btn.disabled = false;
        btn.textContent = `Пополнить на ${amount}₽`;
    }
}

// Следим за изменением суммы
document.addEventListener('DOMContentLoaded', () => {
    const amountInput = document.getElementById('topupAmount');
    if (amountInput) {
        amountInput.addEventListener('input', function() {
            const amount = parseFloat(this.value);
            const btn = document.getElementById('topupBtn');
            
            if (amount > 0 && selectedTopupMethod) {
                btn.disabled = false;
                btn.textContent = `Пополнить на ${amount}₽`;
            } else {
                btn.disabled = true;
                btn.textContent = selectedTopupMethod ? 'Укажите сумму' : 'Выберите способ оплаты';
            }
        });
    }
});

// ═══════════════════════════════════════════════════════════
// ПОПОЛНЕНИЕ БАЛАНСА - ЗАГРУЗКА ДОСТУПНЫХ МЕТОДОВ
// ═══════════════════════════════════════════════════════════

async function loadTopupMethods() {
    // Загружаем доступные способы оплаты с бота
    try {
        const response = await fetch(`${API_URL}/api/payment-methods`);
        const methods = await response.json();
        
        const container = document.getElementById('topupMethodsList');
        const methodsHTML = [];
        
        // Показываем Stars если включен
        if (methods.pay_stars) {
            methodsHTML.push(`
                <div class="payment-option" onclick="navigateTo('topupStars')">
                    <div class="payment-content">
                        <div class="payment-icon">⭐</div>
                        <div>
                            <div class="payment-name">Telegram Stars</div>
                            <div class="payment-hint">Быстрая оплата</div>
                        </div>
                    </div>
                    <div class="payment-radio">→</div>
                </div>
            `);
        }
        
        // Показываем USDT если включен (раньше был @send)
        if (methods.pay_send) {
            methodsHTML.push(`
                <div class="payment-option" onclick="navigateTo('topupUsdt')">
                    <div class="payment-content">
                        <div class="payment-icon">💸</div>
                        <div>
                            <div class="payment-name">USDT</div>
                            <div class="payment-hint">Криптовалюта</div>
                        </div>
                    </div>
                    <div class="payment-radio">→</div>
                </div>
            `);
        }
        
        // Показываем СБП если включен (раньше было "СБП (ТБАНК, ВТБ)")
        if (methods.pay_card) {
            methodsHTML.push(`
                <div class="payment-option" onclick="navigateTo('topupSbp')">
                    <div class="payment-content">
                        <div class="payment-icon">💳</div>
                        <div>
                            <div class="payment-name">СБП</div>
                            <div class="payment-hint">Система быстрых платежей</div>
                        </div>
                    </div>
                    <div class="payment-radio">→</div>
                </div>
            `);
        }
        
        // Если нет доступных методов
        if (methodsHTML.length === 0) {
            container.innerHTML = '<p style="color: #888; text-align: center; padding: 2rem;">Способы пополнения временно недоступны</p>';
        } else {
            container.innerHTML = '<h3>Выберите способ пополнения</h3>' + methodsHTML.join('');
        }
        
    } catch (error) {
        console.error('Ошибка загрузки методов пополнения:', error);
        document.getElementById('topupMethodsList').innerHTML = '<p style="color: #888; text-align: center; padding: 2rem;">Ошибка загрузки способов оплаты</p>';
    }
}

// ═══════════════════════════════════════════════════════════
// УСТАНОВКА СУММЫ ПОПОЛНЕНИЯ
// ═══════════════════════════════════════════════════════════

function setTopupAmount(method, amount) {
    const inputId = method === 'stars' ? 'topupAmountStars' : 
                    method === 'usdt' ? 'topupAmountUsdt' : 'topupAmountSbp';
    document.getElementById(inputId).value = amount;
}

// ═══════════════════════════════════════════════════════════
// ПОПОЛНЕНИЕ ЧЕРЕЗ STARS
// ═══════════════════════════════════════════════════════════

function processStarsTopup() {
    const amount = parseFloat(document.getElementById('topupAmountStars').value);
    
    if (!amount || amount <= 0) {
        if (tg) tg.showAlert('Укажите сумму');
        return;
    }
    
    if (amount < 1) {
        if (tg) tg.showAlert('Минимальная сумма 1₽');
        return;
    }
    
    if (amount > 100000) {
        if (tg) tg.showAlert('Максимальная сумма 100,000₽');
        return;
    }
    
    showLoader();
    
    const data = {
        action: 'create_stars_topup',
        user_id: tg?.initDataUnsafe?.user?.id,
        amount: amount
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
    
    setTimeout(() => {
        hideLoader();
        showSuccess('Заявка создана! Проверьте бот');
        setTimeout(() => {
            if (tg) tg.close();
        }, 2000);
    }, 1000);
}

// ═══════════════════════════════════════════════════════════
// ПОПОЛНЕНИЕ ЧЕРЕЗ USDT
// ═══════════════════════════════════════════════════════════

function processUsdtTopup() {
    const amount = parseFloat(document.getElementById('topupAmountUsdt').value);
    
    if (!amount || amount <= 0) {
        if (tg) tg.showAlert('Укажите сумму');
        return;
    }
    
    if (amount < 1) {
        if (tg) tg.showAlert('Минимальная сумма 1₽');
        return;
    }
    
    if (amount > 100000) {
        if (tg) tg.showAlert('Максимальная сумма 100,000₽');
        return;
    }
    
    showLoader();
    
    const data = {
        action: 'create_send_topup',
        user_id: tg?.initDataUnsafe?.user?.id,
        amount: amount
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
    
    setTimeout(() => {
        hideLoader();
        showSuccess('Заявка создана! Проверьте бот');
        setTimeout(() => {
            if (tg) tg.close();
        }, 2000);
    }, 1000);
}

// ═══════════════════════════════════════════════════════════
// ПОПОЛНЕНИЕ ЧЕРЕЗ СБП
// ═══════════════════════════════════════════════════════════

let sbpReceiptFile = null;

function handleReceiptUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    sbpReceiptFile = file;
    
    // Показываем превью
    const preview = document.getElementById('receiptPreview');
    const img = document.getElementById('receiptImg');
    const fileName = document.getElementById('receiptFileName');
    
    if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
            img.src = e.target.result;
            img.style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else {
        img.style.display = 'none';
    }
    
    fileName.textContent = '✓ ' + file.name;
    preview.style.display = 'block';
    
    // Активируем кнопку
    updateSbpButton();
}

function updateSbpButton() {
    const amount = parseFloat(document.getElementById('topupAmountSbp').value);
    const comment = document.getElementById('sbpCommentSelect').value;
    const btn = document.getElementById('sbpSubmitBtn');
    
    btn.disabled = !(amount > 0 && comment && sbpReceiptFile);
}

// Слушатели изменений
document.addEventListener('DOMContentLoaded', () => {
    const amountInput = document.getElementById('topupAmountSbp');
    const commentSelect = document.getElementById('sbpCommentSelect');
    
    if (amountInput) {
        amountInput.addEventListener('input', updateSbpButton);
    }
    
    if (commentSelect) {
        commentSelect.addEventListener('change', updateSbpButton);
    }
});

function processSbpTopup() {
    const amount = parseFloat(document.getElementById('topupAmountSbp').value);
    const bank = document.querySelector('input[name="sbpBank"]:checked').value;
    const comment = document.getElementById('sbpCommentSelect').value;
    
    if (!amount || amount <= 0) {
        if (tg) tg.showAlert('Укажите сумму');
        return;
    }
    
    if (!comment) {
        if (tg) tg.showAlert('Выберите комментарий');
        return;
    }
    
    if (!sbpReceiptFile) {
        if (tg) tg.showAlert('Загрузите чек об оплате');
        return;
    }
    
    showLoader();
    
    // Конвертируем файл в base64
    const reader = new FileReader();
    reader.onload = () => {
        const base64 = reader.result.split(',')[1];
        
        const data = {
            action: 'sbp_payment_with_receipt',
            user_id: tg?.initDataUnsafe?.user?.id,
            amount: amount,
            bank: bank === 'tbank' ? 'Т-Банк' : 'ВТБ',
            comment: comment,
            receipt: base64,
            receipt_filename: sbpReceiptFile.name
        };
        
        if (tg) {
            tg.sendData(JSON.stringify(data));
        }
        
        setTimeout(() => {
            hideLoader();
            showSuccess('Заявка создана! Ожидайте проверки администратора');
            setTimeout(() => {
                if (tg) tg.close();
            }, 2000);
        }, 1000);
    };
    
    reader.readAsDataURL(sbpReceiptFile);
}

// Вспомогательная функция для отправки данных боту
function sendDataToBot(data) {
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
}


// ═══════════════════════════════════════════════════════════
// ЗАГРУЗКА ТОВАРОВ ИЗ API
// ═══════════════════════════════════════════════════════════

async function loadShopProducts() {
    try {
        const response = await fetch(`${API_URL}/api/products`);
        const data = await response.json();
        
        if (data.products && data.products.length > 0) {
            renderShopProducts(data.products, data.categories);
        }
    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
        // Если API недоступен, показываем заглушку
        document.querySelector('.product-grid').innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: #888;">
                <p>Товары временно недоступны</p>
                <p style="font-size: 0.875rem;">Попробуйте открыть через бота</p>
            </div>
        `;
    }
}

function renderShopProducts(products, categories) {
    const shopContainer = document.querySelector('#shopPage .product-grid');
    if (!shopContainer) return;
    
    shopContainer.innerHTML = '';
    
    // Группируем товары по категориям
    categories.forEach(category => {
        const categoryProducts = products.filter(p => p.category_id === category.id);
        
        if (categoryProducts.length === 0) return;
        
        // Заголовок категории
        const categoryTitle = document.createElement('div');
        categoryTitle.className = 'category-title';
        categoryTitle.style.cssText = `
            grid-column: 1/-1;
            font-size: 1.25rem;
            font-weight: 600;
            margin-top: 1rem;
            margin-bottom: 0.5rem;
            color: var(--text-color);
        `;
        categoryTitle.textContent = `${category.flag} ${category.name}`;
        shopContainer.appendChild(categoryTitle);
        
        // Товары категории
        categoryProducts.forEach(product => {
            const card = createProductCard(product);
            shopContainer.appendChild(card);
        });
    });
}

function createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.style.cssText = `
        background: rgba(255,255,255,0.03);
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 12px;
        padding: 1rem;
        cursor: pointer;
        transition: all 0.3s ease;
    `;
    
    const stockBadge = product.in_stock 
        ? `<span style="color: #4CAF50;">✓ В наличии: ${product.stock}</span>`
        : `<span style="color: #f44336;">✗ Нет в наличии</span>`;
    
    card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.5rem;">
            <div>
                <div style="font-size: 1.5rem; margin-bottom: 0.25rem;">${product.flag}</div>
                <div style="font-weight: 600; font-size: 1rem;">${product.name}</div>
            </div>
            <div style="font-size: 1.25rem; font-weight: 700; color: #4CAF50;">
                ${product.price}₽
            </div>
        </div>
        <div style="font-size: 0.875rem; color: #888; margin-bottom: 0.75rem;">
            ${product.description || product.guarantee}
        </div>
        <div style="font-size: 0.875rem;">
            ${stockBadge}
        </div>
    `;
    
    if (product.in_stock) {
        card.addEventListener('click', () => openProductModal(product));
        card.addEventListener('mouseenter', () => {
            card.style.borderColor = 'rgba(76, 175, 80, 0.5)';
            card.style.transform = 'translateY(-2px)';
        });
        card.addEventListener('mouseleave', () => {
            card.style.borderColor = 'rgba(255,255,255,0.1)';
            card.style.transform = 'translateY(0)';
        });
    } else {
        card.style.opacity = '0.6';
        card.style.cursor = 'not-allowed';
    }
    
    return card;
}

function openProductModal(product) {
    // Создаём модальное окно для товара
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.9);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
        padding: 1rem;
    `;
    
    modal.innerHTML = `
        <div style="background: linear-gradient(135deg, rgba(30,30,40,0.98), rgba(20,20,30,0.98));
                    border: 1px solid rgba(76, 175, 80, 0.3);
                    border-radius: 20px;
                    padding: 2rem;
                    max-width: 500px;
                    width: 100%;">
            <div style="text-align: center; margin-bottom: 1.5rem;">
                <div style="font-size: 3rem; margin-bottom: 0.5rem;">${product.flag}</div>
                <h2 style="margin: 0 0 0.5rem 0;">${product.name}</h2>
                <p style="color: #888; font-size: 0.875rem;">${product.description || product.guarantee}</p>
            </div>
            
            <div style="background: rgba(76, 175, 80, 0.1);
                        border: 1px solid rgba(76, 175, 80, 0.3);
                        border-radius: 12px;
                        padding: 1rem;
                        text-align: center;
                        margin-bottom: 1.5rem;">
                <div style="font-size: 2rem; font-weight: 700; color: #4CAF50;">
                    ${product.price}₽
                </div>
                <div style="font-size: 0.875rem; color: #888; margin-top: 0.25rem;">
                    В наличии: ${product.stock} шт.
                </div>
            </div>
            
            <div style="display: flex; gap: 0.75rem;">
                <button onclick="buyProduct(${product.id}, ${product.price})" 
                        style="flex: 1;
                               background: linear-gradient(135deg, #4CAF50, #45a049);
                               color: white;
                               border: none;
                               padding: 1rem;
                               border-radius: 12px;
                               font-size: 1rem;
                               font-weight: 600;
                               cursor: pointer;">
                    Купить
                </button>
                <button onclick="this.closest('.modal').remove()"
                        style="flex: 1;
                               background: rgba(255,255,255,0.1);
                               color: white;
                               border: 1px solid rgba(255,255,255,0.2);
                               padding: 1rem;
                               border-radius: 12px;
                               font-size: 1rem;
                               font-weight: 600;
                               cursor: pointer;">
                    Закрыть
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Закрытие по клику вне модалки
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

function buyProduct(productId, price) {
    if (tg && tg.initDataUnsafe.user) {
        const userId = tg.initDataUnsafe.user.id;
        
        // Отправляем запрос на покупку боту
        const purchaseData = {
            action: 'buy_product',
            product_id: productId,
            user_id: userId
        };
        
        tg.sendData(JSON.stringify(purchaseData));
        
        // Закрываем модалку
        document.querySelector('.modal')?.remove();
        
        // Показываем уведомление
        if (tg.showAlert) {
            tg.showAlert('Заявка создана! Проверьте бота');
        }
        
        // Закрываем WebApp через 1 секунду
        setTimeout(() => {
            tg.close();
        }, 1000);
    }
}
