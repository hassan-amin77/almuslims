import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { verifyAdminRequest } from "@/lib/auth";
import { isCloudinaryConfigured, uploadImageToCloudinary } from "@/lib/cloudinary";
import { slugify } from "@/lib/blog-types";

const MAX_FILE_SIZE_BYTES = 4.5 * 1024 * 1024; // 4.5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
};

function verifyImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;

  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/gif": {
      const header = buffer.subarray(0, 6).toString("ascii");
      return header === "GIF87a" || header === "GIF89a";
    }
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/avif":
      return buffer.subarray(4, 8).toString("ascii") === "ftyp";
    case "image/svg+xml": {
      const text = buffer.toString("utf8");
      return /<svg[\s>]/i.test(text);
    }
    default:
      return false;
  }
}

function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  let svg = buffer.toString("utf8");
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi, "");
  return Buffer.from(svg, "utf8");
}

export async function POST(request: Request) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 4.5 MB." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: JPG, PNG, WebP, GIF, SVG, AVIF." },
        { status: 400 }
      );
    }

    const rawName = file.name.replace(/\.[^.]+$/, "");
    const cleanBase = slugify(rawName) || "blog-image";
    const publicId = `${cleanBase}-${Date.now()}`;
    const arrayBuffer = await file.arrayBuffer();
    let buffer: Buffer = Buffer.from(arrayBuffer);

    if (!verifyImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File content does not match declared image format." },
        { status: 400 }
      );
    }

    if (file.type === "image/svg+xml") {
      buffer = sanitizeSvgBuffer(buffer);
    }

    if (isCloudinaryConfigured()) {
      const uploaded = await uploadImageToCloudinary(buffer, publicId);
      return NextResponse.json({
        url: uploaded.url,
        publicId: uploaded.publicId,
        storage: "cloudinary",
      });
    }

    // Local development fallback when Cloudinary env vars are not configured
    const uploadDir = path.join(process.cwd(), "public", "uploads", "blog");
    await fs.mkdir(uploadDir, { recursive: true });
    const fileName = `${publicId}.${ext}`;
    await fs.writeFile(path.join(uploadDir, fileName), buffer);

    return NextResponse.json({
      url: `/uploads/blog/${fileName}`,
      publicId,
      storage: "local",
    });
  } catch (error) {
    console.error("Image upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload image." },
      { status: 500 }
    );
  }
}
