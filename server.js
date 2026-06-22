const express = require('express');
const cors = require('cors');
const { Client, LocalAuth } = require('whatsapp-web.js');
const path = require('path');
const os = require('os');
const fs = require('fs');
const puppeteer = require('puppeteer');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

let lastQR = null;

const authPath = path.join(os.homedir(), 'AppData', 'Roaming', 'EduTrack System', 'whatsapp_session');
if (!fs.existsSync(authPath)) {
    fs.mkdirSync(authPath, { recursive: true });
}

let chromePath = puppeteer.executablePath();
if (chromePath.includes('app.asar')) {
    chromePath = chromePath.replace('app.asar', 'app.asar.unpacked');
}

const client = new Client({
    authStrategy: new LocalAuth({ dataPath: authPath }),
    puppeteer: { 
        headless: true, 
        executablePath: chromePath,
        args: [
            '--no-sandbox', 
            '--disable-setuid-sandbox', 
            '--disable-dev-shm-usage',
            '--disable-blink-features=AutomationControlled', // 🛡️ إخفاء إن ده متصفح آلي
            '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' // 🛡️ بصمة متصفح ويندوز حقيقي
        ] 
    },
    webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
    }
});

client.on('qr', qr => {
    lastQR = qr;
});

client.on('ready', () => {
    console.log("✅ الواتساب متصل ومستعد للعمل كإنسان طبيعي!");
    lastQR = null; 
});

let globalBatchCount = 0;

// دوال مساعدة لمحاكاة البشر
const randomDelay = (min, max) => new Promise(r => setTimeout(r, Math.floor(Math.random() * (max - min + 1)) + min));

const getHumanGreeting = () => {
    const greetings = ["أهلاً بحضرتك", "مرحباً", "السلام عليكم", "تحياتي", "أهلاً بك"];
    return greetings[Math.floor(Math.random() * greetings.length)];
};

async function safeSend(phone, msg, isLast = false) {
    let retries = 3;
    let attempt = 0;
    let chatId = phone + "@c.us";
    
    while (attempt < retries) {
        try {
            const isRegistered = await client.isRegisteredUser(chatId);
            if (!isRegistered) return false;
            
            const chat = await client.getChatById(chatId);
            
            // 1. الظهور أونلاين أولاً
            await client.sendPresenceAvailable();
            await randomDelay(1500, 3000);

            // 2. محاكاة فتح الشات والقراءة
            await chat.sendSeen();
            await randomDelay(2000, 4500); // بيقرا الشات القديم
            
            // 3. محاكاة الكتابة المتقطعة (الإنسان بيكتب ويقف يفكر)
            const wordsCount = msg.split(' ').length;
            const chunks = Math.ceil(wordsCount / 15); // بيقسم الرسالة لـ "أفكار"
            
            for (let i = 0; i < chunks; i++) {
                await chat.sendStateTyping();
                await randomDelay(2500, 5000); // بيكتب جزء
                await chat.clearState();
                await randomDelay(500, 1500); // بياخد نفسه أو بيغلط وبيمسح
            }

            // 4. تغيير محتوى الرسالة الفعلي عشان الهاش (Hash) ميتكررش
            const humanMsg = `${getHumanGreeting()}،\n\n${msg}\n\n⏱️ مسجلة آلياً: ${new Date().toLocaleTimeString('ar-EG')}`;
            
            // 5. الإرسال
            await client.sendMessage(chatId, humanMsg);
            
            // 6. خوارزمية الفواصل الزمنية (أكثر أماناً)
            if (!isLast) {
                globalBatchCount++;
                if (globalBatchCount >= 5) { // بريك كل 5 رسايل بس مش 10
                    // استراحة من 3 لـ 5 دقايق (بيرد على تليفون أو بيعمل شاي)
                    const pauseTime = Math.floor(Math.random() * 120000) + 180000; 
                    console.log(`⏳ حماية من الحظر: البوت بيشرب شاي لمدة ${Math.round(pauseTime/1000)} ثانية...`);
                    await randomDelay(pauseTime, pauseTime + 10000);
                    globalBatchCount = 0;
                } else {
                    // استراحة عشوائية بين كل رسالة (من 15 لـ 35 ثانية)
                    console.log(`⏳ جاري الانتظار قبل الطالب التالي...`);
                    await randomDelay(15000, 35000);
                }
            }
            return true;
        } catch (error) {
            attempt++;
            if (attempt > retries) return false;
            await randomDelay(5000, 8000); 
        }
    }
}

app.post('/send', async (req, res) => {
    const { phone, message, isLast } = req.body; 
    const success = await safeSend(phone, message, isLast);
    res.json({ success });
});

app.get('/status', (req, res) => {
    const state = client.info ? 'connected' : (lastQR ? 'need_scan' : 'initializing');
    res.json({ status: state });
});

app.get('/qr', (req, res) => {
    res.json({ qr: lastQR });
});

try {
    client.initialize();
} catch(e) {
    console.error("خطأ في تهيئة الواتساب:", e);
}

try {
    app.listen(3000, () => {
        console.log('Server is running on port 3000');
    }).on('error', (err) => {
        console.error("السيرفر لم يتمكن من التشغيل:", err);
    });
} catch (e) {}