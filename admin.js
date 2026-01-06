// Admin WebSocket connection
let adminWs = null;
let adminAuthenticated = false;

// Admin state
const adminState = {
    players: [],
    gameActive: false,
    calledNumbers: [],
    currentNumber: null,
    totalPrizes: 0
};

// Initialize admin WebSocket
function initAdminWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}${WS_CONFIG.wsPath}?admin=true`;
    
    adminWs = new WebSocket(wsUrl);
    
    adminWs.onopen = () => {
        console.log('Admin connected to server');
        
        // Prompt for password
        const password = prompt('የአስተዳዳሪ ይለፍ ቃል ያስገቡ:');
        if (password) {
            adminWs.send(JSON.stringify({
                type: 'admin_auth',
                password: password
            }));
        } else {
            showAdminNotification('ይለፍ ቃል አልተገባም። እባክዎ እንደገና ይሞክሩ', 'error');
            setTimeout(() => window.location.href = 'index.html', 2000);
        }
    };
    
    adminWs.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleAdminMessage(data);
    };
    
    adminWs.onclose = () => {
        console.log('Admin disconnected');
        showAdminNotification('ከአገልጋይ ተገንጥሏል። እባክዎ እንደገና ይግናኙ', 'error');
    };
    
    adminWs.onerror = (error) => {
        console.error('Admin WebSocket error:', error);
        showAdminNotification('የመገናኛ ስህተት', 'error');
    };
}

// Handle admin messages
function handleAdminMessage(data) {
    switch (data.type) {
        case 'auth_success':
            adminAuthenticated = true;
            showAdminNotification('በተሳካ ሁኔታ ተገብተዋል', 'success');
            break;
            
        case 'auth_failed':
            showAdminNotification('የተሳሳተ ይለፍ ቃል', 'error');
            setTimeout(() => window.location.href = 'index.html', 2000);
            break;
            
        case 'game_state':
            updateAdminGameState(data.state);
            break;
            
        case 'players_update':
            updatePlayersTable(data.players);
            break;
            
        case 'number_called':
            updateCalledNumbers(data.number, data.display);
            break;
            
        case 'winner':
            showWinnerAlert(data.winnerName, data.pattern, data.amount);
            break;
            
        case 'error':
            showAdminNotification(data.message, 'error');
            break;
    }
}

// Update admin game state
function updateAdminGameState(state) {
    adminState.gameActive = state.gameActive;
    adminState.calledNumbers = state.calledNumbers || [];
    adminState.currentNumber = state.currentNumber;
    adminState.totalPrizes = state.totalPrizes || 0;
    
    updateAdminDisplay();
}

// Update admin display
function updateAdminDisplay() {
    // Update stats
    document.getElementById('totalPlayers').textContent = adminState.players.length;
    document.getElementById('activePlayers').textContent = 
        adminState.players.filter(p => p.active).length;
    document.getElementById('calledNumbers').textContent = adminState.calledNumbers.length;
    document.getElementById('totalPrizes').textContent = 
        adminState.totalPrizes.toLocaleString() + ' ብር';
    
    // Update current number
    document.getElementById('currentNumberDisplay').textContent = 
        adminState.currentNumber || '-';
    
    // Update called numbers display
    const container = document.getElementById('adminCalledNumbers');
    container.innerHTML = '';
    
    adminState.calledNumbers.slice(0, 20).forEach(num => {
        const div = document.createElement('div');
        div.className = 'called-number amharic-text';
        div.textContent = num;
        container.appendChild(div);
    });
}

// Update players table
function updatePlayersTable(players) {
    adminState.players = players;
    const tbody = document.getElementById('playersTableBody');
    tbody.innerHTML = '';
    
    players.forEach((player, index) => {
        const row = document.createElement('tr');
        
        row.innerHTML = `
            <td>${index + 1}</td>
            <td class="amharic-text">${player.name}</td>
            <td>${player.phone}</td>
            <td>${player.stake} ብር</td>
            <td class="amharic-text">${player.gameType}</td>
            <td>${player.won ? player.prize.toLocaleString() + ' ብር' : '-'}</td>
            <td>
                <span class="player-status ${player.active ? 'status-active' : 'status-inactive'} ${player.won ? 'status-winner' : ''}">
                    ${player.active ? 'ንቁ' : 'ንቁ አይደለም'} ${player.won ? '🏆' : ''}
                </span>
            </td>
            <td>
                <button onclick="sendMessageToPlayer('${player.id}')" style="padding: 5px 10px; background: #17a2b8; color: white; border: none; border-radius: 3px; font-size: 12px;" class="amharic-text">መልእክት</button>
                ${!player.active ? `<button onclick="removePlayer('${player.id}')" style="padding: 5px 10px; background: #dc3545; color: white; border: none; border-radius: 3px; font-size: 12px; margin-left: 5px;" class="amharic-text">አስወጣ</button>` : ''}
            </td>
        `;
        
        tbody.appendChild(row);
    });
    
    updateAdminDisplay();
}

// Update called numbers
function updateCalledNumbers(number, display) {
    adminState.calledNumbers.unshift(display);
    if (adminState.calledNumbers.length > 20) {
        adminState.calledNumbers.pop();
    }
    adminState.currentNumber = display;
    updateAdminDisplay();
}

// Admin controls
function startGame() {
    if (!adminAuthenticated) {
        showAdminNotification('አልተፈቀደም', 'error');
        return;
    }
    
    adminWs.send(JSON.stringify({
        type: 'start_game'
    }));
    
    showAdminNotification('ጨዋታ ተጀምሯል', 'success');
}

function stopGame() {
    if (!adminAuthenticated) {
        showAdminNotification('አልተፈቀደም', 'error');
        return;
    }
    
    adminWs.send(JSON.stringify({
        type: 'stop_game'
    }));
    
    showAdminNotification('ጨዋታ ተቆምቷል', 'success');
}

function callNumber() {
    if (!adminAuthenticated) {
        showAdminNotification('አልተፈቀደም', 'error');
        return;
    }
    
    if (!adminState.gameActive) {
        showAdminNotification('ጨዋታ አልተጀመረም', 'error');
        return;
    }
    
    adminWs.send(JSON.stringify({
        type: 'call_number'
    }));
}

function resetGame() {
    if (!adminAuthenticated) {
        showAdminNotification('አልተፈቀደም', 'error');
        return;
    }
    
    if (confirm('እርግጠኛ ነዎት? ይህ ሁሉንም የጨዋታ መረጃዎችን ያጠፋል።')) {
        adminWs.send(JSON.stringify({
            type: 'reset_game'
        }));
        
        showAdminNotification('ጨዋታ እንደገና ተጀምሯል', 'success');
    }
}

function sendBroadcast() {
    const message = document.getElementById('broadcastMessage').value;
    if (!message.trim()) {
        showAdminNotification('መልእክት ያስገቡ', 'error');
        return;
    }
    
    adminWs.send(JSON.stringify({
        type: 'broadcast',
        message: message
    }));
    
    document.getElementById('broadcastMessage').value = '';
    showAdminNotification('መልእክት ተልኳል', 'success');
}

function sendBroadcastFromModal() {
    const message = document.getElementById('modalBroadcastMessage').value;
    if (!message.trim()) {
        showAdminNotification('መልእክት ያስገቡ', 'error');
        return;
    }
    
    adminWs.send(JSON.stringify({
        type: 'broadcast',
        message: message
    }));
    
    closeBroadcastModal();
    showAdminNotification('መልእክት ተልኳል', 'success');
}

function showBroadcastModal() {
    document.getElementById('broadcastModal').style.display = 'block';
    document.getElementById('modalBroadcastMessage').value = '';
    document.getElementById('modalBroadcastMessage').focus();
}

function closeBroadcastModal() {
    document.getElementById('broadcastModal').style.display = 'none';
}

function sendMessageToPlayer(playerId) {
    const message = prompt('ለተጫዋቹ መልእክት ያስገቡ:');
    if (message) {
        adminWs.send(JSON.stringify({
            type: 'message_player',
            playerId: playerId,
            message: message
        }));
        
        showAdminNotification('መልእክት ተልኳል', 'success');
    }
}

function removePlayer(playerId) {
    if (confirm('እርግጠኛ ነዎት? ይህ ተጫዋቹን ያስወጣል።')) {
        adminWs.send(JSON.stringify({
            type: 'remove_player',
            playerId: playerId
        }));
    }
}

function showWinnerAlert(winnerName, pattern, amount) {
    document.getElementById('winnerInfo').textContent = 
        `${winnerName} - ${amount.toLocaleString()} ብር`;
    document.getElementById('winPatternInfo').textContent = 
        `የማሸነፍ ንድፍ: ${getPatternName(pattern)}`;
    document.getElementById('winnerAlert').style.display = 'block';
    
    // Play sound
    const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-winning-chimes-2015.mp3');
    audio.play().catch(() => {});
}

function closeWinnerAlert() {
    document.getElementById('winnerAlert').style.display = 'none';
}

function showAdminNotification(message, type) {
    const notification = document.getElementById('adminNotification');
    notification.textContent = message;
    notification.style.backgroundColor = type === 'error' ? '#dc3545' : '#28a745';
    notification.style.display = 'block';
    
    setTimeout(() => {
        notification.style.display = 'none';
    }, 3000);
}

function logout() {
    if (confirm('ይውጡ?')) {
        if (adminWs) {
            adminWs.close();
        }
        window.location.href = 'index.html';
    }
}

// Initialize admin
function initAdmin() {
    initAdminWebSocket();
    
    // Auto-refresh every 30 seconds
    setInterval(() => {
        if (adminAuthenticated && adminWs.readyState === WebSocket.OPEN) {
            adminWs.send(JSON.stringify({
                type: 'get_state'
            }));
        }
    }, 30000);
}

// Get pattern name in Amharic
function getPatternName(pattern) {
    const patterns = {
        'row': 'ረድፍ',
        'column': 'አምድ',
        'diagonal': 'ዲያግናል',
        'four-corners': 'አራት ማእዘኖች',
        'full-house': 'ሙሉ ቤት',
        'one-line': 'አንድ ረድፍ',
        'two-lines': 'ሁለት ረድፍ',
        'x-pattern': 'X ንድፍ',
        'frame': 'አውራ ቀለበት',
        'postage-stamp': 'ማህተም',
        'small-diamond': 'ዲያምንድ',
        'full-board': 'ሙሉ ቦርድ'
    };
    return patterns[pattern] || pattern;
}

// Initialize on load
window.addEventListener('DOMContentLoaded', initAdmin);

// Export functions for HTML
window.startGame = startGame;
window.stopGame = stopGame;
window.callNumber = callNumber;
window.resetGame = resetGame;
window.sendBroadcast = sendBroadcast;
window.sendBroadcastFromModal = sendBroadcastFromModal;
window.showBroadcastModal = showBroadcastModal;
window.closeBroadcastModal = closeBroadcastModal;
window.closeWinnerAlert = closeWinnerAlert;
window.logout = logout;