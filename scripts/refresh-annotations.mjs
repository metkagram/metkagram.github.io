// Editorial command only. The build and the published site use static data.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";

async function refreshLocally() {
  const cwd = path.resolve(process.env.METKAGRAM_ANNOTATION_DIR || "../metkagram/research_core/source/annotation_service");
  const python = path.join(cwd, ".venv/bin/python");
  if (!existsSync(python)) throw new Error("Missing private annotation environment. Set METKAGRAM_ANNOTATION_DIR or start the service and set METKAGRAM_ANNOTATION_URL. See docs/ANNOTATION_REFRESH.md.");

  // Let the OS choose a free loopback port. Only stop the instance we started.
  const server = spawn(python, [
    "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "0",
    "--no-use-colors", "--no-access-log"
  ], {
    cwd, stdio: ["ignore", "inherit", "pipe"],
    env: { OMP_NUM_THREADS: "5", TOKENIZERS_PARALLELISM: "false", ...process.env }
  });
  const stop = () => server.kill();
  process.once("exit", stop);
  const lines = createInterface({ input: server.stderr });
  const timeout = setTimeout(stop, 120_000);
  try {
    for await (const line of lines) {
      console.error(line);
      const ready = line.match(/Uvicorn running on (http:\/\/127\.0\.0\.1:\d+)/);
      if (!ready) continue;
      clearTimeout(timeout);
      process.env.METKAGRAM_ANNOTATION_URL = ready[1];
      await import("./generate-practice-annotations.mjs");
      return;
    }
    throw new Error("The local annotation service stopped before startup completed.");
  } finally {
    clearTimeout(timeout);
    lines.close();
    stop();
  }
}

if (process.env.METKAGRAM_ANNOTATION_URL) await import("./generate-practice-annotations.mjs");
else await refreshLocally();
