# Simple Telegram Channel Listener

Paprastas Telegram kanalo klausytojas, kuris logina žinutes į console. Supaprastinta versija, panaši į `/home/mrz/tg-listener/` Python implementaciją.

## Funkcionalumas

- ✅ Multi-account palaikymas
- ✅ Paprastas console logging su timestamp
- ✅ TOML konfigūracijos failai
- ✅ Message delay skaičiavimas
- ✅ Auto-reconnect su exponential backoff
- ✅ Datacenter info rodymas
- ❌ Nėra database
- ❌ Nėra GraphQL
- ❌ Nėra Express/tRPC server
- ❌ Nėra Redis
- ❌ Nėra Winston logger

## Priklausomybės

Tik 3 dependencies:
- `dotenv` - Environment variables
- `teleproto` - Telegram MTProto client
- `toml` - TOML config parser

## Instaliavimas

```bash
# 1. Instaliuoti priklausomybes
pnpm install
# arba
npm install

# 2. Sukurti config failus
cp config/accounts.toml.example config/accounts.toml
cp config/channels.toml.example config/channels.toml

# 3. Redaguoti config/accounts.toml su savo Telegram credentials
# 4. Redaguoti config/channels.toml su monitoruojamų kanalų ID
```

## Konfigūracija

### accounts.toml

```toml
[[accounts]]
id = "main_account"
phone = "+1234567890"
api_id = 12345678
api_hash = "your_api_hash_here"
```

**Kaip gauti API credentials:**
1. Eiti į https://my.telegram.org/apps
2. Prisijungti su telefono numeriu
3. Sukurti naują aplikaciją
4. Nukopijuoti `api_id` ir `api_hash`

### channels.toml

```toml
[[channels]]
id = -1001234567890
label = "Trading Signals"
```

**Kaip rasti channel ID:**
1. Persiųsti žinutę iš kanalo į `@userinfobot` Telegram'e
2. Arba naudoti `@getidsbot`
3. Channel ID yra neigiamas skaičius (pvz., -1001234567890)

**Pastaba:** Jei nebus `channels.toml` arba jis bus tuščias, sistema veiks debug režimu ir loginsi VISAS žinutes.

## Session failai

Session failai turi būti sukurti prieš paleidžiant. Galite naudoti Python versiją session'ams sukurti:

```bash
# Naudoti Python versiją login'ui
cd /home/mrz/tg-listener
.venv/bin/python3 listener.py --login

# Session failai bus sukurti sessions_py/ directory
# Nukopijuoti juos į TypeScript projekto sessions/ directory
cp sessions_py/tl_*.session /home/mrz/channel-handler-service/sessions/
```

Arba galite sukurti login script'ą TypeScript versijoje (TODO).

## Paleidimas

```bash
# Development režimas (su auto-reload)
pnpm dev

# Build
pnpm build

# Production
pnpm start
```

## Output pavyzdys

```
[16:23:45.123] Starting Telegram Channel Listener...
[16:23:45.125] Monitoring 2 channels:
  Trading Signals (ID: -1001234567890)
  Pump Channel (ID: -1009876543210)
[16:23:45.200] Connecting main_account...
[16:23:45.678] [OK] main_account = John (ID: 123456789) on DC4 (192.168.1.1)
[16:23:45.700] Connecting backup_account...
[16:23:46.123] [OK] backup_account = Jane (ID: 987654321) on DC5 (192.168.2.2)
[16:23:46.125] Connected 2/2 accounts
[16:23:46.126] Listening... (Ctrl+C to stop)
================================================================================
[16:24:15.234] msg=789456 ch=-1001234567890 acc=main_account DC4(192.168.1.1) (Amsterdam) sent=16:24:15.123 delay=111ms
[16:24:15.235] msg=789457 ch=-1001234567890 acc=backup_account DC5(192.168.2.2) (Singapore) sent=16:24:15.123 delay=112ms
[16:25:30.456] msg=789500 ch=-1009876543210 acc=main_account DC4(192.168.1.1) (Amsterdam) sent=16:25:30.400 delay=56ms
```

## Projekto struktūra

```
channel-handler-service/
├── config/
│   ├── accounts.toml.example    # Account config pavyzdys
│   ├── channels.toml.example    # Channels config pavyzdys
│   ├── accounts.toml           # Jūsų accounts (gitignored)
│   └── channels.toml           # Jūsų channels (gitignored)
├── sessions/                   # Session failai (gitignored)
│   ├── tl_main_account.session
│   └── tl_backup_account.session
├── src/
│   ├── index.ts               # Main entry point
│   ├── messageHandler.ts      # Simple message logger
│   ├── config/
│   │   └── toml-loader.ts     # TOML config loader
│   ├── mtproto/
│   │   ├── client.ts          # MTProto client (simplified)
│   │   ├── accountManager.ts  # Multi-account manager (simplified)
│   │   ├── sessionManager.ts  # Session persistence
│   │   └── types.ts          # Type definitions
│   └── utils/
│       └── timestamp.ts       # Timestamp formatter
├── package.json
├── tsconfig.json
└── README.md
```

## Skirtumas nuo Python versijos

| Funkcija | Python (tg-listener) | TypeScript (channel-handler-service) |
|----------|----------------------|-------------------------------------|
| Kalba | Python 3 + Telethon | TypeScript + teleproto |
| Config | TOML | TOML |
| Logging | print() | console.log() |
| Multi-account | ✅ | ✅ |
| Session failai | sessions_py/ | sessions/ |
| Reconnection | ❌ | ✅ (auto, exponential backoff) |
| Database | ❌ | ❌ |
| HTTP Server | ❌ | ❌ |

## Troubleshooting

### Nėra session failų
```
[16:23:45.678] [FAIL] main_account: No session found.
Please login first using Python version or create a login script.
```

**Sprendimas:** Sukurti session failus su Python versija arba sukurti login script.

### Nėra konfigūracijos
```
Error: Accounts configuration not found: /path/to/config/accounts.toml
```

**Sprendimas:**
```bash
cp config/accounts.toml.example config/accounts.toml
# Redaguoti accounts.toml
```

### Neranda modulių
```
Error: Cannot find module 'toml'
```

**Sprendimas:**
```bash
pnpm install
```

## Palyginti su sudėtinga versija

**Prieš (sudėtinga):**
- 60+ failų
- 25+ dependencies
- Express + tRPC + GraphQL + Redis + SQLite
- Winston logger su daily rotate
- Buy executor, token parser, admin notifier
- Database migrations
- ~5000+ eilučių kodo

**Dabar (paprasta):**
- ~10 failų
- 3 dependencies
- Tik Telegram connection + console logging
- TOML config
- ~500 eilučių kodo

## Licenzija

MIT
