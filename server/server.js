const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');
require('dotenv').config(); // Загрузка переменных окружения

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = process.env.ADMIN_ID;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

async function sendAdminNotification(bookingData) {
    if (!BOT_TOKEN || !ADMIN_ID) {
        console.warn('BOT_TOKEN или ADMIN_ID не настроены. Уведомление не отправлено.');
        return;
    }
    
    const message = `
🔔 НОВОЕ БРОНИРОВАНИЕ!

🏕️ Юрта: ${bookingData.yurtName}
📅 Даты: ${bookingData.startDate} - ${bookingData.endDate}
💰 Сумма: ${bookingData.totalPrice.toLocaleString()} ₽

👤 Клиент:
Имя: ${bookingData.userName}
Телефон: ${bookingData.userPhone}
Email: ${bookingData.userEmail || 'не указан'}
Комментарий: ${bookingData.userComment || 'нет'}

🛒 Услуги:
${bookingData.servicesDetails && bookingData.servicesDetails.length ? bookingData.servicesDetails.map(s => `  • ${s.name} - ${s.price} ₽`).join('\n') : '  • Нет доп. услуг'}

👤 Telegram: ${bookingData.telegramUser}

⏰ Время: ${new Date().toLocaleString('ru-RU')}
    `;

    try {
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: ADMIN_ID, text: message, parse_mode: 'HTML' })
        });
    } catch (error) {
        console.error('Ошибка отправки уведомления админу:', error);
    }
}

app.get('/api/bookings', async (req, res) => {
    try {
        const bookings = await db.getAllBookings();
        res.json(bookings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/bookings/:yurtId', async (req, res) => {
    try {
        const yurtId = parseInt(req.params.yurtId);
        const bookings = await db.getBookingsByYurt(yurtId);
        res.json(bookings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/bookings', async (req, res) => {
    try {
        const bookingData = req.body;
        const newBooking = await db.createBooking(bookingData);
        
        // Отправка уведомления администратору асинхронно
        sendAdminNotification(bookingData).catch(err => console.error(err));
        
        res.status(201).json(newBooking);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/bookings/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { status } = req.body;
        const updated = await db.updateBookingStatus(id, status);
        res.json(updated);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/bookings/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        await db.deleteBooking(id);
        res.json({ message: 'Бронирование удалено' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/stats', async (req, res) => {
    try {
        const stats = await db.getStats();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
    console.log(`http://localhost:${PORT}`);
});