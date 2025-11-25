import Head from "next/head";
import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { ParsedTransaction, ParsedObjectEntry } from "../lib/parse";
import { isLikelyDigest, normalizeDigest } from "../lib/validation";

interface ExplainResponse {
  parsedTx: ParsedTransaction;
  explanation: string;
}

type PartyCard = {
  label: string;
  address: string;
  role: string;
};

const canonicalUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

const formatAddress = (address: string) =>
  `${address.slice(0, 6)}…${address.slice(-4)}`;

const formatId = (value: string) =>
  value.length > 12 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;

const explorerUrl = (address: string) =>
  `https://suiexplorer.com/address/${address}?network=mainnet`;

const badgeClass = (category: string) =>
  `badge badge-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

const moveLabel = (call: string) => call.split("::").slice(-1)[0];

const translations = {
  en: {
    metaTitle: "SuiScope · Sui Transaction Explainer",
    metaDescription:
      "SuiScope gives you a human-friendly breakdown of any Sui transaction digest: Move calls, parties, gas, and objects touched.",
    heroEyebrow: "SuiScope",
    heroTitle: "Transaction Explainer",
    heroLead:
      "Paste any digest and SuiScope reveals the Move actions, parties, object changes, and gas at a glance.",
    chipMainnet: "Mainnet ready",
    chipNative: "Sui-native",
    step1Label: "Step 1",
    step1Title: "Provide a transaction digest",
    step1Body:
      "We will fetch the transaction, parse it, and surface the humans involved, Move calls, and object changes.",
    secureCopy: "Secure client-side copy",
    digestLabel: "Transaction Digest",
    digestPlaceholder: "0x... or Base58 digest",
    explainCta: "Explain Transaction",
    explainingCta: "Explaining...",
    digestHint: "Powered by your local browser — no digest storage.",
    errors: {
      missingDigest: "Please enter a transaction digest.",
      invalidDigest:
        "Digests should be 8-130 characters in Base58 or 0x-hex format.",
      unexpectedResponse: "Unexpected response from the server.",
      unexpected: "Unexpected error. Please retry.",
    },
    chat: {
      label: "AI chat",
      title: "Ask about this transaction",
      subtitle:
        "Questions stay grounded to the parsed digest — ask about Move calls, gas, or objects.",
      empty: "Ask a question to start the chat.",
      placeholder: "Ask about gas, Move calls, parties, or objects…",
      ask: "Ask",
      asking: "Asking...",
      errors: {
        missingDigest: "Enter a transaction digest first.",
        missingQuestion: "Ask a question to start the chat.",
        generic: "Unable to get an answer.",
      },
    },
    quickQuestions: [
      "Who paid gas and how much?",
      "What assets moved and who received them?",
      "List the Move calls and their purpose.",
      "Any shared objects or NFTs involved?",
      "Did the transaction fail? If so, why?",
    ],
    step2Label: "Step 2",
    step2Title: "Review the breakdown",
    step2Body:
      "Status, key actions, involved parties, and all touched objects in one place.",
    digestLoaded: "Digest loaded",
    digestAwaiting: "Awaiting digest",
    statusLabel: "Status",
    statusText: { success: "success", failure: "failure" },
    smartActions: "Smart-contract actions",
    smartActionsHint:
      "Move calls executed by this transaction's programmable block.",
    objectsTouched: "Objects touched",
    objectsTouchedHint:
      "Sui tracks assets as objects. This count covers created, mutated, transferred, or deleted objects.",
    gasUsed: "Gas used (total)",
    gasUsedHint:
      "Computation gas pays for CPU work; storage gas pays for on-chain data. Rebates reduce the total spent.",
    gasBreakdown: (comp: string, storage: string) =>
      `computation ${comp} • storage ${storage}`,
    partiesHeading: "Parties",
    partiesEmpty: "No identifiable parties for this digest.",
    participantRoles: {
      initiator: "Initiated the transaction",
      receiver: "Received assets",
    },
    highlighted: "Highlighted actions",
    moreActions: (count: number) => `+${count} more`,
    transactionFlow: "Transaction flow",
    steps: "steps",
    party1: "Party 1",
    party2: "Party 2",
    unknown: "unknown",
    network: "network",
    transfers: (count: number) =>
      count
        ? `${count} asset transfer${count === 1 ? "" : "s"}`
        : "No direct transfers",
    timelineEmpty: "No programmable actions to visualize.",
    objectsLane: {
      created: "Created",
      mutated: "Mutated",
      transferred: "Transferred",
      deleted: "Deleted",
    },
    categoryLabels: {
      Coin: "Coin",
      NFT: "NFT",
      "Shared object": "Shared object",
      "Move struct": "Move struct",
      Object: "Object",
    },
    detailsTitle: "Technical breakdown",
    moveCallsTitle: "Move Calls",
    moveCallsHint:
      "Each Move call is a smart-contract function invoked during the transaction.",
    moveCallsEmpty: "No Move calls recorded.",
    objectsTitle: "Objects",
    objectsHint:
      "Objects can represent coins, NFTs, shared data, or any Move struct stored on-chain.",
    objectGroup: {
      noObjects: "No objects.",
      owner: "Owner:",
      recipient: "Recipient:",
      more: (extra: number) => `+${extra} more not shown`,
    },
    rawTitle: "Raw Parsed Transaction",
    copyRaw: "Copy raw parsed transaction",
    emptyState: {
      title: "No transaction reviewed yet.",
      subtitle:
        "Paste a digest above to see participants, Move calls, gas, and object changes.",
    },
    footer: {
      about: "About SuiScope",
      text: "Open-source Sui transaction explainer using the Sui JS client and mainnet RPC. Built for fast Move call insights, parties, objects, and gas clarity.",
      links: {
        suivision: "SuiVision transactions",
        docs: "Sui developer docs",
        github: "GitHub",
      },
    },
    actions: {
      copyValue: "Copy value",
      copyDigest: "Copy transaction digest",
      copyObject: "Copy object ID",
      copyAddress: "Copy address",
      copied: "Copied",
    },
    infoHints: {
      smartActions:
        "Move calls executed by this transaction's programmable block.",
      objectsTouched:
        "Sui tracks assets as objects. This count covers created, mutated, transferred, or deleted objects.",
      gasUsed:
        "Computation gas pays for CPU work; storage gas pays for on-chain data. Rebates reduce the total spent.",
      moveCalls:
        "Each Move call is a smart-contract function invoked during the transaction.",
      objects:
        "Objects can represent coins, NFTs, shared data, or any Move struct stored on-chain.",
    },
    explanation: {
      partyLabel: "Party 1",
      successVerb: "successfully completed",
      failureVerb: "attempted",
      transactionWith: "this transaction with",
      noActions: "no",
      actionSingular: "smart-contract action",
      actionPlural: "smart-contract actions",
      touchedPrefix: "It touched",
      itemSingular: "on-chain item",
      itemPlural: "on-chain items",
      usedGas: "and used a total of",
      gasUnits: "gas units.",
      otherNone: "No additional parties received assets.",
      otherSingle: "Party 2 received assets during the swap.",
      otherMany: (count: number) => `${count} other parties received assets.`,
    },
  },
  es: {
    metaTitle: "SuiScope · Explicador de transacciones Sui",
    metaDescription:
      "SuiScope te ofrece un desglose claro de cualquier digest de transacción Sui: llamadas Move, partes, gas y objetos afectados.",
    heroEyebrow: "SuiScope",
    heroTitle: "Explicador de transacciones",
    heroLead:
      "Pega cualquier digest y SuiScope muestra las acciones Move, las partes, los cambios de objetos y el gas de un vistazo.",
    chipMainnet: "Listo para mainnet",
    chipNative: "Nativo de Sui",
    step1Label: "Paso 1",
    step1Title: "Indica un digest de transacción",
    step1Body:
      "Buscaremos la transacción, la parsearemos y mostraremos las personas, llamadas Move y cambios de objetos.",
    secureCopy: "Copia local segura",
    digestLabel: "Digest de transacción",
    digestPlaceholder: "0x... o digest Base58",
    explainCta: "Explicar transacción",
    explainingCta: "Explicando...",
    digestHint: "Funciona en tu navegador: sin guardar el digest.",
    errors: {
      missingDigest: "Ingresa un digest de transacción.",
      invalidDigest:
        "Los digests deben tener 8-130 caracteres en Base58 o formato hex 0x.",
      unexpectedResponse: "Respuesta inesperada del servidor.",
      unexpected: "Error inesperado. Inténtalo de nuevo.",
    },
    chat: {
      label: "Chat IA",
      title: "Pregunta sobre esta transacción",
      subtitle:
        "Las preguntas se basan en el digest parseado: pregunta sobre Move, gas u objetos.",
      empty: "Haz una pregunta para iniciar el chat.",
      placeholder: "Pregunta sobre gas, llamadas Move, partes u objetos…",
      ask: "Preguntar",
      asking: "Preguntando...",
      errors: {
        missingDigest: "Ingresa primero un digest de transacción.",
        missingQuestion: "Haz una pregunta para iniciar el chat.",
        generic: "No se pudo obtener una respuesta.",
      },
    },
    quickQuestions: [
      "¿Quién pagó el gas y cuánto?",
      "¿Qué activos se movieron y quién los recibió?",
      "Enumera las llamadas Move y su propósito.",
      "¿Hay objetos compartidos o NFTs involucrados?",
      "¿Falló la transacción? Si sí, ¿por qué?",
    ],
    step2Label: "Paso 2",
    step2Title: "Revisa el desglose",
    step2Body:
      "Estado, acciones clave, partes involucradas y todos los objetos tocados en un solo lugar.",
    digestLoaded: "Digest cargado",
    digestAwaiting: "Esperando digest",
    statusLabel: "Estado",
    statusText: { success: "éxito", failure: "fallo" },
    smartActions: "Acciones de contrato",
    smartActionsHint:
      "Llamadas Move ejecutadas por el bloque programable de esta transacción.",
    objectsTouched: "Objetos afectados",
    objectsTouchedHint:
      "Sui maneja activos como objetos. Incluye creados, mutados, transferidos o eliminados.",
    gasUsed: "Gas usado (total)",
    gasUsedHint:
      "El gas de cómputo paga CPU; el de almacenamiento paga datos en cadena. Los rebates reducen el total.",
    gasBreakdown: (comp: string, storage: string) =>
      `cómputo ${comp} • almacenamiento ${storage}`,
    partiesHeading: "Partes",
    partiesEmpty: "No hay partes identificables para este digest.",
    participantRoles: {
      initiator: "Inició la transacción",
      receiver: "Recibió activos",
    },
    highlighted: "Acciones destacadas",
    moreActions: (count: number) => `+${count} más`,
    transactionFlow: "Flujo de transacción",
    steps: "pasos",
    party1: "Parte 1",
    party2: "Parte 2",
    unknown: "desconocido",
    network: "red",
    transfers: (count: number) =>
      count
        ? `${count} transferencia de activos${count === 1 ? "" : "s"}`
        : "Sin transferencias directas",
    timelineEmpty: "Sin acciones programables que mostrar.",
    objectsLane: {
      created: "Creados",
      mutated: "Mutados",
      transferred: "Transferidos",
      deleted: "Eliminados",
    },
    categoryLabels: {
      Coin: "Moneda",
      NFT: "NFT",
      "Shared object": "Objeto compartido",
      "Move struct": "Struct Move",
      Object: "Objeto",
    },
    detailsTitle: "Desglose técnico",
    moveCallsTitle: "Llamadas Move",
    moveCallsHint:
      "Cada llamada Move es una función de contrato inteligente ejecutada en la transacción.",
    moveCallsEmpty: "No hay llamadas Move registradas.",
    objectsTitle: "Objetos",
    objectsHint:
      "Los objetos pueden ser monedas, NFTs, datos compartidos o cualquier struct Move en cadena.",
    objectGroup: {
      noObjects: "Sin objetos.",
      owner: "Propietario:",
      recipient: "Destinatario:",
      more: (extra: number) => `+${extra} más no mostrados`,
    },
    rawTitle: "Transacción parseada (raw)",
    copyRaw: "Copiar transacción parseada",
    emptyState: {
      title: "Aún no se revisa una transacción.",
      subtitle:
        "Pega un digest arriba para ver partes, llamadas Move, gas y cambios de objetos.",
    },
    footer: {
      about: "Sobre SuiScope",
      text: "Explicador de transacciones Sui open-source con el cliente JS y el RPC de mainnet. Hecho para ver rápido llamadas Move, partes, objetos y gas.",
      links: {
        suivision: "Transacciones en SuiVision",
        docs: "Documentación de Sui",
        github: "GitHub",
      },
    },
    actions: {
      copyValue: "Copiar valor",
      copyDigest: "Copiar digest de transacción",
      copyObject: "Copiar ID de objeto",
      copyAddress: "Copiar dirección",
      copied: "Copiado",
    },
    infoHints: {
      smartActions:
        "Llamadas Move ejecutadas por el bloque programable de esta transacción.",
      objectsTouched:
        "Sui maneja activos como objetos. Incluye creados, mutados, transferidos o eliminados.",
      gasUsed:
        "El gas de cómputo paga CPU; el de almacenamiento paga datos en cadena. Los rebates reducen el total.",
      moveCalls:
        "Cada llamada Move es una función de contrato inteligente ejecutada en la transacción.",
      objects:
        "Los objetos pueden ser monedas, NFTs, datos compartidos o cualquier struct Move en cadena.",
    },
    explanation: {
      partyLabel: "Parte 1",
      successVerb: "completó",
      failureVerb: "intentó",
      transactionWith: "esta transacción con",
      noActions: "ninguna",
      actionSingular: "acción de contrato inteligente",
      actionPlural: "acciones de contrato inteligente",
      touchedPrefix: "Tocó",
      itemSingular: "elemento en cadena",
      itemPlural: "elementos en cadena",
      usedGas: "y usó un total de",
      gasUnits: "unidades de gas.",
      otherNone: "Ninguna otra parte recibió activos.",
      otherSingle: "La Parte 2 recibió activos durante el intercambio.",
      otherMany: (count: number) =>
        `${count} partes adicionales recibieron activos.`,
    },
  },
  fr: {
    metaTitle: "SuiScope · Explicateur de transactions Sui",
    metaDescription:
      "SuiScope fournit un résumé clair de tout digest de transaction Sui : appels Move, parties, gaz et objets touchés.",
    heroEyebrow: "SuiScope",
    heroTitle: "Explainer de transaction",
    heroLead:
      "Collez un digest et SuiScope affiche les actions Move, les parties, les objets modifiés et le gaz en un coup d'œil.",
    chipMainnet: "Prêt pour mainnet",
    chipNative: "Natif Sui",
    step1Label: "Étape 1",
    step1Title: "Fournir un digest de transaction",
    step1Body:
      "Nous récupérons la transaction, la parsions et affichons les personnes impliquées, les appels Move et les changements d'objets.",
    secureCopy: "Copie locale sécurisée",
    digestLabel: "Digest de transaction",
    digestPlaceholder: "0x... ou digest Base58",
    explainCta: "Expliquer la transaction",
    explainingCta: "Explication...",
    digestHint: "Fonctionne dans votre navigateur — aucune sauvegarde du digest.",
    errors: {
      missingDigest: "Saisissez un digest de transaction.",
      invalidDigest:
        "Les digests doivent faire 8 à 130 caractères en Base58 ou hex 0x.",
      unexpectedResponse: "Réponse inattendue du serveur.",
      unexpected: "Erreur inattendue. Veuillez réessayer.",
    },
    chat: {
      label: "Chat IA",
      title: "Questions sur cette transaction",
      subtitle:
        "Les questions restent liées au digest parsé — demandez sur les appels Move, le gaz ou les objets.",
      empty: "Posez une question pour démarrer le chat.",
      placeholder: "Demandez sur le gaz, les appels Move, les parties ou les objets…",
      ask: "Demander",
      asking: "Envoi...",
      errors: {
        missingDigest: "Entrez d'abord un digest de transaction.",
        missingQuestion: "Posez une question pour démarrer le chat.",
        generic: "Impossible d'obtenir une réponse.",
      },
    },
    quickQuestions: [
      "Qui a payé le gaz et combien ?",
      "Quels actifs ont bougé et qui les a reçus ?",
      "Liste des appels Move et leur objectif.",
      "Des objets partagés ou des NFTs impliqués ?",
      "La transaction a-t-elle échoué ? Si oui, pourquoi ?",
    ],
    step2Label: "Étape 2",
    step2Title: "Consulter le détail",
    step2Body:
      "Statut, actions clés, parties impliquées et tous les objets touchés, en un seul endroit.",
    digestLoaded: "Digest chargé",
    digestAwaiting: "En attente du digest",
    statusLabel: "Statut",
    statusText: { success: "succès", failure: "échec" },
    smartActions: "Actions de contrat",
    smartActionsHint:
      "Appels Move exécutés par le bloc programmable de cette transaction.",
    objectsTouched: "Objets touchés",
    objectsTouchedHint:
      "Sui gère les actifs en tant qu'objets. Inclut créés, modifiés, transférés ou supprimés.",
    gasUsed: "Gaz utilisé (total)",
    gasUsedHint:
      "Le gaz de calcul paie le CPU ; le gaz de stockage paie les données on-chain. Les rabais réduisent le total.",
    gasBreakdown: (comp: string, storage: string) =>
      `calcul ${comp} • stockage ${storage}`,
    partiesHeading: "Parties",
    partiesEmpty: "Aucune partie identifiable pour ce digest.",
    participantRoles: {
      initiator: "A initié la transaction",
      receiver: "A reçu des actifs",
    },
    highlighted: "Actions mises en avant",
    moreActions: (count: number) => `+${count} de plus`,
    transactionFlow: "Flux de transaction",
    steps: "étapes",
    party1: "Partie 1",
    party2: "Partie 2",
    unknown: "inconnue",
    network: "réseau",
    transfers: (count: number) =>
      count
        ? `${count} transfert d'actif${count === 1 ? "" : "s"}`
        : "Aucun transfert direct",
    timelineEmpty: "Aucune action programmable à afficher.",
    objectsLane: {
      created: "Créés",
      mutated: "Modifiés",
      transferred: "Transférés",
      deleted: "Supprimés",
    },
    categoryLabels: {
      Coin: "Pièce",
      NFT: "NFT",
      "Shared object": "Objet partagé",
      "Move struct": "Struct Move",
      Object: "Objet",
    },
    detailsTitle: "Détail technique",
    moveCallsTitle: "Appels Move",
    moveCallsHint:
      "Chaque appel Move est une fonction de contrat exécutée dans la transaction.",
    moveCallsEmpty: "Aucun appel Move enregistré.",
    objectsTitle: "Objets",
    objectsHint:
      "Les objets peuvent être des pièces, NFTs, données partagées ou tout struct Move stocké on-chain.",
    objectGroup: {
      noObjects: "Aucun objet.",
      owner: "Propriétaire :",
      recipient: "Destinataire :",
      more: (extra: number) => `+${extra} autres non affichés`,
    },
    rawTitle: "Transaction parsée (brut)",
    copyRaw: "Copier la transaction parsée",
    emptyState: {
      title: "Aucune transaction encore affichée.",
      subtitle:
        "Collez un digest ci-dessus pour voir parties, appels Move, gaz et changements d'objets.",
    },
    footer: {
      about: "À propos de SuiScope",
      text: "Explainer de transactions Sui open-source avec le client JS et le RPC mainnet. Pensé pour voir rapidement appels Move, parties, objets et gaz.",
      links: {
        suivision: "Transactions SuiVision",
        docs: "Docs développeur Sui",
        github: "GitHub",
      },
    },
    actions: {
      copyValue: "Copier la valeur",
      copyDigest: "Copier le digest",
      copyObject: "Copier l'ID d'objet",
      copyAddress: "Copier l'adresse",
      copied: "Copié",
    },
    infoHints: {
      smartActions:
        "Appels Move exécutés par le bloc programmable de cette transaction.",
      objectsTouched:
        "Sui gère les actifs en tant qu'objets. Inclut créés, modifiés, transférés ou supprimés.",
      gasUsed:
        "Le gaz de calcul paie le CPU ; le gaz de stockage paie les données on-chain. Les rabais réduisent le total.",
      moveCalls:
        "Chaque appel Move est une fonction de contrat exécutée dans la transaction.",
      objects:
        "Les objets peuvent être des pièces, NFTs, données partagées ou tout struct Move stocké on-chain.",
    },
    explanation: {
      partyLabel: "Partie 1",
      successVerb: "a terminé",
      failureVerb: "a tenté",
      transactionWith: "cette transaction avec",
      noActions: "aucune",
      actionSingular: "action de contrat intelligent",
      actionPlural: "actions de contrat intelligent",
      touchedPrefix: "Cela a touché",
      itemSingular: "élément on-chain",
      itemPlural: "éléments on-chain",
      usedGas: "et a utilisé au total",
      gasUnits: "unités de gaz.",
      otherNone: "Aucune autre partie n'a reçu d'actifs.",
      otherSingle: "La Partie 2 a reçu des actifs pendant l'échange.",
      otherMany: (count: number) =>
        `${count} autres parties ont reçu des actifs.`,
    },
  },
  zh: {
    metaTitle: "SuiScope · Sui 交易解析",
    metaDescription:
      "SuiScope 让任何 Sui 交易 digest 更易读：Move 调用、参与方、gas 和涉及的对象。",
    heroEyebrow: "SuiScope",
    heroTitle: "交易解释器",
    heroLead:
      "粘贴任意 digest，SuiScope 会展示 Move 调用、参与方、对象变化和 gas 消耗。",
    chipMainnet: "主网可用",
    chipNative: "原生 Sui",
    step1Label: "步骤 1",
    step1Title: "提供交易 digest",
    step1Body: "我们会抓取交易、解析它，并展示参与方、Move 调用和对象变化。",
    secureCopy: "本地安全复制",
    digestLabel: "交易 Digest",
    digestPlaceholder: "0x... 或 Base58 digest",
    explainCta: "解释交易",
    explainingCta: "解释中...",
    digestHint: "完全在浏览器中运行，不会存储 digest。",
    errors: {
      missingDigest: "请输入交易 digest。",
      invalidDigest:
        "Digest 需为 8-130 个字符的 Base58 或 0x 开头的十六进制。",
      unexpectedResponse: "服务器返回了意外的响应。",
      unexpected: "发生意外错误，请重试。",
    },
    chat: {
      label: "AI 聊天",
      title: "询问这笔交易",
      subtitle:
        "问题基于已解析的 digest——可询问 Move 调用、gas 或对象。",
      empty: "提问以开始聊天。",
      placeholder: "询问 gas、Move 调用、参与方或对象…",
      ask: "提问",
      asking: "提问中...",
      errors: {
        missingDigest: "请先输入交易 digest。",
        missingQuestion: "提问以开始聊天。",
        generic: "无法获取答案。",
      },
    },
    quickQuestions: [
      "谁支付了 gas，花了多少？",
      "哪些资产发生变动，谁收到了？",
      "列出 Move 调用及其用途。",
      "是否涉及共享对象或 NFT？",
      "交易是否失败？如果是，原因是什么？",
    ],
    step2Label: "步骤 2",
    step2Title: "查看解析结果",
    step2Body: "状态、关键操作、参与方和所有涉及的对象一目了然。",
    digestLoaded: "Digest 已加载",
    digestAwaiting: "等待 digest",
    statusLabel: "状态",
    statusText: { success: "成功", failure: "失败" },
    smartActions: "合约动作",
    smartActionsHint: "此交易的可编程区块中执行的 Move 调用。",
    objectsTouched: "涉及的对象",
    objectsTouchedHint: "Sui 将资产视为对象，统计创建、修改、转移或删除的对象。",
    gasUsed: "Gas 消耗（总计）",
    gasUsedHint: "计算 gas 支付 CPU，存储 gas 支付链上数据，返还会降低总费用。",
    gasBreakdown: (comp: string, storage: string) =>
      `计算 ${comp} • 存储 ${storage}`,
    partiesHeading: "参与方",
    partiesEmpty: "此 digest 没有可识别的参与方。",
    participantRoles: {
      initiator: "发起了这笔交易",
      receiver: "收到了资产",
    },
    highlighted: "重点动作",
    moreActions: (count: number) => `+${count} 条更多`,
    transactionFlow: "交易流程",
    steps: "步骤",
    party1: "参与方 1",
    party2: "参与方 2",
    unknown: "未知",
    network: "网络",
    transfers: (count: number) =>
      count ? `${count} 笔资产转移` : "无直接转移",
    timelineEmpty: "没有可视化的可编程动作。",
    objectsLane: {
      created: "新建",
      mutated: "修改",
      transferred: "转移",
      deleted: "删除",
    },
    categoryLabels: {
      Coin: "代币",
      NFT: "NFT",
      "Shared object": "共享对象",
      "Move struct": "Move 结构体",
      Object: "对象",
    },
    detailsTitle: "技术明细",
    moveCallsTitle: "Move 调用",
    moveCallsHint: "每个 Move 调用都是交易中执行的合约函数。",
    moveCallsEmpty: "没有记录 Move 调用。",
    objectsTitle: "对象",
    objectsHint: "对象可以是代币、NFT、共享数据或任何链上 Move 结构体。",
    objectGroup: {
      noObjects: "没有对象。",
      owner: "所有者：",
      recipient: "接收方：",
      more: (extra: number) => `+${extra} 条未显示`,
    },
    rawTitle: "解析后的原始交易",
    copyRaw: "复制解析结果",
    emptyState: {
      title: "尚未查看交易。",
      subtitle: "在上方粘贴 digest 以查看参与方、Move 调用、gas 和对象变化。",
    },
    footer: {
      about: "关于 SuiScope",
      text: "开源的 Sui 交易解释器，使用 Sui JS 客户端和主网 RPC，快速查看 Move 调用、参与方、对象和 gas。",
      links: {
        suivision: "SuiVision 交易",
        docs: "Sui 开发者文档",
        github: "GitHub",
      },
    },
    actions: {
      copyValue: "复制",
      copyDigest: "复制交易 digest",
      copyObject: "复制对象 ID",
      copyAddress: "复制地址",
      copied: "已复制",
    },
    infoHints: {
      smartActions: "此交易的可编程区块中执行的 Move 调用。",
      objectsTouched:
        "Sui 将资产视为对象，统计创建、修改、转移或删除的对象。",
      gasUsed:
        "计算 gas 支付 CPU，存储 gas 支付链上数据，返还会降低总费用。",
      moveCalls: "每个 Move 调用都是交易中执行的合约函数。",
      objects: "对象可以是代币、NFT、共享数据或任何链上 Move 结构体。",
    },
    explanation: {
      partyLabel: "参与方 1",
      successVerb: "成功完成了",
      failureVerb: "尝试了",
      transactionWith: "这笔交易，包含",
      noActions: "没有",
      actionSingular: "合约动作",
      actionPlural: "合约动作",
      touchedPrefix: "涉及",
      itemSingular: "个链上对象",
      itemPlural: "个链上对象",
      usedGas: "并消耗了总计",
      gasUnits: "gas 单位。",
      otherNone: "没有其他参与方收到资产。",
      otherSingle: "参与方 2 在交换中收到了资产。",
      otherMany: (count: number) => `${count} 个其他参与方收到了资产。`,
    },
  },
} as const;

type LanguageCode = keyof typeof translations;
type Copy = (typeof translations)[LanguageCode];

function CopyGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M13.5 6.5H7.5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M6.5 13.5H5a1.5 1.5 0 0 1-1.5-1.5V6a1.5 1.5 0 0 1 1.5-1.5h5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CopyButton({
  value,
  label = "Copy value",
  variant = "chip",
  copiedLabel = "Copied",
}: {
  value: string;
  label?: string;
  variant?: "chip" | "icon";
  copiedLabel?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error("Unable to copy", error);
    }
  };

  const baseClass =
    variant === "icon"
      ? "copy-control copy-control-icon"
      : "copy-control copy-control-chip";

  return (
    <span
      role="button"
      tabIndex={0}
      className={`${baseClass} ${copied ? "copied" : ""}`}
      onClick={handleCopy}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleCopy();
        }
      }}
      aria-label={copied ? copiedLabel : label}
    >
      {copied ? <span className="copy-check">✓</span> : <CopyGlyph />}
    </span>
  );
}

const InfoHint = ({ text }: { text: string }) => (
  <span className="info-hint" role="tooltip" tabIndex={0}>
    ⓘ
    <span className="info-hint-text">{text}</span>
  </span>
);

const ResponsiveAddress = ({ address }: { address: string }) => (
  <span className="address-wrapper">
    <span className="address-full">{address}</span>
    <span className="address-short">{formatAddress(address)}</span>
  </span>
);

export default function HomePage() {
  const [digest, setDigest] = useState("");
  const [result, setResult] = useState<ExplainResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>("en");

  const languageOptions = useMemo(
    () => [
      { code: "en", label: "English" },
      { code: "es", label: "Español" },
      { code: "fr", label: "Français" },
      { code: "zh", label: "简体中文" },
    ],
    []
  );

  const copy = useMemo<Copy>(() => translations[language] ?? translations.en, [language]);

  const quickQuestions = useMemo(() => copy.quickQuestions, [copy]);
  const pageTitle = copy.metaTitle;
  const pageDescription = copy.metaDescription;

  useEffect(() => {
    setChatMessages([]);
    setChatError(null);
    setChatInput("");
  }, [digest]);

  useEffect(() => {
    setError(null);
    setChatError(null);
  }, [language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    let frame: number | null = null;
    let targetX = 20;
    let targetY = 20;

    const setVars = () => {
      root.style.setProperty("--bg-x", `${targetX}%`);
      root.style.setProperty("--bg-y", `${targetY}%`);
      frame = null;
    };

    const handleMove = (event: PointerEvent) => {
      const xPerc = Math.max(
        8,
        Math.min(92, (event.clientX / window.innerWidth) * 100)
      );
      const yPerc = Math.max(
        6,
        Math.min(94, (event.clientY / window.innerHeight) * 100)
      );
      targetX = xPerc;
      targetY = yPerc;
      if (frame === null) {
        frame = window.requestAnimationFrame(setVars);
      }
    };

    root.style.setProperty("--bg-x", "20%");
    root.style.setProperty("--bg-y", "20%");
    window.addEventListener("pointermove", handleMove);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  const handleExplain = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeDigest(digest);
    if (!normalized) {
      setError(copy.errors.missingDigest);
      return;
    }
    if (!isLikelyDigest(normalized)) {
      setError(copy.errors.invalidDigest);
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);
    setDigest(normalized);

    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ digest: normalized }),
      });

      const raw = await response.text();
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        data = raw;
      }

      if (!response.ok) {
        const fallbackError =
          typeof data === "string"
            ? data
            : data?.error ?? `Request failed (${response.status})`;
        throw new Error(fallbackError);
      }

      if (!data || typeof data !== "object") {
        throw new Error(copy.errors.unexpectedResponse);
      }

      setResult(data as ExplainResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : copy.errors.unexpected
      );
    } finally {
      setIsLoading(false);
    }
  };

  const submitQuestion = async (questionText?: string) => {
    const normalized = normalizeDigest(digest);
    const message = (questionText ?? chatInput).trim();
    if (!normalized) {
      setChatError(copy.chat.errors.missingDigest);
      return;
    }
    if (!message) {
      setChatError(copy.chat.errors.missingQuestion);
      return;
    }

    setChatOpen(true);
    setChatError(null);
    setIsChatLoading(true);
    setChatMessages((prev) => [...prev, { role: "user", content: message }]);
    setChatInput("");

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          digest: normalized,
          question: message,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error ?? copy.chat.errors.generic);
      }
      if (!data?.answer) {
        throw new Error(copy.chat.errors.generic);
      }
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer as string },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : copy.chat.errors.generic
      );
    } finally {
      setIsChatLoading(false);
    }
  };

  const objectsTouched = useMemo(() => {
    if (!result) return 0;
    const {
      createdObjects,
      mutatedObjects,
      transferredObjects,
      deletedObjects,
    } = result.parsedTx;
    return (
      createdObjects.length +
      mutatedObjects.length +
      transferredObjects.length +
      deletedObjects.length
    );
  }, [result]);

  const localizedExplanation = useMemo(() => {
    if (!result) return null;
    const parsedTx = result.parsedTx;
    const moveCount = parsedTx.moveCalls.length;
    const statusVerb =
      parsedTx.status === "success"
        ? copy.explanation.successVerb
        : copy.explanation.failureVerb;
    const actionLabel =
      moveCount === 1
        ? copy.explanation.actionSingular
        : copy.explanation.actionPlural;
    const moveCountText =
      moveCount === 0 ? copy.explanation.noActions : moveCount.toString();
    const objectLabel =
      objectsTouched === 1
        ? copy.explanation.itemSingular
        : copy.explanation.itemPlural;
    const otherPartyNote =
      parsedTx.counterparties.length === 0
        ? copy.explanation.otherNone
        : parsedTx.counterparties.length === 1
        ? copy.explanation.otherSingle
        : copy.explanation.otherMany(parsedTx.counterparties.length);

    return `${copy.explanation.partyLabel} ${statusVerb} ${copy.explanation.transactionWith} ${moveCountText} ${actionLabel}. ${copy.explanation.touchedPrefix} ${objectsTouched} ${objectLabel} ${copy.explanation.usedGas} ${parsedTx.gasUsed.total} ${copy.explanation.gasUnits} ${otherPartyNote}`;
  }, [copy, objectsTouched, result]);

  const participants = useMemo<PartyCard[]>(() => {
    if (!result) return [];
    const items: PartyCard[] = [];
    if (result.parsedTx.sender) {
      items.push({
        label: copy.party1,
        address: result.parsedTx.sender,
        role: copy.participantRoles.initiator,
      });
    }
    const counterparty = result.parsedTx.counterparties[0];
    if (counterparty) {
      items.push({
        label: copy.party2,
        address: counterparty,
        role: copy.participantRoles.receiver,
      });
    }
    return items;
  }, [copy, result]);

  const highlightMoveCalls = result?.parsedTx.moveCalls.slice(0, 3) ?? [];
  const remainingMoves = result
    ? Math.max(0, result.parsedTx.moveCalls.length - highlightMoveCalls.length)
    : 0;

  const timelineCalls = result?.parsedTx.moveCalls ?? [];
  const transfers = result?.parsedTx.transferredObjects ?? [];
  const created = result?.parsedTx.createdObjects ?? [];
  const mutated = result?.parsedTx.mutatedObjects ?? [];
  const deleted = result?.parsedTx.deletedObjects ?? [];

  const renderObjectGroup = (label: string, items: ParsedObjectEntry[]) => {
    if (!items.length) {
      return (
        <div className="object-group">
          <p>
            {label}: 0
          </p>
          <p className="muted small">{copy.objectGroup.noObjects}</p>
        </div>
      );
    }

    return (
      <div className="object-group">
        <p>
          {label}: {items.length}
        </p>
        <ul className="object-list">
          {items.slice(0, 3).map((obj) => (
            <li key={`${label}-${obj.id}-${obj.version ?? "latest"}`}>
              <div className="copy-pill">
                <span title={obj.id}>{formatId(obj.id)}</span>
                <CopyButton
                  value={obj.id}
                  label={copy.actions.copyObject}
                  variant="chip"
                  copiedLabel={copy.actions.copied}
                />
              </div>
              {obj.type && (
                <span className="type-badge" title={obj.type}>
                  {obj.type.split("::").slice(-1)[0]}
                </span>
              )}
              <div className="badge-row">
                {obj.categories.map((category) => (
                  <span
                    key={`${obj.id}-${category}`}
                    className={badgeClass(category)}
                  >
                    {copy.categoryLabels?.[
                      category as keyof Copy["categoryLabels"]
                    ] ?? category}
                  </span>
                ))}
              </div>
              <p className="muted small">
                {copy.objectGroup.owner} {obj.owner}
              </p>
              {obj.recipient && (
                <p className="muted small">
                  {copy.objectGroup.recipient} {obj.recipient}
                </p>
              )}
            </li>
          ))}
          {items.length > 3 && (
            <li className="muted small">
              {copy.objectGroup.more(items.length - 3)}
            </li>
          )}
        </ul>
      </div>
    );
  };

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        {canonicalUrl ? <link rel="canonical" href={canonicalUrl} /> : null}
      </Head>
      <main className="page">
      <header className="hero">
        <div>
          <div className="brand">
            <div className="logo-mark" aria-hidden="true">
              <Image
                src="/suiscope-logo.svg"
                alt="SuiScope logo"
                width={56}
                height={56}
              />
            </div>
            <div>
              <p className="eyebrow">{copy.heroEyebrow}</p>
              <h1>{copy.heroTitle}</h1>
            </div>
          </div>
          <p className="muted lead">
            {copy.heroLead}
          </p>
        </div>
        <div className="hero-chips">
          <span className="chip muted">{copy.chipMainnet}</span>
          <span className="chip">{copy.chipNative}</span>
          <div className="lang-select">
            <select
              id="language-select"
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as LanguageCode)
              }
            >
              {languageOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="content-grid">
        <section className="panel form-panel">
          <header className="panel-head">
            <div>
              <p className="muted tiny">{copy.step1Label}</p>
              <h2>{copy.step1Title}</h2>
              <p className="muted">{copy.step1Body}</p>
            </div>
            <span className="pill accent">{copy.secureCopy}</span>
          </header>

          <form className="form" onSubmit={handleExplain}>
            <label htmlFor="digest-input">{copy.digestLabel}</label>
            <div className="input-row copy-pill digest-pill">
              <input
                id="digest-input"
                type="text"
                value={digest}
                onChange={(event) => setDigest(event.target.value)}
                onFocus={() => setChatOpen(true)}
                onClick={() => setChatOpen(true)}
                placeholder={copy.digestPlaceholder}
              />
              {digest && (
                <CopyButton
                  value={digest}
                  label={copy.actions.copyDigest}
                  variant="icon"
                  copiedLabel={copy.actions.copied}
                />
              )}
            </div>
            <div className="action-row">
              <button type="submit" disabled={isLoading}>
                {isLoading ? copy.explainingCta : copy.explainCta}
              </button>
              <p className="muted tiny">
                {copy.digestHint}
              </p>
            </div>
          </form>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}

          {(chatOpen || chatMessages.length > 0 || chatError) && (
            <section
              className="chat-panel"
              aria-label={copy.chat.title}
            >
              <header className="chat-head">
                <div>
                  <p className="muted tiny">{copy.chat.label}</p>
                  <h3>{copy.chat.title}</h3>
                  <p className="muted small">
                    {copy.chat.subtitle}
                  </p>
                </div>
                <div className="chat-actions">
                  {quickQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="chip subtle"
                      disabled={isChatLoading}
                      onClick={() => submitQuestion(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </header>

              <div className="chat-body">
                {chatMessages.length === 0 ? (
                  <p className="muted small">{copy.chat.empty}</p>
                ) : (
                  <div className="chat-messages">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx + msg.role}
                        className={`chat-bubble ${msg.role === "assistant" ? "assistant" : "user"}`}
                      >
                        <p>{msg.content}</p>
                      </div>
                    ))}
                  </div>
                )}
                {chatError && (
                  <p className="error small" role="alert">
                    {chatError}
                  </p>
                )}
              </div>

              <form
                className="chat-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitQuestion();
                }}
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={copy.chat.placeholder}
                  disabled={isChatLoading}
                />
                <button type="submit" disabled={isChatLoading}>
                  {isChatLoading ? copy.chat.asking : copy.chat.ask}
                </button>
              </form>
            </section>
          )}
        </section>

        <section className="panel summary">
          <header className="panel-head">
            <div>
              <p className="muted tiny">{copy.step2Label}</p>
              <h2>{copy.step2Title}</h2>
              <p className="muted">
                {copy.step2Body}
              </p>
            </div>
            <span className="pill subtle">
              {result ? copy.digestLoaded : copy.digestAwaiting}
            </span>
          </header>
          {result ? (
            <>
              <article className="summary-pill">
                <p>{localizedExplanation ?? result.explanation}</p>
              </article>

              <div className="stat-grid">
                <div className="stat-card">
                  <p>{copy.statusLabel}</p>
                  <strong
                    className={
                      result.parsedTx.status === "success"
                        ? "status success"
                        : "status error"
                    }
                  >
                    {copy.statusText[result.parsedTx.status] ??
                      result.parsedTx.status}
                  </strong>
                </div>
                <div className="stat-card">
                  <p>
                    {copy.smartActions}{" "}
                    <InfoHint text={copy.infoHints.smartActions} />
                  </p>
                  <strong>{result.parsedTx.moveCalls.length}</strong>
                </div>
                <div className="stat-card">
                  <p>
                    {copy.objectsTouched}{" "}
                    <InfoHint text={copy.infoHints.objectsTouched} />
                  </p>
                  <strong>{objectsTouched}</strong>
                </div>
                <div className="stat-card">
                  <p>
                    {copy.gasUsed}{" "}
                    <InfoHint text={copy.infoHints.gasUsed} />
                  </p>
                  <strong>{result.parsedTx.gasUsed.total}</strong>
                  <span className="muted small">
                    {copy.gasBreakdown(
                      result.parsedTx.gasUsed.computation,
                      result.parsedTx.gasUsed.storage
                    )}
                  </span>
                </div>
              </div>

              <div className="section-split">
                <div>
                  <p className="muted">{copy.partiesHeading}</p>
                  <div className="participants">
                    {participants.length ? (
                      participants.map((party) => (
                        <div key={party.label} className="party-card">
                          <div>
                            <p className="party-label">{party.label}</p>
                            <p className="party-role">{party.role}</p>
                          </div>
                          <div className="copy-pill">
                            <a
                              href={explorerUrl(party.address)}
                              target="_blank"
                              rel="noreferrer"
                              title={party.address}
                            >
                              <ResponsiveAddress address={party.address} />
                            </a>
                            <CopyButton
                              value={party.address}
                              label={copy.actions.copyAddress}
                              variant="chip"
                              copiedLabel={copy.actions.copied}
                            />
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="muted">
                        {copy.partiesEmpty}
                      </p>
                    )}
                  </div>
                </div>
                {highlightMoveCalls.length > 0 && (
                  <div>
                    <p className="muted">{copy.highlighted}</p>
                    <div className="chip-row">
                      {highlightMoveCalls.map((call) => (
                        <span key={call} className="chip">
                          {moveLabel(call)}
                        </span>
                      ))}
                      {remainingMoves > 0 && (
                        <span className="chip muted">
                          {copy.moreActions(remainingMoves)}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <section className="visualizer">
                <div className="visualizer-head">
                  <h3>{copy.transactionFlow}</h3>
                  <span className="pill subtle">
                    {timelineCalls.length} {copy.steps}
                  </span>
                </div>
                <div className="lane parties">
                  <div className="party-node">
                    <p>{copy.party1}</p>
                    <strong>
                      {participants[0]
                        ? formatAddress(participants[0].address)
                        : copy.unknown}
                    </strong>
                  </div>
                  <div className="transfer-connector">
                    <span />
                    <p>
                      {copy.transfers(transfers.length)}
                    </p>
                  </div>
                  <div className="party-node">
                    <p>{copy.party2}</p>
                    <strong>
                      {participants[1]
                        ? formatAddress(participants[1].address)
                        : copy.network}
                    </strong>
                  </div>
                </div>

                <div className="timeline">
                  {timelineCalls.length ? (
                    timelineCalls.map((call, index) => (
                      <div key={call + index} className="timeline-step">
                        <div className="bullet">{index + 1}</div>
                        <p className="timeline-label">
                          {moveLabel(call)}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="muted">{copy.timelineEmpty}</p>
                  )}
                </div>

                <div className="lane objects-lane">
                  <div>
                    <p className="muted">{copy.objectsLane.created}</p>
                    <strong>{created.length}</strong>
                  </div>
                  <div>
                    <p className="muted">{copy.objectsLane.mutated}</p>
                    <strong>{mutated.length}</strong>
                  </div>
                  <div>
                    <p className="muted">{copy.objectsLane.transferred}</p>
                    <strong>{transfers.length}</strong>
                  </div>
                  <div>
                    <p className="muted">{copy.objectsLane.deleted}</p>
                    <strong>{deleted.length}</strong>
                  </div>
                </div>
              </section>

              <details className="details">
                <summary>{copy.detailsTitle}</summary>
                <div className="details-grid">
                  <div>
                    <h4>
                      {copy.moveCallsTitle}{" "}
                      <InfoHint text={copy.infoHints.moveCalls} />
                    </h4>
                    {result.parsedTx.moveCalls.length ? (
                      <ul>
                        {result.parsedTx.moveCalls.map((call) => (
                          <li key={call}>{call}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">{copy.moveCallsEmpty}</p>
                    )}
                  </div>
                  <div>
                    <h4>
                      {copy.objectsTitle}{" "}
                      <InfoHint text={copy.infoHints.objects} />
                    </h4>
                    {renderObjectGroup(
                      copy.objectsLane.created,
                      result.parsedTx.createdObjects
                    )}
                    {renderObjectGroup(
                      copy.objectsLane.mutated,
                      result.parsedTx.mutatedObjects
                    )}
                    {renderObjectGroup(
                      copy.objectsLane.transferred,
                      result.parsedTx.transferredObjects
                    )}
                    {renderObjectGroup(
                      copy.objectsLane.deleted,
                      result.parsedTx.deletedObjects
                    )}
                  </div>
                </div>
            </details>

            <details className="details">
              <summary>{copy.rawTitle}</summary>
              <div className="raw-header">
                <p className="muted tiny">{copy.copyRaw}</p>
                <CopyButton
                  value={JSON.stringify(result.parsedTx, null, 2)}
                  label={copy.copyRaw}
                  variant="chip"
                  copiedLabel={copy.actions.copied}
                />
              </div>
              <pre>{JSON.stringify(result.parsedTx, null, 2)}</pre>
            </details>
          </>
      ) : (
          <div className="empty-state">
            <p className="muted">{copy.emptyState.title}</p>
              <p className="muted tiny">
                {copy.emptyState.subtitle}
              </p>
            </div>
          )}
        </section>
      </div>

      <footer className="footer">
        <div className="footer-brand">
          <div className="logo-mark" aria-hidden="true">
            <Image
              src="/suiscope-logo.svg"
              alt="SuiScope logo"
              width={56}
              height={56}
            />
          </div>
          <div>
            <p className="muted tiny">{copy.footer.about}</p>
            <p className="muted">
              {copy.footer.text}
            </p>
          </div>
        </div>
        <div className="footer-links">
          <a
            href="https://suivision.xyz/transactions"
            target="_blank"
            rel="noreferrer"
          >
            {copy.footer.links.suivision}
          </a>
          <a
            href="https://docs.sui.io/"
            target="_blank"
            rel="noreferrer"
          >
            {copy.footer.links.docs}
          </a>
          <a
            href="https://github.com/MehdiKhehdhiri/SuiScope"
            target="_blank"
            rel="noreferrer"
          >
            {copy.footer.links.github}
          </a>
        </div>
      </footer>

      <style jsx>{`
        @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap");
        :global(:root) {
          --bg-x: 20%;
          --bg-y: 20%;
        }
        :global(body) {
          margin: 0;
          font-family: "Space Grotesk", "Inter", system-ui, -apple-system,
            BlinkMacSystemFont, "Segoe UI", sans-serif;
          background: #050816;
          color: #f6f7fb;
          letter-spacing: -0.01em;
        }
        :global(body)::before {
          content: "";
          position: fixed;
          inset: 0;
          background: radial-gradient(
              circle at var(--bg-x) var(--bg-y),
              rgba(52, 82, 178, 0.6),
              rgba(11, 17, 36, 0.25) 42%,
              transparent 60%
            ),
            radial-gradient(
              circle at calc(100% - var(--bg-x))
                calc(12% + (var(--bg-y) / 2)),
              rgba(40, 138, 214, 0.55),
              rgba(10, 15, 32, 0.2) 48%,
              transparent 64%
            ),
            radial-gradient(
              circle at 24% 78%,
              rgba(86, 54, 192, 0.45),
              transparent 58%
            ),
            linear-gradient(
              150deg,
              rgba(10, 14, 30, 0.9),
              rgba(6, 9, 22, 0.85)
            );
          opacity: 1;
          z-index: -1;
          animation: drift 18s ease-in-out infinite alternate;
          filter: saturate(1.05);
          will-change: transform, background;
        }
        :global(::selection) {
          background: rgba(125, 251, 161, 0.25);
          color: #eafaf1;
        }
        :global(*),
        :global(*::before),
        :global(*::after) {
          box-sizing: border-box;
        }
        .page {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          padding: 2.5rem;
          min-height: 100vh;
          background: linear-gradient(
            145deg,
            rgba(255, 255, 255, 0.04),
            rgba(255, 255, 255, 0)
          );
        }
        .hero {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }
        .logo-mark {
          width: 56px;
          height: 56px;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.35);
          background: rgba(255, 255, 255, 0.04);
          display: grid;
          place-items: center;
          flex-shrink: 0;
        }
        .logo-mark img {
          width: 100%;
          height: 100%;
          display: block;
        }
        .hero h1 {
          margin: 0.25rem 0 0.25rem;
          font-size: 2.6rem;
          letter-spacing: -0.03em;
        }
        .lead {
          max-width: 52ch;
          line-height: 1.6;
        }
        .hero-chips {
          display: flex;
          gap: 0.5rem;
          align-items: center;
          flex-wrap: wrap;
        }
        .lang-select {
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }
        .lang-select select {
          background: linear-gradient(130deg, rgba(255, 255, 255, 0.12), rgba(109, 139, 255, 0.16));
          border: 1px solid rgba(255, 255, 255, 0.18);
          box-shadow: 0 10px 28px rgba(71, 193, 255, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(12px);
          color: #f6f7fb;
          border-radius: 999px;
          padding: 0.35rem 0.9rem;
          min-width: 160px;
          cursor: pointer;
        }
        .lang-select select option {
          background: rgba(7, 11, 22, 0.9);
          color: #f6f7fb;
        }
        .lang-select select:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(109, 139, 255, 0.35);
        }
        .panel {
          background: rgba(13, 18, 46, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 1.5rem;
          padding: 2rem;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
          backdrop-filter: blur(20px);
          position: relative;
          overflow: hidden;
        }
        .panel::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: inherit;
          border: 1px solid rgba(255, 255, 255, 0.06);
          mask-image: radial-gradient(circle at 20% 20%, black, transparent 60%);
          opacity: 0.5;
        }
        .panel-head {
          display: flex;
          justify-content: space-between;
          gap: 1rem;
          align-items: flex-start;
          margin-bottom: 1rem;
        }
        .panel-head h2 {
          margin: 0.2rem 0 0;
          letter-spacing: -0.02em;
        }
        .eyebrow {
          letter-spacing: 0.25rem;
          text-transform: uppercase;
          font-size: 0.75rem;
          color: #8ea2ff;
        }
        .muted {
          color: #a7b3d4;
        }
        .tiny {
          font-size: 0.8rem;
          letter-spacing: 0.01em;
        }
        .content-grid {
          display: grid;
          gap: 1.5rem;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        }
        .form-panel {
          align-self: start;
        }
        .form {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          margin-top: 0.5rem;
        }
        .input-row {
          display: flex;
          align-items: stretch;
          gap: 0.5rem;
          position: relative;
        }
        .input-row input {
          flex: 1;
          background: transparent;
          border: none;
          color: inherit;
          font-family: "IBM Plex Mono", "JetBrains Mono", monospace;
          padding: 0.85rem 2.75rem 0.85rem 0.5rem;
          font-size: 1rem;
        }
        .digest-pill {
          padding: 0.45rem 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .digest-pill:focus-within {
          border-color: rgba(125, 251, 161, 0.8);
          box-shadow: 0 0 0 4px rgba(125, 251, 161, 0.16),
            inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .action-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          justify-content: space-between;
          flex-wrap: wrap;
        }
        label {
          font-weight: 600;
        }
        input {
          padding: 1rem;
          border-radius: 1rem;
          border: none;
          background: transparent;
          color: inherit;
          font-family: "IBM Plex Mono", "JetBrains Mono", monospace;
          font-size: 1rem;
          min-height: 56px;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        input:focus-visible {
          outline: none;
        }
        button {
          border: none;
          padding: 1rem;
          border-radius: 16px;
          font-weight: 600;
          background: linear-gradient(120deg, #6d8bff, #47c1ff);
          color: #02030d;
          cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease,
            filter 0.2s ease;
          margin-top: 0.5rem;
          box-shadow: 0 15px 40px rgba(71, 193, 255, 0.25);
        }
        button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        button:not(:disabled):hover {
          transform: translateY(-1px);
          box-shadow: 0 12px 30px rgba(109, 84, 255, 0.4);
          filter: saturate(1.05);
        }
        button:focus-visible {
          outline: none;
          box-shadow: 0 0 0 4px rgba(144, 92, 255, 0.35),
            0 15px 30px rgba(61, 166, 255, 0.35);
        }
        button:active:not(:disabled) {
          transform: translateY(0);
          box-shadow: 0 6px 18px rgba(109, 84, 255, 0.3);
        }
        .copy-control {
          border: none;
          background: linear-gradient(120deg, #6d8bff, #47c1ff);
          color: #071023;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: border-color 0.2s ease, color 0.2s ease,
            transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
          box-shadow: 0 10px 28px rgba(71, 193, 255, 0.25);
        }
        .copy-control-chip {
          width: 26px;
          height: 26px;
          border-radius: 8px;
        }
        .copy-control-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          position: absolute;
          right: 0.75rem;
          top: 50%;
          transform: translateY(-50%);
        }
        .pill {
          padding: 0.4rem 0.75rem;
          border-radius: 999px;
          font-size: 0.85rem;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.06);
        }
        .pill.accent {
          border-color: rgba(125, 251, 161, 0.4);
          background: rgba(125, 251, 161, 0.12);
          color: #c4ffe0;
        }
        .pill.subtle {
          color: #d0ddff;
        }
        .copy-control:hover {
          color: #02030d;
          background: linear-gradient(120deg, #7ea5ff, #63cbff);
          transform: translateY(-1px);
          box-shadow: 0 12px 30px rgba(71, 193, 255, 0.3);
        }
        .copy-control:focus-visible {
          outline: none;
          box-shadow: 0 0 0 4px rgba(125, 251, 161, 0.2);
        }
        .copy-control.copied {
          color: #0c2215;
          background: linear-gradient(120deg, #7dfba1, #4de0a6);
          box-shadow: 0 0 0 4px rgba(125, 251, 161, 0.18);
        }
        .copy-control:active {
          transform: translateY(0);
        }
        .copy-check {
          font-size: 0.85rem;
          font-weight: 700;
        }
        .error {
          margin-top: 1rem;
          color: #ffb4c8;
        }
        .summary h2 {
          margin-top: 0;
        }
        .summary-pill {
          background: linear-gradient(
              135deg,
              rgba(125, 251, 161, 0.08),
              rgba(125, 251, 161, 0)
            ),
            rgba(255, 255, 255, 0.05);
          padding: 1rem;
          border-radius: 1rem;
          margin-bottom: 1.5rem;
          line-height: 1.5;
          border: 1px solid rgba(125, 251, 161, 0.25);
        }
        .participants {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .section-split {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 1rem;
          align-items: start;
        }
        .party-card {
          border-radius: 1rem;
          padding: 1rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.06);
          min-height: 160px;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          justify-content: space-between;
          overflow-wrap: break-word;
          transition: transform 0.2s ease, border-color 0.2s ease;
        }
        .party-card:hover {
          transform: translateY(-2px);
          border-color: rgba(125, 251, 161, 0.4);
        }
        .party-label {
          margin: 0;
          font-weight: 600;
        }
        .party-role {
          margin: 0.25rem 0;
          color: #b6c3ff;
        }
        .party-card a {
          color: #78c4ff;
          text-decoration: none;
          font-weight: 500;
        }
        .party-card a:hover {
          text-decoration: underline;
        }
        .copy-pill {
          display: inline-flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.35rem;
          padding: 0.35rem 0.75rem;
          border-radius: 18px;
          background: rgba(18, 23, 44, 0.7);
          border: 1px solid rgba(130, 178, 255, 0.25);
          margin-top: 0.4rem;
          width: 100%;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .copy-pill span,
        .copy-pill a {
          display: inline-flex;
          align-items: center;
          font-family: "JetBrains Mono", "Fira Mono", "Menlo", monospace;
          color: #fbfdff;
          text-decoration: none;
          letter-spacing: 0;
          gap: 0.35rem;
        }
        .address-wrapper {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          word-break: break-word;
          line-height: 1.2;
        }
        .address-full {
          display: none;
        }
        .address-short {
          display: inline-flex;
        }
        .copy-pill .copy-control-chip {
          border: none;
          background: linear-gradient(120deg, #6d8bff, #47c1ff);
          color: #071023;
          box-shadow: 0 10px 28px rgba(71, 193, 255, 0.25);
        }
        .stat-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .stat-card p {
          margin: 0;
          color: #bac4e2;
          font-size: 0.9rem;
        }
        .stat-card strong {
          font-size: 1.4rem;
          display: block;
          margin-top: 0.5rem;
          word-break: break-word;
          letter-spacing: -0.01em;
        }
        .stat-card:last-child strong {
          font-size: 1.2rem;
        }
        .stat-card .muted {
          word-break: break-word;
        }
        .party-card a {
          word-break: break-all;
        }
        .status.success {
          color: #7dfba1;
        }
        .status.error {
          color: #ffb4c8;
        }
        .small {
          font-size: 0.8rem;
          display: block;
          margin-top: 0.25rem;
        }
        .chip-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
        }
        .chip {
          padding: 0.4rem 0.9rem;
          border-radius: 999px;
          background: linear-gradient(120deg, rgba(255, 255, 255, 0.12), rgba(61, 166, 255, 0.15));
          font-size: 0.85rem;
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        }
        .visualizer-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
        }
        .details {
          background: rgba(0, 0, 0, 0.3);
          padding: 1rem;
          border-radius: 1rem;
          margin-bottom: 1rem;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }
        .raw-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin: 0.5rem 0 0.75rem;
        }
        .details summary {
          cursor: pointer;
          font-weight: 600;
          letter-spacing: -0.01em;
        }
        .details summary::marker {
          color: #8ea2ff;
        }
        .details-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 1rem;
          margin-top: 1rem;
          align-items: start;
        }
        .details-grid > div {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        ul {
          padding-left: 1.2rem;
          margin: 0.5rem 0;
        }
        ul li {
          word-break: break-word;
          line-height: 1.4;
          white-space: normal;
        }
        :global(.info-hint) {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          margin-left: 0.35rem;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.18);
          font-size: 0.65rem;
          cursor: help;
          position: relative;
          flex-shrink: 0;
          vertical-align: middle;
        }
        :global(.info-hint-text) {
          display: none;
          position: absolute;
          bottom: 135%;
          left: 50%;
          transform: translate(-50%, 6px);
          background: #050816;
          color: #f6f7fb;
          padding: 0.5rem 0.65rem;
          border-radius: 0.5rem;
          min-width: 200px;
          max-width: 260px;
          font-size: 0.75rem;
          line-height: 1.3;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
          white-space: normal;
          word-break: break-word;
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
          transition: opacity 0.12s ease, transform 0.12s ease,
            visibility 0.12s ease;
          z-index: 3;
        }
        :global(.info-hint:hover .info-hint-text),
        :global(.info-hint:focus-visible .info-hint-text) {
          display: block;
          opacity: 1;
          visibility: visible;
          transform: translate(-50%, -4px);
        }
        .details h4 {
          margin: 0 0 0.25rem;
          word-break: break-word;
          white-space: normal;
        }
        .details p,
        .details ul {
          word-break: break-word;
          white-space: normal;
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
        .object-group {
          margin-top: 1rem;
        }
        .object-list {
          list-style: none;
          padding: 0;
          margin: 0.5rem 0 0;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .object-list li {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 0.8rem;
          padding: 0.75rem;
        }
        .object-id-block span {
          font-weight: 600;
        }
        .badge-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
          margin: 0.4rem 0;
        }
        .badge {
          font-size: 0.75rem;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .badge-coin {
          background: rgba(124, 201, 255, 0.2);
          color: #84cbff;
        }
        .badge-nft {
          background: rgba(255, 116, 208, 0.2);
          color: #ff93dd;
        }
        .badge-shared-object {
          background: rgba(255, 190, 92, 0.2);
          color: #ffcf91;
        }
        .badge-move-struct {
          background: rgba(127, 255, 212, 0.2);
          color: #a6ffe1;
        }
        .badge-object {
          background: rgba(255, 255, 255, 0.12);
        }
        .type-badge {
          display: inline-block;
          background: rgba(0, 0, 0, 0.3);
          padding: 0.15rem 0.5rem;
          border-radius: 0.6rem;
          font-size: 0.7rem;
          margin-top: 0.4rem;
        }
        .visualizer {
          margin-bottom: 1.5rem;
          padding: 1.25rem;
          border-radius: 1.25rem;
          background: rgba(0, 0, 0, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.06);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
        }
        .lane {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .lane.parties {
          justify-content: space-between;
          margin-bottom: 1rem;
        }
        .party-node {
          flex: 1;
          padding: 1rem;
          border-radius: 1rem;
          background: rgba(255, 255, 255, 0.04);
          text-align: center;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        .party-node strong {
          display: block;
          margin-top: 0.3rem;
          font-size: 1.2rem;
        }
        .transfer-connector {
          flex: 1;
          text-align: center;
          position: relative;
          color: #a5b6ff;
          font-size: 0.9rem;
        }
        .transfer-connector span {
          display: block;
          height: 2px;
          background: linear-gradient(90deg, #7c56ff, #3ea1ff);
          margin-bottom: 0.5rem;
        }
        .timeline {
          display: flex;
          overflow-x: auto;
          gap: 1rem;
          padding: 0.5rem 0;
          margin-bottom: 1rem;
          scrollbar-width: thin;
        }
        .timeline-step {
          min-width: 120px;
          text-align: center;
        }
        .timeline-step .bullet {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          margin: 0 auto 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #905cff, #3da6ff);
          color: #fff;
          font-weight: 700;
        }
        .timeline-label {
          margin: 0;
          font-size: 0.9rem;
          color: #dbe6ff;
        }
        .objects-lane {
          justify-content: space-between;
        }
        .objects-lane > div {
          flex: 1;
          text-align: center;
          padding: 0.5rem;
          background: rgba(255, 255, 255, 0.04);
          border-radius: 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        pre {
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-word;
          background: rgba(0, 0, 0, 0.4);
          padding: 1rem;
          border-radius: 1rem;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }
        .empty-state {
          padding: 1rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px dashed rgba(255, 255, 255, 0.15);
          border-radius: 1rem;
        }
        .chat-panel {
          margin-top: 1rem;
          padding: 1rem;
          border-radius: 1.25rem;
          background: rgba(0, 0, 0, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .chat-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .chat-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .chat-actions button {
          border: none;
          cursor: pointer;
          color: #f6f7fb;
          background: rgba(255, 255, 255, 0.08);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
        }
        .chat-actions button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .chat-body {
          background: rgba(255, 255, 255, 0.03);
          border-radius: 1rem;
          padding: 0.75rem;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }
        .chat-messages {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          max-height: 220px;
          overflow-y: auto;
          padding: 0.25rem;
        }
        .chat-bubble {
          padding: 0.75rem;
          border-radius: 0.9rem;
          line-height: 1.4;
        }
        .chat-bubble.user {
          background: linear-gradient(120deg, rgba(109, 139, 255, 0.25), rgba(71, 193, 255, 0.2));
          border: 1px solid rgba(109, 139, 255, 0.35);
        }
        .chat-bubble.assistant {
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .chat-input-row {
          display: flex;
          gap: 0.5rem;
          align-items: center;
          flex-wrap: wrap;
        }
        .chat-input-row input {
          flex: 1;
          min-width: 220px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 12px;
          padding: 0.75rem 0.85rem;
          color: inherit;
        }
        .chat-input-row button {
          margin: 0;
          padding: 0.75rem 1.2rem;
        }
        .footer {
          margin-top: 1rem;
          padding: 1.25rem 1.5rem;
          border-radius: 1.25rem;
          background: rgba(0, 0, 0, 0.3);
          border: 1px solid rgba(255, 255, 255, 0.06);
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          align-items: center;
          justify-content: space-between;
        }
        .footer-brand {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          max-width: 640px;
        }
        .footer-links {
          display: flex;
          gap: 0.85rem;
          flex-wrap: wrap;
        }
        .footer a {
          color: #78c4ff;
          text-decoration: none;
          font-weight: 600;
        }
        .footer a:hover {
          text-decoration: underline;
        }
        :global(::-webkit-scrollbar) {
          height: 8px;
          width: 8px;
        }
        :global(::-webkit-scrollbar-thumb) {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 8px;
        }
        :global(::-webkit-scrollbar-track) {
          background: rgba(255, 255, 255, 0.05);
        }
        @keyframes drift {
          from {
            transform: translate3d(-1%, 1%, 0) scale(1);
          }
          to {
            transform: translate3d(2.5%, -2.5%, 0) scale(1.04);
          }
        }
        @media (max-width: 600px) {
          .page {
            padding: 1.5rem;
          }
          .lane.parties {
            flex-direction: column;
          }
          .transfer-connector {
            width: 100%;
          }
        }
        @media (min-width: 720px) {
          .address-full {
            display: inline-flex;
          }
          .address-short {
            display: none;
          }
        }
      `}</style>
      </main>
    </>
  );
}
