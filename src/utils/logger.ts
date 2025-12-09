import { createLogger, transports, format } from "winston";
import "winston-daily-rotate-file";

const transport = new transports.DailyRotateFile({
  level: "debug",
  dirname: "logs",
  filename: "channel-handler-%DATE%.log",
  datePattern: "YYYY-MM-DD",
  zippedArchive: true,
  auditFile: "logs/audit.json",
});

type JsonReplacer = ((this: any, key: string, value: any) => any) | (string | number)[] | null | undefined;

function serializeValue(value: any) {
  if (value instanceof Error) {
    return {
      message: value.message,
      stack: value.stack,
      name: value.name
    };
  }
  // Call toJSON() if available (for GramJS objects)
  // This must be done before JSON.stringify so BigInts can be handled by replacer
  if (value && typeof value.toJSON === 'function') {
    return value.toJSON();
  }
  return value;
}

function wrapReplacer(replacer: JsonReplacer = (k: string, v: any) => v) {
  return (k: string, v: any) => {
    if (typeof v === "bigint") {
      return v.toString();
    }
    if (v instanceof Error) {
      return serializeValue(v);
    }
    if (typeof replacer === "function") {
      return replacer(k, v);
    }
    return v;
  };
}

const loggerJSONstringify: typeof JSON.stringify = (val, replacer, space) => {
  return JSON.stringify(val, wrapReplacer(replacer), space);
};

const logger = createLogger({
  level: process.env.LOG_LEVEL || "info",
  transports: [transport, new transports.Console()],
  format: format.combine(
    format.timestamp(),
    format.printf(({ timestamp, level, message, ...metadata }) => {
      const safeMetadata = Object.fromEntries(
        Object.entries(metadata).map(([k, v]) => [k, serializeValue(v)])
      );
      return `[${timestamp}] ${level}: ${message}. ${Object.keys(safeMetadata).length ? loggerJSONstringify(safeMetadata) : ""}`;
    })
  ),
});

export default logger;
