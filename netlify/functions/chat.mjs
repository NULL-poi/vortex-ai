
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("", { status: 204, headers: cors });
  }

  if (req.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405, headers: cors }
    );
  }

  const base = process.env.AI_BASE_URL;
  const model = process.env.AI_MODEL;
  const key = process.env.AI_API_KEY;

  if (!base || !model) {
    return Response.json({
      error: "ИИ-провайдер ещё не настроен."
    }, { status: 503, headers: cors });
  }

  try {
    const body = await req.json();

    if (!Array.isArray(body.messages) || !body.messages.length) {
      return Response.json(
        { error: "Нет сообщений." },
        { status: 400, headers: cors }
      );
    }

    const messages = body.messages.slice(-30).map(m => ({
      role: ["user", "assistant"].includes(m.role)
        ? m.role : "user",
      content: String(m.content || "").slice(0, 12000)
    }));

    const headers = { "Content-Type": "application/json" };
    if (key) headers.Authorization = `Bearer ${key}`;

    const response = await fetch(
      `${base.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: "Ты VORTEX AI — полезный, точный и дружелюбный ИИ-помощник. Отвечай на языке пользователя."
            },
            ...messages
          ],
          temperature: 0.7,
          stream: false
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        { error: "Ошибка ИИ-провайдера." },
        { status: 502, headers: cors }
      );
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return Response.json(
        { error: "Пустой ответ модели." },
        { status: 502, headers: cors }
      );
    }

    return Response.json({ reply }, { headers: cors });

  } catch {
    return Response.json(
      { error: "Ошибка обработки запроса." },
      { status: 500, headers: cors }
    );
  }
};
