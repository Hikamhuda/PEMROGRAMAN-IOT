const express = require('express');
const mqtt = require('mqtt');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// MySQL Connection Pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '', // Sesuaikan dengan password MySQL Anda
  database: 'iot_monitoring',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Data storage
let sensorData = {
  suhu: 0,
  kelembaban: 0,
  kecerahan: 0,
  status_lampu: "0",
  timestamp: new Date().toISOString()
};

// MQTT Configuration
const MQTT_BROKER = 'mqtt://broker.hivemq.com';
const MQTT_TOPIC_DATA = 'UTS-pemrograman-iot/hikam/data';
const MQTT_TOPIC_CONTROL = 'UTS-pemrograman-iot/hikam/control';

// Connect to MQTT Broker
const mqttClient = mqtt.connect(MQTT_BROKER);

mqttClient.on('connect', () => {
  console.log('Connected to MQTT Broker');
  mqttClient.subscribe(MQTT_TOPIC_DATA, (err) => {
    if (!err) {
      console.log(`Subscribed to topic: ${MQTT_TOPIC_DATA}`);
    }
  });
});

mqttClient.on('message', async (topic, message) => {
  if (topic === MQTT_TOPIC_DATA) {
    try {
      const data = JSON.parse(message.toString());
      sensorData = {
        ...data,
        timestamp: new Date().toISOString()
      };
      
      // Simpan ke database
      await saveToDatabase(data);
      
      console.log('Data received and saved:', sensorData);
    } catch (error) {
      console.error('Error parsing MQTT message:', error);
    }
  }
});

// Fungsi untuk menyimpan data ke database
async function saveToDatabase(data) {
  try {
    const query = 'INSERT INTO data_sensor (suhu, humidity, lux, timestamp) VALUES (?, ?, ?, NOW())';
    await pool.execute(query, [data.suhu, data.kelembaban, data.kecerahan]);
  } catch (error) {
    console.error('Error saving to database:', error);
  }
}

// API Endpoints
app.get('/api/data', (req, res) => {
  res.json(sensorData);
});

app.get('/api/history', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM data_sensor ORDER BY timestamp DESC LIMIT 50'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// API untuk parsing data sesuai soal
app.get('/api/parsing', async (req, res) => {
  try {
    // Hitung suhu max, min, rata-rata
    const [suhuStats] = await pool.execute(`
      SELECT 
        MAX(suhu) as suhumax,
        MIN(suhu) as suhumin,
        AVG(suhu) as suhurata,
        COUNT(*) as total_data
      FROM data_sensor
    `);

    // // Ambil data dengan suhu maksimum DAN humidity maksimum
    // const [maxData] = await pool.execute(`
    //   SELECT id, suhu, humidity, lux, timestamp
    //   FROM data_sensor
    //   WHERE suhu = (SELECT MAX(suhu) FROM data_sensor)
    //   OR humidity = (SELECT MAX(humidity) FROM data_sensor)
    //   ORDER BY timestamp DESC
    //   LIMIT 5
    // `);

    // FIX: Ambil data month_year maksimum dengan GROUP BY dan ORDER BY MAX(timestamp)
    const [monthYearMax] = await pool.execute(`
      SELECT DATE_FORMAT(MAX(timestamp), '%c-%Y') AS month_year
      FROM data_sensor
      GROUP BY DATE_FORMAT(timestamp, '%c-%Y')
      ORDER BY MAX(timestamp) DESC
      LIMIT 2
    `);

    const result = {
      suhumax: suhuStats[0].suhumax || null,
      suhumin: suhuStats[0].suhumin || null,
      suhurata: suhuStats[0].suhurata ? parseFloat(suhuStats[0].suhurata).toFixed(2) : null,
      total_data: suhuStats[0].total_data || 0,
      nilai_suhu_max_humid_max: maxData.map(row => ({
        idx: row.id,
        suhun: row.suhu,
        humid: row.humidity,
        kecerahan: row.lux,
        timestamp: row.timestamp
      })),
      month_year_max: monthYearMax.map(row => ({
        month_year: row.month_year
      }))
    };

    console.log('Parsing data:', result); // Untuk debugging
    res.json(result);
  } catch (error) {
    console.error('Error parsing data:', error);
    res.status(500).json({ 
      error: 'Database error',
      message: error.message 
    });
  }
});

app.post('/api/control', (req, res) => {
  const { command } = req.body;
  
  if (command === 'ON' || command === 'OFF') {
    mqttClient.publish(MQTT_TOPIC_CONTROL, command);
    res.json({ success: true, message: `Command ${command} sent` });
  } else {
    res.status(400).json({ success: false, message: 'Invalid command' });
  }
});

// Serve dashboard
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Database connected');
});
