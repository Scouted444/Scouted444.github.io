// Everything the site says to begin with. Change it on the dashboard instead (Control room, Website):
// what you save there wins over this file.
window.LEDGE = {
  api: "https://tczktpysguyjkrxvkkli.supabase.co/functions/v1/ledge",                // the go-between, when the site lives away from the server
  name: "Ledge SMP",
  address: "ledge.exaroton.me", // what players type into Minecraft, like "play.example.com"
  dashboard: "",          // blank means http://<address>:25565/dashboard
  version: "26.3",
  bedrockPort: 19132,     // for phones and consoles, through Geyser. 0 hides it
  logo: "gold",           // gold, diamond, amethyst, copper, stone or emerald
  sky: "server",          // server (follows the game), day, sunset or night
  splashes: ["Mind the gap!", "Sell your dirt!", "Bring a water bucket!", "Not responsible for falling!", "Undercut by a dollar!", "AFK since 2026!"],
  notice: { on: false, title: "News", text: "" },
  links: [],              // up to four, like { label: "Discord", url: "https://discord.gg/..." }
  stops: {
    sell: { on: true, title: "Sell anything", text: "/sell opens a box. Fill it, close it, get paid. Selling a lot of one kind pays up to double." },
    crates: { on: true, title: "Pick your prize", text: "Crates show you everything inside and you take one. Everyone online gets a key every hour." },
    wheel: { on: true, title: "Spin once a day", text: "The first /spin each day is free. Within ten spins you're sure to land something good." },
    knight: { on: true, title: "Boss Night", text: "A different giant boss every night at 7 PM Eastern. Beat it together and split the money. Lose and you keep your things." },
    king: { on: true, title: "King of the Ledge", text: "Every hour. Stand on the crown for 60 seconds while everyone tries to knock you off." },
    market: { on: true, title: "Players run the market", text: "List things with /ah, or post an order and let people bring you what you need." },
    afk: { on: true, title: "AFK pays", text: "Sit by this fire and you get a shard a minute. Spend them with /shardshop." },
    jump: { on: true, title: "Jump", text: "There's no portal to the wild. There's a plank." }
  },
  falling: [
    { title: "Daily quests", text: "Three small jobs a day. Do all three for a key." },
    { title: "Quests from players", text: "Pick a job, put up the money, and other players do it." },
    { title: "Stacking spawners", text: "Put as many as you like in one block. Loot piles up inside, no mobs." },
    { title: "Bounties", text: "Pay to have someone killed. Anyone can collect." },
    { title: "Teams of ten", text: "Shared home, private chat, no friendly fire." },
    { title: "Log out in a fight and you die", text: "So don't." }
  ],
  joinTitle: "You're in the wild now",
  joinText: "Join from Java or Bedrock, then type /menu when you're in.",
  rules: ["No hacked clients, x-ray or macros.", "No exploiting bugs. Report them and you'll be thanked for it.", "Keep chat friendly. No hate speech or threats.", "Raiding and killing are part of the game. Real-life threats are not.", "Don't ask staff for free stuff."]
};
