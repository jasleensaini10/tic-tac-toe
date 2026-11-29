// =====================================================================
//  Helper functions
// =====================================================================

function cell(index) {
    return document.getElementById('c' + (index + 1));
}

function setCell(index, mark) {
    cell(index).textContent = mark;
}

function setLabel(id, text) {
    document.getElementById(id).textContent = text;
}

function addChatLine(text) {
    const chatLog = document.getElementById('chat-log');
    chatLog.value += text + '\n';
    chatLog.scrollTop = chatLog.scrollHeight;
}

// Adds a function to each cell that calls everything in cell click
// handlers.  The handlers will need the index rather than the button,
// so it's passed explicitly rather than using event.target .
const cellClickHandlers = [];
for (let i = 0; i < 9; i++) {
    cell(i).onclick = () => {
        for (const handler of [...cellClickHandlers]) {
            handler(i);
        }
    };
}

// Adds a function to the list of handlers and returns
// a function to call to remove the handler.
function onCellClick(handler) {
    cellClickHandlers.push(handler);
    return () => {
        const pos = cellClickHandlers.indexOf(handler);
        if (pos !== -1) cellClickHandlers.splice(pos, 1);
    };
}

// =====================================================================
//  Connection between tabs (Already works)
//  BroadcastChannel sends a message to every other tab that opened a
//  channel with the same name. It never sends back to yourself.
// =====================================================================
class Connection {
    constructor(room) {
        this.id = Math.random().toString(36).slice(2, 6);   // short random id for this tab
        this.channel = new BroadcastChannel('tictactoe-' + room);
        this.handlers = [];

        // Runs every time ANOTHER tab sends something on this channel.
        this.channel.onmessage = (event) => {
            const msg = event.data;
            console.log('received', msg);
            for (const handler of [...this.handlers]) {
                handler(msg);
            }
        };
    }

    // Send a message object to the other tab(s). Adds "from" = this tab's id.
    // Example: conn.send({ type: 'move', index: 4, n: 0 });
    // postMessage is an asynchronous method of BroadcastChannel
    send(msg) {
        const fullMsg = { ...msg, from: this.id };
        console.log('sent', fullMsg);
        this.channel.postMessage(fullMsg);
    }

    // Call handler(msg) for every incoming message.
    // Returns a function that can be called to stop listening
    // Example:
    //   const stop = conn.onMessage(msg => console.log(msg));
    //   stop();
    onMessage(handler) {
        this.handlers.push(handler);
        // When the returned function is called the handler is removed
        // Note: the handler is remembered through the closure
        return () => {
            this.handlers = this.handlers.filter(h => h !== handler);
        };
    }
}

// =====================================================================
//  Connect button + chat (this already works)
// =====================================================================
let conn = null;

document.getElementById('connect-btn').onclick = () => {
    const room = document.getElementById('room-txt').value || 'room-1';
    conn = new Connection(room);
    setLabel('tab-lbl', 'Connected as tab ' + conn.id);

    document.getElementById('connect-btn').disabled = true;
    document.getElementById('room-txt').disabled = true;
    document.getElementById('host-btn').disabled = false;
    document.getElementById('join-btn').disabled = false;
    document.getElementById('chat-txt').disabled = false;
    document.getElementById('chat-btn').disabled = false;

    // Show chat messages from the other tab
    // Note: This is a regular function, not asynchronous.
    // The asynchronous part comes from the fact that postMessage
    // sends messages asynchronously that are queued to be
    // handled one at a time by the channel's onmessage
    // function.
    conn.onMessage((msg) => {
        if (msg.type === 'chat') {
            addChatLine(msg.from + ': ' + msg.text);
        }
    });
};

document.getElementById('chat-btn').onclick = () => {
    const input = document.getElementById('chat-txt');
    if (input.value === '') return;
    conn.send({ type: 'chat', text: input.value });   // Send to the other tab
    addChatLine('me: ' + input.value);
    input.value = '';
};

document.getElementById('host-btn').onclick = () => {
    document.getElementById('host-btn').disabled = true;
    document.getElementById('join-btn').disabled = true;
    startAsHost();
};

document.getElementById('join-btn').onclick = () => {
    document.getElementById('host-btn').disabled = true;
    document.getElementById('join-btn').disabled = true;
    startAsGuest();
};


// #####################################################################
//  The following functions are for you to fill in according
//  to the instructions in the README. You may add additional functions
//  to call from inside these ones if it makes writing the code easier
//  or reading it more understandable.
//
// It is also allowed to turn any of the async functions into promise
// chaining if desired, however I believe it is more difficult. You'll
// be graded on the presence of required functionality, not individual
// functions.
// #####################################################################

const TURN_TIME_MS = 60 * 1000;   // 60 seconds per move
let opponentId = null;            // the other player's tab id 

// ---------------------------------------------------------------------
// Return 'X', 'O', 'draw' or null (game not over yet) depending on the
// state of the board.
// board should be a 9-element array representing each position
// ('X', 'O' or null).
// ---------------------------------------------------------------------
// All 8 winning lines as board indices (rows, columns, diagonals)
const WINNING_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

// ---------------------------------------------------------------------
// Return 'X', 'O', 'draw' or null (game not over yet) depending on the
// state of the board.
// board should be a 9-element array representing each position
// ('X', 'O' or null).
// ---------------------------------------------------------------------
function checkWinner(board) {
    for (let i = 0; i < WINNING_LINES.length; i++) {
        const line = WINNING_LINES[i];
        const mark = board[line[0]];
        // A line wins when its first cell is filled and all 3 cells match
        if (mark !== null && mark === board[line[1]] && mark === board[line[2]]) {
            return mark;
        }
    }
    // No winner: a full board is a draw, otherwise the game continues
    if (board.includes(null)) {
        return null;
    }
    return 'draw';
}

// ---------------------------------------------------------------------
// Wait for a click (as a Promise).
// Resolve with the index of the next click on an empty cell
// (or with null if time runs out, once you add timeoutMs).
// You are given a starter version, but you need to modify it so that
// it keeps waiting for another click if the clicked cell is not empty.
// ---------------------------------------------------------------------
// If a timeout was given, stop waiting and resolve with null once
// timeoutMs has passed. (Does nothing if the promise already resolved.)
// ---------------------------------------------------------------------
function addTimeout(timeoutMs, stop, resolve) {
    if (timeoutMs === undefined) {
        return;
    }
    setTimeout(() => {
        stop();
        resolve(null);
    }, timeoutMs);
}

// ---------------------------------------------------------------------
// Wait for a click (as a Promise).
// Resolve with the index of the next click on an empty cell,
// or with null if timeoutMs passes first.
// ---------------------------------------------------------------------
function waitForClick(board, timeoutMs) {
    return new Promise((resolve) => {
        const stop = onCellClick((index) => {
            // Ignoring clicks on taken cells and waiting for another click
            if (board[index] !== null) {
                return;
            }
            stop();
            resolve(index);
        });
        addTimeout(timeoutMs, stop, resolve);
    });
}

// ---------------------------------------------------------------------
// Resolve with the next message whose type is in the `types` array,
// or with null if timeoutMs passes first.
// ---------------------------------------------------------------------
function waitForMessage(types, timeoutMs) {
    return new Promise((resolve) => {
        const stop = conn.onMessage((msg) => {
            // Ignoring messages of other types and waiting for the next one
            if (!types.includes(msg.type)) {
                return;
            }
            stop();
            resolve(msg);
        });
        addTimeout(timeoutMs, stop, resolve);
    });
}


// ---------------------------------------------------------------------
// Host: wait for 'hello', remember who sent it (opponentId),
//       reply 'welcome', then call playGame('X').
// Guest: send 'hello' every second until a 'welcome' addressed to
//        this tab arrives, set opponentId to its sender,
//        then call playGame('O').
// ---------------------------------------------------------------------
async function startAsHost() {
    setLabel('game-over-lbl', 'Waiting for someone to join...');
    // Waiting for a guest to say hello, then remembering who sent it
    const hello = await waitForMessage(['hello']);
    opponentId = hello.from;
    conn.send({ type: 'welcome', to: opponentId });
    playGame('X');
}

async function startAsGuest() {
    setLabel('game-over-lbl', 'Looking for a host...');
    // Saying hello every second until a welcome addressed to this tab arrives
    let welcome = null;
    while (welcome === null || welcome.to !== conn.id) {
        conn.send({ type: 'hello' });
        welcome = await waitForMessage(['welcome'], 1000);
    }
    opponentId = welcome.from;
    playGame('O');
}


// ---------------------------------------------------------------------
// The game loop. myMark is 'X' (host) or 'O' (guest) 
// ---------------------------------------------------------------------
// Put a mark on the board array and show it in the matching cell
// ---------------------------------------------------------------------
function placeMark(board, index, mark) {
    board[index] = mark;
    setCell(index, mark);
}

// ---------------------------------------------------------------------
// Show the end-of-game message from this player's point of view
// ---------------------------------------------------------------------
function showResult(winner, myMark) {
    if (winner === 'draw') {
        setLabel('game-over-lbl', "It's a draw!");
    } else if (winner === myMark) {
        setLabel('game-over-lbl', 'You win!');
    } else {
        setLabel('game-over-lbl', 'You lose.');
    }
}

// ---------------------------------------------------------------------
// The game loop. myMark is 'X' (host) or 'O' (guest)
// ---------------------------------------------------------------------
async function playGame(myMark) {
    const board = [null, null, null, null, null, null, null, null, null];
    let turn = 'X';
    let moveNumber = 0;
    setLabel('me-lbl', myMark);
    setLabel('game-over-lbl', '');

    while (checkWinner(board) === null) {
        setLabel('next-lbl', turn);
        const stopCountdown = startCountdown(TURN_TIME_MS);
        if (turn === myMark) {
            // My turn: wait for a click within the time limit
            const index = await waitForClick(board, TURN_TIME_MS);
            stopCountdown();
            if (index === null) {
                // Out of time: tell the opponent and end the game
                conn.send({ type: 'forfeit' });
                setLabel('game-over-lbl', 'You ran out of time. You lose.');
                return;
            }
            placeMark(board, index, myMark);
            conn.send({ type: 'move', index, n: moveNumber });
        } else {
            // Opponent's turn: extra second so their message can arrive
            const moveMessage = await waitForMessage(['move', 'forfeit'], TURN_TIME_MS + 1000);
            stopCountdown();
            if (moveMessage === null || moveMessage.type === 'forfeit') {
                setLabel('game-over-lbl', 'No move from your opponent in time. You win!');
                return;
            }
            placeMark(board, moveMessage.index, turn);
        }
        moveNumber++;
        turn = turn === 'X' ? 'O' : 'X';
    }
    showResult(checkWinner(board), myMark);
}


// ---------------------------------------------------------------------
// Show the seconds left in 'timer-lbl'. Return a function that stops it.
// ---------------------------------------------------------------------
function startCountdown(ms) {
    const endTime = Date.now() + ms;
    const show = () => {
        const secondsLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
        setLabel('timer-lbl', secondsLeft);
    };
    show();
    // This will call show every 0.25 seconds
    const interval = setInterval(show, 250);
    return () => {
        // Stops the interval and clears the label
        clearInterval(interval);
        setLabel('timer-lbl', '');
    };
}
