import type { NextApiRequest, NextApiResponse } from "next";
import { suiClient } from "../../lib/suiClient";
import { parseTransaction } from "../../lib/parse";
import { isLikelyDigest, normalizeDigest } from "../../lib/validation";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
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

    if (!digest) {
      res
        .status(400)
        .json({ error: "Please provide a valid transaction digest." });
      return;
    }

    res.setHeader("Cache-Control", "public, max-age=300");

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
    res.status(200).json({ parsedTx, explanation });
  } catch (error) {
    console.error("Failed to explain transaction digest", error);
    const message =
      error instanceof Error ? error.message : "Unable to explain transaction";
    const notFound = message.toLowerCase().includes("not found");
    res.status(notFound ? 404 : 500).json({
      error: notFound
        ? "Transaction not found on Sui mainnet."
        : "Unable to explain transaction. Please try again.",
    });
  }
}
