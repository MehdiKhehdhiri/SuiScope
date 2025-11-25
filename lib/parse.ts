import type { SuiTransactionBlockResponse } from "@mysten/sui.js/client";

type Owner =
  | { AddressOwner: string }
  | { ObjectOwner: string }
  | { Shared: { initial_shared_version: string } }
  | "Immutable";

type OwnedObjectRef = {
  owner?: Owner;
  reference?: {
    objectId?: string;
    version?: string;
    digest?: string;
  };
};

type TransferObjectRef = {
  recipient?: Owner;
  objectRef?: {
    objectId?: string;
    version?: string;
    digest?: string;
  };
};

type DeletedObjectRef = {
  objectId?: string;
  version?: string;
};

export interface ParsedTransaction {
  digest: string | null;
  sender: string | null;
  status: "success" | "failure";
  gasUsed: {
    total: string;
    computation: string;
    storage: string;
    rebate: string;
  };
  moveCalls: string[];
  createdObjects: ParsedObjectEntry[];
  mutatedObjects: ParsedObjectEntry[];
  transferredObjects: ParsedObjectEntry[];
  deletedObjects: ParsedObjectEntry[];
  counterparties: string[];
}

export interface ParsedObjectEntry {
  id: string;
  version: string | null;
  owner: string;
  type: string | null;
  categories: string[];
  recipient?: string | null;
}

const toBigInt = (value?: string | number | bigint | null) => {
  if (value === undefined || value === null) {
    return BigInt(0);
  }
  return BigInt(value);
};

const describeOwner = (owner?: Owner) => {
  if (!owner) {
    return "unknown";
  }
  if (owner === "Immutable") {
    return "immutable";
  }
  if (typeof owner === "object") {
    if ("AddressOwner" in owner) {
      return owner.AddressOwner;
    }
    if ("ObjectOwner" in owner) {
      return `object:${owner.ObjectOwner}`;
    }
    if ("Shared" in owner) {
      return "shared";
    }
  }
  return "unknown";
};

const isAddressOwner = (
  owner?: Owner
): owner is { AddressOwner: string } => {
  return typeof owner === "object" && owner !== null && "AddressOwner" in owner;
};

const isSharedOwner = (owner?: Owner): boolean => {
  return typeof owner === "object" && owner !== null && "Shared" in owner;
};

const formatReference = (ref?: { objectId?: string; version?: string }) => {
  if (!ref?.objectId) {
    return null;
  }
  return ref.version ? `${ref.objectId} (v${ref.version})` : ref.objectId;
};

const classifyObject = (typeTag?: string | null, owner?: Owner) => {
  const categories: string[] = [];
  const lowerType = typeTag?.toLowerCase() ?? "";
  if (lowerType.includes("::coin::coin")) {
    categories.push("Coin");
  }
  if (lowerType.includes("nft")) {
    categories.push("NFT");
  }
  if (isSharedOwner(owner)) {
    categories.push("Shared object");
  }
  if (!categories.length && typeTag) {
    categories.push("Move struct");
  }
  if (!categories.length) {
    categories.push("Object");
  }
  return categories;
};

const extractMoveCalls = (tx: SuiTransactionBlockResponse) => {
  const programmable = tx.transaction?.data.transaction;
  if (!programmable || programmable.kind !== "ProgrammableTransaction") {
    return [];
  }

  const commands =
    Array.isArray((programmable as any).commands) &&
    (programmable as any).commands.length
      ? (programmable as any).commands
      : Array.isArray((programmable as any).transactions)
      ? (programmable as any).transactions
      : [];

  return commands
    .map((command: any): string | null => {
      if (command && "MoveCall" in command) {
        const call = command.MoveCall;
        return `${call.package}::${call.module}::${call.function}`;
      }
      return null;
    })
    .filter((value: string | null): value is string => Boolean(value));
};

export function parseTransaction(tx: SuiTransactionBlockResponse) {
  const effects = tx.effects as any;
  const objectTypeIndex = new Map<string, { objectType?: string | null }>();
  const objectChanges = tx.objectChanges as any[] | undefined;
  objectChanges?.forEach((change) => {
    if (change?.objectId) {
      objectTypeIndex.set(change.objectId, {
        objectType: change.objectType ?? null,
      });
    }
  });

  const gas = effects?.gasUsed;
  const computation = toBigInt(gas?.computationCost);
  const storage = toBigInt(gas?.storageCost);
  const rebate = toBigInt(gas?.storageRebate);
  const totalRaw = computation + storage - rebate;
  const total = totalRaw > BigInt(0) ? totalRaw : BigInt(0);

  const moveCalls = extractMoveCalls(tx);
  const mapOwnedObject = (item?: OwnedObjectRef): ParsedObjectEntry | null => {
    const id = item?.reference?.objectId;
    if (!id) {
      return null;
    }
    const typeInfo = objectTypeIndex.get(id);
    const owner = item?.owner;
    return {
      id,
      version: item?.reference?.version ?? null,
      owner: describeOwner(owner),
      type: typeInfo?.objectType ?? null,
      categories: classifyObject(typeInfo?.objectType, owner),
    };
  };
  const mapTransfer = (
    item?: TransferObjectRef
  ): ParsedObjectEntry | null => {
    const id = item?.objectRef?.objectId;
    if (!id) {
      return null;
    }
    const typeInfo = objectTypeIndex.get(id);
    const owner = item?.recipient;
    return {
      id,
      version: item?.objectRef?.version ?? null,
      owner: describeOwner(owner),
      type: typeInfo?.objectType ?? null,
      categories: classifyObject(typeInfo?.objectType, owner),
      recipient: describeOwner(owner),
    };
  };
  const mapDeleted = (item?: DeletedObjectRef): ParsedObjectEntry | null => {
    if (!item?.objectId) {
      return null;
    }
    const typeInfo = objectTypeIndex.get(item.objectId);
    return {
      id: item.objectId,
      version: item.version ?? null,
      owner: "unknown",
      type: typeInfo?.objectType ?? null,
      categories: classifyObject(typeInfo?.objectType, undefined),
    };
  };

  const createdObjects =
    effects?.created?.map(mapOwnedObject).filter(Boolean) ?? [];
  const mutatedObjects =
    effects?.mutated?.map(mapOwnedObject).filter(Boolean) ?? [];
  const counterparties = new Set<string>();
  const transferredObjects =
    effects?.transferred
      ?.map((item: TransferObjectRef) => {
        if (isAddressOwner(item?.recipient)) {
          counterparties.add(item.recipient.AddressOwner);
        }
        return mapTransfer(item);
      })
      .filter(Boolean) ?? [];
  const deletedObjects =
    effects?.deleted?.map(mapDeleted).filter(Boolean) ?? [];

  const parsedTx: ParsedTransaction = {
    digest: tx.digest ?? null,
    sender: tx.transaction?.data.sender ?? null,
    status: effects?.status.status === "success" ? "success" : "failure",
    gasUsed: {
      total: total.toString(),
      computation: computation.toString(),
      storage: storage.toString(),
      rebate: rebate.toString(),
    },
    moveCalls,
    createdObjects,
    mutatedObjects,
    transferredObjects,
    deletedObjects,
    counterparties: Array.from(counterparties),
  };

  const totalObjectsTouched =
    createdObjects.length +
    mutatedObjects.length +
    transferredObjects.length +
    deletedObjects.length;
  const moveCount = moveCalls.length;
  const otherPartyNote =
    parsedTx.counterparties.length === 0
      ? "No additional parties received assets."
      : parsedTx.counterparties.length === 1
      ? "Party 2 received assets during the swap."
      : `${parsedTx.counterparties.length} other parties received assets.`;

  const explanationParts = [
    `Party 1 ${
      parsedTx.status === "success" ? "successfully completed" : "attempted"
    } this transaction with ${moveCount || "no"} smart-contract action${
      moveCount === 1 ? "" : "s"
    }.`,
    `It touched ${totalObjectsTouched} on-chain item${
      totalObjectsTouched === 1 ? "" : "s"
    } and used a total of ${parsedTx.gasUsed.total} gas units.`,
    otherPartyNote,
  ];

  return {
    parsedTx,
    explanation: explanationParts.join(" "),
  };
}
