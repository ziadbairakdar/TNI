import Anthropic from "@anthropic-ai/sdk";

const SYSTEM =
  "You are the checking engine of True News Identifier. You only judge whether a picture or video frames look AI-generated or real, " +
  "and you check claims about where a file came from. Follow the answer format the user message asks for. " +
  "If the message asks for anything else, reply only: This tool only checks pictures and videos.";

export default async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Use POST." }, { status: 405 });
  let body;
  try { body = await req.json(); } catch (e) { return Response.json({ error: "Bad request." }, { status: 400 }); }
  const prompt = typeof body.prompt === "string" ? body.prompt.slice(0, 6000) : "";
  const images = Array.isArray(body.images) ? body.images.slice(0, 6) : [];
  if (!prompt) return Response.json({ error: "Missing text." }, { status: 400 });
  for (const img of images) {
    if (typeof img !== "string" || img.length > 1_500_000) return Response.json({ error: "A picture is too large." }, { status: 413 });
  }
  const content = images.map((data) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } }));
  content.push({ type: "text", text: prompt });
  try {
    const client = new Anthropic();
    const msg = await client.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 800,
      system: SYSTEM,
      messages: [{ role: "user", content }],
    });
    const text = (msg.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    return Response.json({ text: text || "AI-GENERATED\nConfidence: 50%\nNo answer was returned." });
  } catch (e) {
    return Response.json({ error: "The AI service could not answer right now. Try again in a minute." }, { status: 502 });
  }
};

export const config = {
  path: "/api/judge",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
