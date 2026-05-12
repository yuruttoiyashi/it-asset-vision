export type AssetCategory =
  | "pc"
  | "smartphone"
  | "monitor"
  | "peripheral"
  | "license"
  | "furniture"
  | "other";

export type AssetStatus =
  | "available"
  | "lending"
  | "maintenance"
  | "broken"
  | "disposed";

export type Asset = {
  id: string;
  assetNo: string;
  name: string;
  category: AssetCategory;
  status: AssetStatus;
  assignedTo: string;
  location: string;
  purchaseDate: string;
  warrantyUntil: string;
  lastInventoryDate: string;
  memo: string;
  createdAt: string;
  updatedAt: string;
};

export type AssetFormInput = Omit<Asset, "id" | "createdAt" | "updatedAt">;