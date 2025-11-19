import { readFileSync } from "fs";
import { join } from "path";
import { utils, ParsedKey } from "ssh2";
import logger from "../../utils/logger";
// Read private key from certs directory
//const privateKeyPath = join(__dirname, "../certs/id_ed25519");
const privateKeyPath = join(__dirname, "../../../id_ed25519");
logger.info("Reading private key from:", { privateKeyPath });
const content = readFileSync(privateKeyPath, "utf-8");
export const generateSignature = async (data: string): Promise<string> => {
  try {
    // Read private key from certs directory
    //const privateKeyPath = join(__dirname, "../certs/id_ed25519");

    // Parse the OpenSSH private key
    const result = utils.parseKey(content);

    if (result instanceof Error) {
      throw result;
    }

    const parsedKey = result as ParsedKey;

    if (!parsedKey || !parsedKey.getPrivatePEM()) {
      throw new Error("Invalid private key format");
    }

    // Convert data to Buffer
    const messageBuffer = Buffer.from(data);

    // Sign the message
    const signature = parsedKey.sign(messageBuffer);

    // Convert signature to base64 string
    return Buffer.from(signature).toString("base64");
  } catch (error) {
    console.error("Error generating signature:", error);
    throw new Error("Failed to generate signature");
  }
};
