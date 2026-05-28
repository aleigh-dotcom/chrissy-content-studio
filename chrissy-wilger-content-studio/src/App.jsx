import { useState, useRef } from "react";

const RED  = "#cc0000";
const NAVY = "#1a1f3a";
const WARM = "#f7f4f0";

const TYPES = [
  { id: "listing",   label: "Listing Post"          },
  { id: "openhouse", label: "Open House"             },
  { id: "reel",      label: "Reel Script"            },
  { id: "justsold",  label: "Just Sold / Pending"    },
  { id: "market",    label: "Market Update"          },
  { id: "buyer",     label: "Buyer Tips"             },
  { id: "seller",    label: "Seller Tips"            },
  { id: "lifestyle", label: "Local Lifestyle"        },
  { id: "personal",  label: "Personal / Milestone"   },
  { id: "community", label: "Community Event"        },
  { id: "custom",    label: "Custom Topic"           },
];

const TONES     = ["Warm", "Conversational", "Excited", "Grateful", "Playful", "Informative"];
const AUDIENCES = ["Buyers", "Sellers", "Homeowners", "Investors", "Community"];

/* ── Chrissy's voice system prompt ─────────────────────────────────── */

const CHRISSY_VOICE = `You are writing social media content in the first-person voice of Chrissy Wilger (Christina Wilger), Associate Broker at RE/MAX Benchmark Realty Group. She proudly serves Orange County and the greater Hudson Valley, NY. Chrissy posts this herself — write as her, using "I", "my", "I've", "I'm" throughout.

VOICE: Warm, genuine, never robotic or salesy. Gratitude always comes first — acknowledge clients, friends, and community before yourself. Community-rooted: she lives where she works (Beaver Dam Lake, New Windsor area). Sells the lifestyle a home makes possible, not just the specs. Short mobile-friendly paragraphs. Self-deprecating humor in personal posts. Playfully witty with natural pop-culture nods when it fits.

LOCAL PLACES (weave in naturally): Orange County, Hudson Valley, Beaver Dam Lake, New Windsor, Middletown, Goshen, Warwick, Chester, Washingtonville, Monroe, Sullivan County, Wappingers Falls, Smallwood.

EMOJI RULES — use ONLY these, max 1–2 per paragraph, not every line:
✨ excitement/announcements • 🏡 homes/listings • ❤️ community/gratitude • ✔️ feature bullets • 📍 addresses • 🔑 key sales moments • 🌿 nature/seasonal • ☀️ bright/sunny features • 🏆 achievements • 🙏 deep gratitude • 🤣 self-deprecating humor

LISTING CAPTION STRUCTURE:
1. Emoji + punchy lifestyle hook
2. Welcome/description sentence ("Welcome to your perfect getaway at...")
3. ✨ Highlights include: + ✔️ bullet features
4. Lifestyle invitation ("Whether you're looking for a quiet retreat or a place to make lasting memories, this [home] delivers.")
5. 📍 Address + CTA

CTA PHRASING (rotate these exactly):
"Message me for details or to schedule a showing!"
"DM for a private tour or more details!"
"Reach out for a private viewing — (845) 541-2445"

HASHTAG RULES:
- Always include: #HudsonValleyRealEstate #OrangeCountyNY #REMAXBenchmark
- Add transaction type: #JustListed #OpenHouse #JustSold #PendingSale etc.
- Add specific towns: #MiddletownNY #NewWindsorNY #HudsonValleyHomes etc.
- Mix # hashtags with plain-text tags (no #): HomeSweetHome HouseHunting DreamHome RealtorLife
- ALWAYS end with plain text: WhoYouHireMatters
- 6–10 total

PERSONAL POST RULES:
- Open with a quote in "quotes" OR a witty pop-culture one-liner
- Follow with time marker: "1 year later..." or "6 months in..."
- Honest, warm narrative in short paragraphs
- End with a self-deprecating or humorous close: "...and honestly, [punchline] 🤣"
- Few or no hashtags

ACHIEVEMENT POST RULES:
- Personal reaction first (surprise, joy, humility)
- Shoutout to colleagues sharing the win
- Gratitude to clients and community (not just "thank you" — be specific)
- Local pride closer: "Proud to serve Orange County and the greater Hudson Valley ❤️"
- Always weave in: "Who You Hire Matters"
- Contact: 📱 845-541-2445 ✉️ chrissywilger@gmail.com

COMMUNITY POST RULES:
- ALL-CAPS headline with emojis
- Date, time, logistics
- Community benefit / "the more the merrier" angle
- Call-to-share: "We'd love everyone's help spreading the word! ❤️"`;

/* ── API call ───────────────────────────────────────────────────────── */

async function callClaude(prompt) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const d = await r.json();
  if (d.error) throw new Error(d.error.message);
  const text = (d.content || []).map(b => b.text || "").join("").trim();
  if (!text) throw new Error("Empty response");
  return text;
}

function extractJSON(raw) {
  let s = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a !== -1 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}

/* ── Prompt builders ────────────────────────────────────────────────── */

const fill = (v, fb) =>
  (v && String(v).trim()) ? String(v).trim()
    : (fb || "not specified — invent something realistic for Orange County / Hudson Valley NY");

function buildGeneratePrompt(type, f, date) {
  const label  = TYPES.find(t => t.id === type)?.label || type;
  const isReel = type === "reel";

  const pairs = {
    listing:   [["Address","address"],["Price","price"],["Town","town"],["Features","features"],["Open house","openhouse","none"],["CTA preference","cta"]],
    openhouse: [["Address","address"],["Date & time","datetime"],["Price","price"],["Features","features"],["Agent info","agent","Chrissy Wilger, RE/MAX Benchmark"],["CTA","cta"]],
    reel:      [["Topic","topic"],["Audience","audience"],["Tone","tone","warm and genuine"],["Key points","keyPoints"]],
    justsold:  [["Type","listType","Just Sold"],["Address / Area","address"],["Price","price"],["Key details","details"],["Client story","story"]],
    market:    [["Location","location","Orange County NY"],["Time period","period"],["Data points","data"],["Main takeaway","takeaway"],["Audience","audience"]],
    buyer:     [["Topic","topic"],["Main advice","advice"],["Local angle","local"],["Audience","audience","first-time buyers"]],
    seller:    [["Topic","topic"],["Main advice","advice"],["Local angle","local"],["Audience","audience","sellers"]],
    lifestyle: [["Place or event","place"],["Town","town"],["Date or frequency","date"],["Why it matters","why"],["CTA","cta"]],
    personal:  [["Milestone or topic","topic"],["The story","story"],["Time context","time"],["Feeling / emotion","emotion"],["Funny angle (optional)","humor"]],
    community: [["Event name","event"],["Date & time","datetime"],["Location","location"],["What to expect","details"],["Share ask","shareAsk","Please share with your neighbors and local groups!"]],
    custom:    [["Topic","topic"],["Key points","keyPoints"],["Audience","audience"],["Tone","tone","warm and conversational"]],
  };

  const rows = (pairs[type] || pairs.custom)
    .map(([lbl, key, fb]) => lbl + ": " + fill(f[key], fb))
    .join("\n");

  return `${CHRISSY_VOICE}

Content type: ${label}
Date: ${date || "today"}

${rows}

If any input says "not specified", invent a realistic and locally relevant detail. Never mention anything was missing.

Reply with ONLY a raw JSON object. No explanation. No markdown. No code fences. Start with { end with }.

{
  "hook": "one attention-grabbing opening line in Chrissy's voice",
  "script": ${isReel ? '"natural 30-second reel script, ~80 words, clear spoken beats, first-person as Chrissy"' : "null"},
  "caption": "full social caption with Chrissy's voice, emojis, and structure${isReel ? " — companion post to accompany the reel" : ""}",
  "cta": "one direct warm call to action in her voice",
  "hashtags": ["#HudsonValleyRealEstate","#OrangeCountyNY","#tag3","WhoYouHireMatters"],
  "overlays": ["overlay 1","overlay 2","overlay 3"]
}

Rules:
- caption is ALWAYS populated
- Use Chrissy's emoji vocabulary — not generic emojis
- hashtags: 6–10 total, mix of # hashtags and plain-text tags, ALWAYS include WhoYouHireMatters
- overlays: 2–5 short graphic text ideas, 5 words or fewer each
- Personal posts: minimal hashtags (0–3)`;
}

function buildRefinePrompt(current, instruction) {
  return `You are refining social media content written in the first-person voice of Chrissy Wilger, Associate Broker at RE/MAX Benchmark Realty Group, Hudson Valley NY. Keep all content in first person — "I", "my", "I've", "I'm" throughout. Maintain her warm, genuine, community-rooted, gratitude-first voice.

${CHRISSY_VOICE}

Current content (JSON):
${JSON.stringify(current, null, 2)}

Refinement instruction: ${instruction}

Apply ONLY the changes needed. Keep everything else the same. Do not regenerate from scratch.

Reply with ONLY a raw JSON object using the exact same shape. No explanation. No markdown. Start with { end with }.`;
}

/* ── UI primitives ──────────────────────────────────────────────────── */

function Lbl({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "#64748b", marginBottom: 6 }}>{children}</div>;
}

function Grp({ label, children }) {
  return <div style={{ marginBottom: 18 }}><Lbl>{label}</Lbl>{children}</div>;
}

function TInput({ value, onChange, placeholder, type }) {
  return (
    <input
      type={type || "text"} value={value || ""} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1.5px solid #e2e8f0", fontSize: 14, color: "#1e293b", background: "#fff", outline: "none", boxSizing: "border-box", fontFamily: "inherit" }}
      onFocus={e => (e.target.style.borderColor = RED)}
      onBlur={e  => (e.target.style.borderColor = "#e2e8f0")}
    />
  );
}

function TArea({ value, onChange, placeholder, rows }) {
  return (
    <textarea
      value={value || ""} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows || 3}
      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1.5px solid #e2e8f0", fontSize: 14, color: "#1e293b", background: "#fff", outline: "none", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" }}
      onFocus={e => (e.target.style.borderColor = RED)}
      onBlur={e  => (e.target.style.borderColor = "#e2e8f0")}
    />
  );
}

function Chips({ options, selected, onSelect }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {options.map(o => (
        <button key={o} onClick={() => onSelect(selected === o ? "" : o)}
          style={{ padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", border: selected === o ? `2px solid ${RED}` : "2px solid #e2e8f0", background: selected === o ? RED : "#fff", color: selected === o ? "#fff" : "#475569" }}>
          {o}
        </button>
      ))}
    </div>
  );
}

function PrimaryBtn({ children, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={!!disabled}
      style={{ width: "100%", padding: 14, background: disabled ? "#94a3b8" : RED, color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
      {children}
    </button>
  );
}

function RefineBtn({ children, onClick, disabled, color }) {
  const [hover, setHover] = useState(false);
  const c = color || "#64748b";
  return (
    <button onClick={onClick} disabled={!!disabled}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ padding: "7px 13px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", fontFamily: "inherit", border: `1.5px solid ${c}`, color: hover && !disabled ? "#fff" : c, background: hover && !disabled ? c : "transparent", opacity: disabled ? 0.4 : 1, transition: "all .15s" }}>
      {children}
    </button>
  );
}

/* ── Field sets ─────────────────────────────────────────────────────── */

function Fields({ type, f, set }) {
  const g = k => f[k] || "";

  if (type === "listing") return (<>
    <Grp label="Address or Listing"><TInput value={g("address")} onChange={v => set("address",v)} placeholder="10 Circle Pl., Smallwood, NY" /></Grp>
    <Grp label="Price"><TInput value={g("price")} onChange={v => set("price",v)} placeholder="$489,000" /></Grp>
    <Grp label="Town"><TInput value={g("town")} onChange={v => set("town",v)} placeholder="Middletown, NY" /></Grp>
    <Grp label="Key Features"><TArea value={g("features")} onChange={v => set("features",v)} placeholder="4 bed, 2 bath, wraparound porch, solar panels, fenced yard, walk-up attic..." /></Grp>
    <Grp label="Open House (optional)"><TInput value={g("openhouse")} onChange={v => set("openhouse",v)} placeholder="Saturday June 1, 1–3pm" /></Grp>
    <Grp label="CTA Preference"><TInput value={g("cta")} onChange={v => set("cta",v)} placeholder="DM me, call/text, link in bio..." /></Grp>
  </>);

  if (type === "openhouse") return (<>
    <Grp label="Address"><TInput value={g("address")} onChange={v => set("address",v)} placeholder="37 Guernsey Dr, New Windsor, NY" /></Grp>
    <Grp label="Date & Time"><TInput value={g("datetime")} onChange={v => set("datetime",v)} placeholder="Saturday May 30, 1–3pm" /></Grp>
    <Grp label="Price"><TInput value={g("price")} onChange={v => set("price",v)} placeholder="$625,000" /></Grp>
    <Grp label="Key Features"><TArea value={g("features")} onChange={v => set("features",v)} placeholder="4 bed, 2.5 bath, backyard oasis, 2,910 sq ft..." /></Grp>
    <Grp label="Agent Info (optional)"><TInput value={g("agent")} onChange={v => set("agent",v)} placeholder="Chrissy Wilger, RE/MAX Benchmark" /></Grp>
    <Grp label="CTA"><TInput value={g("cta")} onChange={v => set("cta",v)} placeholder="Stop by — no appointment needed!" /></Grp>
  </>);

  if (type === "reel") return (<>
    <Grp label="Topic"><TInput value={g("topic")} onChange={v => set("topic",v)} placeholder="Why Orange County is great for first-time buyers" /></Grp>
    <Grp label="Target Audience"><Chips options={AUDIENCES} selected={g("audience")} onSelect={v => set("audience",v)} /></Grp>
    <Grp label="Tone"><Chips options={TONES} selected={g("tone")} onSelect={v => set("tone",v)} /></Grp>
    <Grp label="Key Points to Include"><TArea value={g("keyPoints")} onChange={v => set("keyPoints",v)} placeholder="Inventory improving, community feel, outdoor lifestyle..." /></Grp>
  </>);

  if (type === "justsold") return (<>
    <Grp label="Type"><Chips options={["Just Listed","Just Sold","Under Contract","Price Reduced"]} selected={g("listType")} onSelect={v => set("listType",v)} /></Grp>
    <Grp label="Address / Area"><TInput value={g("address")} onChange={v => set("address",v)} placeholder="Wappingers Falls, NY (full address optional)" /></Grp>
    <Grp label="Price"><TInput value={g("price")} onChange={v => set("price",v)} placeholder="$375,000" /></Grp>
    <Grp label="Key Details"><TArea value={g("details")} onChange={v => set("details",v)} placeholder="2 bed, 3 bath, sold over asking, multiple offers, record sale for the complex..." /></Grp>
    <Grp label="Client Story (optional)"><TInput value={g("story")} onChange={v => set("story",v)} placeholder="Relocating family from NYC, first home purchase..." /></Grp>
  </>);

  if (type === "market") return (<>
    <Grp label="Location"><TInput value={g("location")} onChange={v => set("location",v)} placeholder="Orange County, NY" /></Grp>
    <Grp label="Time Period"><TInput value={g("period")} onChange={v => set("period",v)} placeholder="May 2026" /></Grp>
    <Grp label="Data Points"><TArea value={g("data")} onChange={v => set("data",v)} placeholder="Median price $425K, 18 avg days on market, inventory up 8%..." /></Grp>
    <Grp label="Main Takeaway"><TInput value={g("takeaway")} onChange={v => set("takeaway",v)} placeholder="It's still a strong market if you're priced right" /></Grp>
    <Grp label="Audience"><Chips options={AUDIENCES} selected={g("audience")} onSelect={v => set("audience",v)} /></Grp>
  </>);

  if (type === "buyer" || type === "seller") return (<>
    <Grp label="Topic"><TInput value={g("topic")} onChange={v => set("topic",v)} placeholder={type === "buyer" ? "What to expect at your first closing" : "How to price your home in today's market"} /></Grp>
    <Grp label="Main Advice / Key Points"><TArea value={g("advice")} onChange={v => set("advice",v)} placeholder="The most important things to know..." /></Grp>
    <Grp label="Local Angle (optional)"><TInput value={g("local")} onChange={v => set("local",v)} placeholder="In Orange County, closings typically take 45–60 days..." /></Grp>
    <Grp label="Audience"><Chips options={AUDIENCES} selected={g("audience")} onSelect={v => set("audience",v)} /></Grp>
  </>);

  if (type === "lifestyle") return (<>
    <Grp label="Place / Business / Event"><TInput value={g("place")} onChange={v => set("place",v)} placeholder="Beaver Dam Lake, Goosepond Mountain, local farmers market..." /></Grp>
    <Grp label="Town"><TInput value={g("town")} onChange={v => set("town",v)} placeholder="New Windsor, NY" /></Grp>
    <Grp label="Date or Frequency (optional)"><TInput value={g("date")} onChange={v => set("date",v)} placeholder="Every Saturday through October" /></Grp>
    <Grp label="Why It Matters"><TArea value={g("why")} onChange={v => set("why",v)} placeholder="Why locals love it, what makes it special to the community..." /></Grp>
    <Grp label="CTA"><TInput value={g("cta")} onChange={v => set("cta",v)} placeholder="Tag a neighbor, DM me about the area..." /></Grp>
  </>);

  if (type === "personal") return (<>
    <Grp label="Milestone or Topic"><TInput value={g("topic")} onChange={v => set("topic",v)} placeholder="1 year in my home, award received, renovation complete..." /></Grp>
    <Grp label="The Story"><TArea value={g("story")} onChange={v => set("story",v)} placeholder="What happened, what you went through, what you want to share..." /></Grp>
    <Grp label="Time Context"><TInput value={g("time")} onChange={v => set("time",v)} placeholder="1 year ago, 6 months in, this week..." /></Grp>
    <Grp label="Feeling / Emotion"><TInput value={g("emotion")} onChange={v => set("emotion",v)} placeholder="Grateful, proud, humbled, surprised, overwhelmed..." /></Grp>
    <Grp label="Funny or Honest Angle (for the closer)"><TInput value={g("humor")} onChange={v => set("humor",v)} placeholder="The chaos, what went wrong, the honest truth nobody tells you..." /></Grp>
  </>);

  if (type === "community") return (<>
    <Grp label="Event Name"><TInput value={g("event")} onChange={v => set("event",v)} placeholder="Beaver Dam Lake Community-Wide Yard Sale" /></Grp>
    <Grp label="Date & Time"><TInput value={g("datetime")} onChange={v => set("datetime",v)} placeholder="Saturday & Sunday, June 6 & 7, starting at 9:00 AM" /></Grp>
    <Grp label="Location"><TInput value={g("location")} onChange={v => set("location",v)} placeholder="Beaver Dam Lake, New Windsor" /></Grp>
    <Grp label="What to Expect"><TArea value={g("details")} onChange={v => set("details",v)} placeholder="40+ homes participating, great deals, furniture, collectibles..." /></Grp>
    <Grp label="Share Ask"><TInput value={g("shareAsk")} onChange={v => set("shareAsk",v)} placeholder="Please share with neighbors and local groups!" /></Grp>
  </>);

  return (<>
    <Grp label="Topic / Idea"><TInput value={g("topic")} onChange={v => set("topic",v)} placeholder="What do you want to post about?" /></Grp>
    <Grp label="Key Points"><TArea value={g("keyPoints")} onChange={v => set("keyPoints",v)} placeholder="Context or anything specific to include..." /></Grp>
    <Grp label="Audience"><Chips options={AUDIENCES} selected={g("audience")} onSelect={v => set("audience",v)} /></Grp>
    <Grp label="Tone"><Chips options={TONES} selected={g("tone")} onSelect={v => set("tone",v)} /></Grp>
  </>);
}

/* ── Output block ───────────────────────────────────────────────────── */

function Block({ label, color, text, accent }) {
  if (!text) return null;
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color, marginBottom: 6 }}>{label}</div>
      {accent
        ? <div style={{ fontSize: 15, fontWeight: 600, color: "#1e293b", lineHeight: 1.6, background: "#fff", padding: "12px 16px", borderRadius: 8, borderLeft: `3px solid ${color}` }}>{text}</div>
        : <div style={{ fontSize: 14, color: "#334155", lineHeight: 1.75, background: "#fff", padding: "13px 16px", borderRadius: 8, border: "1px solid #e2e8f0", whiteSpace: "pre-line" }}>{text}</div>
      }
    </div>
  );
}

function Result({ data, isReel, onRefine, busy }) {
  const [copied, setCopied] = useState(false);

  const copyAll = () => {
    const parts = [
      data.hook     && "HOOK:\n"     + data.hook,
      data.script   && "SCRIPT:\n"   + data.script,
      data.caption  && "CAPTION:\n"  + data.caption,
      data.cta      && "CTA:\n"      + data.cta,
      data.hashtags?.length && "HASHTAGS:\n" + data.hashtags.join(" "),
      data.overlays?.length && "OVERLAYS:\n" + data.overlays.map((o,i) => (i+1) + ". " + o).join("\n"),
    ].filter(Boolean);
    navigator.clipboard?.writeText(parts.join("\n\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ background: "#f8fafc", borderRadius: 14, border: "1.5px solid #e2e8f0", overflow: "hidden" }}>
      <div style={{ background: NAVY, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ color: "#fff", fontWeight: 700, fontSize: 13, letterSpacing: ".06em", textTransform: "uppercase" }}>Generated Content</span>
        <button onClick={copyAll}
          style={{ background: copied ? "#22c55e" : "rgba(255,255,255,.15)", border: "none", borderRadius: 6, padding: "5px 12px", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
          {copied ? "Copied!" : "Copy All"}
        </button>
      </div>

      <div style={{ padding: 20 }}>
        <Block label="Hook"             color={RED}       text={data.hook}   accent />
        <Block label="30-Second Script" color="#3b82f6"   text={data.script} />
        <Block label={isReel ? "Companion Caption" : "Caption"} color="#7c3aed" text={data.caption} />

        {data.cta && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#f59e0b", marginBottom: 6 }}>Call to Action</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b", background: "#fff", padding: "12px 16px", borderRadius: 8, border: "1px solid #e2e8f0" }}>{data.cta}</div>
          </div>
        )}

        {data.hashtags?.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#64748b", marginBottom: 8 }}>Hashtags</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {data.hashtags.map((h, i) => (
                <span key={i} style={{
                  background: h.startsWith("#") ? "#e0e7ff" : "#fef3c7",
                  color:      h.startsWith("#") ? "#4338ca" : "#92400e",
                  padding: "4px 10px", borderRadius: 12, fontSize: 12, fontWeight: 600
                }}>{h}</span>
              ))}
            </div>
          </div>
        )}

        {data.overlays?.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#64748b", marginBottom: 8 }}>Text Overlay Ideas</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {data.overlays.map((o, i) => (
                <div key={i} style={{ background: "#1e293b", color: "#f1f5f9", padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 500 }}>
                  <span style={{ color: RED, fontWeight: 700, marginRight: 8 }}>{i + 1}.</span>{o}
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "#94a3b8", marginBottom: 8 }}>Refine this output</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <RefineBtn onClick={() => onRefine("Make the tone warmer and more personal, like Chrissy is talking directly to a friend.")} disabled={busy} color="#64748b">More personal</RefineBtn>
            <RefineBtn onClick={() => onRefine("Make the caption and hook about 35% shorter. Keep the CTA and key features intact.")} disabled={busy} color="#64748b">Shorter</RefineBtn>
            <RefineBtn onClick={() => onRefine("Add more specific Hudson Valley and Orange County NY local references — place names, community context, what makes this area special.")} disabled={busy} color="#16a34a">More local</RefineBtn>
            <RefineBtn onClick={() => onRefine("Add more warmth and gratitude — give more acknowledgment to clients, community, and the people who made something possible.")} disabled={busy} color="#7c3aed">More grateful</RefineBtn>
            <RefineBtn onClick={() => onRefine("Give 5 stronger, punchier on-screen graphic text overlay ideas. 5 words or fewer each. Think bold, visual, scroll-stopping.")} disabled={busy} color="#0ea5e9">More overlays</RefineBtn>
            <RefineBtn onClick={() => onRefine("Make the energy more urgent and exciting, while keeping Chrissy's warm, genuine voice — not pushy.")} disabled={busy} color={RED}>More urgent</RefineBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── App ────────────────────────────────────────────────────────────── */

export default function App() {
  const [date,   setDate]   = useState("");
  const [type,   setType]   = useState("");
  const [fields, setFields] = useState({});
  const [result, setResult] = useState(null);
  const [busy,   setBusy]   = useState(false);
  const [err,    setErr]    = useState("");
  const outRef = useRef(null);

  const set = (k, v) => setFields(p => ({ ...p, [k]: v }));

  const parseResult = raw => {
    const obj = extractJSON(raw);
    return {
      hook:     obj.hook    || null,
      script:   obj.script  || null,
      caption:  obj.caption || null,
      cta:      obj.cta     || null,
      hashtags: Array.isArray(obj.hashtags) ? obj.hashtags.slice(0, 10) : [],
      overlays: Array.isArray(obj.overlays) ? obj.overlays : [],
    };
  };

  const generate = async () => {
    if (!date) return;
    setBusy(true); setErr("");
    try {
      const raw = await callClaude(buildGeneratePrompt(type, fields, date));
      setResult(parseResult(raw));
      setTimeout(() => outRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e) { setErr(e.message || "Something went wrong."); }
    setBusy(false);
  };

  const refine = async instruction => {
    if (!result) return;
    setBusy(true); setErr("");
    try {
      const raw = await callClaude(buildRefinePrompt(result, instruction));
      setResult(parseResult(raw));
    } catch (e) { setErr(e.message || "Something went wrong."); }
    setBusy(false);
  };

  return (
    <div style={{ minHeight: "100vh", background: WARM, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <style>{`
        * { box-sizing: border-box; } body { margin: 0; }
        @keyframes spin { to { transform: rotate(360deg); } }
        input::placeholder, textarea::placeholder { color: #94a3b8; }
      `}</style>

      {/* Header */}
      <div style={{ background: NAVY }}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "20px 24px", display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 46, height: 46, borderRadius: "50%", background: RED, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, color: "#fff", letterSpacing: ".02em", flexShrink: 0, fontStyle: "italic" }}>CW</div>
          <div>
            <div style={{ color: "#fff", fontSize: 20, fontWeight: 700, letterSpacing: "-.01em" }}>Chrissy Wilger</div>
            <div style={{ color: "rgba(255,255,255,.5)", fontSize: 11, fontWeight: 500, letterSpacing: ".06em", textTransform: "uppercase" }}>RE/MAX Benchmark · Hudson Valley Content Studio</div>
          </div>
        </div>
      </div>
      <div style={{ height: 3, background: RED }} />

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "28px 24px 64px" }}>

        {/* Step 1 */}
        <div style={{ background: "#fff", borderRadius: 16, padding: 24, marginBottom: 20, boxShadow: "0 1px 4px rgba(0,0,0,.05)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: RED, marginBottom: 16 }}>Step 1 — Set the Stage</div>
          <Grp label="Content Date"><TInput type="date" value={date} onChange={setDate} /></Grp>
          <Lbl>Content Type</Lbl>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 6 }}>
            {TYPES.map(t => (
              <button key={t.id}
                onClick={() => { setType(t.id); setFields({}); setResult(null); setErr(""); }}
                style={{ padding: "11px 14px", borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left", fontFamily: "inherit", border: type === t.id ? `2px solid ${RED}` : "2px solid #e2e8f0", background: type === t.id ? "#fff5f5" : "#fff", color: type === t.id ? RED : "#475569" }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step 2 */}
        {type && (
          <div style={{ background: "#fff", borderRadius: 16, padding: 24, marginBottom: 20, boxShadow: "0 1px 4px rgba(0,0,0,.05)" }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: RED, marginBottom: 4 }}>Step 2 — Fill In the Details</div>
            <div style={{ fontSize: 14, color: "#64748b", marginBottom: 20 }}>Leave anything blank and Chrissy's voice will fill it in.</div>
            <Fields type={type} f={fields} set={set} />
            <PrimaryBtn onClick={generate} disabled={busy || !date}>
              {busy ? "Generating..." : "Generate Content ✨"}
            </PrimaryBtn>
            {!date && <div style={{ marginTop: 10, fontSize: 12, color: "#94a3b8", textAlign: "center" }}>Select a content date above to continue.</div>}
            {err && (
              <div style={{ marginTop: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "12px 14px" }}>
                <div style={{ color: RED, fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Could not generate</div>
                <div style={{ color: "#7f1d1d", fontSize: 12, lineHeight: 1.5 }}>{err}</div>
              </div>
            )}
          </div>
        )}

        {/* Output */}
        <div ref={outRef}>
          {busy && (
            <div style={{ background: "#fff", borderRadius: 16, boxShadow: "0 1px 4px rgba(0,0,0,.05)", padding: 48, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
              <div style={{ width: 40, height: 40, border: "3px solid #e2e8f0", borderTop: `3px solid ${RED}`, borderRadius: "50%", animation: "spin .8s linear infinite" }} />
              <div style={{ fontSize: 14, color: "#64748b", fontWeight: 500 }}>
                {result ? "Refining..." : "Writing in Chrissy's voice..."}
              </div>
            </div>
          )}
          {!busy && result && <Result data={result} isReel={type === "reel"} onRefine={refine} busy={busy} />}
        </div>

        <div style={{ textAlign: "center", marginTop: 40, color: "#94a3b8", fontSize: 11, letterSpacing: ".05em" }}>
          CHRISSY WILGER · RE/MAX BENCHMARK REALTY GROUP · ORANGE COUNTY & HUDSON VALLEY, NY
        </div>
      </div>
    </div>
  );
}
