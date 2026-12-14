import type { AssetRecord, AssetType } from "./asset-types";

export type AssetErrorCode =
  | "ASSET_NOT_FOUND"
  | "ASSET_FILE_MISSING"
  | "ASSET_FORMAT_INVALID"
  | "ASSET_HASH_MISMATCH"
  | "ASSET_LOAD_FAILED"
  | "ASSET_SCHEMA_INVALID"
  | "ASSET_DUPLICATE_ID"
  | "ASSET_UNSAFE_PATH";

export class AssetError extends Error {
  readonly code: AssetErrorCode;
  readonly assetId?: string;
  readonly nameAr?: string;
  readonly path?: string;
  readonly assetType?: AssetType;
  readonly reason: string;

  constructor(args: {
    code: AssetErrorCode;
    reason: string;
    asset?: Partial<AssetRecord>;
    cause?: unknown;
  }) {
    const { code, reason, asset } = args;
    const details = [
      asset?.id ? `id=${asset.id}` : "id=(manifest)",
      asset?.name_ar ? `name_ar=${asset.name_ar}` : null,
      asset?.type ? `type=${asset.type}` : null,
      asset?.path ? `path=${asset.path}` : null,
      `reason=${reason}`,
    ].filter(Boolean).join("; ");
    super(`[${code}] ${details}`, { cause: args.cause });
    this.name = "AssetError";
    this.code = code;
    this.assetId = asset?.id;
    this.nameAr = asset?.name_ar;
    this.path = asset?.path;
    this.assetType = asset?.type;
    this.reason = reason;
  }
}

export function isAssetError(error: unknown): error is AssetError {
  return error instanceof AssetError;
}
