import { execFileSync, spawn } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SealKit } from "@/lib/family/sealed/chat";
import { nativeSeal } from "../tv/src/seal/native";

/**
 * The library as the apps have it, from seal/examples/ask.rs. The apps' calls
 * wait for their answer, so this one does too, through two named pipes.
 */
export function appSeal(program: string): {
  seal: SealKit["seal"];
  stop: () => void;
} {
  const folder = mkdtempSync(join(tmpdir(), "seal-"));
  const [questions, answers] = ["questions", "answers"].map((name) =>
    join(folder, name),
  );
  execFileSync("mkfifo", [questions, answers]);
  const child = spawn(
    "sh",
    ["-c", '"$0" <"$1" >"$2"', program, questions, answers],
    { stdio: "ignore" },
  );
  const write = openSync(questions, "w");
  const read = openSync(answers, "r");
  const chunk = Buffer.alloc(65_536);
  const call = (request: string) => {
    writeSync(write, `${request}\n`);
    const parts: Buffer[] = [];
    for (;;) {
      const length = readSync(read, chunk);
      if (length === 0) throw new Error("The library stopped");
      parts.push(Buffer.from(chunk.subarray(0, length)));
      if (chunk[length - 1] === 10) return Buffer.concat(parts).toString();
    }
  };
  return {
    seal: nativeSeal(call),
    stop: () => {
      closeSync(write);
      closeSync(read);
      child.kill();
    },
  };
}
