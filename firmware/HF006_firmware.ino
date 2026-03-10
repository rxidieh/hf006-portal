/*
 * FIRMWARE HF-006 v1.0.0
 * Portal MQTT - Comunicação JSON
 * 
 * Bibliotecas necessárias (Arduino IDE Library Manager):
 *   - PubSubClient by Nick O'Leary
 *   - ArduinoJson by Benoit Blanchon
 *   - WiFi (já incluída no ESP32 core)
 * 
 * Board: ESP32 Dev Module
 * Upload Speed: 115200
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// =====================================================
// CONFIGURAÇÕES — EDITE AQUI
// =====================================================

// Wi-Fi
const char* WIFI_SSID     = "SEU_WIFI";
const char* WIFI_PASSWORD = "SUA_SENHA_WIFI";

// MQTT Broker (HiveMQ público para testes)
const char* MQTT_BROKER   = "broker.hivemq.com";
const int   MQTT_PORT     = 1883;
const char* MQTT_USER     = "";        // vazio para broker público
const char* MQTT_PASS     = "";        // vazio para broker público

// ID único desta placa — DEVE ser igual ao clientId cadastrado no portal
const char* BOARD_ID      = "hf006-001";

// Intervalo de publicação do status (ms)
const unsigned long STATUS_INTERVAL = 2000;

// =====================================================
// PINAGEM HF-006 (conforme manual)
// =====================================================

// Entradas digitais (opto-isoladas)
const int PIN_IN[8] = { 36, 39, 32, 33, 25, 26, 27, 14 };

// Saídas a relé
const int PIN_RELAY[6] = { 4, 16, 17, 18, 19, 23 };

// Entradas analógicas
const int PIN_AN[2] = { 35, 34 };

// Saída PWM
const int PIN_PWM = 15;

// LED de status (built-in ESP32)
const int PIN_LED = 2;

// =====================================================
// TÓPICOS MQTT
// =====================================================
char TOPIC_STATUS[64];
char TOPIC_INPUTS[64];
char TOPIC_ANALOG[64];
char TOPIC_OUTPUTS[64];  // subscribe
char TOPIC_CMD[64];      // subscribe
char TOPIC_ONLINE[64];

// =====================================================
// VARIÁVEIS GLOBAIS
// =====================================================
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

unsigned long lastStatusTime = 0;
unsigned long lastAnalogTime = 0;
bool relayStates[6] = { false };
int  lastInputStates[8] = { -1 };  // -1 = não lido ainda

// =====================================================
// SETUP
// =====================================================
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n== HF-006 Firmware v1.0.0 ==");

  // Configura tópicos
  snprintf(TOPIC_STATUS,  64, "hf006/%s/status",  BOARD_ID);
  snprintf(TOPIC_INPUTS,  64, "hf006/%s/inputs",  BOARD_ID);
  snprintf(TOPIC_ANALOG,  64, "hf006/%s/analog",  BOARD_ID);
  snprintf(TOPIC_OUTPUTS, 64, "hf006/%s/outputs", BOARD_ID);
  snprintf(TOPIC_CMD,     64, "hf006/%s/cmd",     BOARD_ID);
  snprintf(TOPIC_ONLINE,  64, "hf006/%s/online",  BOARD_ID);

  // Configura pinos
  for (int i = 0; i < 8; i++) {
    pinMode(PIN_IN[i], INPUT);
  }
  for (int i = 0; i < 6; i++) {
    pinMode(PIN_RELAY[i], OUTPUT);
    digitalWrite(PIN_RELAY[i], LOW);
  }
  
  // PWM (canal 0, 5kHz, 8bits)
  ledcSetup(0, 5000, 8);
  ledcAttachPin(PIN_PWM, 0);
  ledcWrite(0, 0);

  // LED status
  pinMode(PIN_LED, OUTPUT);

  // Conecta WiFi
  connectWiFi();

  // Configura MQTT
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(mqttCallback);
  mqtt.setBufferSize(512);

  connectMQTT();
}

// =====================================================
// LOOP PRINCIPAL
// =====================================================
void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (!mqtt.connected()) {
    connectMQTT();
  }
  mqtt.loop();

  unsigned long now = millis();

  // Publica entradas digitais se houve mudança
  readAndPublishInputs();

  // Publica status + analógicas periodicamente
  if (now - lastStatusTime >= STATUS_INTERVAL) {
    lastStatusTime = now;
    publishStatus();
    publishAnalog();
  }

  // Pisca LED quando online
  digitalWrite(PIN_LED, (millis() / 1000) % 2);
}

// =====================================================
// WIFI
// =====================================================
void connectWiFi() {
  Serial.printf("Conectando ao WiFi: %s", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 30) {
    delay(500);
    Serial.print(".");
    tries++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\nWiFi OK — IP: %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\nWiFi FALHOU — tentando novamente em 5s");
    delay(5000);
  }
}

// =====================================================
// MQTT CONNECT
// =====================================================
void connectMQTT() {
  char clientId[64];
  snprintf(clientId, 64, "%s-%04X", BOARD_ID, random(0xFFFF));

  // Mensagem LWT (Last Will Testament) — enviada ao desconectar
  char lwtPayload[64];
  snprintf(lwtPayload, 64, "{\"online\":false,\"id\":\"%s\"}", BOARD_ID);

  Serial.printf("Conectando MQTT: %s:%d... ", MQTT_BROKER, MQTT_PORT);

  while (!mqtt.connected()) {
    bool ok;
    if (strlen(MQTT_USER) > 0) {
      ok = mqtt.connect(clientId, MQTT_USER, MQTT_PASS, TOPIC_ONLINE, 1, true, lwtPayload);
    } else {
      ok = mqtt.connect(clientId, nullptr, nullptr, TOPIC_ONLINE, 1, true, lwtPayload);
    }

    if (ok) {
      Serial.println("OK");
      // Subscribe nos tópicos de comando
      mqtt.subscribe(TOPIC_OUTPUTS);
      mqtt.subscribe(TOPIC_CMD);
      // Publica online
      char onlineMsg[64];
      snprintf(onlineMsg, 64, "{\"online\":true,\"id\":\"%s\"}", BOARD_ID);
      mqtt.publish(TOPIC_ONLINE, onlineMsg, true);
      publishStatus();
    } else {
      Serial.printf("FALHOU (rc=%d), tentando em 5s...\n", mqtt.state());
      delay(5000);
    }
  }
}

// =====================================================
// CALLBACK MQTT (recebe comandos do portal)
// =====================================================
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  // Copia payload para string
  char msg[256];
  unsigned int len = min(length, (unsigned int)255);
  memcpy(msg, payload, len);
  msg[len] = '\0';

  Serial.printf("[MQTT] %s: %s\n", topic, msg);

  StaticJsonDocument<256> doc;
  DeserializationError err = deserializeJson(doc, msg);
  if (err) {
    Serial.printf("JSON erro: %s\n", err.c_str());
    return;
  }

  // Tópico de saídas: {"relay": 1, "state": true}
  if (strcmp(topic, TOPIC_OUTPUTS) == 0) {
    if (doc.containsKey("relay") && doc.containsKey("state")) {
      int relay = doc["relay"].as<int>() - 1;  // 1-based → 0-based
      bool state = doc["state"].as<bool>();
      if (relay >= 0 && relay < 6) {
        setRelay(relay, state);
        Serial.printf("Relay %d = %s\n", relay + 1, state ? "ON" : "OFF");
      }
    }
    // Múltiplos relés: {"relays": {"1": true, "2": false, ...}}
    if (doc.containsKey("relays")) {
      JsonObject relays = doc["relays"];
      for (JsonPair kv : relays) {
        int relay = atoi(kv.key().c_str()) - 1;
        if (relay >= 0 && relay < 6) {
          setRelay(relay, kv.value().as<bool>());
        }
      }
    }
  }

  // Tópico de comando geral
  if (strcmp(topic, TOPIC_CMD) == 0) {
    const char* cmd = doc["cmd"];
    if (cmd) {
      if (strcmp(cmd, "reset") == 0) {
        Serial.println("Resetando ESP32...");
        delay(500);
        ESP.restart();
      } else if (strcmp(cmd, "status") == 0) {
        publishStatus();
      } else if (strcmp(cmd, "pwm") == 0) {
        int duty = doc["value"] | 0;
        duty = constrain(duty, 0, 255);
        ledcWrite(0, duty);
        Serial.printf("PWM duty = %d\n", duty);
      }
    }
  }
}

// =====================================================
// ACIONAR RELÉ
// =====================================================
void setRelay(int index, bool state) {
  if (index < 0 || index >= 6) return;
  relayStates[index] = state;
  digitalWrite(PIN_RELAY[index], state ? HIGH : LOW);
}

// =====================================================
// LER E PUBLICAR ENTRADAS DIGITAIS
// =====================================================
void readAndPublishInputs() {
  bool changed = false;
  int currentStates[8];

  for (int i = 0; i < 8; i++) {
    currentStates[i] = digitalRead(PIN_IN[i]);
    if (currentStates[i] != lastInputStates[i]) {
      changed = true;
    }
  }

  if (changed) {
    for (int i = 0; i < 8; i++) lastInputStates[i] = currentStates[i];
    publishInputs(currentStates);
  }
}

// =====================================================
// PUBLICAR ENTRADAS DIGITAIS
// =====================================================
void publishInputs(int states[]) {
  StaticJsonDocument<256> doc;
  doc["id"] = BOARD_ID;
  doc["ts"] = millis();

  for (int i = 0; i < 8; i++) {
    char key[8];
    snprintf(key, 8, "%d", i + 1);
    doc[key] = (states[i] == HIGH);
  }

  char buf[256];
  serializeJson(doc, buf);
  mqtt.publish(TOPIC_INPUTS, buf);
}

// =====================================================
// PUBLICAR ENTRADAS ANALÓGICAS
// =====================================================
void publishAnalog() {
  StaticJsonDocument<128> doc;
  doc["id"] = BOARD_ID;
  doc["ts"] = millis();

  for (int i = 0; i < 2; i++) {
    // Média de 10 leituras para reduzir ruído
    long sum = 0;
    for (int j = 0; j < 10; j++) sum += analogRead(PIN_AN[i]);
    int val = sum / 10;
    char key[4];
    snprintf(key, 4, "%d", i + 1);
    doc[key] = val;
    // Tensão aproximada (0–10V → 0–4095 ADC com divisor de tensão 68k/33k)
    char voltKey[8];
    snprintf(voltKey, 8, "v%d", i + 1);
    doc[voltKey] = round((val / 4095.0) * 1000) / 100.0;
  }

  char buf[128];
  serializeJson(doc, buf);
  mqtt.publish(TOPIC_ANALOG, buf);
}

// =====================================================
// PUBLICAR STATUS COMPLETO
// =====================================================
void publishStatus() {
  StaticJsonDocument<512> doc;
  doc["id"]     = BOARD_ID;
  doc["online"] = true;
  doc["fw"]     = "1.0.0";
  doc["ip"]     = WiFi.localIP().toString();
  doc["rssi"]   = WiFi.RSSI();
  doc["uptime"] = millis() / 1000;
  doc["heap"]   = ESP.getFreeHeap();

  // Estado das saídas
  JsonObject outputs = doc.createNestedObject("outputs");
  for (int i = 0; i < 6; i++) {
    char key[4];
    snprintf(key, 4, "%d", i + 1);
    outputs[key] = relayStates[i];
  }

  // Estado das entradas
  JsonObject inputs = doc.createNestedObject("inputs");
  for (int i = 0; i < 8; i++) {
    char key[4];
    snprintf(key, 4, "%d", i + 1);
    inputs[key] = (digitalRead(PIN_IN[i]) == HIGH);
  }

  char buf[512];
  serializeJson(doc, buf);
  mqtt.publish(TOPIC_STATUS, buf);
}
