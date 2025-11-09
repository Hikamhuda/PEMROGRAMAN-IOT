# IoT Dashboard Backend

Dashboard untuk monitoring sensor DHT22, LDR, dan kontrol Relay melalui MQTT.

## Instalasi

1. Install Node.js (jika belum ada)
2. Buka terminal di folder backend
3. Jalankan perintah:
```bash
npm install
```

## Menjalankan Server

```bash
npm start
```

Atau untuk development mode:
```bash
npm run dev
```

## Akses Dashboard

Buka browser dan akses: `http://localhost:3000`

## API Endpoints

- `GET /api/data` - Mendapatkan data sensor terbaru
- `GET /api/history` - Mendapatkan riwayat data sensor
- `POST /api/control` - Mengirim perintah kontrol relay
  ```json
  {
    "command": "ON" atau "OFF"
  }
  ```

## Konfigurasi

Sesuaikan konfigurasi MQTT di file `server.js` jika diperlukan:
- MQTT_BROKER
- MQTT_TOPIC_DATA
- MQTT_TOPIC_CONTROL
