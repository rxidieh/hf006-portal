# GUIA DE IMPLEMENTAÇÃO — PORTAL HF-006

## Visão Geral da Arquitetura

```
[Placa HF-006 / ESP32]
        |
    MQTT (JSON)
        |
[HiveMQ Broker]
        |
[Backend Node.js - Render]
    |         |
 REST API   SSE Live
    |         |
[Frontend React - Render Static]
    |
[MongoDB Atlas]
```

---

## PASSO 1 — Preparar o Repositório Git

```bash
# No seu computador
git init hf006-portal
cd hf006-portal
# Copie os arquivos do projeto para esta pasta
git add .
git commit -m "Inicial: Portal HF-006"

# Crie repositório no GitHub (github.com) e faça push
git remote add origin https://github.com/SEU_USUARIO/hf006-portal.git
git push -u origin main
```

---

## PASSO 2 — Configurar MongoDB Atlas (gratuito)

1. Acesse **https://www.mongodb.com/cloud/atlas** → "Try Free"
2. Crie uma conta e um cluster **FREE (M0)**
3. Em **Network Access** → Add IP Address → `0.0.0.0/0` (permite qualquer IP)
4. Em **Database Access** → Add New Database User → anote usuário e senha
5. Em **Clusters** → Connect → Drivers → copie a connection string:
   ```
   mongodb+srv://USUARIO:SENHA@cluster0.xxxxx.mongodb.net/hf006portal
   ```

---

## PASSO 3 — Configurar HiveMQ (Broker MQTT)

### Opção A — Broker Público (testes, sem senha)
- **Host:** `broker.hivemq.com`
- **Porta:** `1883`
- **Sem autenticação** — qualquer pessoa com o tópico consegue publicar

### Opção B — HiveMQ Cloud (recomendado para produção)
1. Acesse **https://www.hivemq.com/cloud/** → "Start for free"
2. Crie um cluster **FREE** (até 100 conexões)
3. Em **Access Management** → Add Credential → crie usuário e senha
4. Anote:
   - Host: `xxxxxx.s1.eu.hivemq.cloud`
   - Porta TLS: `8883`
   - Usuário e senha criados

> ⚠️ Para HiveMQ Cloud, altere no backend:
> ```
> MQTT_BROKER=mqtts://SEU_HOST.hivemq.cloud
> MQTT_PORT=8883
> MQTT_USERNAME=seu_usuario
> MQTT_PASSWORD=sua_senha
> ```
> E no firmware (requer biblioteca WiFiClientSecure):
> ```cpp
> const char* MQTT_BROKER = "SEU_HOST.hivemq.cloud";
> const int   MQTT_PORT   = 8883;
> const char* MQTT_USER   = "seu_usuario";
> const char* MQTT_PASS   = "sua_senha";
> ```

---

## PASSO 4 — Deploy no Render

### 4.1 — Criar conta
- Acesse **https://render.com** → Sign up with GitHub

### 4.2 — Deploy do Backend (Node.js)

1. Dashboard → **New +** → **Web Service**
2. Conecte seu repositório GitHub
3. Configure:
   - **Name:** `hf006-backend`
   - **Root Directory:** `backend`
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free
4. Em **Environment Variables**, adicione:
   | Key | Value |
   |-----|-------|
   | `MONGODB_URI` | sua connection string do Atlas |
   | `JWT_SECRET` | uma string aleatória longa (ex: `minha-chave-super-secreta-2024`) |
   | `MQTT_BROKER` | `mqtt://broker.hivemq.com` |
   | `MQTT_CLIENT_ID` | `hf006-portal-prod` |
   | `FRONTEND_URL` | `https://hf006-frontend.onrender.com` (preencha depois) |
5. Clique em **Create Web Service**
6. Aguarde o deploy. Anote a URL, ex: `https://hf006-backend.onrender.com`

### 4.3 — Deploy do Frontend (React)

1. Dashboard → **New +** → **Static Site**
2. Conecte o mesmo repositório
3. Configure:
   - **Name:** `hf006-frontend`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `build`
4. Em **Environment Variables**, adicione:
   | Key | Value |
   |-----|-------|
   | `REACT_APP_API_URL` | `https://hf006-backend.onrender.com/api` |
5. Clique em **Create Static Site**
6. Anote a URL, ex: `https://hf006-frontend.onrender.com`

### 4.4 — Atualizar FRONTEND_URL no backend
- Volte ao serviço backend no Render
- Environment → atualize `FRONTEND_URL` com a URL do frontend
- O serviço irá fazer redeploy automaticamente

---

## PASSO 5 — Configurar o Firmware ESP32

### 5.1 — Instalar Arduino IDE e Bibliotecas

1. Baixe o **Arduino IDE** em https://www.arduino.cc/en/software
2. Em **File → Preferences**, adicione a URL do ESP32:
   ```
   https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
   ```
3. **Tools → Board → Boards Manager** → pesquise "esp32" → instale **esp32 by Espressif Systems**
4. Instale as bibliotecas via **Sketch → Include Library → Manage Libraries**:
   - `PubSubClient` by Nick O'Leary
   - `ArduinoJson` by Benoit Blanchon

### 5.2 — Configurar o Firmware

Abra o arquivo `firmware/HF006_firmware.ino` e edite as linhas:

```cpp
// Wi-Fi — substitua com seus dados
const char* WIFI_SSID     = "NOME_DA_SUA_REDE";
const char* WIFI_PASSWORD = "SENHA_DA_SUA_REDE";

// ID único desta placa — deve bater com o clientId cadastrado no portal
const char* BOARD_ID = "hf006-001";  // Ex: "hf006-fabrica-1"
```

### 5.3 — Gravar na placa

1. Conecte a HF-006 via USB (cabo micro-USB)
2. **Tools → Board** → selecione **ESP32 Dev Module**
3. **Tools → Port** → selecione a porta COM/ttyUSB da placa
4. Clique em **Upload** (botão →)
5. Abra o **Serial Monitor** (115200 baud) e verifique:
   ```
   == HF-006 Firmware v1.0.0 ==
   Conectando ao WiFi: NOME_DA_REDE............
   WiFi OK — IP: 192.168.1.100
   Conectando MQTT: broker.hivemq.com:1883... OK
   ```

---

## PASSO 6 — Primeiros Passos no Portal

1. Acesse a URL do frontend no Render
2. Clique em **Criar Conta** — o primeiro usuário cadastrado vira **Administrador**
3. No menu lateral, vá em **Gerenciar Placas** → **Nova Placa**
4. Preencha:
   - **Nome:** nome amigável (ex: "Painel Principal")
   - **Client ID:** deve ser EXATAMENTE o `BOARD_ID` do firmware (ex: `hf006-001`)
   - **Cliente Vinculado:** selecione o dono da placa
5. Clique em **Salvar**
6. A placa aparecerá no menu lateral. Clique nela para abrir o painel de controle

---

## Formato JSON das Mensagens MQTT

### Placa → Portal

**Status** (`hf006/{id}/status`):
```json
{
  "id": "hf006-001",
  "online": true,
  "fw": "1.0.0",
  "ip": "192.168.1.100",
  "rssi": -65,
  "uptime": 3600,
  "outputs": { "1": false, "2": true, "3": false, "4": false, "5": false, "6": false },
  "inputs":  { "1": false, "2": true,  "3": false, "4": false, "5": false, "6": false, "7": false, "8": false }
}
```

**Entradas Digitais** (`hf006/{id}/inputs`):
```json
{ "id": "hf006-001", "ts": 12345, "1": false, "2": true, "3": false, "4": false, "5": false, "6": false, "7": false, "8": false }
```

**Entradas Analógicas** (`hf006/{id}/analog`):
```json
{ "id": "hf006-001", "ts": 12345, "1": 2048, "v1": 5.00, "2": 1024, "v2": 2.50 }
```

**Online/Offline** (`hf006/{id}/online`) — retained:
```json
{ "online": true,  "id": "hf006-001" }
{ "online": false, "id": "hf006-001" }  ← LWT automático ao desconectar
```

### Portal → Placa

**Acionar relé** (`hf006/{id}/outputs`):
```json
{ "relay": 1, "state": true }   ← liga relé 1
{ "relay": 3, "state": false }  ← desliga relé 3
```

**Múltiplos relés** (`hf006/{id}/outputs`):
```json
{ "relays": { "1": true, "2": false, "3": true } }
```

**Comandos** (`hf006/{id}/cmd`):
```json
{ "cmd": "reset" }           ← reinicia o ESP32
{ "cmd": "status" }          ← solicita publicação do status
{ "cmd": "pwm", "value": 128 } ← controle PWM (0-255)
```

---

## Estrutura de Arquivos do Projeto

```
hf006-portal/
├── backend/
│   ├── src/
│   │   ├── index.js              ← Servidor Express principal
│   │   ├── config/
│   │   │   ├── database.js       ← Conexão MongoDB
│   │   │   └── mqtt.js           ← Cliente MQTT + SSE
│   │   ├── models/
│   │   │   ├── User.js           ← Schema de usuários
│   │   │   └── Board.js          ← Schema de placas
│   │   ├── middleware/
│   │   │   └── auth.js           ← JWT middleware
│   │   └── routes/
│   │       ├── auth.js           ← Login/Register
│   │       ├── users.js          ← CRUD usuários
│   │       └── boards.js         ← CRUD placas + MQTT
│   └── package.json
├── frontend/
│   ├── public/index.html
│   └── src/
│       ├── App.js                ← Roteamento
│       ├── index.js
│       ├── index.css             ← Tema dark orange/blue
│       ├── context/
│       │   └── AuthContext.js    ← Auth global
│       ├── components/layout/
│       │   ├── Layout.js
│       │   ├── Layout.css
│       │   ├── Sidebar.js        ← Menu estilo Explorer
│       │   └── Sidebar.css
│       └── pages/
│           ├── Login.js
│           ├── Register.js
│           ├── Auth.css
│           ├── Dashboard.js      ← Visão geral
│           ├── Dashboard.css
│           ├── BoardDetail.js    ← Painel de controle da placa
│           ├── BoardDetail.css
│           ├── Users.js          ← Gestão de clientes
│           ├── BoardsManage.js   ← Gestão de placas
│           └── BoardsManage.css
├── firmware/
│   └── HF006_firmware.ino        ← Firmware Arduino ESP32
└── render.yaml                   ← Configuração Render
```

---

## API REST — Endpoints

| Método | Endpoint | Descrição | Auth |
|--------|----------|-----------|------|
| POST | `/api/auth/register` | Criar conta | — |
| POST | `/api/auth/login` | Login | — |
| GET | `/api/auth/me` | Dados do usuário logado | ✓ |
| GET | `/api/users` | Listar usuários | Admin |
| POST | `/api/users` | Criar usuário | Admin |
| PUT | `/api/users/:id` | Editar usuário | Admin |
| DELETE | `/api/users/:id` | Desativar usuário | Admin |
| GET | `/api/boards` | Listar placas | ✓ |
| POST | `/api/boards` | Cadastrar placa | Admin |
| PUT | `/api/boards/:id` | Editar placa | Admin |
| DELETE | `/api/boards/:id` | Desativar placa | Admin |
| GET | `/api/boards/:id/state` | Estado ao vivo | ✓ |
| POST | `/api/boards/:id/outputs` | Comandar saída | ✓ |
| GET | `/api/boards/:id/stream` | SSE live stream | ✓ |

---

## Testando com MQTT Explorer

Para verificar as mensagens MQTT sem a placa física, use o **MQTT Explorer** (https://mqtt-explorer.com):

1. Conecte em `broker.hivemq.com:1883`
2. Publique no tópico `hf006/hf006-001/status`:
   ```json
   {"id":"hf006-001","online":true,"fw":"1.0.0","ip":"192.168.0.1","rssi":-60,"uptime":100,"outputs":{"1":false,"2":false,"3":false,"4":false,"5":false,"6":false},"inputs":{"1":false,"2":false,"3":false,"4":false,"5":false,"6":false,"7":false,"8":false}}
   ```
3. O portal deverá exibir a placa como Online em tempo real

---

## Troubleshooting

| Problema | Solução |
|----------|---------|
| Backend não conecta ao MongoDB | Verifique se o IP `0.0.0.0/0` foi liberado no Atlas |
| MQTT não conecta | Teste primeiro com broker público sem senha |
| Placa não aparece online no portal | Confirme que `BOARD_ID` no firmware é igual ao `clientId` cadastrado |
| Relés não acionam | Verifique conexão MQTT — use MQTT Explorer para publicar manualmente |
| Render adormece (free tier) | Normal — demora ~30s na primeira requisição. Considere plano pago |
| SSE não funciona | Verifique se CORS está configurado corretamente no backend |
