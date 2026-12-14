import { AssetError } from "./asset-errors";
import { validateManifest } from "./asset-validator";
import type { AssetManifest } from "./asset-types";

let pending: Promise<AssetManifest> | null = null;

/** Reads the canonical manifest; rejected reads are not cached and may be retried. */
export function loadAssetManifest(options: { url?: string; fetcher?: typeof fetch; reload?: boolean } = {}): Promise<AssetManifest> {
  if (pending && !options.reload && !options.url && !options.fetcher) return pending;
  const url = options.url ?? "/assets/manifest.json";
  const fetcher = options.fetcher ?? fetch;
  const request = (async () => {
    let response: Response;
    try { response = await fetcher(url, { cache: "no-cache" }); } catch (cause) {
      throw new AssetError({ code: "ASSET_FILE_MISSING", reason: `manifest request failed: ${url}`, cause });
    }
    if (!response.ok) throw new AssetError({ code: "ASSET_FILE_MISSING", reason: `manifest returned HTTP ${response.status}: ${url}` });
    let json: unknown;
    try { json = await response.json(); } catch (cause) {
      throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: `manifest is not valid JSON: ${url}`, cause });
    }
    return validateManifest(json);
  })();
  if (!options.url && !options.fetcher) pending = request.catch((error: unknown) => { pending = null; throw error; });
  return request;
}

export function clearAssetManifestCache(): void { pending = null; }
