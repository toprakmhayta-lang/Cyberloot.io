const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'users.json');

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Load users database
let users = {};
if (fs.existsSync(DATA_FILE)) {
    try {
        users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (e) {
        console.error("Error reading users.json", e);
    }
}

function saveUsers() {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2));
}

// Crypto Market Engine
let cryptoPrices = {
    ltc: { name: 'Litecoin', code: 'LTC', price: 15000, change: 0, history: [15000] },
    celn: { name: 'CyberElrond', code: 'CELN', price: 5000, change: 0, history: [5000] },
    rgt: { name: 'RogueToken', code: 'RGT', price: 250, change: 0, history: [250] }
};

function updateCryptoPrices() {
    for (let key in cryptoPrices) {
        const volatility = key === 'rgt' ? 0.3 : (key === 'celn' ? 0.15 : 0.05);
        const changePct = (Math.random() * volatility * 2) - volatility;
        const oldPrice = cryptoPrices[key].price;
        let newPrice = oldPrice * (1 + changePct);
        
        if (newPrice < 10) newPrice = 10;
        
        cryptoPrices[key].change = ((newPrice - oldPrice) / oldPrice) * 100;
        cryptoPrices[key].price = newPrice;
        
        cryptoPrices[key].history.push(newPrice);
        if (cryptoPrices[key].history.length > 20) {
            cryptoPrices[key].history.shift();
        }
    }
    // Broadcast new prices to all connected clients
    io.emit('cryptoUpdate', cryptoPrices);
    broadcastLeaderboard();
}

// Run crypto update every 10 seconds
setInterval(updateCryptoPrices, 10000);

// Default Pets template for new users
const defaultPets = {
    fox: { name: 'Sıradan Tilki', emoji: '🦊', count: 0, level: 1, rarity: 'common', value: 2000 },
    rabbit: { name: 'Sıradan Tavşan', emoji: '🐰', count: 0, level: 1, rarity: 'common', value: 2000 },
    raccoon: { name: 'Sıradan Rakun', emoji: '🦝', count: 0, level: 1, rarity: 'common', value: 2000 },
    hamster: { name: 'Sıradan Hamster', emoji: '🐹', count: 0, level: 1, rarity: 'common', value: 2000 },
    cat: { name: 'Nadir Kedi', emoji: '🐱', count: 0, level: 1, rarity: 'rare', value: 8000 },
    panda: { name: 'Nadir Panda', emoji: '🐼', count: 0, level: 1, rarity: 'rare', value: 8000 },
    koala: { name: 'Nadir Koala', emoji: '🐨', count: 0, level: 1, rarity: 'rare', value: 8000 },
    owlet: { name: 'Nadir Baykuş', emoji: '🦉', count: 0, level: 1, rarity: 'rare', value: 8000 },
    dragon: { name: 'Epik Ejderha', emoji: '🐉', count: 0, level: 1, rarity: 'epic', value: 35000 },
    lion: { name: 'Epik Aslan', emoji: '🦁', count: 0, level: 1, rarity: 'epic', value: 35000 },
    tiger: { name: 'Epik Kaplan', emoji: '🐯', count: 0, level: 1, rarity: 'epic', value: 35000 },
    unicorn: { name: 'Epik Tekboynuz', emoji: '🦄', count: 0, level: 1, rarity: 'epic', value: 35000 },
    phoenix: { name: 'Mistik Anka', emoji: '🔥', count: 0, level: 1, rarity: 'mythic', value: 150000 },
    thunderwolf: { name: 'Mistik Fırtına Kurdu', emoji: '⚡', count: 0, level: 1, rarity: 'mythic', value: 150000 },
    voiddragon: { name: 'Mistik Void Ejderi', emoji: '🌌', count: 0, level: 1, rarity: 'mythic', value: 150000 },
    cosmictiger: { name: 'Mistik Kozmik Kaplan', emoji: '🪐', count: 0, level: 1, rarity: 'mythic', value: 150000 }
};

function calculateTotalWealth(state) {
    let wealth = state.cash || 0;

    // Crypto wealth
    if (state.crypto) {
        wealth += (state.crypto.ltc || 0) * cryptoPrices.ltc.price;
        wealth += (state.crypto.celn || 0) * cryptoPrices.celn.price;
        wealth += (state.crypto.rgt || 0) * cryptoPrices.rgt.price;
    }

    // Mining Rigs wealth
    if (state.mining) {
        wealth += (state.mining.bronze || 0) * 25000;
        wealth += (state.mining.silver || 0) * 100000;
        wealth += (state.mining.platinum || 0) * 500000;
        wealth += (state.mining.quantum || 0) * 2000000;
    }

    // Pets wealth
    if (state.pets) {
        for (let k in state.pets) {
            const pet = state.pets[k];
            if (pet.count > 0 && pet.value) {
                wealth += pet.count * pet.value;
            }
        }
    }

    // Pet Gears wealth
    const gearPrices = { visor: 10000, thrusters: 25000, shield: 60000, neural: 150000 };
    if (state.pets) {
        for (let k in state.pets) {
            const pet = state.pets[k];
            if (pet.equippedGear && gearPrices[pet.equippedGear]) {
                wealth += gearPrices[pet.equippedGear];
            }
        }
    }

    return Math.floor(wealth);
}

function broadcastLeaderboard() {
    const leaderboard = [];
    for (let username in users) {
        const state = users[username].state;
        const wealth = calculateTotalWealth(state);
        leaderboard.push({
            username,
            level: state.level || 1,
            wealth: wealth,
            iban: state.iban
        });
    }

    // Sort descending by wealth
    leaderboard.sort((a, b) => b.wealth - a.wealth);

    // Limit to top 50
    io.emit('leaderboardUpdate', leaderboard.slice(0, 50));
}

io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);
    
    // Send immediate crypto and leaderboard to new client
    socket.emit('cryptoUpdate', cryptoPrices);
    broadcastLeaderboard();

    socket.on('register', (data, callback) => {
        const { username, password } = data;
        if (!username || !password) return callback({ success: false, message: 'Geçersiz veri' });
        if (users[username]) return callback({ success: false, message: 'Bu kullanıcı adı zaten alınmış!' });

        const randomIban = `CL-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;

        users[username] = {
            password,
            state: {
                cash: 10000,
                iban: randomIban,
                level: 1,
                xp: 0,
                lastDailyTime: 0,
                crypto: { ltc: 0, celn: 0, rgt: 0 },
                mining: { bronze: 0, silver: 0, platinum: 0, quantum: 0 },
                pets: JSON.parse(JSON.stringify(defaultPets))
            }
        };

        saveUsers();
        broadcastLeaderboard();
        callback({ success: true, state: users[username].state });
    });

    socket.on('login', (data, callback) => {
        const { username, password } = data;
        if (!users[username] || users[username].password !== password) {
            return callback({ success: false, message: 'Hatalı kullanıcı adı veya şifre!' });
        }
        
        // Migration logic for old pets if needed
        const state = users[username].state;
        if (state.cash === undefined || state.cash <= 0) {
            let totalPets = 0;
            if (state.pets) {
                for (let k in state.pets) totalPets += (state.pets[k].count || 0);
            }
            if (totalPets === 0 && state.level === 1 && state.xp === 0) {
                state.cash = 10000;
            }
        }
        if (!state.iban) state.iban = `CL-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
        
        if (!state.pets || state.pets.common !== undefined) {
            state.pets = JSON.parse(JSON.stringify(defaultPets));
        } else {
            for (let k in defaultPets) {
                if (!state.pets[k]) state.pets[k] = JSON.parse(JSON.stringify(defaultPets[k]));
            }
        }

        socket.username = username; // Associate socket with user
        callback({ success: true, state: state });
    });

    socket.on('saveState', (state) => {
        if (!socket.username || !users[socket.username]) return;
        users[socket.username].state = state;
        saveUsers();
        // Don't broadcast every single save to avoid spam, but update leaderboard sometimes
    });

    socket.on('transferMoney', (data, callback) => {
        const { sender, recipientIban, amount } = data;
        if (!socket.username || socket.username !== sender) return callback({ success: false, message: 'Yetkisiz işlem.' });
        if (amount <= 0) return callback({ success: false, message: 'Geçersiz miktar.' });

        const senderState = users[sender].state;
        if (senderState.cash < amount) {
            return callback({ success: false, message: 'Bakiye yetersiz!' });
        }

        // Find recipient by IBAN
        let recipientUsername = null;
        for (let un in users) {
            if (users[un].state.iban === recipientIban) {
                recipientUsername = un;
                break;
            }
        }

        if (!recipientUsername) {
            return callback({ success: false, message: 'Böyle bir IBAN bulunamadı.' });
        }
        
        if (recipientUsername === sender) {
            return callback({ success: false, message: 'Kendinize para gönderemezsiniz.' });
        }

        // Execute transfer
        senderState.cash -= amount;
        users[recipientUsername].state.cash += amount;
        saveUsers();
        broadcastLeaderboard();

        // If recipient is online, notify them live
        io.emit('transferReceived', {
            recipientUsername: recipientUsername,
            amount: amount,
            sender: sender
        });

        callback({ success: true, recipient: recipientUsername, newBalance: senderState.cash });
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`Sunucu http://localhost:${PORT} adresinde çalışıyor`);
});
