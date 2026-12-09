# 🛡️🎵🎲 Discord Moderation, VC Music & Gambling Bot

A dedicated, feature-packed Discord bot built with **Discord.js v14** and **DisTube** featuring VC audio streaming, casino gambling with interactive buttons, and server moderation tools.

- **Command Prefix:** `.` (dot)
- **Starting Cash:** $1,000 in your vault (saved in `economy.json`)
- **Voice Channel Audio:** YouTube, Spotify, SoundCloud, direct URLs

---

## 🚀 Quick Setup & 24/7 Cloud Hosting

### Option A: Local Run
1. Your bot token is configured in [`.env`](.env):
   ```env
   DISCORD_TOKEN=your_token_here
   PREFIX=.
   ```
2. Start the bot:
   - Double-click [`start.bat`](start.bat), or
   - In terminal: `npm start`
3. Web dashboard & command manual will be live at `http://localhost:3000`

### Option B: Deploy to Render (100% Free 24/7 Hosting)
See the complete guide in [**`RENDER_DEPLOY.md`**](RENDER_DEPLOY.md):
1. Push to GitHub using [`push.bat`](push.bat)
2. Connect your repo on [Render.com](https://dashboard.render.com/) as a **Web Service**
3. Set `DISCORD_TOKEN` in Render Environment Variables
4. Keep awake 24/7 using free [UptimeRobot](https://uptimerobot.com) pointing to `/health`!

---

## 🎲 Casino & Gambling Commands (Prefix: `.`)
Every member receives **$1,000 starter cash**. All games are rebalanced for fair, engaging odds with streak mechanics and safety refunds!

| Command | Example | Description & Payouts |
| :--- | :--- | :--- |
| `,balance [@user]` | `,bal` | Check VIP membership card, vault, daily/work timers, and streaks |
| `,daily` | `,daily` | Daily stipend: **+$500 up to +$1,100** with consecutive streaks (+$150/day) |
| `,work` | `,work` | Clock in for a 15m shift (**$120-$700**) with job promotions & VIP guest tips |
| `,coinflip <h\|t> <bet>` | `,cf heads 100` | 50/50 toss with **consecutive win streaks** (2.0x, 2.1x, 2.25x, 2.4x, 2.5x max) |
| `,slots <bet>` | `,slot 50` | Bellagio Vegas reels: 7️⃣7️⃣7️⃣ (15x), 💎💎💎 (10x), 🔔🔔🔔 (6x), pairs (1.5x-2.5x), and **single 🍒 safe refund (1x)** |
| `,blackjack <bet>` | `,bj 200` | VIP table with **5-Card Charlie bonus (2:1)**, **Natural 21 (3:2)**, and dual control (Buttons + typing `hit`/`stand`) |
| `,roulette <choice> <bet>` | `,roulette red 100` | European wheel: Red/Black/Even/Odd/High/Low (2x), Dozens (3x), Green/0 (18x), Exact number (36x) |
| `,dice <bet>` | `,dice 50` | High-stakes 2-dice craps: **Lucky Doubles (2.2x)**, **Natural 7/11 (2.1x)**, standard win (2x), tie push (refund 1x) |
| `,rob <@user>` | `,rob @user` | High-stakes casino heist: steal 20%-45% or get caught and pay fine to victim |
| `,pay <@user> <amount>` | `,pay @user 250` | Transfer money to another player |
| `,leaderboard` | `,lb` | View the server wealth leaderboard |

---

### 🏆 Activity & Levels System (Slash: `/levels`, Prefix: `.` or `,`)
Members earn **15–25 XP per minute** by chatting in text channels. The more they chat, the higher their level, unlocking exclusive milestone roles and permissions automatically!

| Command | Example | Description |
| :--- | :--- | :--- |
| `.levels [@user]` | `.levels` / `.rank` | View personal rank card with Level, XP progress bar, rank, and perks (or `/levels rank`, `/rank`) |
| `.levels lb` | `.levels lb` / `.rboard` | View the server activity and levels leaderboard (or `/levels leaderboard`, `.lb levels`) |
| `.levels roles` | `.levels roles` | View all level milestone rewards & permissions |
| `.levels sync` | `.levels sync` | Sync your milestone roles if you advanced |
| `.level setup [channel\|off]` | `.level setup #level-ups` | (Admin) Set channel where members are @tagged upon leveling up (or `/levels setup`) |
| `.levels addxp <@user> <amt>` | `.levels addxp @user 500` | (Admin) Grant bonus activity XP to a member |
| `.levels setlevel <@user> <lvl>` | `.levels setlevel @user 5` | (Admin) Manually set a member's level and sync roles |
| `.levels reset <@user>` | `.levels reset @user` | (Admin) Reset a member's activity level and XP |
| `.levels sync all` | `.levels sync all` | (Admin) Synchronize milestone roles across all server members |

#### 🎁 Level Role Rewards & Perks
- **Level 5**: Role ID `1569136411821477948` — **GIF Permissions 🖼️** *(Send GIFs & Embed media)*
- **Level 15**: Role ID `1569136413465645137`
- **Level 25**: Role ID `1569136416221302865`
- **Level 50**: Role ID `1569136417681051689`
- **Level 100**: Role ID `1569136418859655168`
- **Level 200**: Role ID `1569136421644537887`

---

### 🎵 Voice Channel Music Commands (Prefix: `,`)
| Command | Example | Description |
| :--- | :--- | :--- |
| `,play <song/URL>` | `,play shape of you` | Plays or queues track in your voice channel |
| `,skip` | `,skip` | Skips to the next song |
| `,stop` | `,stop` | Stops audio, clears queue, leaves voice channel |
| `,pause` | `,pause` | Pauses playback |
| `,resume` | `,resume` | Resumes paused audio |
| `,queue` | `,queue` | Displays upcoming song queue & durations |
| `,nowplaying` | `,nowplaying` | Displays interactive progress bar & track info |
| `,volume <1-100>` | `,volume 75` | Sets playback volume percentage |
| `,loop [off\|song\|queue]` | `,loop song` | Changes loop / repeat mode |
| `,shuffle` | `,shuffle` | Shuffles the upcoming queue |
| `.vcafk [channel\|off]` | `.vcafk` | Locks the bot in voice channel 24/7 forever until disconnected (auto-reconnects on restart) |

*(Aliases: `,p` for play, `,s` for skip, `,dc` for stop, `,unpause` for resume, `,q` for queue, `,np` for nowplaying, `,vol` for volume, `.247` or `.afkvc` for vcafk)*

---

### 🛡️ Moderation Commands (Prefix: `,`)
| Command | Example | Description |
| :--- | :--- | :--- |
| `,kick <@user\|ID> [reason]` | `,kick @user Rule breaking` | Kicks member with DM notification |
| `,ban <@user\|ID> [reason]` | `,ban @user Raiding` | Bans member from server |
| `,hardban <@user\|ID> [reason]` | `,hardban @user Spammer` | Permanent hardban + wipes all messages from past 7 days + **Alt Shield auto-bans any new/alt accounts on join** |
| `,linkalt <hardbannedID> <altID>` | `,linkalt 123456 987654` | Manually bind & permanently blacklist known alt accounts |
| `,unban <userID> [reason]` | `,unban 123456789 Appeal accepted` | Revokes ban by Discord User ID |
| `,timeout <@user\|ID> <time> [reason]` | `,timeout @user 10m Spam` | Mutes/timeouts member (`10m`, `1h`, `1d`) |
| `,untimeout <@user\|ID>` | `,untimeout @user` | Removes active timeout restriction |
| `,purge <1-100>` | `,purge 20` | Bulk deletes messages in text channel |
| `,warn <@user\|ID> [reason]` | `,warn @user Disrespect` | Issues recorded strike with DM notice |
| `,warnings <@user\|ID>` | `,warnings @user` | Views strike history and timestamps |
| `,clearwarns <@user\|ID>` | `,clearwarns @user` | Clears all recorded strikes for member |

---

### 🎫 Interactive Ticket System (Prefix: `,`)
Discord button-driven support ticket channels with automatic permissions and deletion countdowns:

| Command | Example | Description |
| :--- | :--- | :--- |
| `,ticketpanel [channel]` | `,ticketpanel #support` | Sends the interactive **📩 Create Ticket** embed panel with persistent buttons (Admin) |
| `,close [reason]` | `,close Resolved` | Prompts confirmation buttons (`🗑️ Yes, Close & Delete` / `✖️ Cancel`) inside ticket channel |
| `,add <@user\|ID>` | `,add @helper` | Grants a specific user access to view and chat in the private ticket channel |
| `,remove <@user\|ID>` | `,remove @helper` | Revokes a user's access from the ticket channel |

*Features:*
- **1-Click Button Support**: Users click **📩 Create Ticket** on the panel to spawn a private channel.
- **Auto Permissions**: Creates a channel hidden from `@everyone` where only the opener, staff, and bot can chat.
- **Anti-Spam Limiter**: Restricts users to 1 active ticket at a time.
- **One-Click Close Button**: Includes a **🔒 Close Ticket** button inside every ticket channel.

---

### 💬 Utility & Server Features (Prefix: `,`)
| Command | Example | Description |
| :--- | :--- | :--- |
| `,snipe` *(alias: `,s`)* | `,s` | Reveals the most recently deleted message and attachments in the current channel (all deletions also automatically logged to channel `1560394478395854859`) |
| `,afk [reason]` | `,afk eating lunch` | Sets your AFK status with optional reason, adds `[AFK]` tag, alerts anyone who mentions you, and auto-removes upon your return message |
| `,ask <question>` *(alias: `,ai`)* | `,ask How does photosynthesis work?` | Ask the configured OpenAI model (10-second per-user cooldown) |
| `.push [--force] [https_github_url] [msg]` | `.push` or `.push --force` | Pushes this project to GitHub; `--force` replaces remote-only commits (Admin only) |
| `.help` | `.help` | Opens full interactive command and feature manual |

Configure `OPENAI_API_KEY` and `BOTHOSTING_AI_MODEL` in `.env` or your hosting provider's environment settings to enable the AI command. The API key stays server-side and is never sent to Discord.

### 🔔 Opt-in Reminder Commands (Slash)
| Command | Example | Description |
| :--- | :--- | :--- |
| `/ping-consent enabled:true` | `/ping-consent enabled:true` | Opt in to reminder pings in the current server (`false` opts out and stops sessions targeting you) |
| `/ping user:@user interval_minutes:60` | `/ping user:@member interval_minutes:120` | Start a reminder only for a member who opted in; at most 3 pings, with a 60–1440 minute interval |
| `/ping-status` | `/ping-status` | View your active/recent sessions and ping counts |
| `/stopping` | `/stopping` | Stop your active session or a session targeting you |

Sessions send one ping immediately and then at the selected interval, and automatically stop after 3 pings. A user can only be in one session per server at a time, and a starter can only run one session per server. Active sessions stop if the bot restarts; opt-in preferences persist. The bot uses discord.js's official REST client, which handles Discord rate limits and `429` retry timing; the reminder scheduler does not bypass or retry around those limits.

Set `PING_DEFAULT_INTERVAL_MINUTES` in the environment to choose the default interval (60–1440 minutes); `/ping interval_minutes` can override it within the same bounds.

---

### 🚀 Pushing to GitHub
You can push the bot to GitHub in either of two ways:
1. **Via Discord:** Type `.push [--force] [optional HTTPS GitHub URL] [optional commit message]` (defaults to `https://github.com/xynfnsg-web/Bounded-`)
2. **Via Desktop:** Double-click [`push.bat`](push.bat) or [`PUSH_BOUNDED.bat`](PUSH_BOUNDED.bat) to push to `https://github.com/xynfnsg-web/Bounded-`
*(Environment files other than `.env.example`, `node_modules`, and configured data files are excluded by `.gitignore`; review changes before pushing.)*

The desktop scripts operate only inside this project folder, initialize a local repository there if needed, and require typing `FORCE` before replacing remote `main`. They use `--force-with-lease`, which refuses to push if the remote changes after the fetch. The Discord `.push` command is administrator-only; pass `--force` to replace remote history using the same lease protection. Force-pushing discards remote-only commits from the branch history.

### 📖 Help
Type **`,help`** or **`,cmds`** in any server text channel to open the complete interactive guide.
