// src/index.js — Cloudflare-safe CORS version
import OpenAI from "openai";

const allowedOrigins = [
  "http://127.0.0.1:5500",
  "https://ai-stock-advisor-ten.vercel.app"
];

function getCorsHeaders(origin) {
  const allowedOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const corsHeaders = getCorsHeaders(origin);

    // ALWAYS handle OPTIONS first
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    let bodyText = "";
    try {
      // 🔐 Only allow POST
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", {
          status: 405,
          headers: corsHeaders,
        });
      }

      // 🔐 Safely read raw body first
      bodyText = await request.text();

      if (!bodyText) {
        return new Response(
          JSON.stringify({ error: "Empty request body" }),
          {
            status: 400,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      // 🔐 Now parse JSON safely
      let messages;
      try {
        messages = JSON.parse(bodyText);
      } catch {
        return new Response(
          JSON.stringify({ error: "Invalid JSON" }),
          {
            status: 400,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      const openai = new OpenAI({
        apiKey: env.OPENAI_API_KEY,
      });

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages,
        temperature: 0.8,
      });

      const output = completion.choices[0].message.content;

      return new Response(output, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "text/plain",
        },
      });
    } catch (err) {
      console.error("Worker crash:", err, "Body was:", bodyText);

      // 🔐 EVEN HERE we still attach CORS headers
      return new Response(
        JSON.stringify({ error: err.message || "Internal error" }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }
  },
};
