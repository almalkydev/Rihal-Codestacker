import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const UPLOAD_DIR = process.env.FILE_UPLOAD_PATH || "./uploads";
const MAX_MB = parseInt(process.env.MAX_FILE_SIZE_MB || "5", 10);
const MAX_SIZE = MAX_MB * 1024 * 1024;

const IMAGES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const ATTACHMENTS = [...IMAGES, "application/pdf"];

export interface UploadResult {
  filePath: string;
  mimeType: string;
  originalName: string;
}

function upload(file: File, dir: string, types: string[]) {
  if (!types.includes(file.type)) throw new Error("Invalid file type");
  if (file.size > MAX_SIZE) throw new Error(`File too large (>${MAX_MB}MB)`);
  
  const folder = path.join(UPLOAD_DIR, dir);
  if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
  
  const ext = file.name.split(".").pop() || (dir === "id-images" ? "jpg" : "bin");
  const filePath = path.join(folder, `${uuidv4()}.${ext}`);
  
  return filePath;
}

export async function saveCustomerIdImage(file: File): Promise<UploadResult> {
  const filePath = upload(file, "id-images", IMAGES);
  fs.writeFileSync(filePath, Buffer.from(await file.arrayBuffer()));
  const relativePath = filePath.replace(UPLOAD_DIR + path.sep, "");
  return { filePath: relativePath, mimeType: file.type, originalName: file.name };
}

export async function saveAppointmentAttachment(file: File): Promise<UploadResult> {
  const filePath = upload(file, "attachments", ATTACHMENTS);
  fs.writeFileSync(filePath, Buffer.from(await file.arrayBuffer()));
  const relativePath = filePath.replace(UPLOAD_DIR + path.sep, "");
  return { filePath: relativePath, mimeType: file.type, originalName: file.name };
}

export function getFile(relativePath: string): {
  buffer: Uint8Array;
  contentType: string;
} | null {
  const fullPath = path.join(UPLOAD_DIR, relativePath);
  if (!fs.existsSync(fullPath)) {
    return null;
  }

  const buffer = new Uint8Array(fs.readFileSync(fullPath));
  const ext = path.extname(relativePath).toLowerCase();
  const contentTypeMap: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
  };

  return {
    buffer,
    contentType: contentTypeMap[ext] || "application/octet-stream",
  };
}

export function deleteFile(relativePath: string): boolean {
  const fullPath = path.join(UPLOAD_DIR, relativePath);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
    return true;
  }
  return false;
}
