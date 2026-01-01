const amqp = require('amqplib'); // Thư viện RabbitMQ
const mongoose = require('mongoose'); // Thư viện Mongoose cho MongoDB

const RABBITMQ_URL = 'amqp://localhost'; // URL kết nối RabbitMQ
const QUEUE = 'messages'; // Tên queue RabbitMQ
const MONGO_URI = "mongodb://localhost:27017/rabbitmq_example"; // URL kết nối MongoDB

let connection;
let channel;

// Kết nối MongoDB
mongoose.connect(MONGO_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));


// Định nghĩa Message Schema
const messageSchema = new mongoose.Schema({
    id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    content: { type: String, required: true },
    metadata: { type: Object, required: false },
    timestamp: { type: Date, required: true },
});

const Message = mongoose.model('Message', messageSchema);

// Khởi tạo kết nối và channel đến RabbitMQ
async function connectRabbitMQ() {
    try {
        connection = await amqp.connect(RABBITMQ_URL);
        channel = await connection.createChannel();

        // Đảm bảo queue 'messages' tồn tại
        await channel.assertQueue(QUEUE, { durable: true });
        console.log('Connected to RabbitMQ and waiting for messages...');

        // Lắng nghe và xử lý tin nhắn từ queue
        channel.consume(QUEUE, async (msg) => {
            if (msg !== null) {
                const messageContent = JSON.parse(msg.content.toString()); // Giải mã tin nhắn
                console.log('Message received:', messageContent);

                try {
                    // Lưu tin nhắn vào MongoDB
                    const savedMessage = await Message.create({
                        ...messageContent,
                        metadata: { source: 'RabbitMQ', priority: 'High' },
                    });
                    console.log('Message saved to MongoDB:', savedMessage);
                } catch (err) {
                    console.error('Error saving message to MongoDB:', err);
                }

                // Xác nhận tin nhắn đã được xử lý
                channel.ack(msg);
            }
        });
    } catch (err) {
        console.error('Error connecting to RabbitMQ:', err);
    }
}

// Khởi tạo RabbitMQ khi ứng dụng bắt đầu
connectRabbitMQ().catch(console.error);
