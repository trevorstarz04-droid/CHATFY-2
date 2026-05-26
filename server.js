const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, {
    cors: { origin: "*" }
});

app.use(express.static('public'));

// Active connections memory table
const connectedSockets = {};

io.on('connection', (socket) => {
    let internalUsername = null;

    // Triggered when any device logs into the system
    socket.on('register-user', (username) => {
        internalUsername = username;
        connectedSockets[username] = socket.id;
        
        // Put the user in a private notification room labeled after their handle
        socket.join(`user:${username}`);
        console.log(`📡 [Active Nodes: ${Object.keys(connectedSockets).length}/400+] User registered: @${username}`);
    });

    // Handle instant point-to-point text delivery matching privacy targets
    socket.on('send-private-message', (data) => {
        const { recipient, text, sender } = data;
        
        // Send the payload to the recipient's private room channel
        io.to(`user:${recipient}`).emit('receive-message', {
            sender: sender,
            text: text,
            timestamp: Date.now()
        });
    });

    // Handle user disconnects cleanly
    socket.on('disconnect', () => {
        if (internalUsername && connectedSockets[internalUsername] === socket.id) {
            delete connectedSockets[internalUsername];
            console.log(`❌ User disconnected: @${internalUsername}`);
        }
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Chatfy engine configured for high-density private routing on port ${PORT}`);
});
