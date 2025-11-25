import { SuiClient, getFullnodeUrl } from "@mysten/sui.js/client";

const defaultUrl = getFullnodeUrl("mainnet");
const rpcUrl = process.env.SUI_RPC_URL || defaultUrl;

export const suiClient = new SuiClient({
  url: rpcUrl,
});
