// Configuration for the Bingo Game
const CONFIG = {
    // WebSocket configuration
    WS_URL: window.location.hostname === 'localhost' 
        ? 'ws://localhost:8000' 
        : `wss://${window.location.host}`,
    
    // Game settings
    MAX_PLAYERS: 90,
    AUTO_CALL_INTERVAL: 7000, // 7 seconds
    MAX_CALLED_NUMBERS_DISPLAY: 8,
    
    // Payment settings
    PAYMENT_OPTIONS: [25, 50, 100, 200, 500, 1000, 2000, 5000],
    SERVICE_CHARGE_PERCENT: 3,
    
    // Prize calculation
    PRIZE_POOL_PERCENT: 80,
    
    // Board types
    BOARD_TYPES: [
        { id: '75ball', name: '75-ቢንጎ', icon: '🎯', desc: '5×5 ከBINGO', range: 75, columns: 5 },
        { id: '90ball', name: '90-ቢንጎ', icon: '🇬🇧', desc: '9×3 ፈጣን', range: 90, columns: 9 },
        { id: '30ball', name: '30-ቢንጎ', icon: '⚡', desc: '3×3 ፍጥነት', range: 30, columns: 3 },
        { id: '90ball', name: '90-ቢንጎ', icon: '🇬🇧', desc: '9×3 ፈጣን', range: 90, columns: 9 },
        { id: '30ball', name: '30-ቢንጎ', icon: '⚡', desc: '3×3 ፍጥነት', range: 30, columns: 3 },
        { id: '50ball', name: '50-ቢንጎ', icon: '🎲', desc: '5×5 ከBINGO', range: 50, columns: 5 },
        { id: 'pattern', name: 'ንድፍ ቢንጎ', icon: '✨', desc: 'ተጠቀም ንድፍ', range: 75, columns: 5 },
        { id: 'coverall', name: 'ሙሉ ቤት', icon: '🏆', desc: 'ሁሉንም ምልክት ያድርጉ', range: 90, columns: 9 }
    ],
    
    // Winning patterns
    WINNING_PATTERNS: {
        '75ball': ['row', 'column', 'diagonal', 'four-corners', 'full-house'],
        '90ball': ['one-line', 'two-lines', 'full-house'],
        '30ball': ['full-house'],
        '50ball': ['row', 'column', 'diagonal', 'four-corners', 'full-house'],
        'pattern': ['x-pattern', 'frame', 'postage-stamp', 'small-diamond'],
        'coverall': ['full-board']
    },
    
    // Pattern names in Amharic
    PATTERN_NAMES: {
        'row': 'ረድፍ',
        'column': 'አምድ',
        'diagonal': 'ዲያግናል',
        'four-corners': 'አራት ማእዘኖች',
        'full-house': 'ሙሉ ቤት',
        'one-line': 'አንድ ረድፍ',
        'two-lines': 'ሁለት ረድጎች',
        'x-pattern': 'X ንድፍ',
        'frame': 'አውራ ቀለበት',
        'postage-stamp': 'ማህተም',
        'small-diamond': 'ዲያምንድ',
        'full-board': 'ሙሉ ቦርድ'
    }
};

// WebSocket configuration
const WS_CONFIG = {
    wsPath: '/ws',
    reconnectDelay: 3000,
    maxReconnectAttempts: 5,
    pingInterval: 30000
};

// Export configurations
window.CONFIG = CONFIG;
window.WS_CONFIG = WS_CONFIG;

// Helper functions
function calculatePotentialWin(stake, playerCount = 90) {
    const pool = stake * playerCount * (CONFIG.PRIZE_POOL_PERCENT / 100);
    const afterService = pool * (1 - CONFIG.SERVICE_CHARGE_PERCENT / 100);
    return Math.floor(afterService);
}

function generateBoardNumbers(gameType, boardId) {
    // Generate unique board numbers based on game type
    const boardType = CONFIG.BOARD_TYPES.find(t => t.id === gameType);
    if (!boardType) return [];
    
    const numbers = [];
    const range = boardType.range;
    const columns = boardType.columns;
    
    // Use boardId as seed for consistent generation
    const seed = boardId * 123456789;
    
    switch(gameType) {
        case '75ball':
        case '50ball':
        case 'pattern':
            // 5x5 board
            for (let col = 0; col < 5; col++) {
                const colRange = gameType === '75ball' 
                    ? [col * 15 + 1, (col + 1) * 15]
                    : [col * 10 + 1, (col + 1) * 10];
                const colNumbers = [];
                while (colNumbers.length < 5) {
                    const num = Math.floor(Math.random() * (colRange[1] - colRange[0] + 1)) + colRange[0];
                    if (!colNumbers.includes(num)) {
                        colNumbers.push(num);
                    }
                }
                numbers.push(...colNumbers.sort((a, b) => a - b));
            }
            break;
            
        case '90ball':
            // 9x3 board
            // Implementation for 90-ball board
            break;
            
        case '30ball':
            // 3x3 board
            const allNumbers = Array.from({length: 30}, (_, i) => i + 1);
            for (let i = 0; i < 9; i++) {
                const randomIndex = Math.floor(Math.random() * allNumbers.length);
                numbers.push(allNumbers.splice(randomIndex, 1)[0]);
            }
            break;
            
        case 'coverall':
            // 9x5 board (45 numbers)
            const coverallNumbers = Array.from({length: 90}, (_, i) => i + 1);
            for (let i = 0; i < 45; i++) {
                const randomIndex = Math.floor(Math.random() * coverallNumbers.length);
                numbers.push(coverallNumbers.splice(randomIndex, 1)[0]);
            }
            break;
    }
    
    return numbers;
}