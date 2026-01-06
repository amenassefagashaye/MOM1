// WebSocket connection
let ws = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_DELAY = 3000;

// Game State
const gameState = {
    gameType: null,
    playerId: null,
    payment: 0,
    stake: 25,
    totalWon: 0,
    boardId: 1,
    calledNumbers: [],
    markedNumbers: new Set(),
    gameActive: false,
    playerName: '',
    playerPhone: '',
    totalWithdrawn: 0,
    members: [],
    currentNumber: null,
    socketConnected: false
};

// Initialize WebSocket
function initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}${WS_CONFIG.wsPath}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log('Connected to game server');
        gameState.socketConnected = true;
        reconnectAttempts = 0;
        updateConnectionStatus(true);
        
        // Send player info if already registered
        if (gameState.playerId) {
            ws.send(JSON.stringify({
                type: 'reconnect',
                playerId: gameState.playerId
            }));
        }
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
    };
    
    ws.onclose = () => {
        console.log('Disconnected from server');
        gameState.socketConnected = false;
        updateConnectionStatus(false);
        
        // Attempt to reconnect
        if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
            reconnectAttempts++;
            setTimeout(() => {
                console.log(`Attempting to reconnect (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
                initWebSocket();
            }, RECONNECT_DELAY);
        }
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };
}

// Handle WebSocket messages
function handleWebSocketMessage(data) {
    switch (data.type) {
        case 'welcome':
            gameState.playerId = data.playerId;
            break;
            
        case 'game_state':
            updateGameState(data.state);
            break;
            
        case 'number_called':
            handleNumberCalled(data.number, data.display);
            break;
            
        case 'game_started':
            gameState.gameActive = true;
            document.getElementById('announceBtn').disabled = false;
            showNotification('ጨዋታ ተጀምሯል! ቁጥሮች እየተጠሩ ነው', false);
            break;
            
        case 'game_stopped':
            gameState.gameActive = false;
            document.getElementById('announceBtn').disabled = true;
            showNotification('ጨዋታ ተቆምቷል', false);
            break;
            
        case 'player_joined':
            updatePlayersList(data.players);
            break;
            
        case 'winner':
            showWinnerNotification(data.winnerName, data.pattern, data.amount);
            break;
            
        case 'broadcast':
            showNotification(data.message, false);
            break;
            
        case 'error':
            showNotification(data.message, false);
            break;
    }
}

// Update game state from server
function updateGameState(state) {
    gameState.calledNumbers = state.calledNumbers || [];
    gameState.currentNumber = state.currentNumber;
    updateCalledNumbersDisplay();
    
    if (state.gameType) {
        gameState.gameType = state.gameType;
    }
}

// Handle called number
function handleNumberCalled(number, display) {
    const audio = document.getElementById('callAudio');
    audio.currentTime = 0;
    audio.play().catch(() => {});
    
    // Move previous current number to bar
    if (gameState.currentNumber) {
        gameState.calledNumbers.unshift(gameState.currentNumber);
        if (gameState.calledNumbers.length > 8) {
            gameState.calledNumbers.pop();
        }
    }
    
    // Update current number
    gameState.currentNumber = display;
    document.getElementById('currentNumberDisplay').textContent = display;
    
    // Check if number is on board
    const cells = document.querySelectorAll('.board-cell[data-number]');
    cells.forEach(cell => {
        const cellNumber = parseInt(cell.dataset.number);
        if (cellNumber === number && !cell.classList.contains('marked')) {
            cell.style.animation = 'pulse 0.5s 3';
            setTimeout(() => {
                cell.style.animation = '';
            }, 1500);
        }
    });
    
    updateCalledNumbersDisplay();
}

// Update called numbers display
function updateCalledNumbersDisplay() {
    const bar = document.getElementById('calledNumbersBar');
    bar.innerHTML = '';
    
    gameState.calledNumbers.forEach(num => {
        const span = document.createElement('span');
        span.className = 'called-number amharic-text';
        span.textContent = num;
        bar.appendChild(span);
    });
    
    if (gameState.calledNumbers.length === 0) {
        bar.innerHTML = '<span style="color: #888; font-style: italic;" class="amharic-text">ቁጥሮች ይጠራሉ...</span>';
    }
}

// Update connection status
function updateConnectionStatus(connected) {
    const indicator = document.createElement('div');
    indicator.id = 'connectionIndicator';
    indicator.style.position = 'fixed';
    indicator.style.top = '5px';
    indicator.style.left = '5px';
    indicator.style.width = '10px';
    indicator.style.height = '10px';
    indicator.style.borderRadius = '50%';
    indicator.style.backgroundColor = connected ? '#28a745' : '#dc3545';
    indicator.style.zIndex = '10000';
    indicator.style.border = '2px solid white';
    
    let existing = document.getElementById('connectionIndicator');
    if (existing) existing.remove();
    document.body.appendChild(indicator);
}

// Send registration to server
function sendRegistration() {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
        showNotification('አገልጋዩ አልተገናኘም። እባክዎ እንደገና ይሞክሩ', false);
        return false;
    }
    
    const name = document.getElementById('playerName').value;
    const phone = document.getElementById('playerPhone').value;
    const stake = parseInt(document.getElementById('playerStake').value);
    const boardId = parseInt(document.getElementById('boardSelect').value);
    
    ws.send(JSON.stringify({
        type: 'register',
        name: name,
        phone: phone,
        gameType: gameState.gameType,
        stake: stake,
        boardId: boardId,
        payment: gameState.payment
    }));
    
    return true;
}

// Announce win to server
function announceWin() {
    if (!gameState.gameActive) {
        showNotification('ጨዋታ አልተጀመረም', false);
        return;
    }
    
    const winCheck = calculateWin();
    if (!winCheck) {
        showNotification('አሸናፊ ንድፍ አልተጠናቀቀም። እባክዎ ይቆጥሩ!', false);
        return;
    }
    
    ws.send(JSON.stringify({
        type: 'claim_win',
        playerId: gameState.playerId,
        pattern: winCheck.pattern
    }));
}

// Show winner notification
function showWinnerNotification(winnerName, pattern, amount) {
    if (winnerName === gameState.playerName) {
        // This player won
        gameState.totalWon += amount;
        document.getElementById('winnerName').textContent = winnerName;
        document.getElementById('winPattern').textContent = getPatternName(pattern);
        document.getElementById('displayWinAmount').textContent = `${amount.toLocaleString()} ብር`;
        document.getElementById('winnerNotification').style.display = 'block';
        
        const audio = document.getElementById('winAudio');
        audio.currentTime = 0;
        audio.play().catch(() => {});
    } else {
        // Another player won
        showNotification(`${winnerName} አሸንተዋል! (${getPatternName(pattern)})`, false);
    }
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

// Initialize
function init() {
    setupBoardSelection();
    setupStakeOptions();
    setupBoardNumbers();
    updatePotentialWin();
    
    // Event listeners
    document.getElementById('nextBtn').onclick = () => {
        if (gameState.gameType) showPage(2);
        else showNotification('እባክዎ የቦርድ ዓይነት ይምረጡ', false);
    };
    
    document.getElementById('confirmBtn').onclick = () => {
        const name = document.getElementById('playerName').value;
        const phone = document.getElementById('playerPhone').value;
        const stake = document.getElementById('playerStake').value;
        const board = document.getElementById('boardSelect').value;
        
        const incomplete = !name || !phone || !stake || !board || gameState.payment === 0;
        
        if (incomplete) {
            showNotification('መረጃዎች ሙሉ አይደሉም። በዚህ ሁኔታ መቀጠል ይፈልጋሉ?', true);
            return;
        }
        
        gameState.playerName = name;
        gameState.playerPhone = phone;
        gameState.stake = parseInt(stake);
        gameState.boardId = board;
        
        if (sendRegistration()) {
            showPage(3);
        }
    };
    
    document.getElementById('announceBtn').onclick = announceWin;
    
    // Initialize WebSocket
    initWebSocket();
    
    // Check for admin parameter
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('admin') === 'true') {
        window.location.href = 'admin.html';
    }
}

// Initialize on load
window.addEventListener('DOMContentLoaded', init);

// Export functions for HTML onclick handlers
window.showPage = showPage;
window.showHelpTab = showHelpTab;
window.showMembers = showMembers;
window.showPotentialWin = showPotentialWin;
window.closeModal = closeModal;
window.showNotification = showNotification;
window.hideNotification = hideNotification;
window.continueWithIncomplete = continueWithIncomplete;
window.processPayment = processPayment;
window.updatePotentialWin = updatePotentialWin;
window.processWithdrawal = processWithdrawal;
window.continueGame = continueGame;
window.toggleMark = toggleMark;
window.calculateWin = calculateWin;