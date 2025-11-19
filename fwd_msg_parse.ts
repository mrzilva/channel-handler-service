import { InlineKeyboardMarkup, MessageEntity } from "node-telegram-bot-api";
import { msgAdditionalDataType } from "../types/type";

// tai cia nusiemu solanos adresa is fwd
export const parseTokenAddress = async (msgText: string, msgAdditionalData: msgAdditionalDataType = {}) => {
  /* //OLD 
  const solanaAddress = findSolanaAddress(msgText);
  if (!solanaAddress) {
    return "";
  }
  return solanaAddress[0];*/
  const { solanaAddress, methodUsed } = findSolanaAddressNew(msgText, msgAdditionalData);
  //console.log(`Method used to find Solana address: ${methodUsed}`, solanaAddress);
  if (!solanaAddress) {
    return "";
  }

  return solanaAddress;
};

/* new solana address parser 

method 1: match first 43-44 alphanumeric characters

method 2: replace all non-alphanumeric characters with empty string and then match first 43-44 characters

method 3: replace all non-alphanumeric characters, if length is up to 50 characters, replace spaces with empty string and then match first 43-44 characters

method 4: if pump is found, return text before pump

method 5:  If "pump" is found in spaceremoved, return text before "pump"

method 6: If newlines are found, split the text by newlines and then match first 43-44 characters

*/

const findSolanaAddressNew = (textNotFormatted: string, msgAdditionalData: msgAdditionalDataType = {}) => {
  let text = textNotFormatted.replace("11111111111111111111111111111111111111112", "");
  // if text has solscan.io/account/8a1EoJYsGFnjCdmaacm1Ks7vcMt9raoKVvKvX6Hw76vK or solscan.io/account/([A-Za-z0-9]{43,44}), replace it with "" (empty string)
  text = text.replace(/solscan\.io\/account\/[A-Za-z0-9]{43,44}/g, "");
  // Method 0: if solscan.io/token/ is found, return text after solscan.io/token/
  const method0 = text.match(/solscan\.io\/token\/([A-Za-z0-9]{43,44})/)?.[1];
  if (method0) {
    return { solanaAddress: method0, methodUsed: 0 };
  }

  // Method 0.1: if pump.fun/ is found, return text after pump.fun/
  const method01 = text.match(/pump\.fun\/([A-Za-z0-9]{43,44})/)?.[1];
  if (method01) {
    return { solanaAddress: method01, methodUsed: 0.1 };
  }

  // Method 1: Match first 43-44 alphanumeric characters
  const method1 = text.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
  if (method1) {
    return { solanaAddress: method1, methodUsed: 1 };
  }

  // Method 2: Replace all non-alphanumeric characters and then match first 43-44 characters
  const cleanedTextMethod2 = text.replace(/[^a-zA-Z0-9\s\r\n\t]/g, "");
  const method2 = cleanedTextMethod2.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
  if (method2) {
    return { solanaAddress: method2, methodUsed: 2 };
  }

  // Method 3: Replace all non-alphanumeric characters, if length <= 50, replace spaces and then match first 43-44 characters
  if (cleanedTextMethod2.length <= 50) {
    //TODO: galimai naudoti ir tuo atveju jeigu nera newlines
    const cleanedTextMethod3 = cleanedTextMethod2.replace(/\s+/g, "");
    const method3 = cleanedTextMethod3.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
    if (method3) {
      return { solanaAddress: method3, methodUsed: 3 };
    }
  }

  // Method 4: If "pump" is found, return text before "pump"
  const method4 = cleanedTextMethod2.match(/(.*)pump/)?.[1].replace(/\s+/g, "");
  if (method4) {
    return { solanaAddress: method4 + "pump", methodUsed: 4 };
  }

  const textWithoutSpaces = cleanedTextMethod2.replace(/\s+/g, "");
  // Method 5 updated:  If "pump" is found in spaceremoved, return text before "pump"
  const method4Upd = textWithoutSpaces.match(/(.*)pump/)?.[1];
  if (method4Upd) {
    return { solanaAddress: method4Upd + "pump", methodUsed: 5 };
  }

  // Method 6: If newlines are found, split the text by newlines and then match first 43-44 characters
  if (cleanedTextMethod2.includes("\n")) {
    // Split the text by newlines
    const lines = cleanedTextMethod2.split(/\r?\n/);

    // Try to find a match on each line
    for (const line of lines) {
      const lineWithoutSpaces = line.replace(/\s+/g, "");
      const match = lineWithoutSpaces.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
      if (match) {
        return { solanaAddress: match, methodUsed: 6 };
      }
    }
  }

  // Return null if no valid result found
  // If no address found in textNotFormatted, try additional data sources
  // Helper function to process text through key methods
  const processTextForAddress = (sourceText: string, methodOffset: number = 0) => {
    let processedText = sourceText.replace("11111111111111111111111111111111111111112", "");
    processedText = processedText.replace(/solscan\.io\/account\/[A-Za-z0-9]{43,44}/g, "");
    //https://t.me/solcypher_bot?start=yJpByeIQ76SUHa1bbF6_6GdVZc4wA6fjxFYaknvk8e92JtMHyJyWMikdR3Dbpump
    // if _bot?start= is found, try to parse by symbols: _-=|& and then match first 43-44 characters

    // Method -1: _bot?start= parsing with symbols _-=|&
    if (processedText.includes("_bot?start=")) {
      const splitBySymbols = processedText.split(/[_\-=|&]/);
      for (const segment of splitBySymbols) {
        const match = segment.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
        if (match) {
          return { solanaAddress: match, methodUsed: 9.5 + methodOffset };
        }
      }
    }

    // Method 0: solscan.io/token/
    const method0 = processedText.match(/solscan\.io\/token\/([A-Za-z0-9]{43,44})/)?.[1];
    if (method0) {
      return { solanaAddress: method0, methodUsed: 10 + methodOffset };
    }

    // Method 0.1: pump.fun/
    const method01 = processedText.match(/pump\.fun\/([A-Za-z0-9]{43,44})/)?.[1];
    if (method01) {
      return { solanaAddress: method01, methodUsed: 11 + methodOffset };
    }

    // Method 1: Match first 43-44 alphanumeric characters
    const method1 = processedText.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
    if (method1) {
      return { solanaAddress: method1, methodUsed: 12 + methodOffset };
    }

    // Method 2: Replace all non-alphanumeric characters
    const cleanedText = processedText.replace(/[^a-zA-Z0-9\s\r\n\t]/g, "");
    const method2 = cleanedText.match(/\b[A-Za-z0-9]{43,44}\b/g)?.[0];
    if (method2) {
      return { solanaAddress: method2, methodUsed: 13 + methodOffset };
    }

    return null;
  };

  // Try reply_markup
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

  // Try caption_entities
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

  return { solanaAddress: null, methodUsed: 0 };
};
