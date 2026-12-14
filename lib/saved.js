import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const defaultFile = fileURLToPath(new URL("../saved.json", import.meta.url));

export function createSavedStore(file = defaultFile) {
  async function readIds() {
    let contents;
    try {
      contents = await readFile(file, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return new Set();
      throw error;
    }

    const ids = JSON.parse(contents);
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      throw new Error("Expected an array of job IDs in the saved jobs file");
    }
    return new Set(ids);
  }

  // Queue the entire read-modify-write so overlapping requests can't lose a save.
  let pending = Promise.resolve();

  function setSaved(id, saved) {
    const update = pending.then(async () => {
      const ids = await readIds();
      if (ids.has(id) === saved) return false;

      if (saved) ids.add(id);
      else ids.delete(id);

      // Readers see either the previous list or the complete new one.
      const temp = `${file}.tmp`;
      await writeFile(temp, JSON.stringify([...ids]) + "\n");
      await rename(temp, file);
      return true;
    });

    // Report the error to this caller, but let the next request try again.
    pending = update.catch(() => {});
    return update;
  }

  return { readIds, setSaved };
}
