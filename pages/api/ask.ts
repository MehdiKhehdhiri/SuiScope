import type { NextApiRequest, NextApiResponse } from "next";
import OpenAI from "openai";
import { parseTransaction } from "../../lib/parse";
import { suiClient } from "../../lib/suiClient";
import { isLikelyDigest, normalizeDigest } from "../../lib/validation";

type AskResponse =
  | { answer: string }
  | { error: string };

const openaiClient = () => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing OPENAI_API_KEY");
  }
  return new OpenAI({
    apiKey,
    baseURL: process.env.OPENAI_BASE_URL,
  });
};

const allowedLanguages: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  zh: "Chinese",
};

const buildPrompt = (
  explanation: string,
  parsedTx: unknown,
  question: string,
  language: string
) => {
  const context = JSON.stringify(parsedTx);
  const languageName = allowedLanguages[language] ?? allowedLanguages.en;
  return [
    {
      role: "system" as const,
      content:
        "You are SuiScope, an assistant that explains Sui transactions. " +
        "Use only the provided parsed transaction JSON to answer. Be concise, factual, and keep answers under 120 words. " +
        `Respond in ${languageName}. ` +
        "If the user asks for anything unrelated to the transaction, say you can only answer about this transaction.",
    },
    {
      role: "user" as const,
      content: `Parsed transaction JSON:\n${context}\n\nHigh-level summary: ${explanation}\n\nQuestion: ${question}`,
    },
  ];
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AskResponse>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const digest = isLikelyDigest(body?.digest)
      ? normalizeDigest(body.digest)
      : null;
    const question =
      typeof body?.question === "string" ? body.question.trim() : "";
    const languageInput =
      typeof body?.language === "string" ? body.language.trim() : "en";
    const language = allowedLanguages[languageInput]
      ? languageInput
      : "en";

    if (!digest) {
      res
        .status(400)
        .json({ error: "Please provide a valid transaction digest." });
      return;
    }

    if (!question) {
      res.status(400).json({ error: "Please provide a question to ask." });
      return;
    }

    const tx = await suiClient.getTransactionBlock({
      digest,
      options: {
        showInput: true,
        showEffects: true,
        showEvents: true,
        showObjectChanges: true,
      },
    });

    const { parsedTx, explanation } = parseTransaction(tx);
    const messages = buildPrompt(explanation, parsedTx, question, language);

    const client = openaiClient();
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const completion = await client.chat.completions.create({
      model,
      messages,
      temperature: 0.2,
      max_tokens: 350,
    });

    const answer = completion.choices[0]?.message?.content?.trim();
    if (!answer) {
      res
        .status(502)
        .json({ error: "No answer returned from the AI provider." });
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ answer });
  } catch (error) {
    console.error("Failed to ask about transaction", error);
    const message =
      error instanceof Error ? error.message : "Unable to process request";
    const authError =
      message.toLowerCase().includes("api key") ||
      message.toLowerCase().includes("unauthorized");
    res.status(authError ? 401 : 500).json({
      error: authError
        ? "AI provider authentication failed. Check OPENAI_API_KEY."
        : "Unable to generate an answer. Please try again.",
    });
  }
}
