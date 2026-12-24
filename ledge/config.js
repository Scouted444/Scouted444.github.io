// Everything the site says to begin with. Change it on the dashboard instead (Control room, Website):
// what you save there wins over this file.
window.LEDGE = {
  api: "https://tczktpysguyjkrxvkkli.supabase.co/functions/v1/ledge",                // the go-between, when the site lives away from the server
  name: "Ledge SMP",
  address: "",            // what players type into Minecraft, like "play.example.com"
  dashboard: "",          // blank means http://<address>:25565/dashboard
  version: "26.3",
  logo: "gold",           // gold, diamond, amethyst, copper, stone or emerald
  sky: "server",          // server (follows the game), day, sunset or night
  splashes: ["Mind the gap!", "Sell your dirt!", "Bring a water bucket!", "Not responsible for falling!", "Undercut by a dollar!", "AFK since 2026!"],
  notice: { on: false, title: "News", text: "" },
  links: [],              // up to four, like { label: "Discord", url: "https://discord.gg/..." }
  stops: {
    sell: { on: true, title: "Sell anything", text: "/sell opens a box. Fill it, close it, get paid. Nearly a thousand items have a price, and the more you sell of one kind the more it pays, up to double." },
    crates: { on: true, title: "Pick your prize", text: "Crates here show you everything inside and you take one. Everyone online gets a key every hour." },
    market: { on: true, title: "Players run the market", text: "List things with /ah, or post an order and let other people bring you what you need. You can do both from your phone." },
    afk: { on: true, title: "AFK pays", text: "Sit by this fire and you get a shard a minute. Shards buy keys, elytra and the amethyst tools." },
    jump: { on: true, title: "Jump", text: "There's no portal to the wild. There's a plank." }
  },
  falling: [
    { title: "Stacking spawners", text: "Put as many as you like in one block. Loot piles up inside, no mobs." },
    { title: "Bounties", text: "Pay to have someone killed. Anyone can collect." },
    { title: "Teams of ten", text: "Shared home, private chat, no friendly fire." },
    { title: "Amethyst tools", text: "3x3 pickaxe, whole-tree axe, and a wand that sells a chest." },
    { title: "Log out in a fight and you die", text: "So don't." }
  ],
  joinTitle: "You're in the wild now",
  joinText: "Add the server in Minecraft: Java Edition and type /menu when you're in.",
  rules: ["No hacked clients, x-ray or macros.", "No exploiting bugs. Report them and you'll be thanked for it.", "Keep chat friendly. No hate speech or threats.", "Raiding and killing are part of the game. Real-life threats are not.", "Don't ask staff for free stuff."]
};
