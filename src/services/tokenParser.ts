/**
 * Token Parser Service
 * Extracts Solana token addresses from messages
 * Direct port of battle-tested logic from fwd_msg_parse.ts
 */

// TODO: Replace with actual MTProto message types when library is chosen (Gram.js/Telethon)
// For now, accept any message-like structure
// When we choose MTProto library, we'll import their actual types
type MessageData = {
  text?: string;
  caption?: string;
  reply_markup?: {
    inline_keyboard?: Array<Array<{
      text?: string;
      url?: string;
    }>>;
  };
  entities?: Array<{
    url?: string;
    [key: string]: any;
  }>;
  caption_entities?: Array<{
    url?: string;
    [key: string]: any;
  }>;
  [key: string]: any;
};

type ParseResult = {
  address: string | null;
  method: number;
};

/**
 * Parse Solana token address from message
 * Battle-tested logic from fwd_msg_parse.ts
 */
export function parseTokenAddress(message: MessageData): ParseResult {
  const text = message.text || message.caption || '';

  // Direct port of findSolanaAddressNew
  const { address, method } = findSolanaAddressNew(text, message);

  return { address, method };
}

/**
 * Core parsing logic - exact copy from fwd_msg_parse.ts
 */
function findSolanaAddressNew(textNotFormatted: string, msgAdditionalData: MessageData = {}) {
  let text = textNotFormatted.replace("11111111111111111111111111111111111111112", "");
  text = text.replace(/solscan\.io\/account\/[A-Za-z0-9]{43,44}/g, "");

  // Method 0: solscan.io/token/
  const method0 = text.match(/solscan\.io\/token\/([A-Za-z0-9]{43,44})/)?.[1];
  if (method0) {
    return { address: method0, method: 0 };
  }

  // Method 0.1: pump.fun/
  const method01 = text.match(/pump\.fun\/([A-Za-z0-9]{43,44})/)?.[1];
  if (method01) {
    return { address: method01, method: 0.1 };
  }

  // Method 1: Match first 43-44 alphanumeric characters
  const method1 = text.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
  if (method1) {
    return { address: method1, method: 1 };
  }

  // Method 2: Clean non-alphanumeric then match
  const cleanedTextMethod2 = text.replace(/[^a-zA-Z0-9\s\r\n\t]/g, "");
  const method2 = cleanedTextMethod2.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
  if (method2) {
    return { address: method2, method: 2 };
  }

  // Method 3: Short text (≤50 chars), remove spaces
  if (cleanedTextMethod2.length <= 50) {
    const cleanedTextMethod3 = cleanedTextMethod2.replace(/\s+/g, "");
    const method3 = cleanedTextMethod3.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
    if (method3) {
      return { address: method3, method: 3 };
    }
  }

  // Method 4: Extract before "pump"
  const method4 = cleanedTextMethod2.match(/(.*)pump/)?.[1]?.replace(/\s+/g, "");
  if (method4) {
    return { address: method4 + "pump", method: 4 };
  }

  const textWithoutSpaces = cleanedTextMethod2.replace(/\s+/g, "");

  // Method 5: Extract before "pump" in space-removed text
  const method4Upd = textWithoutSpaces.match(/(.*)pump/)?.[1];
  if (method4Upd) {
    return { address: method4Upd + "pump", method: 5 };
  }

  // Method 6: Line-by-line parsing
  if (cleanedTextMethod2.includes("\n")) {
    const lines = cleanedTextMethod2.split(/\r?\n/);
    for (const line of lines) {
      const lineWithoutSpaces = line.replace(/\s+/g, "");
      const match = lineWithoutSpaces.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
      if (match) {
        return { address: match, method: 6 };
      }
    }
  }

  // Helper function for additional data sources
  const processTextForAddress = (sourceText: string, methodOffset: number = 0) => {
    let processedText = sourceText.replace("11111111111111111111111111111111111111112", "");
    processedText = processedText.replace(/solscan\.io\/account\/[A-Za-z0-9]{43,44}/g, "");

    // Method 9.5: Bot start params with delimiters _-=|&
    if (processedText.includes("_bot?start=")) {
      const splitBySymbols = processedText.split(/[_\-=|&]/);
      for (const segment of splitBySymbols) {
        const match = segment.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
        if (match) {
          return { address: match, method: 9.5 + methodOffset };
        }
      }
    }

    // Repeat main methods for additional sources
    const m0 = processedText.match(/solscan\.io\/token\/([A-Za-z0-9]{43,44})/)?.[1];
    if (m0) return { address: m0, method: 10 + methodOffset };

    const m01 = processedText.match(/pump\.fun\/([A-Za-z0-9]{43,44})/)?.[1];
    if (m01) return { address: m01, method: 11 + methodOffset };

    const m1 = processedText.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
    if (m1) return { address: m1, method: 12 + methodOffset };

    const cleaned = processedText.replace(/[^a-zA-Z0-9\s\r\n\t]/g, "");
    const m2 = cleaned.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
    if (m2) return { address: m2, method: 13 + methodOffset };

    return null;
  };

  // Try inline keyboard buttons
  if (msgAdditionalData.reply_markup?.inline_keyboard) {
    for (const row of msgAdditionalData.reply_markup.inline_keyboard) {
      for (const button of row) {
        if (button.text) {
          const result = processTextForAddress(button.text, 0);
          if (result) return result;
        }
        if (button.url) {
          const result = processTextForAddress(button.url, 0);
          if (result) return result;
        }
      }
    }
  }

  // Try caption entities
  if (msgAdditionalData.caption_entities) {
    for (const entity of msgAdditionalData.caption_entities) {
      if (entity.url) {
        const result = processTextForAddress(entity.url, 10);
        if (result) return result;
      }
    }
  }

  // Try entities
  if (msgAdditionalData.entities) {
    for (const entity of msgAdditionalData.entities) {
      if (entity.url) {
        const result = processTextForAddress(entity.url, 20);
        if (result) return result;
      }
    }
  }

  return { address: null, method: 0 };
}